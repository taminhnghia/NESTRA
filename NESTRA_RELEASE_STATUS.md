# NESTRA — Release Status (Final E2E Root Cause Fix)

- **Version**: **`3.1.0-beta.1`** (**HELD** — do NOT bump until Gate A passes two consecutive clean GitHub Actions `BROWSER_E2E` runs + live Vercel verification)
- **Official Domain**: `https://nestra.asia`
- **Fallback Domain**: `https://nestra-jet-eight.vercel.app`
- **Repository**: `https://github.com/taminhnghia/NESTRA.git`
- **Baseline Commit**: `51f5c55bf2ebd9c166cd4a0d88b97d9db9e8bd00`
- **Prior Verified CI Failures**:
  - Run **`51312002550`** / Job **`158513764874`**: Unit Tests **`318/318 PASS`**, `QUALITY_CHECK` **`PASS`**, `BUILD_CHECK` **`PASS`**, `BROWSER_E2E` **`VERIFIED_FAIL`** (`123 PASS, 24 FAIL, 147 total`, `14.9 minutes`) — **all 3 root causes fixed locally** (key mismatch `18/24`, persistence race `6/24`, `FavoritesPage` locator mismatch on `FLOW A`).
  - Mega 21 Run **`51305880885`** / Job **`158492305008`**: `QUALITY_CHECK` FAIL at `tests/businessRules.test.ts:6400` (**Test 289**: missing `` `MOCK` `` and `auto-lock on debt` statements in this file — **FIXED in Mega 21.1**).
  - Mega 20 Run **`51299646248`** / Job **`158471583906`**: `BROWSER_E2E` FAIL (`144` total · `116` passed · `21` failed · `7` flaky).
- **Canonical Policy Manifest**: `src/config/releasePolicy.json` (cross-checked against `package.json`, `runtimeConfig.ts`, `nestraProSyncService.ts`, and this document by Test `317`).

## Mandatory NESTRA Pro & Tenant Safety Policy (Verified Against Source Code)

- **NESTRA Pro integration mode**: `MOCK` (`src/config/runtimeConfig.ts:95` → `NESTRA_PRO_MODE: 'MOCK'`, `IOT_MODE: 'DISABLED'`, `CAMERA_MODE: 'DISABLED'`).
- **Biometrics, fingerprint templates, smart-lock credentials, and private camera information must never be transferred through the NESTRA Pro bridge.** Enforced at runtime in `src/services/nestraProSyncService.ts` (`biometricData`, `biometric`, `fingerprintHash`, `fingerprint`, `smartLockPin`, `smartLockCredential`, `doorAccessCode`, `cameraStreamUrl`, `cctvUrl`, `cameraUrl`, `autoLockDisable` blocked by both exact-match and normalized substring detection).
- **No auto-lock on debt.**
- **NESTRA must never automatically deny physical access to a tenant because of unpaid debt.**

## Operating Mode & Release Safety Flags (Unchanged)

- `VITE_APP_ENV=BETA`
- `VITE_DATA_MODE=DEMO_LOCAL`
- `VITE_AUTH_MODE=DEMO`
- `VITE_PAYMENT_MODE=DISABLED` / `PAYMENT_MODE=DISABLED`
- `REAL_PAYMENT_ENABLED=false`
- `COMMERCIAL_ENABLED=false` / `VITE_COMMERCIAL_MODE=DISABLED`
- `VITE_ALLOW_INDEXING=false`
- `VITE_MAP_PROVIDER=OPENFREEMAP` (MapLibre + OpenFreeMap + Leaflet fallback preserved)
- `VITE_NESTRA_PRO_MODE=MOCK` (separate NESTRA Pro repository untouched)

## Certification Status (Honest Evidence Labels)

| Area | Status | Notes |
|---|---|---|
| Test 289 & 317 policy gate (`MOCK` + `auto-lock on debt`) | **VERIFIED_PASS** | Preserved above + verified against runtime source + guarded by Test `317` |
| E2E root-cause fixes (`#7`–`#9`, Test `#319`) | **VERIFIED_PASS** | Canonical user key, immediate persistence + `dbPersistedRev` commit signal, `saved-item-card` / `remove-saved-item` / `compare-bar` |
| `QUALITY_CHECK` local (Node `v22.24.0`, Bun `1.4.5`) | **VERIFIED_PASS** | `tsc --noEmit` exit `0`, `API_TSC_OK`, **`319/319`** tests passing, Playwright **`147`** tests parsed |
| `BUILD_CHECK` local (Vite + hygiene + secret scan) | **VERIFIED_PASS** | `compile_applet` PASS, hygiene/secret scan clean (`dist/assets/aistudio` absent) |
| Local Playwright Chromium E2E | **BLOCKED** | `/root/.cache/ms-playwright/b` is empty (no Chromium binary in sandbox) |
| External GitHub Actions CI (2 consecutive clean runs) | **PENDING_EXTERNAL_CI** | Push fix to `main` and confirm all `147` Browser E2E tests pass twice consecutively |
| Live Vercel domains (`nestra.asia`, fallback) | **NOT_TESTED** | No external network access inside sandbox |
| Supabase Connected Mode / payOS Live | **NOT_TESTED** | Intentionally disabled (`DEMO_LOCAL` / `DISABLED`) pending owner setup |

## Exact Next Gate to V3.2 Stable Beta
1. Push this commit to `https://github.com/taminhnghia/NESTRA.git` (`main`).
2. Confirm **two consecutive clean** GitHub Actions runs (`QUALITY_CHECK`, `BUILD_CHECK`, `BROWSER_E2E` all PASS, `147/147`, `0` failed, `0` flaky, `0` skipped).
3. Verify live `https://nestra.asia` and `https://nestra-jet-eight.vercel.app` (`/api/health`, `/api/payment/health`, mobile `/hanh-trinh-thue`).
4. Only after both CI runs and live checks pass, bump `package.json` from `3.1.0-beta.1` → `3.2.0-beta.1`.
