# NESTRA — MEGA 21 Execution Report

**Project**: NESTRA (`nestra-platform`)  
**Current Version**: `3.1.0-beta.1` (**HELD** — no bump until Gate A passes two consecutive clean CI E2E runs + live Vercel verification)  
**Baseline Commit**: `1e54e23f71f6b695fa7659926891d57b2e301707`  
**Verified External CI Baseline**: GitHub Actions Run **`51299646248`**, Job **`158471583906`** (`144` total / `116` passed / `21` failed / `7` flaky, exit code `1`)  
**Safety Posture**: `VITE_APP_ENV=BETA`, `VITE_DATA_MODE=DEMO_LOCAL`, `VITE_COMMERCIAL_MODE=DISABLED`, `PAYMENT_MODE=DISABLED`, `REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false`, `VITE_ALLOW_INDEXING=false`, `NESTRA Pro=MOCK`

## 1. Executive Summary
Mega 21 performed targeted root-cause recovery for the verified Mega 20 CI browser failures (21 failed / 7 flaky across 144 executions) plus one additional real mobile overflow screenshot (`RentalJourneyPage` pipeline cards on iOS Safari).

All code fixes, semantic test hooks, E2E synchronization upgrades, structured overflow diagnostics, and regression unit tests are complete and locally verified via TypeScript (`tsc --noEmit`), NodeNext serverless check, production Vite build, secret hygiene scan, and `316/316` passing unit/security tests.

## 2. Root Causes Discovered & Fixed

1. **Non-existent Admin Demo User ID (`usr-admin-1` vs `usr-admin`) — `PRODUCT_BUG` / `TEST_FIXTURE_BUG`**
   - Seeded admin account in `src/data/seed/nestraSeed.ts:245` is **`usr-admin`**, NOT `usr-admin-1`.
   - Both `FLOW F` (`tests/e2e/flows-a-to-f.spec.ts`) and `FLOW L` (`tests/e2e/flows-i-to-o.spec.ts`) called `switchDemoRole(page, 'usr-admin-1')`, causing `/admin` to deny access under the role guard.
   - **Fix**: Updated both specs to `'usr-admin'` and added regression guard `#315`.

2. **Desktop/Laptop Header Horizontal Overflow (`1024×768`, `1280×800`, intermittent `1366×768` / `1440×900`) — `RESPONSIVE_OVERFLOW` (`PRODUCT_BUG`)**
   - `Header.tsx` showed 7–9 `whitespace-nowrap shrink-0` nav links starting at `lg:` (`1024px`), alongside `BrandLogo` + Zone 3 icons + `DemoAccountSwitcher` role text (`hidden lg:inline`, ~120px) + Post Listing CTA (~1,220–1,340px total).
   - **Fix**: Moved inline `<nav>` breakpoint from `lg:flex` → **`xl:flex`** (`1280px`), moved hamburger/drawer from `lg:hidden` → **`xl:hidden`**, tightened `xl` nav spacing (`text-[13px] 2xl:text-[14px]`, `gap-2.5 2xl:gap-4`, `min-w-0 overflow-x-auto no-scrollbar`), tightened Zone 3 gaps (`gap-1.5 2xl:gap-2`), widened container to `max-w-[1360px]`, and hid `DemoAccountSwitcher` role label below `2xl` (`hidden 2xl:inline`). Zero global `overflow-x: hidden` hacks.

3. **Mobile Pipeline Card Overflow & Group Splitter Grid Width — `RESPONSIVE_OVERFLOW` (`PRODUCT_BUG`)**
   - Confirmed in user iOS Safari screenshot on `nestra.asia/hanh-trinh-thue`: connected pipeline cards overflowed past their outer container.
   - **Fix**: Hardened `RentalJourneyPage.tsx` with `w-full max-w-full min-w-0` and wrappable stage badge (`max-w-full leading-tight whitespace-normal sm:whitespace-nowrap`). Hardened `GroupRentalPage.tsx` add-member `grid-cols-3` inputs and right column (`lg:col-span-7`) with `min-w-0 w-full`.

