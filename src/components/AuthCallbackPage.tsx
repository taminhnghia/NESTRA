import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import { getSupabaseClient, inspectSupabaseEnv } from '../lib/supabase';
import { useLanguage } from '../contexts/LanguageContext';
import {
  getCurrentSupabaseSession,
  localizeAuthError,
  OFFICIAL_CANONICAL_DOMAIN,
  signOutSupabase,
  updatePassword,
} from '../services/supabaseService';

interface AuthCallbackPageProps {
  mode: 'callback' | 'reset';
  onNavigate: (path: string) => void;
}

export default function AuthCallbackPage({ mode, onNavigate }: AuthCallbackPageProps) {
  const { lang, tr } = useLanguage();
  const [status, setStatus] = useState<'loading' | 'success' | 'error' | 'form'>(
    mode === 'reset' ? 'form' : 'loading'
  );
  const [message, setMessage] = useState<string>(
    mode === 'callback'
      ? tr('Đang xác thực phiên đăng nhập an toàn...', 'Verifying your secure session...')
      : ''
  );
  const [email, setEmail] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    const env = inspectSupabaseEnv();

    if (!env.isValidConfig || !env.urlConfigured || !env.publishableKeyConfigured) {
      setStatus('error');
      setMessage(
        env.errorMessage ||
          tr(
            'Chế độ kết nối Supabase chưa được bật hoặc thiếu biến môi trường. Không tự động chuyển sang tài khoản Demo.',
            'Supabase connection is not configured. The system never falls back to demo accounts.'
          )
      );
      return;
    }

    if (mode === 'callback') {
      (async () => {
        try {
          const client = getSupabaseClient();
          if (!client) {
            if (!active) return;
            setStatus('error');
            setMessage(tr('Không thể khởi tạo phiên xác thực Supabase.', 'Could not initialize Supabase Auth client.'));
            return;
          }

          const url = typeof window !== 'undefined' ? new URL(window.location.href) : null;
          const errorDesc = url?.searchParams.get('error_description') || url?.searchParams.get('error');
          if (errorDesc) {
            if (typeof window !== 'undefined' && window.history?.replaceState) {
              window.history.replaceState({}, document.title, window.location.pathname);
            }
            if (!active) return;
            setStatus('error');
            setMessage(localizeAuthError(errorDesc, lang));
            return;
          }

          const code = url?.searchParams.get('code');
          if (code) {
            const { error: exchangeErr } = await client.auth.exchangeCodeForSession(code);
            if (typeof window !== 'undefined' && window.history?.replaceState) {
              window.history.replaceState({}, document.title, window.location.pathname);
            }
            if (exchangeErr) {
              if (!active) return;
              setStatus('error');
              setMessage(localizeAuthError(exchangeErr.message, lang));
              return;
            }
          }

          const session = await getCurrentSupabaseSession();
          if (!active) return;
          if (!session) {
            setStatus('error');
            setMessage(
              tr(
                'Không tìm thấy phiên đăng nhập hợp lệ hoặc liên kết đã hết hạn.',
                'No valid session found or the verification link has expired.'
              )
            );
            return;
          }

          setEmail(session.user.email || null);
          setStatus('success');
          setMessage(
            tr(
              'Xác thực tài khoản thành công. Phiên Supabase Auth đã sẵn sàng.',
              'Account verified successfully. Your Supabase Auth session is active.'
            )
          );
        } catch (err) {
          if (!active) return;
          setStatus('error');
          setMessage(localizeAuthError(err instanceof Error ? err.message : '', lang));
        }
      })();
    }

    return () => {
      active = false;
    };
  }, [mode, lang, tr]);

  async function handleResetSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) {
      setMessage(tr('Mật khẩu mới cần tối thiểu 8 ký tự.', 'New password must be at least 8 characters.'));
      setStatus('form');
      return;
    }
    if (newPassword !== confirmPassword) {
      setMessage(tr('Xác nhận mật khẩu chưa khớp.', 'Passwords do not match.'));
      setStatus('form');
      return;
    }

    setSubmitting(true);
    setMessage('');
    const result = await updatePassword(newPassword);
    setSubmitting(false);

    if (!result.ok) {
      setStatus('error');
      setMessage(localizeAuthError(result.error, lang));
      return;
    }

    setStatus('success');
    setMessage(tr('Đã cập nhật mật khẩu mới thành công.', 'Your password has been updated successfully.'));
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <div className="rounded-2xl border border-[#E2E0D8] bg-white p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E4EEE9] text-[#123D35]">
            {mode === 'reset' ? <KeyRound className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
          </div>
          <div>
            <h1 className="font-display text-lg font-bold text-[#123D35]">
              {mode === 'reset'
                ? tr('Đặt lại mật khẩu NESTRA', 'Reset your NESTRA password')
                : tr('Xác thực tài khoản NESTRA', 'Verify your NESTRA account')}
            </h1>
            <p className="text-xs text-[#58666E]">
              Canonical callback: {OFFICIAL_CANONICAL_DOMAIN}/auth/callback
            </p>
          </div>
        </div>

        {status === 'loading' && (
          <div className="flex items-center gap-3 rounded-xl border border-[#E2E0D8] bg-[#F7F6F2] p-4 text-sm text-[#202C33]">
            <Loader2 className="h-5 w-5 animate-spin text-[#20A47B]" />
            <span>{message}</span>
          </div>
        )}

        {status === 'success' && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-[#C9DBD2] bg-[#E4EEE9] p-4 text-sm text-[#123D35]">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#187E5B]" />
              <div>
                <p className="font-semibold">{message}</p>
                {email && <p className="mt-1 text-xs text-[#202C33]">{tr('Tài khoản:', 'Account:')} {email}</p>}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate('/onboarding')}
                className="rounded-xl bg-[#123D35] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#167F5E] cursor-pointer"
              >
                {tr('Thiết lập tài khoản', 'Continue to onboarding')}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/account')}
                className="rounded-xl border border-[#C9DBD2] px-4 py-2.5 text-sm font-semibold text-[#123D35] hover:bg-[#F7F6F2] cursor-pointer"
              >
                {tr('Tài khoản 360', 'Account Center 360')}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-[#58666E] hover:text-[#123D35] cursor-pointer"
              >
                {tr('Về trang chủ', 'Home')}
              </button>
            </div>
          </div>
        )}

        {status === 'error' && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <p>{message}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate('/login')}
                className="rounded-xl bg-[#123D35] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#167F5E] cursor-pointer"
              >
                {tr('Quay lại đăng nhập', 'Back to Sign in')}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await signOutSupabase();
                  onNavigate('/');
                }}
                className="rounded-xl border border-[#C9DBD2] px-4 py-2.5 text-sm font-semibold text-[#202C33] hover:bg-[#F7F6F2] cursor-pointer"
              >
                {tr('Đăng xuất phiên hiện tại', 'Sign out current session')}
              </button>
            </div>
          </div>
        )}

        {status === 'form' && (
          <form onSubmit={handleResetSubmit} className="space-y-4">
            <p className="text-sm text-[#58666E]">
              {tr(
                'Nhập mật khẩu mới (tối thiểu 8 ký tự). Hệ thống không tự cấp quyền quản trị từ phía trình duyệt.',
                'Enter your new password (at least 8 characters). Roles are never elevated from the browser.'
              )}
            </p>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#202C33]">
                {tr('Mật khẩu mới', 'New password')}
              </label>
              <div className="relative">
                <input
                  type={showNew ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full h-11 rounded-xl border border-[#C9DBD2] pl-3.5 pr-11 text-sm focus:border-[#20A47B] focus:outline-none"
                  placeholder={tr('Tối thiểu 8 ký tự', 'Minimum 8 characters')}
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#58666E] hover:bg-[#F7F6F2] cursor-pointer"
                >
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#202C33]">
                {tr('Xác nhận mật khẩu mới', 'Confirm new password')}
              </label>
              <div className="relative">
                <input
                  type={showConfirm ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full h-11 rounded-xl border border-[#C9DBD2] pl-3.5 pr-11 text-sm focus:border-[#20A47B] focus:outline-none"
                  placeholder={tr('Nhập lại mật khẩu mới', 'Re-enter new password')}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#58666E] hover:bg-[#F7F6F2] cursor-pointer"
                >
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            {message && <p className="text-xs font-medium text-rose-600">{message}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-xl bg-[#123D35] px-4 text-sm font-semibold text-white hover:bg-[#167F5E] disabled:opacity-60 cursor-pointer"
            >
              {submitting
                ? tr('Đang cập nhật...', 'Updating...')
                : tr('Cập nhật mật khẩu', 'Update password')}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
