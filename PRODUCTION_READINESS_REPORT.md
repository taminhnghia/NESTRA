# NESTRA Production Readiness Report

- **Version Held**: `3.1.0-beta.1` (target `3.2.0` Stable ONLY after Gates A–E pass live)
- **Official Domain**: `https://nestra.asia` (fallback: `https://nestra-jet-eight.vercel.app`)
- **Frozen Demo Domain**: `https://demo.nestra.asia` (`Root Directory = demo`, locked via `demo/DEMO_FROZEN.json`)
- **Production Decision**: **NO-GO** (pending live external setup, SQL `016`–`021` & UAT verification)
- **Commercial / Payment Decision**: **NO-GO** (`PAYMENT_MODE=DISABLED`, `COMMERCIAL_ENABLED=false`, `REAL_PAYMENT_ENABLED=false`)

## 1. 15-Service Readiness Matrix V2 (via `GET /api/admin/readiness`)

Readiness V2 separates **Configured** vs **Verified Working** across 4 explicit dimensions (`configPresent`, `connectivity`, `permissions`, `functional`), plus localized failure reasons and console links — zero simulated successes and zero secrets exposed.

| # | Service | Config Present | Connectivity | Permissions | Functional | Sandbox Status | Owner Verification Needed |
|---|---------|----------------|--------------|-------------|------------|----------------|---------------------------|
| 1 | Database connectivity (Supabase PostgreSQL) | No | Unknown | Unknown | Unknown | `NOT_CONFIGURED` | Set `VITE_SUPABASE_URL` & `SUPABASE_SECRET_KEY` on Vercel `OFFICIAL` |
| 2 | Database migrations (`001`–`021`) | No | Unknown | Unknown | Unknown | `VERIFICATION_REQUIRED` | Run additive SQL `016`–`021`; probe via `nestra_verify_migration_state()` |
| 3 | Supabase Authentication | No | Unknown | Unknown | Unknown | `NOT_CONFIGURED` | Configure Site URL & Redirect URLs on Supabase Auth |
| 4 | Row Level Security (RLS) | No | Unknown | Unknown | Unknown | `VERIFICATION_REQUIRED` | Verify `SUSPENDED` block, `role_approved = true` & self-approval denial live |
| 5 | Storage connectivity | No | Unknown | Unknown | Unknown | `VERIFICATION_REQUIRED` | Apply SQL `009`+`021`; verify 5 public buckets & `private-documents` is NOT public |
| 6 | Email delivery (Resend SMTP / API) | No | Unknown | Unknown | Unknown | `NOT_CONFIGURED` | Verify SPF/DKIM/DMARC, set `RESEND_API_KEY`/`RESEND_FROM_EMAIL`, send Super Admin test email |
| 7 | Google OAuth PKCE & One Tap | No | Unknown | Unknown | Unknown | `NOT_CONFIGURED` | Configure Google Client Secret in Supabase & public `VITE_GOOGLE_CLIENT_ID` on Vercel |
| 8 | Payment gateway (payOS) | No | Unknown | Unknown | Unknown | `NOT_CONFIGURED` | Complete 6-stage Sandbox evidence; keep `PAYMENT_MODE=DISABLED` |
| 9 | Webhook connectivity | No | Unknown | Unknown | Unknown | `NOT_CONFIGURED` | Register `https://nestra.asia/api/payment/webhook` on payOS |
| 10 | Domain configuration | Unknown | Unknown | N/A | Unknown | `VERIFICATION_REQUIRED` | Verify DNS pointing to separate `NESTRA-OFFICIAL` and `NESTRA-DEMO` Vercel projects |
| 11 | SSL / TLS | Unknown | Unknown | N/A | Unknown | `VERIFICATION_REQUIRED` | Confirm valid HTTPS on `nestra.asia` and `demo.nestra.asia` |
| 12 | Application health (`/api/health`) | Yes | Local OK | N/A | Local OK | `CONNECTED` | Verify `/api/health` on live deployments (`OFFICIAL` & `DEMO`) |
| 13 | Background jobs (Cron / Queues) | No | Unknown | Unknown | Unknown | `NOT_CONFIGURED` | Optional prior to commercial scale |
| 14 | Monitoring & error alerting | No | Unknown | Unknown | Unknown | `NOT_CONFIGURED` | Enable Vercel Log Drains or server-only `SENTRY_DSN` |
| 15 | Backup & recovery readiness (PITR) | Unknown | Unknown | Unknown | Unknown | `VERIFICATION_REQUIRED` | Enable Supabase Daily Backups / PITR & run quarterly restore drill |

## 2. Release Gates A–E (Fail-Closed)

| Gate | Scope | Status | Blocker |
|------|-------|--------|---------|
| **Gate A** | Technical, Build & Testing | `PENDING` | `336/336` unit tests (`DEMO`/`OFFICIAL`), builds, lint & drift checks PASS locally; Chromium E2E requires GitHub Actions |
| **Gate B** | Public Accounts & Auth | `PENDING` | Live signup, Resend email verification, Super Admin test email & Google OAuth verification pending on `nestra.asia` |
| **Gate C** | Operations, SQL `001`–`021` & Backups | `PENDING` | Owner must execute SQL `016`–`021`, confirm `hasActiveSuperAdmin`, test RLS live & confirm Supabase backups |
| **Gate D** | Commercial & payOS | `PENDING` | Locked until all 6 payOS Sandbox evidence stages pass |
| **Gate E** | Final Owner Sign-off | `PENDING` | Separate written approvals required for Production launch vs Commercial activation |

## 3. Safety Flags Currently Locked

- `PAYMENT_MODE=DISABLED`
- `REAL_PAYMENT_ENABLED=false`
- `COMMERCIAL_ENABLED=false`
- `VITE_ALLOW_INDEXING=false`
- `VITE_NESTRA_PRO_MODE=MOCK`
