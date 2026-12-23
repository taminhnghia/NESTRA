# NESTRA — E2E Root Cause Report (Mega 21)

**Target CI Run**: GitHub Actions **`51299646248`** / Job **`158471583906`** (`21 failed`, `7 flaky`, `116 passed` / `144 total`)  
**Note on CI Artifacts**: Raw Playwright ZIP/HTML/JSON artifacts from GitHub Actions cannot be downloaded inside this sandbox (no `.git`, no GitHub token, no external network). Root causes below were established directly from the supplied failure summaries, real iOS Safari screenshots, and full source-code inspection.

## Root Cause #1 — Wrong Admin Demo User ID (`usr-admin-1` instead of `usr-admin`)
- **Affected**: `FLOW F`, `FLOW L`
- **Category**: `TEST_FIXTURE_BUG` (blocked access to `/admin`)
- **Evidence**:
  - `src/data/seed/nestraSeed.ts:245` defines `id: 'usr-admin'`.
  - `tests/e2e/flows-a-to-f.spec.ts:92` and `tests/e2e/flows-i-to-o.spec.ts:74` both passed `'usr-admin-1'`.
  - When `switchDemoRole` stored `'usr-admin-1'` into `nestra_demo_current_user_id`, the app fell back to a non-admin role, hiding `/admin` behind the RBAC guard.
- **Fix**: Replaced `'usr-admin-1'` with `'usr-admin'` in both specs; regression test `#315` blocks recurrence across all E2E spec files.

## Root Cause #2 — Lazy Route & `<Suspense>` Skeleton Race (`Received: 0`)
- **Affected**: `FLOW J` (explicit `Expected body content length > 80, Received: 0`), `FLOW A`, `FLOW I`, `FLOW K`, `FLOW L`, `FLOW N`
- **Category**: `ASYNC_RENDERING` / `ROUTE_READINESS`
- **Evidence**:
  - Routes in `src/App.tsx` use `React.lazy()` wrapped in `<Suspense fallback={<RouteLoadingSkeleton />}>`.
  - `MotionPrimitives.tsx` renders `[aria-busy="true"]` shimmer `<div>` elements with zero text content (`innerText() === ""`).
  - Playwright's `expect(page.locator('main')).toBeVisible()` resolved immediately while the empty skeleton was mounted, causing `innerText()` to return `""`.
- **Fix**: Implemented `waitForRouteReady(page, opts)` in `tests/e2e/helpers.ts` that waits for `[aria-busy="true"]` count === `0`, `main` text length threshold, and optional `testId` / `heading`. Applied to all 4 E2E specs.

## Root Cause #3 — Desktop/Laptop Header Horizontal Overflow (`1024px`–`1440px`)
- **Affected**: Responsive tests at `1024×768` (fail), `1280×800` (fail), `1366×768` (flaky), `1440×900` (flaky)
- **Category**: `RESPONSIVE_OVERFLOW` (`PRODUCT_BUG`)
- **Evidence**:
  - `Header.tsx` rendered `<nav className="hidden lg:flex items-center gap-4">` with 7–9 `whitespace-nowrap shrink-0` buttons starting at `1024px`.
  - `DemoAccountSwitcher.tsx` rendered `<span className="max-w-[120px] truncate hidden lg:inline">` adding ~120px at `1024px`–`1440px`.
  - Combined row width (~1,220–1,340px) exceeded `1024px` and `1280px`, and intermittently overflowed `1366px`/`1440px` depending on font metrics, English labels, and `owner`/`broker` role nav visibility.
- **Fix**:
  - Moved inline `<nav>` to `xl:flex` (`1280px`) and drawer button/panel to `xl:hidden`.
  - Added `min-w-0 overflow-x-auto no-scrollbar` to `<nav>` with tighter `xl` sizing (`text-[13px] 2xl:text-[14px]`, `gap-2.5 2xl:gap-4`).
  - Hid `DemoAccountSwitcher` role text below `2xl` (`hidden 2xl:inline`), freeing ~120px at `1280px` and `1366px`.
  - Tightened Zone 3 spacing (`gap-1.5 2xl:gap-2`) and widened header container (`max-w-[1360px]`).

## Root Cause #4 — Mobile Card & Grid Width Overflow
- **Affected**: `RentalJourneyPage` (confirmed via real iOS Safari screenshot on `nestra.asia/hanh-trinh-thue`), `GroupRentalPage`
- **Category**: `RESPONSIVE_OVERFLOW` (`PRODUCT_BUG`)
- **Evidence**:
  - Pipeline cards extended past the rounded white section container on narrow iOS Safari viewports when titles/badges were long inside CSS Grid + flex rows.
  - `GroupRentalPage.tsx` `grid-cols-3` add-member inputs and `lg:col-span-7` right column lacked `min-w-0`.
- **Fix**:
  - `RentalJourneyPage.tsx`: added `w-full max-w-full min-w-0` on root and pipeline cards; allowed stage badge to wrap safely on mobile (`max-w-full leading-tight whitespace-normal sm:whitespace-nowrap`).
  - `GroupRentalPage.tsx`: added `min-w-0 w-full` on grid inputs and `min-w-0` on `lg:col-span-7`.

## Root Cause #5 — Empty `/so-sanh` Modal & Missing Semantic Hooks
- **Affected**: `FLOW A`, `FLOW K`, `FLOW L`, `FLOW N`
- **Category**: `STALE_TEST_EXPECTATION`
- **Evidence**:
  - `CompareModal.tsx:41` returns `null` when `compareListingIds` is empty; navigating straight to `/so-sanh` without selecting listings previously passed only via footer text.
  - `AdminPortalPage.tsx` rendered readiness status rows without `data-testid`/`data-status`.
  - `FLOW K` called `actionButtons.first().isEnabled()` without `expect(...)`.
- **Fix**:
  - Added semantic `data-testid` / `data-status` hooks on `AdminPortalPage`, `BrokerPortalPage`, `OwnerPortalPage`, `LivingServicesPage`, and `GroupRentalPage`.
  - Upgraded `FLOW A`, `FLOW K`, `FLOW L`, and `FLOW N` to perform real user actions (Save/reload/Remove, 2-item Compare dialog, AI query `/100`, quote request form open, exact VND cost splitter recalculation, and `data-status` safety assertions).
