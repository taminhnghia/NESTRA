# NESTRA — Browser Test Report (V3.2 Certification)

**App Version**: `3.1.0-beta.1`  
**Verified Baseline Commit**: `cadd8acbb4543eec824a51681a818368d8dc6e83`  
**Verified External CI Run #1**: **`51332449165`** — **`VERIFIED_PASS`**:
- Unit & security tests: **`320/320 PASS`**
- Browser E2E: **`147/147 PASS`**
- Failed tests: **`0`**
- Flaky tests: **`0`**
- Skipped tests: **`0`**
- TypeScript: **PASS**
- Serverless validation: **PASS**
- Production build: **PASS**
- Vercel deployment: **PASS**
- All 11 responsive viewport widths (`320, 360, 375, 390, 414, 768, 1024, 1280, 1366, 1440, 1920`): **PASS**
- Previously failing `FLOW C` and `FLOW I` (Owner vs. Direct Landlord RBAC): **PASS** across `chromium-desktop`, `chromium-tablet`, and `chromium-mobile`.

**External CI Run #2 (`51337920860`, commit `fecac25416`)**: **`VERIFIED_PASS`** — all 3 jobs `completed / success` (`QUALITY_CHECK` `158601511050`, `BUILD_CHECK` `158601761604`, `BROWSER_E2E` `158601957055`, `2026-12-23T12:58:02Z`–`13:03:06Z`).  
**Live Deployment Asset Verification (`nestra.asia` & fallback, `dpl_DY85oWT6avAz48BKgSv8qHPpGnor`)**: **`VERIFIED_PASS`** (HTTP `200` on 14 routes/assets, identical JS/CSS hashes, `RentalJourneyPage-DhamM8zP.js` confirmed containing `w-full max-w-full min-w-0 overflow-hidden`).  
**Live Interactive Browser Console / Session / OAuth**: **`PENDING_VERIFICATION`** (requires real interactive browser pass by owner).  
**Local Sandbox Browser Status**: **`BLOCKED`** (`/root/.cache/ms-playwright/b` is empty — no Chromium binary installed in container).

## Prior CI Progression (Honest Audit Trail)
- Run `51299646248`: `116/144` pass, `21` fail, `7` flaky (`VERIFIED_FAIL`)
- Run `51305880885`: stopped at `QUALITY_CHECK` Test `289` (`VERIFIED_FAIL`)
- Run `51312002550`: `123/147` pass, `24` fail (`VERIFIED_FAIL`)
- Run `51323809724`: `141/147` pass, `6` fail (`FLOW C` & `FLOW I` × 3) (`VERIFIED_FAIL`)
- Run `51332449165`: **`147/147` pass, `0` fail, `0` flaky (`VERIFIED_PASS`)**
- **Run `51337920860`**: **`QUALITY_CHECK`, `BUILD_CHECK`, `BROWSER_E2E` all `success` (`VERIFIED_PASS` — 2nd consecutive clean run)**

