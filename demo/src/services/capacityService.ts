import type { Bed, Room } from '../types/domain';

export interface RoomCapacityCheck {
  canRentWholeRoom: boolean;
  canRentBed: boolean;
  availableBeds: number;
  occupiedBeds: number;
  reason?: string;
}

/**
 * Prevents double-selling capacity between whole-room leases and per-bed leases.
 * - If any bed in a room is OCCUPIED, the whole room cannot be rented as an exclusive unit.
 * - If the whole room is OCCUPIED or RESERVED, individual beds cannot be sold separately.
 */
export function evaluateRoomBedCapacity(room: Room, beds: Bed[]): RoomCapacityCheck {
  const roomBeds = beds.filter((b) => b.roomId === room.id);
  const occupiedBeds = roomBeds.filter((b) => b.status === 'OCCUPIED').length;
  const availableBeds = roomBeds.filter((b) => b.status === 'AVAILABLE').length;

  if (room.status === 'MAINTENANCE' || room.status === 'INACTIVE') {
    return {
      canRentWholeRoom: false,
      canRentBed: false,
      availableBeds: 0,
      occupiedBeds,
      reason: 'Phòng đang bảo trì hoặc ngừng hoạt động.',
    };
  }

  if (room.status === 'OCCUPIED' || room.status === 'RESERVED') {
    return {
      canRentWholeRoom: false,
      canRentBed: false,
      availableBeds: 0,
      occupiedBeds: Math.max(occupiedBeds, room.totalBeds || occupiedBeds),
      reason: 'Phòng đã được thuê nguyên phòng hoặc đang giữ chỗ — không thể bán trùng theo giường.',
    };
  }

  if (occupiedBeds > 0) {
    return {
      canRentWholeRoom: false,
      canRentBed: availableBeds > 0,
      availableBeds,
      occupiedBeds,
      reason: `Đang có ${occupiedBeds} giường đã có người ở — chỉ có thể cho thuê giường còn trống.`,
    };
  }

  return {
    canRentWholeRoom: true,
    canRentBed: roomBeds.length === 0 ? (room.totalBeds || 0) > 0 : availableBeds > 0,
    availableBeds: roomBeds.length > 0 ? availableBeds : room.totalBeds || 0,
    occupiedBeds: 0,
  };
}
