import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Home,
  KeyRound,
  Layers,
  Loader2,
  Search,
  ShieldCheck,
  Users,
  Wrench,
  Briefcase,
} from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { useAppStore } from '../../contexts/AppStoreContext';
import { isDemoModeAllowed } from '../../config/runtimeConfig';
import {
  getSuggestedApprovalRolesFromActivities,
  ONBOARDING_ACTIVITIES,
  type OnboardingActivityId,
} from '../../services/accountCenterService';
import {
  submitRoleApplicationRow,
  updateAccountProfileRow,
} from '../../services/supabaseService';
import { ACCOUNT_MASTER_BY_CODE } from '../../config/accountMaster';

interface OnboardingPageProps {
  onNavigate: (path: string) => void;
}

const ACTIVITY_ICONS: Record<OnboardingActivityId, typeof Search> = {
  find_rental: Search,
  manage_rental: KeyRound,
  find_roommates: Users,
  list_properties: Home,
  manage_owned: Building2,
  operate_buildings: Layers,
  work_broker: Briefcase,
  provide_services: Wrench,
  register_org: Building2,
};

export default function OnboardingPage({ onNavigate }: OnboardingPageProps) {
  const { lang, tr } = useLanguage();
  const { isAuthenticated, isSupabaseReady, authUser, profile, patchLocalProfile, refreshAccountData } = useAuth();
  const { showToast, currentUser } = useAppStore();
  const demoMode = isDemoModeAllowed();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [fullName, setFullName] = useState(
    profile?.fullName || (demoMode ? currentUser.fullName : '')
  );
  const [phone, setPhone] = useState(
    profile?.phone || (demoMode ? currentUser.phone : '')
  );
  const [city, setCity] = useState(profile?.city || 'TP. Hồ Chí Minh');
  const [preferredLang, setPreferredLang] = useState<'vi' | 'en'>(
    profile?.preferredLanguage || (lang === 'vi' ? 'vi' : 'en')
  );
  const [selected, setSelected] = useState<OnboardingActivityId[]>(
    profile?.intendedActivities?.length ? profile.intendedActivities : ['find_rental']
  );
  const [applicationNote, setApplicationNote] = useState('');
  const [saving, setSaving] = useState(false);

  const toggleActivity = (id: OnboardingActivityId) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const suggestedRoles = getSuggestedApprovalRolesFromActivities(selected);
  const wantsOrg = selected.includes('register_org');

  async function handleFinish() {
    setSaving(true);
    try {
      if (demoMode) {
        showToast(
          tr(
            'Đã lưu thiết lập trải nghiệm trong phiên DEMO cục bộ (không ghi vào cơ sở dữ liệu thật).',
            'Saved onboarding preferences locally in DEMO sandbox (no production data written).'
          ),
          'success'
        );
        onNavigate('/account');
        return;
      }

      if (isAuthenticated && authUser && isSupabaseReady) {
        const res = await updateAccountProfileRow(authUser.id, {
          full_name: fullName.trim() || profile?.fullName || '',
          phone: phone.trim() || null,
          city: city.trim() || null,
          preferred_language: preferredLang,
          intended_activities: selected,
          onboarding_completed: true,
        });

        if (res.ok) {
          patchLocalProfile({
            fullName: fullName.trim() || profile?.fullName || '',
            phone: phone.trim(),
            city: city.trim(),
            preferredLanguage: preferredLang,
            intendedActivities: selected,
            onboardingCompleted: true,
          });
        }

        // Submit non-privileged role requests safely (always starts PENDING)
        if (applicationNote.trim().length >= 15 && suggestedRoles.length > 0) {
          await Promise.all(
            suggestedRoles.map((roleCode) =>
              submitRoleApplicationRow({
                userId: authUser.id,
                requestedRole: roleCode,
                summary: applicationNote.trim(),
              })
            )
          );
        }

        await refreshAccountData();
        showToast(
          tr('Đã hoàn tất thiết lập tài khoản NESTRA.', 'Your NESTRA onboarding is complete.'),
          'success'
        );
        onNavigate(wantsOrg ? '/account/organizations' : '/account');
        return;
      }

      onNavigate('/login?next=/onboarding');
    } finally {
      setSaving(false);
    }
  }

  // Unauthenticated visitor on OFFICIAL
  if (!demoMode && !isAuthenticated) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-5">
        <div className="rounded-2xl border border-[#E2E0D8] bg-white p-8 space-y-4">
          <div className="w-12 h-12 rounded-xl bg-[#E4EEE9] text-[#123D35] flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#123D35]">
            {tr('Đăng nhập để bắt đầu thiết lập tài khoản', 'Sign in to start onboarding')}
          </h1>
          <p className="text-sm text-[#58666E]">
            {tr(
              'Sau khi đăng ký và xác thực email trên nestra.asia, bạn có thể chọn mục đích sử dụng và gửi yêu cầu mở rộng vai trò.',
              'After registering and verifying your email, you can select your intended activities and apply for roles.'
            )}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('/login?next=/onboarding')}
              className="px-5 py-2.5 rounded-xl bg-[#123D35] hover:bg-[#167F5E] text-white text-sm font-semibold cursor-pointer"
            >
              {tr('Đăng nhập', 'Sign in')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/register')}
              className="px-5 py-2.5 rounded-xl border border-[#C9DBD2] text-[#123D35] hover:bg-[#F7F6F2] text-sm font-semibold cursor-pointer"
            >
              {tr('Tạo tài khoản mới', 'Create account')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F7F6F2] px-4 py-8 sm:py-12" data-testid="onboarding-page">
      <div className="mx-auto max-w-[920px] space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#58666E]">
              {tr('Bước', 'Step')} {step}/3 ·{' '}
              {demoMode ? tr('Chế độ DEMO', 'DEMO Sandbox') : tr('Tài khoản chính thức', 'Official Account')}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#123D35] mt-1">
              {step === 1
                ? tr('Hoàn thiện thông tin cơ bản', 'Complete your basic profile')
                : step === 2
                ? tr('Bạn muốn làm gì trên NESTRA?', 'What brings you to NESTRA?')
                : tr('Xác nhận & bắt đầu hành trình', 'Review & get started')}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/account')}
            className="text-xs font-semibold text-[#58666E] hover:text-[#123D35] underline cursor-pointer self-start sm:self-auto"
          >
            {tr('Bỏ qua bước này', 'Skip for now')}
          </button>
        </div>

        {/* Clean 3-step progress bar */}
        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`h-1.5 rounded-full transition-colors ${
                step >= idx ? 'bg-[#20A47B]' : 'bg-[#E2E0D8]'
              }`}
            />
          ))}
        </div>

        <div className="rounded-2xl border border-[#E2E0D8] bg-white p-6 sm:p-8 space-y-6">
          {step === 1 && (
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#202C33] mb-1.5">
                  {tr('Họ và tên hiển thị', 'Display name')}
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={tr('Ví dụ: Nguyễn Minh Anh', 'e.g., Alex Nguyen')}
                  className="w-full h-11 rounded-xl border border-[#C9DBD2] px-3.5 text-sm focus:border-[#20A47B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#202C33] mb-1.5">
                  {tr('Số điện thoại liên hệ', 'Phone number')}
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="09xx xxx xxx"
                  className="w-full h-11 rounded-xl border border-[#C9DBD2] px-3.5 text-sm tabular-nums focus:border-[#20A47B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#202C33] mb-1.5">
                  {tr('Khu vực ưu tiên', 'Preferred city')}
                </label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full h-11 rounded-xl border border-[#C9DBD2] bg-white px-3.5 text-sm focus:border-[#20A47B] focus:outline-none"
                >
                  <option value="TP. Hồ Chí Minh">TP. Hồ Chí Minh</option>
                  <option value="Hà Nội">Hà Nội</option>
                  <option value="Đà Nẵng">Đà Nẵng</option>
                  <option value="Cần Thơ">Cần Thơ</option>
                  <option value="Hải Phòng">Hải Phòng</option>
                  <option value="Thừa Thiên Huế">Thừa Thiên Huế</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#202C33] mb-1.5">
                  {tr('Ngôn ngữ hiển thị', 'Preferred language')}
                </label>
                <select
                  value={preferredLang}
                  onChange={(e) => setPreferredLang(e.target.value === 'en' ? 'en' : 'vi')}
                  className="w-full h-11 rounded-xl border border-[#C9DBD2] bg-white px-3.5 text-sm focus:border-[#20A47B] focus:outline-none"
                >
                  <option value="vi">Tiếng Việt</option>
                  <option value="en">English</option>
                </select>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#C9DBD2] bg-[#E4EEE9]/60 px-4 py-3 text-xs text-[#123D35] flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#187E5B] shrink-0 mt-0.5" />
                <p>
                  {tr(
                    'Mọi tài khoản mới mặc định có vai trò Người tìm nhà (seeker). Chọn thêm mục tiêu chủ nhà, môi giới, vận hành hoặc dịch vụ sẽ tạo đề xuất chờ duyệt — không tự động cấp quyền đặc quyền.',
                    'All new accounts safely start as Rental Seeker. Selecting supply, brokerage, or partner activities queues a review request instead of automatically elevating privileges.'
                  )}
                </p>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {ONBOARDING_ACTIVITIES.map((act) => {
                  const active = selected.includes(act.id);
                  const Icon = ACTIVITY_ICONS[act.id];
                  return (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => toggleActivity(act.id)}
                      className={`text-left rounded-xl border p-4 transition-colors cursor-pointer space-y-2 ${
                        active
                          ? 'border-[#20A47B] bg-[#E4EEE9]/70 text-[#123D35]'
                          : 'border-[#E2E0D8] bg-white hover:border-[#C9DBD2] text-[#202C33]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Icon className={`w-4 h-4 ${active ? 'text-[#187E5B]' : 'text-[#58666E]'}`} />
                        {active && <CheckCircle2 className="w-4 h-4 text-[#187E5B]" />}
                      </div>
                      <p className="text-sm font-semibold leading-snug">
                        {lang === 'en' ? act.titleEn : act.titleVi}
                      </p>
                      <p className="text-xs text-[#58666E] leading-relaxed">
                        {lang === 'en' ? act.descriptionEn : act.descriptionVi}
                      </p>
                      <p className="text-[11px] font-medium text-[#58666E]">
                        {act.requiresApproval
                          ? tr('Cần xét duyệt trước khi kích hoạt', 'Approval required')
                          : tr('Sẵn sàng dùng ngay', 'Active immediately')}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div className="grid sm:grid-cols-2 gap-4 text-sm">
                <div className="rounded-xl border border-[#E2E0D8] p-4 space-y-1.5">
                  <p className="text-xs font-medium text-[#58666E]">{tr('Vai trò kích hoạt ngay', 'Active role now')}</p>
                  <p className="font-semibold text-[#123D35]">
                    {tr('Người tìm nhà (seeker)', 'Rental Seeker (seeker)')}
                  </p>
                  <p className="text-xs text-[#58666E]">
                    {tr('Lưu phòng, so sánh chi phí thực tế, đặt lịch xem và dùng Rental Passport.', 'Save listings, compare true monthly costs, schedule viewings, and use Rental Passport.')}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E2E0D8] p-4 space-y-1.5">
                  <p className="text-xs font-medium text-[#58666E]">{tr('Hoạt động đã chọn', 'Selected activities')}</p>
                  <p className="font-semibold text-[#123D35] tabular-nums">
                    {selected.length} {tr('mục tiêu', 'selected')}
                  </p>
                  <p className="text-xs text-[#58666E]">
                    {suggestedRoles.length > 0
                      ? suggestedRoles
                          .map((code) => {
                            const entry = ACCOUNT_MASTER_BY_CODE[code];
                            return entry ? (lang === 'en' ? entry.nameEn : entry.nameVi) : code;
                          })
                          .join(' · ')
                      : tr('Không cần chờ duyệt thêm.', 'No additional approvals required.')}
                  </p>
                </div>
              </div>

              {suggestedRoles.length > 0 && (
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-[#202C33]">
                    {tr(
                      'Ghi chú gửi xét duyệt vai trò (tùy chọn, tối thiểu 15 ký tự để tự gửi yêu cầu)',
                      'Optional role application note (15+ chars to submit pending request now)'
                    )}
                  </label>
                  <textarea
                    rows={3}
                    value={applicationNote}
                    onChange={(e) => setApplicationNote(e.target.value)}
                    placeholder={tr(
                      'Ví dụ: Tôi sở hữu 1 tòa nhà 12 phòng tại Quận Bình Thạnh và muốn đăng tin trực tiếp...',
                      'e.g., I manage a 12-room residence in Binh Thanh District and want to list units...'
                    )}
                    className="w-full rounded-xl border border-[#C9DBD2] p-3 text-sm focus:border-[#20A47B] focus:outline-none"
                  />
                </div>
              )}

              {wantsOrg && (
                <p className="text-xs text-[#58666E] bg-[#F7F6F2] rounded-xl px-4 py-3 border border-[#E2E0D8]">
                  {tr(
                    'Sau khi hoàn tất, bạn sẽ được chuyển tới mục Tổ chức để gửi hồ sơ doanh nghiệp/sàn môi giới.',
                    'After finishing, you will be taken to Organizations to submit your company registration request.'
                  )}
                </p>
              )}
            </div>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-[#E2E0D8]">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="px-4 py-2.5 rounded-xl border border-[#C9DBD2] text-sm font-semibold text-[#202C33] hover:bg-[#F7F6F2] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <ArrowLeft className="w-4 h-4" />
              {tr('Quay lại', 'Back')}
            </button>

            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
                className="px-5 py-2.5 rounded-xl bg-[#123D35] hover:bg-[#167F5E] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {tr('Tiếp tục', 'Continue')}
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={handleFinish}
                className="px-5 py-2.5 rounded-xl bg-[#20A47B] hover:bg-[#167F5E] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {tr('Hoàn tất thiết lập', 'Finish onboarding')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
