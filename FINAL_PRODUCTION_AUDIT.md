# NESTRA — Final Production Audit & Readiness Report (`3.1.0-beta.1`)

**Target Candidate**: `3.2.0` Stable Candidate (**HELD at `3.1.0-beta.1`** until external gates verified)  
**Repository**: `https://github.com/taminhnghia/NESTRA.git`  
**Domains**: `https://nestra.asia` (`OFFICIAL`) · `https://demo.nestra.asia` (`DEMO`, frozen)  
**Decision**: **NO-GO for Commercial Production Launch** — *Ready as `3.1.0-beta.1` Release Candidate pending external CI, Supabase, OAuth/SMTP, Vercel/DNS, and Live UAT verification.*

---

## 1. Executive Summary
A full end-to-end code, security, database migration (`001`–`019`), payment webhook, Service Worker caching, dependency, `/demo` isolation, and documentation audit was performed. All actionable P1 and P2 code/documentation defects found during this pass were resolved and verified locally (`329/329` unit tests under both `DEMO` and `OFFICIAL` env matrices, TypeScript checks, production builds, and strict `/demo` drift checks).

Production launch remains **NO-GO** strictly due to **unverified external gates** (cannot be executed from this sandbox): pushing to trigger all 5 GitHub Actions jobs, applying additive migrations `016`–`019` on live Supabase, setting `SUPABASE_SECRET_KEY`, completing Google OAuth PKCE / Resend SMTP / optional Turnstile setup, creating `NESTRA-DEMO` Vercel project + DNS, and executing `LIVE_UAT_CHECKLIST.md` in a real browser.

---

## 2. Issues Discovered & Resolution Status

| Severity | Area | Finding | Status |
|---|---|---|---|
| **P0** | CI / Dual Profile (`Run 51380710941`) | `Test #297` returned `MISCONFIGURED` because `api/health.ts` ignored `VITE_DEPLOYMENT_PROFILE=DEMO`. | **FIXED** (`api/health.ts`, `deploymentProfile.ts`, `ci.yml`, `Test #297`) |
| **P1** | Service Worker (`public/sw.js`) | Authenticated/account/auth routes (`/account`, `/tai-khoan`, `/onboarding`, `/login`, `/register`, `/forgot-password`, `/tenant`, `/tin-nhan`, `/chat`, `/thong-bao`, `/ho-tro`) were missing from `PRIVATE_ROUTE_PREFIXES`. | **FIXED** (added all private prefixes; verified by `Test #329`) |
| **P1** | Admin Org Approval & Role Revocation (`SQL 019` & `AdminAccountsPanel.tsx`) | Organization requests lacked Approve/Reject RPC & UI; approved roles lacked Revoke-to-`seeker` RPC & UI; direct-API admin UPDATE policies lacked `<> auth.uid()` self-approval guards; suspend/revoke/review lacked an audit-reason input. | **FIXED** (added additive `019_admin_org_review_and_audit.sql`, `adminReviewOrganizationRequestRpc`, `adminRevokeUserRoleRpc`, and `actionNote` input in `AdminAccountsPanel.tsx`; verified by `Test #329`) |
| **P1** | Public Auth Hardening | Preselected registration terms checkbox, missing live Turnstile enforcement, and missing `RESTRICTIVE` RLS blocking `SUSPENDED` accounts. | **FIXED** (prior patch; `acceptTerms` defaults `false`, `TurnstileWidget.tsx`, `SQL 018` `RESTRICTIVE` policies across 20 tables; verified by `Test #328`) |
| **P1** | External Live Gates | `SUPABASE_SECRET_KEY` missing on live `/api/payment/health`; SQL `016`–`019` not yet confirmed applied on live Supabase; `NESTRA-DEMO` Vercel project & DNS pending; real-browser OAuth/SMTP UAT pending. | **OPEN (Owner Action)** — see `OWNER_ACTIONS.md` |
| **P2** | `ErrorBoundary.tsx` | Legacy blue palette (`#0057C2`/`#F6F8FB`) and raw `this.state.message` displayed in production UI. | **FIXED** (canonical `#123D35`/`#167F5E`/`#F7F6F2`/`#E2E0D8` palette, safe localized fallback copy; verified by `Test #329`) |
| **P2** | Contradictory Documentation | `COMMERCIAL_ACTIVATION_CHECKLIST.md` referenced legacy `POSTGRES_DRIZZLE_WITH_FIREBASE_AUTH`; `VERCEL_ENVIRONMENT_MATRIX.md` stopped at `001`–`016`; missing `LIVE_UAT_CHECKLIST.md` and `ROLLBACK_RUNBOOK.md`. | **FIXED** (all 8 release docs reconciled & created) |
| **P2** | Dev Dependency Advisory | `bun audit --prod` reported `0` critical/high vulnerabilities and `1` moderate dev-server advisory on transitive `esbuild <=0.24.2` (`GHSA-67mh-4wv8-2f99` via `drizzle-kit`/`tsx`/`vite`). | **TRACKED** (dev-server only; not bundled into Vercel static or serverless production; do not force breaking major upgrades blindly) |

