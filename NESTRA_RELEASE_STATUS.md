# NESTRA — Release Status (Mega 21.1 Final Stabilization)

- **Version**: **`3.1.0-beta.1`** (**HELD** — do NOT bump until Gate A passes two consecutive clean GitHub Actions `BROWSER_E2E` runs + live Vercel verification)
- **Official Domain**: `https://nestra.asia`
- **Fallback Domain**: `https://nestra-jet-eight.vercel.app`
- **Repository**: `https://github.com/taminhnghia/NESTRA.git`
- **Baseline Commit**: `32d393d8377fd86ff97f424ca45135fb3e0b0171`
- **Prior Verified CI Failures**:
  - Mega 20 Run **`51299646248`** / Job **`158471583906`**: `BROWSER_E2E` FAIL (`144` total · `116` passed · `21` failed · `7` flaky).
  - Mega 21 Run **`51305880885`** / Job **`158492305008`**: `QUALITY_CHECK` FAIL at `tests/businessRules.test.ts:6400` (**Test 289**: missing `` `MOCK` `` and `auto-lock on debt` statements in this file — **FIXED in Mega 21.1**).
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
| Test 289 blocker fix (`MOCK` + `auto-lock on debt`) | **VERIFIED_PASS** | Restored above + verified against runtime source + guarded by Test `317` |
| `QUALITY_CHECK` local (Node `v22.24.0`, Bun `1.4.5`) | **VERIFIED_PASS** | `tsc --noEmit` exit `0`, `API_TSC_OK`, **`318/318`** tests passing (Test `289` + `317`–`318`), Playwright **`147`** tests parsed |
| `BUILD_CHECK` local (Vite + hygiene + secret scan) | **VERIFIED_PASS** | `compile_applet` PASS, `HYGIENE_AND_SECRET_SCAN_CLEAN` (`dist/assets/aistudio` absent, `sw.js` stamped) |
| Local Playwright Chromium E2E | **BLOCKED** | `/root/.cache/ms-playwright/b` is empty (no Chromium binary in sandbox) |
| External GitHub Actions CI (2 consecutive clean runs) | **PENDING_EXTERNAL_CI** | Push Mega 21.1 commit to `main` and verify Runs #1 and #2 |
| Live Vercel domains (`nestra.asia`, fallback) | **NOT_TESTED** | No external network access inside sandbox |
| Supabase Connected Mode / payOS Live | **NOT_TESTED** | Intentionally disabled (`DEMO_LOCAL` / `DISABLED`) pending owner setup |

## Exact Next Gate to V3.2 Stable Beta
1. Push Mega 21.1 commit to `https://github.com/taminhnghia/NESTRA.git` (`main`).
2. Confirm **two consecutive clean** GitHub Actions runs (`QUALITY_CHECK`, `BUILD_CHECK`, `BROWSER_E2E` all PASS, `0` failed, `0` flaky, `0` skipped).
3. Verify live `https://nestra.asia` and `https://nestra-jet-eight.vercel.app` (`/api/health`, `/api/payment/health`, mobile `/hanh-trinh-thue`).
4. Only after both CI runs and live checks pass, bump `package.json` from `3.1.0-beta.1` → `3.2.0-beta.1`.
