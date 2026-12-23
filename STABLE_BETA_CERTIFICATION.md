# NESTRA V3.2 — Stable Beta Certification Report

**Repository**: `https://github.com/taminhnghia/NESTRA.git`  
**Official Domain**: `https://nestra.asia/`  
**Fallback Domain**: `https://nestra-jet-eight.vercel.app/`  
**Verified Baseline Commit**: `cadd8acbb4543eec824a51681a818368d8dc6e83`  
**Verified External CI Run #1**: **`51332449165`** (`VERIFIED_PASS`)  
**Current Version**: **`3.1.0-beta.1`** (**HELD** — do NOT bump to `3.2.0-beta.1` until Run #2 AND live verification of both domains pass)

## Certification Matrix

| Certification Criterion | Status | Evidence / Notes |
|---|---|---|
| External CI Run #1 (Unit & Security Tests) | **VERIFIED_PASS** | Run **`51332449165`**: **`320/320 PASS`** (local suite now **`321/321 PASS`** with Test `#321`) |
| External CI Run #1 (Browser E2E) | **VERIFIED_PASS** | Run **`51332449165`**: **`147/147 PASS`**, `0` failed, `0` flaky, `0` skipped |
| TypeScript, Serverless API & Production Build | **VERIFIED_PASS** | Run **`51332449165`** + local `tsc --noEmit`, `API_TSC_OK`, Vite build & secret scan clean |
| Responsive Viewports (11 widths, `320`–`1920px`) | **VERIFIED_PASS** | Run **`51332449165`**: all 11 widths × 3 projects passed |
| Owner vs. Direct Landlord RBAC (`FLOW C`, `FLOW I`) | **VERIFIED_PASS** | Resolved and passed in Run **`51332449165`** |
| Vercel Deployment Build | **VERIFIED_PASS** | Run **`51332449165`** Vercel deployment PASS |
| External CI Run #2 (Consecutive Verification) | **PENDING_VERIFICATION** | Re-run / push the same release candidate and confirm `321/321` unit + `147/147` Browser E2E PASS (`0` failed, `0` flaky) |
| Live Domain Checks (`nestra.asia` & fallback) | **PENDING_VERIFICATION** | No outbound network inside this sandbox; owner must run live checks listed in `CONNECTED_BETA_SETUP_GUIDE_VI.md` |
| Public Routes, Static Assets, Console Errors (Live) | **PENDING_VERIFICATION** | Verify `/`, `/ban-do`, `/hanh-trinh-thue`, `/nhom-tim-nha`, `/auth/callback` on both live domains |
| Live API Health (`/api/health`, `/api/payment/health`) | **PENDING_VERIFICATION** | Confirm HTTP `200`, `status: "OK"`, and safe `DISABLED` payment snapshot |
| Live Google OAuth Sign-In / Callback / Logout | **PENDING_VERIFICATION** | PKCE flow audited and preserved locally; live round-trip requires owner Supabase/Google console setup |
| Local Sandbox Chromium E2E | **BLOCKED** | `/root/.cache/ms-playwright/b` empty (no Chromium binary inside sandbox) |
| Commercial / Real Payment / SEO Indexing | **VERIFIED_PASS** (Safely Disabled) | `DISABLED` / `false` / `MOCK` / `noindex, nofollow` + `Disallow: /` enforced |
| NESTRA Pro Safety & Tenant Access Policy | **VERIFIED_PASS** | `MOCK` mode; biometrics, fingerprint templates, smart-lock credentials, private camera access & auto-lock on debt strictly prohibited |

## Single Canonical Version Source Audit
- `package.json`: `"3.1.0-beta.1"`
- `src/config/releasePolicy.json`: `"3.1.0-beta.1"`
- `src/config/brand.ts` (`BRAND.version`): `'3.1.0-beta.1'` → feeds Footer, `AdminPortalPage`, `SupportCenterPage`, `runtimeConfig.ts`, and backup filenames
- `server.ts` (`/api/system/status`): `appVersion: '3.1.0-beta.1'`
- **Fixed in this audit**: `src/components/AdminV22Panel.tsx:511` previously rendered `{BRAND.version}-beta` (`3.1.0-beta.1-beta`); corrected to `{BRAND.version}` (`3.1.0-beta.1`).
- Note: `api/health.ts` intentionally stays zero-dependency (`Test 297`) and returns `{ service: 'NESTRA', status: 'OK', timestamp }`; `/api/system/status` reports `appVersion`.
- All version sources are now cross-checked by regression test **`#321`**.

## Release Promotion Rule (`3.1.0-beta.1` → `3.2.0-beta.1`)
1. Run a **second consecutive clean** GitHub Actions CI run (`QUALITY_CHECK`, `BUILD_CHECK`, `BROWSER_E2E` `147/147`, `0` fail, `0` flaky).
2. Verify both live domains (`https://nestra.asia/` and `https://nestra-jet-eight.vercel.app/`).
3. Only after both gates are marked `VERIFIED_PASS`, update `3.1.0-beta.1` → `3.2.0-beta.1` across `package.json`, `src/config/releasePolicy.json`, `src/config/brand.ts`, and `server.ts` together (Test `#321` enforces synchronization).
