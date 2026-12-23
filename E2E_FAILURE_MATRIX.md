# NESTRA — E2E Failure Matrix (Mega 21 Recovery)

**External Verified Baseline**: GitHub Actions Run **`51299646248`** · Job **`158471583906`**  
**URL**: `https://github.com/taminhnghia/NESTRA/actions/runs/51299646248/job/158471583906`  
**Result**: `144` total · `116` passed · **`21` failed** · **`7` flaky** (exit code `1`)  
*(Prior Mega 19 Run `51291411909`: `132` total · `106` passed · `26` failed.)*

## Failure Matrix & Mega 21 Disposition

| Flow / Viewport | CI Baseline (Run `51299646248`) | Classification | Exact Root Cause | Mega 21 Fix Applied | Local Unit Check | CI E2E Post-Fix |
|---|---|---|---|---|---|---|
| **FLOW A** (Discovery, Save, Compare, AI, Journey) | FAIL | `ASYNC_RENDERING` + `STALE_TEST_EXPECTATION` | Lazy Suspense skeleton returned empty `main` text; `/so-sanh` returned `null` modal when empty so test matched footer copy instead of real modal | Added `waitForRouteReady()`; real Save → `/da-luu` reload persistence → Remove; real 2-item Compare → `#compare-modal-title`; real AI query submit → `/100` match score | PASS (`#315`) | `NOT_TESTED` (pending CI) |
| **FLOW B** (Multi-room tour draft) | PASS / guard | `ASYNC_RENDERING` | Potential Suspense race on reload | Added `waitForRouteReady()` before & after reload | PASS (`#315`) | `NOT_TESTED` |
| **FLOW C** (Landlord/Owner workspace) | PASS / guard | `ASYNC_RENDERING` | Potential Suspense race switching to `/owner/dashboard` | Added `waitForRouteReady(..., { testId: 'owner-portal' })` | PASS (`#314`, `#315`) | `NOT_TESTED` |
| **FLOW D** (Broker workspace) | PASS / guard | `ASYNC_RENDERING` | Potential Suspense race on `/broker/dashboard` | Added `waitForRouteReady(..., { testId: 'broker-portal' })` | PASS (`#314`, `#315`) | `NOT_TESTED` |
| **FLOW E** (Group rental workspace) | PASS / guard | `ASYNC_RENDERING` | Potential Suspense race on `/nhom-tim-nha` | Added `waitForRouteReady()` | PASS (`#315`) | `NOT_TESTED` |
| **FLOW F** (Admin portal version) | FAIL / guard | `PRODUCT_BUG` / `TEST_FIXTURE_BUG` | Called `switchDemoRole('usr-admin-1')`, which does NOT exist (`nestraSeed.ts` uses **`usr-admin`**) | Fixed to `'usr-admin'`; added `data-testid="status-app-version"` and `waitForRouteReady` | PASS (`#314`, `#315`) | `NOT_TESTED` |
| **FLOW G–H** (Draft isolation & quota) | PASS / guard | `ASYNC_RENDERING` | Lazy route load timing | Added `waitForRouteReady()` | PASS (`#315`) | `NOT_TESTED` |
| **FLOW I** (Owner & Host scoped UI) | FAIL | `ASYNC_RENDERING` | Read `main.innerText()` while Suspense skeleton (`aria-busy="true"`) was mounted | Added `waitForRouteReady` with `testId: 'owner-portal'` & `minMainTextLength: 80` | PASS (`#314`, `#315`) | `NOT_TESTED` |
| **FLOW J** (Broker dashboard) | FAIL (`Received: 0`) | `ASYNC_RENDERING` | `expect(main).toBeVisible()` resolved on empty Suspense skeleton, returning `""` (length `0`) | Added `waitForRouteReady` waiting for `[aria-busy="true"]` count === `0` & `testId: 'broker-portal'` | PASS (`#314`, `#315`) | `NOT_TESTED` |
| **FLOW K** (Living services marketplace) | FAIL | `ASYNC_RENDERING` | Lazy skeleton race + weak assertion (`isEnabled()` return value ignored) | Added `waitForRouteReady` on `living-services-page`; clicks real quote request button and asserts form visible | PASS (`#314`, `#315`) | `NOT_TESTED` |
| **FLOW L** (Admin NESTRA Pro & safety flags) | FAIL | `PRODUCT_BUG` / `TEST_FIXTURE_BUG` + missing semantic attrs | Non-existent `'usr-admin-1'` caused guard denial; status rows lacked `data-testid`/`data-status` | Fixed ID to `'usr-admin'`; added `data-testid` & `data-status` for `MOCK`, `DISABLED`, `DEMO_LOCAL` | PASS (`#314`, `#315`) | `NOT_TESTED` |
| **FLOW M** (Mutation journal isolation) | PASS / guard | `ASYNC_RENDERING` | Reload timing | Added `waitForRouteReady()` after `goto` & `reload` | PASS (`#315`) | `NOT_TESTED` |
| **FLOW N** (Compare & Group VND split) | FAIL | `ASYNC_RENDERING` + `STALE_TEST_EXPECTATION` | Empty `/so-sanh` modal returned `null`; Group Splitter lacked interactive calculation test & `min-w-0` | Selects 2 listings → asserts `#compare-modal-title`; updates `group-split-rent` & verifies exact VND total + parking toggle `data-exact="true"` | PASS (`#314`, `#315`) | `NOT_TESTED` |
| **FLOW O** (Mobile 390×844 Rental Journey) | PASS / guard + live iOS bug | `RESPONSIVE_OVERFLOW` | Live iOS Safari screenshot showed pipeline cards overflowing right past outer container | Hardened `RentalJourneyPage.tsx` (`w-full max-w-full min-w-0`, wrappable badge); added `collectOverflowDiagnostics()` | PASS (`#313`) | `NOT_TESTED` |
| **Viewport `1024×768`** | FAIL | `RESPONSIVE_OVERFLOW` | `Header.tsx` showed 7–9 inline nav links at `lg:` (`1024px`) + `DemoAccountSwitcher` role label (`~120px`), totaling ~1,220–1,340px > 1024px | Moved inline nav to `xl:` (`1280px`), drawer to `xl:hidden`, switcher label to `hidden 2xl:inline` | PASS (`#313`) | `NOT_TESTED` |
| **Viewport `1280×800`** | FAIL | `RESPONSIVE_OVERFLOW` | 9 inline nav links + Zone 3 + switcher role label exceeded `1280px` | Tightened `xl` nav typography/gaps, hid switcher label `< 2xl`, widened header container to `max-w-[1360px]` | PASS (`#313`) | `NOT_TESTED` |
| **Viewport `1366×768`** | FLAKY | `RESPONSIVE_OVERFLOW` | Intermittent overflow with English labels / `owner`/`broker` roles / wider font metrics | Same header tightening + `min-w-0 overflow-x-auto no-scrollbar` on `<nav>` | PASS (`#313`) | `NOT_TESTED` |
| **Viewport `1440×900`** | FLAKY | `RESPONSIVE_OVERFLOW` | Same intermittent width pressure + missing diagnostic capture | Same header fix + re-check `/ban-do` and `/hanh-trinh-thue` with `collectOverflowDiagnostics()` | PASS (`#313`) | `NOT_TESTED` |
| **Viewports `320, 360, 390, 414, 768, 1920`** | Verified in config | `RESPONSIVE_OVERFLOW` guard | Must remain zero overflow | Verified in `nestra-beta.spec.ts` with `collectOverflowDiagnostics()` | PASS (`#311`, `#313`) | `NOT_TESTED` |

> **Honesty Note**: No test was skipped (`test.skip`), quarantined (`test.fixme`), deleted, or weakened. Local Chromium execution is `BLOCKED` in this sandbox; post-fix CI results remain `NOT_TESTED` until pushed to GitHub Actions.
