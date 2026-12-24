# NESTRA — Final Production Audit & Readiness Report (`3.1.0-beta.1`)

**Target Candidate**: `3.2.0` Stable (**HELD at `3.1.0-beta.1`** until live UAT & all mandatory external gates pass)  
**Repository**: `https://github.com/taminhnghia/NESTRA.git`  
**Reported Baseline**: Commit **`1337b672fefd187738f99256daae1b13540e2b38`** · GitHub Actions Run **`51584572539`** (`success`)  
**Domains**: `https://nestra.asia` (`OFFICIAL`) · `https://demo.nestra.asia` (`DEMO`, frozen)  
**Decision**: **NO-GO for `3.2.0` Stable / Commercial Production Launch** — *Ready as `3.1.0-beta.1` Release Candidate after pushing this patch for CI rerun and clearing blocked external gates.*

---

## 1. Executive Summary
A full end-to-end code, security, database migration (`001`–`020`), payment webhook, email dispatch (`Resend` + 11 escaped VI/EN templates), Service Worker caching, SEO/sitemap, `/demo` isolation, and documentation audit was performed. The **15-service Production Readiness Center** (`GET /api/admin/readiness`), **Business Operations & Refund Center**, fail-closed **Release Gates A–E**, built-in **Owner Configuration Wizard**, and additive SQL `020` have been added alongside the previous `019` schema fixes and Google One Tap / multi-photo upload features.

Both **Production launch** and **Commercial / Payment activation** remain **NO-GO** strictly due to blocked external gates outside this sandbox: running GitHub Actions Chromium E2E on the latest push, applying additive migrations `016`–`020` on live Supabase, setting `SUPABASE_SECRET_KEY` / `RESEND_API_KEY` / `RESEND_FROM_EMAIL`, configuring Google OAuth PKCE & One Tap, verifying backups/monitoring, creating `NESTRA-DEMO` Vercel project + DNS, and completing `UAT_CHECKLIST.md` in a real browser.

---

## 2. Issues Discovered & Resolution Status

| Severity | Area | Finding | Status |
|---|---|---|---|
| **P0** | SQL `019` Schema Mismatch (`019_admin_org_review_and_audit.sql`) | `nestra_review_organization_request` inserted non-existent `city`/`contact_phone` into `organizations` and `role` instead of `role_key` into `organization_members`, and admin RPCs/policies lacked `role_approved = true`. | **FIXED** (`operating_model`, `role_key`, `active`, `invited_by`, `role_approved = true`; verified by `Test #332`) |
| **P0** | Repository Column Mismatch (`supabaseRepository.ts`) | Queried dead columns `active_role`, `org_type`, `workspace_type` instead of `platform_role`, `operating_model`, `kind` from SQL `001`/`002`. | **FIXED** (verified by `Test #332`) |
| **P0** | Zero-Data `OFFICIAL` Crash (`listingService.ts`) | `createUnifiedListing()` dereferenced `matchedBuilding.organizationId` when `state.buildings` is `[]` on clean `OFFICIAL` startup. | **FIXED** (returns safe localized error when no building exists; verified by `Test #332`) |
| **P0** | CI / Dual Profile (`Run 51380710941`) | `Test #297` returned `MISCONFIGURED` because `api/health.ts` ignored `VITE_DEPLOYMENT_PROFILE=DEMO`. | **FIXED** (`api/health.ts`, `deploymentProfile.ts`, `ci.yml`, `Test #297`) |
| **P1** | PostgREST `.or()` Input Validation (`supabaseService.ts`) | `listSecurityAuditRows(userId)` interpolated `userId` without UUID validation. | **FIXED** (strict UUID regex guard; verified by `Test #332`) |
| **P1** | Service Worker (`public/sw.js`) | Authenticated/account/auth routes (`/account`, `/tai-khoan`, `/onboarding`, `/login`, `/register`, `/forgot-password`, `/tenant`, `/tin-nhan`, `/chat`, `/thong-bao`, `/ho-tro`) were missing from `PRIVATE_ROUTE_PREFIXES`. | **FIXED** (verified by `Test #329`) |
| **P1** | Media Upload & Google One Tap | Added multi-photo room upload (`≤6` images, `≤5 MB`, drag-and-drop, cover selection, remove) + avatar upload preview (`#330`) and Google One Tap ID-token flow (`#331`, SHA-256 nonce + PKCE fallback, root CSP only). | **DONE** (live Google One Tap requires public `VITE_GOOGLE_CLIENT_ID` on Vercel `NESTRA-OFFICIAL`) |
| **P1** | External Live Gates | `SUPABASE_SECRET_KEY` missing on live `/api/payment/health`; SQL `016`–`019` live execution pending; Google OAuth/One Tap, Resend SMTP, optional Turnstile, `NESTRA-DEMO` Vercel project & DNS, and real-browser UAT pending. | **BLOCKED (Owner Action)** — see `OWNER_ACTIONS.md` |
| **P2** | `ErrorBoundary.tsx` | Legacy blue palette (`#0057C2`/`#F6F8FB`) and raw `this.state.message` displayed in production UI. | **FIXED** (canonical editorial palette, safe localized fallback copy; verified by `Test #329`) |
| **P2** | Contradictory Documentation | `COMMERCIAL_ACTIVATION_CHECKLIST.md` referenced legacy `POSTGRES_DRIZZLE_WITH_FIREBASE_AUTH`; `VERCEL_ENVIRONMENT_MATRIX.md` stopped at `001`–`016`; missing `LIVE_UAT_CHECKLIST.md` and `ROLLBACK_RUNBOOK.md`. | **FIXED** (all 8 release docs reconciled & created) |
| **P2** | Dev Dependency Advisory | `bun audit --prod` reported `0` critical/high vulnerabilities and `1` moderate dev-server advisory on transitive `esbuild <=0.24.2` (`GHSA-67mh-4wv8-2f99` via `drizzle-kit`/`tsx`/`vite`). | **TRACKED** (dev-server only; not bundled into Vercel static or serverless production) |

