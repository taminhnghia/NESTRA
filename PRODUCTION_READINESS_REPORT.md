# NESTRA Production Readiness Report

- **Version Held**: `3.1.0-beta.1` (target `3.2.0` Stable ONLY after Gates A–E pass live)
- **Official Domain**: `https://nestra.asia` (fallback: `https://nestra-jet-eight.vercel.app`)
- **Frozen Demo Domain**: `https://demo.nestra.asia` (`Root Directory = demo`, locked via `demo/DEMO_FROZEN.json`)
- **Production Decision**: **NO-GO** (pending live external setup & UAT verification)
- **Commercial / Payment Decision**: **NO-GO** (`PAYMENT_MODE=DISABLED`, `COMMERCIAL_ENABLED=false`)

## 1. 15-Service Readiness Matrix (via `GET /api/admin/readiness`)

Status is derived from real server checks and environment presence — never simulated.

| # | Service | Current Sandbox Status | Owner Verification Needed |
|---|---------|------------------------|---------------------------|
| 1 | Database connectivity (Supabase PostgreSQL) | `NOT_CONFIGURED` | Set `VITE_SUPABASE_URL` & `SUPABASE_SECRET_KEY` on Vercel OFFICIAL |
| 2 | Database migrations (`001`–`020`) | `VERIFICATION_REQUIRED` | Run additive SQL `001`–`020` sequentially (never reset DB) |
| 3 | Supabase Authentication | `NOT_CONFIGURED` | Set Site URL & Redirect URLs on Supabase Auth |
| 4 | Row Level Security (RLS) | `VERIFICATION_REQUIRED` | Test cross-tenant isolation, `SUSPENDED` block & self-approval denial |
| 5 | Storage connectivity | `VERIFICATION_REQUIRED` | Apply SQL `009` and test real upload to `listing-images` / `avatars` |
| 6 | Email delivery (Resend SMTP / API) | `NOT_CONFIGURED` | Verify domain DNS (SPF/DKIM/DMARC), set `RESEND_API_KEY` & `RESEND_FROM_EMAIL` |
| 7 | Google OAuth PKCE & One Tap | `NOT_CONFIGURED` | Register Web Client ID in `VITE_GOOGLE_CLIENT_ID` & Supabase Provider |
| 8 | Payment gateway (payOS) | `NOT_CONFIGURED` | Complete 6-stage Sandbox evidence; keep `PAYMENT_MODE=DISABLED` |
| 9 | Webhook connectivity | `NOT_CONFIGURED` | Register `https://nestra.asia/api/payment/webhook` on payOS |
| 10 | Domain configuration | `VERIFICATION_REQUIRED` | Verify DNS pointing to two separate Vercel projects |
| 11 | SSL / TLS | `VERIFICATION_REQUIRED` | Confirm valid HTTPS on `nestra.asia` and `demo.nestra.asia` |
| 12 | Application health (`/api/health`) | `CONNECTED` | Verify `/api/health` returns matching profile (`OFFICIAL` / `DEMO`) |
| 13 | Background jobs (Cron / Queues) | `NOT_CONFIGURED` | Optional prior to commercial scale |
| 14 | Monitoring & error alerting | `NOT_CONFIGURED` | Enable Vercel Runtime Logs / Log Drains or `SENTRY_DSN` |
| 15 | Backup & recovery readiness (PITR) | `VERIFICATION_REQUIRED` | Enable Supabase Daily Backups / PITR & run restore drill |

## 2. Release Gates A–E (Fail-Closed)

| Gate | Scope | Status | Blocker |
|------|-------|--------|---------|
| **Gate A** | Technical, Build & Testing | `PENDING` | Unit tests & independent builds pass locally; Playwright Chromium E2E requires GitHub Actions runner |
| **Gate B** | Public Accounts & Auth | `PENDING` | Live signup, Resend email verification & Google OAuth verification pending on `nestra.asia` |
| **Gate C** | Operations, SQL `001`–`020` & Backups | `PENDING` | Owner must execute SQL `019`–`020`, verify RLS live & confirm Supabase backups |
| **Gate D** | Commercial & payOS | `PENDING` | Locked until all 6 payOS Sandbox evidence stages pass |
| **Gate E** | Final Owner Sign-off | `PENDING` | Awaiting explicit written approval after Gates A–C pass |

## 3. Safety Flags Currently Locked

- `PAYMENT_MODE=DISABLED`
- `REAL_PAYMENT_ENABLED=false`
- `COMMERCIAL_ENABLED=false`
- `VITE_ALLOW_INDEXING=false`
- `VITE_NESTRA_PRO_MODE=MOCK`
