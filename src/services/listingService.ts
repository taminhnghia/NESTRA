import type { AmenityKey, RentalCategory } from '../types/rental';
import type { DemoUser, Listing, MarketplaceListingView, Room, UnifiedDatabaseState } from '../types/domain';
import { evaluateRoomAvailability } from './availabilityService';
import { describeRoomFees } from './costCalculatorService';
import { formatRelativeTimeVi, toSlug } from '../utils/slug';
import { normalizeListingImages } from '../utils/imageUpload';

export function buildMarketplaceListings(
  state: UnifiedDatabaseState,
  options: { includeHiddenStale?: boolean; nowMs?: number } = {}
): MarketplaceListingView[] {
  const nowMs = options.nowMs ?? Date.now();
  const views: MarketplaceListingView[] = [];

  for (const listing of state.listings) {
    if (listing.status === 'HIDDEN' || listing.status === 'DRAFT') continue;
    const unit = state.listingUnits.find((lu) => lu.listingId === listing.id && lu.isPrimary)
      || state.listingUnits.find((lu) => lu.listingId === listing.id);
    if (!unit) continue;
    const room = state.rooms.find((r) => r.id === unit.roomId);
    const building = state.buildings.find((b) => b.id === (room?.buildingId || listing.buildingId));
    if (!room || !building) continue;

    const availability = evaluateRoomAvailability(
      room.status,
      room.lastConfirmedAt,
      nowMs,
      state.availabilityPolicy
    );
    if (!options.includeHiddenStale && availability.isStaleHidden) {
      continue;
    }

    const unitRoomIds = state.listingUnits
      .filter((lu) => lu.listingId === listing.id)
      .map((lu) => lu.roomId);

    const feeText = describeRoomFees(room);
    const postedTs = new Date(listing.postedAt).getTime();
    const postedHoursAgo = Number.isFinite(postedTs)
      ? Math.max(0, Math.floor((nowMs - postedTs) / 3_600_000))
      : 0;

    views.push({
      id: listing.id,
      slug: listing.slug,
      roomId: room.id,
      buildingId: building.id,
      organizationId: room.organizationId,
      landlordUserId: listing.landlordUserId,
      title: listing.title,
      category: room.category,
      price: room.baseRent,
      deposit: room.depositAmount,
      area: room.area,
      city: building.city,
      district: building.district,
      ward: building.ward,
      address: building.address,
      buildingName: building.name,
      buildingSlug: building.slug,
      roomCode: room.code,
      roomStatus: room.status,
      lastConfirmedAt: room.lastConfirmedAt,
      hoursSinceConfirmed: availability.hoursSinceConfirmed,
      isStaleHidden: availability.isStaleHidden,
      isAgeing: availability.isAgeing,
      images: listing.images,
      verified: listing.verified,
      hasVideoReview: listing.hasVideoReview,
      videoDuration: listing.videoDuration,
      videoChapters: listing.videoChapters,
      postedHoursAgo,
      postedLabel: formatRelativeTimeVi(listing.postedAt, nowMs),
      electricityFee: feeText.electricityFee,
      waterFee: feeText.waterFee,
      internetFee: feeText.internetFee,
      parkingFee: feeText.parkingFee,
      garbageFee: room.garbageFee,
      managementFee: room.managementFee,
      maxOccupants: room.maxOccupants,
      amenities: room.amenities,
      nearbyPlaces: building.nearbyPlaces,
      description: listing.description,
      landlordName: listing.landlordName,
      landlordSlug: toSlug(listing.landlordName),
      landlordPhone: listing.landlordPhone,
      landlordRole: listing.landlordRole,
      landlordResponseRate: listing.landlordResponseRate,
      isUserPosted: listing.isUserPosted,
      latitude: building.latitude,
      longitude: building.longitude,
      coordinatesVerified: building.coordinatesVerified ?? false,
      unitRoomIds,
      propertyType: room.propertyType,
      leaseMode: room.leaseMode,
      room,
    });
  }

  return views;
}

export interface CreateUnifiedListingInput {
  title: string;
  category: Exclude<RentalCategory, 'all'>;
  city: string;
  district: string;
  address: string;
  price: number;
  deposit: number;
  area: number;
  maxOccupants: number;
  electricityRate: number;
  waterRate: number;
  amenities: AmenityKey[];
  description: string;
  imageUrl: string;
  images?: string[];
  landlordName: string;
  landlordPhone: string;
}

