import { ShieldAlert, ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { useAppStore } from '../../contexts/AppStoreContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { canAccessOrganization, hasPermission, hasRole } from '../../services/authService';
import { getLocalizedRoleLabel } from '../../i18n/content';
import type { PermissionKey, RoleKey } from '../../types/domain';
import { isDemoModeAllowed } from '../../config/runtimeConfig';

interface UnauthorizedProps {
  title: string;
  description: string;
  suggestedRoles?: RoleKey[];
  onGoHome: () => void;
}

export function UnauthorizedPanel({
  title,
  description,
  suggestedRoles = [],
  onGoHome,
}: UnauthorizedProps) {
  const { db, currentUser, switchDemoUser } = useAppStore();
  const { lang } = useLanguage();
  const demoMode = isDemoModeAllowed() && db.featureFlags.ENABLE_DEMO_MODE;

  const suggestedUsers =
    suggestedRoles.length > 0
      ? db.users.filter((u) => suggestedRoles.includes(u.role)).slice(0, 3)
      : [];

  return (
    <div
      className="max-w-[720px] mx-auto px-4 sm:px-6 py-16"
      data-testid="unauthorized-panel"
      data-current-user={currentUser.id}
      data-current-role={currentUser.role}
    >
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-8 text-center space-y-5">
        <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A]">{title}</h1>
          <p className="mt-2 text-sm text-[#475569] leading-relaxed">{description}</p>
          <p className="mt-1.5 text-xs text-[#64748B]">
            {lang === 'en' ? 'Current role:' : 'Vai trò hiện tại:'}{' '}
            <strong>{currentUser.fullName}</strong> ({getLocalizedRoleLabel(currentUser.role, lang)})
          </p>
        </div>

        {demoMode && suggestedUsers.length > 0 && (
          <div className="pt-4 border-t border-[#E2E8F0] space-y-3">
            <div className="text-xs font-medium text-[#64748B]">
              {lang === 'en'
                ? 'Quickly switch to a compatible demo account:'
                : 'Chuyển nhanh tài khoản thử nghiệm phù hợp:'}
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {suggestedUsers.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => switchDemoUser(u.id)}
                  className="h-9 px-3.5 rounded-lg bg-[#EEF4FC] hover:bg-[#DBEAFE] text-[#0057C2] text-xs font-semibold cursor-pointer transition-colors"
                >
                  {u.fullName} · {getLocalizedRoleLabel(u.role, lang)}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="pt-2 flex flex-wrap justify-center gap-2">
          {!demoMode && (
            <>
              <button
                type="button"
                onClick={() => {
                  const next = typeof window !== 'undefined' ? window.location.pathname : '/';
                  if (typeof window !== 'undefined') {
                    window.history.pushState(null, '', `/login?next=${encodeURIComponent(next)}`);
                    window.dispatchEvent(new PopStateEvent('popstate'));
                  }
                }}
                className="h-10 px-4 rounded-lg bg-[#123D35] hover:bg-[#167F5E] text-sm font-semibold text-white cursor-pointer"
              >
                {lang === 'en' ? 'Sign in' : 'Đăng nhập'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== 'undefined') {
                    window.history.pushState(null, '', '/register');
                    window.dispatchEvent(new PopStateEvent('popstate'));
                  }
                }}
                className="h-10 px-4 rounded-lg border border-[#C9DBD2] bg-white hover:bg-[#E4EEE9] text-sm font-semibold text-[#123D35] cursor-pointer"
              >
                {lang === 'en' ? 'Create account' : 'Đăng ký'}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onGoHome}
            className="h-10 px-4 rounded-lg border border-[#E2E8F0] hover:bg-[#F8FAFC] text-sm font-medium text-[#334155] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            {lang === 'en' ? 'Back to Home' : 'Về trang chủ'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function RoleGuard({
  allowedRoles,
  onGoHome,
  children,
}: {
  allowedRoles: RoleKey[];
  onGoHome: () => void;
  children: ReactNode;
}) {
  const { currentUser } = useAppStore();
  const { lang } = useLanguage();
  if (!hasRole(currentUser, allowedRoles)) {
    const roleList = allowedRoles.map((r) => getLocalizedRoleLabel(r, lang)).join(', ');
    return (
      <UnauthorizedPanel
        title={
          lang === 'en'
            ? 'You do not have access to this area'
            : 'Bạn không có quyền truy cập khu vực này'
        }
        description={
          lang === 'en'
            ? `This page is restricted to: ${roleList}.`
            : `Trang này chỉ dành cho vai trò: ${roleList}.`
        }
        suggestedRoles={allowedRoles}
        onGoHome={onGoHome}
      />
    );
  }
  return <>{children}</>;
}

export function PermissionGuard({
  permission,
  onGoHome,
  children,
}: {
  permission: PermissionKey;
  onGoHome: () => void;
  children: ReactNode;
}) {
  const { currentUser } = useAppStore();
  const { lang } = useLanguage();
  if (!hasPermission(currentUser, permission)) {
    return (
      <UnauthorizedPanel
        title={
          lang === 'en'
            ? 'Insufficient permissions'
            : 'Không đủ quyền thực hiện thao tác'
        }
        description={
          lang === 'en'
            ? `Your current account does not have the "${permission}" permission.`
            : `Tài khoản hiện tại chưa được cấp quyền "${permission}".`
        }
        onGoHome={onGoHome}
      />
    );
  }
  return <>{children}</>;
}

export function OrganizationGuard({
  organizationId,
  onGoHome,
  children,
}: {
  organizationId: string;
  onGoHome: () => void;
  children: ReactNode;
}) {
  const { currentUser } = useAppStore();
  const { lang } = useLanguage();
  if (!canAccessOrganization(currentUser, organizationId)) {
    return (
      <UnauthorizedPanel
        title={
          lang === 'en'
            ? 'Restricted to another organization'
            : 'Truy cập bị giới hạn theo tổ chức'
        }
        description={
          lang === 'en'
            ? 'Your account does not belong to the operating organization that owns this data.'
            : 'Tài khoản của bạn không thuộc đơn vị vận hành sở hữu dữ liệu này.'
        }
        onGoHome={onGoHome}
      />
    );
  }
  return <>{children}</>;
}
