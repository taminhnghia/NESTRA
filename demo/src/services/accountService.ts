import type {
  ConnectedAuthMethodStatus,
  DeploymentEnvironment,
  UnifiedDatabaseState,
  UserProfileRecord,
  WorkspaceInvitation,
} from '../types/domain';
import { getDataMode, getOperatingMode, isSupabaseClientConfigured } from '../config/runtimeConfig';

export function getDeploymentEnvironment(): DeploymentEnvironment {
  const raw = String(import.meta.env.VITE_DEPLOY_ENV || '').toUpperCase();
  if (raw === 'PRODUCTION' || raw === 'STAGING' || raw === 'PREVIEW' || raw === 'DEVELOPMENT') {
    return raw;
  }
  if (import.meta.env.PROD) return 'PREVIEW';
  return 'DEVELOPMENT';
}

export function getAuthMethodsReadiness(): ConnectedAuthMethodStatus[] {
  const mode = getDataMode();
  const op = getOperatingMode();
  const hasSupabase = isSupabaseClientConfigured();
  const hasFirebase = Boolean(import.meta.env.VITE_FIREBASE_API_KEY && import.meta.env.VITE_FIREBASE_PROJECT_ID);
  const usingSupabase = op.AUTH_MODE === 'SUPABASE' && hasSupabase;
  const usingFirebase = op.AUTH_MODE === 'FIREBASE' && hasFirebase;
  return [
    {
      method: 'EMAIL_PASSWORD',
      status: usingSupabase || usingFirebase ? 'CONNECTED' : hasSupabase || hasFirebase ? 'DEMO_ONLY' : 'CONFIGURATION_REQUIRED',
      labelVi: 'Email & mật khẩu',
      labelEn: 'Email & password',
      noteVi: usingSupabase
        ? 'Đã cấu hình Supabase Auth (xác thực email & khôi phục mật khẩu).'
        : usingFirebase
        ? 'Đang dùng cấu hình Firebase Auth cũ (nên chuyển sang Supabase cho OFFICIAL).'
        : 'Đang chạy tài khoản Demo cục bộ; cần Supabase Auth cho môi trường OFFICIAL.',
      noteEn: usingSupabase
        ? 'Supabase Auth configured (email verification & password recovery).'
        : usingFirebase
        ? 'Using legacy Firebase Auth config (migrate OFFICIAL to Supabase).'
        : 'Running local Demo accounts; requires Supabase Auth for OFFICIAL.',
    },
    {
      method: 'GOOGLE',
      status: usingSupabase ? 'CONNECTED' : hasSupabase || hasFirebase ? 'DEMO_ONLY' : 'CONFIGURATION_REQUIRED',
      labelVi: 'Đăng nhập Google (PKCE)',
      labelEn: 'Google Sign-In (PKCE)',
      noteVi: usingSupabase
        ? 'Đã cấu hình Google OAuth PKCE qua Supabase Auth.'
        : hasSupabase
        ? 'Sẵn sàng bật Google OAuth PKCE trên Supabase (OFFICIAL).'
        : mode === 'CONNECTED'
        ? 'Thiếu cấu hình Supabase Google OAuth provider.'
        : 'Chỉ mô phỏng trong DEMO; cần Google OAuth trên Supabase cho OFFICIAL.',
      noteEn: usingSupabase
        ? 'Google OAuth PKCE configured via Supabase Auth.'
        : hasSupabase
        ? 'Ready to enable Google OAuth PKCE on Supabase (OFFICIAL).'
        : mode === 'CONNECTED'
        ? 'Missing Supabase Google OAuth provider configuration.'
        : 'Simulated in DEMO only; requires Google OAuth on Supabase for OFFICIAL.',
    },
    {
      method: 'PHONE_OTP',
      status: 'CONFIGURATION_REQUIRED',
      labelVi: 'OTP Số điện thoại',
      labelEn: 'Phone OTP',
      noteVi: 'Cần cấu hình nhà cung cấp SMS OTP phía server trước khi bật.',
      noteEn: 'Requires server-side SMS OTP provider configuration.',
    },
    {
      method: 'APPLE',
      status: 'CONFIGURATION_REQUIRED',
      labelVi: 'Đăng nhập Apple',
      labelEn: 'Apple Sign-In',
      noteVi: 'Cần cấu hình Apple Service ID trước khi bật.',
      noteEn: 'Requires Apple Service ID configuration.',
    },
  ];
}

