import type {
  DemoUser,
  ReviewRatings,
  ReviewType,
  UnifiedDatabaseState,
  VerifiedReview,
} from '../types/domain';
import { hasPermission } from './authService';

export interface ReviewEligibility {
  eligible: boolean;
  type?: ReviewType;
  sourceEntityId?: string;
  reason?: string;
}

/**
 * Checks whether a user can post a VERIFIED review for a listing:
 * - TENANT review requires valid Occupancy or active/terminated Contract for that room
 * - VIEWED review requires a COMPLETED viewing Appointment for that listing/room
 */
export function checkReviewEligibility(
  state: UnifiedDatabaseState,
  user: DemoUser,
  listingId: string,
  roomId: string
): ReviewEligibility {
  if (user.role === 'guest') {
    return { eligible: false, reason: 'Vui lòng chuyển sang tài khoản người tìm thuê hoặc cư dân để gửi đánh giá.' };
  }

  // 1. Check tenant occupancy/contract first (strongest verification)
  const profiles = state.tenantProfiles.filter((tp) => tp.userId === user.id);
  const profileIds = new Set(profiles.map((p) => p.id));
  const occupancy = state.occupancies.find(
    (o) => o.roomId === roomId && profileIds.has(o.tenantProfileId)
  );
  if (occupancy) {
    return { eligible: true, type: 'TENANT', sourceEntityId: occupancy.id };
  }
  const contract = state.contracts.find(
    (c) =>
      c.roomId === roomId &&
      profileIds.has(c.tenantProfileId) &&
      (c.status === 'ACTIVE' || c.status === 'EXPIRING_SOON' || c.status === 'TERMINATED' || c.status === 'EXPIRED')
  );
  if (contract) {
    return { eligible: true, type: 'TENANT', sourceEntityId: contract.id };
  }

  // 2. Check completed viewing appointment
  const completedApt = state.appointments.find(
    (a) =>
      (a.listingId === listingId || a.roomId === roomId) &&
      a.status === 'COMPLETED' &&
      (a.seekerUserId === user.id ||
        (user.phone && a.visitorPhone.replace(/\D/g, '') === user.phone.replace(/\D/g, '')))
  );
  if (completedApt) {
    return { eligible: true, type: 'VIEWED', sourceEntityId: completedApt.id };
  }

  return {
    eligible: false,
    reason: 'Chỉ người đã xem phòng (lịch COMPLETED) hoặc đang/đã thuê phòng hợp lệ mới có thể gửi đánh giá xác thực.',
  };
}

export interface CreateReviewInput {
  listingId: string;
  roomId: string;
  ratings: ReviewRatings;
  comment: string;
  images?: string[];
}

