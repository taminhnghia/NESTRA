# NESTRA — Dual Deployment Certification Report (`OFFICIAL` & `/demo`)

- **Repository**: `https://github.com/taminhnghia/NESTRA.git`
- **Baseline Commit**: `d7b8ae6a88880c998ca4790ee262c966f06bfa41`
- **Version Held**: **`3.1.0-beta.1`** *(NOT bumped to `3.2.0-beta.1` until external owner gates below pass)*
- **Date**: `2026-12-23`

## 1. Executive Status Matrix

| Gate | Scope | Status | Evidence |
|---|---|---|---|
| **Baseline CI (`51372439714`)** | `d7b8ae6a88` | **IN_PROGRESS (EXTERNAL)** | `QUALITY_CHECK` **SUCCESS**, `BUILD_CHECK` **SUCCESS**, `BROWSER_E2E` running |
| **Prior Verified CI (`51343949497`, `51337920860`, `51332449165`)** | `4c370860f4` / `fecac25416` / `cadd8acbb4` | **VERIFIED_PASS** | 3 consecutive clean green runs (147/147 E2E) |
| **Standalone `/demo` Separation** | `/demo` (`DEMO_LOCAL`) | **VERIFIED_PASS** | Independent `package.json`, `bun.lock`, `vite.config.ts`, `vercel.json`, `api/`, `public/`, `src/` |
| **Sync & Drift Detection** | `scripts/sync-demo-from-root.sh` + `scripts/check-demo-drift.ts` | **VERIFIED_PASS** | 225 shared files SHA-256 checked, 6 DEMO-locked overrides preserved, `ZERO_UNEXPECTED_DRIFT_OK` |
| **DEMO Isolation & Hostile Env Lockout** | `/demo` | **VERIFIED_PASS** | Tested under `OFFICIAL` + `CONNECTED_SUPABASE` + `LIVE` + `ALLOW_INDEXING=true`; stays locked to `NESTRA DEMO` / `DEMO_LOCAL` / `DISABLED` / `noindex, nofollow` / zero `supabase.co` CSP / zero `firebase-admin.ts` |
| **20/20 Canonical Account Role Fixtures** | `/demo/src/data/seed/` | **VERIFIED_PASS** | Added 7 missing fixtures (`roommate`, `receptionist`, `security_staff`, `housekeeping`, `service_provider`, `org_admin`, `moderator`); added `moderator` with minimal moderation-only permissions |
| **OFFICIAL Zero-Data Fail-Closed Startup** | `/` (`OFFICIAL`) | **VERIFIED_PASS** | 0 users/orgs/buildings/rooms/listings/contracts/invoices; purges stale demo browser cache; read-only `guest` placeholder; hides banner, Demo Center, and switcher |
| **Dual Health Endpoints (`api/health.ts`, `demo/api/health.ts`)** | `/` & `/demo` | **VERIFIED_PASS** | Report `deploymentProfile`, `dataMode`, `authReadiness`, `databaseReadiness`, `buildVersion`; zero secrets exposed; 405 on non-GET |
| **Dual CI Pipeline (`.github/workflows/ci.yml`)** | GitHub Actions | **IMPLEMENTED (AWAITING PUSH)** | 5 independent jobs: `QUALITY_CHECK`, `BUILD_CHECK` (OFFICIAL zero-data), `QUALITY_AND_BUILD_DEMO` (hostile env lockout), `BROWSER_E2E` (147 `/demo` scenarios), `BROWSER_SMOKE_OFFICIAL` |
| **SQL Migrations `016` & `017` Audit** | `supabase/migrations/` | **CODE_VERIFIED (NOT YET RUN ON PROD)** | Additive, idempotent, non-destructive; `017` requires existing verified `taminhnghia.com@gmail.com` (`email_confirmed_at IS NOT NULL`) — zero password/client bypass |
| **Unit & Security Regression Suite** | `tests/businessRules.test.ts` | **VERIFIED_PASS (326/326)** | Includes Test `#322`–`#326` covering isolation, 20-role fixtures, fail-closed startup, health endpoints, drift tooling |
| **Live `https://nestra.asia` Check** | Vercel `dpl_GJx5Gc1CbQZYpoYnMJnpTPB2YLPK` | **PARTIAL (MISSING `SUPABASE_SECRET_KEY`)** | `/api/health` 200, `/api/payment/health` 200 (`OFFICIAL`, `PAYMENT_MODE=DISABLED`, all 6 `flags.*` `false`, `serverSupabaseStatus: "NOT_CONFIGURED"` missing `SUPABASE_SECRET_KEY`) |
| **Live `https://demo.nestra.asia` & DNS** | External Vercel / DNS | **PENDING_OWNER_ACTION** | Separate `NESTRA-DEMO` Vercel project (`Root Directory = demo`) and DNS CNAME not yet created externally |
| **Real Supabase Auth / OAuth PKCE / Resend SMTP** | External Supabase / Google Cloud | **PENDING_OWNER_ACTION** | Code verified (`flowType: 'pkce'`, strict origin allowlist, default `seeker` role, safe logout); live interactive verification pending |

## 2. Safety & Governance Locks (Unchanged)
- `PAYMENT_MODE=DISABLED`
- `REAL_PAYMENT_ENABLED=false`
- `COMMERCIAL_ENABLED=false`
- `VITE_ALLOW_INDEXING=false` (`noindex, nofollow`, `Disallow: /`)
- `NESTRA_PRO_MODE=MOCK` (`IOT_MODE=DISABLED`, `CAMERA_MODE=DISABLED`; zero biometrics, fingerprint templates, smart-lock credentials, private cameras, or auto-lock on debt)
- MapLibre + OpenFreeMap + Leaflet fallback preserved intact

## 3. Release Decision (`3.1.0-beta.1` → `3.2.0-beta.1`)
- **Decision: HOLD at `3.1.0-beta.1`**.
- Promote to **`3.2.0-beta.1`** only after:
  1. New dual CI run passes all 5 jobs on GitHub Actions after pushing this commit.
  2. `NESTRA-DEMO` Vercel project (`Root Directory = demo`) and `demo.nestra.asia` DNS are live and verified.
  3. `SUPABASE_SECRET_KEY` is added on `NESTRA-OFFICIAL`, SQL `016` and `017` are executed on Supabase, and real Google OAuth PKCE + email verification + `taminhnghia.com@gmail.com` `super_admin` sign-in are confirmed in a real browser.
