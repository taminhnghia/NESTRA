import type {
  DemoUser,
  RentalOffer,
  UnifiedDatabaseState,
} from '../types/domain';
import { calculateRoomTrueCost } from './costCalculatorService';

import { validateRentalSelection } from './rentalSelectionService';
import { authorizeEntityAction } from './permissionMatrixService';

export interface CreateOfferInput {
  listingId: string;
  roomId?: string;
  bedId?: string;
  offeredRent: number;
  depositAmount: number;
  leaseTermMonths: number;
  moveInDate: string;
  occupants: number;
  note: string;
  draftOnly?: boolean;
  expiresInDays?: number;
}

export function createRentalOffer(
  state: UnifiedDatabaseState,
  user: DemoUser,
  input: CreateOfferInput,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; offer: RentalOffer } | { ok: false; error: string } {
  const selCheck = validateRentalSelection(
    state,
    { listingId: input.listingId, roomId: input.roomId, bedId: input.bedId },
    { requireAvailable: true, blockSelfListing: true, actor: user }
  );
  if (!selCheck.ok) {
    return { ok: false, error: selCheck.error };
  }
  const { listing, room } = selCheck;
  if (!Number.isFinite(input.offeredRent) || input.offeredRent < 300_000) {
    return { ok: false, error: 'Giá đề nghị không hợp lệ (tối thiểu 300.000 đ).' };
  }

  const cost = calculateRoomTrueCost(
    { ...room, baseRent: Math.round(input.offeredRent) },
    {
      occupants: Math.max(1, input.occupants || 1),
      motorbikes: Math.min(2, Math.max(1, input.occupants || 1)),
      electricityKwh: 90,
      waterM3: 3 * Math.max(1, input.occupants || 1),
      hasAC: room.amenities.includes('dieu-hoa'),
      leaseTermMonths: Math.max(1, input.leaseTermMonths || 12),
    }
  );

  const host = state.users.find((u) => u.id === listing.landlordUserId);
  const expiresAt = new Date(
    new Date(nowIso).getTime() + (input.expiresInDays || 7) * 86_400_000
  ).toISOString();

  const offer: RentalOffer = {
    id: `off-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    listingId: listing.id,
    roomId: room.id,
    listingTitle: listing.title,
    roomCode: room.code,
    organizationId: listing.organizationId,
    renterUserId: user.id,
    renterName: user.fullName,
    hostUserId: listing.landlordUserId,
    hostName: host?.fullName || listing.landlordName,
    listedRent: room.baseRent,
    listedDeposit: room.depositAmount,
    offeredRent: Math.round(input.offeredRent),
    depositAmount: Math.round(Math.max(0, input.depositAmount)),
    leaseTermMonths: Math.max(1, input.leaseTermMonths || 12),
    moveInDate: input.moveInDate || nowIso.slice(0, 10),
    occupants: Math.max(1, input.occupants || 1),
    estimatedMonthlyTotal: cost.monthlyEstimatedTotal,
    status: input.draftOnly ? 'DRAFT' : 'SUBMITTED',
    revisions: [
      {
        version: 1,
        actorUserId: user.id,
        actorName: user.fullName,
        actorSide: 'RENTER',
        offeredRent: Math.round(input.offeredRent),
        depositAmount: Math.round(Math.max(0, input.depositAmount)),
        leaseTermMonths: Math.max(1, input.leaseTermMonths || 12),
        moveInDate: input.moveInDate || nowIso.slice(0, 10),
        note: input.note.trim(),
        createdAt: nowIso,
      },
    ],
    note: input.note.trim(),
    expiresAt,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    ok: true,
    offer,
    nextState: {
      ...state,
      rentalOffers: [offer, ...(state.rentalOffers || [])],
      updatedAt: nowIso,
    },
  };
}

function isOfferExpired(offer: RentalOffer, nowIso: string): boolean {
  return offer.status === 'EXPIRED' || new Date(offer.expiresAt).getTime() < new Date(nowIso).getTime();
}

export function counterRentalOffer(
  state: UnifiedDatabaseState,
  actor: DemoUser,
  offerId: string,
  input: {
    offeredRent: number;
    depositAmount: number;
    leaseTermMonths: number;
    moveInDate?: string;
    note: string;
  },
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; offer: RentalOffer } | { ok: false; error: string } {
  const offer = (state.rentalOffers || []).find((o) => o.id === offerId);
  if (!offer) return { ok: false, error: 'Không tìm thấy đề nghị giá.' };
  if (offer.status === 'ACCEPTED') {
    return { ok: false, error: 'Đề nghị đã được chấp nhận (bất biến — không thể chỉnh sửa/counter).' };
  }
  if (['REJECTED', 'WITHDRAWN', 'EXPIRED'].includes(offer.status) || isOfferExpired(offer, nowIso)) {
    return { ok: false, error: 'Đề nghị đã kết thúc hoặc hết hạn — không thể thương lượng tiếp.' };
  }
  const isRenter = actor.id === offer.renterUserId;
  const isHost = actor.id === offer.hostUserId || actor.organizationIds?.includes(offer.organizationId);
  const isAdmin = actor.role === 'admin' || actor.role === 'super_admin';
  if (!isRenter && !isHost && !isAdmin) {
    return { ok: false, error: 'Chỉ hai bên tham gia thương lượng mới có thể phản hồi giá.' };
  }

  const nextVersion = offer.revisions.length + 1;
  const feeDiff = offer.estimatedMonthlyTotal - offer.offeredRent;
  const newRent = Math.round(Math.max(300_000, input.offeredRent));
  const updated: RentalOffer = {
    ...offer,
    offeredRent: newRent,
    depositAmount: Math.round(Math.max(0, input.depositAmount)),
    leaseTermMonths: Math.max(1, input.leaseTermMonths),
    moveInDate: input.moveInDate || offer.moveInDate,
    estimatedMonthlyTotal: newRent + Math.max(0, feeDiff),
    note: input.note.trim(),
    status: 'COUNTERED',
    revisions: [
      ...offer.revisions,
      {
        version: nextVersion,
        actorUserId: actor.id,
        actorName: actor.fullName,
        actorSide: isRenter ? 'RENTER' : 'HOST',
        offeredRent: newRent,
        depositAmount: Math.round(Math.max(0, input.depositAmount)),
        leaseTermMonths: Math.max(1, input.leaseTermMonths),
        moveInDate: input.moveInDate || offer.moveInDate,
        note: input.note.trim(),
        createdAt: nowIso,
      },
    ],
    updatedAt: nowIso,
  };

  return {
    ok: true,
    offer: updated,
    nextState: {
      ...state,
      rentalOffers: (state.rentalOffers || []).map((o) => (o.id === offerId ? updated : o)),
      updatedAt: nowIso,
    },
  };
}

export function respondRentalOffer(
  state: UnifiedDatabaseState,
  actor: DemoUser,
  offerId: string,
  action: 'SUBMIT' | 'ACCEPT' | 'REJECT' | 'WITHDRAW',
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const offer = (state.rentalOffers || []).find((o) => o.id === offerId);
  if (!offer) return { ok: false, error: 'Không tìm thấy đề nghị giá.' };

  if (offer.status === 'ACCEPTED') {
    return { ok: false, error: 'Đề nghị đã chấp nhận là bản ghi bất biến, không thể thay đổi.' };
  }
  if (isOfferExpired(offer, nowIso) && action !== 'WITHDRAW') {
    return { ok: false, error: 'Đề nghị đã hết hạn.' };
  }

  const isRenter = actor.id === offer.renterUserId;
  const isHost = actor.id === offer.hostUserId || actor.organizationIds?.includes(offer.organizationId);
  const isAdmin = actor.role === 'admin' || actor.role === 'super_admin';

  if (action === 'WITHDRAW') {
    if (!isRenter && !isAdmin) return { ok: false, error: 'Chỉ người thuê gửi đề nghị mới có thể rút.' };
    if (!['DRAFT', 'SUBMITTED', 'COUNTERED'].includes(offer.status)) {
      return { ok: false, error: 'Trạng thái hiện tại không thể rút.' };
    }
  } else if (action === 'SUBMIT') {
    if (!isRenter && !isAdmin) return { ok: false, error: 'Chỉ người tạo mới có thể gửi bản nháp.' };
    if (offer.status !== 'DRAFT') return { ok: false, error: 'Chỉ bản nháp mới có thể gửi.' };
  } else {
    if (!isRenter && !isHost && !isAdmin) {
      return { ok: false, error: 'Bạn không có quyền phản hồi đề nghị này.' };
    }
    if (!['SUBMITTED', 'COUNTERED'].includes(offer.status)) {
      return { ok: false, error: 'Đề nghị không ở trạng thái có thể chấp nhận hoặc từ chối.' };
    }
    const lastRev = offer.revisions[offer.revisions.length - 1];
    const isLastActor = Boolean(lastRev && lastRev.actorUserId === actor.id);
    const decision = authorizeEntityAction(
      { userId: actor.id, role: actor.role, organizationIds: actor.organizationIds || [] },
      action === 'ACCEPT' ? 'APPROVE' : 'UPDATE',
      {
        entityType: 'OFFER',
        ownerUserId: offer.renterUserId,
        participantUserIds: [offer.renterUserId, offer.hostUserId],
        organizationId: offer.organizationId,
        isLastActor,
      }
    );
    if (!decision.allowed && !isAdmin) {
      return {
        ok: false,
        error:
          decision.reasonCode === 'DENIED_SELF_APPROVAL'
            ? 'Không thể tự chấp nhận mức giá do chính mình vừa đưa ra.'
            : 'Bạn không có quyền phản hồi đề nghị này.',
      };
    }
    if (action === 'ACCEPT' && lastRev) {
      // A party cannot self-accept its own latest offer/counter
      if (lastRev.actorSide === 'RENTER' && isRenter && !isHost && !isAdmin) {
        return { ok: false, error: 'Bạn không thể tự chấp nhận mức giá do chính mình vừa đưa ra.' };
      }
      if (lastRev.actorSide === 'HOST' && isHost && !isRenter && !isAdmin) {
        return { ok: false, error: 'Chủ nhà không thể tự chấp nhận mức phản đề xuất của chính mình.' };
      }
    }
  }

  const nextStatus =
    action === 'SUBMIT'
      ? 'SUBMITTED'
      : action === 'ACCEPT'
        ? 'ACCEPTED'
        : action === 'REJECT'
          ? 'REJECTED'
          : 'WITHDRAWN';

  return {
    ok: true,
    nextState: {
      ...state,
      rentalOffers: (state.rentalOffers || []).map((o) =>
        o.id === offerId
          ? {
              ...o,
              status: nextStatus,
              acceptedAt: nextStatus === 'ACCEPTED' ? nowIso : o.acceptedAt,
              updatedAt: nowIso,
            }
          : o
      ),
      updatedAt: nowIso,
    },
  };
}
