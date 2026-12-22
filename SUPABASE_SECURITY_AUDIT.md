# NESTRA — Supabase Security & RLS Audit (Batch 04)

- **Audit Date**: 2026-12-22
- **Scope**: SQL migrations `001` → `014`, `src/lib/supabase.ts`, `src/services/supabaseService.ts`, `api/_lib/supabaseServer.ts`.
- **Database Verification Status**: `STATIC_SOURCE_AUDITED` (`LIVE_RLS_VERIFICATION=PENDING_OWNER_EXECUTION`)

## 1. Key Security Controls Verified in Source
- **RLS Coverage**: `011_rls_policies.sql` enables RLS on all exposed `public.*` tables; `014_payment_security_p0.sql` enables RLS on `payment_webhook_security_logs`.
- **Public vs Private Isolation**:
  - `anon` may read only published listings, active catalog/providers/products, reference amenities/roles/categories, and active commercial plans.
  - Personal data (`profiles`, `favorites`, `compare_sets`, `saved_searches`, `notifications`, `rental_requests`, `rental_passports`) strictly checks `auth.uid()`.
- **No Privilege Escalation**:
  - `sanitizeRequestedRegistrationRole()` strips `admin`, `super_admin`, `org_admin`, `moderator`.
  - No frontend metadata grants privileged roles.
  - `nestra_approve_commission()` forbids self-approval (`v_comm.broker_user_id = v_uid`).
  - `payment_refunds` enforces `CHECK (approved_by IS NULL OR approved_by <> requested_by)`.
- **No Cross-Org / Cross-User Leakage**:
  - `conversations`/`messages` require active membership in `conversation_members`.
  - `broker_leads`/`commission_records` scoped to owning broker or org member.
- **No Client-Side Payment Writes**:
  - `014_payment_security_p0.sql` explicitly revokes `INSERT, UPDATE, DELETE, TRUNCATE` from `PUBLIC, anon, authenticated` on all payment ledger tables and `payment_webhook_security_logs`.
  - `nestra_process_payos_webhook` is executable strictly by `service_role`.
- **Auth Origin Allowlist**:
  - `getAuthRedirectUrl()` permits only `https://nestra.asia`, `https://nestra-jet-eight.vercel.app`, and localhost development origins.

## 2. Recommended Live SQL Verification Tests (User A ≠ User B)
1. Sign in as User A and User B; verify User A cannot `SELECT`/`UPDATE`/`DELETE` User B's `profiles`, `favorites`, `notifications`, `payment_orders`, or private `messages`.
2. Attempt `INSERT` into `payment_orders` and `EXECUTE public.nestra_process_payos_webhook(...)` using `anon` and `authenticated` JWTs — both must fail with permission denied.
3. Attempt to read another user's object in `private-documents` — must fail without an authorized signed URL.
