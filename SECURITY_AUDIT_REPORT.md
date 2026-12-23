# NESTRA — Security Audit Report (Mega 21.1)

- **Version**: `3.1.0-beta.1`
- **Scope**: Static source audit, canonical policy manifest (`src/config/releasePolicy.json`), production artifact hygiene scan (`dist/`), and **`318`** unit/security regression checks.
- **Live Penetration / Runtime Testing**: **`NOT_TESTED`** (no live deployment accessible in sandbox).

## Verified Safeguards (`VERIFIED_PASS` — Static / Build / Unit)
- **NESTRA Pro Safety & Tenant Access Boundary (`src/config/runtimeConfig.ts`, `src/services/nestraProSyncService.ts`, `src/config/releasePolicy.json`)**:
  - Integration mode strictly **`MOCK`** (`IOT_MODE: 'DISABLED'`, `CAMERA_MODE: 'DISABLED'`).
  - Bridge blocks `biometricData`, `biometric`, `fingerprintHash`, `fingerprint`, `smartLockPin`, `smartLockCredential`, `doorAccessCode`, `cameraStreamUrl`, `cctvUrl`, `cameraUrl`, and `autoLockDisable` by both exact key and normalized substring checks.
  - Explicitly forbids **auto-lock on debt** and never automatically denies physical access to a tenant because of unpaid debt.
  - Restored in `NESTRA_RELEASE_STATUS.md` and locked via canonical `releasePolicy.json` + Tests **`289`** and **`317`**.
- **Payment Evidence Integrity (`api/_lib/paymentEnv.ts`)**: Enforces strict ISO-8601 UTC timestamps, rejects future-dated values (>5 min clock skew), enforces chronological stage ordering, binds evidence to active `VERCEL_DEPLOYMENT_ID` and `PAYOS_EVIDENCE_WEBHOOK_URL` / `PAYOS_EVIDENCE_ENV`, and requires non-timestamp `PAYOS_CONTROLLED_TX_REF` before accepting `CONTROLLED_TRANSACTION_VERIFIED`.
- **Signed Webhook & RPC Protection (`015` + `api/_lib/payosWebhook.ts`)**: Shared `validateVerifiedWebhookData` + `parseStrictPositiveSafeInt` reserves `orderCode = 123`, requires explicit signed `data.code`, enforces flat primitive audit sanitization, and validates RPC state consistency (forbidding `SAMPLE_VERIFIED` from DB RPC).
- **Service Worker Privacy & Logout Cleanup (`public/sw.js`, `src/services/supabaseService.ts`)**: Excludes `/api/*`, private authenticated routes (`/admin`, `/owner`, `/host`, `/broker`, `/ho-so-thue`, `/hanh-trinh-thue`, `/thanh-toan`, `/lich-su-thanh-toan`, `/payment/`, `/auth/`), `Authorization` requests, and `Set-Cookie` responses; clears `nestra-static-*` runtime caches on `signOutSupabase()`.
- **Auth Callback Hygiene (`src/components/AuthCallbackPage.tsx`)**: Strips PKCE `code` query parameters via `window.history.replaceState` after session exchange; restricts auth redirects to approved HTTPS origins (`nestra.asia`, `nestra-jet-eight.vercel.app`, localhost for dev).
- **Build Artifact & Secret Boundary Scan (`vite.config.ts`, `.github/workflows/ci.yml`)**: `dist/assets/aistudio` verified absent after build; server-only secret value scan (`sb_secret_[A-Za-z0-9_-]{12,}`, private keys, `sk_live_`) returns **0 matches** in `dist/`.
- **Dependency Advisory Note**: Prior `bun audit` noted 1 moderate advisory (`esbuild <=0.24.2`, GHSA-67mh-4wv8-2f99) nested exclusively under dev/CLI tooling `drizzle-kit@0.31.11 > esbuild@0.18.20` (`vite` uses patched `0.28.2`; `tsx` uses patched `0.25.12`); not shipped in static production bundles. No breaking dependency upgrades introduced.

## Pending / Not Tested Items
- Live 2-user & 6-role Supabase RLS isolation test: **`NOT_TESTED`**.
- Live payOS webhook registration & controlled low-value transaction test: **`NOT_TESTED`**.
- Live Vercel edge headers / WAF / rate limiting verification: **`NOT_TESTED`**.
