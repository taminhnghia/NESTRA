# NESTRA V3.2 — Stable Beta Certification Report

**Repository**: `https://github.com/taminhnghia/NESTRA.git`  
**Official Domain**: `https://nestra.asia/`  
**Fallback Domain**: `https://nestra-jet-eight.vercel.app/`  
**Verified Baseline Commit**: `cadd8acbb4543eec824a51681a818368d8dc6e83` (Run #1) · `fecac25416` (Run #2)  
**Verified External CI Run #1**: **`51332449165`** (`VERIFIED_PASS`)  
**Verified External CI Run #2**: **`51337920860`** (`VERIFIED_PASS` — all 3 jobs `success`: `QUALITY_CHECK`, `BUILD_CHECK`, `BROWSER_E2E`)  
**Live Deployment ID**: **`dpl_DY85oWT6avAz48BKgSv8qHPpGnor`** (`https://nestra.asia/` & `https://nestra-jet-eight.vercel.app/`)  
**Current Version**: **`3.1.0-beta.1`** (**HELD** — ready to bump to `3.2.0-beta.1` after owner completes live interactive browser/OAuth sign-off)

## Certification Matrix

| Certification Criterion | Status | Evidence / Notes |
|---|---|---|
| External CI Run #1 (Unit & Security Tests) | **VERIFIED_PASS** | Run **`51332449165`** (`cadd8acbb4`): **`320/320 PASS`** |
| External CI Run #1 (Browser E2E) | **VERIFIED_PASS** | Run **`51332449165`**: **`147/147 PASS`**, `0` failed, `0` flaky, `0` skipped |
| External CI Run #2 (Consecutive Verification) | **VERIFIED_PASS** | Run **`51337920860`** (`fecac25416`): `QUALITY_CHECK` (`158601511050`), `BUILD_CHECK` (`158601761604`), `BROWSER_E2E` (`158601957055`) all **`completed / success`** |
| TypeScript, Serverless API & Production Build | **VERIFIED_PASS** | Verified in both CI runs + local `tsc --noEmit`, `API_TSC_OK`, Vite build & secret scan clean |
| Responsive Viewports (11 widths, `320`–`1920px`) | **VERIFIED_PASS** | Verified in CI Runs #1 & #2; live `RentalJourneyPage-DhamM8zP.js` confirmed containing `w-full max-w-full min-w-0 overflow-hidden` |
| Owner vs. Direct Landlord RBAC (`FLOW C`, `FLOW I`) | **VERIFIED_PASS** | Passed across desktop, tablet, and mobile in CI Runs #1 & #2 |
| Vercel Deployment Build | **VERIFIED_PASS** | Live deployment **`dpl_DY85oWT6avAz48BKgSv8qHPpGnor`** serves both domains with identical JS/CSS hashes |
| Live HTTP Routes, Assets, Parity & Hygiene | **VERIFIED_PASS** | All 14 routes/assets HTTP `200` on both domains; `/assets/index-gZm7m0hx.js` & `/assets/index--avusQDK.css` match; live version `3.1.0-beta.1`; `/assets/aistudio/` HTTP `404` |
| Live API Health (`/api/health`, `/api/payment/health`) | **VERIFIED_PASS** | HTTP `200`, `status: "OK"` on both domains; `paymentMode: "DISABLED"`, `liveLinkCreationAllowed: false`, all 6 `flags.*: false` (`payosConfigStatus: "CONFIG_PRESENT"` safely disabled; `serverSupabaseStatus: "NOT_CONFIGURED"` missing `SUPABASE_SECRET_KEY`) |
| Live Security Headers, `robots.txt` & `noindex` | **VERIFIED_PASS** | CSP, `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`; `/robots.txt` `Disallow: /`; `<meta name="robots" content="noindex, nofollow" />` |
| Live Interactive Browser Console / Session / Logout | **PENDING_VERIFICATION** | Needs real interactive browser pass on both domains (`nestra.asia` & fallback) |
| Live Google OAuth Sign-In / Callback / Logout | **PENDING_VERIFICATION** | PKCE flow audited locally; live round-trip requires owner Supabase/Google console setup + `SUPABASE_SECRET_KEY` on Vercel |
| Local Sandbox Chromium E2E | **BLOCKED** | `/root/.cache/ms-playwright/b` empty (no Chromium binary inside sandbox) |
| Commercial / Real Payment / SEO Indexing | **VERIFIED_PASS** (Safely Disabled) | `DISABLED` / `false` / `MOCK` / `noindex, nofollow` + `Disallow: /` enforced |
| NESTRA Pro Safety & Tenant Access Policy | **VERIFIED_PASS** | `MOCK` mode; biometrics, fingerprint templates, smart-lock credentials, private camera access & auto-lock on debt strictly prohibited |

## Single Canonical Version Source Audit
- `package.json`: `"3.1.0-beta.1"`
- `src/config/releasePolicy.json`: `"3.1.0-beta.1"`
- `src/config/brand.ts` (`BRAND.version`): `'3.1.0-beta.1'` → feeds Footer, `AdminPortalPage`, `SupportCenterPage`, `runtimeConfig.ts`, and backup filenames
- `server.ts` (`/api/system/status`): `appVersion: '3.1.0-beta.1'` (dev-only Express route; returns HTTP `404` on Vercel serverless as expected)
- **Fixed in this audit**: `src/components/AdminV22Panel.tsx:511` previously rendered `{BRAND.version}-beta` (`3.1.0-beta.1-beta`); corrected to `{BRAND.version}` (`3.1.0-beta.1`, verified absent in live `/assets/index-gZm7m0hx.js`).
- Note: `api/health.ts` intentionally stays zero-dependency (`Test 297`) and returns `{ service: 'NESTRA', status: 'OK', timestamp }`.
- All version sources are cross-checked by regression test **`#321`**.

## Release Promotion Rule (`3.1.0-beta.1` → `3.2.0-beta.1`)
1. ~~Second consecutive clean GitHub Actions CI run~~ — **DONE** (Runs `51332449165` + `51337920860`).
2. ~~Live HTTP/API/header/asset/`robots.txt`/`noindex`/version verification on both domains~~ — **DONE** (`dpl_DY85oWT6avAz48BKgSv8qHPpGnor`).
3. Owner runs quick interactive real-browser check (console errors, session restore, logout, and Google OAuth when ready) and confirms bumping `3.1.0-beta.1` → `3.2.0-beta.1` across `package.json`, `src/config/releasePolicy.json`, `src/config/brand.ts`, and `server.ts` together (Test `#321` enforces synchronization).

