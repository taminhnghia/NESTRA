# NESTRA — Final Stabilization Report (3.1.0-beta.1)

**Repository**: `https://github.com/taminhnghia/NESTRA.git`  
**Production Domain**: `https://nestra.asia/`  
**Fallback Domain**: `https://nestra-jet-eight.vercel.app/`  
**Baseline Commit**: `51f5c55bf2ebd9c166cd4a0d88b97d9db9e8bd00`  
**Failed CI Run**: **`51312002550`** · Job **`158513764874`** (`123 PASS, 24 FAIL, 147 total`, `14.9 minutes`)  
**Current Version**: **`3.1.0-beta.1`** (**HELD** — no bump before Gate A passes 2 consecutive clean CI runs + live checks)

## Final E2E Root Cause Fixes (24 / 24 Failures Addressed)

| Area | Root Cause | Implemented Fix | Unit / Build Status | Browser CI Status |
|---|---|---|---|---|
| **Demo Role Switching (`18/24`: `FLOW C, D, F, I, J, L` × 3)** | `AppStoreContext` listener & `tests/e2e/helpers.ts` used dead key `'nestra_demo_current_user_id'` while `storageRepository.ts` uses `'nestra_v2_current_user_id'` | Exported `UI_PREF_CURRENT_USER_KEY`, fixed listener + `DEMO_USER_STORAGE_KEY`, exposed `data-app-ready`/`data-current-user`, asserted switched user in `switchDemoRole` & all 6 role flows | **VERIFIED_PASS** (Test `#319`) | **PENDING_EXTERNAL_CI** |
| **Save/Compare Persistence Race (`6/24`: `FLOW A, N` × 3)** | 180ms debounced persist with no `pagehide` flush and unawaited async IndexedDB writes dropped mutations on navigation/reload | Added `persistStateNow` on Save/Compare/Remove mutations, `pagehide` flush, `data-db-rev`/`data-db-persisted-rev` commit signal, `waitForDbPersisted`, and `data-testid="compare-bar"` (`data-count`) | **VERIFIED_PASS** (Test `#319`) | **PENDING_EXTERNAL_CI** |
| **`/da-luu` Remove Button Locator (`FLOW A`)** | `FavoritesPage` labels remove `'Xóa'`/`'Remove'` while `FLOW A` looked for `'Bỏ lưu tin này'`/`'Remove from saved'` | Added `data-testid="saved-item-card"`, `data-listing-id`, `data-testid="remove-saved-item"` and updated `FLOW A` to verify persisted count + decrement | **VERIFIED_PASS** (Test `#319`) | **PENDING_EXTERNAL_CI** |
| **Prior Fixes Preserved (Mega 21 / 21.1)** | Test `289` (`MOCK` + `auto-lock on debt`), `usr-admin`, `waitForRouteReady()`, header/mobile overflow hardening, 11 responsive widths | All preserved intact; `releasePolicy.json` + Tests `289`, `313`–`318` unchanged | **VERIFIED_PASS** | **PENDING_EXTERNAL_CI** |
| **Local Quality & Build Pipeline** | Node `v22.24.0` / Bun `1.4.5` | TypeScript, NodeNext API check, lint, Vite build, hygiene/secret scan, `319/319` unit tests, Playwright `147` tests parsed | **VERIFIED_PASS** | — |
| **Local Chromium E2E** | Browser binary availability | `/root/.cache/ms-playwright/b` empty in sandbox | **BLOCKED** | — |
| **Live Production Probes** | Network access inside sandbox | External HTTPS unavailable inside sandbox | **NOT_TESTED** | — |

## Release Safety Confirmation
- `BETA`, `DEMO_LOCAL`, `DEMO`, `DISABLED`, `false`, `MOCK`, `VITE_ALLOW_INDEXING=false`, MapLibre + OpenFreeMap + Leaflet fallback all preserved.
- Zero new features added; zero external integrations activated (no Resend/SMTP/Supabase prod/payOS live).
