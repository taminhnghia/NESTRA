# NESTRA — Release Status (Final Patch: Owner & Host RBAC)

- **Version**: **`3.1.0-beta.1`** (**HELD** — do NOT bump until Gate A passes two consecutive clean GitHub Actions `BROWSER_E2E` runs + live Vercel verification)
- **Official Domain**: `https://nestra.asia`
- **Fallback Domain**: `https://nestra-jet-eight.vercel.app`
- **Repository**: `https://github.com/taminhnghia/NESTRA.git`
- **Baseline Commit**: `cc37ff1a7f2bf533da38b07032212d26c6260d8f`
- **Verified CI Runs**:
  - Run **`51323809724`** / Job **`158554064609`**: `QUALITY_CHECK` **PASS**, `BUILD_CHECK` **PASS**, Vercel **PASS**, `BROWSER_E2E` **`141 PASS, 6 FAIL, 147 total`** (only `FLOW C` & `FLOW I` × 3 failed due to Owner vs Landlord RBAC conflation — **fixed locally**).
  - Run **`51312002550`** / Job **`158513764874`**: `BROWSER_E2E` `123 PASS, 24 FAIL, 147 total` (18/24 resolved & verified PASS in `51323809724`).
  - Run **`51305880885`** / Job **`158492305008`**: Test `289` (`MOCK` + `auto-lock on debt`, fixed in Mega 21.1).
- **Canonical Policy Manifest**: `src/config/releasePolicy.json` (cross-checked by Test `317`).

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
| Owner vs Landlord/Host RBAC & Google OAuth guard (Test `#320`) | **VERIFIED_PASS** | Zero RBAC bypass; `FLOW C` & `FLOW I` aligned with real roles & data isolation; `CLIENT_SECRET` blocked in `VITE_*` |
| `QUALITY_CHECK` local | **VERIFIED_PASS** | `tsc --noEmit` exit `0`, `API_TSC_OK`, **`320/320`** tests passing, Playwright **`147`** tests parsed |
| `BUILD_CHECK` local | **VERIFIED_PASS** | `compile_applet` PASS, hygiene/secret scan clean |
| Local Playwright Chromium E2E | **BLOCKED** | `/root/.cache/ms-playwright/b` is empty |
| External GitHub Actions CI (`147/147` × 2 runs) | **PENDING_EXTERNAL_CI** | Push this patch to `main` and confirm 2 consecutive clean runs |
| Live Google OAuth & Vercel domains | **NOT_TESTED** | No external network access inside sandbox |
