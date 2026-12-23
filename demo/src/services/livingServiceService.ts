import type {
  DemoUser,
  LivingServiceCategoryKey,
  LivingServiceDispute,
  LivingServiceQuote,
  LivingServiceRequest,
  LivingServiceReview,
  LivingServiceWorkflowStatus,
  UnifiedDatabaseState,
} from '../types/domain';

export const VALID_SERVICE_TRANSITIONS: Record<LivingServiceWorkflowStatus, LivingServiceWorkflowStatus[]> = {
  REQUESTED: ['RECEIVED', 'QUOTED', 'CANCELLED'],
  RECEIVED: ['QUOTED', 'SCHEDULED', 'CANCELLED'],
  QUOTED: ['ACCEPTED', 'CANCELLED'],
  ACCEPTED: ['SCHEDULED', 'CANCELLED', 'DISPUTED'],
  SCHEDULED: ['IN_PROGRESS', 'SCHEDULED', 'CANCELLED', 'DISPUTED'],
  IN_PROGRESS: ['COMPLETED', 'DISPUTED'],
  COMPLETED: ['DISPUTED'],
  CANCELLED: [],
  DISPUTED: ['COMPLETED', 'CANCELLED'],
};

function normalizeStatus(status: LivingServiceRequest['status']): LivingServiceWorkflowStatus {
  if (status === 'SUBMITTED') return 'REQUESTED';
  if (status === 'CONTACTED') return 'RECEIVED';
  return status;
}

export function submitLivingServiceRequest(
  state: UnifiedDatabaseState,
  user: DemoUser,
  input: {
    providerId?: string;
    category: LivingServiceCategoryKey;
    city: string;
    district: string;
    preferredDate: string;
    preferredSlot?: string;
    contactName: string;
    contactPhone: string;
    note: string;
  },
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; request: LivingServiceRequest } | { ok: false; error: string } {
  if (!input.contactName.trim() || input.contactPhone.replace(/\D/g, '').length < 9) {
    return { ok: false, error: 'Vui lòng nhập họ tên và số điện thoại liên hệ hợp lệ.' };
  }
  const request: LivingServiceRequest = {
    id: `svc-req-${Date.now()}-${Math.floor(Math.random() * 100)}`,
    userId: user.id,
    providerId: input.providerId,
    category: input.category,
    city: input.city,
    district: input.district,
    preferredDate: input.preferredDate || nowIso.slice(0, 10),
    preferredSlot: input.preferredSlot || '09:00 – 11:00',
    contactName: input.contactName.trim(),
    contactPhone: input.contactPhone.trim(),
    note: input.note.trim(),
    status: 'REQUESTED',
    statusHistory: [
      {
        status: 'REQUESTED',
        actorUserId: user.id,
        actorName: user.fullName,
        note: 'Khách hàng gửi yêu cầu dịch vụ mới.',
        changedAt: nowIso,
      },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  return {
    ok: true,
    request,
    nextState: {
      ...state,
      livingServiceRequests: [request, ...(state.livingServiceRequests || [])],
      updatedAt: nowIso,
    },
  };
}

export function transitionServiceRequestStatus(
  state: UnifiedDatabaseState,
  actor: DemoUser,
  requestId: string,
  targetStatus: LivingServiceWorkflowStatus,
  note?: string,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const list = state.livingServiceRequests || [];
  const req = list.find((r) => r.id === requestId);
  if (!req) return { ok: false, error: 'Không tìm thấy yêu cầu dịch vụ.' };

  const current = normalizeStatus(req.status);
  const allowedNext = VALID_SERVICE_TRANSITIONS[current] || [];
  if (!allowedNext.includes(targetStatus)) {
    return {
      ok: false,
      error: `Không thể chuyển trạng thái từ ${current} sang ${targetStatus}.`,
    };
  }

  return {
    ok: true,
    nextState: {
      ...state,
      livingServiceRequests: list.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: targetStatus,
              completedAt: targetStatus === 'COMPLETED' ? nowIso : r.completedAt,
              updatedAt: nowIso,
              statusHistory: [
                ...(r.statusHistory || []),
                {
                  status: targetStatus,
                  actorUserId: actor.id,
                  actorName: actor.fullName,
                  note,
                  changedAt: nowIso,
                },
              ],
            }
          : r
      ),
      updatedAt: nowIso,
    },
  };
}

