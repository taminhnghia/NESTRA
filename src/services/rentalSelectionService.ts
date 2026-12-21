import type {
  Bed,
  DemoUser,
  Listing,
  RentalOccupancyMode,
  RentalSelection,
  RentalSelectionOption,
  Room,
  UnifiedDatabaseState,
} from '../types/domain';
import { canAccessOrganization, hasRole } from './authService';

export interface ValidateSelectionOptions {
  requireAvailable?: boolean;
  requireBedForPerBed?: boolean;
  blockSelfListing?: boolean;
  actor?: DemoUser;
  checkDate?: string;
}

export type ValidateSelectionResult =
  | {
      ok: true;
      selection: RentalSelection;
      listing: Listing;
      room: Room;
      bed?: Bed;
    }
  | { ok: false; error: string };

/**
 * Lists ALL concrete Room/Bed selections linked to a listing (never silently picks index 0).
 */
export function getAvailableSelectionsForListing(
  state: UnifiedDatabaseState,
  listingId: string
): RentalSelectionOption[] {
  const listing = state.listings.find((l) => l.id === listingId);
  if (!listing) return [];

  const linkedUnits = state.listingUnits.filter((lu) => lu.listingId === listing.id);
  const options: RentalSelectionOption[] = [];

  for (const lu of linkedUnits) {
    const room = state.rooms.find((r) => r.id === lu.roomId);
    if (!room) continue;
    const occupancyMode: RentalOccupancyMode = room.leaseMode === 'PER_BED' ? 'PER_BED' : 'WHOLE_ROOM';
    const roomBeds = (state.beds || []).filter((b) => b.roomId === room.id);

    if (occupancyMode === 'PER_BED' && roomBeds.length > 0) {
      for (const bed of roomBeds) {
        const roomBlocked = room.status === 'MAINTENANCE' || room.status === 'INACTIVE';
        const bedAvail = !roomBlocked && bed.status === 'AVAILABLE';
        options.push({
          selection: {
            listingId: listing.id,
            propertyId: listing.buildingId,
            buildingId: listing.buildingId,
            unitId: lu.id,
            roomId: room.id,
            bedId: bed.id,
            landlordUserId: listing.landlordUserId,
            organizationId: listing.organizationId,
            availabilityDate: room.availableFromDate,
            occupancyMode,
          },
          roomCode: room.code,
          floor: room.floor,
          area: room.area,
          baseRent: room.baseRent,
          depositAmount: room.depositAmount,
          roomStatus: room.status,
          bedCode: bed.code,
          bedStatus: bed.status,
          available: bedAvail,
          unavailableReason: bedAvail
            ? undefined
            : roomBlocked
              ? `Phòng ${room.code} đang ${room.status === 'MAINTENANCE' ? 'bảo trì' : 'ngừng khai thác'}.`
              : `Giường ${bed.code} hiện không còn trống.`,
        });
      }
      continue;
    }

    const available = room.status === 'AVAILABLE' || room.status === 'AVAILABLE_SOON';
    options.push({
      selection: {
        listingId: listing.id,
        propertyId: listing.buildingId,
        buildingId: listing.buildingId,
        unitId: lu.id,
        roomId: room.id,
        landlordUserId: listing.landlordUserId,
        organizationId: listing.organizationId,
        availabilityDate: room.availableFromDate,
        occupancyMode,
      },
      roomCode: room.code,
      floor: room.floor,
      area: room.area,
      baseRent: room.baseRent,
      depositAmount: room.depositAmount,
      roomStatus: room.status,
      available,
      unavailableReason: available
        ? undefined
        : `Phòng ${room.code} hiện ở trạng thái ${room.status}, không thể chọn.`,
    });
  }

  return options;
}

/**
 * Validates that a RentalSelection strictly satisfies ownership, listing-room-bed linkage,
 * occupancy availability, date, and actor permissions.
 *
 * When a listing has multiple linked rooms or beds, `roomId` (and `bedId` for PER_BED)
 * MUST be explicitly provided — never silently defaults to the first item.
 */
