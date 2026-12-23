# NESTRA — Consolidated Release Status & Certification Report (Mega 18)

- **Reviewed Baseline Commit**: `28f09598437cda3130f2acf4a87395e0d7311325`
- **Current Version**: `3.1.0-beta.1` (NOT bumped — release gates remain pending live verification)
- **Official Domain**: `https://nestra.asia`
- **Fallback Deployment**: `https://nestra-jet-eight.vercel.app`
- **Default Data Mode**: **`DEMO_LOCAL`** (no silent fallback from connected mode)
- **Auth Mode (Connected)**: **`SUPABASE_AUTH`**
- **Payment Mode**: **`DISABLED`** (`PAYMENT_MODE=DISABLED`, `REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false`)
- **NESTRA Pro Integration**: **`MOCK`** (no biometrics, cameras, lock codes, or auto-lock on debt; NESTRA Pro repo untouched)

## 1. Release Gates (Honest Certification)
| Gate | Status | Summary |
|---|---|---|
| **Gate A — Stable Web** | `PARTIAL` | Public prompt artifacts removed, `tsc --noEmit`, `tsc --module NodeNext`, Vite build, and unit/security tests pass. GitHub Actions, Chromium Playwright E2E, and live Vercel probe are `NOT_TESTED`/`BLOCKED` inside sandbox. |
| **Gate B — Connected Beta (Supabase)** | `NOT_CONFIGURED` | Additive migration `015_payment_webhook_strict_p0.sql` added alongside `001`–`014`; live DB migration, Auth redirects, Storage/Realtime, and 2-user RLS isolation remain `NOT_TESTED`. |
| **Gate C — Payment Ready (payOS)** | `NOT_CONFIGURED` | `data.code` is no longer derived from unsigned envelope fields; `validateWebhookRpcResult` enforces strict state consistency and forbids `SAMPLE_VERIFIED` from RPC; payment modes isolated (`DISABLED`/`MOCK`/`SANDBOX`/`LIVE`); 6-stage evidence-based readiness with stale-evidence invalidation implemented. Live webhook & controlled transaction pending owner verification. |
| **Gate D — Commercial Production** | `BLOCKED` | Strictly disabled by default. Requires Gates A–C, legal/pricing approval, and explicit owner sign-off. |

## 2. Subsystem Status Matrix
| Area | Status | Notes |
|---|---|---|
| Public artifact hygiene (`dist/assets/aistudio`) | `PASS` | `vite.config.ts` removes `dist/assets/aistudio/` at build time and `.gitignore` excludes `public/assets/aistudio/`. |
| Webhook strict signed-field validation (`015` + `api/payment/webhook.ts`) | `PASS` | Shared `validateVerifiedWebhookData` + `parseStrictPositiveSafeInt` rejects booleans/arrays/floats/reserved `123`; never derives `data.code` from unsigned envelope. |
| Webhook RPC consistency & audit sanitization | `PASS` | `validateWebhookRpcResult` enforces HTTP/status/duplicate/reconciliation consistency and rejects `SAMPLE_VERIFIED`; `sanitizeWebhookPayloadForAudit` rejects nested objects/arrays/oversized strings. |
| Payment mode isolation & evidence-based readiness | `PASS` | `DISABLED`/`MOCK`/`SANDBOX`/`LIVE` isolated; live link creation requires `LIVE` + all 6 non-stale evidence stages; stale evidence auto-invalidated on env/webhook mismatch. |
| Service Worker cache safety (`public/sw.js`) | `PASS` | Never caches `/api/*`, `no-store`/`private`, `Set-Cookie` responses, or `Authorization` requests. |
| Smart Map 2.1 (OpenFreeMap + MapLibre + OSM Fallback) | `PARTIAL` | Technical provider labels removed from customer UI; straight-line notice shown only when distance/radius filter active; worker fix & `ResizeObserver` preserved. Real browser tile screenshot: `BLOCKED`. |
| Core Rental, Landlord, Operator, Broker, Roommate, Living, Community | `DEMO_ONLY` | Functional in `DEMO_LOCAL` with local persistence and unit coverage. |
| Supabase Migrations (`001`–`015`) & Live RLS | `NOT_TESTED` | Additive SQL audited statically (zero `DROP TABLE`/`TRUNCATE TABLE`); owner execution pending. |
| Live Vercel (`nestra.asia`, `www`, fallback) & Core Web Vitals | `NOT_TESTED` | No external network/CLI probe access in sandbox. |
| GitHub Actions CI | `NOT_TESTED` | No `.git` directory or GitHub API access in sandbox. |
| Chromium Playwright E2E | `BLOCKED` | No Chromium binary in sandbox. |

## 3. Owner Handover
See consolidated **`OWNER_ACTIONS.md`** for exact dashboard locations, required non-secret env variable names, verification methods, and rollback instructions.
