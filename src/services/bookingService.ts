import type {
  Appointment,
  AppointmentStatus,
  DemoUser,
  UnifiedDatabaseState,
} from '../types/domain';
import { addNotification } from './notificationService';

export interface CreateAppointmentInput {
  listingId: string;
  visitorName: string;
  visitorPhone: string;
  date: string;
  timeSlot: string;
  note: string;
  seekerUserId?: string;
}

export function createAppointment(
  state: UnifiedDatabaseState,
  input: CreateAppointmentInput,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; appointment: Appointment } | { ok: false; error: string } {
  const name = input.visitorName.trim();
  const phone = input.visitorPhone.trim();
  if (!name || !phone || phone.replace(/\D/g, '').length < 9) {
    return { ok: false, error: 'Vui lòng nhập đầy đủ họ tên và số điện thoại hợp lệ.' };
  }

  const listing = state.listings.find((l) => l.id === input.listingId);
  const unit = state.listingUnits.find((lu) => lu.listingId === input.listingId);
  if (!listing || !unit) {
    return { ok: false, error: 'Không tìm thấy tin đăng phòng.' };
  }

  const room = state.rooms.find((r) => r.id === unit.roomId);
  if (!room) {
    return { ok: false, error: 'Không tìm thấy phòng liên kết.' };
  }

  // Prevent duplicate active booking by the same phone/listing/date/slot
  const normalizedPhone = phone.replace(/\D/g, '');
  const activeStatuses: AppointmentStatus[] = ['PENDING', 'CONFIRMED', 'RESCHEDULED'];
  const duplicate = state.appointments.some(
    (a) =>
      a.listingId === listing.id &&
      a.date === input.date &&
      a.timeSlot === input.timeSlot &&
      a.visitorPhone.replace(/\D/g, '') === normalizedPhone &&
      activeStatuses.includes(a.status)
  );
  if (duplicate) {
    return {
      ok: false,
      error: 'Bạn đã đặt khung giờ này cho phòng này rồi. Vui lòng chọn khung giờ khác.',
    };
  }

  // Enforce viewing slot capacity if defined
  const slot = state.viewingSlots.find(
    (s) => s.buildingId === listing.buildingId && s.date === input.date && s.timeSlot === input.timeSlot
  );
  if (slot) {
    const activeCount = state.appointments.filter(
      (a) =>
        a.buildingId === listing.buildingId &&
        a.date === input.date &&
        a.timeSlot === input.timeSlot &&
        activeStatuses.includes(a.status)
    ).length;
    if (activeCount >= slot.capacity) {
      return {
        ok: false,
        error: `Khung giờ ${input.timeSlot} ngày ${input.date} đã đủ lượt xem (${slot.capacity}/${slot.capacity}). Vui lòng chọn giờ khác.`,
      };
    }
  }

  const appointment: Appointment = {
    id: `apt-${Date.now()}`,
    organizationId: listing.organizationId,
    listingId: listing.id,
    roomId: room.id,
    buildingId: listing.buildingId,
    listingTitle: listing.title,
    seekerUserId: input.seekerUserId,
    visitorName: name,
    visitorPhone: phone,
    date: input.date,
    timeSlot: input.timeSlot,
    note: input.note.trim(),
    status: 'PENDING',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  let nextState: UnifiedDatabaseState = {
    ...state,
    appointments: [appointment, ...state.appointments],
    viewingSlots: slot
      ? state.viewingSlots.map((s) =>
          s.id === slot.id ? { ...s, bookedCount: s.bookedCount + 1 } : s
        )
      : state.viewingSlots,
    updatedAt: nowIso,
  };

  nextState = addNotification(
    nextState,
    {
      recipientUserId: listing.landlordUserId,
      organizationId: listing.organizationId,
      title: `Lịch xem mới cho phòng ${room.code}`,
      message: `${name} hẹn xem ngày ${input.date} (${input.timeSlot}).`,
      type: 'BOOKING',
      linkPath: '/host',
    },
    nowIso
  );

  return { ok: true, nextState, appointment };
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

  const nextDate = options.newDate || target.date;
  const nextSlot = options.newTimeSlot || target.timeSlot;

  let nextState: UnifiedDatabaseState = {
    ...state,
    appointments: state.appointments.map((a) =>
      a.id === appointmentId
        ? {
            ...a,
            status: nextStatus,
            date: nextDate,
            timeSlot: nextSlot,
            hostNote: options.hostNote ?? a.hostNote,
            updatedAt: nowIso,
          }
        : a
    ),
    auditLogs: [
      {
        id: `aud-apt-${Date.now()}`,
        organizationId: target.organizationId,
        actorUserId: actor.id,
        actorName: actor.fullName,
        action: `APPOINTMENT_${nextStatus}`,
        entityType: 'APPOINTMENT',
        entityId: appointmentId,
        summary: `Cập nhật lịch xem của ${target.visitorName}: ${statusLabels[nextStatus]}.`,
        createdAt: nowIso,
      },
      ...state.auditLogs,
    ],
    updatedAt: nowIso,
  };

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
  }

  return { ok: true, nextState };
}