export function providerSendQuote(
  state: UnifiedDatabaseState,
  actor: DemoUser,
  input: {
    requestId: string;
    providerId: string;
    quotedPrice: number;
    estimatedDurationLabel: string;
    includedItems: string;
    excludedItems: string;
    validDays?: number;
  },
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; quote: LivingServiceQuote } | { ok: false; error: string } {
  const req = (state.livingServiceRequests || []).find((r) => r.id === input.requestId);
  if (!req) return { ok: false, error: 'Không tìm thấy yêu cầu dịch vụ.' };
  const current = normalizeStatus(req.status);
  if (!['REQUESTED', 'RECEIVED', 'QUOTED'].includes(current)) {
    return { ok: false, error: 'Yêu cầu hiện không ở trạng thái cho phép gửi báo giá.' };
  }
  if (!Number.isFinite(input.quotedPrice) || input.quotedPrice < 10_000) {
    return { ok: false, error: 'Số tiền báo giá không hợp lệ.' };
  }
  const provider = (state.livingServiceProviders || []).find((p) => p.id === input.providerId);
  const quote: LivingServiceQuote = {
    id: `sq-${Date.now()}-${Math.floor(Math.random() * 100)}`,
    requestId: req.id,
    providerId: input.providerId,
    providerName: provider?.name || actor.fullName,
    quotedPrice: Math.round(input.quotedPrice),
    currency: 'VND',
    estimatedDurationLabel: input.estimatedDurationLabel.trim() || '2–3 giờ',
    includedItems: input.includedItems.trim() || 'Công thực hiện cơ bản',
    excludedItems: input.excludedItems.trim() || 'Vật tư phát sinh ngoài danh mục',
    validUntil: new Date(new Date(nowIso).getTime() + (input.validDays || 7) * 86_400_000).toISOString(),
    createdAt: nowIso,
    status: 'PENDING',
  };

  return {
    ok: true,
    quote,
    nextState: {
      ...state,
      livingServiceQuotes: [quote, ...(state.livingServiceQuotes || [])],
      livingServiceRequests: (state.livingServiceRequests || []).map((r) =>
        r.id === req.id
          ? {
              ...r,
              providerId: r.providerId || input.providerId,
              status: 'QUOTED',
              updatedAt: nowIso,
              statusHistory: [
                ...(r.statusHistory || []),
                {
                  status: 'QUOTED',
                  actorUserId: actor.id,
                  actorName: provider?.name || actor.fullName,
                  note: `Báo giá tham khảo: ${quote.quotedPrice.toLocaleString('vi-VN')} đ (chưa thu tiền online).`,
                  changedAt: nowIso,
                },
              ],
            }
          : r
      ),
      updatedAt: nowIso,
    },
  };
}

export function customerAcceptQuote(
  state: UnifiedDatabaseState,
  user: DemoUser,
  requestId: string,
  quoteId: string,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const req = (state.livingServiceRequests || []).find((r) => r.id === requestId);
  if (!req) return { ok: false, error: 'Không tìm thấy yêu cầu dịch vụ.' };
  if (req.userId !== user.id && user.role !== 'admin' && user.role !== 'super_admin') {
    return { ok: false, error: 'Chỉ khách hàng tạo yêu cầu mới có thể chấp nhận báo giá.' };
  }
  const quote = (state.livingServiceQuotes || []).find((q) => q.id === quoteId && q.requestId === requestId);
  if (!quote) return { ok: false, error: 'Không tìm thấy báo giá.' };
  if (new Date(quote.validUntil).getTime() < new Date(nowIso).getTime()) {
    return { ok: false, error: 'Báo giá đã hết hạn.' };
  }

  return {
    ok: true,
    nextState: {
      ...state,
      livingServiceQuotes: (state.livingServiceQuotes || []).map((q) =>
        q.requestId === requestId ? { ...q, status: q.id === quoteId ? 'ACCEPTED' : 'REJECTED' } : q
      ),
      livingServiceRequests: (state.livingServiceRequests || []).map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'ACCEPTED',
              acceptedQuoteId: quoteId,
              providerId: quote.providerId,
              updatedAt: nowIso,
              statusHistory: [
                ...(r.statusHistory || []),
                {
                  status: 'ACCEPTED',
                  actorUserId: user.id,
                  actorName: user.fullName,
                  note: `Đã chấp nhận báo giá ${quote.quotedPrice.toLocaleString('vi-VN')} đ (chưa thực hiện thanh toán).`,
                  changedAt: nowIso,
                },
              ],
            }
          : r
      ),
      updatedAt: nowIso,
    },
  };
}

