import type {
  DemoUser,
  TourConflictWarning,
  TourItinerary,
  TourItineraryStop,
  TourItineraryStopV23,
  TourSelectionInput,
  UnifiedDatabaseState,
} from '../types/domain';
import type { TravelMode } from '../types/v14';
import { estimateStraightLineCommute } from './commuteService';
import { validateRentalSelection } from './rentalSelectionService';
import { ACTIVE_APPOINTMENT_STATUSES, createAppointment } from './bookingService';

export const MAX_TOUR_STOPS = 10;

export function getTourStopCounts(itinerary: TourItinerary): {
  distinctStopCount: number;
  roomVisitCount: number;
  buildingVisitCount: number;
} {
  const buildingKeys = new Set<string>();
  let roomVisitCount = 0;
  let buildingVisitCount = 0;
  for (const s of itinerary.stops) {
    const ext = s as TourItineraryStopV23;
    const visitType = ext.visitType || 'ROOM_VISIT';
    if (visitType === 'BUILDING_VISIT') buildingVisitCount++;
    else roomVisitCount++;
    const listingKey = s.address || s.listingId;
    buildingKeys.add(listingKey);
  }
  return {
    distinctStopCount: buildingKeys.size,
    roomVisitCount,
    buildingVisitCount,
  };
}

function parseTimeMinutes(hhmm: string): number {
  const [h, m] = (hhmm || '09:00').split(':').map((n) => Number(n) || 0);
  return h * 60 + m;
}

function formatTimeMinutes(totalMin: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMin)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Recomputes arrival/departure times, straight-line travel estimates,
 * and overlap/conflict warnings for a sequence of stops.
 */
export function recalculateTourItinerary(itinerary: TourItinerary): TourItinerary {
  const stops = [...itinerary.stops].slice(0, MAX_TOUR_STOPS);
  const endLimitMin = parseTimeMinutes(itinerary.endTime || '19:00');
  let cursor = parseTimeMinutes(itinerary.startTime || '09:00');
  let totalDistanceKm = 0;
  let totalTravelMinutes = 0;
  const warnings: TourConflictWarning[] = [];

  const recalculatedStops: TourItineraryStop[] = stops.map((stop, idx) => {
    const viewing = Math.max(10, stop.viewingMinutes || itinerary.defaultViewingMinutes || 30);
    const buffer = Math.max(0, stop.bufferMinutes ?? itinerary.defaultBufferMinutes ?? 15);
    let travelKm = 0;
    let travelMin = 0;

    if (idx > 0) {
      const prev = stops[idx - 1];
      const sameLocation =
        Boolean(prev.address && stop.address && prev.address === stop.address) ||
        prev.listingId === stop.listingId;
      if (sameLocation) {
        travelKm = 0;
        travelMin = 0;
      } else {
        const est = estimateStraightLineCommute(
          prev.latitude,
          prev.longitude,
          stop.latitude,
          stop.longitude,
          itinerary.travelMode
        );
        if (est) {
          travelKm = est.distanceKm;
          travelMin = est.durationMinutes;
        } else {
          travelKm = 2.5;
          travelMin = 12;
        }
      }
      totalDistanceKm += travelKm;
      totalTravelMinutes += travelMin;
      cursor += travelMin;
    }

    const arrivalMin = cursor;
    const departureMin = arrivalMin + viewing;
    cursor = departureMin + buffer;

    if (departureMin > endLimitMin) {
      warnings.push({
        stopId: stop.id,
        severity: 'ERROR',
        code: 'OVERLAP',
        messageVi: `Điểm dừng #${idx + 1} (${stop.listingTitle}) vượt khung giờ kết thúc ${itinerary.endTime}.`,
        messageEn: `Stop #${idx + 1} (${stop.listingTitle}) exceeds end time ${itinerary.endTime}.`,
      });
    }
    if (stop.hostConfirmedStatus === 'DECLINED') {
      warnings.push({
        stopId: stop.id,
        severity: 'WARN',
        code: 'HOST_DECLINED',
        messageVi: `Chủ nhà từ chối khung giờ ở điểm #${idx + 1} (${stop.roomCode}) — hãy chọn lại hoặc bỏ qua.`,
        messageEn: `Host declined slot for stop #${idx + 1} (${stop.roomCode}) — reschedule or skip.`,
      });
    }
    if (idx > 0 && buffer < 5 && travelMin >= 15) {
      warnings.push({
        stopId: stop.id,
        severity: 'WARN',
        code: 'TIGHT_TRAVEL',
        messageVi: `Thời gian dự phòng đến điểm #${idx + 1} khá sát (${travelMin} phút di chuyển ước tính).`,
        messageEn: `Tight buffer before stop #${idx + 1} (~${travelMin} min estimated travel).`,
      });
    }

    return {
      ...stop,
      order: idx + 1,
      arrivalTime: formatTimeMinutes(arrivalMin),
      departureTime: formatTimeMinutes(departureMin),
      viewingMinutes: viewing,
      bufferMinutes: buffer,
      travelFromPrevKm: idx === 0 ? undefined : Number(travelKm.toFixed(2)),
      travelFromPrevMinutes: idx === 0 ? undefined : travelMin,
    };
  });

  return {
    ...itinerary,
    stops: recalculatedStops,
    totalDistanceKm: Number(totalDistanceKm.toFixed(2)),
    totalTravelMinutes,
    isHeuristicEstimate: true,
    warnings,
  };
}

