# NESTRA — Live UAT Checklist (`3.1.0-beta.1` Candidate)

> Execute after deploying the latest commit, running SQL `016`–`019` on Supabase `OFFICIAL`, setting `SUPABASE_SECRET_KEY`, configuring Google OAuth PKCE + Resend SMTP, and attaching `demo.nestra.asia` to `NESTRA-DEMO`.

## A. `NESTRA-OFFICIAL` (`https://nestra.asia`)

### 1. Health, Isolation & Zero-Data Startup
- [ ] `GET https://nestra.asia/api/health` → HTTP `200`, `deploymentProfile: "OFFICIAL"`, `dataMode: "CONNECTED_SUPABASE"`, `buildVersion: "3.1.0-beta.1"`.
- [ ] `GET https://nestra.asia/api/payment/health` → HTTP `200`, `paymentReadinessStatus: "DISABLED"`, `serverSupabaseStatus: "CONFIGURED"` (after setting `SUPABASE_SECRET_KEY`).
- [ ] Fresh incognito window: **zero** demo listings, **zero** demo accounts, **zero** Demo Center / role-switcher controls anywhere on header, mobile nav, or direct URLs.
- [ ] `robots.txt` contains `Disallow: /` and `<meta name="robots" content="noindex, nofollow">`.

### 2. Public Authentication Gateway
- [ ] Public browsing works without login (desktop & mobile `375×812`).
- [ ] Login / Register CTAs visible on desktop header and mobile navigation.
- [ ] `/register`: terms checkbox starts **unchecked**; cannot submit until checked.
- [ ] If `VITE_TURNSTILE_SITE_KEY` is configured: Turnstile widget renders and blocks submit without a verified token.
- [ ] Email/password registration succeeds → sends verification email via Resend SMTP (`nestra.asia` sender).
- [ ] Duplicate email registration shows enumeration-safe localized error (VI & EN).
- [ ] Email verification link → `/auth/callback` strips `?code=` / `?error=` query parameters cleanly.
- [ ] Safe redirect handling blocks `//evil.com` or `https://evil.com` `?next=` parameters.
- [ ] Forgot password (`/forgot-password`) → recovery email → `/auth/reset-password` updates password successfully.
- [ ] Google OAuth PKCE sign-in completes round-trip, restores session on reload, and logs out cleanly (clearing SW runtime cache).
- [ ] New accounts default strictly to `platform_role = 'seeker'`, `role_approved = false`.

### 3. Onboarding & Account Center 360
- [ ] `/onboarding` displays all 9 intended activities; selecting activities does **not** grant privileged roles.
- [ ] `/account`, `/account/roles`, `/account/security`, `/account/notifications`, `/account/organizations`, `/account/activity` render cleanly without caching in Service Worker.
- [ ] Role application rejects `admin`, `super_admin`, `org_admin`, `moderator` and invite-only roles; allows self-service approval requests (`landlord`, `broker`, `service_provider`).
- [ ] Password change works; active sessions & deletion request controls respond properly.

### 4. Admin Portal, Super Admin Bootstrap & Cross-Account Isolation
- [ ] Primary Super Admin (`taminhnghia.com@gmail.com`) logged in with verified email **before** running SQL `017`, then signed out and back in → gains `/admin` access.
- [ ] `/admin` → **Tài khoản & Vai trò**: directory loads, search/filter works, shared audit reason input records notes.
- [ ] Approve/Reject pending **role request** → calls `nestra_review_role_application` RPC + writes `security_audit_logs`.
- [ ] Approve/Reject pending **organization request** → calls `nestra_review_organization_request` RPC (SQL `019`) + creates org & `org_admin` membership + writes audit log.
- [ ] Revoke approved non-admin role → calls `nestra_revoke_user_role` RPC (SQL `019`) back to `seeker` + writes audit log.
- [ ] Suspend test account → banner displays in `/account`; direct API/RPC mutations from the suspended user are **denied** by `RESTRICTIVE` RLS (`nestra_is_account_active()`).
- [ ] Restore test account → access resumes normally.
- [ ] Two non-admin accounts (User A & User B): User B cannot read or modify User A's `profiles`, `favorites`, `compare_sets`, `rental_passports`, `messages`, or org-scoped records.

### 5. Maps, Mobile & Error Handling
- [ ] `/ban-do` renders MapLibre / OpenFreeMap tiles smoothly on desktop and mobile (`375×812`, `390×844`, `768×1024`).
- [ ] No horizontal overflow on `/`, `/tim-kiem`, `/ban-do`, `/account`, `/admin`.
- [ ] No console errors, unhandled promise rejections, or raw internal error messages leaked in UI.

## B. `NESTRA-DEMO` (`https://demo.nestra.asia`)

- [ ] `GET https://demo.nestra.asia/api/health` → HTTP `200`, `deploymentProfile: "DEMO"`, `dataMode: "DEMO_LOCAL"`, `authReadiness: "DEMO_LOCAL_ONLY"`, `databaseReadiness: "DISABLED_IN_DEMO"`.
- [ ] `GET https://demo.nestra.asia/api/payment/health` → HTTP `200`, `paymentReadinessStatus: "DISABLED"`, `realEmailAllowed: false`.
- [ ] Persistent DEMO banner visible; all **20/20** canonical role fixtures switchable and route to expected dashboards.
- [ ] Demo reset restores sample data cleanly with confirmation prompt.
- [ ] Zero requests sent to `supabase.co`, `challenges.cloudflare.com`, PayOS, or Resend SMTP.
- [ ] `robots.txt` blocks indexing (`Disallow: /`); `noindex, nofollow` active.
- [ ] Links to register a real account point to `https://nestra.asia/register`.

## Sign-off
- Tested by: ______________________ · Date: ______________
- Commit SHA: _____________________ · CI Run ID: __________
- Decision: `[ ] PASS (Eligible for 3.2.0 tag)` / `[ ] FAIL (Hold at 3.1.0-beta.1)`
