import { ACCOUNT_MASTER_BY_CODE, ACCOUNT_MASTER_ROLES, canSelfRegisterRole } from '../config/accountMaster';

export type OnboardingActivityId =
  | 'find_rental'
  | 'manage_rental'
  | 'find_roommates'
  | 'list_properties'
  | 'manage_owned'
  | 'operate_buildings'
  | 'work_broker'
  | 'provide_services'
  | 'register_org';

export interface OnboardingActivityOption {
  id: OnboardingActivityId;
  titleVi: string;
  titleEn: string;
  descriptionVi: string;
  descriptionEn: string;
  suggestedRole?: string;
  requiresApproval: boolean;
  isOrgRequest?: boolean;
  targetRoute: string;
}

/**
 * Canonical 9 intended activities offered during post-registration onboarding.
 * Every new account ALWAYS starts safely with platform_role = 'seeker'.
 * Selecting an activity NEVER grants privileged permissions automatically.
 */
export const ONBOARDING_ACTIVITIES: readonly OnboardingActivityOption[] = Object.freeze([
  {
    id: 'find_rental',
    titleVi: 'Tìm phòng / nhà thuê',
    titleEn: 'Find a rental property',
    descriptionVi: 'Khám phá phòng trống, so sánh chi phí thực tế và lên lịch xem phòng.',
    descriptionEn: 'Browse vacant units, compare true monthly costs, and book viewings.',
    suggestedRole: 'seeker',
    requiresApproval: false,
    targetRoute: '/hanh-trinh-thue',
  },
  {
    id: 'manage_rental',
    titleVi: 'Quản lý phòng đang thuê',
    titleEn: 'Manage an existing rental',
    descriptionVi: 'Theo dõi hợp đồng, hóa đơn điện nước và gửi yêu cầu bảo trì.',
    descriptionEn: 'Track leases, utility invoices, and submit maintenance tickets.',
    suggestedRole: 'tenant',
    requiresApproval: true,
    targetRoute: '/tenant',
  },
  {
    id: 'find_roommates',
    titleVi: 'Tìm bạn ở ghép',
    titleEn: 'Find roommates',
    descriptionVi: 'Kết nối người ở ghép hợp lối sống và chia sẻ chi phí minh bạch.',
    descriptionEn: 'Connect with compatible roommates and split shared living costs.',
    suggestedRole: 'seeker',
    requiresApproval: false,
    targetRoute: '/o-ghep',
  },
  {
    id: 'list_properties',
    titleVi: 'Đăng cho thuê nhà / phòng',
    titleEn: 'List properties for rent',
    descriptionVi: 'Quản lý phòng trống, lịch hẹn xem và tiếp nhận khách thuê trực tiếp.',
    descriptionEn: 'Manage vacant rooms, viewing schedules, and direct tenant leads.',
    suggestedRole: 'landlord',
    requiresApproval: true,
    targetRoute: '/host',
  },
  {
    id: 'manage_owned',
    titleVi: 'Quản lý tài sản sở hữu',
    titleEn: 'Manage owned properties',
    descriptionVi: 'Theo dõi doanh thu, hợp đồng ủy quyền và báo cáo đối soát chủ sở hữu.',
    descriptionEn: 'Track revenue, management agreements, and owner settlement reports.',
    suggestedRole: 'property_owner',
    requiresApproval: true,
    targetRoute: '/owner/dashboard',
  },
  {
    id: 'operate_buildings',
    titleVi: 'Vận hành tòa nhà cho thuê',
    titleEn: 'Operate rental buildings',
    descriptionVi: 'Vận hành đa tòa nhà, thuê lại (Master Lease) và phân công đội ngũ.',
    descriptionEn: 'Operate multi-building portfolios, master leases, and team workflows.',
    suggestedRole: 'rental_operator',
    requiresApproval: true,
    targetRoute: '/host',
  },
  {
    id: 'work_broker',
    titleVi: 'Làm môi giới cho thuê',
    titleEn: 'Work as a broker',
    descriptionVi: 'Tiếp cận giỏ hàng được ủy quyền, quản lý khách và theo dõi hoa hồng.',
    descriptionEn: 'Access authorized inventory, manage leads, and track commissions.',
    suggestedRole: 'broker',
    requiresApproval: true,
    targetRoute: '/broker/dashboard',
  },
  {
    id: 'provide_services',
    titleVi: 'Cung cấp dịch vụ đời sống',
    titleEn: 'Provide living services',
    descriptionVi: 'Nhận yêu cầu chuyển nhà, vệ sinh, sửa chữa và gửi báo giá trực tiếp.',
    descriptionEn: 'Receive moving, cleaning, and repair requests and send quotes.',
    suggestedRole: 'service_provider',
    requiresApproval: true,
    targetRoute: '/dich-vu',
  },
  {
    id: 'register_org',
    titleVi: 'Đăng ký tổ chức / doanh nghiệp',
    titleEn: 'Register an organization',
    descriptionVi: 'Tạo hồ sơ đơn vị vận hành, sàn môi giới hoặc công ty đối tác.',
    descriptionEn: 'Submit a company profile for operator, agency, or partner approval.',
    requiresApproval: true,
    isOrgRequest: true,
    targetRoute: '/account/organizations',
  },
]);

