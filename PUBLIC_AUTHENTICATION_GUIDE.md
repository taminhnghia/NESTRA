# NESTRA — Public Authentication Guide (`OFFICIAL` & `DEMO` Isolation)

> **Version Held**: `3.1.0-beta.1`  
> **Single Official Auth Provider**: **Supabase Auth** (NO Firebase Auth in `OFFICIAL` mode)

## 1. Status Matrix: Code vs. External Verification

| Item | Status | Notes |
|---|---|---|
| Public routes (`/login`, `/register`, `/forgot-password`, `/auth/reset-password`, `/auth/callback`) | **Implemented in Code** | Vietnamese aliases supported (`/dang-nhap`, `/dang-ky`, `/quen-mat-khau`) |
| Header, mobile drawer & protected-route Login/Register CTAs | **Implemented in Code** | Visible in `OFFICIAL` (`SUPABASE` mode) when signed out |
| Google OAuth PKCE + Email/Password + Resend Verification + Password Recovery & Change | **Implemented in Code** | Uses `supabaseService.ts` + `AuthContext.tsx` |
| Safe redirect validation (`isValidSafeRedirectPath`), client burst throttle, VI/EN error localization | **Implemented in Code** | Covered by unit tests |
| Real Cloudflare Turnstile CAPTCHA enforcement (`VITE_TURNSTILE_SITE_KEY`) | **Implemented in Code** | `TurnstileWidget.tsx` loads widget, blocks submit/resend when token missing, passes `captchaToken` to Supabase Auth, CSP updated on `OFFICIAL` only |
| Unchecked registration terms checkbox (`acceptTerms = false`) | **Implemented in Code** | Explicit opt-in required before creating an account |
| `DEMO` / `OFFICIAL` auth boundary isolation (`/demo` frozen) | **Implemented in Code** | `demo/DEMO_FROZEN.json` locks `/demo`; no Turnstile/Supabase CSP bleed |
| Live Resend SMTP email delivery & verification round-trip | **Pending External Verification** | Configure Resend SMTP in Supabase Dashboard and test on real browser |
| Live Google OAuth PKCE sign-in / callback / logout | **Pending External Verification** | Enable Google Provider in Supabase Auth and verify on `https://nestra.asia` |
| Dedicated `NESTRA-DEMO` Vercel project (`https://demo.nestra.asia`) | **Pending External Verification** | Create project with `Root Directory = demo` and attach DNS CNAME |

## 2. Public Authentication Routes (`OFFICIAL`)

| Path | Alias | Purpose |
|---|---|---|
| `/login` | `/dang-nhap` | Email/password sign-in, Google OAuth PKCE, resend verification email, safe `?next=` redirect |
| `/register` | `/dang-ky` | Public self-registration (always starts safely as `seeker`), password strength meter, terms acceptance |
| `/forgot-password` | `/quen-mat-khau` | Request password recovery link (enumeration-safe confirmation message) |
| `/auth/reset-password` | — | Complete password recovery from Supabase email link |
| `/auth/callback` | — | Exchange PKCE `?code=`, strip sensitive URL parameters, route to `/onboarding` or `/account` |

## 3. Security & Privacy Controls

1. **Single Auth Provider in `OFFICIAL`**: `AuthContext` activates Supabase Auth only when `AUTH_MODE === 'SUPABASE'` and a valid publishable key is configured. Legacy Firebase auth is never mounted on `OFFICIAL`.
2. **Safe Redirects**: `isValidSafeRedirectPath` accepts only same-origin relative paths starting with `/` and rejects `//`, `\`, `/http:`, `/https:`, `/javascript:`, and `/data:`.
3. **Enumeration-Safe VI/EN Errors**: `localizeAuthError` maps Supabase errors into clear Vietnamese and English copy without leaking sensitive internal traces.
4. **Rate Limiting**: `checkClientAuthRateLimit` applies client-side burst throttling as defense-in-depth alongside Supabase Auth server-side limits.
5. **Logout Scope**: Supports both current-device (`local`) and all-device (`global`) sign-out via `signOutSupabase`, clearing cached runtime responses in `public/sw.js`.
6. **Zero Privileged Self-Registration**: Every new signup lands in `public.profiles` with `platform_role = 'seeker'` and `role_approved = false`.
7. **Primary Super Admin Bootstrap**: Preserved exclusively in `supabase/migrations/017_official_super_admin_bootstrap.sql` requiring a verified Supabase Auth identity (`email_confirmed_at IS NOT NULL`) for `taminhnghia.com@gmail.com`. No frontend email bypass exists.

## 4. `DEMO` vs. `OFFICIAL` Experience

- **`OFFICIAL` (`https://nestra.asia`)**: Visitors browse public listings freely, register/login freely without admin intervention, and see an **Experience Demo** link to `https://demo.nestra.asia` on `/login` and `/register`.
- **`DEMO` (`https://demo.nestra.asia`)**: Uses local simulated accounts (`AUTH_MODE = 'DEMO'`, `DEMO_LOCAL`). Real email signup, real email sending, and live payment are disabled. `DemoCenterModal` and `/login` link users to `https://nestra.asia/register` for real accounts.
