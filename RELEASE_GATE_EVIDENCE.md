# NESTRA — Release Gate Evidence (V3.2 Certification Audit)

**Current Version**: **`3.1.0-beta.1`** (**HELD** — promote to `3.2.0-beta.1` after owner completes real-browser/OAuth acceptance)  
**Verified Commits**: `cadd8acbb4543eec824a51681a818368d8dc6e83` (Run #1) · `fecac25416` (Run #2)  
**Verified External CI Run #1**: **`51332449165`** (`320/320` unit PASS · `147/147` Browser E2E PASS · `0` failed · `0` flaky · Vercel PASS)  
**Verified External CI Run #2**: **`51337920860`** (`QUALITY_CHECK` `158601511050` · `BUILD_CHECK` `158601761604` · `BROWSER_E2E` `158601957055` — all `success`)  
**Live Deployment ID**: **`dpl_DY85oWT6avAz48BKgSv8qHPpGnor`**

## Release Gate Table

| Gate | Requirement | Status | Evidence |
|---|---|---|---|
| **Test 289 & 317 Policy Gate** | Explicit `` `MOCK` `` + `auto-lock on debt` + biometrics/fingerprint/smart-lock/camera/physical access policy | **VERIFIED_PASS** | Preserved in `NESTRA_RELEASE_STATUS.md` + `releasePolicy.json` + Test `317` |
| **External CI Run #1 (`51332449165`)** | `QUALITY_CHECK`, `BUILD_CHECK`, Vercel, `320/320` unit, `147/147` Browser E2E (`0` fail, `0` flaky) | **VERIFIED_PASS** | Verified external GitHub Actions Run `51332449165` on `cadd8acbb4543eec824a51681a818368d8dc6e83` |
| **External CI Run #2 (`51337920860`)** | Second consecutive clean GitHub Actions run (`QUALITY_CHECK`, `BUILD_CHECK`, `BROWSER_E2E`) | **VERIFIED_PASS** | All 3 jobs `completed / success` on commit `fecac25416` (`2026-12-23T12:58:02Z`–`13:03:06Z`) |
| **Version Sync & Migration Audit (`#321`)** | `package.json`, `releasePolicy.json`, `brand.ts`, `server.ts`, `AdminV22Panel.tsx` synchronized; migrations `001`–`015` intact; `noindex` active | **VERIFIED_PASS** | Test `#321` (`321/321` local unit suite) + live bundle version `3.1.0-beta.1` |
| **Local Build, Lint, API & Secret Scan** | `tsc --noEmit`, `API_TSC_OK`, Vite build, `dist/assets/aistudio` absent, OAuth/payment secret scan clean | **VERIFIED_PASS** | Executed after all edits; `/assets/aistudio/` HTTP `404` on live production |
| **Live HTTP / API / Assets / Headers** | `https://nestra.asia/` & `https://nestra-jet-eight.vercel.app/` (`/api/health` 200, `/api/payment/health` 200 `DISABLED`, 14 routes 200, asset parity, headers, `robots.txt` `Disallow: /`, `noindex, nofollow`) | **VERIFIED_PASS** | Deployment `dpl_DY85oWT6avAz48BKgSv8qHPpGnor` (`2026-12-23T13:20Z`–`13:25Z`); `serverSupabaseStatus: NOT_CONFIGURED` (missing `SUPABASE_SECRET_KEY`); `payosConfigStatus: CONFIG_PRESENT` safely disabled |
| **Live Interactive Browser Console / Session / Logout** | Real browser console errors, auth callback cleanup, session restoration, logout on both domains | **PENDING_VERIFICATION** | Needs manual browser pass by owner |
| **Live Google OAuth Round-Trip & Resend SMTP** | PKCE sign-in, callback, email verification, default role `seeker`, session restore, logout on `OFFICIAL` | **PENDING_VERIFICATION** | External OAuth/Supabase/Resend setup & `SUPABASE_SECRET_KEY` on Vercel required |
| **Dual Deployment Isolation (`#322`)** | `DEMO` vs `OFFICIAL` fail-closed resolver; `DEMO` hard-locks payment/email/flags server-side; `demo.nestra.asia` blocked from live payment origins | **VERIFIED_PASS** | Local unit test `#322` (`324/324` suite) |
| **20-Role Account Master & SQL 016 (`#323`)** | 20 canonical roles reconciled; privileged roles blocked from self-registration; additive idempotent `016_account_master_roles.sql` | **VERIFIED_PASS** | Local unit test `#323` (`324/324` suite) |
| **Auth Conflict & UI Demo Guards (`#324`)** | `CloudAccountButton` routes by `AUTH_MODE` (Supabase on `OFFICIAL`); `DemoAccountSwitcher`, `DemoCenterModal`, `Guards`, `Header`, `AppStoreContext` enforce `isDemoModeAllowed()` | **VERIFIED_PASS** | Local unit test `#324` (`324/324` suite) |
| **External `NESTRA-DEMO` Project & DNS (`demo.nestra.asia`)** | Separate Vercel project + DNS CNAME for `demo.nestra.asia` | **PENDING_VERIFICATION** | Owner action required (see `OWNER_ACTIONS.md` & `VERCEL_ENVIRONMENT_MATRIX.md`) |
| **Dual Deployment CI Run (`51372439714`, `d7b8ae6a`)** | 5-job workflow (`QUALITY_CHECK`, `BUILD_CHECK`, `QUALITY_AND_BUILD_DEMO`, `BROWSER_E2E`, `BROWSER_SMOKE_OFFICIAL`) | **IN_PROGRESS** | `QUALITY_CHECK` & `BUILD_CHECK` `success`; `BROWSER_E2E` was `in_progress` at last check (`2026-12-23T15:45:22Z`) |
| **Public Auth Gateway & Account Center 360 (`#327`)** | `/login`, `/register`, `/forgot-password`, `/auth/reset-password`, `/auth/callback`, `/onboarding` (9 activities), `/account/*`, 20-role application flow, Admin Accounts panel, SQL `018`, DEMO/OFFICIAL isolation | **VERIFIED_PASS (Code & Unit)** | Implemented in code & verified by local Test `#327`; push commit & run SQL `016`/`017`/`018` for live verification |
| **Live SQL `016`/`017`/`018` Execution on Supabase** | Apply additive migrations on `OFFICIAL` without resetting data | **PENDING_VERIFICATION** | Owner action required in Supabase SQL Editor |
| **Local Sandbox Chromium E2E** | Playwright Chromium inside container | **BLOCKED** | `/root/.cache/ms-playwright/b` empty |
| **Commercial / PayOS / SEO Indexing** | Kept disabled until launch approval | **VERIFIED_PASS** | `DISABLED` / `false` / `MOCK` / `noindex, nofollow` |


