import type {
  DemoUser,
  TourConflictWarning,
  TourItinerary,
  TourItineraryStop,
  UnifiedDatabaseState,
} from '../types/domain';
import type { TravelMode } from '../types/v14';
import { estimateStraightLineCommute } from './commuteService';

const MAX_TOUR_STOPS = 10;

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
export function recalculateTourItinerary(
  itinerary: TourItinerary
): TourItinerary {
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
    defaultViewingMinutes?: number;
    defaultBufferMinutes?: number;
  },
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; itinerary: TourItinerary } | { ok: false; error: string } {
  const uniqueIds = Array.from(new Set(input.listingIds)).slice(0, MAX_TOUR_STOPS);
  if (uniqueIds.length === 0) {
    return { ok: false, error: 'Vui lòng chọn ít nhất 1 phòng cho hành trình xem phòng (tối đa 10).' };
  }

  const stops: TourItineraryStop[] = [];
  for (const id of uniqueIds) {
    const listing = state.listings.find((l) => l.id === id && l.status === 'PUBLISHED');
    if (!listing) continue;
    const lu = state.listingUnits.find((u) => u.listingId === listing.id);
    const room = lu ? state.rooms.find((r) => r.id === lu.roomId) : undefined;
    const bld = state.buildings.find((b) => b.id === listing.buildingId);
    if (!room) continue;
    stops.push({
      id: `stop-${Date.now()}-${stops.length + 1}`,
      order: stops.length + 1,
      listingId: listing.id,
      roomId: room.id,
      listingTitle: listing.title,
      roomCode: room.code,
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
  }

  const raw: TourItinerary = {
    id: `tour-${Date.now()}-${Math.floor(Math.random() * 100)}`,
    userId: user.id,
    title: input.title.trim() || `Hành trình xem ${stops.length} phòng`,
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
    'PRODID:-//NESTRA//Tour Planner V1.5//VI',
    'CALSCALE:GREGORIAN',
  ];
  for (const stop of itinerary.stops) {
    if (stop.hostConfirmedStatus === 'DECLINED') continue;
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
