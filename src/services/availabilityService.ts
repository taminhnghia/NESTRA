import type { RoomStatus } from '../types/saas';
import type { DemoUser, UnifiedDatabaseState } from '../types/domain';
import { formatRelativeTimeVi } from '../utils/slug';

export const FRESHNESS_WINDOW_HOURS = 72;
export const STALE_HIDE_HOURS = 24 * 7; // 168h = 7 days

export interface AvailabilityEvaluation {
  hoursSinceConfirmed: number;
  isFresh: boolean;
  isAgeing: boolean;
  isStaleHidden: boolean;
  badgeLabel: string;
}

export function evaluateRoomAvailability(
  status: RoomStatus,
  lastConfirmedAt: string,
  nowMs: number = Date.now()
): AvailabilityEvaluation {
  const ts = new Date(lastConfirmedAt).getTime();
  const hoursSinceConfirmed = Number.isFinite(ts)
    ? Math.max(0, (nowMs - ts) / 3_600_000)
    : STALE_HIDE_HOURS + 1;

  const isAvailable = status === 'AVAILABLE';
  const isFresh = hoursSinceConfirmed <= FRESHNESS_WINDOW_HOURS;
  const isAgeing = isAvailable && hoursSinceConfirmed > FRESHNESS_WINDOW_HOURS && hoursSinceConfirmed <= STALE_HIDE_HOURS;
  const isStaleHidden = isAvailable && hoursSinceConfirmed > STALE_HIDE_HOURS;

  let badgeLabel = `Xác nhận ${formatRelativeTimeVi(lastConfirmedAt, nowMs)}`;
  if (!isAvailable) {
    badgeLabel =
      status === 'OCCUPIED'
        ? 'Đang thuê'
        : status === 'RESERVED'
        ? 'Đang giữ chỗ'
        : status === 'AVAILABLE_SOON'
        ? 'Sắp trống'
        : 'Đang bảo trì';
  } else if (isStaleHidden) {
    badgeLabel = 'Tạm ẩn (>7 ngày chưa xác nhận)';
  } else if (isAgeing) {
    badgeLabel = 'Cần xác nhận lại (>72 giờ)';
  } else if (hoursSinceConfirmed < 24) {
    badgeLabel = 'Xác nhận hôm nay';
  }

  return {
    hoursSinceConfirmed,
    isFresh,
    isAgeing,
    isStaleHidden,
    badgeLabel,
  };
}

export function confirmRoomsBulk(
  state: UnifiedDatabaseState,
  roomIds: string[],
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { nextState: UnifiedDatabaseState; confirmedCount: number; skippedIds: string[] } {
  const idSet = new Set(roomIds);
  const skippedIds: string[] = [];
  let confirmedCount = 0;

  const newHistory = [...state.roomStatusHistory];
  const rooms = state.rooms.map((room) => {
    if (!idSet.has(room.id)) return room;
    // Block confirming room as AVAILABLE if it has an active contract
    const hasActiveContract = state.contracts.some(
      (c) => c.roomId === room.id && (c.status === 'ACTIVE' || c.status === 'EXPIRING_SOON')
    );
    if (hasActiveContract) {
      skippedIds.push(room.id);
      return room;
    }
    confirmedCount += 1;
    newHistory.unshift({
      id: `rsh-${Date.now()}-${confirmedCount}`,
      roomId: room.id,
      organizationId: room.organizationId,
      fromStatus: room.status,
      toStatus: 'AVAILABLE',
      reason: 'Xác nhận còn trống từ NESTRA Host',
      changedByUserId: actor.id,
      changedAt: nowIso,
    });
    return {
      ...room,
      status: 'AVAILABLE' as RoomStatus,
      lastConfirmedAt: nowIso,
      updatedAt: nowIso,
    };
  });

  const auditLogs =
    confirmedCount > 0
      ? [
          {
            id: `aud-conf-${Date.now()}`,
            actorUserId: actor.id,
            actorName: actor.fullName,
            action: 'AVAILABILITY_CONFIRMED',
            entityType: 'ROOM',
            entityId: roomIds.join(','),
            summary: `Xác nhận còn trống cho ${confirmedCount} phòng.`,
            createdAt: nowIso,
          },
          ...state.auditLogs,
        ]
      : state.auditLogs;

  return {
    nextState: { ...state, rooms, roomStatusHistory: newHistory, auditLogs, updatedAt: nowIso },
    confirmedCount,
    skippedIds,
  };
}

export function updateRoomStatusSafe(
  state: UnifiedDatabaseState,
  roomId: string,
  nextStatus: RoomStatus,
  actor: DemoUser,
  reason = 'Cập nhật trạng thái từ bảng điều hành',
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const room = state.rooms.find((r) => r.id === roomId);
  if (!room) return { ok: false, error: 'Không tìm thấy phòng.' };

  const activeContract = state.contracts.find(
    (c) => c.roomId === roomId && (c.status === 'ACTIVE' || c.status === 'EXPIRING_SOON')
  );

  // Prevent flipping an actively leased room to AVAILABLE manually
  if (activeContract && nextStatus === 'AVAILABLE') {
    return {
      ok: false,
      error: `Không thể chuyển ${room.code} sang "Còn trống" vì hợp đồng của ${activeContract.tenantName} đang hiệu lực. Hãy thanh lý hợp đồng trước.`,
    };
  }

  const rooms = state.rooms.map((r) =>
    r.id === roomId
      ? {
          ...r,
          status: nextStatus,
          lastConfirmedAt: nextStatus === 'AVAILABLE' ? nowIso : r.lastConfirmedAt,
          updatedAt: nowIso,
        }
      : r
  );

  const historyEntry = {
    id: `rsh-${Date.now()}`,
    roomId,
    organizationId: room.organizationId,
    fromStatus: room.status,
    toStatus: nextStatus,
    reason,
    changedByUserId: actor.id,
    changedAt: nowIso,
  };

  const auditEntry = {
    id: `aud-st-${Date.now()}`,
    organizationId: room.organizationId,
    actorUserId: actor.id,
    actorName: actor.fullName,
    action: 'ROOM_STATUS_UPDATED',
    entityType: 'ROOM',
    entityId: roomId,
    summary: `Đổi trạng thái phòng ${room.code}: ${room.status} → ${nextStatus}.`,
    createdAt: nowIso,
  };

  return {
    ok: true,
    nextState: {
      ...state,
      rooms,
      roomStatusHistory: [historyEntry, ...state.roomStatusHistory],
      auditLogs: [auditEntry, ...state.auditLogs],
      updatedAt: nowIso,
    },
  };
}
