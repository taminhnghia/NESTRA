import type {
  BrokerAgency,
  ListingDistributionGrant,
  PartnerApplication,
  PartnerApplicationStatus,
  PartnerCategory,
  RentalOperatorProfile,
  UnifiedDatabaseState,
} from '../types/domain';

export function resolveOperatorBySlug(
  state: UnifiedDatabaseState,
  slug: string
): RentalOperatorProfile | undefined {
  return (state.operatorProfiles || []).find((o) => o.slug === slug);
}

export function resolveAgencyBySlug(
  state: UnifiedDatabaseState,
  slug: string
): BrokerAgency | undefined {
  const norm = slug.toLowerCase();
  return (state.brokerAgencies || []).find(
    (a) => a.id === slug || a.agencyCode.toLowerCase() === norm
  );
}

/**
 * Enforces ListingDistributionGrant lifecycle:
 * Expired, revoked, or suspended grants block NEW listings/leads/proposals
 * while preserving historical records intact.
 */
export function canActUnderDistributionGrant(
  grant: ListingDistributionGrant | undefined,
  action: 'PUBLISH_LISTING' | 'RECEIVE_LEAD' | 'SCHEDULE_VIEWING' | 'SUBMIT_PROPOSAL',
  todayDate: string = new Date().toISOString().slice(0, 10)
): { allowed: boolean; reason?: string } {
  if (!grant) {
    return { allowed: false, reason: 'Chưa có ủy quyền phân phối cho bất động sản này.' };
  }
  if (grant.status === 'REVOKED') {
    return { allowed: false, reason: 'Ủy quyền phân phối đã bị thu hồi.' };
  }
  if (grant.status === 'SUSPENDED') {
    return { allowed: false, reason: 'Ủy quyền phân phối đang tạm ngưng.' };
  }
  if (grant.status === 'EXPIRED' || grant.expiresAt < todayDate) {
    return { allowed: false, reason: `Ủy quyền phân phối đã hết hạn vào ngày ${grant.expiresAt}.` };
  }
  if (grant.effectiveFrom > todayDate) {
    return { allowed: false, reason: `Ủy quyền chưa đến ngày hiệu lực (${grant.effectiveFrom}).` };
  }
  if (!grant.scope.includes(action)) {
    return { allowed: false, reason: `Ủy quyền không bao gồm quyền ${action}.` };
  }
  return { allowed: true };
}

export function revokeDistributionGrant(
  state: UnifiedDatabaseState,
  grantId: string,
  reason: string,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const clean = reason.trim();
  if (clean.length < 3) return { ok: false, error: 'Cần ghi lý do thu hồi ủy quyền.' };
  const exists = (state.distributionGrants || []).some((g) => g.id === grantId);
  if (!exists) return { ok: false, error: 'Không tìm thấy ủy quyền.' };
  return {
    ok: true,
    nextState: {
      ...state,
      distributionGrants: (state.distributionGrants || []).map((g) =>
        g.id === grantId
          ? { ...g, status: 'REVOKED', revokedAt: nowIso, revokedReason: clean, updatedAt: nowIso }
          : g
      ),
      updatedAt: nowIso,
    },
  };
}

export function createPartnerApplication(
  state: UnifiedDatabaseState,
  input: {
    applicantUserId: string;
    applicantName: string;
    businessName: string;
    category: PartnerCategory;
    city: string;
    phone: string;
    email: string;
    description: string;
    submitNow?: boolean;
  },
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; application: PartnerApplication } | { ok: false; error: string } {
  if (!input.businessName.trim() || !input.phone.trim() || !input.email.trim()) {
    return { ok: false, error: 'Vui lòng nhập tên đơn vị, số điện thoại và email liên hệ.' };
  }

  const application: PartnerApplication = {
    id: `pa-${Date.now()}`,
    applicantUserId: input.applicantUserId,
    applicantName: input.applicantName.trim() || input.businessName.trim(),
    businessName: input.businessName.trim(),
    category: input.category,
    city: input.city.trim() || 'TP. Hồ Chí Minh',
    phone: input.phone.trim(),
    email: input.email.trim(),
    description: input.description.trim(),
    checklist: [
      {
        id: 'ck-legal',
        labelVi: 'Thông tin pháp lý / người đại diện',
        labelEn: 'Legal entity / representative info',
        required: true,
        completed: true,
      },
      {
        id: 'ck-contact',
        labelVi: 'Kênh liên hệ & khu vực hoạt động rõ ràng',
        labelEn: 'Clear contact & service area',
        required: true,
        completed: true,
      },
      {
        id: 'ck-transparent',
        labelVi: 'Cam kết minh bạch giá & không đăng tin ảo',
        labelEn: 'Transparent pricing & no fake listings',
        required: true,
        completed: Boolean(input.submitNow),
      },
    ],
    status: input.submitNow ? 'SUBMITTED' : 'DRAFT',
    submittedAt: input.submitNow ? nowIso : undefined,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    ok: true,
    application,
    nextState: {
      ...state,
      partnerApplications: [application, ...(state.partnerApplications || [])],
      updatedAt: nowIso,
    },
  };
}

const ALLOWED_PARTNER_TRANSITIONS: Record<PartnerApplicationStatus, PartnerApplicationStatus[]> = {
  DRAFT: ['SUBMITTED'],
  SUBMITTED: ['UNDER_REVIEW', 'REJECTED'],
  UNDER_REVIEW: ['APPROVED', 'REJECTED', 'SUSPENDED'],
  APPROVED: ['SUSPENDED'],
  REJECTED: ['SUBMITTED'],
  SUSPENDED: ['UNDER_REVIEW'],
};

/**
 * Transitions partner application status.
 * IMPORTANT: Approving a partner application NEVER auto-grants an identity verification badge.
 */
export function transitionPartnerApplication(
  state: UnifiedDatabaseState,
  applicationId: string,
  nextStatus: PartnerApplicationStatus,
  reviewerUserId: string,
  reviewNote: string,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const app = (state.partnerApplications || []).find((a) => a.id === applicationId);
  if (!app) return { ok: false, error: 'Không tìm thấy hồ sơ đối tác.' };
  const allowed = ALLOWED_PARTNER_TRANSITIONS[app.status] || [];
  if (!allowed.includes(nextStatus)) {
    return { ok: false, error: `Không thể chuyển từ ${app.status} sang ${nextStatus}.` };
  }
  if ((nextStatus === 'REJECTED' || nextStatus === 'SUSPENDED') && reviewNote.trim().length < 3) {
    return { ok: false, error: 'Cần ghi chú lý do khi từ chối hoặc tạm ngưng.' };
  }

  return {
    ok: true,
    nextState: {
      ...state,
      partnerApplications: (state.partnerApplications || []).map((a) =>
        a.id === applicationId
          ? {
              ...a,
              status: nextStatus,
              reviewNote: reviewNote.trim() || a.reviewNote,
              reviewedByUserId: reviewerUserId,
              reviewedAt: nowIso,
              updatedAt: nowIso,
            }
          : a
      ),
      updatedAt: nowIso,
    },
  };
}
