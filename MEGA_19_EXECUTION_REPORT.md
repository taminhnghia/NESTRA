# NESTRA — Mega 19 Execution Report

- **Project**: NESTRA (`nestra-platform`)
- **Version**: `3.1.0-beta.1` (NOT bumped — release gates remain pending live verification)
- **Reviewed Baseline Commit**: `e3512dfaf1665ba166aed16788fb3f4fcfccf876`
- **Runtime Audited**: Node.js `v22.24.0` · Bun `1.4.5` · No `.git` / No Chromium / No live external network probes inside sandbox

## 1. Actual Code & Config Changes Made (Mega 19)
1. **Payment Evidence Hardening (`api/_lib/paymentEnv.ts`, `.env.example`)**
   - Replaced loose `Date.parse()` check with strict ISO-8601 UTC regex (`/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/`).
   - Added future-date rejection (>5 minutes clock skew).
   - Added strict `VERCEL_DEPLOYMENT_ID` ↔ `PAYOS_EVIDENCE_DEPLOYMENT_ID` binding when deployment ID is present.
   - Added mandatory non-timestamp `PAYOS_CONTROLLED_TX_REF` (`SAFE_REF_RE`) before accepting `CONTROLLED_TRANSACTION_VERIFIED`.
   - Enforced sequential chronological ordering across stages (`PROVIDER_AUTH_VERIFIED` → `WEBHOOK_REGISTRATION_VERIFIED` → `RECONCILIATION_VERIFIED` → `CONTROLLED_TRANSACTION_VERIFIED` → `OWNER_ACTIVATION_APPROVED`).
   - Added optional `nowMs` parameter to `evaluatePaymentReadinessEvidence` and `getServerPaymentHealthSnapshot` for deterministic verification.
2. **Supabase Migration Reconciliation (`supabase/NESTRA_MASTER_INIT.sql`, `SUPABASE_MIGRATION_CHECKLIST.md`, `SUPABASE_SETUP.md`)**
   - Appended `015_payment_webhook_strict_p0.sql` byte-identically into `supabase/NESTRA_MASTER_INIT.sql` (previously stopped at `014`). Optional `013_demo_seed_optional.sql` stays excluded.
3. **CI Certification & Secret Hygiene (`.github/workflows/ci.yml`)**
   - Aligned CI safety defaults (`PAYMENT_MODE: DISABLED`, `VITE_PAYMENT_MODE: DISABLED`, `REAL_PAYMENT_ENABLED: "false"`, `COMMERCIAL_ENABLED: "false"`, `VITE_MAP_PROVIDER: OPENFREEMAP`).
   - Added Vercel serverless NodeNext TypeScript check (`api/health.ts api/payment/*.ts`).
   - Added `dist/assets/aistudio` absence verification to both `BUILD_CHECK` and `BROWSER_E2E`.
   - Added server-only secret credential value scan (`sb_secret_[A-Za-z0-9_-]{12,}|BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY|sk_live_[A-Za-z0-9]{16,}`) after catching and eliminating false positives from env-var labels and public browser Firebase config.
4. **Playwright Viewport Coverage (`playwright.config.ts`)**
   - Added `chromium-tablet` (`768×1024`) alongside desktop (`1440×900`) and mobile (`390×844`).
5. **Service Worker Privacy & Logout Cleanup (`public/sw.js`, `src/services/supabaseService.ts`)**
   - Bypassed private authenticated routes (`/admin`, `/owner`, `/host`, `/broker`, `/ho-so-thue`, `/hanh-trinh-thue`, `/thanh-toan`, `/lich-su-thanh-toan`, `/payment/`, `/auth/`) from SW caching.
   - Added `CLEAR_RUNTIME_CACHE` message handler in `public/sw.js` and invoked it from `signOutSupabase()`.
6. **Auth Callback PKCE Hygiene (`src/components/AuthCallbackPage.tsx`)**
   - Stripped `?code=` query params via `window.history.replaceState` immediately after `exchangeCodeForSession(code)`.
