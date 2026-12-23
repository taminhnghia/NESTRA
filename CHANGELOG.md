# NESTRA — Changelog

## 3.1.0-beta.1 (V3.2 Stable Beta Certification Audit — Runs `51332449165` & `51337920860`, Live HTTP/API Verified)
- Recorded **2 consecutive clean external GitHub Actions CI runs**: Run #1 **`51332449165`** (`cadd8acbb4`: `320/320` unit, `147/147` Browser E2E, `0` failed, `0` flaky) and Run #2 **`51337920860`** (`fecac25416`: `QUALITY_CHECK` `158601511050`, `BUILD_CHECK` `158601761604`, `BROWSER_E2E` `158601957055` all `completed / success`).
- Verified both live domains (`https://nestra.asia/` and `https://nestra-jet-eight.vercel.app/`, deployment **`dpl_DY85oWT6avAz48BKgSv8qHPpGnor`**): `/api/health` HTTP `200`, `/api/payment/health` HTTP `200` (`DISABLED`, all 6 flags `false`, `payosConfigStatus: "CONFIG_PRESENT"` safely disabled, `serverSupabaseStatus: "NOT_CONFIGURED"` missing `SUPABASE_SECRET_KEY`), security headers, `/robots.txt` (`Disallow: /`), `noindex, nofollow`, all 14 routes HTTP `200`, identical JS/CSS hashes (`/assets/index-gZm7m0hx.js`, `/assets/index--avusQDK.css`), live bundle version `3.1.0-beta.1`, and `/assets/aistudio/` HTTP `404`.
- Audited single canonical version source across `package.json`, `src/config/releasePolicy.json`, `src/config/brand.ts`, `server.ts`, and admin panels; fixed duplicate `-beta` display in `src/components/AdminV22Panel.tsx:511` (`{BRAND.version}-beta` → `{BRAND.version}`).
- Audited Supabase connected-readiness (`001`–`015` migrations, `NESTRA_MASTER_INIT.sql`, RLS across exposed tables, `009_storage_policies.sql`, optional catalog-only `013_demo_seed_optional.sql`), Google OAuth PKCE flow, `noindex` / `Disallow: /`, and commercial/payment/NESTRA Pro safety defaults.
- Added regression test **`#321`** (`321/321` local suite) enforcing canonical version sync, `noindex` safety, and migration completeness.
- Created/updated `STABLE_BETA_CERTIFICATION.md`, `CONNECTED_BETA_SETUP_GUIDE_VI.md`, `FINAL_STABILIZATION_REPORT.md`, `BROWSER_TEST_REPORT.md`, `RELEASE_GATE_EVIDENCE.md`, `NESTRA_RELEASE_STATUS.md`, `OWNER_ACTIONS.md`, and `CHANGELOG.md`.
- Retained version **`3.1.0-beta.1`** pending owner's quick interactive real-browser/OAuth verification before bumping to `3.2.0-beta.1`.