---

## 3. Security, Privacy & Payment Audit
- **Static Code & Secret Scan**: Clean across `src`, `api`, `supabase`, `demo/src`, and `demo/api` — zero `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`, hardcoded `sb_secret_` / `sk_live_` / private keys, or unsafe open redirects.
- **PayOS Webhook (`api/payment/webhook.ts`)**: Verified strict 8-step order — POST-only, JSON shape check, checksum key check, timing-safe HMAC verification before any processing, strict multi-field sample shortcut with zero DB writes, shared signed-field validator rejecting missing `data.code`, lazy Supabase client init, and atomic `nestra_process_payos_webhook` RPC with strict result validation.
- **Safety Flags**: `PAYMENT_MODE=DISABLED`, `REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false`, `VITE_ALLOW_INDEXING=false`, `VITE_NESTRA_PRO_MODE=MOCK` (`NESTRA-Pro` untouched; no biometrics/fingerprint/smart-lock/camera sharing; no auto-lock on debt).
- **Standalone `/demo` Isolation**: **FROZEN** at `b4b0aa672e4b1a2956da525c53d07ed250eda350` via `demo/DEMO_FROZEN.json`. `scripts/sync-demo-from-root.sh` refuses sync unless `--allow-unfreeze` is passed; `scripts/check-demo-drift.ts --strict` enforces zero `supabase.co`, `challenges.cloudflare.com`, or `TurnstileWidget.tsx` bleed.

---

## 4. Database Migrations Inventory (`001`–`019`)
- `001`–`015`: Previously audited core schema, orgs, inventory, marketplace, transactions, storage, payment foundation/security (`014`/`015`), RLS, functions, optional catalog-only seed (`013` — no fake users).
- `016_account_master_roles.sql`: Additive 20-role reconciliation (`ON CONFLICT DO NOTHING`).
- `017_official_super_admin_bootstrap.sql`: Verified `taminhnghia.com@gmail.com` promotion (`email_confirmed_at IS NOT NULL`, zero passwords/bypasses).
- `018_public_auth_account_center.sql`: Account Center tables, hardened privilege-escalation trigger, `RESTRICTIVE` RLS blocking `SUSPENDED` accounts across 20 tables, `nestra_review_role_application`, `nestra_admin_set_account_status`.
- `019_admin_org_review_and_audit.sql`: Direct-API self-approval guards (`<> auth.uid()`), `nestra_review_organization_request`, `nestra_revoke_user_role`.

---

## 5. Production GO / NO-GO Matrix
- **Release Candidate Code Quality (`3.1.0-beta.1`)**: **GO** (local unit, TS, builds, drift & security checks pass).
- **Commercial Production Launch (`3.2.0`)**: **NO-GO** until all items in `OWNER_ACTIONS.md`, `SUPABASE_PRODUCTION_CHECKLIST.md`, and `LIVE_UAT_CHECKLIST.md` are executed and evidenced.