7. **Admin Readiness Center & Server Version Sync (`src/components/AdminPortalPage.tsx`, `server.ts`)**
   - Updated SQL target from stale `014` to `015_payment_webhook_strict_p0 (PENDING_OWNER_EXECUTION)`.
   - Added Deployment/Build ID, Auth/DB readiness status, Browser E2E status (`BLOCKED_IN_SANDBOX_CI_REQUIRED`), SEO Indexing (`DISABLED`), Owner Actions pointers, `paymentMode`, and inline evidence failure/stale reasons.
   - Aligned `server.ts` `/api/system/status` `appVersion` from `2.9.0` to `3.1.0-beta.1`.
8. **Regression Tests (`tests/businessRules.test.ts`)**
   - Updated test `#307` for `PAYOS_CONTROLLED_TX_REF` & deterministic `nowMs`.
   - Added `#309` (future-dated, malformed, out-of-order, mismatched deployment, and timestamp-only tx proof rejection).
   - Added `#310` (Master init `015`, CI gates, tablet E2E, SW private routes, logout cache cleanup, PKCE URL cleanup, Admin readiness center).

## 2. Measured Verification & Performance Results
- **TypeScript (`bun run lint` / `tsc --noEmit`)**: `PASS` (0 errors)
- **Serverless TypeScript (`tsc --module NodeNext api/health.ts api/payment/*.ts`)**: `PASS` (`API_TSC_OK`, 0 errors)
- **Unit & Security Tests (`npx tsx tests/businessRules.test.ts`)**: `PASS` (**`310/310` passed**, exit code `0`)
- **Production Build (`vite build`)**: `PASS` (`dist/assets/aistudio` absent, `dist/sw.js` stamped, server-only secret value scan clean)
- **Dependency Lockfile Check (`bun install --frozen-lockfile --dry-run`)**: `PASS`
- **Dependency Advisory Audit (`bun audit`)**: 1 moderate advisory (`esbuild <=0.24.2`, GHSA-67mh-4wv8-2f99) nested under `drizzle-kit@0.31.11` (`vite` uses `0.28.2`, `tsx` uses `0.25.12`)
- **Measured `dist/assets/` Bundle Sizes (77 files)**: **`6,123.4 KB` raw / `1,391.0 KB` gzip**
  - `vendor-maplibre`: `1,238.2 KB` raw / `289.9 KB` gzip (lazy)
  - `supabaseService`: `751.2 KB` raw / `161.2 KB` gzip
  - `index` (main JS): `609.3 KB` raw / `140.2 KB` gzip
  - `vendor-react`: `535.0 KB` raw / `100.9 KB` gzip
  - `maplibre-gl-worker`: `495.0 KB` raw / `141.9 KB` gzip (worker)
  - `vendor-firebase`: `354.3 KB` raw / `68.1 KB` gzip (legacy ERP path)
  - `vendor-leaflet`: `236.6 KB` raw / `53.2 KB` gzip (fallback map)
  - `OperatorERPWorkbench`: `153.8 KB` raw / `27.9 KB` gzip
  - `AdminPortalPage`: `107.3 KB` raw / `22.0 KB` gzip
  - `index.css`: `104.8 KB` raw / `15.8 KB` gzip
  - `PropertyDetailPage`: `85.9 KB` raw / `17.7 KB` gzip
  - `vendor-icons`: `81.0 KB` raw / `16.2 KB` gzip

## 3. Unresolved Blockers (External / Owner Required)
- **Chromium Playwright E2E**: `BLOCKED` (no Chromium binary in sandbox; run via GitHub Actions).
- **GitHub Actions CI & Live Vercel Domain Probes**: `NOT_TESTED` (no `.git` or external network probes).
- **Live Supabase Migrations (`001`–`015`), Auth Redirects & 2-User/6-Role RLS**: `NOT_TESTED` / `NOT_CONFIGURED`.
- **Live payOS Webhook Sample & Controlled Low-Value Transaction**: `NOT_TESTED` / `NOT_CONFIGURED`.
- **Core Web Vitals (LCP, CLS, INP)**: `NOT_TESTED` (requires real browser Lighthouse measurement).
