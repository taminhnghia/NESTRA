import type {
  AffiliateCommissionStatus,
  AffiliateReferralEvent,
  CommercialOrder,
  ListingPromotion,
  PaymentAttempt,
  PaymentTransaction,
  SubscriptionPlan,
  UnifiedDatabaseState,
  UserSubscription,
} from '../types/domain';

export interface EntitlementCheckResult {
  allowed: boolean;
  planTier: string;
  limit: number;
  currentUsage: number;
  reason?: string;
}

export function getActiveSubscriptionForUser(
  state: UnifiedDatabaseState,
  userId: string,
  nowIso: string = new Date().toISOString()
): UserSubscription | undefined {
  const sub = (state.userSubscriptions || []).find(
    (s) => s.subscriberUserId === userId && (s.status === 'ACTIVE' || s.status === 'TRIALING' || s.status === 'GRACE_PERIOD')
  );
  if (!sub) return undefined;
  if (sub.status === 'ACTIVE' && sub.currentPeriodEnd < nowIso) return undefined;
  if (sub.status === 'GRACE_PERIOD' && sub.graceEndsAt && sub.graceEndsAt < nowIso) return undefined;
  return sub;
}

/**
 * Shared entitlement enforcement engine (NOT UI-only).
 */
export function checkSubscriptionEntitlement(
  state: UnifiedDatabaseState,
  userId: string,
  resource: 'ACTIVE_LISTING' | 'FEATURED_SLOT' | 'BOOST_CREDIT',
  currentUsage: number,
  nowIso: string = new Date().toISOString()
): EntitlementCheckResult {
  const plans = state.subscriptionPlans || [];
  const sub = getActiveSubscriptionForUser(state, userId, nowIso);
  const freePlan: SubscriptionPlan = plans.find((p) => p.tier === 'FREE') || {
    id: 'plan-free',
    code: 'NESTRA_FREE',
    tier: 'FREE',
    audience: 'LANDLORD',
    nameVi: 'Miễn phí',
    nameEn: 'Free',
    descriptionVi: '',
    descriptionEn: '',
    monthlyPriceVnd: 0,
    annualPriceVnd: 0,
    trialDays: 0,
    limits: {
      maxActiveListings: 3,
      maxFeaturedSlots: 0,
      maxMonthlyBoosts: 0,
      maxTeamSeats: 1,
      analyticsLevel: 'BASIC',
      prioritySupport: false,
    },
    isDemoPricing: true,
    active: true,
  };

  const plan = (sub && plans.find((p) => p.id === sub.planId)) || freePlan;

  if (resource === 'ACTIVE_LISTING') {
    const allowed = currentUsage < plan.limits.maxActiveListings;
    return {
      allowed,
      planTier: plan.tier,
      limit: plan.limits.maxActiveListings,
      currentUsage,
      reason: allowed
        ? undefined
        : `Đã đạt giới hạn ${plan.limits.maxActiveListings} tin hoạt động của gói ${plan.tier}.`,
    };
  }
  if (resource === 'FEATURED_SLOT') {
    const allowed = currentUsage < plan.limits.maxFeaturedSlots;
    return {
      allowed,
      planTier: plan.tier,
      limit: plan.limits.maxFeaturedSlots,
      currentUsage,
      reason: allowed
        ? undefined
        : `Gói ${plan.tier} chỉ hỗ trợ tối đa ${plan.limits.maxFeaturedSlots} vị trí nổi bật.`,
    };
  }
  const credits = sub ? sub.boostCreditsRemaining : 0;
  return {
    allowed: credits > 0,
    planTier: plan.tier,
    limit: plan.limits.maxMonthlyBoosts,
    currentUsage: Math.max(0, plan.limits.maxMonthlyBoosts - credits),
    reason: credits > 0 ? undefined : `Hết lượt đẩy tin trong gói ${plan.tier}.`,
  };
}

/**
 * Checks promotion transparency & eligibility.
 * Promotions NEVER bypass mandatory filters, room availability, or become verification badges.
 */
export function isPromotionCurrentlyActive(
  promo: ListingPromotion,
  roomStatus: string,
  nowIso: string = new Date().toISOString()
): boolean {
  if (promo.status !== 'ACTIVE') return false;
  if (promo.startsAt > nowIso || promo.endsAt < nowIso) return false;
  if (roomStatus === 'OCCUPIED' || roomStatus === 'INACTIVE' || roomStatus === 'MAINTENANCE') return false;
  return true;
}