export type ApplicationStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';

export type AccountStatus = 'ACTIVE' | 'PENDING_VERIFICATION' | 'SUSPENDED' | 'DELETION_REQUESTED';

export interface AccountNotificationPrefs {
  emailBookings: boolean;
  emailSecurity: boolean;
  emailMarketing: boolean;
  inAppAll: boolean;
}

export interface AccountPrivacyPrefs {
  shareAnalytics: boolean;
  showProfilePublic: boolean;
  marketingConsent: boolean;
}

export interface AccountProfile360 {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  avatarUrl: string;
  bio: string;
  city: string;
  preferredLanguage: 'vi' | 'en';
  platformRole: string;
  requestedRole: string;
  roleApproved: boolean;
  isVerified: boolean;
  emailVerified: boolean;
  accountStatus: AccountStatus;
  onboardingCompleted: boolean;
  intendedActivities: OnboardingActivityId[];
  notificationPrefs: AccountNotificationPrefs;
  privacyPrefs: AccountPrivacyPrefs;
  deletionRequestedAt?: string | null;
  deletionReason?: string | null;
  suspendedAt?: string | null;
  suspensionReason?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface RoleApplicationRecord {
  id: string;
  userId: string;
  requestedRole: string;
  status: ApplicationStatus;
  organizationName?: string;
  summary: string;
  supportingDocuments: string[];
  reviewerNote?: string;
  reviewedAt?: string | null;
  createdAt: string;
}

export interface OrganizationRequestRecord {
  id: string;
  requesterUserId: string;
  organizationName: string;
  organizationType: 'LANDLORD' | 'OPERATOR' | 'BROKER_AGENCY' | 'SERVICE_PROVIDER' | 'CORPORATE';
  taxCode?: string;
  city?: string;
  phone?: string;
  note?: string;
  status: ApplicationStatus;
  reviewerNote?: string;
  reviewedAt?: string | null;
  createdAt: string;
}

export interface SecurityAuditLogRecord {
  id: string;
  actorUserId?: string | null;
  targetUserId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  createdAt: string;
}

export const DEFAULT_NOTIFICATION_PREFS: AccountNotificationPrefs = {
  emailBookings: true,
  emailSecurity: true,
  emailMarketing: false,
  inAppAll: true,
};

export const DEFAULT_PRIVACY_PREFS: AccountPrivacyPrefs = {
  shareAnalytics: true,
  showProfilePublic: false,
  marketingConsent: false,
};

/**
 * Validates whether a user may submit a public role application.
 * - Privileged roles (admin, super_admin, org_admin, moderator): ALWAYS DENIED.
 * - Internal invite-only staff roles (property_manager, building_manager, accountant, etc.): DENIED (must be invited by org).
 * - 'seeker': already active by default.
 */
export function validateRoleApplicationRequest(input: {
  roleCode: string;
  summary: string;
  currentRole: string;
}): { ok: true; roleCode: string; summary: string } | { ok: false; code: string; errorVi: string; errorEn: string } {
  const code = input.roleCode.trim().toLowerCase();
  const entry = ACCOUNT_MASTER_BY_CODE[code];
  if (!entry) {
    return {
      ok: false,
      code: 'UNKNOWN_ROLE',
      errorVi: 'Vai trò không tồn tại trong Account Master.',
      errorEn: 'Role does not exist in Account Master.',
    };
  }
  if (entry.isPrivileged) {
    return {
      ok: false,
      code: 'PRIVILEGED_ROLE_DENIED',
      errorVi: 'Vai trò quản trị/đặc quyền không cho phép tự đăng ký công khai.',
      errorEn: 'Privileged roles cannot be requested through public self-service.',
    };
  }
  if (entry.registrationEligibility === 'INVITE_ONLY_ORG') {
    return {
      ok: false,
      code: 'INVITE_ONLY_ROLE',
      errorVi: 'Vai trò nội bộ này chỉ được cấp qua lời mời từ tổ chức có thẩm quyền.',
      errorEn: 'This internal role is assigned only through authorized organization invitations.',
    };
  }
  if (code === 'seeker') {
    return {
      ok: false,
      code: 'ALREADY_DEFAULT_ROLE',
      errorVi: 'Vai trò Người tìm nhà đã được kích hoạt mặc định cho mọi tài khoản.',
      errorEn: 'Rental Seeker is already active by default for all accounts.',
    };
  }
  if (!canSelfRegisterRole(code)) {
    return {
      ok: false,
      code: 'NOT_ELIGIBLE',
      errorVi: 'Vai trò này không mở đăng ký trực tuyến.',
      errorEn: 'This role is not open for self-service application.',
    };
  }
  if (code === input.currentRole) {
    return {
      ok: false,
      code: 'ROLE_ALREADY_ACTIVE',
      errorVi: 'Tài khoản của bạn đang giữ vai trò này.',
      errorEn: 'Your account already holds this role.',
    };
  }
  const summary = input.summary.trim();
  if (summary.length < 15) {
    return {
      ok: false,
      code: 'SUMMARY_TOO_SHORT',
      errorVi: 'Vui lòng mô tả nhu cầu/kinh nghiệm tối thiểu 15 ký tự.',
      errorEn: 'Please describe your purpose or experience (minimum 15 characters).',
    };
  }
  return { ok: true, roleCode: code, summary: summary.slice(0, 1200) };
}

export function getSelfApplicableRoleEntries() {
  return ACCOUNT_MASTER_ROLES.filter(
    (r) => !r.isPrivileged && r.registrationEligibility === 'SELF_SERVICE_APPROVAL_REQUIRED'
  );
}

export function getInviteOnlyRoleEntries() {
  return ACCOUNT_MASTER_ROLES.filter((r) => !r.isPrivileged && r.registrationEligibility === 'INVITE_ONLY_ORG');
}

export function getInternalPrivilegedRoleEntries() {
  return ACCOUNT_MASTER_ROLES.filter((r) => r.isPrivileged);
}

export function getApplicationStatusLabel(status: ApplicationStatus, lang: 'vi' | 'en'): string {
  switch (status) {
    case 'APPROVED':
      return lang === 'en' ? 'Approved' : 'Đã duyệt';
    case 'REJECTED':
      return lang === 'en' ? 'Rejected' : 'Từ chối';
    case 'SUSPENDED':
      return lang === 'en' ? 'Suspended' : 'Tạm khóa';
    default:
      return lang === 'en' ? 'Pending review' : 'Chờ duyệt';
  }
}

export function getAccountStatusLabel(status: AccountStatus, lang: 'vi' | 'en'): string {
  switch (status) {
    case 'ACTIVE':
      return lang === 'en' ? 'Active' : 'Đang hoạt động';
    case 'PENDING_VERIFICATION':
      return lang === 'en' ? 'Pending email verification' : 'Chờ xác thực email';
    case 'SUSPENDED':
      return lang === 'en' ? 'Suspended' : 'Đang tạm khóa';
    case 'DELETION_REQUESTED':
      return lang === 'en' ? 'Deletion requested' : 'Đã yêu cầu xóa tài khoản';
  }
}

export function getSuggestedApprovalRolesFromActivities(activities: readonly OnboardingActivityId[]): string[] {
  const roles = new Set<string>();
  for (const id of activities) {
    const opt = ONBOARDING_ACTIVITIES.find((a) => a.id === id);
    if (opt?.suggestedRole && opt.requiresApproval && canSelfRegisterRole(opt.suggestedRole)) {
      roles.add(opt.suggestedRole);
    }
  }
  return Array.from(roles);
}

export function computePasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3 | 4;
  checks: {
    length: boolean;
    upper: boolean;
    number: boolean;
    symbol: boolean;
  };
} {
  const checks = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password) && /[a-z]/.test(password),
    number: /\d/.test(password),
    symbol: /[^A-Za-z0-9]/.test(password),
  };
  const count = Object.values(checks).filter(Boolean).length as 0 | 1 | 2 | 3 | 4;
  return { score: count, checks };
}
