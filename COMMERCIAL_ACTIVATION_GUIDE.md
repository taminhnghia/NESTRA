# NESTRA Commercial Activation Guide

**Current Status**: **LOCKED (`PAYMENT_MODE=DISABLED`, `REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false`)**

Commercial billing and live payOS collection MUST remain disabled until every gate below is verified with auditable evidence and explicit owner sign-off.

## 1. Mandatory Pre-Activation Gates (A–E)

1. **Gate A (Technical & QA)**: Unit tests, root & demo builds, API TypeScript check, and GitHub Actions Chromium E2E all green.
2. **Gate B (Auth & Email)**: Public registration, Resend SMTP verification, password reset, and Google OAuth verified live on `https://nestra.asia`.
3. **Gate C (Database & Ops)**: Migrations `001`–`021` applied additively, `nestra_verify_migration_state()` verified, RLS isolation tested live, and Supabase Daily Backups / PITR confirmed.
4. **Gate D (payOS 6-Stage Evidence)**: Complete all stages below in Vercel Environment Variables (`OFFICIAL` project only):
   - `PAYOS_EVIDENCE_ENV=production`
   - `PAYOS_EVIDENCE_DEPLOYMENT_ID=<exact Vercel deployment id>`
   - `PAYOS_EVIDENCE_WEBHOOK_URL=https://nestra.asia/api/payment/webhook`
   - `PAYOS_AUTH_VERIFIED_AT=<ISO-8601 UTC timestamp>`
   - `PAYOS_WEBHOOK_VERIFIED_AT=<ISO-8601 UTC timestamp>`
   - `PAYOS_RECONCILIATION_VERIFIED_AT=<ISO-8601 UTC timestamp>`
   - `PAYOS_CONTROLLED_TX_VERIFIED_AT=<ISO-8601 UTC timestamp>` + `PAYOS_CONTROLLED_TX_REF=<order/tx ref>`
   - `PAYOS_ACTIVATION_APPROVED_AT=<ISO-8601 UTC timestamp>` + `PAYOS_ACTIVATION_APPROVAL_REF=<owner approval ref>`
5. **Gate E (Owner Approval)**: Explicit written sign-off to activate production and separately to activate commercial payments.

## 2. payOS Security Rules (Non-Negotiable)

- Never expose `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, or `PAYOS_CHECKSUM_KEY` with a `VITE_` prefix.
- Never mark any order `PAID_VERIFIED` from a frontend return/redirect URL — only via verified HMAC webhook (`api/payment/webhook.ts`) and atomic `nestra_process_payos_webhook` RPC.
- Refund requests use `public.payment_refunds` and `nestra_review_payment_refund` RPC with self-approval blocked and strict one-way transitions (`REQUESTED -> APPROVED|REJECTED`, `APPROVED -> COMPLETED_EXTERNAL`).
- All financial actions write immutable entries to `payment_audit_logs` and `security_audit_logs`.

## 3. Safe Rollout Sequence

1. Configure server-only payOS keys while keeping `PAYMENT_MODE=DISABLED`.
2. Verify `/api/payment/health` returns `CONFIG_PRESENT` with zero missing variables.
3. Run controlled low-value transaction in staging/production verification window and confirm webhook + reconciliation + audit logs.
4. Record chronological ISO timestamps and references above.
5. Flip `PAYMENT_MODE=LIVE` and `REAL_PAYMENT_ENABLED=true` ONLY after Gate E sign-off; monitor closely for 48 hours.

## 4. Emergency Kill-Switch

To immediately disable live payments: set `PAYMENT_MODE=DISABLED` and `REAL_PAYMENT_ENABLED=false` in Vercel OFFICIAL Environment Variables and trigger a redeploy. Existing records remain preserved in Supabase.