---

## 3. Security, Privacy & Payment Audit
- **Static Code & Secret Scan**: Clean across `src`, `api`, `supabase`, `demo/src`, and `demo/api` — zero `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`, hardcoded `sb_secret_` / `sk_live_` / private keys, or unsafe open redirects.
- **PayOS Webhook (`api/payment/webhook.ts`)**: Verified strict 8-step order — POST-only, JSON shape check, checksum key check, timing-safe HMAC verification before any processing, strict multi-field sample shortcut with zero DB writes, shared signed-field validator rejecting missing `data.code`, lazy Supabase client init, and atomic `nestra_process_payos_webhook` RPC with strict result validation.
- **Safety Flags**: `PAYMENT_MODE=DISABLED`, `REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false`, `VITE_ALLOW_INDEXING=false`, `VITE_NESTRA_PRO_MODE=MOCK` (`NESTRA-Pro` untouched; no biometrics/fingerprint/smart-lock/camera sharing; no auto-lock on debt).
- **Standalone `/demo` Isolation**: **FROZEN** at `b4b0aa672e4b1a2956da525c53d07ed250eda350` via `demo/DEMO_FROZEN.json`. `scripts/sync-demo-from-root.sh` refuses sync unless `--allow-unfreeze` is passed; `scripts/check-demo-drift.ts --strict` enforces zero `supabase.co`, `challenges.cloudflare.com`, or `TurnstileWidget.tsx` bleed.

---

## 4. Database Migrations Inventory (`001`–`020`)
- `001`–`015`: Previously audited core schema, orgs, inventory, marketplace, transactions, storage, payment foundation/security (`014`/`015`), RLS, functions, optional catalog-only seed (`013` — no fake users).
- `016_account_master_roles.sql`: Additive 20-role reconciliation (`ON CONFLICT DO NOTHING`).
- `017_official_super_admin_bootstrap.sql`: Verified `taminhnghia.com@gmail.com` promotion (`email_confirmed_at IS NOT NULL`, zero passwords/bypasses).
- `018_public_auth_account_center.sql`: Account Center tables, hardened privilege-escalation trigger, `RESTRICTIVE` RLS blocking `SUSPENDED` accounts across 20 tables, `nestra_review_role_application`, `nestra_admin_set_account_status`.
- `019_admin_org_review_and_audit.sql`: Direct-API self-approval guards (`<> auth.uid()`), `nestra_review_organization_request`, `nestra_revoke_user_role`.
- `020_operations_email_support_center.sql`: Additive support SLA/priority/CSAT columns, `support_ticket_notes` (internal vs customer RLS), `email_delivery_logs`, `RESTRICTIVE` suspended blocks on new & refund tables, `nestra_review_payment_refund`, and real-only `nestra_get_operations_snapshot`.

---

## 5. Production & Commercial GO / NO-GO Matrix
- **Codebase & Local Checks (`3.1.0-beta.1`)**: **PASS** (local unit tests, API/app TypeScript, root & demo builds, drift check).
- **Production Launch (`nestra.asia` → `3.2.0`)**: **NO-GO** until Gates A, B, C & E pass live.
- **Commercial / Payment Activation**: **NO-GO** (`PAYMENT_MODE=DISABLED`) until Gate D (6-stage payOS evidence) & Gate E sign-off.
- See also: `PRODUCTION_READINESS_REPORT.md`, `SECURITY_AUDIT.md`, `UAT_CHECKLIST.md`, `COMMERCIAL_ACTIVATION_GUIDE.md`, `BACKUP_AND_RECOVERY.md`, `RELEASE_NOTES.md`, `OWNER_ACTIONS.md`, `VERCEL_ENVIRONMENT_MATRIX.md`.
