import type {
  Appointment,
  AppointmentStatus,
  DemoUser,
  UnifiedDatabaseState,
  ViewingSlot,
} from '../types/domain';
import { addNotification } from './notificationService';
import { canBookRoomForViewing } from './availabilityService';
import { canAccessOrganization, hasPermission } from './authService';
import { authorizeEntityAction } from './permissionMatrixService';
import { evaluateBookingDateTimeVN } from '../utils/vietnamTime';

export const ACTIVE_APPOINTMENT_STATUSES: AppointmentStatus[] = [
  'PENDING',
  'CONFIRMED',
  'RESCHEDULED',
];

export const TERMINAL_APPOINTMENT_STATUSES: AppointmentStatus[] = [
  'COMPLETED',
  'CANCELLED',
  'DECLINED',
  'NO_SHOW',
];

/**
 * FIX 04 — Strict Appointment State Machine
 */
export const APPOINTMENT_ALLOWED_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  PENDING: ['CONFIRMED', 'DECLINED', 'CANCELLED', 'RESCHEDULED'],
  CONFIRMED: ['COMPLETED', 'CANCELLED', 'NO_SHOW', 'RESCHEDULED'],
  RESCHEDULED: ['PENDING', 'CONFIRMED', 'CANCELLED', 'DECLINED'],
  COMPLETED: [],
  CANCELLED: [],
  DECLINED: [],
  NO_SHOW: [],
};