## 3.1.0-beta.1 (Final Patch — Owner & Host RBAC, Run `51323809724`, Unreleased to Live)
- Verified Run **`51323809724`** / Job **`158554064609`** (baseline commit `cc37ff1a7f2bf533da38b07032212d26c6260d8f`): `QUALITY_CHECK` **PASS**, `BUILD_CHECK` **PASS**, Vercel deployment **PASS**, `BROWSER_E2E` **`141 PASS, 6 FAIL, 147 total`** (all 11 responsive widths passed; only `FLOW C` and `FLOW I` × 3 failed).
- Added semantic test IDs with zero visual/RBAC changes: `unauthorized-panel` (`src/components/auth/Guards.tsx`), `owner-portal-empty`, `owner-kpis`, `owner-tab-*` (`src/components/OwnerPortalPage.tsx`), and `host-portal`, `host-building-filter`, `host-tab-*` (`src/components/HostPortalPage.tsx`).
- Fixed **`FLOW C`** (`tests/e2e/flows-a-to-f.spec.ts`): tests direct-landlord operations under authorized `usr-landlord-1` on `/host` (buildings, rooms, bookings, reload persistence) and property-owner capabilities under `usr-owner-1` on `/owner/dashboard` across semantic business tabs.
- Fixed **`FLOW I`** (`tests/e2e/flows-i-to-o.spec.ts`): verifies `usr-owner-1` on `/owner/dashboard`, asserts negative RBAC denial (`unauthorized-panel`) on `/host`, switches to `usr-landlord-1` for `/host` controls and `DEMO_LOCAL` boundaries, confirms data isolation (`owner-portal-empty` on `/owner/dashboard`), and verifies reload persistence.
- Audited Supabase Google OAuth PKCE flow (`src/lib/supabase.ts`, `src/services/supabaseService.ts`, `src/components/AuthCallbackPage.tsx`, `supabase/migrations/001_core_identity.sql`): added `'CLIENT_SECRET'` to `FORBIDDEN_BROWSER_KEY_PATTERNS` and stripped stale `?error=` query parameters on callback.
- Added regression unit test **`#320`** (`320/320` local suite) and updated all 7 release/E2E reports.

## 3.1.0-beta.1 (Final E2E Root Cause Fix — Run `51312002550`, Unreleased to Live)
- Fixed all 3 confirmed root causes behind the **24 Browser E2E failures** in GitHub Actions Run **`51312002550`** / Job **`158513764874`** (baseline commit `51f5c55bf2ebd9c166cd4a0d88b97d9db9e8bd00`; `123 PASS, 24 FAIL, 147 total`, `14.9 minutes`):
  - **Root Cause #7 (`18/24`: `FLOW C, D, F, I, J, L` × 3)**: exported canonical `UI_PREF_CURRENT_USER_KEY = 'nestra_v2_current_user_id'` from `src/repositories/storageRepository.ts`, fixed dead `'nestra_demo_current_user_id'` key in `src/contexts/AppStoreContext.tsx` and `tests/e2e/helpers.ts`, cleared both keys on reset/switch, exposed `data-app-ready`/`data-current-user` on `<html>`, and asserted switched user IDs across all 6 role flows.
  - **Root Cause #8 (`6/24`: `FLOW A, N` × 3)**: added immediate `persistStateNow` writes on Save/Compare/Remove mutations plus `pagehide` flush and monotonic `data-db-rev`/`data-db-persisted-rev` DOM attributes in `src/contexts/AppStoreContext.tsx`, added `waitForDbPersisted()` in `tests/e2e/helpers.ts`, added `data-testid="compare-bar"` (`data-count`) in `src/App.tsx`, and updated `FLOW A` & `FLOW N` to wait for durable IndexedDB commit before navigating to `/da-luu` and `/so-sanh`.
  - **Root Cause #9 (`FLOW A` secondary blocker)**: added `data-testid="saved-item-card"`, `data-listing-id`, and `data-testid="remove-saved-item"` in `src/components/FavoritesPage.tsx` and updated `FLOW A` to verify persisted saved card count and decrement after removal.
- Added regression unit test **`#319`** in `tests/businessRules.test.ts` (**`319/319`** local suite) and updated `FINAL_STABILIZATION_REPORT.md`, `E2E_FAILURE_MATRIX.md` (full 24-row matrix), `E2E_ROOT_CAUSE_REPORT.md`, `BROWSER_TEST_REPORT.md`, `RELEASE_GATE_EVIDENCE.md`, `NESTRA_RELEASE_STATUS.md`, and `CHANGELOG.md`.

