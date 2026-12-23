# NESTRA — Release Status (Mega 21)

- **Version**: **`3.1.0-beta.1`** (**HELD** — no bump until V3.2 gate clears)
- **Official Domain**: `https://nestra.asia`
- **Fallback Domain**: `https://nestra-jet-eight.vercel.app`
- **Repository**: `https://github.com/taminhnghia/NESTRA.git`
- **Baseline Commit**: `1e54e23f71f6b695fa7659926891d57b2e301707`
- **Last Verified External CI**: Run **`51299646248`** (`QUALITY_CHECK`: SUCCESS, `BUILD_CHECK`: SUCCESS, `VERCEL`: SUCCESS, `BROWSER_E2E`: **FAIL** — `116/144` pass, `21` fail, `7` flaky)

## Mode & Safety Flags (Unchanged)
- `VITE_APP_ENV=BETA`
- `VITE_DATA_MODE=DEMO_LOCAL`
- `VITE_AUTH_MODE=DEMO`
- `VITE_PAYMENT_MODE=DISABLED` / `PAYMENT_MODE=DISABLED`
- `REAL_PAYMENT_ENABLED=false`
- `COMMERCIAL_ENABLED=false` / `VITE_COMMERCIAL_MODE=DISABLED`
- `VITE_ALLOW_INDEXING=false`
- `VITE_MAP_PROVIDER=OPENFREEMAP` (MapLibre + OpenFreeMap + Leaflet fallback intact)
- `VITE_NESTRA_PRO_MODE=MOCK` (NESTRA Pro repo untouched)

## Local Verification (Mega 21)
- `tsc --noEmit`: **PASS**
- Serverless API NodeNext `tsc`: **PASS** (`API_TSC_OK`)
- Vite production build: **PASS** (`6,140.8 KB` raw / `1,394.8 KB` gzip, `77` files)
- Unit/security tests: **`316/316` PASS**
- Secret & artifact hygiene: **PASS**
- Local Chromium E2E: **`BLOCKED`** (no browser binary in sandbox)
- Live domain probes: **`NOT_TESTED`** (no external network in sandbox)

## Next Gate to V3.2 Stable Beta
1. Push Mega 21 changes to GitHub (`main`).
2. Confirm **two consecutive clean** `BROWSER_E2E` runs (`0 failed`, `0 flaky`) and inspect `test-results/overflow-diagnostics.json`.
3. Verify live `https://nestra.asia` (`/hanh-trinh-thue` mobile card fit, `/api/health`, `/api/payment/health`).
