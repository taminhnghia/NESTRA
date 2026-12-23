# NESTRA — E2E & CI Root Cause Report (Final E2E Root Cause Fix)

**Baseline Commit**: `51f5c55bf2ebd9c166cd4a0d88b97d9db9e8bd00`  
**Failed CI Run**: **`51312002550`** · Job **`158513764874`** (`123 PASS, 24 FAIL, 147 total`, `14.9 minutes`)  
**Unit/Quality/Build on Run `51312002550`**: Unit Tests **`318/318 PASS`** · Quality Check **`PASS`** · Production Build **`PASS`**.

## Newly Identified & Fixed Root Causes (#7–#9 — Account for 24 / 24 Failures)

### Root Cause #7 — Wrong `localStorage` Key for Demo User Switching (`18 / 24` failures: `FLOW C, D, F, I, J, L` × 3 projects)
- **Category**: `AUTH_SESSION_KEY_MISMATCH`
- **Evidence**:
  - `src/repositories/storageRepository.ts:6` reads/writes **`'nestra_v2_current_user_id'`**.
  - `src/contexts/AppStoreContext.tsx` (cross-tab `storage` listener) and `tests/e2e/helpers.ts` (`DEMO_USER_STORAGE_KEY`) both used dead key **`'nestra_demo_current_user_id'`**.
- **Impact**: `switchDemoRole(page, 'usr-owner-1' | 'usr-broker-1' | 'usr-admin')` never switched the active user. Every Owner, Broker, and Admin test remained stuck as `usr-seeker-1` and was blocked by `<RoleGuard>`.
- **Fix**:
  1. Exported canonical `UI_PREF_CURRENT_USER_KEY = 'nestra_v2_current_user_id'` from `src/repositories/storageRepository.ts`.
  2. Replaced the dead listener key in `src/contexts/AppStoreContext.tsx` with `UI_PREF_CURRENT_USER_KEY` and exposed deterministic `data-app-ready`, `data-load-state`, `data-current-user`, `data-current-role`, `data-saved-count`, `data-compare-count`, `data-db-rev`, and `data-db-persisted-rev` attributes on `document.documentElement`.
  3. Updated `tests/e2e/helpers.ts` to use `'nestra_v2_current_user_id'`, clear both canonical and legacy keys during reset/switch, wait for `data-app-ready === 'true'` in `waitForRouteReady`, and wait for `data-current-user === expectedUserId` in `switchDemoRole`.
  4. Added explicit `toHaveAttribute('data-current-user', ...)` assertions in `FLOW C, D, F, I, J, L`.

### Root Cause #8 — 180ms Debounced Persistence Drops Save/Compare on Navigation/Reload (`6 / 24` failures: `FLOW A, N` × 3 projects)
- **Category**: `ASYNC_PERSISTENCE_RACE`
- **Evidence**:
  - `src/contexts/AppStoreContext.tsx` debounced all `db` writes by `180ms` with no `pagehide` flush and no immediate write on Save/Compare mutations.
  - Even after switching to immediate async IndexedDB writes (`persistStateNow`), calling `page.goto('/da-luu')` or `page.goto('/so-sanh')` immediately after a click can abort an in-flight `withSharedDbLock` → IndexedDB transaction, leaving `compareListingIds` empty (`[]`) so `CompareModal` returns `null` and `#compare-modal-title` never mounts.
- **Fix**:
  1. Added `persistStateNow(nextState)` (immediate `withSharedDbLock` + `savePersistedStateWithRevision`) and wired it into `toggleSaveListing`, `toggleCompareListing`, `clearCompareListings`, and `removeListingFromCollection`.
  2. Added a `pagehide` flush listener to the background persist effect.
  3. Added monotonic `data-db-rev` / `data-db-persisted-rev` DOM attributes and `waitForDbPersisted(page)` in `tests/e2e/helpers.ts`, invoked before full-document navigations in `FLOW A` and `FLOW N`.
  4. Added `data-testid="compare-bar"` and `data-count={db.compareListingIds.length}` on the floating Compare bar in `src/App.tsx`; updated `FLOW A` & `FLOW N` to click `compareButtons.first()` twice (avoiding the flipped `aria-label` trap) and assert `data-count="2"` + `#compare-modal-title` contains `2/4`.

### Root Cause #9 — Wrong Remove Button Locator on `/da-luu` (`FLOW A` secondary blocker)
- **Category**: `STALE_TEST_LOCATOR`
- **Evidence**: `src/components/FavoritesPage.tsx` labels the remove button `'Xóa'` / `'Remove'`, while `FLOW A` queried `/Bỏ lưu tin này|Remove from saved/i` (the `ListingCard` label on `/`).
- **Fix**:
  1. Added `data-testid="saved-item-card"`, `data-listing-id={listing.id}`, and `data-testid="remove-saved-item"` in `src/components/FavoritesPage.tsx`.
  2. Updated `FLOW A` to assert persisted `saved-item-card` count after reload, click `remove-saved-item`, and verify the card count decrements before calling `waitForDbPersisted(page)`.

## Prior Root Causes (#1–#6 — Fixed & Preserved)
1. **Wrong Admin Demo ID (`usr-admin-1` → `usr-admin`)** — `FLOW F`, `FLOW L` (`TEST_FIXTURE_BUG`).
2. **React.lazy `<Suspense>` Skeleton Race** — `waitForRouteReady()` (`ASYNC_RENDERING`).
3. **Desktop/Laptop Header Horizontal Overflow (`1024–1440px`)** — `Header.tsx` `xl:flex` (`RESPONSIVE_OVERFLOW`).
4. **Mobile Card & Grid Overflow** — `RentalJourneyPage` + `GroupRentalPage` `min-w-0` (`RESPONSIVE_OVERFLOW`).
5. **Empty `/so-sanh` Modal & Missing Semantic Hooks** — Portal `data-testid`/`data-status` hooks (`STALE_TEST_EXPECTATION`).
6. **Test 289 Doc Policy Regression (Run `51305880885`)** — Restored mandatory `NESTRA_RELEASE_STATUS.md` policy + `src/config/releasePolicy.json` + Test `317` (`DOC_POLICY_REGRESSION`).
