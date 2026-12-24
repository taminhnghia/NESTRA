# NESTRA Backup & Disaster Recovery Runbook

## 1. Recovery Objectives (Target)
- **RPO (Data Loss Tolerance)**: ≤ 24h on standard daily backups; ≤ minutes when Supabase Point-in-Time Recovery (PITR) is enabled.
- **RTO (Recovery Time)**: ≤ 30 min for frontend/API rollback via Vercel; ≤ 60 min for database restore from Supabase backup.

## 2. Database Backup & Additive Migration Policy
- **Primary Store**: Supabase PostgreSQL (`nestra.asia` OFFICIAL project only; `/demo` has zero database).
- **Migrations `001`–`021`**: Strictly additive and idempotent (`IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `CREATE OR REPLACE`). Never run `DROP TABLE` or truncate production tables during deployment.
- **Before Applying Any New Migration**:
  1. Take or confirm a fresh Supabase backup snapshot.
  2. Test the SQL file against a non-production staging project.
  3. Execute sequentially in Supabase SQL Editor and verify via `nestra_verify_migration_state()` and `/api/admin/readiness`.

## 3. Restore Drill Checklist (Quarterly)
1. Spin up a temporary staging Supabase project.
2. Restore the latest production backup snapshot.
3. Verify row counts on `profiles`, `organizations`, `listings`, `appointments`, `payment_orders`, `security_audit_logs`.
4. Confirm RLS policies remain enabled across all tables.
5. Delete the temporary staging project after verification.

## 4. Application Rollback (Vercel)
- Open Vercel Dashboard → **NESTRA OFFICIAL** project → **Deployments**.
- Select the last verified green deployment → **Instant Rollback**.
- Verify `https://nestra.asia/api/health` returns `status: "OK"` and expected `buildVersion`.

## 5. Emergency Controls
- **Disable Live Payments Immediately**: Set `PAYMENT_MODE=DISABLED` and `REAL_PAYMENT_ENABLED=false`, redeploy.
- **Disable Outbound Email**: Remove or rotate `RESEND_API_KEY` on Vercel OFFICIAL; `/api/email/send` returns `NOT_CONFIGURED` cleanly without crashing.
- **Service Worker Cache Reset**: Users receive fresh assets automatically after deployment; signing out triggers `CLEAR_RUNTIME_CACHE`.
- **Frozen `/demo` Protection**: `demo.nestra.asia` is deployed from an independent Vercel project (`Root Directory = demo`) and stays unaffected by `OFFICIAL` rollbacks.