export function createUnifiedListing(
  state: UnifiedDatabaseState,
  input: CreateUnifiedListingInput,
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; listingId: string } | { ok: false; error: string } {
  if (!input.title.trim() || !input.address.trim() || !input.landlordName.trim() || !input.landlordPhone.trim()) {
    return { ok: false, error: 'Vui lòng điền đầy đủ tiêu đề, địa chỉ, tên và số điện thoại.' };
  }
  if (!Number.isFinite(input.price) || input.price < 300_000) {
    return { ok: false, error: 'Mức giá thuê tối thiểu 300.000 đ/tháng.' };
  }

  const matchedBuilding =
    state.buildings.find((b) => b.city === input.city) || state.buildings[0];
  if (!matchedBuilding) {
    return {
      ok: false,
      error: 'Chưa có tòa nhà hoặc tổ chức nào trên hệ thống. Vui lòng tạo tòa nhà trước khi đăng tin.',
    };
  }
  const id = `user-${Date.now()}`;
  const roomId = `rm-u-${Date.now()}`;

  const room: Room = {
    id: roomId,
    organizationId: matchedBuilding.organizationId,
    buildingId: matchedBuilding.id,
    floorId: `fl-${matchedBuilding.id}-1`,
    floor: 1,
    code: `TIN.${String(state.rooms.length + 1).padStart(2, '0')}`,
    category: input.category,
    area: Math.max(8, input.area),
    maxOccupants: Math.max(1, input.maxOccupants),
    baseRent: Math.round(input.price),
    depositAmount: Math.round(input.deposit || input.price),
    status: 'AVAILABLE',
    lastConfirmedAt: nowIso,
    electricityRate: input.electricityRate || 3500,
    electricityMode: 'PER_KWH',
    waterRate: input.waterRate || 100000,
    waterMode: 'PER_PERSON',
    internetFee: 0,
    internetMode: 'INCLUDED',
    parkingFee: 0,
    parkingMode: 'UNKNOWN',
    garbageFee: 0,
    managementFee: 0,
    amenities: input.amenities,
    prevElectricityReading: 0,
    currElectricityReading: 0,
    prevWaterReading: 0,
    currWaterReading: 0,
    updatedAt: nowIso,
  };

  const listing: Listing = {
    id,
    slug: `${toSlug(input.title)}-${id}`,
    organizationId: matchedBuilding.organizationId,
    buildingId: matchedBuilding.id,
    landlordUserId: actor.id,
    title: input.title.trim(),
    category: input.category,
    images: normalizeListingImages(input.images, input.imageUrl),
    hasVideoReview: false,
    description:
      input.description.trim() ||
      'Phòng sạch sẽ, thoáng mát, an ninh đảm bảo. Liên hệ trực tiếp chủ nhà để hẹn xem phòng.',
    landlordName: input.landlordName.trim(),
    landlordPhone: input.landlordPhone.trim(),
    landlordRole: 'Chủ nhà đăng tin',
    landlordResponseRate: 'Mới đăng trên NESTRA',
    postedAt: nowIso,
    verified: false,
    status: 'PUBLISHED',
    isUserPosted: true,
  };

  return {
    ok: true,
    listingId: id,
    nextState: {
      ...state,
      rooms: [room, ...state.rooms],
      listings: [listing, ...state.listings],
      listingUnits: [{ id: `lu-${id}`, listingId: id, roomId, isPrimary: true }, ...state.listingUnits],
      verifications: [
        { id: `ver-${id}`, listingId: id, roomId, status: 'PENDING', note: 'Tin đăng mới chờ kiểm duyệt NESTRA Verify.' },
        ...state.verifications,
      ],
      updatedAt: nowIso,
    },
  };
}

export function deleteUnifiedListing(
  state: UnifiedDatabaseState,
  listingId: string
): UnifiedDatabaseState {
  return {
    ...state,
    listings: state.listings.filter((l) => l.id !== listingId),
    listingUnits: state.listingUnits.filter((lu) => lu.listingId !== listingId),
    savedListingIds: state.savedListingIds.filter((id) => id !== listingId),
    compareListingIds: state.compareListingIds.filter((id) => id !== listingId),
    updatedAt: new Date().toISOString(),
  };
}

export function toggleListingVerification(
  state: UnifiedDatabaseState,
  listingId: string,
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): UnifiedDatabaseState {
  const target = state.listings.find((l) => l.id === listingId);
  if (!target) return state;
  const nextVerified = !target.verified;

  return {
    ...state,
    listings: state.listings.map((l) =>
      l.id === listingId ? { ...l, verified: nextVerified } : l
    ),
    verifications: state.verifications.map((v) =>
      v.listingId === listingId
        ? {
            ...v,
            status: nextVerified ? 'VERIFIED' : 'REVOKED',
            verifiedByUserId: actor.id,
            verifiedAt: nowIso,
            note: nextVerified ? 'Admin cấp nhãn NESTRA Verify (Demo).' : 'Admin thu hồi nhãn xác thực.',
          }
        : v
    ),
    auditLogs: [
      {
        id: `aud-ver-${Date.now()}`,
        organizationId: target.organizationId,
        actorUserId: actor.id,
        actorName: actor.fullName,
        action: nextVerified ? 'VERIFY_APPROVED' : 'VERIFY_REVOKED',
        entityType: 'LISTING',
        entityId: listingId,
        summary: `${nextVerified ? 'Cấp' : 'Thu hồi'} nhãn NESTRA Verify cho "${target.title}".`,
        createdAt: nowIso,
      },
      ...state.auditLogs,
    ],
    updatedAt: nowIso,
  };
}