## 3.1.0-beta.1 (Mega 21.1 — Final CI Recovery & Policy Manifest, Unreleased to Live)
- Fixed verified GitHub Actions CI blocker from Run **`51305880885`** / Job **`158492305008`** (`tests/businessRules.test.ts:6400`, **Test 289**): restored explicit `` `MOCK` `` mode, biometrics/fingerprint/smart-lock/camera transfer prohibition, **no auto-lock on debt**, and never-deny-physical-access policy statements in `NESTRA_RELEASE_STATUS.md`, verified against `src/config/runtimeConfig.ts` and `src/services/nestraProSyncService.ts`.
- Added canonical machine-readable policy manifest `src/config/releasePolicy.json` and regression test **`317`** cross-checking manifest, `package.json`, `runtimeConfig.ts`, `nestraProSyncService.ts`, and `NESTRA_RELEASE_STATUS.md`.
- Added missing `375×812` (`iphone-375`) viewport to `tests/e2e/nestra-beta.spec.ts` (**11 widths** total: `320`–`1920px`, **`147`** configured Playwright executions) and regression test **`318`** asserting all 11 widths plus `overflow-x-auto` table wrappers across `BrokerPortalPage`, `OwnerPortalPage`, `CompareModal`, and `GroupRentalPage`.
- Created/updated `MEGA_21_1_EXECUTION_REPORT.md`, `FINAL_STABILIZATION_REPORT.md`, `SECURITY_AUDIT_REPORT.md`, `E2E_FAILURE_MATRIX.md`, `E2E_ROOT_CAUSE_REPORT.md`, `BROWSER_TEST_REPORT.md`, `OVERFLOW_DIAGNOSTICS.md`, `RESPONSIVE_AUDIT_REPORT.md`, `RELEASE_GATE_EVIDENCE.md`, `NESTRA_RELEASE_STATUS.md`, and `OWNER_ACTIONS.md`.
- Re-executed full local CI pipeline (`bun run lint`, NodeNext API check, `bun run test:unit`, `bun run build`, artifact & secret scan) **after** all final doc writes.

## 3.1.0-beta.1 (Mega 21 — Stable Beta Recovery & Root-Cause Stabilization, Unreleased to Live)
- Fixed non-existent admin demo ID in E2E specs (`usr-admin-1` → **`usr-admin`**, matching `src/data/seed/nestraSeed.ts:245`) in `FLOW F` and `FLOW L`.
- Resolved desktop/laptop header horizontal overflow (`1024×768`, `1280×800`, intermittent `1366×768`/`1440×900`): moved inline `<nav>` in `Header.tsx` from `lg:flex` → `xl:flex` (`1280px`), drawer to `xl:hidden`, added `min-w-0 overflow-x-auto no-scrollbar`, tightened `xl` spacing/typography, widened header container to `max-w-[1360px]`, and hid `DemoAccountSwitcher` role text below `2xl` (`hidden 2xl:inline`).
- Hardened mobile `RentalJourneyPage.tsx` pipeline cards (`w-full max-w-full min-w-0`, wrappable stage badge) addressing live iOS Safari overflow screenshot, and added `min-w-0` safety on `GroupRentalPage.tsx` add-member grid and right column.
- Eliminated React.lazy `<Suspense>` skeleton race (`innerText() === ""` on `aria-busy="true"` fallbacks) by adding `waitForRouteReady()` in `tests/e2e/helpers.ts` and adopting it across all 4 E2E spec files.
- Added semantic `data-testid` / `data-status` readiness hooks on `AdminPortalPage` (`admin-readiness-center`, `status-nestra-pro=MOCK`, `status-commercial-mode=DISABLED`, `status-payment-mode=DISABLED`, `status-data-mode=DEMO_LOCAL`, `status-seo-indexing=DISABLED`), `BrokerPortalPage`, `OwnerPortalPage`, `LivingServicesPage`, and `GroupRentalPage` cost splitter.
- Upgraded `FLOW A` (Save → reload `/da-luu` → Remove → 2-item Compare `#compare-modal-title` → AI query `/100`), `FLOW K` (real quote modal open), `FLOW L` (semantic safety flags), and `FLOW N` (real 2-item Compare modal + live VND recalculation & exact-sum check).
- Added structured `collectOverflowDiagnostics()` writing `test-results/overflow-diagnostics.json` across all 10 viewports (+ desktop `/ban-do` and `/hanh-trinh-thue` re-checks) and added it to `.github/workflows/ci.yml` artifact upload (`retention-days: 7`).
- Added unit/regression tests `#313`–`#316` (**`316/316`** passing); measured `dist/assets/` at `6,140.8 KB` raw / `1,394.8 KB` gzip (`77` files); added/updated all 11 Mega 21 deliverables including `MEGA_21_EXECUTION_REPORT.md`, `E2E_ROOT_CAUSE_REPORT.md`, and `OVERFLOW_DIAGNOSTICS.md`.

