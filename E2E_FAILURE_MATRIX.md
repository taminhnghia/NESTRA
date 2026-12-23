# NESTRA — E2E Failure Matrix (Final E2E Root Cause Fix)

**Baseline Commit**: `51f5c55bf2ebd9c166cd4a0d88b97d9db9e8bd00`  
**Verified Failed CI Run**: **`51312002550`** · Job **`158513764874`**  
**URL**: `https://github.com/taminhnghia/NESTRA/actions/runs/51312002550/job/158513764874`  
**Actual CI Results on `51312002550`**: Unit Tests **`318/318 PASS`** · Quality Check **`PASS`** · Production Build **`PASS`** · Browser E2E **`123 PASS, 24 FAIL, 147 total`** (`14.9 minutes`)  
**Scope of Failures**: **8 flows × 3 browser projects** (`chromium-desktop`, `chromium-tablet`, `chromium-mobile`) = **24 failures**. All 11 responsive widths (`320`–`1920px`) and all 18 static routes passed in Run `51312002550`.

## Full 24-Failure Matrix (`51312002550` / `158513764874`)

| # | Test Name | Project / Viewport | Locator / Assertion | Expected State | Actual State | Root Cause | Implemented Fix | Status |
|---|---|---|---|---|---|---|---|---|
| 1 | `FLOW A` (Discovery, Save, Compare, AI Search, Journey) | `chromium-desktop` (`1440×900`) | `/da-luu` unsave button + `#compare-modal-title` | Saved item persisted + removable; `2/4` Compare dialog | 180ms debounced persist dropped on `page.goto`; `/da-luu` uses `'Xóa'`/`'Remove'` label, not `'Bỏ lưu tin này'` | RC #8 + RC #9 | `persistStateNow` + `pagehide` flush + `dbPersistedRev` wait; `saved-item-card` & `remove-saved-item`; `compare-bar` | **PENDING_EXTERNAL_CI** |
| 2 | `FLOW A` (Discovery, Save, Compare, AI Search, Journey) | `chromium-tablet` (`768×1024`) | `/da-luu` unsave button + `#compare-modal-title` | Saved item persisted + removable; `2/4` Compare dialog | Same as #1 | RC #8 + RC #9 | Same as #1 | **PENDING_EXTERNAL_CI** |
| 3 | `FLOW A` (Discovery, Save, Compare, AI Search, Journey) | `chromium-mobile` (`390×844`) | `/da-luu` unsave button + `#compare-modal-title` | Saved item persisted + removable; `2/4` Compare dialog | Same as #1 | RC #8 + RC #9 | Same as #1 | **PENDING_EXTERNAL_CI** |
| 4 | `FLOW C` (Owner workspace) | `chromium-desktop` (`1440×900`) | `getByTestId('owner-portal')` | User switched to `usr-owner-1` | Stuck as `usr-seeker-1` (`RoleGuard` blocked portal) | RC #7 | Canonical key `'nestra_v2_current_user_id'` + assert `data-current-user="usr-owner-1"` | **PENDING_EXTERNAL_CI** |
| 5 | `FLOW C` (Owner workspace) | `chromium-tablet` (`768×1024`) | `getByTestId('owner-portal')` | User switched to `usr-owner-1` | Stuck as `usr-seeker-1` | RC #7 | Same as #4 | **PENDING_EXTERNAL_CI** |
| 6 | `FLOW C` (Owner workspace) | `chromium-mobile` (`390×844`) | `getByTestId('owner-portal')` | User switched to `usr-owner-1` | Stuck as `usr-seeker-1` | RC #7 | Same as #4 | **PENDING_EXTERNAL_CI** |
| 7 | `FLOW D` (Broker workspace) | `chromium-desktop` (`1440×900`) | `getByTestId('broker-portal')` | User switched to `usr-broker-1` | Stuck as `usr-seeker-1` (`RoleGuard` blocked portal) | RC #7 | Canonical key `'nestra_v2_current_user_id'` + assert `data-current-user="usr-broker-1"` | **PENDING_EXTERNAL_CI** |
| 8 | `FLOW D` (Broker workspace) | `chromium-tablet` (`768×1024`) | `getByTestId('broker-portal')` | User switched to `usr-broker-1` | Stuck as `usr-seeker-1` | RC #7 | Same as #7 | **PENDING_EXTERNAL_CI** |
| 9 | `FLOW D` (Broker workspace) | `chromium-mobile` (`390×844`) | `getByTestId('broker-portal')` | User switched to `usr-broker-1` | Stuck as `usr-seeker-1` | RC #7 | Same as #7 | **PENDING_EXTERNAL_CI** |
| 10 | `FLOW F` (Admin version & readiness) | `chromium-desktop` (`1440×900`) | `getByTestId('admin-readiness-center')` | User switched to `usr-admin` | Stuck as `usr-seeker-1` (`RoleGuard` blocked `/admin`) | RC #7 | Canonical key `'nestra_v2_current_user_id'` + assert `data-current-user="usr-admin"` | **PENDING_EXTERNAL_CI** |
| 11 | `FLOW F` (Admin version & readiness) | `chromium-tablet` (`768×1024`) | `getByTestId('admin-readiness-center')` | User switched to `usr-admin` | Stuck as `usr-seeker-1` | RC #7 | Same as #10 | **PENDING_EXTERNAL_CI** |
| 12 | `FLOW F` (Admin version & readiness) | `chromium-mobile` (`390×844`) | `getByTestId('admin-readiness-center')` | User switched to `usr-admin` | Stuck as `usr-seeker-1` | RC #7 | Same as #10 | **PENDING_EXTERNAL_CI** |
| 13 | `FLOW I` (Owner/Host controls & `DEMO_LOCAL`) | `chromium-desktop` (`1440×900`) | `getByTestId('owner-portal')` | User switched to `usr-owner-1` | Stuck as `usr-seeker-1` | RC #7 | Canonical key `'nestra_v2_current_user_id'` + assert `data-current-user="usr-owner-1"` | **PENDING_EXTERNAL_CI** |
| 14 | `FLOW I` (Owner/Host controls & `DEMO_LOCAL`) | `chromium-tablet` (`768×1024`) | `getByTestId('owner-portal')` | User switched to `usr-owner-1` | Stuck as `usr-seeker-1` | RC #7 | Same as #13 | **PENDING_EXTERNAL_CI** |
| 15 | `FLOW I` (Owner/Host controls & `DEMO_LOCAL`) | `chromium-mobile` (`390×844`) | `getByTestId('owner-portal')` | User switched to `usr-owner-1` | Stuck as `usr-seeker-1` | RC #7 | Same as #13 | **PENDING_EXTERNAL_CI** |
| 16 | `FLOW J` (Broker controls & payout guard) | `chromium-desktop` (`1440×900`) | `getByTestId('broker-portal')` | User switched to `usr-broker-1` | Stuck as `usr-seeker-1` | RC #7 | Canonical key `'nestra_v2_current_user_id'` + assert `data-current-user="usr-broker-1"` | **PENDING_EXTERNAL_CI** |
| 17 | `FLOW J` (Broker controls & payout guard) | `chromium-tablet` (`768×1024`) | `getByTestId('broker-portal')` | User switched to `usr-broker-1` | Stuck as `usr-seeker-1` | RC #7 | Same as #16 | **PENDING_EXTERNAL_CI** |
| 18 | `FLOW J` (Broker controls & payout guard) | `chromium-mobile` (`390×844`) | `getByTestId('broker-portal')` | User switched to `usr-broker-1` | Stuck as `usr-seeker-1` | RC #7 | Same as #16 | **PENDING_EXTERNAL_CI** |
| 19 | `FLOW L` (Admin `MOCK`/disabled flags) | `chromium-desktop` (`1440×900`) | `getByTestId('admin-readiness-center')` | User switched to `usr-admin` | Stuck as `usr-seeker-1` | RC #7 | Canonical key `'nestra_v2_current_user_id'` + assert `data-current-user="usr-admin"` | **PENDING_EXTERNAL_CI** |
| 20 | `FLOW L` (Admin `MOCK`/disabled flags) | `chromium-tablet` (`768×1024`) | `getByTestId('admin-readiness-center')` | User switched to `usr-admin` | Stuck as `usr-seeker-1` | RC #7 | Same as #19 | **PENDING_EXTERNAL_CI** |
| 21 | `FLOW L` (Admin `MOCK`/disabled flags) | `chromium-mobile` (`390×844`) | `getByTestId('admin-readiness-center')` | User switched to `usr-admin` | Stuck as `usr-seeker-1` | RC #7 | Same as #19 | **PENDING_EXTERNAL_CI** |
| 22 | `FLOW N` (Cost compare + VND splitter) | `chromium-desktop` (`1440×900`) | `#compare-modal-title` | 2 items persisted → `2/4` Compare modal + VND costs | Debounced persist dropped `compareListingIds` on `page.goto('/so-sanh')` (`CompareModal` returned `null`) | RC #8 | `persistStateNow` + `compare-bar` `data-count="2"` + `waitForDbPersisted` + `2/4` assertion | **PENDING_EXTERNAL_CI** |
| 23 | `FLOW N` (Cost compare + VND splitter) | `chromium-tablet` (`768×1024`) | `#compare-modal-title` | 2 items persisted → `2/4` Compare modal + VND costs | Same as #22 | RC #8 | Same as #22 | **PENDING_EXTERNAL_CI** |
| 24 | `FLOW N` (Cost compare + VND splitter) | `chromium-mobile` (`390×844`) | `#compare-modal-title` | 2 items persisted → `2/4` Compare modal + VND costs | Same as #22 | RC #8 | Same as #22 | **PENDING_EXTERNAL_CI** |

- **Root Cause Breakdown**: `18 / 24` failures caused by RC #7 (`localStorage` key mismatch), `6 / 24` failures caused by RC #8 (180ms debounced persistence lost on navigation) + RC #9 (`FavoritesPage` remove button label mismatch on `FLOW A`).
- **Local Verification Status**: Unit/regression tests `VERIFIED_PASS` (**`319/319`**, Test `#319` locks down all three fixes); local Chromium E2E **`BLOCKED`** (no Chromium binary in sandbox).
- **Note**: Zero `test.skip`, zero `test.fixme`, zero deleted tests, zero weakened assertions.