export function createTourItinerary(
  state: UnifiedDatabaseState,
  user: DemoUser,
  input: {
    title: string;
    tourDate: string;
    startTime: string;
    endTime: string;
    travelMode: TravelMode;
    listingIds: string[];
    roomSelections?: Record<string, string>; // listingId -> explicit roomId (backward compat)
    selections?: TourSelectionInput[]; // V2.3 explicit multi-room / BUILDING_VISIT selections
    defaultViewingMinutes?: number;
    defaultBufferMinutes?: number;
  },
  nowIso: string = new Date().toISOString()
):
  | { ok: true; nextState: UnifiedDatabaseState; itinerary: TourItinerary }
  | { ok: false; error: string; suggestions?: Array<{ roomId: string; roomCode: string; status: string }> } {
  const normalizedSelections: TourSelectionInput[] =
    input.selections && input.selections.length > 0
      ? input.selections.slice(0, MAX_TOUR_STOPS)
      : Array.from(new Set(input.listingIds))
          .slice(0, MAX_TOUR_STOPS)
          .map((id) => ({
            listingId: id,
            roomId: input.roomSelections?.[id],
            visitType: 'ROOM_VISIT' as const,
          }));

  if (normalizedSelections.length === 0) {
    return { ok: false, error: 'Vui lòng chọn ít nhất 1 phòng cho hành trình xem phòng (tối đa 10).' };
  }

  const stops: TourItineraryStopV23[] = [];
  const seenSelectionKeys = new Set<string>();

  for (const selInput of normalizedSelections) {
    const visitType = selInput.visitType || 'ROOM_VISIT';
    const selectionKey = `${visitType}:${selInput.listingId}:${selInput.roomId || 'BUILDING'}:${selInput.bedId || ''}`;
    if (seenSelectionKeys.has(selectionKey)) continue;
    seenSelectionKeys.add(selectionKey);

    // Handle BUILDING_VISIT explicitly without forcing a fake room substitution
    if (visitType === 'BUILDING_VISIT') {
      const listing = state.listings.find((l) => l.id === selInput.listingId && l.status === 'PUBLISHED');
      if (!listing) {
        return {
          ok: false,
          error: `Không tìm thấy tòa nhà/tin đăng hợp lệ (${selInput.listingId}).`,
        };
      }
      const bld = state.buildings.find((b) => b.id === listing.buildingId);
      stops.push({
        id: `stop-${Date.now()}-${stops.length + 1}`,
        selectionId: selectionKey,
        visitType: 'BUILDING_VISIT',
        order: stops.length + 1,
        listingId: listing.id,
        roomId: selInput.roomId || '',
        listingTitle: listing.title,
        roomCode: bld ? `Tòa ${bld.name}` : 'Tham quan tòa nhà',
        district: bld?.district || '',
        address: bld?.address || '',
        latitude: bld?.latitude,
        longitude: bld?.longitude,
        hostUserId: listing.landlordUserId,
        hostConfirmedStatus: 'PLANNED',
        arrivalTime: input.startTime || '09:00',
        departureTime: input.startTime || '09:30',
        viewingMinutes: input.defaultViewingMinutes || 30,
        bufferMinutes: input.defaultBufferMinutes ?? 15,
        privateNote: '',
      });
      continue;
    }

    // Strict validation: NEVER silently fall back to units[0] when an explicit room fails validation!
    const sel = validateRentalSelection(
      state,
      { listingId: selInput.listingId, roomId: selInput.roomId, bedId: selInput.bedId },
      { requireAvailable: false }
    );

    if (!sel.ok) {
      const listing = state.listings.find((l) => l.id === selInput.listingId);
      const suggestions = listing
        ? state.rooms
            .filter((r) => r.buildingId === listing.buildingId && r.status === 'AVAILABLE')
            .slice(0, 3)
            .map((r) => ({ roomId: r.id, roomCode: r.code, status: r.status }))
        : [];
      return {
        ok: false,
        error: sel.error || 'Phòng đã chọn không hợp lệ hoặc không thuộc tin đăng này. Hệ thống không tự động đổi sang phòng khác.',
        suggestions,
      };
    }

    const { listing, room, bed } = sel;
    const bld = state.buildings.find((b) => b.id === listing.buildingId);
    stops.push({
      id: `stop-${Date.now()}-${stops.length + 1}`,
      selectionId: selectionKey,
      visitType: 'ROOM_VISIT',
      order: stops.length + 1,
      listingId: listing.id,
      roomId: room.id,
      bedId: bed?.id,
      listingTitle: listing.title,
      roomCode: room.code,
      district: bld?.district || '',
      address: bld?.address || '',
      latitude: bld?.latitude,
      longitude: bld?.longitude,
      hostUserId: listing.landlordUserId,
      hostConfirmedStatus: 'PLANNED', // Never auto-confirmed on add
      arrivalTime: input.startTime || '09:00',
      departureTime: input.startTime || '09:30',
      viewingMinutes: input.defaultViewingMinutes || 30,
      bufferMinutes: input.defaultBufferMinutes ?? 15,
      privateNote: '',
    });
  }

  if (stops.length === 0) {
    return { ok: false, error: 'Không có phòng hợp lệ nào trong danh sách đã chọn.' };
  }

  const raw: TourItinerary = {
    id: `tour-${Date.now()}-${Math.floor(Math.random() * 100)}`,
    userId: user.id,
    title: input.title.trim() || `Hành trình xem ${stops.length} điểm`,
    tourDate: input.tourDate || nowIso.slice(0, 10),
    startTime: input.startTime || '09:00',
    endTime: input.endTime || '18:00',
    travelMode: input.travelMode || 'MOTORBIKE',
    defaultViewingMinutes: input.defaultViewingMinutes || 30,
    defaultBufferMinutes: input.defaultBufferMinutes ?? 15,
    stops,
    totalDistanceKm: 0,
    totalTravelMinutes: 0,
    isHeuristicEstimate: true,
    warnings: [],
    status: 'DRAFT',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const itinerary = recalculateTourItinerary(raw);
  return {
    ok: true,
    itinerary,
    nextState: {
      ...state,
      tourItineraries: [itinerary, ...(state.tourItineraries || [])],
      updatedAt: nowIso,
    },
  };
}

/**
 * Adds a concrete listing+room stop to the user's active TourItinerary (creates one if none).
 * Protects against duplicate stops and enforces max 10 stops.
 * Never auto-confirms with the host.
 */
export function addStopToTourItinerary(
  state: UnifiedDatabaseState,
  user: DemoUser,
  input: { listingId: string; roomId?: string; bedId?: string; tourId?: string; tourDate?: string },
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; itinerary: TourItinerary; duplicated: boolean } | { ok: false; error: string } {
  const selCheck = validateRentalSelection(
    state,
    { listingId: input.listingId, roomId: input.roomId, bedId: input.bedId },
    { requireAvailable: false }
  );
  if (!selCheck.ok) return { ok: false, error: selCheck.error };
  const { listing, room, bed } = selCheck;
  const bld = state.buildings.find((b) => b.id === listing.buildingId);

  const list = state.tourItineraries || [];
  let target =
    (input.tourId ? list.find((t) => t.id === input.tourId && t.userId === user.id) : undefined) ||
    list.find((t) => t.userId === user.id && t.status !== 'COMPLETED');

  if (target) {
    const alreadyExists = target.stops.some(
      (s) => s.listingId === listing.id && s.roomId === room.id
    );
    if (alreadyExists) {
      return { ok: true, nextState: state, itinerary: target, duplicated: true };
    }
    if (target.stops.length >= MAX_TOUR_STOPS) {
      return { ok: false, error: `Mỗi hành trình tối đa ${MAX_TOUR_STOPS} phòng xem trong ngày.` };
    }

    const newStop: TourItineraryStop = {
      id: `stop-${Date.now()}-${target.stops.length + 1}`,
      order: target.stops.length + 1,
      listingId: listing.id,
      roomId: room.id,
      bedId: bed?.id,
      listingTitle: listing.title,
      roomCode: room.code,
      district: bld?.district || '',
      address: bld?.address || '',
      latitude: bld?.latitude,
      longitude: bld?.longitude,
      hostUserId: listing.landlordUserId,
      hostConfirmedStatus: 'PLANNED',
      arrivalTime: target.startTime || '09:00',
      departureTime: target.startTime || '09:30',
      viewingMinutes: target.defaultViewingMinutes || 30,
      bufferMinutes: target.defaultBufferMinutes ?? 15,
      privateNote: '',
    };
    const updated = recalculateTourItinerary({
      ...target,
      stops: [...target.stops, newStop],
      updatedAt: nowIso,
    });
    return {
      ok: true,
      duplicated: false,
      itinerary: updated,
      nextState: {
        ...state,
        tourItineraries: list.map((t) => (t.id === updated.id ? updated : t)),
        updatedAt: nowIso,
      },
    };
  }

  const created = createTourItinerary(
    state,
    user,
    {
      title: `Hành trình xem phòng của ${user.fullName}`,
      tourDate: input.tourDate || nowIso.slice(0, 10),
      startTime: '09:00',
      endTime: '18:00',
      travelMode: 'MOTORBIKE',
      listingIds: [listing.id],
      selections: [{ listingId: listing.id, roomId: room.id, bedId: bed?.id, visitType: 'ROOM_VISIT' }],
    },
    nowIso
  );
  if (!created.ok) return created;
  return { ok: true, duplicated: false, nextState: created.nextState, itinerary: created.itinerary };
}

/**
 * Sends a real Appointment booking request for a tour stop using bookingService.
 * Guards against double-clicking by reusing existing linked appointment if still active.
 */
export function syncTourStopWithBooking(
  state: UnifiedDatabaseState,
  user: DemoUser,
  tourId: string,
  stopId: string,
  visitorPhone?: string,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; alreadySynced?: boolean } | { ok: false; error: string } {
  const tour = (state.tourItineraries || []).find((t) => t.id === tourId);
  if (!tour) return { ok: false, error: 'Không tìm thấy hành trình xem phòng.' };
  const stop = tour.stops.find((s) => s.id === stopId);
  if (!stop) return { ok: false, error: 'Không tìm thấy điểm dừng.' };

  if (stop.appointmentId) {
    const existing = state.appointments.find(
      (a) => a.id === stop.appointmentId && ACTIVE_APPOINTMENT_STATUSES.includes(a.status)
    );
    if (existing) {
      return { ok: true, nextState: state, alreadySynced: true };
    }
  }

  const phone = (visitorPhone || user.phone || '0900000000').trim();
  const timeSlot = `${stop.arrivalTime} – ${stop.departureTime}`;
  const res = createAppointment(
    state,
    {
      listingId: stop.listingId,
      roomId: stop.roomId,
      visitorName: user.fullName,
      visitorPhone: phone,
      date: tour.tourDate,
      timeSlot,
      note: stop.privateNote ? 'Đặt từ hành trình xem phòng.' : `Đặt từ hành trình "${tour.title}"`,
      seekerUserId: user.id,
    },
    nowIso
  );
  if (!res.ok) return res;

  const updatedTour: TourItinerary = {
    ...tour,
    stops: tour.stops.map((s) =>
      s.id === stopId
        ? { ...s, appointmentId: res.appointment.id, hostConfirmedStatus: 'PENDING_CONFIRMATION' }
        : s
    ),
    updatedAt: nowIso,
  };

  return {
    ok: true,
    nextState: {
      ...res.nextState,
      tourItineraries: (res.nextState.tourItineraries || []).map((t) =>
        t.id === tourId ? updatedTour : t
      ),
      updatedAt: nowIso,
    },
  };
}

/**
 * Optimizes stop order greedily by nearest straight-line distance while keeping stop #1 as anchor.
 */
export function optimizeTourItineraryOrder(itinerary: TourItinerary): TourItinerary {
  if (itinerary.stops.length <= 2) return recalculateTourItinerary(itinerary);
  const remaining = [...itinerary.stops];
  const ordered: TourItineraryStop[] = [remaining.shift()!];

  while (remaining.length > 0) {
    const last = ordered[ordered.length - 1];
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const cand = remaining[i];
      const est = estimateStraightLineCommute(
        last.latitude,
        last.longitude,
        cand.latitude,
        cand.longitude,
        itinerary.travelMode
      );
      const d = est ? est.distanceKm : 999;
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    ordered.push(remaining.splice(bestIdx, 1)[0]);
  }
  return recalculateTourItinerary({ ...itinerary, stops: ordered });
}

export function reorderTourStops(
  itinerary: TourItinerary,
  fromIndex: number,
  toIndex: number
): TourItinerary {
  const next = [...itinerary.stops];
  if (fromIndex < 0 || fromIndex >= next.length || toIndex < 0 || toIndex >= next.length) {
    return itinerary;
  }
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return recalculateTourItinerary({ ...itinerary, stops: next });
}

/**
 * Non-destructive migration of legacy V1.2/V1.4 `db.tourPlans` into unified `db.tourItineraries`.
 * Preserves all stops, private notes, and never creates duplicates when run multiple times.
 */
export function migrateLegacyTourPlansToItineraries(
  state: UnifiedDatabaseState,
  nowIso: string = new Date().toISOString()
): { itineraries: TourItinerary[]; migratedCount: number } {
  const existing = [...(state.tourItineraries || [])];
  const existingIds = new Set(existing.map((t) => t.id));
  let migratedCount = 0;

  for (const plan of state.tourPlans || []) {
    if (!plan.stops || plan.stops.length === 0) continue;
    const migratedId = `tour-migrated-${plan.id}`;
    if (existingIds.has(migratedId)) continue;

    const stops: TourItineraryStop[] = plan.stops
      .slice(0, MAX_TOUR_STOPS)
      .map((s, idx) => {
        const listing = state.listings.find((l) => l.id === s.listingId);
        const room = state.rooms.find((r) => r.id === s.roomId);
        const bld = listing ? state.buildings.find((b) => b.id === listing.buildingId) : undefined;
        return {
          id: `stop-mig-${plan.id}-${idx + 1}`,
          order: idx + 1,
          listingId: s.listingId,
          roomId: s.roomId,
          listingTitle: listing?.title || s.listingId,
          roomCode: room?.code || s.roomId,
          district: bld?.district || '',
          address: bld?.address || '',
          latitude: bld?.latitude,
          longitude: bld?.longitude,
          hostUserId: listing?.landlordUserId,
          hostConfirmedStatus: 'PLANNED',
          arrivalTime: (s.timeSlot || '09:00').slice(0, 5),
          departureTime: '09:30',
          viewingMinutes: s.durationMinutes || 30,
          bufferMinutes: 15,
          privateNote: s.note || '',
        };
      });

    existing.push(
      recalculateTourItinerary({
        id: migratedId,
        userId: plan.userId,
        title: plan.title || 'Kế hoạch xem phòng (đã chuyển đổi)',
        tourDate: plan.stops[0]?.scheduledDate || nowIso.slice(0, 10),
        startTime: '09:00',
        endTime: '18:00',
        travelMode: 'MOTORBIKE',
        defaultViewingMinutes: 30,
        defaultBufferMinutes: 15,
        stops,
        totalDistanceKm: 0,
        totalTravelMinutes: 0,
        isHeuristicEstimate: true,
        warnings: [],
        status: 'DRAFT',
        createdAt: plan.createdAt || nowIso,
        updatedAt: nowIso,
      })
    );
    existingIds.add(migratedId);
    migratedCount++;
  }

  return { itineraries: existing, migratedCount };
}

/**
 * When a host declines a stop, remove or skip the declined stop and recalculate
 * travel times WITHOUT touching confirmed stops' confirmation status.
 */
export function recalculateAfterDecline(
  itinerary: TourItinerary,
  declinedStopId: string,
  removeDeclined: boolean = false
): TourItinerary {
  const updatedStops = removeDeclined
    ? itinerary.stops.filter((s) => s.id !== declinedStopId)
    : itinerary.stops.map((s) =>
        s.id === declinedStopId
          ? { ...s, hostConfirmedStatus: 'DECLINED' as const }
          : s
      );
  return recalculateTourItinerary({ ...itinerary, stops: updatedStops });
}

/**
 * Export tour itinerary as standard RFC 5545 .ics calendar file content.
 */
export function buildTourIcsContent(itinerary: TourItinerary): string {
  const dateCompact = itinerary.tourDate.replace(/-/g, '');
  const toIcsTime = (hhmm: string) => `${dateCompact}T${hhmm.replace(':', '')}00`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//NESTRA//Tour Planner V1.6//VI',
    'CALSCALE:GREGORIAN',
  ];
  for (const stop of itinerary.stops) {
    if (stop.hostConfirmedStatus === 'DECLINED' || stop.hostConfirmedStatus === 'CANCELLED') continue;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${stop.id}@nestra.local`,
      `DTSTART:${toIcsTime(stop.arrivalTime)}`,
      `DTEND:${toIcsTime(stop.departureTime)}`,
      `SUMMARY:Xem phòng ${stop.roomCode} - ${stop.listingTitle.replace(/[\r\n,]/g, ' ')}`,
      `LOCATION:${(stop.address || stop.district).replace(/[\r\n,]/g, ' ')}`,
      `DESCRIPTION:${(stop.privateNote || 'Lịch xem phòng tạo từ NESTRA Tour').replace(/[\r\n]/g, ' ')}`,
      'END:VEVENT'
    );
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