export function createSandboxOrderAndPay(
  state: UnifiedDatabaseState,
  input: {
    buyerUserId: string;
    organizationId?: string;
    planId: string;
    billingCycle: 'MONTHLY' | 'ANNUAL';
    idempotencyKey: string;
    referralCode?: string;
  },
  nowIso: string = new Date().toISOString()
):
  | { ok: true; nextState: UnifiedDatabaseState; order: CommercialOrder; deduplicated: boolean }
  | { ok: false; error: string } {
  const existingAttempt = (state.paymentAttempts || []).find((a) => a.idempotencyKey === input.idempotencyKey);
  if (existingAttempt) {
    const existingOrder = (state.commercialOrders || []).find((o) => o.id === existingAttempt.orderId);
    if (existingOrder) {
      return { ok: true, nextState: state, order: existingOrder, deduplicated: true };
    }
  }

  const plan = (state.subscriptionPlans || []).find((p) => p.id === input.planId);
  if (!plan) return { ok: false, error: 'Không tìm thấy gói dịch vụ.' };

  const amount = input.billingCycle === 'ANNUAL' ? plan.annualPriceVnd : plan.monthlyPriceVnd;
  const orderId = `ord-${Date.now()}`;
  const order: CommercialOrder = {
    id: orderId,
    orderCode: `NST-DEMO-${String(Date.now()).slice(-4)}`,
    buyerUserId: input.buyerUserId,
    organizationId: input.organizationId,
    items: [
      {
        id: `oi-${Date.now()}`,
        skuType: 'SUBSCRIPTION',
        referenceId: plan.id,
        label: `${plan.nameVi} · ${input.billingCycle === 'ANNUAL' ? '12 tháng' : '1 tháng'} (DEMO SANDBOX)`,
        quantity: 1,
        unitPriceVnd: amount,
        amountVnd: amount,
      },
    ],
    subtotalVnd: amount,
    discountVnd: 0,
    totalVnd: amount,
    currency: 'VND',
    status: 'PAID_DEMO_SANDBOX',
    mode: 'DEMO_LOCAL',
    createdAt: nowIso,
    updatedAt: nowIso,
    paidAt: nowIso,
  };

  const attempt: PaymentAttempt = {
    id: `pa-${Date.now()}`,
    orderId,
    provider: 'DEMO_SANDBOX',
    idempotencyKey: input.idempotencyKey,
    amountVnd: amount,
    status: 'SUCCEEDED_DEMO',
    createdAt: nowIso,
  };

  const tx: PaymentTransaction = {
    id: `tx-${Date.now()}`,
    orderId,
    amountVnd: amount,
    direction: 'CHARGE',
    mode: 'DEMO_LOCAL',
    verifiedByWebhook: false,
    createdAt: nowIso,
  };

  const periodDays = input.billingCycle === 'ANNUAL' ? 365 : 30;
  const periodEnd = new Date(new Date(nowIso).getTime() + periodDays * 86_400_000).toISOString();
  const nextSub: UserSubscription = {
    id: `sub-${Date.now()}`,
    subscriberUserId: input.buyerUserId,
    organizationId: input.organizationId,
    planId: plan.id,
    planTier: plan.tier,
    billingCycle: input.billingCycle,
    status: 'ACTIVE',
    startedAt: nowIso,
    currentPeriodEnd: periodEnd,
    cancelAtPeriodEnd: false,
    boostCreditsRemaining: plan.limits.maxMonthlyBoosts,
    isDemo: true,
    updatedAt: nowIso,
  };

  let nextState: UnifiedDatabaseState = {
    ...state,
    commercialOrders: [order, ...(state.commercialOrders || [])],
    paymentAttempts: [attempt, ...(state.paymentAttempts || [])],
    paymentTransactions: [tx, ...(state.paymentTransactions || [])],
    userSubscriptions: [
      nextSub,
      ...(state.userSubscriptions || []).filter((s) => s.subscriberUserId !== input.buyerUserId),
    ],
    creditLedger: [
      {
        id: `cl-${Date.now()}`,
        userId: input.buyerUserId,
        organizationId: input.organizationId,
        delta: plan.limits.maxMonthlyBoosts,
        reason: `Cấp lượt đẩy tin theo gói ${plan.tier} (Demo Sandbox)`,
        referenceId: orderId,
        isDemo: true,
        createdAt: nowIso,
      },
      ...(state.creditLedger || []),
    ],
    updatedAt: nowIso,
  };

  if (input.referralCode && amount > 0) {
    const affRes = recordAffiliateOrderConversion(
      nextState,
      input.referralCode,
      orderId,
      input.buyerUserId,
      amount,
      nowIso
    );
    if (affRes.ok) {
      nextState = affRes.nextState;
    }
  }

  return { ok: true, nextState, order, deduplicated: false };
}

/**
 * Connected webhook verification guard:
 * Rejects client-side redirect PAID spoofing and enforces idempotent webhook event IDs.
 */
