import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  FlaskConical,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { BrandLogo } from '../BrandLogo';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { isDemoModeAllowed } from '../../config/runtimeConfig';
import {
  checkClientAuthRateLimit,
  DEMO_CANONICAL_DOMAIN,
  getCaptchaSiteKey,
  getGoogleClientId,
  isValidGoogleClientId,
  isValidSafeRedirectPath,
  localizeAuthError,
  OFFICIAL_CANONICAL_DOMAIN,
  requireCaptchaTokenError,
  resendVerificationEmail,
  sendPasswordReset,
  signInWithEmailPassword,
  signInWithGoogleOAuth,
  signUpWithEmail,
} from '../../services/supabaseService';
import { computePasswordStrength } from '../../services/accountCenterService';
import { TurnstileWidget } from './TurnstileWidget';
import { GoogleOneTap } from './GoogleOneTap';

interface PublicAuthPageProps {
  mode: 'login' | 'register' | 'forgot';
  query?: string;
  onNavigate: (path: string) => void;
  onOpenDemoCenter?: () => void;
}

export default function PublicAuthPage({
  mode,
  query = '',
  onNavigate,
  onOpenDemoCenter,
}: PublicAuthPageProps) {
  const { lang, tr } = useLanguage();
  const { isSupabaseReady, isAuthenticated, authUser } = useAuth();
  const demoMode = isDemoModeAllowed();
  const captchaSiteKey = getCaptchaSiteKey();
  const googleClientId = getGoogleClientId();
  const googleOneTapReady = isSupabaseReady && isValidGoogleClientId(googleClientId);

  const nextPath = useMemo(() => {
    const params = new URLSearchParams(query.startsWith('?') ? query.slice(1) : query);
    return isValidSafeRedirectPath(params.get('next') || params.get('returnTo'));
  }, [query]);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaResetCounter, setCaptchaResetCounter] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [busy, setBusy] = useState(false);
  const [oauthBusy, setOauthBusy] = useState(false);
  const [resendBusy, setResendBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [verificationPendingEmail, setVerificationPendingEmail] = useState('');
  const [showResendPrompt, setShowResendPrompt] = useState(false);

  const strength = computePasswordStrength(password);

  async function handleGoogleSignIn() {
    setErrorMsg('');
    setInfoMsg('');
    const rl = checkClientAuthRateLimit('oauth-google', 6, 60_000);
    if (!rl.allowed) {
      setErrorMsg(
        tr(
          `Vui lòng chờ ${rl.retryAfterSec} giây trước khi thử lại.`,
          `Please wait ${rl.retryAfterSec}s before trying again.`
        )
      );
      return;
    }
    setOauthBusy(true);
    const res = await signInWithGoogleOAuth();
    setOauthBusy(false);
    if (!res.ok) {
      setErrorMsg(localizeAuthError(res.error, lang));
    }
  }

  async function handleResendEmail(targetEmail: string) {
    if (!targetEmail.trim()) return;
    const rl = checkClientAuthRateLimit('resend-verify', 3, 60_000);
    if (!rl.allowed) {
      setErrorMsg(
        tr(
          `Bạn đã gửi lại email quá nhanh. Vui lòng chờ ${rl.retryAfterSec} giây.`,
          `Please wait ${rl.retryAfterSec}s before requesting another email.`
        )
      );
      return;
    }
    const captchaErr = requireCaptchaTokenError(captchaToken, lang, captchaSiteKey);
    if (captchaErr) {
      setErrorMsg(captchaErr);
      return;
    }
    setResendBusy(true);
    setErrorMsg('');
    const res = await resendVerificationEmail(targetEmail, captchaToken);
    setResendBusy(false);
    setCaptchaResetCounter((n) => n + 1);
    if (res.ok) {
      setInfoMsg(
        tr(
          'Đã gửi lại email xác thực. Vui lòng kiểm tra hộp thư đến hoặc thư mục spam.',
          'Verification email resent. Please check your inbox or spam folder.'
        )
      );
    } else {
      setErrorMsg(localizeAuthError(res.error, lang));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setShowResendPrompt(false);

    if (demoMode) {
      setInfoMsg(
        tr(
          'Môi trường DEMO không thực hiện đăng ký hay gửi email thật. Vui lòng mở Demo Center hoặc truy cập nestra.asia để đăng ký tài khoản thật.',
          'DEMO mode never performs real registration or sends emails. Open Demo Center or visit nestra.asia to create a real account.'
        )
      );
      return;
    }

    if (!isSupabaseReady) {
      setErrorMsg(
        tr(
          'Cấu hình Supabase Auth (VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY) chưa sẵn sàng. Hệ thống không tự động chuyển sang tài khoản Demo.',
          'Supabase Auth environment configuration is not ready. The system never falls back to demo accounts.'
        )
      );
      return;
    }

    const rl = checkClientAuthRateLimit(`auth-${mode}`, 6, 60_000);
    if (!rl.allowed) {
      setErrorMsg(
        tr(
          `Bạn đã thử quá nhiều lần. Vui lòng chờ ${rl.retryAfterSec} giây.`,
          `Too many attempts. Please wait ${rl.retryAfterSec}s and try again.`
        )
      );
      return;
    }

    const captchaErr = requireCaptchaTokenError(captchaToken, lang, captchaSiteKey);
    if (captchaErr) {
      setErrorMsg(captchaErr);
      return;
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        const res = await signInWithEmailPassword(email, password, captchaToken);
        setCaptchaResetCounter((n) => n + 1);
        if (!res.ok) {
          const localized = localizeAuthError(res.error, lang);
          setErrorMsg(localized);
          if (/not confirmed/i.test(res.error || '')) {
            setShowResendPrompt(true);
          }
          return;
        }
        onNavigate(nextPath === '/' ? '/account' : nextPath);
      } else if (mode === 'register') {
        if (!fullName.trim()) {
          setErrorMsg(tr('Vui lòng nhập họ và tên.', 'Please enter your full name.'));
          return;
        }
        if (password.length < 8) {
          setErrorMsg(tr('Mật khẩu cần tối thiểu 8 ký tự.', 'Password must be at least 8 characters.'));
          return;
        }
        if (password !== confirmPassword) {
          setErrorMsg(tr('Xác nhận mật khẩu chưa khớp.', 'Passwords do not match.'));
          return;
        }
        if (!acceptTerms) {
          setErrorMsg(
            tr(
              'Vui lòng xác nhận đồng ý điều khoản sử dụng và chính sách bảo mật.',
              'Please accept the terms of service and privacy policy.'
            )
          );
          return;
        }

        // Always start safely with requested_role = 'seeker'; role applications happen after verification
        const res = await signUpWithEmail({
          email,
          password,
          fullName,
          phone,
          requestedRole: 'seeker',
          captchaToken,
        });
        setCaptchaResetCounter((n) => n + 1);
        if (!res.ok) {
          setErrorMsg(localizeAuthError(res.error, lang));
          return;
        }
        if (res.data?.verificationRequired) {
          setVerificationPendingEmail(email.trim().toLowerCase());
          setInfoMsg(
            tr(
              'Đăng ký thành công! Vui lòng mở email xác thực để kích hoạt tài khoản và bắt đầu thiết lập vai trò.',
              'Account created! Please check your email to verify your address and complete onboarding.'
            )
          );
        } else {
          onNavigate('/onboarding');
        }
      } else {
        const res = await sendPasswordReset(email, captchaToken);
        setCaptchaResetCounter((n) => n + 1);
        if (!res.ok) {
          // Avoid revealing whether a specific email exists
          if (/rate limit/i.test(res.error || '')) {
            setErrorMsg(localizeAuthError(res.error, lang));
            return;
          }
        }
        setInfoMsg(
          tr(
            'Nếu email tồn tại trên hệ thống, liên kết đặt lại mật khẩu đã được gửi đến hộp thư của bạn.',
            'If an account matches this email, a password reset link has been sent.'
          )
        );
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="min-h-[calc(100vh-4rem)] bg-[#F7F6F2] px-4 py-8 sm:py-12"
      data-testid={`auth-page-${mode}`}
    >
      <div className="mx-auto max-w-[1040px] grid lg:grid-cols-12 gap-0 overflow-hidden rounded-2xl border border-[#E2E0D8] bg-white">
        {/* Editorial Brand Column */}
        <div className="lg:col-span-5 bg-[#123D35] text-white p-7 sm:p-9 flex flex-col justify-between gap-8">
          <div className="space-y-6">
            <BrandLogo variant="dark" />
            <div className="space-y-3">
              <h1 className="font-display text-2xl sm:text-3xl font-bold leading-tight text-balance">
                {mode === 'login'
                  ? tr('Đăng nhập không gian thuê nhà minh bạch', 'Sign in to transparent renting')
                  : mode === 'register'
                  ? tr('Tạo tài khoản NESTRA miễn phí', 'Create your free NESTRA account')
                  : tr('Khôi phục quyền truy cập an toàn', 'Recover your account securely')}
              </h1>
              <p className="text-sm text-[#D5E6DF] leading-relaxed">
                {tr(
                  'Một tài khoản duy nhất để tìm phòng, lưu danh sách, đặt lịch xem, theo dõi hợp đồng và đăng ký thêm vai trò chủ nhà, môi giới hoặc đối tác dịch vụ.',
                  'One identity to search listings, save favorites, schedule viewings, track leases, and apply for landlord, broker, or partner roles.'
                )}
              </p>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-white/15 text-xs text-[#E4EEE9]">
              <p className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#5EEAD4] shrink-0 mt-0.5" />
                <span>
                  {tr(
                    'Mọi tài khoản mới bắt đầu an toàn với vai trò Người tìm nhà (seeker). Không tự cấp quyền quản trị.',
                    'Every new account starts safely as a Rental Seeker. Privileged roles require authorized review.'
                  )}
                </span>
              </p>
              <p className="flex items-start gap-2">
                <Lock className="w-4 h-4 text-[#5EEAD4] shrink-0 mt-0.5" />
                <span>
                  {tr(
                    'Xác thực qua Supabase Auth PKCE, kiểm soát truy cập theo tổ chức và bảo vệ phiên đăng nhập.',
                    'Secured by Supabase Auth PKCE, organization-scoped RLS, and safe redirect allowlists.'
                  )}
                </span>
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-white/15 space-y-2 text-xs">
            {demoMode ? (
              <>
                <p className="text-amber-200 font-semibold">
                  {tr('Bạn đang ở môi trường DEMO cục bộ', 'You are viewing the local DEMO sandbox')}
                </p>
                <a
                  href={`${OFFICIAL_CANONICAL_DOMAIN}/register`}
                  className="inline-flex items-center gap-1.5 text-[#5EEAD4] hover:underline font-semibold"
                >
                  {tr('Đăng ký tài khoản thật tại nestra.asia', 'Register a real account on nestra.asia')}
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              </>
            ) : (
              <>
                <p className="text-[#C7DDD4]">
                  {tr('Muốn xem thử đầy đủ dữ liệu mẫu trước khi đăng ký?', 'Want to explore sample data before signing up?')}
                </p>
                <a
                  href={DEMO_CANONICAL_DOMAIN}
                  data-testid="experience-demo-link"
                  className="inline-flex items-center gap-1.5 text-[#D5B47C] hover:text-white font-semibold transition-colors"
                >
                  <FlaskConical className="w-3.5 h-3.5" />
                  {tr('Trải nghiệm bản DEMO', 'Experience Demo')}
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              </>
            )}
          </div>
        </div>

        {/* Form Column */}
        <div className="lg:col-span-7 p-6 sm:p-9 space-y-5">
          {/* Segmented mode tabs */}
          <div className="flex items-center gap-1 p-1 bg-[#F7F6F2] rounded-xl border border-[#E2E0D8]">
            <button
              type="button"
              onClick={() => onNavigate(nextPath !== '/' ? `/login?next=${encodeURIComponent(nextPath)}` : '/login')}
              className={`flex-1 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'login' ? 'bg-white text-[#123D35] shadow-xs' : 'text-[#58666E] hover:text-[#123D35]'
              }`}
            >
              {tr('Đăng nhập', 'Sign in')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/register')}
              className={`flex-1 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'register' ? 'bg-white text-[#123D35] shadow-xs' : 'text-[#58666E] hover:text-[#123D35]'
              }`}
            >
              {tr('Đăng ký', 'Register')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/forgot-password')}
              className={`flex-1 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'forgot' ? 'bg-white text-[#123D35] shadow-xs' : 'text-[#58666E] hover:text-[#123D35]'
              }`}
            >
              {tr('Quên mật khẩu', 'Reset')}
            </button>
          </div>

          {demoMode && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 space-y-3">
              <div className="flex items-start gap-2.5">
                <FlaskConical className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold">
                    {tr('Chế độ DEMO không yêu cầu đăng ký thật', 'DEMO mode requires no real registration')}
                  </p>
                  <p className="text-xs leading-relaxed text-amber-900">
                    {tr(
                      'Mọi vai trò mẫu đều sẵn sàng trải nghiệm ngay trong Demo Center. Không phát sinh email hay giao dịch thật.',
                      'All 20 sample roles are ready for one-click access in Demo Center. Zero real emails or payments are triggered.'
                    )}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {onOpenDemoCenter && (
                  <button
                    type="button"
                    onClick={onOpenDemoCenter}
                    className="px-4 py-2 rounded-lg bg-[#123D35] hover:bg-[#167F5E] text-white text-xs font-semibold cursor-pointer"
                  >
                    {tr('Mở Demo Center (chọn vai trò)', 'Open Demo Center')}
                  </button>
                )}
                <a
                  href={`${OFFICIAL_CANONICAL_DOMAIN}/register`}
                  className="px-4 py-2 rounded-lg border border-amber-300 bg-white text-amber-950 hover:bg-amber-100/60 text-xs font-semibold"
                >
                  {tr('Tạo tài khoản thật trên OFFICIAL', 'Create real OFFICIAL account')}
                </a>
              </div>
            </div>
          )}

          {!demoMode && isAuthenticated && authUser && (
            <div className="rounded-xl border border-emerald-200 bg-[#E4EEE9] p-4 flex flex-wrap items-center justify-between gap-3 text-sm text-[#123D35]">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-[#187E5B] shrink-0" />
                <span>
                  {tr('Bạn đã đăng nhập bằng', 'Signed in as')} <strong>{authUser.email}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/account')}
                className="px-3.5 py-2 rounded-lg bg-[#123D35] text-white text-xs font-semibold hover:bg-[#167F5E] cursor-pointer"
              >
                {tr('Vào Tài khoản 360', 'Open Account 360')}
              </button>
            </div>
          )}

          {verificationPendingEmail && (
            <div className="rounded-xl border border-emerald-200 bg-[#E4EEE9] p-4 space-y-3 text-sm text-[#123D35]">
              <div className="flex items-start gap-2.5">
                <Mail className="w-5 h-5 text-[#187E5B] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">
                    {tr('Xác nhận email để hoàn tất đăng ký', 'Verify your email to activate your account')}
                  </p>
                  <p className="text-xs mt-1 text-[#202C33]">
                    {tr(
                      `Chúng tôi đã gửi liên kết xác thực đến ${verificationPendingEmail}. Sau khi xác thực, bạn sẽ được dẫn tới bước chọn mục đích sử dụng.`,
                      `We sent a verification link to ${verificationPendingEmail}. Once verified, you will continue to onboarding.`
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleResendEmail(verificationPendingEmail)}
                disabled={resendBusy}
                className="px-3.5 py-2 rounded-lg bg-white border border-[#C9DBD2] text-xs font-semibold text-[#123D35] hover:bg-[#F7F6F2] cursor-pointer disabled:opacity-60"
              >
                {resendBusy
                  ? tr('Đang gửi lại...', 'Resending...')
                  : tr('Gửi lại email xác thực', 'Resend verification email')}
              </button>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm text-rose-900 flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-2">
                <p>{errorMsg}</p>
                {showResendPrompt && email.trim() && (
                  <button
                    type="button"
                    onClick={() => handleResendEmail(email)}
                    disabled={resendBusy}
                    className="text-xs font-semibold underline text-rose-800 cursor-pointer"
                  >
                    {resendBusy
                      ? tr('Đang gửi lại...', 'Resending...')
                      : tr('Gửi lại email xác thực', 'Resend verification email')}
                  </button>
                )}
              </div>
            </div>
          )}

          {infoMsg && !verificationPendingEmail && (
            <div className="rounded-xl border border-emerald-200 bg-[#E4EEE9] px-4 py-3 text-xs sm:text-sm text-[#123D35] flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#187E5B] shrink-0 mt-0.5" />
              <p>{infoMsg}</p>
            </div>
          )}

          {!demoMode && mode !== 'forgot' && (
            <>
              {googleOneTapReady && (
                <GoogleOneTap
                  clientId={googleClientId}
                  mode={mode}
                  lang={lang}
                  enablePrompt={true}
                  onSuccess={() => {
                    onNavigate(mode === 'register' ? '/onboarding' : nextPath === '/' ? '/account' : nextPath);
                  }}
                  onError={(msg) => setErrorMsg(msg)}
                />
              )}

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={oauthBusy || !isSupabaseReady}
                data-testid="auth-google-oauth-btn"
                className="w-full h-11 rounded-xl border border-[#C9DBD2] bg-white hover:bg-[#F7F6F2] text-[#123D35] text-sm font-semibold inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                {oauthBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/>
                    <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"/>
                    <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"/>
                    <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/>
                  </svg>
                )}
                {googleOneTapReady
                  ? tr('Hoặc tiếp tục qua Google OAuth (PKCE)', 'Or continue via Google OAuth (PKCE)')
                  : tr('Tiếp tục với Google', 'Continue with Google')}
              </button>

              <div className="flex items-center gap-3 text-xs text-[#58666E]">
                <span className="h-px flex-1 bg-[#E2E0D8]" />
                <span>{tr('hoặc bằng email', 'or with email')}</span>
                <span className="h-px flex-1 bg-[#E2E0D8]" />
              </div>
            </>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div className="grid sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="auth-fullname" className="block text-xs font-semibold text-[#202C33] mb-1.5">
                    {tr('Họ và tên', 'Full name')} *
                  </label>
                  <input
                    id="auth-fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={tr('Ví dụ: Nguyễn Minh Anh', 'e.g., Alex Nguyen')}
                    className="w-full h-11 rounded-xl border border-[#C9DBD2] bg-white px-3.5 text-sm text-[#202C33] focus:border-[#20A47B] focus:outline-none focus:ring-2 focus:ring-[#20A47B]/20"
                  />
                </div>
                <div>
                  <label htmlFor="auth-phone" className="block text-xs font-semibold text-[#202C33] mb-1.5">
                    {tr('Số điện thoại (tùy chọn)', 'Phone number (optional)')}
                  </label>
                  <input
                    id="auth-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="09xx xxx xxx"
                    className="w-full h-11 rounded-xl border border-[#C9DBD2] bg-white px-3.5 text-sm text-[#202C33] focus:border-[#20A47B] focus:outline-none focus:ring-2 focus:ring-[#20A47B]/20 tabular-nums"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-semibold text-[#202C33] mb-1.5">
                Email *
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-11 rounded-xl border border-[#C9DBD2] bg-white px-3.5 text-sm text-[#202C33] focus:border-[#20A47B] focus:outline-none focus:ring-2 focus:ring-[#20A47B]/20"
              />
            </div>

            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="auth-password" className="block text-xs font-semibold text-[#202C33]">
                    {tr('Mật khẩu', 'Password')} *
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => onNavigate('/forgot-password')}
                      className="text-xs font-semibold text-[#167F5E] hover:underline cursor-pointer"
                    >
                      {tr('Quên mật khẩu?', 'Forgot password?')}
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={mode === 'register' ? 8 : 1}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? tr('Tối thiểu 8 ký tự', 'Minimum 8 characters') : '••••••••'}
                    className="w-full h-11 rounded-xl border border-[#C9DBD2] bg-white pl-3.5 pr-11 text-sm text-[#202C33] focus:border-[#20A47B] focus:outline-none focus:ring-2 focus:ring-[#20A47B]/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    aria-label={showPassword ? tr('Ẩn mật khẩu', 'Hide password') : tr('Hiện mật khẩu', 'Show password')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#58666E] hover:text-[#123D35] hover:bg-[#F7F6F2] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {mode === 'register' && password.length > 0 && (
                  <div className="mt-2 space-y-1.5">
                    <div className="grid grid-cols-4 gap-1">
                      {[1, 2, 3, 4].map((lvl) => (
                        <div
                          key={lvl}
                          className={`h-1 rounded-full ${
                            strength.score >= lvl
                              ? strength.score >= 3
                                ? 'bg-[#20A47B]'
                                : 'bg-amber-500'
                              : 'bg-[#E2E0D8]'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-[11px] text-[#58666E]">
                      {tr('Gợi ý: ít nhất 8 ký tự', 'Tip: 8+ chars')} ·{' '}
                      <span className={strength.checks.upper ? 'text-[#187E5B] font-semibold' : ''}>
                        {tr('chữ hoa/thường', 'upper & lower')}
                      </span>{' '}
                      ·{' '}
                      <span className={strength.checks.number ? 'text-[#187E5B] font-semibold' : ''}>
                        {tr('chữ số', 'number')}
                      </span>{' '}
                      ·{' '}
                      <span className={strength.checks.symbol ? 'text-[#187E5B] font-semibold' : ''}>
                        {tr('ký tự đặc biệt', 'symbol')}
                      </span>
                    </p>
                  </div>
                )}
              </div>
            )}

            {mode === 'register' && (
              <>
                <div>
                  <label htmlFor="auth-confirm-password" className="block text-xs font-semibold text-[#202C33] mb-1.5">
                    {tr('Xác nhận mật khẩu', 'Confirm password')} *
                  </label>
                  <div className="relative">
                    <input
                      id="auth-confirm-password"
                      type={showConfirm ? 'text' : 'password'}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder={tr('Nhập lại mật khẩu', 'Re-enter your password')}
                      className="w-full h-11 rounded-xl border border-[#C9DBD2] bg-white pl-3.5 pr-11 text-sm text-[#202C33] focus:border-[#20A47B] focus:outline-none focus:ring-2 focus:ring-[#20A47B]/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((p) => !p)}
                      aria-label={showConfirm ? tr('Ẩn mật khẩu', 'Hide password') : tr('Hiện mật khẩu', 'Show password')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#58666E] hover:text-[#123D35] hover:bg-[#F7F6F2] cursor-pointer"
                    >
                      {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-[#58666E] cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid="auth-accept-terms"
                    checked={acceptTerms}
                    onChange={(e) => setAcceptTerms(e.target.checked)}
                    className="mt-0.5 accent-[#20A47B]"
                  />
                  <span>
                    {tr(
                      'Tôi đồng ý với điều khoản sử dụng và chính sách bảo mật dữ liệu của NESTRA. Tài khoản mới luôn khởi đầu bằng vai trò Người tìm nhà.',
                      'I agree to the NESTRA terms of service and privacy policy. New accounts always start with the safe Rental Seeker role.'
                    )}
                  </span>
                </label>
              </>
            )}

            {captchaSiteKey && !demoMode && (
              <TurnstileWidget
                siteKey={captchaSiteKey}
                resetSignal={captchaResetCounter}
                lang={lang}
                onTokenChange={setCaptchaToken}
              />
            )}

            <button
              type="submit"
              disabled={busy || demoMode}
              data-testid={`auth-submit-${mode}`}
              className="w-full h-11 rounded-xl bg-[#123D35] hover:bg-[#167F5E] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : mode === 'register' ? (
                <UserPlus className="w-4 h-4" />
              ) : mode === 'forgot' ? (
                <KeyRound className="w-4 h-4" />
              ) : null}
              {mode === 'login'
                ? tr('Đăng nhập', 'Sign in')
                : mode === 'register'
                ? tr('Tạo tài khoản', 'Create account')
                : tr('Gửi liên kết đặt lại mật khẩu', 'Send reset link')}
            </button>
          </form>

          {!isSupabaseReady && !demoMode && (
            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              {tr(
                'Lưu ý vận hành: cần biến môi trường VITE_SUPABASE_URL và VITE_SUPABASE_PUBLISHABLE_KEY để kích hoạt đăng nhập thật, và thêm VITE_GOOGLE_CLIENT_ID (Web Client ID công khai) để bật Google ID 1 chạm.',
                'Operator note: VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY are required for live Supabase auth. Add public VITE_GOOGLE_CLIENT_ID to enable Google One Tap.'
              )}
            </p>
          )}
          {isSupabaseReady && !googleOneTapReady && !demoMode && mode !== 'forgot' && (
            <p className="text-[11px] text-[#58666E] bg-[#F7F6F2] border border-[#E2E0D8] rounded-lg px-3 py-2">
              {tr(
                'Đăng ký Google OAuth (PKCE) đã sẵn sàng. Thêm biến công khai VITE_GOOGLE_CLIENT_ID trên Vercel để bật thêm nút Google ID 1 chạm (One Tap).',
                'Google OAuth (PKCE) is ready. Set public VITE_GOOGLE_CLIENT_ID on Vercel to also enable Google One Tap.'
              )}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