export function canTransitionAppointmentStatus(
  from: AppointmentStatus,
  to: AppointmentStatus
): boolean {
  return APPOINTMENT_ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

/**
 * FIX 03 — Single source of truth for viewing slot booked count.
 */
export function computeSlotBookedCount(
  appointments: Appointment[],
  buildingId: string,
  date: string,
  timeSlot: string,
  excludeAppointmentId?: string
): number {
  return appointments.filter(
    (a) =>
      a.id !== excludeAppointmentId &&
      a.buildingId === buildingId &&
      a.date === date &&
      a.timeSlot === timeSlot &&
      ACTIVE_APPOINTMENT_STATUSES.includes(a.status)
  ).length;
}

export function syncViewingSlotsBookedCount(
  viewingSlots: ViewingSlot[],
  appointments: Appointment[]
): ViewingSlot[] {
  return viewingSlots.map((slot) => {
    const count = computeSlotBookedCount(appointments, slot.buildingId, slot.date, slot.timeSlot);
    return {
      ...slot,
      bookedCount: Math.max(0, Math.min(slot.capacity, count)),
    };
  });
}

export interface CreateAppointmentInput {
  listingId: string;
  roomId?: string; // Explicitly honored for multi-unit listings (FIX 02)
  visitorName: string;
  visitorPhone: string;
  date: string;
  timeSlot: string;
  note: string;
  seekerUserId?: string;
  // V1.3 Broker & CRM viewing links
  brokerId?: string;
  leadId?: string;
  hostStaffId?: string;
  viewingPurpose?: string;
  viewingType?: 'IN_PERSON' | 'VIDEO';
  videoMeetingNote?: string;
}

/**
 * P0.02 — Shared eligibility validation for Create, Reschedule, and Confirm.
 * Guarantees consistent checks against listing status, ListingUnit link, room status,
 * maintenance, occupancy, reservation, freshness confirmation, and booking policy.
 */
export function validateBookingEligibility(
  state: UnifiedDatabaseState,
  listingId: string,
  roomId: string | undefined,
  visitDate: string,
  nowIso: string = new Date().toISOString()
): {
  ok: true;
  listing: UnifiedDatabaseState['listings'][number];
  room: UnifiedDatabaseState['rooms'][number];
  warning?: string;
} | { ok: false; error: string } {
  const listing = state.listings.find((l) => l.id === listingId);
  if (!listing) {
    return { ok: false, error: 'Không tìm thấy tin đăng phòng.' };
  }
  if (listing.status !== 'PUBLISHED') {
    return { ok: false, error: 'Tin đăng hiện không còn hoạt động hoặc đã tạm ẩn.' };
  }

  const listingUnits = state.listingUnits.filter((lu) => lu.listingId === listingId);
  if (listingUnits.length === 0) {
    return { ok: false, error: 'Tin đăng chưa được liên kết với phòng thực tế.' };
  }
  if (listingUnits.length > 1 && !roomId) {
    return { ok: false, error: 'Tin đăng có nhiều phòng, vui lòng chọn phòng cụ thể trước khi đặt lịch.' };
  }

  const selectedUnit = roomId
    ? listingUnits.find((lu) => lu.roomId === roomId)
    : listingUnits[0];
  if (!selectedUnit) {
    return { ok: false, error: 'Phòng bạn chọn không thuộc tin đăng này.' };
  }

  const room = state.rooms.find((r) => r.id === selectedUnit.roomId);
  if (!room) {
    return { ok: false, error: 'Không tìm thấy phòng liên kết.' };
  }

  const eligibility = canBookRoomForViewing(room, listing, visitDate, {
    nowMs: new Date(nowIso).getTime(),
    allowPreviewOccupied: state.bookingPolicy?.allowPreviewOccupied,
    allowBackupReserved: state.bookingPolicy?.allowBackupReserved,
    staleHideHours: state.availabilityPolicy?.staleHideHours,
  });
  if (!eligibility.allowed) {
    return {
      ok: false,
      error: eligibility.error || 'Phòng hiện không đủ điều kiện nhận lịch xem.',
    };
  }

  return { ok: true, listing, room, warning: eligibility.warning };
}

export function createAppointment(
  state: UnifiedDatabaseState,
  input: CreateAppointmentInput,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; appointment: Appointment; warning?: string } | { ok: false; error: string } {
  const name = input.visitorName.trim();
  const phone = input.visitorPhone.trim();
  if (!name || !phone || phone.replace(/\D/g, '').length < 9) {
    return { ok: false, error: 'Vui lòng nhập đầy đủ họ tên và số điện thoại hợp lệ.' };
  }

  // FIX 01 — Validate date & timeSlot in Asia/Ho_Chi_Minh timezone
  const dtCheck = evaluateBookingDateTimeVN(input.date, input.timeSlot, nowIso);
  if (!dtCheck.valid) {
    return { ok: false, error: dtCheck.error };
  }

  // FIX 02 & P0.02 — Shared room/listing eligibility validation
  const elig = validateBookingEligibility(state, input.listingId, input.roomId, input.date, nowIso);
  if (!elig.ok) {
    return { ok: false, error: elig.error };
  }
  const { listing, room, warning } = elig;

  // Prevent duplicate active booking by same phone/room/date/slot
  const normalizedPhone = phone.replace(/\D/g, '');
  const duplicate = state.appointments.some(
    (a) =>
      a.listingId === listing.id &&
      a.roomId === room.id &&
      a.date === input.date &&
      a.timeSlot === dtCheck.normalizedSlot &&
      a.visitorPhone.replace(/\D/g, '') === normalizedPhone &&
      ACTIVE_APPOINTMENT_STATUSES.includes(a.status)
  );
  if (duplicate) {
    return {
      ok: false,
      error: 'Bạn đã đặt khung giờ này cho phòng này rồi. Vui lòng chọn khung giờ khác.',
    };
  }

  // FIX 03 — Enforce slot capacity derived from actual active appointments
  const slot = state.viewingSlots.find(
    (s) => s.buildingId === listing.buildingId && s.date === input.date && s.timeSlot === dtCheck.normalizedSlot
  );
  if (slot) {
    const activeCount = computeSlotBookedCount(state.appointments, listing.buildingId, input.date, dtCheck.normalizedSlot);
    if (activeCount >= slot.capacity) {
      return {
        ok: false,
        error: `Khung giờ ${dtCheck.normalizedSlot} ngày ${input.date} đã đủ lượt xem (${slot.capacity}/${slot.capacity}). Vui lòng chọn giờ khác.`,
      };
    }
  }

  const appointment: Appointment = {
    id: `apt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    organizationId: listing.organizationId,
    listingId: listing.id,
    roomId: room.id,
    buildingId: listing.buildingId,
    listingTitle: listing.title,
    seekerUserId: input.seekerUserId,
    visitorName: name,
    visitorPhone: phone,
    date: input.date,
    timeSlot: dtCheck.normalizedSlot,
    note: (input.note || '').trim(),
    status: 'PENDING',
    scheduledStartIso: dtCheck.scheduledStartIso,
    brokerId: input.brokerId,
    leadId: input.leadId,
    hostStaffId: input.hostStaffId,
    viewingPurpose: input.viewingPurpose,
    viewingType: input.viewingType || 'IN_PERSON',
    videoMeetingNote: input.videoMeetingNote?.trim() || undefined,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  // V1.4.0 Travel-buffer / overlapping slot conflict warning for the same viewer on the same date & timeSlot
  const viewerConflict = state.appointments.some(
    (a) =>
      a.listingId !== listing.id &&
      a.date === input.date &&
      a.timeSlot === dtCheck.normalizedSlot &&
      a.visitorPhone.replace(/\D/g, '') === normalizedPhone &&
      ACTIVE_APPOINTMENT_STATUSES.includes(a.status)
  );
  const combinedWarning = viewerConflict
    ? [warning, `Lưu ý: bạn đã có lịch xem phòng khác trùng khung giờ ${dtCheck.normalizedSlot} ngày ${input.date}.`].filter(Boolean).join(' ')
    : warning;

  const nextAppointments = [appointment, ...state.appointments];
  const nextViewingSlots = syncViewingSlotsBookedCount(state.viewingSlots, nextAppointments);

  let nextState: UnifiedDatabaseState = {
    ...state,
    appointments: nextAppointments,
    viewingSlots: nextViewingSlots,
    auditLogs: [
      {
        id: `aud-apt-new-${Date.now()}`,
        organizationId: listing.organizationId,
        actorUserId: input.seekerUserId || 'guest',
        actorName: name,
        action: 'APPOINTMENT_CREATED',
        entityType: 'APPOINTMENT',
        entityId: appointment.id,
        summary: `Đặt lịch xem phòng ${room.code} ngày ${input.date} (${dtCheck.normalizedSlot}).`,
        createdAt: nowIso,
      },
      ...state.auditLogs,
    ],
    updatedAt: nowIso,
  };

  nextState = addNotification(
    nextState,
    {
      recipientUserId: listing.landlordUserId,
      organizationId: listing.organizationId,
      title: `Lịch xem mới cho phòng ${room.code}`,
      message: `${name} hẹn xem ngày ${input.date} (${dtCheck.normalizedSlot}).`,
      type: 'BOOKING',
      linkPath: '/host',
    },
    nowIso
  );

  return { ok: true, nextState, appointment, warning: combinedWarning };
}

export function transitionAppointmentStatus(
  state: UnifiedDatabaseState,
  appointmentId: string,
  nextStatus: AppointmentStatus,
  actor: DemoUser,
  options: { hostNote?: string; newDate?: string; newTimeSlot?: string } = {},
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const target = state.appointments.find((a) => a.id === appointmentId);
  if (!target) return { ok: false, error: 'Không tìm thấy lịch hẹn.' };

  const statusLabels: Record<AppointmentStatus, string> = {
    PENDING: 'Chờ xác nhận',
    CONFIRMED: 'Đã xác nhận',
    RESCHEDULED: 'Đề xuất đổi giờ',
    DECLINED: 'Đã từ chối',
    CANCELLED: 'Đã hủy',
    COMPLETED: 'Đã xem xong',
    NO_SHOW: 'Khách không đến',
  };

  // FIX 04 — Enforce strict state machine transitions (no notifications on failure!)
  if (!canTransitionAppointmentStatus(target.status, nextStatus)) {
    return {
      ok: false,
      error: `Không thể chuyển trạng thái lịch hẹn từ "${statusLabels[target.status]}" sang "${statusLabels[nextStatus]}".`,
    };
  }

  // N07 — Unified authorization decision (NO bypass for isHostSide!)
  const isHostSide =
    hasPermission(actor, 'booking:manage') && canAccessOrganization(actor, target.organizationId);
  // Strict account ownership: NEVER rely on bare phone-number matching as account proof
  const isBookingOwner = Boolean(target.seekerUserId && target.seekerUserId === actor.id);

  // Reject date/time mutation outside RESCHEDULED transition
  if ((options.newDate || options.newTimeSlot) && nextStatus !== 'RESCHEDULED') {
    return {
      ok: false,
      error: 'Chỉ có thể thay đổi ngày hoặc khung giờ khi chuyển sang trạng thái Đề xuất đổi giờ.',
    };
  }

  const apptAction =
    nextStatus === 'CONFIRMED' || nextStatus === 'COMPLETED'
      ? 'APPROVE'
      : nextStatus === 'CANCELLED' || nextStatus === 'DECLINED'
        ? 'REVOKE'
        : 'UPDATE';
  const perm = authorizeEntityAction(
    { userId: actor.id, role: actor.role, organizationIds: actor.organizationIds || [] },
    apptAction,
    {
      entityType: 'APPOINTMENT',
      ownerUserId: target.seekerUserId,
      participantUserIds: target.seekerUserId ? [target.seekerUserId] : [],
      organizationId: target.organizationId,
      isLastActor: apptAction === 'APPROVE' && isBookingOwner,
    }
  );
  // Hard gate: deny decision is NEVER bypassed by isHostSide
  if (!perm.allowed) {
    return {
      ok: false,
      error:
        perm.reasonCode === 'DENIED_SELF_APPROVAL'
          ? 'Bạn không thể tự xác nhận/hoàn tất lịch xem do chính mình đặt.'
          : 'Bạn không có quyền thay đổi trạng thái lịch hẹn này.',
    };
  }
  if (!isHostSide && (!isBookingOwner || (nextStatus !== 'CANCELLED' && nextStatus !== 'RESCHEDULED'))) {
    return {
      ok: false,
      error: 'Khách đặt lịch chỉ có quyền hủy hoặc đề xuất đổi giờ lịch hẹn của chính mình.',
    };
  }

  let nextDate = target.date;
  let nextSlot = target.timeSlot;
  let nextScheduledStartIso = target.scheduledStartIso;

  // P0.02 + N07 — Re-verify room/listing eligibility AND future datetime when confirming
  if (nextStatus === 'CONFIRMED') {
    const dtCheck = evaluateBookingDateTimeVN(target.date, target.timeSlot, nowIso);
    if (!dtCheck.valid) {
      return {
        ok: false,
        error: `Không thể xác nhận lịch hẹn đã quá hạn: ${dtCheck.error}`,
      };
    }
    const confirmElig = validateBookingEligibility(state, target.listingId, target.roomId, target.date, nowIso);
    if (!confirmElig.ok) {
      return {
        ok: false,
        error: `Không thể xác nhận lịch xem: ${confirmElig.error}`,
      };
    }
  }

  // FIX 01, FIX 03 & P0.02 — Reschedule validates new datetime, room/listing eligibility, conflicts, and destination slot capacity atomically
  if (nextStatus === 'RESCHEDULED') {
    nextDate = options.newDate || target.date;
    nextSlot = options.newTimeSlot || target.timeSlot;

    const dtCheck = evaluateBookingDateTimeVN(nextDate, nextSlot, nowIso);
    if (!dtCheck.valid) {
      return { ok: false, error: dtCheck.error };
    }
    const reschedElig = validateBookingEligibility(state, target.listingId, target.roomId, nextDate, nowIso);
    if (!reschedElig.ok) {
      return {
        ok: false,
        error: `Không thể đổi lịch xem: ${reschedElig.error}`,
      };
    }
    nextSlot = dtCheck.normalizedSlot;
    nextScheduledStartIso = dtCheck.scheduledStartIso;

    // Duplicate conflict check on destination slot
    const conflict = state.appointments.some(
      (a) =>
        a.id !== appointmentId &&
        a.roomId === target.roomId &&
        a.date === nextDate &&
        a.timeSlot === nextSlot &&
        a.visitorPhone.replace(/\D/g, '') === target.visitorPhone.replace(/\D/g, '') &&
        ACTIVE_APPOINTMENT_STATUSES.includes(a.status)
    );
    if (conflict) {
      return { ok: false, error: 'Đã tồn tại lịch hẹn trùng khung giờ mới cho phòng này.' };
    }

    // Destination slot capacity check (excludes current appointment so same-slot edit doesn't double-count)
    const destSlot = state.viewingSlots.find(
      (s) => s.buildingId === target.buildingId && s.date === nextDate && s.timeSlot === nextSlot
    );
    if (destSlot) {
      const destCount = computeSlotBookedCount(
        state.appointments,
        target.buildingId,
        nextDate,
        nextSlot,
        appointmentId
      );
      if (destCount >= destSlot.capacity) {
        return {
          ok: false,
          error: `Khung giờ mới ${nextSlot} ngày ${nextDate} đã kín (${destSlot.capacity}/${destSlot.capacity}).`,
        };
      }
    }
  }

  const nextAppointments = state.appointments.map((a) =>
    a.id === appointmentId
      ? {
          ...a,
          status: nextStatus,
          date: nextDate,
          timeSlot: nextSlot,
          scheduledStartIso: nextScheduledStartIso,
          hostNote: options.hostNote ?? a.hostNote,
          updatedAt: nowIso,
        }
      : a
  );

  // Atomically recompute bookedCount for both old and new slots (never negative, never > capacity)
  const nextViewingSlots = syncViewingSlotsBookedCount(state.viewingSlots, nextAppointments);

  let nextState: UnifiedDatabaseState = {
    ...state,
    appointments: nextAppointments,
    viewingSlots: nextViewingSlots,
    auditLogs: [
      {
        id: `aud-apt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        organizationId: target.organizationId,
        actorUserId: actor.id,
        actorName: actor.fullName,
        action: `APPOINTMENT_${nextStatus}`,
        entityType: 'APPOINTMENT',
        entityId: appointmentId,
        summary: `Lịch xem ${target.visitorName}: ${statusLabels[target.status]} → ${statusLabels[nextStatus]} (${nextDate} ${nextSlot}).`,
        createdAt: nowIso,
      },
      ...state.auditLogs,
    ],
    updatedAt: nowIso,
  };

  // Notify counterpart on valid transitions only
  if (target.seekerUserId && target.seekerUserId !== actor.id) {
    nextState = addNotification(
      nextState,
      {
        recipientUserId: target.seekerUserId,
        organizationId: target.organizationId,
        title: `Cập nhật lịch xem: ${statusLabels[nextStatus]}`,
        message: `${target.listingTitle} — ${nextDate} (${nextSlot}).`,
        type: 'BOOKING',
        linkPath: '/lich-xem',
      },
      nowIso
    );
  } else if (!isHostSide) {
    const listing = state.listings.find((l) => l.id === target.listingId);
    if (listing) {
      nextState = addNotification(
        nextState,
        {
          recipientUserId: listing.landlordUserId,
          organizationId: target.organizationId,
          title: `Khách cập nhật lịch xem: ${statusLabels[nextStatus]}`,
          message: `${target.visitorName} — ${target.listingTitle} (${nextDate} ${nextSlot}).`,
          type: 'BOOKING',
          linkPath: '/host',
        },
        nowIso
      );
    }
  }

  return { ok: true, nextState };
}