4. **React.lazy `<Suspense>` Skeleton Race (`FLOW J` `Expected > 80, Received: 0` & `FLOW A/I/K/L/N`) — `ASYNC_RENDERING` (`FLAKY_TEST`)**
   - Lazy routes render `aria-busy="true"` shimmer skeletons with zero text content (`innerText() === ""`). Specs checked `main` visible (true on skeleton) and immediately read `innerText()`.
   - **Fix**: Added `waitForRouteReady(page, opts)` in `tests/e2e/helpers.ts` waiting for `[aria-busy="true"]` count === 0 and non-empty `main` / optional `testId` / `heading`. Applied across all 4 E2E spec files.

5. **Weak / Empty-State Compare & Missing Semantic Portal Hooks — `STALE_TEST_EXPECTATION`**
   - On `/so-sanh`, `CompareModal.tsx` returns `null` when empty, so earlier tests matched footer text instead of real compare dialog behavior.
   - **Fix**: Added semantic `data-testid` / `data-status` hooks to `AdminPortalPage` (`admin-readiness-center`, `status-integration-table`, `status-app-version`, `status-data-mode`, `status-payment-mode`, `status-commercial-mode`, `status-seo-indexing`, `status-nestra-pro`), `BrokerPortalPage` (`broker-portal`), `OwnerPortalPage` (`owner-portal`), `LivingServicesPage` (`living-services-page`), and `GroupRentalPage` (`group-cost-splitter`, `group-split-rent`, `group-split-parking-toggle`, `group-split-total`, `group-split-exact`).
   - Upgraded `FLOW A` (Save → reload `/da-luu` → Remove → Compare 2 items → `#compare-modal-title` → AI query `/100`), `FLOW K` (open quote form), `FLOW L` (assert `data-status` safety flags), and `FLOW N` (real 2-item compare modal + live VND recalculation & exact-sum check).

6. **Structured Overflow Diagnostics & CI Artifact — `CI_ENVIRONMENT`**
   - Added `collectOverflowDiagnostics()` in `tests/e2e/helpers.ts` capturing exact offending selectors, bounding boxes, `scrollWidth`, `clientWidth`, computed `minWidth`/`display`, and parent tags to `test-results/overflow-diagnostics.json`.
   - Updated `.github/workflows/ci.yml` to upload `test-results/overflow-diagnostics.json` alongside HTML/JSON/log artifacts (`retention-days: 7`).

## 3. Verification Results (Honest Sandbox Evidence)

| Check | Status | Evidence |
|---|---|---|
| `tsc --noEmit` (`lint_applet`) | **PASS** | Exit 0, zero TypeScript errors |
| Production Vite build (`compile_applet`) | **PASS** | Build succeeded (`77` files, `6,140.8 KB` raw / `1,394.8 KB` gzip) |
| Serverless API NodeNext `tsc` | **PASS** | `API_TSC_OK` on `api/health.ts api/payment/*.ts` |
| Unit & security regression tests | **PASS** | **`316/316`** passing (`#313`–`#316` added for Mega 21) |
| Build hygiene (`dist/assets/aistudio`, `sw.js`, secrets) | **PASS** | `aistudio` absent, `sw.js` stamped, `SECRET_SCAN_CLEAN` |
| Local Playwright Chromium E2E | **BLOCKED** | No Chromium binary installed in sandbox container |
| External CI Run post-Mega 21 | **NOT_TESTED** | Pending push to GitHub Actions (requires 2 consecutive clean runs) |
| Live `nestra.asia` & fallback Vercel probes | **NOT_TESTED** | No external network access in sandbox |

## 4. Release Decision
- Version stays strictly **`3.1.0-beta.1`**.
- **Not certified for V3.2 Stable Beta yet** until GitHub Actions produces **two consecutive clean `BROWSER_E2E` runs** (`0 failed`, `0 flaky`) on the Mega 21 commit and live `nestra.asia` verification confirms fixes.