export function updateUserProfileRecord(
  state: UnifiedDatabaseState,
  userId: string,
  patch: Partial<Pick<UserProfileRecord, 'displayName' | 'phone' | 'preferredLanguage' | 'city' | 'privacyConsentMarketing' | 'privacyConsentAnalytics'>>,
  nowIso: string = new Date().toISOString()
): UnifiedDatabaseState {
  const existing = (state.userProfiles || []).find((p) => p.userId === userId);
  const demoUser = state.users.find((u) => u.id === userId);
  const nextRecord: UserProfileRecord = {
    userId,
    displayName: patch.displayName ?? existing?.displayName ?? demoUser?.fullName ?? 'Người dùng',
    email: existing?.email ?? demoUser?.email ?? '',
    phone: patch.phone ?? existing?.phone ?? demoUser?.phone ?? '',
    preferredLanguage: patch.preferredLanguage ?? existing?.preferredLanguage ?? 'vi',
    city: patch.city ?? existing?.city,
    privacyConsentMarketing: patch.privacyConsentMarketing ?? existing?.privacyConsentMarketing ?? false,
    privacyConsentAnalytics: patch.privacyConsentAnalytics ?? existing?.privacyConsentAnalytics ?? true,
    deactivationRequestedAt: existing?.deactivationRequestedAt,
    deactivationReason: existing?.deactivationReason,
    updatedAt: nowIso,
  };

  const rest = (state.userProfiles || []).filter((p) => p.userId !== userId);
  return { ...state, userProfiles: [nextRecord, ...rest], updatedAt: nowIso };
}

export function requestAccountDeactivation(
  state: UnifiedDatabaseState,
  userId: string,
  reason: string,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const clean = reason.trim();
  if (clean.length < 5) {
    return { ok: false, error: 'Vui lòng nhập lý do tối thiểu 5 ký tự.' };
  }
  const existing = (state.userProfiles || []).find((p) => p.userId === userId);
  const demoUser = state.users.find((u) => u.id === userId);
  const nextRecord: UserProfileRecord = {
    userId,
    displayName: existing?.displayName ?? demoUser?.fullName ?? 'Người dùng',
    email: existing?.email ?? demoUser?.email ?? '',
    phone: existing?.phone ?? demoUser?.phone ?? '',
    preferredLanguage: existing?.preferredLanguage ?? 'vi',
    city: existing?.city,
    privacyConsentMarketing: false,
    privacyConsentAnalytics: existing?.privacyConsentAnalytics ?? false,
    deactivationRequestedAt: nowIso,
    deactivationReason: clean,
    updatedAt: nowIso,
  };
  return {
    ok: true,
    nextState: {
      ...state,
      userProfiles: [nextRecord, ...(state.userProfiles || []).filter((p) => p.userId !== userId)],
      updatedAt: nowIso,
    },
  };
}

export function acceptWorkspaceInvitation(
  state: UnifiedDatabaseState,
  invitationId: string,
  acceptingUserEmail: string,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; invitation: WorkspaceInvitation } | { ok: false; error: string } {
  const inv = (state.workspaceInvitations || []).find((i) => i.id === invitationId);
  if (!inv) return { ok: false, error: 'Không tìm thấy lời mời.' };
  if (inv.status !== 'PENDING') return { ok: false, error: `Lời mời không còn ở trạng thái chờ (${inv.status}).` };
  if (inv.expiresAt < nowIso) return { ok: false, error: 'Lời mời đã hết hạn.' };
  if (inv.inviteeEmail.toLowerCase() !== acceptingUserEmail.trim().toLowerCase()) {
    return { ok: false, error: 'Email tài khoản không khớp với người được mời.' };
  }
  const updated: WorkspaceInvitation = { ...inv, status: 'ACCEPTED', acceptedAt: nowIso };
  return {
    ok: true,
    invitation: updated,
    nextState: {
      ...state,
      workspaceInvitations: (state.workspaceInvitations || []).map((i) => (i.id === invitationId ? updated : i)),
      updatedAt: nowIso,
    },
  };
}

/**
 * Validates whether a renter/host multi-user action obeys organization isolation and session separation.
 */
export function validateMultiUserAction(input: {
  actorUserId: string;
  targetOrganizationId: string;
  actorOrgIds: string[];
  isAdmin: boolean;
  idempotencyKey?: string;
  seenKeys?: Set<string>;
}): { ok: true } | { ok: false; code: string; message: string } {
  if (!input.actorUserId) {
    return { ok: false, code: 'UNAUTHENTICATED', message: 'Cần đăng nhập trước khi thực hiện thao tác.' };
  }
  if (!input.isAdmin && !input.actorOrgIds.includes(input.targetOrganizationId)) {
    return { ok: false, code: 'ORG_ISOLATION_DENIED', message: 'Tài khoản không có quyền truy cập tổ chức này.' };
  }
  if (input.idempotencyKey && input.seenKeys && input.seenKeys.has(input.idempotencyKey)) {
    return { ok: false, code: 'DUPLICATE_REQUEST', message: 'Yêu cầu trùng khóa idempotency.' };
  }
  return { ok: true };
}
