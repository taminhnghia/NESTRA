import { useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  FlaskConical,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  Shield,
  ShieldCheck,
  Trash2,
  Upload,
  User,
  Users,
} from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { useAppStore } from '../../contexts/AppStoreContext';
import { isDemoModeAllowed } from '../../config/runtimeConfig';
import { ACCOUNT_MASTER_BY_CODE } from '../../config/accountMaster';
import {
  getAccountStatusLabel,
  getApplicationStatusLabel,
  getInternalPrivilegedRoleEntries,
  getInviteOnlyRoleEntries,
  getSelfApplicableRoleEntries,
  validateRoleApplicationRequest,
  type OrganizationRequestRecord,
  type RoleApplicationRecord,
} from '../../services/accountCenterService';
import {
  changeAuthenticatedPassword,
  localizeAuthError,
  OFFICIAL_CANONICAL_DOMAIN,
  requestAccountDeletionRow,
  resendVerificationEmail,
  submitOrganizationRequestRow,
  submitRoleApplicationRow,
  updateAccountProfileRow,
  uploadToSupabaseStorage,
} from '../../services/supabaseService';
import { acceptWorkspaceInvitation } from '../../services/accountService';
import { getLocalizedRoleLabel } from '../../i18n/content';

export type AccountSection =
  | 'profile'
  | 'roles'
  | 'security'
  | 'notifications'
  | 'organizations'
  | 'activity';

interface AccountCenterPageProps {
  initialSection?: string;
  onNavigate: (path: string) => void;
}

const SECTION_PATHS: Record<AccountSection, string> = {
  profile: '/account',
  roles: '/account/roles',
  security: '/account/security',
  notifications: '/account/notifications',
  organizations: '/account/organizations',
  activity: '/account/activity',
};

function normalizeSection(raw?: string): AccountSection {
  if (
    raw === 'roles' ||
    raw === 'security' ||
    raw === 'notifications' ||
    raw === 'organizations' ||
    raw === 'activity'
  ) {
    return raw;
  }
  return 'profile';
}

