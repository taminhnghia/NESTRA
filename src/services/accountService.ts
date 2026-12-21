import type {
  ConnectedAuthMethodStatus,
  DeploymentEnvironment,
  UnifiedDatabaseState,
  UserProfileRecord,
  WorkspaceInvitation,
} from '../types/domain';
import { getDataMode } from '../config/runtimeConfig';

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
  const hasFirebase = Boolean(import.meta.env.VITE_FIREBASE_API_KEY && import.meta.env.VITE_FIREBASE_PROJECT_ID);
  return [
    {
      method: 'EMAIL_PASSWORD',
      status: mode === 'CONNECTED' && hasFirebase ? 'CONNECTED' : hasFirebase ? 'DEMO_ONLY' : 'CONFIGURATION_REQUIRED',
      labelVi: 'Email & mật khẩu',
      labelEn: 'Email & password',
      noteVi:
        mode === 'CONNECTED' && hasFirebase
          ? 'Đã cấu hình Firebase Auth.'
          : 'Đang chạy tài khoản Demo cục bộ; cần Firebase Auth + Backend để đồng bộ đa thiết bị.',
      noteEn:
        mode === 'CONNECTED' && hasFirebase
          ? 'Firebase Auth configured.'
          : 'Running local Demo accounts; requires Firebase Auth + Backend for cross-device sync.',
    },
    {
      method: 'GOOGLE',
      status: hasFirebase ? 'DEMO_ONLY' : 'CONFIGURATION_REQUIRED',
      labelVi: 'Đăng nhập Google',
      labelEn: 'Google Sign-In',
      noteVi: hasFirebase ? 'Sẵn sàng gắn OAuth trên chế độ CONNECTED.' : 'Chưa cấu hình OAuth provider.',
      noteEn: hasFirebase ? 'Ready for CONNECTED OAuth flow.' : 'OAuth provider not configured.',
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
