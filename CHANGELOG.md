# NESTRA — Changelog

## 3.1.0-beta.1 (Mega 19 — Final Engineering, Verification & Stable Beta Readiness, Unreleased to Live)
- Hardened 6-stage payment evidence validation in `api/_lib/paymentEnv.ts` (and `.env.example`): strict ISO-8601 UTC timestamp format, future-date rejection (>5 min skew), active `VERCEL_DEPLOYMENT_ID` binding, chronological stage ordering, and mandatory non-timestamp `PAYOS_CONTROLLED_TX_REF` for `CONTROLLED_TRANSACTION_VERIFIED`.
- Synchronized `supabase/NESTRA_MASTER_INIT.sql` with `015_payment_webhook_strict_p0.sql` and reconciled `SUPABASE_MIGRATION_CHECKLIST.md`, `SUPABASE_SETUP.md`, and `NESTRA_RELEASE_STATUS.md`.
- Upgraded `.github/workflows/ci.yml` to enforce `PAYMENT_MODE: DISABLED`, `VITE_MAP_PROVIDER: OPENFREEMAP`, Vercel serverless NodeNext `tsc` verification, `dist/assets/aistudio` absence check, and server-only secret credential value scanning.
- Added `chromium-tablet` (`768x1024`) viewport to `playwright.config.ts`.
- Hardened `public/sw.js` to bypass private authenticated routes and handle `CLEAR_RUNTIME_CACHE`; wired `signOutSupabase()` to emit cache cleanup on logout.
- Updated `AuthCallbackPage.tsx` to strip `?code=` query params via `window.history.replaceState` after PKCE session exchange.
- Consolidated Admin Readiness Center in `AdminPortalPage.tsx` (build/deployment ID, SQL `015` target, DB/Auth readiness, E2E status, SEO indexing, commercial flags, `paymentMode`, and inline evidence failure/stale reasons) and aligned `server.ts` `/api/system/status` version to `3.1.0-beta.1`.
- Added unit/security regression tests `#309`–`#310` (`310/310` passing).
- Added `MEGA_19_EXECUTION_REPORT.md`, `RELEASE_GATE_EVIDENCE.md`, and `OWNER_SETUP_GUIDE_VI.md`.

## 3.1.0-beta.1 (Mega 18 — Technical Hardening & Release Certification, Unreleased to Live)
- Added build-time removal of `dist/assets/aistudio/` in `vite.config.ts` and `.gitignore` exclusion for `public/assets/aistudio/`.
- Eliminated derivation of signed transaction status (`data.code`) from unsigned webhook envelope fields in `api/_lib/payosWebhook.ts` and `api/payment/webhook.ts`.
- Added shared `validateVerifiedWebhookData`, strict `parseStrictPositiveSafeInt`, reserved sample `orderCode = 123`, strict flat `sanitizeWebhookPayloadForAudit`, and RPC state-consistency enforcement in `validateWebhookRpcResult`.
- Added additive SQL migration `supabase/migrations/015_payment_webhook_strict_p0.sql`.
- Isolated payment modes (`DISABLED`, `MOCK`, `SANDBOX`, `LIVE`) and implemented 6-stage evidence-based readiness with stale-evidence invalidation.
- Hardened `public/sw.js` to bypass `Authorization` requests and refuse caching `Set-Cookie` responses.
- Refined `SmartMapPage.tsx` so straight-line distance disclosure appears only when a distance/radius filter is active.

## 3.1.0-beta.1 (Mega 17 — Product Completion & Safeguards)
- Added explicit payment mode allowlist, approved HTTPS `APP_BASE_URL` validation, strict RPC validation, and Smart Map 2.1 customer-facing copy cleanup.
- Fixed MapLibre GL worker URL resolution via bundled `?url` import + `setWorkerUrl` + `optimizeDeps.exclude`.

## 3.1.0-beta.1 (P0 Hotfix 16B — Vercel Serverless Runtime Recovery)
- Added zero-dependency `api/health.ts`, isolated `api/payment/health.ts`, split `api/_lib/` with lazy `@payos/node` & `@supabase/supabase-js`, added explicit `.js` ESM extensions and `engines.node: "22.x"`.
