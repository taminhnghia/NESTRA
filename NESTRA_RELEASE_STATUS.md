# NESTRA — Release Status (V3.2 Stable Beta Certification Audit)

- **Version**: **`3.1.0-beta.1`** (**HELD** — promote to `3.2.0-beta.1` only after CI Run #2 + live verification of both domains pass)
- **Official Domain**: `https://nestra.asia`
- **Fallback Domain**: `https://nestra-jet-eight.vercel.app`
- **Repository**: `https://github.com/taminhnghia/NESTRA.git`
- **Verified Baseline Commit**: `cadd8acbb4543eec824a51681a818368d8dc6e83`
- **Verified External CI Run #1**: **`51332449165`** (`VERIFIED_PASS`)
  - Unit and security tests: **`320/320 PASS`** (local suite now **`321/321 PASS`** with Test `#321`)
  - Browser E2E: **`147/147 PASS`** (`0` failed, `0` flaky, `0` skipped)
  - TypeScript / Serverless / Production Build / Vercel deployment / Responsive checks: **PASS**
- **Canonical Policy Manifest**: `src/config/releasePolicy.json` (cross-checked by Tests `317` and `321`).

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
- `VITE_ALLOW_INDEXING=false` (`index.html` `noindex, nofollow` + `public/robots.txt` `Disallow: /`)
- `VITE_MAP_PROVIDER=OPENFREEMAP` (MapLibre + OpenFreeMap + Leaflet fallback preserved)
- `VITE_NESTRA_PRO_MODE=MOCK` (separate NESTRA Pro repository untouched)

## Certification Status (Honest Evidence Labels)

| Area | Status | Notes |
|---|---|---|
| Test 289 & 317 policy gate (`MOCK` + `auto-lock on debt`) | **VERIFIED_PASS** | Preserved above + verified against runtime source + guarded by Test `317` |
| External CI Run #1 (`51332449165`) | **VERIFIED_PASS** | `320/320` unit, `147/147` Browser E2E, `0` fail, `0` flaky, build & Vercel PASS |
| Version consistency & migration audit (Test `#321`) | **VERIFIED_PASS** | Fixed duplicate `-beta` in `AdminV22Panel.tsx`; `package.json`, `releasePolicy.json`, `brand.ts`, and `server.ts` aligned at `3.1.0-beta.1`; migrations `001`–`015` verified |
| Local Build, Lint & Secret Scan | **VERIFIED_PASS** | `compile_applet`, `tsc --noEmit`, `API_TSC_OK`, `321/321` unit tests, hygiene & OAuth secret scan clean |
| External CI Run #2 (same release candidate) | **PENDING_VERIFICATION** | Trigger / confirm second consecutive clean run on `main` |
| Live domains (`nestra.asia` & fallback) | **PENDING_VERIFICATION** | No outbound network in sandbox |
| Supabase Connected Mode & Google OAuth live | **PENDING_VERIFICATION** | Guide consolidated in `CONNECTED_BETA_SETUP_GUIDE_VI.md` |
| Local Playwright Chromium E2E | **BLOCKED** | `/root/.cache/ms-playwright/b` is empty |
