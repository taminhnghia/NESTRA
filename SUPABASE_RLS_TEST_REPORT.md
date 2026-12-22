# NESTRA — Supabase RLS Test Report (Mega 17)

- **Live Multi-User Database Execution**: `NOT_TESTED` (sandbox has no live Supabase credentials or network access to owner database)
- **Static Policy Audit**: `PASS`

## Statically Verified Policy Coverage
- `ENABLE ROW LEVEL SECURITY` verified across core tables in `001`–`014`.
- Org/workspace isolation helpers (`nestra_is_org_member`, `nestra_is_workspace_member`) present in migrations.
- Self-approval prevention constraints verified for broker commission & refund records.
- Privilege-escalation guard (`nestra_guard_profile_privilege_escalation`) verified on profile updates.
- Payment tables revoke `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE` from `PUBLIC`, `anon`, and `authenticated`.
- `nestra_process_payos_webhook` grants `EXECUTE` strictly to `service_role`.

## Required Owner Live Verification Before Connected Beta Sign-Off
1. Sign in as User A (Org A) and User B (Org B) on staging/production Supabase.
2. Confirm User B cannot read/update User A's private listings, appointments, offers, chat threads, or `payment_orders`.
3. Confirm `anon` cannot read private documents, `payment_webhook_events`, `payment_webhook_security_logs`, or `payment_audit_logs`.
4. Confirm direct client invocation of `nestra_process_payos_webhook` fails with permission denied.