export function processVerifiedPaymentWebhook(
  state: UnifiedDatabaseState,
  input: {
    orderId: string;
    webhookEventId: string;
    signatureVerified: boolean;
    amountVnd: number;
  },
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; deduplicated: boolean } | { ok: false; error: string } {
  if (!input.signatureVerified) {
    return { ok: false, error: 'Chữ ký webhook chưa được xác thực — từ chối cập nhật PAID.' };
  }
  const existingTx = (state.paymentTransactions || []).find((t) => t.webhookEventId === input.webhookEventId);
  if (existingTx) {
    return { ok: true, nextState: state, deduplicated: true };
  }
  const order = (state.commercialOrders || []).find((o) => o.id === input.orderId);
  if (!order) return { ok: false, error: 'Không tìm thấy đơn hàng.' };
  if (order.totalVnd !== input.amountVnd) return { ok: false, error: 'Số tiền webhook không khớp với đơn hàng.' };

  const tx: PaymentTransaction = {
    id: `tx-wh-${Date.now()}`,
    orderId: order.id,
    webhookEventId: input.webhookEventId,
    amountVnd: input.amountVnd,
    direction: 'CHARGE',
    mode: 'CONNECTED',
    verifiedByWebhook: true,
    createdAt: nowIso,
  };

  return {
    ok: true,
    deduplicated: false,
    nextState: {
      ...state,
      commercialOrders: (state.commercialOrders || []).map((o) =>
        o.id === order.id ? { ...o, status: 'PAID_VERIFIED', paidAt: nowIso, updatedAt: nowIso } : o
      ),
      paymentTransactions: [tx, ...(state.paymentTransactions || [])],
      updatedAt: nowIso,
    },
  };
}

/**
 * Affiliate attribution & commission rules:
 * - Click / signup alone NEVER earns commission (0 VND).
 * - Paid order conversion is deduplicated by orderId.
 * - Reversals explicitly mark status REVERSED without deleting history.
 */
export function recordAffiliateOrderConversion(
  state: UnifiedDatabaseState,
  referralCode: string,
  orderId: string,
  referredUserId: string,
  orderAmountVnd: number,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; event?: AffiliateReferralEvent; deduplicated: boolean } | { ok: false; error: string } {
  const code = referralCode.trim().toUpperCase();
  const partner = (state.affiliatePartners || []).find((p) => p.referralCode.toUpperCase() === code && p.status === 'ACTIVE');
  if (!partner) return { ok: false, error: 'Mã giới thiệu không tồn tại hoặc tạm ngưng.' };
  if (partner.userId === referredUserId) {
    return { ok: false, error: 'Không tính hoa hồng khi tự giới thiệu chính mình.' };
  }

  const dedupeKey = `aff-order-${orderId}`;
  const existing = (state.affiliateReferrals || []).find((e) => e.dedupeKey === dedupeKey);
  if (existing) {
    return { ok: true, nextState: state, event: existing, deduplicated: true };
  }

  const commissionAmountVnd = Math.round((Math.max(0, orderAmountVnd) * partner.commissionRatePercent) / 100);
  const event: AffiliateReferralEvent = {
    id: `affref-${Date.now()}`,
    affiliatePartnerId: partner.id,
    referralCode: partner.referralCode,
    referredUserId,
    eventType: 'PAID_ORDER',
    orderId,
    orderAmountVnd,
    commissionAmountVnd,
    commissionStatus: commissionAmountVnd > 0 ? 'QUALIFIED' : 'PENDING',
    dedupeKey,
    isDemo: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    ok: true,
    deduplicated: false,
    event,
    nextState: {
      ...state,
      affiliateReferrals: [event, ...(state.affiliateReferrals || [])],
      updatedAt: nowIso,
    },
  };
}

export function reverseAffiliateCommission(
  state: UnifiedDatabaseState,
  referralEventId: string,
  reason: string,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  if (reason.trim().length < 3) return { ok: false, error: 'Cần nhập lý do hoàn/đảo hoa hồng.' };
  const exists = (state.affiliateReferrals || []).some((e) => e.id === referralEventId);
  if (!exists) return { ok: false, error: 'Không tìm thấy bản ghi hoa hồng.' };
  const nextStatus: AffiliateCommissionStatus = 'REVERSED';
  return {
    ok: true,
    nextState: {
      ...state,
      affiliateReferrals: (state.affiliateReferrals || []).map((e) =>
        e.id === referralEventId
          ? { ...e, commissionStatus: nextStatus, reversalReason: reason.trim(), updatedAt: nowIso }
          : e
      ),
      updatedAt: nowIso,
    },
  };
}

/**
 * Strictly separates Demo Sandbox revenue from Verified Real revenue.
 */
export function summarizeCommercialRevenue(state: UnifiedDatabaseState): {
  demoSandboxRevenueVnd: number;
  verifiedRealRevenueVnd: number;
  demoOrderCount: number;
  verifiedOrderCount: number;
} {
  const orders = state.commercialOrders || [];
  const demoOrders = orders.filter((o) => o.status === 'PAID_DEMO_SANDBOX');
  const realOrders = orders.filter((o) => o.status === 'PAID_VERIFIED');
  return {
    demoSandboxRevenueVnd: demoOrders.reduce((s, o) => s + o.totalVnd, 0),
    verifiedRealRevenueVnd: realOrders.reduce((s, o) => s + o.totalVnd, 0),
    demoOrderCount: demoOrders.length,
    verifiedOrderCount: realOrders.length,
  };
}
