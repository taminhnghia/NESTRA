# NESTRA — Release Gate Evidence (V3.2 Certification Audit)

**Current Version**: **`3.1.0-beta.1`** (**HELD** — promote to `3.2.0` Stable ONLY after all live external gates & UAT pass)  
**Latest Reported Baseline**: Commit **`1337b672fefd187738f99256daae1b13540e2b38`** · GitHub Actions Run **`51584572539`** (`success`, reported baseline)  
**Prior Verified Commits**: `cadd8acbb4543eec824a51681a818368d8dc6e83` (Run `51332449165`) · `fecac25416` (Run `51337920860`)  
**Live Deployment ID (prior HTTP check)**: **`dpl_DY85oWT6avAz48BKgSv8qHPpGnor`** (`https://nestra.asia`, `https://nestra-jet-eight.vercel.app`)

## Release Gate Table

| Gate | Requirement | Status | Evidence |
|---|---|---|---|
| **Baseline CI Run (`51584572539`, `1337b672`)** | Reported clean GitHub Actions run on `1337b672fefd187738f99256daae1b13540e2b38` | **REPORTED_PASS (Re-run needed after this patch)** | Push this consolidated pass to confirm all 5 jobs stay green with `332/332` tests |
| **Test 289 & 317 Policy Gate** | Explicit `` `MOCK` `` + `auto-lock on debt` + biometrics/fingerprint/smart-lock/camera/physical access policy | **VERIFIED_PASS** | Preserved in `NESTRA_RELEASE_STATUS.md` + `releasePolicy.json` + Test `317` |
| **Prior External CI Runs (`51332449165`, `51337920860`)** | `QUALITY_CHECK`, `BUILD_CHECK`, Vercel, `320/320` unit, `147/147` Browser E2E (`0` fail, `0` flaky) | **VERIFIED_PASS** | Historical verified baseline runs on `cadd8acbb4` & `fecac25416` |
| **Version Sync & Migration Audit (`001`–`019`)** | `package.json`, `releasePolicy.json`, `brand.ts`, `server.ts`, `AdminV22Panel.tsx` synchronized at `3.1.0-beta.1`; migrations `001`–`019` audited | **VERIFIED_PASS (Code & SQL)** | Fixed real schema mismatch in `019_admin_org_review_and_audit.sql` (`operating_model`, `role_key`, `role_approved = true`) |
| **SQL Column Alignment & Zero-Data OFFICIAL Safety (`#332`)** | `supabaseRepository.ts` matches `001`/`002` columns (`platform_role`, `operating_model`, `kind`); `createUnifiedListing()` handles empty `state.buildings` cleanly; UUID validation on audit `.or()` filter | **VERIFIED_PASS (Code & Unit)** | Verified by Test `#332` (`332/332` local suite under both `DEMO` & `OFFICIAL` envs) |
| **Multi-Photo Upload & Avatar Upload (`#330`)** | Up to 6 room photos (`JPG/PNG/WebP/AVIF`, `≤5 MB`), drag-and-drop, cover pick, remove; Supabase Storage `listing-images`/`avatars` on `OFFICIAL`, compressed WebP preview on `DEMO` | **VERIFIED_PASS (Code & Unit)** | Test `#330` + `compile_applet` + `lint_applet` PASS |
| **Google One Tap ID-Token Auth (`#331`)** | GSI script + SHA-256 nonce + `signInWithIdToken` + FedCM prompt + PKCE fallback; root `vercel.json` CSP only; zero `CLIENT_SECRET` | **VERIFIED_PASS (Code & Unit)** | Test `#331` PASS; live activation requires public `VITE_GOOGLE_CLIENT_ID` on Vercel `NESTRA-OFFICIAL` |
| **Local Build, Lint, API & Drift Scan** | `tsc --noEmit`, `API_TSC_OK`, Vite root & `/demo` hostile-env builds, `check-demo-drift.ts --strict` | **VERIFIED_PASS** | Executed after all edits; zero unauthorized leaks into frozen `/demo` |
| **Standalone `/demo` Freeze (`demo/DEMO_FROZEN.json`)** | Freeze `/demo` at baseline `b4b0aa67`; zero `supabase.co`, `challenges.cloudflare.com`, `accounts.google.com`, `TurnstileWidget.tsx`, or `GoogleOneTap.tsx` | **VERIFIED_PASS (Local)** | `scripts/sync-demo-from-root.sh` locked; `check-demo-drift.ts --strict` PASS |
| **Dependency Security Audit (`bun audit --prod`)** | Production dependency vulnerability scan | **VERIFIED_PASS (Note: 1 Moderate Dev-Only)** | `0` critical, `0` high; `1` moderate dev-server advisory on transitive `esbuild <=0.24.2` (`GHSA-67mh-4wv8-2f99`, not bundled into Vercel production) |
| **Live Supabase SQL `016`–`019` & `SUPABASE_SECRET_KEY`** | Execute additive migrations on live DB without resetting data; set `SUPABASE_SECRET_KEY` on Vercel | **BLOCKED (Owner Action)** | External Supabase & Vercel dashboard access required |
| **Live Google OAuth PKCE, One Tap, Resend SMTP & Turnstile** | Configure provider secrets inside Supabase Dashboard, Resend DNS/SMTP, optional Turnstile & `VITE_GOOGLE_CLIENT_ID` | **BLOCKED (Owner Action)** | External credentials & live browser round-trip required |
| **External `NESTRA-DEMO` Vercel Project & DNS** | Separate Vercel project (`Root Directory = demo`) + CNAME `demo.nestra.asia` | **BLOCKED (Owner Action)** | External Vercel/DNS setup required |
| **Local Sandbox Chromium E2E** | Playwright Chromium inside this container | **BLOCKED** | `/root/.cache/ms-playwright/b` empty (external GitHub Actions `BROWSER_E2E` & `BROWSER_SMOKE_OFFICIAL` required) |
| **Commercial / PayOS / SEO Indexing / NESTRA-Pro** | Kept disabled until all gates pass & owner approves | **VERIFIED_PASS** | `DISABLED` / `false` / `MOCK` / `noindex, nofollow` (`NESTRA-Pro` untouched) |
| **Overall Production Launch Decision (`3.2.0` Stable)** | Promote `3.1.0-beta.1` → `3.2.0` Stable | **NO-GO (Hold at `3.1.0-beta.1`)** | Requires pushing this patch for CI rerun, applying `016`–`019` live, setting missing Vercel/Supabase/Resend/Turnstile keys, deploying `NESTRA-DEMO` DNS, and completing `LIVE_UAT_CHECKLIST.md` |


