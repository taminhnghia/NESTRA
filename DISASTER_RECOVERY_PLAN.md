# NESTRA Disaster Recovery & Business Continuity Plan

Aligned with `BACKUP_AND_RECOVERY.md` and `ROLLBACK_RUNBOOK.md`.

## 1. Objectives (Targets — Verify Live)
- **RPO**: ≤ 24h (daily backups) or ≤ minutes (Supabase PITR enabled).
- **RTO**: ≤ 30 min (Vercel deployment rollback) / ≤ 60 min (Supabase database restore).

## 2. Backup Scope & Export Procedures
- **Database**: Supabase PostgreSQL (`OFFICIAL` project only). Enable automated Daily Backups / PITR in Supabase Dashboard → Database → Backups. Export schema + data snapshots prior to major releases (`pg_dump` via secure admin terminal, never committed to Git).
- **Storage**: Supabase Storage buckets (`listing-images`, `property-images`, `provider-images`, `product-images`, `avatars`, `private-documents`). Schedule periodic external object backup for production user uploads.
- **`/demo` Isolation**: Stateless local browser fixtures in `demo.nestra.asia`; zero database backup needed and unaffected by `OFFICIAL` incidents.

## 3. Migration Rollback Limitations
- Migrations `001`–`020` are strictly additive & idempotent (`IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `CREATE OR REPLACE`). Never execute `DROP TABLE` or `TRUNCATE` on production. Roll back application code via Vercel Instant Rollback while keeping additive columns/tables intact.

## 4. Incident Response & Emergency Kill-Switches
1. **Live Payments**: Set `PAYMENT_MODE=DISABLED` and `REAL_PAYMENT_ENABLED=false` on Vercel `OFFICIAL`, redeploy.
2. **Outbound Email**: Rotate or unset `RESEND_API_KEY`; `/api/email/send` fails cleanly with `NOT_CONFIGURED`.
3. **Frontend / API Regression**: Vercel Dashboard → Deployments → last known green build → **Instant Rollback**, then verify `/api/health`.
4. **Post-Incident Audit**: Inspect `security_audit_logs`, `payment_audit_logs`, and Vercel Runtime Logs (never expose secrets or PII in incident summaries).

## 5. Safe Recovery Drill
Conduct quarterly restore drills strictly into a **temporary staging Supabase project** — never overwrite or reset production data.
