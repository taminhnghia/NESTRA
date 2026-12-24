# NESTRA V3.2 — Supabase Production Checklist (`OFFICIAL` Only)

> **DO NOT attach Supabase production credentials to `NESTRA-DEMO` (`demo.nestra.asia`).**  
> **NEVER reset a production database or run fake user seeds against live data.**

## 1. Migrations Audit & Exact Execution Order (`001`–`019`)
Execute strictly in numerical order (NEVER reset live data, NEVER run fictional user seeds):
1. `001_core_identity.sql` — `nestra_set_updated_at()`, `roles` (12 base roles), `permissions`, `profiles`, `access_grants`, `nestra_handle_new_auth_user()` (defaults to `'seeker'`), `nestra_guard_profile_privilege_escalation()`.
2. `002_organizations_permissions.sql` — `organizations`, `organization_members`, `workspaces`, `workspace_members`, `nestra_is_platform_admin()`, `nestra_is_org_member()`, `nestra_has_org_role()`.
3. `003_property_inventory.sql` → `008_notifications_realtime.sql` — Inventory, marketplace, transactions, broker/operator, living services, notifications/realtime (depend on `001`–`002`).
4. `009_storage_policies.sql` — 5 public image buckets (`5MB`) + private `private-documents` (`10MB`, owner/admin only, `auth.uid()` prefix; depends on `nestra_is_platform_admin()` from `002`).
5. `010_payment_foundation.sql` — Payment tables & audit logs.
6. `011_rls_policies.sql` — Enables RLS across all exposed public tables (deny-by-default).
7. `012_database_functions.sql` — Server-side transactional helper functions.
8. `013_demo_seed_optional.sql` — Optional catalog reference rows ONLY (`NO fake user accounts`, all `commercial_plans.active = false`; safe to skip on zero-data `OFFICIAL`).
9. `014_payment_security_p0.sql` & `015_payment_webhook_strict_p0.sql` — Strict atomic payment reconciliation RPCs & audit security.
10. **`016_account_master_roles.sql`** *(missing-migration action if not yet run; additive & idempotent)* — Reconciles remaining 14 role keys in `public.roles` (`INSERT ... ON CONFLICT (key) DO NOTHING`).
11. **`017_official_super_admin_bootstrap.sql`** *(run AFTER first verified login of `taminhnghia.com@gmail.com` on `https://nestra.asia`)* — Promotes verified account (`email_confirmed_at IS NOT NULL`) to `super_admin` and grants `admin:super`. Zero passwords or frontend bypasses.
12. **`018_public_auth_account_center.sql`** *(additive & idempotent; depends on `001`, `002`, `011`, `016`)* — Extends `public.profiles`, adds `nestra_is_account_active()`, hardens `nestra_guard_profile_privilege_escalation()`, creates RLS-protected `role_applications`, `organization_requests`, `security_audit_logs`, adds `RESTRICTIVE` RLS policies blocking `SUSPENDED` accounts from protected mutations across 20 tables, hardens `nestra_review_role_application` RPC, and adds `nestra_admin_set_account_status` RPC with immutable audit logging.
13. **`019_admin_org_review_and_audit.sql`** *(additive & idempotent; depends on `018`)* — Blocks direct-API self-approval on `role_apps_update_admin_only` (`user_id <> auth.uid()`) & `org_reqs_update_admin_only` (`requester_user_id <> auth.uid()`), adds `nestra_review_organization_request(UUID, TEXT, TEXT)` RPC (active admin/super_admin only, blocks self-approval, creates organization + `org_admin` membership on `APPROVED`, logs audit), and adds `nestra_revoke_user_role(UUID, TEXT)` RPC (revokes non-privileged role back to `'seeker'`, blocks revoking `super_admin` or self, restricts revoking `admin` to `super_admin`, logs audit).

## 2. Environment Variables on `NESTRA-OFFICIAL`
- Browser-safe (build/client): `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` (must NOT start with `sb_secret_`), and optional `VITE_TURNSTILE_SITE_KEY` (enforces real Cloudflare Turnstile widget when set).
- Server-only (Vercel Serverless Functions ONLY): **`SUPABASE_SECRET_KEY`** *(currently **missing** on live `/api/payment/health` → `serverSupabaseStatus: "NOT_CONFIGURED"`)* and `DATABASE_URL`.
- Never place `SUPABASE_SECRET_KEY`, `DATABASE_URL`, Turnstile Secret Key, or Google Client Secret in `VITE_*`, GitHub commits, or browser bundles.

## 3. Supabase Auth, Google OAuth PKCE & Resend SMTP
1. **Site URL**: `https://nestra.asia`
2. **Additional Redirect URLs**:
   - `https://nestra.asia/auth/callback`
   - `https://nestra.asia/auth/reset-password`
   - `https://nestra-jet-eight.vercel.app/auth/callback`
   - `https://nestra-jet-eight.vercel.app/auth/reset-password`
   - *(Optional local dev only)* `http://localhost:3000/auth/callback`
3. **Google Provider (PKCE)**: Paste Google Cloud Client ID + Client Secret **inside Supabase Auth Dashboard only** (never in Vercel `VITE_*`!).
4. **Email Verification & Password Recovery**: Enable **Confirm email**; configure **Resend SMTP** in Supabase Auth → SMTP Settings (`smtp.resend.com`, port `465`/`587`, username `resend`, API key as password, verified sender domain on `nestra.asia`).
5. **Test Live Flow**: Register real email → verify email → callback URL strips `?code=`/`?error=` → profile created with `platform_role='seeker'`, `role_approved=false` → logout clears session & SW runtime cache → test password reset & Google OAuth PKCE.

## 4. Storage & Cross-Account Verification
- Confirm all 5 public buckets (`listing-images`, `property-images`, `provider-images`, `product-images`, `avatars`) accept only JPG/PNG/WebP/AVIF ≤ 5MB.
- Confirm `private-documents` is **private** (`public = false`), ≤ 10MB, PDF/image only, readable only by folder owner or platform admin.
- Verify with two non-admin accounts that User B cannot read/update User A's `profiles`, `favorites`, `compare_sets`, `rental_passports`, `messages`, or org-scoped properties/commissions.
