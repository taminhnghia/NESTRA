# NESTRA — Release Status (V3.2 Stable Beta Certification Audit)

- **Version**: **`3.1.0-beta.1`** (**HELD** — promote to `3.2.0-beta.1` after owner finishes live interactive browser/OAuth sign-off)
- **Official Domain**: `https://nestra.asia`
- **Fallback Domain**: `https://nestra-jet-eight.vercel.app`
- **Live Deployment ID**: **`dpl_DY85oWT6avAz48BKgSv8qHPpGnor`**
- **Repository**: `https://github.com/taminhnghia/NESTRA.git`
- **Verified Commits**: `cadd8acbb4543eec824a51681a818368d8dc6e83` (Run #1) · `fecac25416` (Run #2)
- **Verified External CI Run #1**: **`51332449165`** (`VERIFIED_PASS` — `320/320` unit, `147/147` Browser E2E, `0` failed, `0` flaky)
- **Verified External CI Run #2**: **`51337920860`** (`VERIFIED_PASS` — `QUALITY_CHECK`, `BUILD_CHECK`, `BROWSER_E2E` all `success`)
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
| External CI Run #2 (`51337920860`) | **VERIFIED_PASS** | `QUALITY_CHECK` (`158601511050`), `BUILD_CHECK` (`158601761604`), `BROWSER_E2E` (`158601957055`) all `success` on `fecac25416` |
| Dual Deployment & Account Master (`#322`–`#324`) | **VERIFIED_PASS** | `DEMO` / `OFFICIAL` isolation, server-side `DEMO` lock, 20-role Account Master, additive SQL `016`, `CloudAccountButton` single-provider auth (`324/324` local unit suite) |
| Live domains HTTP/API/headers/assets/SEO | **VERIFIED_PASS** | `dpl_DY85oWT6avAz48BKgSv8qHPpGnor` verified on both `nestra.asia` & fallback: `/api/health` 200, `/api/payment/health` 200 `DISABLED`, 14 routes 200, JS/CSS hash parity, `/assets/aistudio/` 404, `robots.txt` `Disallow: /`, `noindex, nofollow` |
| External `NESTRA-DEMO` (`demo.nestra.asia`), live browser & Google OAuth | **PENDING_VERIFICATION** | `serverSupabaseStatus: NOT_CONFIGURED` (missing `SUPABASE_SECRET_KEY`); `payosConfigStatus: CONFIG_PRESENT` safely disabled; see `OWNER_ACTIONS.md` |
| Local Playwright Chromium E2E | **BLOCKED** | `/root/.cache/ms-playwright/b` is empty |
