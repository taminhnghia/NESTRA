# NESTRA — Rollback Runbook (`3.1.0-beta.1`)

> Consolidates `ROLLBACK_GUIDE.md` with dual-deployment (`OFFICIAL` + frozen `/demo`), Service Worker kill-switch, additive SQL `001`–`019`, and PayOS emergency disable procedures.

## 1. Vercel Instant Deployment Rollback (`OFFICIAL` & `DEMO`)
1. Open Vercel Dashboard → select project **`NESTRA-OFFICIAL`** (`nestra.asia`) or **`NESTRA-DEMO`** (`demo.nestra.asia`).
2. Open **Deployments** → locate the last verified green deployment.
3. Click **`…` → Promote to Production** (Instant Rollback).
4. Verify:
   - `GET /api/health` returns `200` with expected `deploymentProfile` (`OFFICIAL` or `DEMO`), `dataMode`, and `buildVersion`.
   - `GET /api/payment/health` returns `200` with `paymentMode: "DISABLED"` unless explicitly activated.
   - Core routes (`/`, `/tim-kiem`, `/ban-do`, `/doi-tac`, `/sw.js`) load cleanly without console errors.

## 2. Service Worker Emergency Kill-Switch
If any client serves stale cached chunks after a release:
1. Set `VITE_ENABLE_SW=false` in the affected Vercel project's Environment Variables and redeploy.
2. On next load, `src/App.tsx` automatically unregisters NESTRA's Service Worker cleanly without wiping IndexedDB or other apps.
3. Note: `/account`, `/tai-khoan`, `/onboarding`, `/login`, `/register`, `/forgot-password`, `/tenant`, `/admin`, `/owner`, `/host`, `/broker`, `/tin-nhan`, `/chat`, `/thong-bao`, `/ho-tro`, `/api/*`, and `/auth/*` are already excluded from caching in `public/sw.js`.

## 3. Standalone `/demo` Freeze & Isolated Recovery
- `/demo` is **FROZEN** at baseline `b4b0aa672e4b1a2956da525c53d07ed250eda350` (`demo/DEMO_FROZEN.json`).
- Rolling back `NESTRA-OFFICIAL` does **not** affect `NESTRA-DEMO`, and vice versa (separate Vercel projects & Root Directories).
- To reset local browser demo state during testing: use **Demo Center → Reset Demo Data** (requires confirmation). Never auto-wipe IndexedDB on runtime errors.

## 4. Database Rollback Safety (Supabase PostgreSQL `001`–`019`)
- Migrations `001`–`019` are strictly **additive and idempotent** (`IF NOT EXISTS`, `CREATE OR REPLACE`, `ON CONFLICT DO NOTHING`).
- **NEVER** execute `DROP TABLE`, `TRUNCATE`, or database resets against `NESTRA-OFFICIAL`.
- If a specific additive RPC/policy behaves unexpectedly after applying `018`/`019`:
  - Revert the offending function definition via `CREATE OR REPLACE FUNCTION ...` or `DROP POLICY IF EXISTS ...` followed by the prior policy in a forward-fix migration.
  - Only restore from a Supabase Point-in-Time / scheduled backup if data integrity is compromised (requires owner sign-off).

## 5. Emergency Commercial / Payment Disable (PayOS)
If real payments are ever enabled in a future release and must be halted immediately:
1. Set on Vercel `NESTRA-OFFICIAL` (Server scope) and redeploy (or promote prior safe deployment):
   - `PAYMENT_MODE=DISABLED`
   - `REAL_PAYMENT_ENABLED=false`
   - `COMMERCIAL_ENABLED=false`
   - `VITE_PAYMENT_MODE=DISABLED`
   - `VITE_COMMERCIAL_MODE=DISABLED`
2. Verify `GET /api/payment/health` returns `paymentReadinessStatus: "DISABLED"` and `paymentActivated: false`.
3. Rotate `PAYOS_API_KEY` / `PAYOS_CHECKSUM_KEY` in the PayOS dashboard if webhook integrity or secret exposure is suspected.

## 6. Code Revert on GitHub
1. `git revert <bad-commit>` on `main` (do not force-push `main`).
2. Confirm all 5 GitHub Actions CI jobs pass (`QUALITY_CHECK`, `BUILD_CHECK`, `QUALITY_AND_BUILD_DEMO`, `BROWSER_E2E`, `BROWSER_SMOKE_OFFICIAL`).
3. Re-verify `GET /api/health` and live smoke checks from `LIVE_UAT_CHECKLIST.md`.
