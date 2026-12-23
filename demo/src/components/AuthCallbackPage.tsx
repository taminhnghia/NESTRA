import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import { getSupabaseClient, inspectSupabaseEnv } from '../lib/supabase';
import {
  getCurrentSupabaseSession,
  OFFICIAL_CANONICAL_DOMAIN,
  signOutSupabase,
  updatePassword,
} from '../services/supabaseService';

interface AuthCallbackPageProps {
  mode: 'callback' | 'reset';
  onNavigate: (path: string) => void;
}

export default function AuthCallbackPage({ mode, onNavigate }: AuthCallbackPageProps) {
  const [status, setStatus] = useState<'loading' | 'success' | 'error' | 'form'>(
    mode === 'reset' ? 'form' : 'loading'
  );
  const [message, setMessage] = useState<string>(
    mode === 'callback' ? 'Đang xác thực phiên đăng nhập an toàn...' : ''
  );
  const [email, setEmail] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    const env = inspectSupabaseEnv();

    if (!env.isValidConfig || !env.urlConfigured || !env.publishableKeyConfigured) {
      setStatus('error');
      setMessage(
        env.errorMessage ||
          'Chế độ kết nối Supabase chưa được bật hoặc thiếu biến môi trường. Không tự động chuyển sang tài khoản Demo.'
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
            setMessage('Không thể khởi tạo phiên xác thực Supabase.');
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
            setMessage(`Xác thực thất bại: ${errorDesc}`);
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
              setMessage(`Không thể hoàn tất đăng nhập PKCE: ${exchangeErr.message}`);
              return;
            }
          }

          const session = await getCurrentSupabaseSession();
          if (!active) return;
          if (!session) {
            setStatus('error');
            setMessage('Không tìm thấy phiên đăng nhập hợp lệ hoặc liên kết đã hết hạn.');
            return;
          }

          setEmail(session.user.email || null);
          setStatus('success');
          setMessage('Xác thực tài khoản thành công. Phiên Supabase Auth đã sẵn sàng.');
        } catch (err) {
          if (!active) return;
          setStatus('error');
          setMessage(err instanceof Error ? err.message : 'Lỗi không xác định khi xử lý xác thực.');
        }
      })();
    }

    return () => {
      active = false;
    };
  }, [mode]);

  async function handleResetSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) {
      setMessage('Mật khẩu mới cần tối thiểu 8 ký tự.');
      setStatus('form');
      return;
    }
    if (newPassword !== confirmPassword) {
      setMessage('Xác nhận mật khẩu chưa khớp.');
      setStatus('form');
      return;
    }

    setSubmitting(true);
    setMessage('');
    const result = await updatePassword(newPassword);
    setSubmitting(false);

    if (!result.ok) {
      setStatus('error');
      setMessage(result.error || 'Không thể cập nhật mật khẩu. Vui lòng thử lại từ email đặt lại mật khẩu.');
      return;
    }

    setStatus('success');
    setMessage('Đã cập nhật mật khẩu mới thành công.');
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-[#102A43]">
            {mode === 'reset' ? <KeyRound className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#102A43]">
              {mode === 'reset' ? 'Đặt lại mật khẩu NESTRA' : 'Xác thực tài khoản NESTRA'}
            </h1>
            <p className="text-xs text-slate-500">
              Canonical callback: {OFFICIAL_CANONICAL_DOMAIN}/auth/callback
            </p>
          </div>
        </div>

        {status === 'loading' && (
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
            <Loader2 className="h-5 w-5 animate-spin text-[#00A982]" />
            <span>{message}</span>
          </div>
        )}

        {status === 'success' && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#00A982]" />
              <div>
                <p className="font-semibold">{message}</p>
                {email && <p className="mt-1 text-xs text-emerald-800">Tài khoản: {email}</p>}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="rounded-xl bg-[#102A43] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1e3a5f]"
              >
                Về trang chủ
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/ho-so-thue')}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Hoàn thiện hồ sơ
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
                onClick={() => onNavigate('/')}
                className="rounded-xl bg-[#102A43] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1e3a5f]"
              >
                Về trang chủ
              </button>
              <button
                type="button"
                onClick={async () => {
                  await signOutSupabase();
                  onNavigate('/');
                }}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Đăng xuất phiên hiện tại
              </button>
            </div>
          </div>
        )}

        {status === 'form' && (
          <form onSubmit={handleResetSubmit} className="space-y-4">
            <p className="text-sm text-slate-600">
              Nhập mật khẩu mới (tối thiểu 8 ký tự). Hệ thống không tự cấp quyền quản trị từ phía trình duyệt.
            </p>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Mật khẩu mới</label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#00A982] focus:outline-none"
                placeholder="Tối thiểu 8 ký tự"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Xác nhận mật khẩu mới</label>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#00A982] focus:outline-none"
                placeholder="Nhập lại mật khẩu mới"
              />
            </div>
            {message && <p className="text-xs font-medium text-rose-600">{message}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#00A982] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#007F64] disabled:opacity-60"
            >
              {submitting ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
