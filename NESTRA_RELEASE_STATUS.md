# NESTRA — Consolidated Release Status & Gate Report (Mega 17)

- **Version**: `3.1.0-beta.1` (NOT bumped — release gates remain pending live verification)
- **Official Domain**: `https://nestra.asia`
- **Fallback Deployment**: `https://nestra-jet-eight.vercel.app`
- **Default Data Mode**: **`DEMO_LOCAL`** (no silent fallback from connected mode)
- **Auth Mode (Connected)**: **`SUPABASE_AUTH`**
- **Commercial Mode**: **`DISABLED`** (`COMMERCIAL_ENABLED=false`, `REAL_PAYMENT_ENABLED=false`, `PAYMENT_MODE=DISABLED`)
- **NESTRA Pro Integration**: **`MOCK`** (no biometrics, cameras, lock codes, or auto-lock on debt; NESTRA Pro repo untouched)
- **Last Reviewed Commit Reference**: `037643eeb0f4e52024d6f1d0f51f15130df91883`

## 1. Release Gates (Honest Assessment)
| Gate | Status | Summary |
|---|---|---|
| **Gate A — Quality Demo & Source Hardening** | `PARTIAL` | Typecheck, Vite build, pure Node ESM check, and unit/security tests pass. Chromium Playwright E2E is `BLOCKED` (no Chromium binary in sandbox). |
| **Gate B — Connected Beta (Supabase)** | `NOT_CONFIGURED` | SQL migrations (`001`–`014` + `NESTRA_MASTER_INIT.sql`) audited statically; live DB execution, RLS tests, and Auth/Storage live checks require owner execution. |
| **Gate C — Payment Integration (payOS)** | `NOT_CONFIGURED` | Explicit `PAYMENT_MODE` allowlist, approved HTTPS `APP_BASE_URL`, HMAC-first webhook, strict signed-field validation, RPC schema validation, and separated readiness statuses implemented in source. Live webhook & transaction verification pending deployment. |
| **Gate D — Commercial Production** | `BLOCKED` | Disabled by policy (`REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false`). Requires Gates A–C, legal/pricing approval, and explicit owner sign-off. |

## 2. Subsystem Status Matrix
| Area | Status | Notes |
|---|---|---|
| Design System 2.0 & Motion System (Mega 15) | `PASS` | `#123D35`, `#20A47B`, `#D5B47C`, `#F7F6F2`, `#202C33`, `#E4EEE9`, 10 motion primitives, 2-slide architectural hero, local images. |
| Smart Map 2.1 (Mega 15A + 17 Batch 10) | `PARTIAL` | OpenFreeMap + MapLibre GL JS (explicit `?url` worker fix + `optimizeDeps.exclude`), Leaflet OSM fallback, `ResizeObserver`, customer-facing technical labels removed, exact Vietnamese offline/error message. Visual tile rendering in Chromium: `BLOCKED`. |
| Serverless Runtime Recovery (Hotfix 16B) | `PASS` | `api/health.ts` zero imports; `api/payment/health.ts` isolated; lazy `@payos/node` & `@supabase/supabase-js`; explicit `.js` ESM extensions; `engines.node: "22.x"`. |
| payOS Config & Webhook Hardening (Mega 17 Batch 03 & 23) | `PASS` | `ALLOWED_PAYMENT_MODES` (`DISABLED`/`TEST`/`LIVE`) rejects unknowns as `DISABLED`; `APPROVED_APP_BASE_ORIGINS` enforces HTTPS approved origins; `evaluatePayosWebhookEvent` & `api/payment/webhook.ts` do not default missing `code`/`success`/`currency` to success; `validateWebhookRpcResult` enforces RPC response schema; `paymentReadinessStatus` never reports `CONNECTED` solely from credentials. |
| Core Rental, Broker, Operator, Living Workflows | `DEMO_ONLY` | Functional in `DEMO_LOCAL` with local state/IndexedDB and unit coverage. |
| Supabase Migrations (`001`–`014` + `NESTRA_MASTER_INIT.sql`) | `NOT_TESTED` | Static checks pass (zero `DROP TABLE`/`TRUNCATE TABLE`); owner execution in Supabase SQL Editor pending. See `SUPABASE_MIGRATION_STATUS.md` & `SUPABASE_RLS_TEST_REPORT.md`. |
| Live Vercel Deployment (`nestra.asia`) | `NOT_TESTED` | No Vercel CLI / `.git` / live network probe inside sandbox. |
| GitHub Actions CI | `NOT_TESTED` | No `.git` or GitHub API access inside sandbox. |
| Chromium Playwright E2E | `BLOCKED` | No Chromium binary in sandbox. |
| Real Payment / Commercial Mode | `NOT_CONFIGURED` | Kept strictly disabled until formal owner approval. |

## 3. Consolidated Owner Checklist (Do NOT Paste Secrets)
1. Push verified changes to GitHub (`taminhnghia/NESTRA`) and inspect GitHub Actions results.
2. Confirm Vercel Production env vars: `APP_BASE_URL=https://nestra.asia`, `SUPABASE_SECRET_KEY`, `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, and keep `PAYMENT_MODE=DISABLED`, `REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false`.
3. Verify `GET https://nestra.asia/api/health` and `GET https://nestra.asia/api/payment/health` both return HTTP `200` JSON with `paymentReadinessStatus: "DISABLED"` and `paymentActivated: false`.
4. Execute `supabase/NESTRA_MASTER_INIT.sql` (fresh DB) or pending migrations through `014_payment_security_p0.sql` (existing DB) in Supabase SQL Editor, then configure Auth Site URL & Redirect URLs for `https://nestra.asia` and `https://nestra-jet-eight.vercel.app`.
5. Run live RLS verification with two separate accounts (`SUPABASE_RLS_TEST_REPORT.md`).
6. Register `https://nestra.asia/api/payment/webhook` in payOS Dashboard after deployment succeeds; do NOT enable real payments until webhook verification and approved test transaction complete.
7. Run Playwright E2E with Chromium (`bun run test:e2e`) in CI or local machine to verify visual rendering of Hero, Search, and Smart Map 2.1.