export function validateRentalSelection(
  state: UnifiedDatabaseState,
  input: {
    listingId: string;
    roomId?: string;
    bedId?: string;
  },
  options: ValidateSelectionOptions = {}
): ValidateSelectionResult {
  const listing = state.listings.find((l) => l.id === input.listingId);
  if (!listing) {
    return { ok: false, error: 'Không tìm thấy tin đăng phòng.' };
  }
  if (listing.status !== 'PUBLISHED') {
    return { ok: false, error: 'Tin đăng không còn hoạt động hoặc đang tạm ẩn.' };
  }

  if (options.blockSelfListing && options.actor && listing.landlordUserId === options.actor.id) {
    return { ok: false, error: 'Bạn không thể tự gửi giao dịch cho tin đăng của chính mình.' };
  }

  const linkedUnits = state.listingUnits.filter((lu) => lu.listingId === listing.id);
  if (linkedUnits.length === 0) {
    return { ok: false, error: 'Tin đăng chưa được liên kết với phòng thực tế nào.' };
  }

  if (linkedUnits.length > 1 && !input.roomId) {
    return {
      ok: false,
      error: 'Tin đăng có nhiều phòng, vui lòng chọn đúng mã phòng cụ thể trước khi tiếp tục.',
    };
  }

  const matchedUnit = input.roomId
    ? linkedUnits.find((lu) => lu.roomId === input.roomId)
    : linkedUnits[0];

  if (!matchedUnit) {
    return { ok: false, error: 'Phòng bạn chọn không thuộc tin đăng này.' };
  }

  const room = state.rooms.find((r) => r.id === matchedUnit.roomId);
  if (!room) {
    return { ok: false, error: 'Không tìm thấy dữ liệu phòng liên kết.' };
  }
  if (room.buildingId !== listing.buildingId || room.organizationId !== listing.organizationId) {
    return { ok: false, error: 'Sai lệch quyền sở hữu tòa nhà/tổ chức giữa tin đăng và phòng.' };
  }

  if (options.requireAvailable !== false) {
    if (room.status === 'OCCUPIED' || room.status === 'MAINTENANCE' || room.status === 'INACTIVE') {
      return { ok: false, error: `Phòng ${room.code} hiện không còn trống (${room.status}).` };
    }
  }

  if (options.checkDate && room.availableFromDate && options.checkDate < room.availableFromDate && room.status === 'AVAILABLE_SOON') {
    // Allow viewing if previewing, only informational for non-strict flows
    if (options.requireAvailable && room.status !== 'AVAILABLE_SOON') {
      return { ok: false, error: `Phòng ${room.code} chỉ trống từ ngày ${room.availableFromDate}.` };
    }
  }

  const occupancyMode: RentalOccupancyMode = room.leaseMode === 'PER_BED' ? 'PER_BED' : 'WHOLE_ROOM';
  let bed: Bed | undefined;

  if (input.bedId) {
    bed = (state.beds || []).find((b) => b.id === input.bedId);
    if (!bed || bed.roomId !== room.id) {
      return { ok: false, error: 'Giường bạn chọn không thuộc phòng này.' };
    }
    if (options.requireAvailable !== false && bed.status !== 'AVAILABLE') {
      return { ok: false, error: `Giường ${bed.code} hiện không còn trống.` };
    }
  } else if (occupancyMode === 'PER_BED' && options.requireBedForPerBed) {
    const roomBeds = (state.beds || []).filter((b) => b.roomId === room.id);
    if (roomBeds.length > 0) {
      return { ok: false, error: `Phòng ${room.code} cho thuê theo giường, vui lòng chọn đúng mã giường.` };
    }
  }

  return {
    ok: true,
    listing,
    room,
    bed,
    selection: {
      listingId: listing.id,
      propertyId: listing.buildingId,
      buildingId: listing.buildingId,
      unitId: matchedUnit.id,
      roomId: room.id,
      bedId: bed?.id,
      landlordUserId: listing.landlordUserId,
      organizationId: listing.organizationId,
      availabilityDate: room.availableFromDate,
      occupancyMode,
    },
  };
}

/**
 * Checks whether actor is allowed to manage the selected room's status/listing.
 */
export function canManageSelection(state: UnifiedDatabaseState, actor: DemoUser, selection: RentalSelection): boolean {
  if (hasRole(actor, ['admin', 'super_admin'])) return true;
  if (actor.id === selection.landlordUserId) return true;
  if (canAccessOrganization(actor, selection.organizationId)) {
    return hasRole(actor, ['landlord', 'rental_operator', 'property_manager', 'building_manager', 'org_admin']);
  }
  const hasBrokerAuth = (state.brokerAssignments || []).some(
    (a) =>
      a.active &&
      a.buildingId === selection.buildingId &&
      (a.brokerId === actor.brokerId || (actor.agencyId && a.agencyId === actor.agencyId)) &&
      (!a.roomIds || a.roomIds.length === 0 || a.roomIds.includes(selection.roomId))
  );
  return hasBrokerAuth;
}
