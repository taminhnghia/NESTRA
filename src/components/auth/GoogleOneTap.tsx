import { useEffect, useRef, useState } from 'react';
import {
  checkClientAuthRateLimit,
  createGoogleOneTapNoncePair,
  isValidGoogleClientId,
  localizeAuthError,
  signInWithGoogleIdToken,
} from '../../services/supabaseService';

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleAccountsIdApi {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    nonce?: string;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
    use_fedcm_for_prompt?: boolean;
    context?: 'signin' | 'signup' | 'use';
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      theme?: 'outline' | 'filled_blue' | 'filled_black';
      size?: 'large' | 'medium' | 'small';
      shape?: 'rectangular' | 'pill' | 'circle' | 'square';
      text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
      width?: number;
      locale?: string;
    }
  ) => void;
  prompt: () => void;
  cancel: () => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsIdApi;
      };
    };
  }
}

const GSI_SCRIPT_ID = 'nestra-google-gsi-script';
const GSI_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.google?.accounts?.id) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.getElementById(GSI_SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Identity script')), {
        once: true,
      });
      return;
    }
    const script = document.createElement('script');
    script.id = GSI_SCRIPT_ID;
    script.src = GSI_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Identity script'));
    document.head.appendChild(script);
  });
}

interface GoogleOneTapProps {
  clientId: string;
  mode: 'login' | 'register';
  lang: string;
  enablePrompt?: boolean;
  onSuccess: () => void;
  onError: (message: string) => void;
}

export function GoogleOneTap({
  clientId,
  mode,
  lang,
  enablePrompt = true,
  onSuccess,
  onError,
}: GoogleOneTapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLDivElement | null>(null);
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  const [ready, setReady] = useState(false);

  onSuccessRef.current = onSuccess;
  onErrorRef.current = onError;

  useEffect(() => {
    const trimmedClientId = clientId.trim();
    if (!isValidGoogleClientId(trimmedClientId)) {
      setReady(false);
      return;
    }

    let cancelled = false;
    let rawNonce = '';

    async function setup() {
      try {
        const pair = await createGoogleOneTapNoncePair();
        rawNonce = pair.rawNonce;
        await loadGoogleIdentityScript();
        if (cancelled) return;

        const googleId = window.google?.accounts?.id;
        if (!googleId) return;

        googleId.initialize({
          client_id: trimmedClientId,
          nonce: pair.hashedNonce,
          auto_select: false,
          cancel_on_tap_outside: true,
          use_fedcm_for_prompt: true,
          context: mode === 'register' ? 'signup' : 'signin',
          callback: async (response: GoogleCredentialResponse) => {
            if (cancelled) return;
            if (!response?.credential) {
              onErrorRef.current(
                lang === 'en'
                  ? 'Did not receive a valid Google ID token.'
                  : 'Không nhận được mã xác thực Google ID hợp lệ.'
              );
              return;
            }
            const rl = checkClientAuthRateLimit('google-one-tap', 6, 60_000);
            if (!rl.allowed) {
              onErrorRef.current(
                lang === 'en'
                  ? `Please wait ${rl.retryAfterSec}s before trying again.`
                  : `Vui lòng chờ ${rl.retryAfterSec} giây trước khi thử lại.`
              );
              return;
            }
            const res = await signInWithGoogleIdToken(response.credential, rawNonce);
            if (cancelled) return;
            if (!res.ok) {
              onErrorRef.current(localizeAuthError(res.error, lang));
              return;
            }
            onSuccessRef.current();
          },
        });

        if (buttonRef.current) {
          buttonRef.current.replaceChildren();
          // Measure container (never display:none) so Google renders at the true card width
          const measuredRaw = containerRef.current?.clientWidth || buttonRef.current.offsetWidth || 340;
          const measuredWidth = Math.max(240, Math.min(400, measuredRaw));
          googleId.renderButton(buttonRef.current, {
            theme: 'outline',
            size: 'large',
            shape: 'rectangular',
            text: mode === 'register' ? 'signup_with' : 'continue_with',
            width: measuredWidth,
            locale: lang === 'en' ? 'en' : 'vi',
          });
        }

        setReady(true);
        if (enablePrompt) {
          googleId.prompt();
        }
      } catch {
        // Silently degrade to standard Google OAuth PKCE button if GSI is blocked by browser/adblock
        if (!cancelled) setReady(false);
      }
    }

    void setup();

    return () => {
      cancelled = true;
      try {
        window.google?.accounts?.id?.cancel();
      } catch {
        // ignore cleanup errors
      }
    };
  }, [clientId, mode, lang, enablePrompt]);

  if (!isValidGoogleClientId(clientId)) return null;

  return (
    <div
      ref={containerRef}
      className={`w-full flex justify-center transition-opacity ${
        ready ? 'min-h-[44px] opacity-100' : 'h-0 overflow-hidden opacity-0 pointer-events-none'
      }`}
      data-testid="google-one-tap-container"
    >
      <div ref={buttonRef} className="w-full flex justify-center" data-testid="google-one-tap-button" />
    </div>
  );
}