export function scheduleServiceRequest(
  state: UnifiedDatabaseState,
  actor: DemoUser,
  requestId: string,
  scheduledDate: string,
  scheduledSlot: string,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const req = (state.livingServiceRequests || []).find((r) => r.id === requestId);
  if (!req) return { ok: false, error: 'Không tìm thấy yêu cầu dịch vụ.' };
  const current = normalizeStatus(req.status);
  if (!['RECEIVED', 'ACCEPTED', 'SCHEDULED'].includes(current)) {
    return { ok: false, error: 'Chỉ có thể đặt/đổi lịch khi đã tiếp nhận hoặc đã chấp nhận báo giá.' };
  }
  return {
    ok: true,
    nextState: {
      ...state,
      livingServiceRequests: (state.livingServiceRequests || []).map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'SCHEDULED',
              scheduledDate,
              scheduledSlot,
              updatedAt: nowIso,
              statusHistory: [
                ...(r.statusHistory || []),
                {
                  status: 'SCHEDULED',
                  actorUserId: actor.id,
                  actorName: actor.fullName,
                  note: `Lịch thực hiện: ${scheduledDate} (${scheduledSlot})`,
                  changedAt: nowIso,
                },
              ],
            }
          : r
      ),
      updatedAt: nowIso,
    },
  };
}

export function submitServiceReview(
  state: UnifiedDatabaseState,
  user: DemoUser,
  input: { requestId: string; rating: number; comment: string },
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; review: LivingServiceReview } | { ok: false; error: string } {
  const req = (state.livingServiceRequests || []).find((r) => r.id === input.requestId);
  if (!req) return { ok: false, error: 'Không tìm thấy yêu cầu.' };
  if (req.userId !== user.id) return { ok: false, error: 'Chỉ khách hàng sử dụng dịch vụ mới có thể đánh giá.' };
  if (normalizeStatus(req.status) !== 'COMPLETED') {
    return { ok: false, error: 'Chỉ có thể đánh giá sau khi dịch vụ đã hoàn tất.' };
  }
  if ((state.livingServiceReviews || []).some((rv) => rv.requestId === req.id && rv.authorUserId === user.id)) {
    return { ok: false, error: 'Bạn đã đánh giá yêu cầu này rồi.' };
  }
  const review: LivingServiceReview = {
    id: `srv-${Date.now()}`,
    requestId: req.id,
    providerId: req.providerId || 'unknown',
    authorUserId: user.id,
    authorName: user.fullName,
    rating: Math.max(1, Math.min(5, Math.round(input.rating))),
    comment: input.comment.trim(),
    createdAt: nowIso,
  };
  return {
    ok: true,
    review,
    nextState: {
      ...state,
      livingServiceReviews: [review, ...(state.livingServiceReviews || [])],
      updatedAt: nowIso,
    },
  };
}

export function openServiceDispute(
  state: UnifiedDatabaseState,
  user: DemoUser,
  input: { requestId: string; reason: string; detail: string },
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; dispute: LivingServiceDispute } | { ok: false; error: string } {
  const req = (state.livingServiceRequests || []).find((r) => r.id === input.requestId);
  if (!req) return { ok: false, error: 'Không tìm thấy yêu cầu.' };
  const transition = transitionServiceRequestStatus(state, user, req.id, 'DISPUTED', input.reason, nowIso);
  if (!transition.ok) return transition;
  const dispute: LivingServiceDispute = {
    id: `sdp-${Date.now()}`,
    requestId: req.id,
    reporterUserId: user.id,
    reason: input.reason.trim(),
    detail: input.detail.trim(),
    status: 'OPEN',
    createdAt: nowIso,
  };
  return {
    ok: true,
    dispute,
    nextState: {
      ...transition.nextState,
      livingServiceDisputes: [dispute, ...(transition.nextState.livingServiceDisputes || [])],
    },
  };
}