## 3.1.0-beta.1 (Mega 20 — Browser E2E Recovery, Compact Mobile UI & CI Stabilization, Unreleased to Live)
- Fixed deterministic E2E footer version mismatch (`3.0.0-beta.1` → `3.1.0-beta.1`) in `tests/e2e/nestra-beta.spec.ts` and replaced hardcoded backup filename with dynamic ``BRAND.version`` in `src/contexts/AppStoreContext.tsx`.
- Stabilized Playwright specs and helpers (`nestra-beta.spec.ts`, `helpers.ts`, `flows-a-to-f.spec.ts`, `flows-g-to-h.spec.ts`, `flows-i-to-o.spec.ts`): replaced `networkidle` with `domcontentloaded` + explicit waits, expanded `VIEWPORTS` from 6 to **10 widths** (`320`–`1920px`, `144` configured executions), cleared SW caches on reset, and filtered external map-tile/WebSocket console noise.
- Optimized Playwright artifacts in `playwright.config.ts` (`trace: 'on-first-retry'`, `video: 'off'`, `screenshot: 'only-on-failure'`) and narrowed `.github/workflows/ci.yml` upload (`playwright-report/`, `results.json`, `playwright-run.log`) with `retention-days: 7`.
- Fixed mobile horizontal overflow in `RentalJourneyPage.tsx` (`min-w-0 overflow-hidden`, root cause of `FLOW O` and iOS Safari clipping) and iPhone Safari flex input height collapse in `NestraAIPage.tsx` (`w-full sm:flex-1 h-11 sm:h-12 shrink-0 sm:shrink`) — zero global `overflow-x: hidden` hacks.
- Compacted mobile UI across 12+ views based on real iPhone Safari screenshots: added `.no-scrollbar` utility in `src/index.css`; single-line scrollable filter/tab strips in `LivingServicesPage`, `RoommateMarketplacePage`, `OffersPage`, `TourPlannerV15Page`, `RentalPassportPage`, `MoveInChecklistPage`, `RentalRequestsPage`, `GroupRentalPage`, and `AdminPortalPage`; added Vietnamese `LIFESTYLE_TAG_LABELS` replacing raw enum badges; switched `TenantPortalPage` KPI grid to `grid-cols-2 lg:grid-cols-4`; repositioned `SmartMapPage` mobile notice to `bottom-3 left-2.5 sm:hidden`; slimmed `Header`, `MobileBottomNav`, and Beta banner.
- Added unit/regression tests `#311`–`#312` (`312/312` passing); measured `dist/assets/` at `6,138.2 KB` raw / `1,394.2 KB` gzip across 77 files.
- Added/updated `E2E_FAILURE_MATRIX.md`, `RESPONSIVE_AUDIT_REPORT.md`, `PERFORMANCE_AUDIT_REPORT.md`, `MEGA_20_EXECUTION_REPORT.md`, `BROWSER_TEST_REPORT.md`, `RELEASE_GATE_EVIDENCE.md`, `NESTRA_RELEASE_STATUS.md`, and `OWNER_ACTIONS.md`.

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