export function createVerifiedReview(
  state: UnifiedDatabaseState,
  user: DemoUser,
  input: CreateReviewInput,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; review: VerifiedReview } | { ok: false; error: string } {
  const eligibility = checkReviewEligibility(state, user, input.listingId, input.roomId);
  if (!eligibility.eligible || !eligibility.type || !eligibility.sourceEntityId) {
    return { ok: false, error: eligibility.reason || 'Không đủ điều kiện gửi đánh giá.' };
  }

  const cleanComment = input.comment.trim();
  if (cleanComment.length < 10) {
    return { ok: false, error: 'Nội dung đánh giá tối thiểu 10 ký tự.' };
  }

  const alreadyReviewed = (state.reviews || []).some(
    (r) => r.sourceEntityId === eligibility.sourceEntityId && r.authorUserId === user.id
  );
  if (alreadyReviewed) {
    return { ok: false, error: 'Bạn đã đánh giá lượt xem/hợp đồng này rồi.' };
  }

  const clamp = (v: number) => Math.max(1, Math.min(5, Math.round(v || 5)));
  const r = input.ratings;
  const normalizedRatings: ReviewRatings = {
    accuracy: clamp(r.accuracy),
    quality: clamp(r.quality),
    costTransparency: clamp(r.costTransparency),
    location: clamp(r.location),
    amenities: clamp(r.amenities),
    hostResponse: clamp(r.hostResponse),
    maintenance: clamp(r.maintenance),
    overall: Math.round(
      ((clamp(r.accuracy) +
        clamp(r.quality) +
        clamp(r.costTransparency) +
        clamp(r.location) +
        clamp(r.amenities) +
        clamp(r.hostResponse) +
        clamp(r.maintenance)) /
        7) *
        10
    ) / 10,
  };

  const review: VerifiedReview = {
    id: `rev-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    listingId: input.listingId,
    roomId: input.roomId,
    authorUserId: user.id,
    authorName: user.fullName,
    type: eligibility.type,
    sourceEntityId: eligibility.sourceEntityId,
    ratings: normalizedRatings,
    comment: cleanComment,
    images: input.images || [],
    helpfulCount: 0,
    reportedCount: 0,
    status: 'PUBLISHED',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    ok: true,
    review,
    nextState: {
      ...state,
      reviews: [review, ...(state.reviews || [])],
      updatedAt: nowIso,
    },
  };
}

export function addOwnerResponseToReview(
  state: UnifiedDatabaseState,
  reviewId: string,
  owner: DemoUser,
  text: string,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  if (!hasPermission(owner, 'host:access')) {
    return { ok: false, error: 'Chỉ chủ nhà hoặc quản lý mới được phản hồi đánh giá.' };
  }
  const clean = text.trim();
  if (!clean) return { ok: false, error: 'Vui lòng nhập nội dung phản hồi.' };
  return {
    ok: true,
    nextState: {
      ...state,
      reviews: (state.reviews || []).map((r) =>
        r.id === reviewId
          ? {
              ...r,
              ownerResponse: {
                text: clean,
                respondedByUserId: owner.id,
                respondedAt: nowIso,
              },
              updatedAt: nowIso,
            }
          : r
      ),
      updatedAt: nowIso,
    },
  };
}

export function reportReview(
  state: UnifiedDatabaseState,
  reviewId: string,
  nowIso: string = new Date().toISOString()
): UnifiedDatabaseState {
  return {
    ...state,
    reviews: (state.reviews || []).map((r) =>
      r.id === reviewId
        ? { ...r, reportedCount: r.reportedCount + 1, status: 'FLAGGED', updatedAt: nowIso }
        : r
    ),
    updatedAt: nowIso,
  };
}

/**
 * Only Admin / Super Admin can moderate or hide reviews (landlords cannot delete negative valid reviews!).
 */
export function moderateReview(
  state: UnifiedDatabaseState,
  reviewId: string,
  admin: DemoUser,
  nextStatus: 'PUBLISHED' | 'HIDDEN',
  note: string,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  if (!hasPermission(admin, 'admin:access')) {
    return { ok: false, error: 'Chủ nhà không được tự xóa đánh giá bất lợi hợp lệ. Chỉ Quản trị viên mới có quyền kiểm duyệt.' };
  }
  return {
    ok: true,
    nextState: {
      ...state,
      reviews: (state.reviews || []).map((r) =>
        r.id === reviewId ? { ...r, status: nextStatus, moderationNote: note, updatedAt: nowIso } : r
      ),
      auditLogs: [
        {
          id: `aud-rev-${Date.now()}`,
          actorUserId: admin.id,
          actorName: admin.fullName,
          action: 'REVIEW_MODERATED',
          entityType: 'REVIEW',
          entityId: reviewId,
          summary: `Kiểm duyệt đánh giá ${reviewId} → ${nextStatus}. Ghi chú: ${note}`,
          createdAt: nowIso,
        },
        ...state.auditLogs,
      ],
      updatedAt: nowIso,
    },
  };
}

export function computeListingReviewSummary(state: UnifiedDatabaseState, listingId: string) {
  const list = (state.reviews || []).filter((r) => r.listingId === listingId && r.status !== 'HIDDEN');
  if (list.length === 0) return null;
  const avg = Math.round((list.reduce((s, r) => s + r.ratings.overall, 0) / list.length) * 10) / 10;
  return {
    count: list.length,
    averageOverall: avg,
    reviews: list,
  };
}
