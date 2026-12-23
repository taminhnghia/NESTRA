# NESTRA V3.2 — Supabase Production Checklist (`OFFICIAL` Only)

> **DO NOT attach Supabase production credentials to `NESTRA-DEMO` (`demo.nestra.asia`).**  
> **NEVER reset a production database or run fake user seeds against live data.**

## 1. Migrations Audit (`001`–`016`)
- `001_core_identity.sql` — `roles`, `permissions`, `role_permissions`, `profiles`, `access_grants`, anti-escalation trigger (`nestra_guard_profile_privilege_escalation`), auto-profile trigger (`nestra_handle_new_auth_user` defaulting to `'seeker'`).
- `002_organizations_permissions.sql` — `organizations`, `organization_members`, `workspaces`, `workspace_members`, `SECURITY DEFINER` helpers.
- `003`–`008` — Property inventory, marketplace, transactions, broker/operator, living marketplace, notifications/realtime.
- `009_storage_policies.sql` — 5 public image buckets (`5MB`) + strictly private `private-documents` (`10MB`, owner/admin only, `auth.uid()` folder prefix).
- `010_payment_foundation.sql`, `014_payment_security_p0.sql`, `015_payment_webhook_strict_p0.sql` — Payment schema & strict atomic reconciliation RPCs.
- `011_rls_policies.sql` — RLS enabled across all exposed public tables (deny-by-default).
- `012_database_functions.sql` — Helper functions.
- `013_demo_seed_optional.sql` — Optional catalog reference rows ONLY (`NO fake user accounts`, all `commercial_plans.active = false`).
- **`016_account_master_roles.sql`** *(additive & idempotent)* — Reconciles the remaining 14 role keys in `public.roles` using `INSERT ... ON CONFLICT (key) DO NOTHING`. Run in SQL Editor on `OFFICIAL` without resetting anything.
- **`017_official_super_admin_bootstrap.sql`** *(additive & idempotent)* — Safely promotes verified `taminhnghia.com@gmail.com` (`email_confirmed_at IS NOT NULL`) to `super_admin` after first verified sign-in. Zero hardcoded passwords or frontend bypasses.
- **`018_public_auth_account_center.sql`** *(additive & idempotent)* — Extends `public.profiles` for Account Center 360 & Onboarding, hardens `nestra_guard_profile_privilege_escalation()` (`account_status`, `suspended_*`), creates RLS-protected `role_applications`, `organization_requests`, and `security_audit_logs`, and adds `nestra_review_role_application` RPC.

## 2. Environment Variables on `NESTRA-OFFICIAL`
- Browser-safe (build/client): `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` (must NOT start with `sb_secret_`), and optional `VITE_TURNSTILE_SITE_KEY` (Cloudflare Turnstile site key for Auth CAPTCHA readiness).
- Server-only (Vercel Serverless Functions ONLY): **`SUPABASE_SECRET_KEY`** *(currently **missing** on live `/api/payment/health` → `serverSupabaseStatus: "NOT_CONFIGURED"`)* and `DATABASE_URL`.
- Never place `SUPABASE_SECRET_KEY`, `DATABASE_URL`, or Google Client Secret in `VITE_*`, GitHub commits, or browser bundles.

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
