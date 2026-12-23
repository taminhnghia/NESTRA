import { useEffect, useState } from 'react';
import { FlaskConical, LogIn, LogOut, UserCheck } from 'lucide-react';
import {
  authFetch,
  logOut,
  signInWithGoogle,
  subscribeToAuth,
  type FirebaseUser,
} from '../lib/firebase';
import { getSupabaseClient } from '../lib/supabase';
import {
  getCurrentSupabaseSession,
  signInWithGoogleOAuth,
  signOutSupabase,
} from '../services/supabaseService';
import { getOperatingMode } from '../config/runtimeConfig';
import { useLanguage } from '../contexts/LanguageContext';

interface CloudAccountButtonProps {
  onAuthChange?: (user: FirebaseUser | null, orgId?: string) => void;
  onNavigatePath?: (path: string) => void;
}

/**
 * Provider-isolated Cloud Account Button (prevents dual Firebase/Supabase session conflicts).
 *  - AUTH_MODE === 'SUPABASE' (OFFICIAL): uses Supabase Auth PKCE ONLY.
 *  - AUTH_MODE === 'FIREBASE' (legacy API proxy): uses Firebase Google Auth ONLY.
 *  - AUTH_MODE === 'DEMO' (DEMO_LOCAL): stays local and refuses silent real OAuth popups.
 */
export function CloudAccountButton({ onAuthChange, onNavigatePath }: CloudAccountButtonProps) {
  const { tr } = useLanguage();
  const op = getOperatingMode();
  const authMode = op.AUTH_MODE;

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [supabaseEmail, setSupabaseEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (authMode === 'SUPABASE') {
      const client = getSupabaseClient();
      if (!client) return;
      let active = true;
      getCurrentSupabaseSession().then((session) => {
        if (!active) return;
        setSupabaseEmail(session?.user?.email || null);
      });
      const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
        if (!active) return;
        setSupabaseEmail(session?.user?.email || null);
      });
      onAuthChange?.(null);
      return () => {
        active = false;
        sub.subscription.unsubscribe();
      };
    }

    if (authMode === 'FIREBASE') {
      const unsub = subscribeToAuth(async (nextUser) => {
        setFirebaseUser(nextUser);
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
            // Keep local ERP usable if legacy API proxy is unreachable
          }
        }
        onAuthChange?.(nextUser);
      });
      return unsub;
    }

    // DEMO_LOCAL: never open conflicting cloud auth sessions
    onAuthChange?.(null);
    return undefined;
  }, [authMode, onAuthChange]);

  if (authMode === 'DEMO') {
    return (
      <span
        data-testid="cloud-account-demo-badge"
        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/40 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-100"
      >
        <FlaskConical className="w-3.5 h-3.5 shrink-0" />
        {tr('Chế độ DEMO cục bộ', 'Local DEMO mode')}
      </span>
    );
  }

  if (authMode === 'SUPABASE') {
    if (supabaseEmail) {
      return (
        <div
          data-testid="cloud-account-supabase-active"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#123D35] px-2.5 py-1.5 text-xs text-white"
        >
          <button
            type="button"
            onClick={() => onNavigatePath?.('/account')}
            className="inline-flex items-center gap-1.5 hover:text-[#5EEAD4] cursor-pointer whitespace-nowrap"
          >
            <UserCheck className="w-3.5 h-3.5 text-[#5EEAD4] shrink-0" />
            <span className="max-w-[130px] truncate font-medium">{supabaseEmail}</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              setBusy(true);
              try {
                await signOutSupabase();
                setSupabaseEmail(null);
                onNavigatePath?.('/');
              } finally {
                setBusy(false);
              }
            }}
            disabled={busy}
            title={tr('Đăng xuất', 'Sign out')}
            className="inline-flex items-center justify-center rounded p-1 hover:bg-white/15 cursor-pointer disabled:opacity-50"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      );
    }

    if (onNavigatePath) {
      return (
        <div className="inline-flex items-center gap-1.5" data-testid="cloud-account-supabase-signin">
          <button
            type="button"
            onClick={() => onNavigatePath('/login')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#C9DBD2] bg-white hover:bg-[#E4EEE9] text-[#123D35] text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
          >
            <LogIn className="w-3.5 h-3.5" />
            {tr('Đăng nhập', 'Sign in')}
          </button>
          <button
            type="button"
            onClick={() => onNavigatePath('/register')}
            className="inline-flex items-center px-3 py-1.5 rounded-xl bg-[#20A47B] hover:bg-[#167F5E] text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
          >
            {tr('Đăng ký', 'Register')}
          </button>
        </div>
      );
    }

    return (
      <button
        type="button"
        data-testid="cloud-account-supabase-signin"
        onClick={async () => {
          setBusy(true);
          try {
            await signInWithGoogleOAuth();
          } finally {
            setBusy(false);
          }
        }}
        disabled={busy}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00A982] hover:bg-[#007F64] text-white text-xs font-semibold cursor-pointer transition-colors disabled:opacity-60"
      >
        <LogIn className="w-3.5 h-3.5" />
        {tr('Đăng nhập Google (Supabase)', 'Sign in with Google')}
      </button>
    );
  }

  // Legacy explicit Firebase Auth proxy mode
  if (firebaseUser) {
    return (
      <div className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs text-white">
        <UserCheck className="w-3.5 h-3.5 text-[#5EEAD4] shrink-0" />
        <span className="max-w-[140px] truncate font-medium">
          {firebaseUser.displayName || firebaseUser.email}
        </span>
        <button
          type="button"
          onClick={async () => {
            setBusy(true);
            try {
              await logOut();
            } finally {
              setBusy(false);
            }
          }}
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
      onClick={async () => {
        setBusy(true);
        try {
          await signInWithGoogle();
        } catch {
          // Popup closed or blocked by user
        } finally {
          setBusy(false);
        }
      }}
      disabled={busy}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00A982] hover:bg-[#007F64] text-white text-xs font-semibold cursor-pointer transition-colors disabled:opacity-60"
    >
      <LogIn className="w-3.5 h-3.5" />
      {tr('Đăng nhập Google', 'Sign in with Google')}
    </button>
  );
}
