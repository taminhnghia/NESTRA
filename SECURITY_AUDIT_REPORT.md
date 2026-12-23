# NESTRA — Security Audit Report (Mega 19)

- **Version**: `3.1.0-beta.1`
- **Scope**: Static source audit, dependency audit (`bun audit`), production artifact hygiene scan (`dist/`), and `310/310` unit/security regression checks.
- **Live Penetration / Runtime Testing**: `NOT_TESTED` (no live deployment accessible in sandbox).

## Verified Safeguards (`PASS` — Static / Build / Unit)
- **Payment Evidence Integrity (`api/_lib/paymentEnv.ts`)**: Enforces strict ISO-8601 UTC timestamps, rejects future-dated values (>5 min clock skew), enforces chronological stage ordering, binds evidence to active `VERCEL_DEPLOYMENT_ID` and `PAYOS_EVIDENCE_WEBHOOK_URL` / `PAYOS_EVIDENCE_ENV`, and requires non-timestamp `PAYOS_CONTROLLED_TX_REF` before accepting `CONTROLLED_TRANSACTION_VERIFIED`.
- **Signed Webhook & RPC Protection (`015` + `api/_lib/payosWebhook.ts`)**: Shared `validateVerifiedWebhookData` + `parseStrictPositiveSafeInt` reserves `orderCode = 123`, requires explicit signed `data.code`, enforces flat primitive audit sanitization, and validates RPC state consistency (forbidding `SAMPLE_VERIFIED` from DB RPC).
- **Service Worker Privacy & Logout Cleanup (`public/sw.js`, `src/services/supabaseService.ts`)**: Excludes `/api/*`, private authenticated routes (`/admin`, `/owner`, `/host`, `/broker`, `/ho-so-thue`, `/hanh-trinh-thue`, `/thanh-toan`, `/lich-su-thanh-toan`, `/payment/`, `/auth/`), `Authorization` requests, and `Set-Cookie` responses; clears `nestra-static-*` runtime caches on `signOutSupabase()`.
- **Auth Callback Hygiene (`src/components/AuthCallbackPage.tsx`)**: Strips PKCE `code` query parameters from browser history via `window.history.replaceState` immediately after session exchange; restricts auth redirects to approved HTTPS origins (plus localhost for dev).
- **Build Artifact & Secret Boundary Scan (`vite.config.ts`, `.github/workflows/ci.yml`)**: `dist/assets/aistudio` verified absent after build; server-only secret value scan (`sb_secret_[A-Za-z0-9_-]{12,}`, private keys, `sk_live_`) verified **0 matches** in `dist/`. Note: public scoped Firebase browser config key bundled in `OperatorERPWorkbench` is intentionally client-facing (non-secret).
- **Dependency Advisory Audit (`bun audit`)**: Found **1 moderate advisory** (`esbuild <=0.24.2`, GHSA-67mh-4wv8-2f99) nested exclusively under dev/CLI tooling `drizzle-kit@0.31.11 > esbuild@0.18.20` (`vite` uses patched `0.28.2`; `tsx` uses patched `0.25.12`). Not exploitable in static Vercel production bundles; track upstream `drizzle-kit` upgrade cleanly.

## Pending / Not Tested Items
- Live 2-user & 6-role Supabase RLS isolation test: `NOT_TESTED`.
- Live payOS webhook registration & controlled low-value transaction test: `NOT_TESTED`.
- Live Vercel edge headers / WAF / rate limiting verification: `NOT_CONFIGURED` / `NOT_TESTED`.
