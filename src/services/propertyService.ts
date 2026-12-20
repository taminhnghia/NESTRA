import type { RentalCategory } from '../types/rental';
import type { DemoUser, Room, UnifiedDatabaseState } from '../types/domain';

export interface CreateRoomInput {
  buildingId: string;
  code: string;
  floor: number;
  area: number;
  baseRent: number;
  depositAmount?: number;
  category?: Exclude<RentalCategory, 'all'>;
  maxOccupants?: number;
}

export function createRoom(
  state: UnifiedDatabaseState,
  input: CreateRoomInput,
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; room: Room } | { ok: false; error: string } {
  const bld = state.buildings.find((b) => b.id === input.buildingId);
  if (!bld) return { ok: false, error: 'Không tìm thấy tòa nhà.' };
  const code = input.code.trim().toUpperCase();
  if (!code) return { ok: false, error: 'Vui lòng nhập mã phòng.' };
  if (state.rooms.some((r) => r.buildingId === bld.id && r.code.toUpperCase() === code)) {
    return { ok: false, error: `Mã phòng ${code} đã tồn tại trong tòa nhà ${bld.name}.` };
  }
  if (!Number.isFinite(input.baseRent) || input.baseRent < 300_000) {
    return { ok: false, error: 'Giá thuê phải từ 300.000 đ/tháng trở lên.' };
  }

  const floorNum = Math.max(1, Math.floor(input.floor || 1));
  const floorId = `fl-${bld.id}-${floorNum}`;
  const hasFloor = state.floors.some((f) => f.id === floorId);

  const room: Room = {
    id: `rm-${Date.now()}`,
    organizationId: bld.organizationId,
    buildingId: bld.id,
    floorId,
    floor: floorNum,
    code,
    category: input.category || 'phong-tro',
    area: Math.max(8, Number(input.area) || 25),
    maxOccupants: Math.max(1, input.maxOccupants || 2),
    baseRent: Math.round(input.baseRent),
    depositAmount: Math.round(input.depositAmount || input.baseRent),
    status: 'AVAILABLE',
    lastConfirmedAt: nowIso,
    electricityRate: 3500,
    electricityMode: 'PER_KWH',
    waterRate: 100000,
    waterMode: 'PER_PERSON',
    internetFee: 0,
    internetMode: 'INCLUDED',
    parkingFee: 0,
    parkingMode: 'INCLUDED',
    garbageFee: 25000,
    managementFee: 0,
    amenities: ['dieu-hoa', 'wifi', 'gio-tu-do'],
    prevElectricityReading: 0,
    currElectricityReading: 0,
    prevWaterReading: 0,
    currWaterReading: 0,
    updatedAt: nowIso,
  };

  return {
    ok: true,
    room,
    nextState: {
      ...state,
      floors: hasFloor ? state.floors : [...state.floors, { id: floorId, buildingId: bld.id, number: floorNum, label: `Tầng ${floorNum}` }],
      rooms: [room, ...state.rooms],
      auditLogs: [
        {
          id: `aud-rm-${Date.now()}`,
          organizationId: bld.organizationId,
          actorUserId: actor.id,
          actorName: actor.fullName,
          action: 'ROOM_CREATED',
          entityType: 'ROOM',
          entityId: room.id,
          summary: `Thêm phòng mới ${room.code} tại ${bld.name} (${room.baseRent.toLocaleString('vi-VN')} đ/tháng).`,
          createdAt: nowIso,
        },
        ...state.auditLogs,
      ],
      updatedAt: nowIso,
    },
  };
}

/**
 * Updating room pricing modifies the SINGLE source of truth (`Room.baseRent`),
 * so linked Marketplace listings automatically reflect the new price while
 * historical frozen invoices stay completely untouched!
 */
export function updateRoomPricing(
  state: UnifiedDatabaseState,
  roomId: string,
  baseRent: number,
  depositAmount: number | undefined,
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const room = state.rooms.find((r) => r.id === roomId);
  if (!room) return { ok: false, error: 'Không tìm thấy phòng.' };
  if (!Number.isFinite(baseRent) || baseRent < 300_000) {
    return { ok: false, error: 'Giá thuê không hợp lệ (tối thiểu 300.000 đ/tháng).' };
  }
  const cleanRent = Math.round(baseRent);
  const cleanDeposit =
    depositAmount !== undefined && Number.isFinite(depositAmount) && depositAmount >= 0
      ? Math.round(depositAmount)
      : room.depositAmount;

  return {
    ok: true,
    nextState: {
      ...state,
      rooms: state.rooms.map((r) =>
        r.id === roomId ? { ...r, baseRent: cleanRent, depositAmount: cleanDeposit, updatedAt: nowIso } : r
      ),
      auditLogs: [
        {
          id: `aud-price-${Date.now()}`,
          organizationId: room.organizationId,
          actorUserId: actor.id,
          actorName: actor.fullName,
          action: 'ROOM_PRICE_UPDATED',
          entityType: 'ROOM',
          entityId: roomId,
          summary: `Cập nhật giá phòng ${room.code}: ${room.baseRent.toLocaleString('vi-VN')} → ${cleanRent.toLocaleString('vi-VN')} đ/tháng (đã đồng bộ sang tin đăng, giữ nguyên hóa đơn đã phát hành).`,
          createdAt: nowIso,
        },
        ...state.auditLogs,
      ],
      updatedAt: nowIso,
    },
  };
}
