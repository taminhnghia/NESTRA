# NESTRA — Mega 20 Execution Report

- **Project**: NESTRA (`nestra-platform`)
- **Version**: `3.1.0-beta.1` (**held** — version bump gated on passing CI `BROWSER_E2E` and live verification)
- **Domains**: Official `https://nestra.asia` · Fallback `https://nestra-jet-eight.vercel.app`
- **Target**: V3.2 Stable Beta readiness (pending live CI verification)
- **Safety Flags**: `VITE_DATA_MODE=DEMO_LOCAL`, `VITE_APP_ENV=BETA`, `VITE_COMMERCIAL_MODE=DISABLED`, `PAYMENT_MODE=DISABLED`, `REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false`, `VITE_ALLOW_INDEXING=false`, `NESTRA Pro=MOCK`.

## What Was Fixed in Mega 20

### 1. E2E & CI Recovery (Batches 01, 08, 09, 12)
- Fixed stale footer version assertion in `tests/e2e/nestra-beta.spec.ts` (`3.0.0-beta.1` → `3.1.0-beta.1`).
- Expanded responsive viewport tests in `tests/e2e/nestra-beta.spec.ts` from 6 to **10 widths** (`320, 360, 390, 414, 768, 1024, 1280, 1366, 1440, 1920`).
- Eliminated fragile `waitUntil: 'networkidle'` waits across `nestra-beta.spec.ts`, `helpers.ts`, `flows-a-to-f.spec.ts`, `flows-g-to-h.spec.ts`, and `flows-i-to-o.spec.ts`.
- Filtered external map tile/WebSocket noise (`tiles.openfreemap.org`, `tile.openstreetmap.org`, `WebSocket`, `ERR_NAME_NOT_RESOLVED`) without swallowing real app errors.
- Updated `resetBrowserStorage` to clear Service Worker runtime caches (`window.caches.delete`).
- Updated `src/contexts/AppStoreContext.tsx` backup export filename from hardcoded `v3.0.0-beta.1` to dynamic `BRAND.version`.
- Trimmed Playwright CI artifact bloat (`video: 'off'`, `trace: 'on-first-retry'`, `screenshot: 'only-on-failure'`, `retention-days: 7`, single report + JSON/log upload) and updated `BROWSER_E2E` job name to **Desktop, Tablet & Mobile**.

### 2. Mobile Overflow, Input Collapse & Compact Mobile UI (12 Real iPhone Screenshots)
- Fixed **P0 horizontal overflow** on `RentalJourneyPage.tsx` (`/hanh-trinh-thue`) by adding `min-w-0 overflow-hidden` on CSS Grid containers/cards.
- Fixed **P0 iPhone Safari input height collapse** on `NestraAIPage.tsx` (`/tim-bang-ai`) by replacing bare `flex-1` inside `flex-col` with `w-full sm:flex-1 h-11 sm:h-12 shrink-0 sm:shrink`.
- Compacted mobile UI across `LivingServicesPage`, `RoommateMarketplacePage` (also localized raw uppercase lifestyle tags), `OffersPage`, `TourPlannerV15Page`, `RentalPassportPage`, `MoveInChecklistPage`, `RentalRequestsPage`, `TenantPortalPage` (2-column KPI grid), `SmartMapPage` (compact toolbar + relocated mobile overlay notice), `GroupRentalPage`, `AdminPortalPage`, `Header`, `MobileBottomNav`, and the beta banner using `.no-scrollbar` single-line horizontal chip strips — no global `overflow-x: hidden` hacks.

## Verification Results (Executed in This Sandbox)
- `compile_applet` (`vite build`): **`PASS`**
- `lint_applet` (`tsc --noEmit`): **`PASS`** (0 errors)
- Serverless API `tsc --module NodeNext`: **`PASS`** (`API_TSC_OK`)
- Unit & security regression suite (`tests/businessRules.test.ts`): **`PASS`** (**`ALL 312 TESTS PASSED`**, exit `0`, including new tests `#311` and `#312`)
- Production `dist/assets/` (77 files): **`6,138.2 KB` raw / `1,394.2 KB` gzip** (`dist/assets/aistudio` absent, `dist/sw.js` stamped)
- Live Playwright Chromium (`BROWSER_E2E`): **`BLOCKED`** in sandbox (no Chromium binary) — must pass in GitHub Actions after push.
- Live GitHub Run #14 artifact download: **`BLOCKED`** (no `.git` / GitHub API access in sandbox).
- Supabase migration `015` / payOS live credentials: **`NOT_CONFIGURED`** (pending owner actions).