export default function AccountCenterPage({ initialSection, onNavigate }: AccountCenterPageProps) {
  const { lang, setLang, tr } = useLanguage();
  const {
    isAuthenticated,
    isSupabaseReady,
    isEmailVerified,
    authUser,
    profile,
    roleApplications,
    orgRequests,
    auditLogs,
    schemaPendingNotice,
    setRoleApplications,
    setOrgRequests,
    patchLocalProfile,
    refreshAccountData,
    signOut,
  } = useAuth();
  const { db, currentUser, showToast, switchDemoUser } = useAppStore();
  const demoMode = isDemoModeAllowed();

  const [section, setSection] = useState<AccountSection>(() => normalizeSection(initialSection));
  useEffect(() => {
    setSection(normalizeSection(initialSection));
  }, [initialSection]);

  const changeSection = (next: AccountSection) => {
    setSection(next);
    onNavigate(SECTION_PATHS[next]);
  };

  // Profile form state
  const [fullName, setFullName] = useState(profile?.fullName || (demoMode ? currentUser.fullName : ''));
  const [phone, setPhone] = useState(profile?.phone || (demoMode ? currentUser.phone : ''));
  const [city, setCity] = useState(profile?.city || 'TP. Hồ Chí Minh');
  const [bio, setBio] = useState(profile?.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatarUrl || '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName);
      setPhone(profile.phone);
      setCity(profile.city || 'TP. Hồ Chí Minh');
      setBio(profile.bio || '');
      setAvatarUrl(profile.avatarUrl || '');
    } else if (demoMode) {
      setFullName(currentUser.fullName);
      setPhone(currentUser.phone);
    }
  }, [profile, demoMode, currentUser.fullName, currentUser.phone]);

  // Role application state
  const [selectedRoleCode, setSelectedRoleCode] = useState('landlord');
  const [roleOrgName, setRoleOrgName] = useState('');
  const [roleSummary, setRoleSummary] = useState('');
  const [roleDocNote, setRoleDocNote] = useState('');
  const [roleSubmitting, setRoleSubmitting] = useState(false);
  const [demoRoleApps, setDemoRoleApps] = useState<RoleApplicationRecord[]>([]);

  // Security password state
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [pwdBusy, setPwdBusy] = useState(false);

  // Notifications & privacy
  const [notifPrefs, setNotifPrefs] = useState(
    profile?.notificationPrefs || {
      emailBookings: true,
      emailSecurity: true,
      emailMarketing: false,
      inAppAll: true,
    }
  );
  const [privacyPrefs, setPrivacyPrefs] = useState(
    profile?.privacyPrefs || {
      shareAnalytics: true,
      showProfilePublic: false,
      marketingConsent: false,
    }
  );
  const [prefsSaving, setPrefsSaving] = useState(false);

  // Organizations request state
  const [orgName, setOrgName] = useState('');
  const [orgType, setOrgType] = useState<OrganizationRequestRecord['organizationType']>('LANDLORD');
  const [orgTaxCode, setOrgTaxCode] = useState('');
  const [orgCity, setOrgCity] = useState('TP. Hồ Chí Minh');
  const [orgPhone, setOrgPhone] = useState('');
  const [orgNote, setOrgNote] = useState('');
  const [orgBusy, setOrgBusy] = useState(false);
  const [demoOrgReqs, setDemoOrgReqs] = useState<OrganizationRequestRecord[]>([]);

  // Deletion request state
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);

  // Unauthenticated gate on OFFICIAL
  if (!demoMode && !isAuthenticated) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-[#E2E0D8] bg-white p-8 space-y-5">
          <div className="w-12 h-12 rounded-xl bg-[#E4EEE9] text-[#123D35] flex items-center justify-center mx-auto">
            <User className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#123D35]">
            {tr('Đăng nhập để quản lý Tài khoản 360', 'Sign in to access Account Center 360')}
          </h1>
          <p className="text-sm text-[#58666E]">
            {tr(
              'Quản lý thông tin cá nhân, vai trò đã đăng ký, bảo mật phiên đăng nhập, tùy chọn thông báo và tổ chức của bạn.',
              'Manage your profile, role applications, security sessions, notification preferences, and organizations.'
            )}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigate(`/login?next=${encodeURIComponent(SECTION_PATHS[section])}`)}
              className="px-5 py-2.5 rounded-xl bg-[#123D35] hover:bg-[#167F5E] text-white text-sm font-semibold cursor-pointer"
            >
              {tr('Đăng nhập', 'Sign in')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/register')}
              className="px-5 py-2.5 rounded-xl border border-[#C9DBD2] text-[#123D35] hover:bg-[#F7F6F2] text-sm font-semibold cursor-pointer"
            >
              {tr('Đăng ký miễn phí', 'Create account')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const displayEmail = profile?.email || authUser?.email || (demoMode ? currentUser.email : '');
  const displayRole = profile?.platformRole || (demoMode ? currentUser.role : 'seeker');
  const displayStatus = profile?.accountStatus || 'ACTIVE';
  const visibleRoleApps = demoMode ? demoRoleApps : roleApplications;
  const visibleOrgReqs = demoMode ? demoOrgReqs : orgRequests;
  const pendingInvitations = (db.workspaceInvitations || []).filter(
    (inv) => inv.status === 'PENDING' && (!displayEmail || inv.inviteeEmail.toLowerCase() === displayEmail.toLowerCase())
  );

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileSaving(true);
    try {
      if (demoMode) {
        showToast(tr('Đã mô phỏng lưu hồ sơ trong phiên DEMO.', 'Simulated profile update saved in DEMO.'), 'success');
        return;
      }
      if (authUser && isSupabaseReady) {
        const res = await updateAccountProfileRow(authUser.id, {
          full_name: fullName.trim(),
          phone: phone.trim() || null,
          city: city.trim() || null,
          bio: bio.trim() || null,
          preferred_language: lang,
        });
        if (!res.ok) {
          showToast(localizeAuthError(res.error, lang), 'info');
          return;
        }
        patchLocalProfile({ fullName: fullName.trim(), phone: phone.trim(), city: city.trim(), bio: bio.trim() });
        showToast(tr('Đã cập nhật hồ sơ cá nhân.', 'Profile updated.'), 'success');
      }
    } finally {
      setProfileSaving(false);
    }
  }

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const { validateImageFile, readImageAsOptimizedDataUrl } = await import('../../utils/imageUpload');
    const check = validateImageFile(file, lang);
    if (!check.ok) {
      showToast(check.error, 'info');
      e.target.value = '';
      return;
    }
    if (demoMode) {
      setAvatarBusy(true);
      try {
        const dataUrl = await readImageAsOptimizedDataUrl(file, { maxDimension: 512, quality: 0.82 });
        setAvatarUrl(dataUrl);
        patchLocalProfile({ avatarUrl: dataUrl });
        showToast(
          tr('Đã cập nhật ảnh đại diện (xem trước cục bộ trong DEMO).', 'Avatar updated (local preview in DEMO).'),
          'success'
        );
      } finally {
        setAvatarBusy(false);
        e.target.value = '';
      }
      return;
    }
    if (!authUser || !isSupabaseReady) {
      showToast(
        tr('Vui lòng đăng nhập để tải ảnh đại diện lên.', 'Please sign in to upload your avatar.'),
        'info'
      );
      e.target.value = '';
      return;
    }
    setAvatarBusy(true);
    try {
      const res = await uploadToSupabaseStorage({
        bucket: 'avatars',
        file,
        ownerScopeId: authUser.id,
        upsert: true,
      });
      if (!res.ok || !res.data?.publicUrl) {
        showToast(res.error || tr('Không thể tải ảnh đại diện.', 'Avatar upload failed.'), 'info');
        return;
      }
      setAvatarUrl(res.data.publicUrl);
      await updateAccountProfileRow(authUser.id, { avatar_url: res.data.publicUrl });
      patchLocalProfile({ avatarUrl: res.data.publicUrl });
      showToast(tr('Đã cập nhật ảnh đại diện.', 'Avatar updated.'), 'success');
    } finally {
      setAvatarBusy(false);
      e.target.value = '';
    }
  }

  async function handleSubmitRoleApp(e: React.FormEvent) {
    e.preventDefault();
    const check = validateRoleApplicationRequest({
      roleCode: selectedRoleCode,
      summary: roleSummary,
      currentRole: displayRole,
    });
    if (!check.ok) {
      showToast(lang === 'en' ? check.errorEn : check.errorVi, 'info');
      return;
    }
    setRoleSubmitting(true);
    try {
      const docs = roleDocNote.trim() ? [roleDocNote.trim()] : [];
      if (demoMode) {
        const fake: RoleApplicationRecord = {
          id: `demo-app-${Date.now()}`,
          userId: currentUser.id,
          requestedRole: check.roleCode,
          status: 'PENDING',
          organizationName: roleOrgName.trim() || undefined,
          summary: check.summary,
          supportingDocuments: docs,
          createdAt: new Date().toISOString(),
        };
        setDemoRoleApps((prev) => [fake, ...prev]);
        setRoleSummary('');
        setRoleOrgName('');
        setRoleDocNote('');
        showToast(tr('Đã tạo đơn đăng ký vai trò mô phỏng (Chờ duyệt).', 'Submitted simulated role application (Pending).'), 'success');
        return;
      }
      if (authUser && isSupabaseReady) {
        const res = await submitRoleApplicationRow({
          userId: authUser.id,
          requestedRole: check.roleCode,
          organizationName: roleOrgName,
          summary: check.summary,
          supportingDocuments: docs,
        });
        if (!res.ok) {
          showToast(localizeAuthError(res.error, lang), 'info');
          return;
        }
        setRoleSummary('');
        setRoleOrgName('');
        setRoleDocNote('');
        await refreshAccountData();
        showToast(tr('Đã gửi yêu cầu vai trò. Trạng thái: Chờ duyệt.', 'Role application submitted (Pending review).'), 'success');
      }
    } finally {
      setRoleSubmitting(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPwd.length < 8) {
      showToast(tr('Mật khẩu mới cần tối thiểu 8 ký tự.', 'Password must be at least 8 characters.'), 'info');
      return;
    }
    if (newPwd !== confirmPwd) {
      showToast(tr('Xác nhận mật khẩu chưa khớp.', 'Passwords do not match.'), 'info');
      return;
    }
    if (demoMode) {
      showToast(tr('DEMO không thay đổi mật khẩu thật.', 'DEMO mode does not update real passwords.'), 'info');
      return;
    }
    setPwdBusy(true);
    try {
      const res = await changeAuthenticatedPassword(currentPwd, newPwd, displayEmail);
      if (!res.ok) {
        showToast(localizeAuthError(res.error, lang), 'info');
        return;
      }
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
      showToast(tr('Đã cập nhật mật khẩu thành công.', 'Password changed successfully.'), 'success');
    } finally {
      setPwdBusy(false);
    }
  }

  async function handleSavePrefs() {
    setPrefsSaving(true);
    try {
      if (demoMode) {
        showToast(tr('Đã lưu tùy chọn thông báo/riêng tư cục bộ trong DEMO.', 'Saved preferences in DEMO sandbox.'), 'success');
        return;
      }
      if (authUser && isSupabaseReady) {
        const res = await updateAccountProfileRow(authUser.id, {
          notification_prefs: notifPrefs,
          privacy_prefs: privacyPrefs,
        });
        if (!res.ok) {
          showToast(localizeAuthError(res.error, lang), 'info');
          return;
        }
        patchLocalProfile({ notificationPrefs: notifPrefs, privacyPrefs });
        showToast(tr('Đã lưu tùy chọn thông báo & quyền riêng tư.', 'Preferences saved.'), 'success');
      }
    } finally {
      setPrefsSaving(false);
    }
  }

  async function handleSubmitOrgRequest(e: React.FormEvent) {
    e.preventDefault();
    if (orgName.trim().length < 3) {
      showToast(tr('Vui lòng nhập tên tổ chức hợp lệ.', 'Please enter a valid organization name.'), 'info');
      return;
    }
    setOrgBusy(true);
    try {
      if (demoMode) {
        setDemoOrgReqs((prev) => [
          {
            id: `demo-org-${Date.now()}`,
            requesterUserId: currentUser.id,
            organizationName: orgName.trim(),
            organizationType: orgType,
            taxCode: orgTaxCode.trim() || undefined,
            city: orgCity,
            phone: orgPhone.trim() || undefined,
            note: orgNote.trim() || undefined,
            status: 'PENDING',
            createdAt: new Date().toISOString(),
          },
          ...prev,
        ]);
        setOrgName('');
        setOrgTaxCode('');
        setOrgPhone('');
        setOrgNote('');
        showToast(tr('Đã gửi hồ sơ tổ chức mô phỏng (Chờ duyệt).', 'Simulated organization request submitted.'), 'success');
        return;
      }
      if (authUser && isSupabaseReady) {
        const res = await submitOrganizationRequestRow({
          requesterUserId: authUser.id,
          organizationName: orgName,
          organizationType: orgType,
          taxCode: orgTaxCode,
          city: orgCity,
          phone: orgPhone,
          note: orgNote,
        });
        if (!res.ok) {
          showToast(localizeAuthError(res.error, lang), 'info');
          return;
        }
        setOrgName('');
        setOrgTaxCode('');
        setOrgPhone('');
        setOrgNote('');
        await refreshAccountData();
        showToast(tr('Đã gửi hồ sơ đăng ký tổ chức (Chờ duyệt).', 'Organization request submitted.'), 'success');
      }
    } finally {
      setOrgBusy(false);
    }
  }

  async function handleRequestDeletion() {
    if (deleteReason.trim().length < 5) {
      showToast(tr('Vui lòng nhập lý do tối thiểu 5 ký tự.', 'Please provide a reason (at least 5 characters).'), 'info');
      return;
    }
    if (demoMode) {
      showToast(tr('DEMO không xóa tài khoản thật.', 'DEMO mode does not delete real accounts.'), 'info');
      setDeleteConfirm(false);
      return;
    }
    if (!authUser || !isSupabaseReady) return;
    setDeleteBusy(true);
    try {
      const res = await requestAccountDeletionRow(authUser.id, deleteReason);
      if (!res.ok) {
        showToast(localizeAuthError(res.error, lang), 'info');
        return;
      }
      patchLocalProfile({
        accountStatus: 'DELETION_REQUESTED',
        deletionRequestedAt: new Date().toISOString(),
        deletionReason: deleteReason.trim(),
      });
      setDeleteConfirm(false);
      setDeleteReason('');
      showToast(
        tr('Đã ghi nhận yêu cầu xóa tài khoản. Quản trị viên sẽ xử lý theo quy trình bảo mật.', 'Account deletion request recorded.'),
        'success'
      );
    } finally {
      setDeleteBusy(false);
    }
  }

  const navItems: { id: AccountSection; label: string; icon: typeof User }[] = [
    { id: 'profile', label: tr('Hồ sơ cá nhân', 'Profile'), icon: User },
    { id: 'roles', label: tr('Vai trò & Đăng ký', 'Roles'), icon: Users },
    { id: 'security', label: tr('Bảo mật & Phiên', 'Security'), icon: Shield },
    { id: 'notifications', label: tr('Thông báo & Riêng tư', 'Notifications & Privacy'), icon: Bell },
    { id: 'organizations', label: tr('Tổ chức', 'Organizations'), icon: Building2 },
    { id: 'activity', label: tr('Hoạt động', 'Activity'), icon: Activity },
  ];

  const selfRoles = getSelfApplicableRoleEntries();
  const inviteOnlyRoles = getInviteOnlyRoleEntries();
  const privilegedRoles = getInternalPrivilegedRoleEntries();
  const activeRoleEntry = ACCOUNT_MASTER_BY_CODE[displayRole];

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F7F6F2] py-6 sm:py-10" data-testid="account-center-page">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 space-y-6">
        {/* Clean page header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#58666E]">
              {tr('Tài khoản 360', 'Account Center 360')} · {getAccountStatusLabel(displayStatus, lang)} ·{' '}
              {demoMode ? tr('Môi trường DEMO cục bộ', 'Local DEMO sandbox') : 'Supabase Auth'}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#123D35] mt-1">
              {fullName || displayEmail || tr('Tài khoản của tôi', 'My Account')}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('/onboarding')}
              className="px-3.5 py-2 rounded-xl border border-[#C9DBD2] bg-white hover:bg-[#E4EEE9] text-xs font-semibold text-[#123D35] cursor-pointer"
            >
              {tr('Thiết lập mục tiêu', 'Onboarding')}
            </button>
            {!demoMode && (
              <button
                type="button"
                onClick={async () => {
                  await signOut('local');
                  onNavigate('/');
                }}
                className="px-3.5 py-2 rounded-xl border border-[#E2E0D8] bg-white hover:bg-rose-50 hover:text-rose-700 text-xs font-semibold text-[#202C33] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                {tr('Đăng xuất', 'Sign out')}
              </button>
            )}
          </div>
        </div>

        {demoMode && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-amber-700 shrink-0" />
              {tr(
                'Đang xem Account Center 360 ở chế độ DEMO. Không có email thật hay tài khoản production nào bị thay đổi.',
                'Viewing Account Center 360 in DEMO sandbox mode. No real emails or production records are modified.'
              )}
            </span>
            <a
              href={`${OFFICIAL_CANONICAL_DOMAIN}/register`}
              className="font-semibold underline text-amber-900"
            >
              {tr('Đăng ký tài khoản thật', 'Register real account')}
            </a>
          </div>
        )}

        {schemaPendingNotice && !demoMode && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
            {tr(
              'Lưu ý: một số bảng Account Center 360 (migration 018_public_auth_account_center.sql) chưa được chạy trên Supabase. Hồ sơ cơ bản vẫn hoạt động bình thường.',
              'Note: migration 018_public_auth_account_center.sql has not been executed on Supabase yet. Basic profile auth remains functional.'
            )}
          </div>
        )}

        {displayStatus === 'SUSPENDED' && (
          <div
            role="alert"
            data-testid="account-suspended-banner"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm text-rose-900 font-medium"
          >
            {tr(
              'Tài khoản của bạn đang bị tạm khóa. Mọi thao tác chỉnh sửa, gửi yêu cầu vai trò hoặc thao tác bảo vệ đều bị chặn ở máy chủ cho đến khi quản trị viên khôi phục.',
              'Your account is currently suspended. Protected mutations, profile updates, and role applications are blocked at the server until restored by an administrator.'
            )}
          </div>
        )}

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Sidebar Navigation */}
          <aside className="lg:col-span-3 rounded-2xl border border-[#E2E0D8] bg-white p-3">
            <nav className="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => changeSection(item.id)}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#E4EEE9] text-[#123D35] font-semibold'
                        : 'text-[#58666E] hover:bg-[#F7F6F2] hover:text-[#123D35]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Main Section Panel */}
          <div className="lg:col-span-9 rounded-2xl border border-[#E2E0D8] bg-white p-6 sm:p-7 space-y-6">
            {section === 'profile' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center gap-4 pb-5 border-b border-[#E2E0D8]">
                  <div className="w-16 h-16 rounded-2xl bg-[#123D35] text-white flex items-center justify-center text-xl font-bold overflow-hidden shrink-0">
                    {avatarUrl ? (
                      <img src={avatarUrl} alt={fullName} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    ) : (
                      (fullName || displayEmail || 'N').slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div className="flex-1 min-w-[200px]">
                    <p className="font-semibold text-[#123D35]">{fullName || displayEmail}</p>
                    <p className="text-xs text-[#58666E] mt-0.5">
                      {displayEmail} ·{' '}
                      {isEmailVerified || demoMode
                        ? tr('Email đã xác thực', 'Email verified')
                        : tr('Chưa xác thực email', 'Email not verified')}
                    </p>
                    <p className="text-xs text-[#58666E] mt-0.5">
                      {tr('Vai trò hiện tại:', 'Active role:')}{' '}
                      <strong className="text-[#123D35]">
                        {activeRoleEntry ? (lang === 'en' ? activeRoleEntry.nameEn : activeRoleEntry.nameVi) : getLocalizedRoleLabel(displayRole as never, lang)}
                      </strong>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <label className="px-3.5 py-2 rounded-xl border border-[#C9DBD2] bg-white hover:bg-[#F7F6F2] text-xs font-semibold text-[#123D35] inline-flex items-center gap-1.5 cursor-pointer">
                      {avatarBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                      {tr('Đổi ảnh đại diện', 'Upload avatar')}
                      <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="hidden" onChange={handleAvatarUpload} />
                    </label>
                    {!demoMode && !isEmailVerified && displayEmail && (
                      <button
                        type="button"
                        onClick={async () => {
                          const r = await resendVerificationEmail(displayEmail);
                          showToast(
                            r.ok
                              ? tr('Đã gửi lại email xác thực.', 'Verification email resent.')
                              : localizeAuthError(r.error, lang),
                            r.ok ? 'success' : 'info'
                          );
                        }}
                        className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        {tr('Gửi lại xác thực', 'Resend verify')}
                      </button>
                    )}
                  </div>
                </div>

                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#202C33] mb-1.5">
                        {tr('Họ và tên', 'Full name')}
                      </label>
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full h-11 rounded-xl border border-[#C9DBD2] px-3.5 text-sm focus:border-[#20A47B] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#202C33] mb-1.5">
                        {tr('Số điện thoại', 'Phone number')}
                      </label>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full h-11 rounded-xl border border-[#C9DBD2] px-3.5 text-sm tabular-nums focus:border-[#20A47B] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#202C33] mb-1.5">
                        {tr('Tỉnh / Thành phố', 'City')}
                      </label>
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full h-11 rounded-xl border border-[#C9DBD2] px-3.5 text-sm focus:border-[#20A47B] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#202C33] mb-1.5">
                        {tr('Ngôn ngữ ưu tiên', 'Preferred language')}
                      </label>
                      <select
                        value={lang}
                        onChange={(e) => setLang(e.target.value === 'en' ? 'en' : 'vi')}
                        className="w-full h-11 rounded-xl border border-[#C9DBD2] bg-white px-3.5 text-sm focus:border-[#20A47B] focus:outline-none"
                      >
                        <option value="vi">Tiếng Việt</option>
                        <option value="en">English</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#202C33] mb-1.5">
                      {tr('Giới thiệu ngắn', 'Short bio')}
                    </label>
                    <textarea
                      rows={3}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder={tr('Khu vực sinh sống hoặc nhu cầu thuê/cho thuê của bạn...', 'Share your preferred areas or rental goals...')}
                      className="w-full rounded-xl border border-[#C9DBD2] p-3 text-sm focus:border-[#20A47B] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="px-5 py-2.5 rounded-xl bg-[#123D35] hover:bg-[#167F5E] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {profileSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                    {tr('Lưu hồ sơ', 'Save profile')}
                  </button>
                </form>

                {/* Account Deletion Request */}
                <div className="pt-6 border-t border-[#E2E0D8] space-y-3">
                  <h3 className="text-sm font-bold text-rose-800 flex items-center gap-1.5">
                    <Trash2 className="w-4 h-4" />
                    {tr('Yêu cầu xóa / đóng tài khoản', 'Request account deletion')}
                  </h3>
                  <p className="text-xs text-[#58666E]">
                    {tr(
                      'Yêu cầu sẽ được gửi tới quản trị viên để rà soát hợp đồng/hóa đơn đang mở trước khi khóa vĩnh viễn.',
                      'Deletion requests are reviewed by administrators to clear any active leases or invoices before closure.'
                    )}
                  </p>
                  {!deleteConfirm ? (
                    <button
                      type="button"
                      onClick={() => setDeleteConfirm(true)}
                      className="px-3.5 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
                    >
                      {tr('Gửi yêu cầu xóa tài khoản', 'Request deletion')}
                    </button>
                  ) : (
                    <div className="space-y-2.5 max-w-md">
                      <textarea
                        rows={2}
                        value={deleteReason}
                        onChange={(e) => setDeleteReason(e.target.value)}
                        placeholder={tr('Lý do yêu cầu đóng tài khoản...', 'Reason for closing your account...')}
                        className="w-full rounded-xl border border-rose-200 p-2.5 text-xs focus:outline-none"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={deleteBusy}
                          onClick={handleRequestDeletion}
                          className="px-3.5 py-2 rounded-lg bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                        >
                          {deleteBusy ? tr('Đang gửi...', 'Submitting...') : tr('Xác nhận gửi yêu cầu', 'Confirm request')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirm(false)}
                          className="px-3.5 py-2 rounded-lg border border-[#E2E0D8] text-xs font-semibold text-[#58666E] cursor-pointer"
                        >
                          {tr('Hủy', 'Cancel')}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {section === 'roles' && (
              <div className="space-y-7">
                <div className="space-y-3">
                  <h2 className="font-display text-lg font-bold text-[#123D35]">
                    {tr('Vai trò đã kích hoạt & chuyển không gian làm việc', 'Active roles & authorized switching')}
                  </h2>
                  <div className="rounded-xl border border-[#C9DBD2] bg-[#E4EEE9]/50 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#123D35]">
                        {activeRoleEntry ? (lang === 'en' ? activeRoleEntry.nameEn : activeRoleEntry.nameVi) : displayRole}
                      </p>
                      <p className="text-xs text-[#58666E] mt-0.5">
                        {activeRoleEntry?.crudPermissions || tr('Quyền truy cập theo phạm vi tài khoản.', 'Scoped account permissions.')}
                      </p>
                    </div>
                    {activeRoleEntry?.defaultDashboard && (
                      <button
                        type="button"
                        onClick={() => onNavigate(activeRoleEntry.defaultDashboard)}
                        className="px-3.5 py-2 rounded-xl bg-[#123D35] text-white text-xs font-semibold hover:bg-[#167F5E] cursor-pointer"
                      >
                        {tr('Mở bảng điều khiển', 'Open dashboard')}
                      </button>
                    )}
                  </div>

                  {demoMode && (
                    <div className="text-xs text-[#58666E] pt-1">
                      <span className="font-semibold text-[#123D35]">{tr('Chuyển nhanh vai trò DEMO:', 'DEMO quick switch:')}</span>{' '}
                      {db.users.slice(0, 6).map((u, idx) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => switchDemoUser(u.id)}
                          className="underline hover:text-[#123D35] mr-3 cursor-pointer"
                        >
                          {idx === 0 ? '' : ''}{getLocalizedRoleLabel(u.role, lang)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Role Application Form */}
                <form onSubmit={handleSubmitRoleApp} className="space-y-4 pt-5 border-t border-[#E2E0D8]">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#123D35]">
                      {tr('Đăng ký thêm vai trò (20-role Account Master)', 'Apply for an additional role')}
                    </h3>
                    <p className="text-xs text-[#58666E] mt-0.5">
                      {tr(
                        'Mọi đơn đều khởi đầu ở trạng thái Chờ duyệt và được kiểm soát bởi Admin tại tầng cơ sở dữ liệu.',
                        'All applications start Pending review and are enforced at the database/API layers.'
                      )}
                    </p>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#202C33] mb-1.5">
                        {tr('Vai trò muốn đăng ký', 'Requested role')}
                      </label>
                      <select
                        value={selectedRoleCode}
                        onChange={(e) => setSelectedRoleCode(e.target.value)}
                        className="w-full h-11 rounded-xl border border-[#C9DBD2] bg-white px-3 text-sm focus:border-[#20A47B] focus:outline-none"
                      >
                        {selfRoles.map((r) => (
                          <option key={r.code} value={r.code}>
                            {lang === 'en' ? r.nameEn : r.nameVi} ({r.code})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#202C33] mb-1.5">
                        {tr('Tên tòa nhà / tổ chức (nếu có)', 'Building / organization (optional)')}
                      </label>
                      <input
                        type="text"
                        value={roleOrgName}
                        onChange={(e) => setRoleOrgName(e.target.value)}
                        className="w-full h-11 rounded-xl border border-[#C9DBD2] px-3 text-sm focus:border-[#20A47B] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#202C33] mb-1.5">
                      {tr('Mô tả kinh nghiệm / tài sản / lý do đăng ký', 'Experience / property / purpose')} *
                    </label>
                    <textarea
                      rows={3}
                      required
                      minLength={15}
                      value={roleSummary}
                      onChange={(e) => setRoleSummary(e.target.value)}
                      placeholder={tr('Mô tả tối thiểu 15 ký tự...', 'Describe your eligibility (min 15 characters)...')}
                      className="w-full rounded-xl border border-[#C9DBD2] p-3 text-sm focus:border-[#20A47B] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#202C33] mb-1.5">
                      {tr('Ghi chú tài liệu minh chứng (tùy chọn — lưu riêng tư)', 'Supporting document reference (optional)')}
                    </label>
                    <input
                      type="text"
                      value={roleDocNote}
                      onChange={(e) => setRoleDocNote(e.target.value)}
                      placeholder={tr('Ví dụ: Đường dẫn hồ sơ trong private-documents hoặc mã giấy phép', 'e.g., private-documents reference or license code')}
                      className="w-full h-11 rounded-xl border border-[#C9DBD2] px-3 text-sm focus:border-[#20A47B] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={roleSubmitting}
                    className="px-5 py-2.5 rounded-xl bg-[#123D35] hover:bg-[#167F5E] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {roleSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    {tr('Gửi hồ sơ xét duyệt', 'Submit role application')}
                  </button>
                </form>

                {/* Application History */}
                <div className="space-y-3 pt-5 border-t border-[#E2E0D8]">
                  <h3 className="text-sm font-bold text-[#123D35]">
                    {tr('Trạng thái đơn đã gửi', 'Your role applications')} ({visibleRoleApps.length})
                  </h3>
                  {visibleRoleApps.length === 0 ? (
                    <p className="text-xs text-[#58666E]">
                      {tr('Bạn chưa gửi yêu cầu mở rộng vai trò nào.', 'No role applications submitted yet.')}
                    </p>
                  ) : (
                    <div className="divide-y divide-[#E2E0D8] border border-[#E2E0D8] rounded-xl">
                      {visibleRoleApps.map((app) => {
                        const r = ACCOUNT_MASTER_BY_CODE[app.requestedRole];
                        return (
                          <div key={app.id} className="p-4 flex flex-wrap items-start justify-between gap-2 text-xs">
                            <div className="space-y-1">
                              <p className="font-semibold text-[#123D35]">
                                {r ? (lang === 'en' ? r.nameEn : r.nameVi) : app.requestedRole} ·{' '}
                                <span className="font-medium text-[#58666E]">
                                  {getApplicationStatusLabel(app.status, lang)}
                                </span>
                              </p>
                              <p className="text-[#58666E]">{app.summary}</p>
                              {app.reviewerNote && (
                                <p className="text-[#202C33]">
                                  <strong>{tr('Phản hồi:', 'Reviewer note:')}</strong> {app.reviewerNote}
                                </p>
                              )}
                            </div>
                            <span className="text-[#58666E] tabular-nums">
                              {new Date(app.createdAt).toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN')}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Invite-only & Privileged Governance Reference */}
                <div className="grid md:grid-cols-2 gap-4 pt-4 border-t border-[#E2E0D8] text-xs">
                  <div className="rounded-xl bg-[#F7F6F2] p-4 space-y-2">
                    <p className="font-bold text-[#123D35]">
                      {tr('Vai trò nội bộ (chỉ qua lời mời tổ chức)', 'Internal staff roles (invite-only)')}
                    </p>
                    <p className="text-[#58666E] leading-relaxed">
                      {inviteOnlyRoles.map((r) => (lang === 'en' ? r.nameEn : r.nameVi)).join(' · ')}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F7F6F2] p-4 space-y-2">
                    <p className="font-bold text-[#123D35]">
                      {tr('Vai trò quản trị (cấm tự đăng ký)', 'Governance roles (never self-registered)')}
                    </p>
                    <p className="text-[#58666E] leading-relaxed">
                      {privilegedRoles.map((r) => (lang === 'en' ? r.nameEn : r.nameVi)).join(' · ')}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {section === 'security' && (
              <div className="space-y-6">
                <div className="rounded-xl border border-[#C9DBD2] bg-[#E4EEE9]/50 p-4 flex items-start gap-3 text-xs text-[#123D35]">
                  <ShieldCheck className="w-5 h-5 text-[#187E5B] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      {tr('Cơ chế bảo vệ tài khoản đang bật', 'Active account protections')}
                    </p>
                    <p className="text-[#202C33]">
                      {tr(
                        'Supabase Auth PKCE · Giới hạn tần suất đăng nhập · Danh sách domain chuyển hướng an toàn · Khóa chống tự nâng quyền ở tầng cơ sở dữ liệu.',
                        'Supabase Auth PKCE · Rate limiting · Safe redirect allowlist · Database trigger blocking privilege escalation.'
                      )}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
                  <h2 className="font-display text-base font-bold text-[#123D35] flex items-center gap-2">
                    <KeyRound className="w-4 h-4" />
                    {tr('Đổi mật khẩu', 'Change password')}
                  </h2>
                  <div>
                    <label className="block text-xs font-semibold text-[#202C33] mb-1.5">
                      {tr('Mật khẩu hiện tại', 'Current password')}
                    </label>
                    <input
                      type={showPwd ? 'text' : 'password'}
                      value={currentPwd}
                      onChange={(e) => setCurrentPwd(e.target.value)}
                      className="w-full h-11 rounded-xl border border-[#C9DBD2] px-3.5 text-sm focus:border-[#20A47B] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#202C33] mb-1.5">
                      {tr('Mật khẩu mới (tối thiểu 8 ký tự)', 'New password (min 8 chars)')}
                    </label>
                    <div className="relative">
                      <input
                        type={showPwd ? 'text' : 'password'}
                        minLength={8}
                        required
                        value={newPwd}
                        onChange={(e) => setNewPwd(e.target.value)}
                        className="w-full h-11 rounded-xl border border-[#C9DBD2] pl-3.5 pr-11 text-sm focus:border-[#20A47B] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPwd((v) => !v)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#58666E] cursor-pointer"
                      >
                        {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#202C33] mb-1.5">
                      {tr('Xác nhận mật khẩu mới', 'Confirm new password')}
                    </label>
                    <input
                      type={showPwd ? 'text' : 'password'}
                      minLength={8}
                      required
                      value={confirmPwd}
                      onChange={(e) => setConfirmPwd(e.target.value)}
                      className="w-full h-11 rounded-xl border border-[#C9DBD2] px-3.5 text-sm focus:border-[#20A47B] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={pwdBusy}
                    className="px-5 py-2.5 rounded-xl bg-[#123D35] hover:bg-[#167F5E] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {pwdBusy ? tr('Đang cập nhật...', 'Updating...') : tr('Cập nhật mật khẩu', 'Update password')}
                  </button>
                </form>

                <div className="pt-5 border-t border-[#E2E0D8] space-y-3">
                  <h3 className="text-sm font-bold text-[#123D35]">
                    {tr('Phiên đăng nhập & thiết bị', 'Active sessions')}
                  </h3>
                  <p className="text-xs text-[#58666E]">
                    {tr(
                      'Bạn đang đăng nhập trên trình duyệt này. Để thu hồi toàn bộ phiên đăng nhập trên mọi thiết bị khác, dùng nút bên dưới.',
                      'You are currently signed in on this browser. Use the button below to revoke sessions across all devices.'
                    )}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await signOut('local');
                        onNavigate('/');
                      }}
                      className="px-4 py-2 rounded-xl border border-[#C9DBD2] text-xs font-semibold text-[#202C33] hover:bg-[#F7F6F2] cursor-pointer"
                    >
                      {tr('Đăng xuất thiết bị này', 'Sign out this device')}
                    </button>
                    {!demoMode && (
                      <button
                        type="button"
                        onClick={async () => {
                          await signOut('global');
                          showToast(tr('Đã đăng xuất khỏi mọi thiết bị.', 'Signed out from all devices.'), 'success');
                          onNavigate('/');
                        }}
                        className="px-4 py-2 rounded-xl border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                      >
                        {tr('Đăng xuất mọi thiết bị', 'Sign out all devices')}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {section === 'notifications' && (
              <div className="space-y-6">
                <div className="space-y-3">
                  <h2 className="font-display text-base font-bold text-[#123D35]">
                    {tr('Tùy chọn thông báo', 'Notification preferences')}
                  </h2>
                  {[
                    { key: 'emailBookings' as const, vi: 'Email nhắc lịch xem phòng & cập nhật đặt lịch', en: 'Email alerts for viewing schedules & bookings' },
                    { key: 'emailSecurity' as const, vi: 'Email cảnh báo bảo mật & thay đổi mật khẩu', en: 'Email alerts for security & password changes' },
                    { key: 'emailMarketing' as const, vi: 'Email giới thiệu khu vực mới và ưu đãi', en: 'Optional newsletter & neighborhood highlights' },
                    { key: 'inAppAll' as const, vi: 'Hiển thị thông báo ngay trong ứng dụng', en: 'Show in-app notifications' },
                  ].map((item) => (
                    <label key={item.key} className="flex items-center justify-between gap-4 py-2.5 border-b border-[#E2E0D8] text-sm cursor-pointer">
                      <span>{lang === 'en' ? item.en : item.vi}</span>
                      <input
                        type="checkbox"
                        checked={notifPrefs[item.key]}
                        onChange={(e) => setNotifPrefs((prev) => ({ ...prev, [item.key]: e.target.checked }))}
                        className="w-4 h-4 accent-[#20A47B]"
                      />
                    </label>
                  ))}
                </div>

                <div className="space-y-3">
                  <h2 className="font-display text-base font-bold text-[#123D35]">
                    {tr('Quyền riêng tư dữ liệu', 'Privacy preferences')}
                  </h2>
                  {[
                    { key: 'shareAnalytics' as const, vi: 'Cho phép thống kê ẩn danh để cải thiện gợi ý tìm phòng', en: 'Allow anonymous analytics to improve search results' },
                    { key: 'showProfilePublic' as const, vi: 'Hiển thị hồ sơ công khai cơ bản khi đăng tin/đối tác', en: 'Show basic public profile on listings/partner pages' },
                    { key: 'marketingConsent' as const, vi: 'Đồng ý nhận thông tin đối tác dịch vụ đời sống', en: 'Consent to living service partner recommendations' },
                  ].map((item) => (
                    <label key={item.key} className="flex items-center justify-between gap-4 py-2.5 border-b border-[#E2E0D8] text-sm cursor-pointer">
                      <span>{lang === 'en' ? item.en : item.vi}</span>
                      <input
                        type="checkbox"
                        checked={privacyPrefs[item.key]}
                        onChange={(e) => setPrivacyPrefs((prev) => ({ ...prev, [item.key]: e.target.checked }))}
                        className="w-4 h-4 accent-[#20A47B]"
                      />
                    </label>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={prefsSaving}
                  onClick={handleSavePrefs}
                  className="px-5 py-2.5 rounded-xl bg-[#123D35] hover:bg-[#167F5E] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {prefsSaving ? tr('Đang lưu...', 'Saving...') : tr('Lưu tùy chọn', 'Save preferences')}
                </button>
              </div>
            )}

            {section === 'organizations' && (
              <div className="space-y-6">
                <div className="space-y-2">
                  <h2 className="font-display text-base font-bold text-[#123D35]">
                    {tr('Tổ chức & lời mời không gian làm việc', 'Organization memberships & invitations')}
                  </h2>
                  {demoMode && currentUser.organizationIds.length > 0 ? (
                    <div className="space-y-2 text-xs">
                      {currentUser.organizationIds.map((orgId) => {
                        const org = db.organizations.find((o) => o.id === orgId);
                        return (
                          <div key={orgId} className="rounded-xl border border-[#E2E0D8] p-3.5 flex items-center justify-between">
                            <div>
                              <p className="font-semibold text-[#123D35]">{org?.name || orgId}</p>
                              <p className="text-[#58666E]">{org?.city || org?.slug || 'ORGANIZATION'}</p>
                            </div>
                            <span className="text-[#187E5B] font-semibold inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" /> {tr('Thành viên', 'Member')}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ) : pendingInvitations.length === 0 ? (
                    <p className="text-xs text-[#58666E]">
                      {tr('Chưa có tổ chức hoặc lời mời nào gắn với tài khoản này.', 'No organization memberships or invitations yet.')}
                    </p>
                  ) : null}

                  {pendingInvitations.map((inv) => (
                    <div key={inv.id} className="rounded-xl border border-[#C9DBD2] bg-[#E4EEE9]/50 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-semibold text-[#123D35]">{inv.organizationId} · {inv.role}</p>
                        <p className="text-[#58666E]">{tr('Mời gửi đến:', 'Invited:')} {inv.inviteeEmail}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const r = acceptWorkspaceInvitation(db, inv.id, displayEmail);
                          showToast(r.ok ? tr('Đã chấp nhận lời mời (DEMO).', 'Invitation accepted (DEMO).') : r.error, r.ok ? 'success' : 'info');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#123D35] text-white font-semibold cursor-pointer"
                      >
                        {tr('Chấp nhận lời mời', 'Accept invite')}
                      </button>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleSubmitOrgRequest} className="space-y-4 pt-5 border-t border-[#E2E0D8]">
                  <h3 className="font-display text-base font-bold text-[#123D35]">
                    {tr('Đăng ký tổ chức mới (Chủ nhà / Đơn vị vận hành / Sàn môi giới)', 'Register a new organization')}
                  </h3>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#202C33] mb-1.5">
                        {tr('Tên tổ chức / doanh nghiệp', 'Organization name')} *
                      </label>
                      <input
                        type="text"
                        required
                        value={orgName}
                        onChange={(e) => setOrgName(e.target.value)}
                        className="w-full h-11 rounded-xl border border-[#C9DBD2] px-3 text-sm focus:border-[#20A47B] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#202C33] mb-1.5">
                        {tr('Loại hình', 'Organization type')}
                      </label>
                      <select
                        value={orgType}
                        onChange={(e) => setOrgType(e.target.value as OrganizationRequestRecord['organizationType'])}
                        className="w-full h-11 rounded-xl border border-[#C9DBD2] bg-white px-3 text-sm focus:border-[#20A47B] focus:outline-none"
                      >
                        <option value="LANDLORD">{tr('Chủ nhà trực tiếp', 'Direct Landlord')}</option>
                        <option value="OPERATOR">{tr('Đơn vị vận hành tòa nhà', 'Rental Operator')}</option>
                        <option value="BROKER_AGENCY">{tr('Công ty / sàn môi giới', 'Broker Agency')}</option>
                        <option value="SERVICE_PROVIDER">{tr('Đối tác dịch vụ đời sống', 'Service Provider')}</option>
                        <option value="CORPORATE">{tr('Doanh nghiệp thuê nhà', 'Corporate Housing')}</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#202C33] mb-1.5">
                        {tr('Mã số thuế (tùy chọn)', 'Tax code (optional)')}
                      </label>
                      <input
                        type="text"
                        value={orgTaxCode}
                        onChange={(e) => setOrgTaxCode(e.target.value)}
                        className="w-full h-11 rounded-xl border border-[#C9DBD2] px-3 text-sm tabular-nums focus:border-[#20A47B] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#202C33] mb-1.5">
                        {tr('Số điện thoại liên hệ', 'Contact phone')}
                      </label>
                      <input
                        type="tel"
                        value={orgPhone}
                        onChange={(e) => setOrgPhone(e.target.value)}
                        className="w-full h-11 rounded-xl border border-[#C9DBD2] px-3 text-sm tabular-nums focus:border-[#20A47B] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#202C33] mb-1.5">
                        {tr('Thành phố hoạt động', 'City')}
                      </label>
                      <input
                        type="text"
                        value={orgCity}
                        onChange={(e) => setOrgCity(e.target.value)}
                        className="w-full h-11 rounded-xl border border-[#C9DBD2] px-3 text-sm focus:border-[#20A47B] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#202C33] mb-1.5">
                        {tr('Ghi chú thêm', 'Notes')}
                      </label>
                      <input
                        type="text"
                        value={orgNote}
                        onChange={(e) => setOrgNote(e.target.value)}
                        className="w-full h-11 rounded-xl border border-[#C9DBD2] px-3 text-sm focus:border-[#20A47B] focus:outline-none"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={orgBusy}
                    className="px-5 py-2.5 rounded-xl bg-[#123D35] hover:bg-[#167F5E] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {orgBusy ? tr('Đang gửi...', 'Submitting...') : tr('Gửi yêu cầu mở tổ chức', 'Submit organization request')}
                  </button>
                </form>

                {visibleOrgReqs.length > 0 && (
                  <div className="space-y-2 pt-4 border-t border-[#E2E0D8]">
                    <h3 className="text-sm font-bold text-[#123D35]">
                      {tr('Hồ sơ tổ chức đã gửi', 'Submitted organization requests')}
                    </h3>
                    <div className="divide-y divide-[#E2E0D8] border border-[#E2E0D8] rounded-xl text-xs">
                      {visibleOrgReqs.map((o) => (
                        <div key={o.id} className="p-3.5 flex items-center justify-between gap-2">
                          <div>
                            <p className="font-semibold text-[#123D35]">{o.organizationName}</p>
                            <p className="text-[#58666E]">{o.organizationType} · {getApplicationStatusLabel(o.status, lang)}</p>
                          </div>
                          <span className="text-[#58666E] tabular-nums">
                            {new Date(o.createdAt).toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN')}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {section === 'activity' && (
              <div className="space-y-4">
                <h2 className="font-display text-base font-bold text-[#123D35]">
                  {tr('Lịch sử hoạt động & nhật ký bảo mật cá nhân', 'Personal activity & security log')}
                </h2>
                {auditLogs.length === 0 ? (
                  <p className="text-xs text-[#58666E]">
                    {demoMode
                      ? tr('Trong chế độ DEMO, nhật ký bảo mật server được mô phỏng và không kết nối Supabase.', 'Server security audit logs are not connected in DEMO mode.')
                      : tr('Chưa có sự kiện bảo mật nào được ghi nhận.', 'No security audit events recorded yet.')}
                  </p>
                ) : (
                  <div className="divide-y divide-[#E2E0D8] border border-[#E2E0D8] rounded-xl text-xs">
                    {auditLogs.map((log) => (
                      <div key={log.id} className="p-3.5 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#123D35]">{log.action}</p>
                          <p className="text-[#58666E]">{log.summary}</p>
                        </div>
                        <span className="text-[#58666E] tabular-nums">
                          {new Date(log.createdAt).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
