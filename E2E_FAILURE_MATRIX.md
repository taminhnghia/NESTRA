# NESTRA — E2E Failure Matrix (Mega 21.1)

**Verified CI Blocker (Run `51305880885`, Job `158492305008`)**: `QUALITY_CHECK` **VERIFIED_FAIL** at `tests/businessRules.test.ts:6400` (**Test 289** — exit `1`). **FIXED in Mega 21.1.**  
**Prior Browser CI Baseline (Run `51299646248`, Job `158471583906`)**: `BROWSER_E2E` **VERIFIED_FAIL** (`144` total · `116` passed · `21` failed · `7` flaky).

| Item | Verified Baseline | Root Cause | Mega 21 / 21.1 Fix | Unit Check | Browser CI |
|---|---|---|---|---|---|
| **Test 289** (`NESTRA_RELEASE_STATUS.md`) | **VERIFIED_FAIL** (Run `51305880885`) | Mega 21 doc overwrite dropped `` `MOCK` `` and `auto-lock on debt` | Restored full mandatory NESTRA Pro policy + added `src/config/releasePolicy.json` + Test `317` | **VERIFIED_PASS** | `PENDING_EXTERNAL_CI` |
| **FLOW A** | **VERIFIED_FAIL** (Run `51299646248`) | Suspense skeleton race + empty `/so-sanh` modal | `waitForRouteReady()`, real Save/reload/Remove, 2-item Compare `#compare-modal-title`, AI query `/100` | **VERIFIED_PASS** (`#315`) | `PENDING_EXTERNAL_CI` |
| **FLOW B–E, G–H, M** | Guarded / race risk | Lazy Suspense loading race | `waitForRouteReady()` before/after navigation & reload | **VERIFIED_PASS** (`#315`) | `PENDING_EXTERNAL_CI` |
| **FLOW F** | **VERIFIED_FAIL** / guard | Non-existent `'usr-admin-1'` (real ID is `'usr-admin'`) | Updated to `'usr-admin'` + `data-testid="status-app-version"` | **VERIFIED_PASS** (`#314`, `#315`) | `PENDING_EXTERNAL_CI` |
| **FLOW I** | **VERIFIED_FAIL** | Suspense skeleton race | `waitForRouteReady` with `testId: 'owner-portal'` | **VERIFIED_PASS** (`#314`, `#315`) | `PENDING_EXTERNAL_CI` |
| **FLOW J** | **VERIFIED_FAIL** (`Received: 0`) | `main` visible on empty `aria-busy="true"` skeleton | `waitForRouteReady` waits for `[aria-busy="true"]` count === `0` + `broker-portal` | **VERIFIED_PASS** (`#314`, `#315`) | `PENDING_EXTERNAL_CI` |
| **FLOW K** | **VERIFIED_FAIL** | Skeleton race + ignored `isEnabled()` | `waitForRouteReady` on `living-services-page` + opens real quote form | **VERIFIED_PASS** (`#314`, `#315`) | `PENDING_EXTERNAL_CI` |
| **FLOW L** | **VERIFIED_FAIL** | Non-existent `'usr-admin-1'` + missing semantic attrs | Fixed to `'usr-admin'`; asserts `data-status` for `MOCK`, `DISABLED`, `DEMO_LOCAL` | **VERIFIED_PASS** (`#314`, `#315`) | `PENDING_EXTERNAL_CI` |
| **FLOW N** | **VERIFIED_FAIL** | Empty `/so-sanh` modal + missing `min-w-0` / splitter interaction | Real 2-item Compare dialog + live VND Group Splitter recalculation & `data-exact="true"` | **VERIFIED_PASS** (`#314`, `#315`) | `PENDING_EXTERNAL_CI` |
| **FLOW O** | Guarded + live Safari overflow | `RentalJourneyPage` pipeline cards overflowed on iOS Safari | Hardened `w-full max-w-full min-w-0` + wrappable badge + `collectOverflowDiagnostics()` | **VERIFIED_PASS** (`#313`) | `PENDING_EXTERNAL_CI` |
| **Viewports `1024`, `1280`, `1366`, `1440`** | **VERIFIED_FAIL** / flaky | `Header.tsx` inline `<nav>` at `lg:` + switcher label (~120px) | Inline `<nav>` moved to `xl:flex`, drawer `xl:hidden`, label `hidden 2xl:inline`, `max-w-[1360px]` | **VERIFIED_PASS** (`#313`) | `PENDING_EXTERNAL_CI` |
| **Viewport `375×812`** | Added in Mega 21.1 | Missing from prior 10-width list | Added `iphone-375` (`11` widths total) | **VERIFIED_PASS** (`#318`) | `PENDING_EXTERNAL_CI` |
