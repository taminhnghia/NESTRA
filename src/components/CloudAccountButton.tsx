import { useEffect, useState } from 'react';
import { LogIn, LogOut, UserCheck } from 'lucide-react';
import {
  authFetch,
  logOut,
  signInWithGoogle,
  subscribeToAuth,
  type FirebaseUser,
} from '../lib/firebase';
import { useLanguage } from '../contexts/LanguageContext';

interface CloudAccountButtonProps {
  onAuthChange?: (user: FirebaseUser | null, orgId?: string) => void;
}

export function CloudAccountButton({ onAuthChange }: CloudAccountButtonProps) {
  const { tr } = useLanguage();
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const unsub = subscribeToAuth(async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        try {
          const res = await authFetch('/api/me');
          if (res.ok) {
            const data = await res.json();
            const firstOrg = data.memberships?.[0]?.organizationId;
            onAuthChange?.(nextUser, firstOrg);
            return;
          }
        } catch {
          // Keep local demo working seamlessly if server profile sync is unavailable
        }
      }
      onAuthChange?.(nextUser);
    });
    return unsub;
  }, [onAuthChange]);

  const handleSignIn = async () => {
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch {
      // Popup closed or blocked by user
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    try {
      await logOut();
    } finally {
      setBusy(false);
    }
  };

  if (user) {
    return (
      <div className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs text-white">
        <UserCheck className="w-3.5 h-3.5 text-[#5EEAD4] shrink-0" />
        <span className="max-w-[140px] truncate font-medium">
          {user.displayName || user.email}
        </span>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={busy}
          title={tr('Đăng xuất', 'Sign out')}
          className="inline-flex items-center justify-center rounded p-1 hover:bg-white/15 cursor-pointer disabled:opacity-50"
        >
          <LogOut className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={handleSignIn}
      disabled={busy}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00A982] hover:bg-[#007F64] text-white text-xs font-semibold cursor-pointer transition-colors disabled:opacity-60"
    >
      <LogIn className="w-3.5 h-3.5" />
      {tr('Đăng nhập Google', 'Sign in with Google')}
    </button>
  );
}
