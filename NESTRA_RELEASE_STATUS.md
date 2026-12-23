# NESTRA — Single Source of Truth Release Status (Mega 19)

- **Reviewed Baseline Commit**: `e3512dfaf1665ba166aed16788fb3f4fcfccf876` (sandbox has no `.git` dir)
- **Current Version**: `3.1.0-beta.1` (**NOT bumped** — pending live V3.2 Stable Beta & V3.3 Connected Beta gates)
- **Target Milestones**: V3.2 Stable Beta / V3.3 Connected Beta Readiness
- **Official Domain**: `https://nestra.asia`
- **Fallback Deployment**: `https://nestra-jet-eight.vercel.app`
- **Primary Backend Architecture**: **Vercel Serverless + Supabase (Auth, PostgreSQL, RLS, Storage, Realtime) + payOS**. *(Legacy Firebase/Cloud SQL references inside `server.ts`, `src/lib/firebase*.ts`, and `src/components/OperatorERPWorkbench.tsx` are preserved only for historical/local ERP compatibility — new connected workflows strictly target Supabase.)*
- **Default Data Mode**: **`DEMO_LOCAL`** (no silent fallback when `VITE_DATA_MODE=CONNECTED_SUPABASE` is active)
- **Payment Mode**: **`DISABLED`** (`PAYMENT_MODE=DISABLED`, `REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false`)
- **SEO Indexing**: **`DISABLED`** (`VITE_ALLOW_INDEXING=false`, `robots.txt` disallows indexing during Beta)
- **NESTRA Pro Integration**: **`MOCK`** (no biometrics, cameras, lock codes, or auto-lock on debt; `NESTRA-Pro` repository untouched)

## 1. Release Gate Summary (Honest Classification)
| Gate | Status | Evidence Summary |
|---|---|---|
| **Gate A — V3.2 Stable Beta (Web)** | `PARTIAL` | `tsc --noEmit`, serverless NodeNext check, Vite production build, dist hygiene, and `310/310` unit/security tests `PASS`. GitHub Actions CI run, Chromium Playwright E2E, and live Vercel HTTP probes remain `NOT_TESTED` / `BLOCKED` inside sandbox. |
| **Gate B — V3.3 Connected Beta (Supabase)** | `NOT_CONFIGURED` | `supabase/NESTRA_MASTER_INIT.sql` now includes `001`–`012`, `014`, and `015` (excludes optional `013`). Live DB execution, Auth redirect config, and 2-user RLS/multi-role acceptance remain `NOT_TESTED`. |
| **Gate C — Payment Ready (payOS)** | `NOT_CONFIGURED` | Strict webhook validation, RPC consistency, payment mode isolation, and hardened 6-stage evidence validation (strict ISO UTC, future-date rejection, deploymentId binding, `PAYOS_CONTROLLED_TX_REF`, chronological order) `PASS` in unit tests. Live webhook sample & controlled transaction remain `NOT_TESTED`. |
| **Gate D — Commercial Production** | `BLOCKED` | Strictly disabled by default. Requires Gates A–C, legal/pricing approval, and explicit owner sign-off. |

## 2. Batch Status Matrix (Mega 19)
| Batch | Area | Status | Notes |
|---|---|---|---|
| 01–02 | Baseline Audit & Documentation Reconciliation | `PASS` | Reconciled `NESTRA_MASTER_INIT.sql`, `AdminPortalPage.tsx`, `server.ts` version (`3.1.0-beta.1`), `SUPABASE_MIGRATION_CHECKLIST.md`, `SUPABASE_SETUP.md`, and consolidated this file as single source of truth. |
| 03 | Dependency Validation (`bun.lock` + `bun audit`) | `PARTIAL` | `bun install --frozen-lockfile --dry-run` `PASS`; `bun audit` found 1 moderate advisory (`esbuild <=0.24.2` nested under `drizzle-kit@0.31.11`; `vite`/`tsx` use patched versions). Legacy deps retained because `OperatorERPWorkbench` / `server.ts` import them. |
| 04 | CI Certification (`.github/workflows/ci.yml`) | `PARTIAL` | Updated workflow env defaults (`PAYMENT_MODE: DISABLED`, `VITE_MAP_PROVIDER: OPENFREEMAP`), added serverless NodeNext check, `dist/assets/aistudio` absence check, and server-only secret value scan. Live GitHub run: `NOT_TESTED`. |
| 05 | Browser E2E (`playwright.config.ts`) | `BLOCKED` | Added `chromium-tablet` (`768x1024`) alongside desktop (`1440x900`) and mobile (`390x844`). No Chromium binary in sandbox. |
| 06 | Vercel Runtime (`api/`, `server.ts`) | `PARTIAL` | `api/health.ts` & `api/payment/*.ts` pass NodeNext check; `server.ts` version aligned to `3.1.0-beta.1`. Live domain probes: `NOT_TESTED`. |
| 07 | Supabase Migration Audit (`001`–`015`) | `PARTIAL` | Appended `015_payment_webhook_strict_p0.sql` to `supabase/NESTRA_MASTER_INIT.sql`. Zero `DROP TABLE`/`TRUNCATE TABLE`. Live execution: `NOT_TESTED`. |
| 08 | Authentication (`AuthCallbackPage.tsx`, `supabaseService.ts`) | `PARTIAL` | PKCE `code` query param stripped via `window.history.replaceState` after exchange; strict origin allowlist. Live email/OAuth flow: `NOT_TESTED`. |
| 09 | Multi-User Acceptance (6 Roles + RLS) | `NOT_TESTED` | Role policies defined in `001`–`011`; requires 2+ real Supabase accounts. |
| 10 | Real Data Integrity | `PASS` | Connected mode never silently falls back to demo data (`runtimeConfig.ts`, `AuthCallbackPage.tsx`). |
| 11 | Marketplace Acceptance | `PARTIAL` | Core journey works in `DEMO_LOCAL` & unit tests (`310/310`). Live Supabase & Chromium E2E pending. |
| 12 | Smart Map Acceptance | `PARTIAL` | OpenFreeMap/MapLibre + OSM Leaflet fallback preserved; conditional straight-line notice; worker fix intact. Live tile visual E2E: `BLOCKED`. |
| 13 | payOS Security | `PASS` | Strict HMAC, safe-int parsing, reserved sample `orderCode = 123`, flat audit sanitizer, RPC state matrix, migration `015` verified in unit tests. |
| 14 | Payment Evidence Validation | `PASS` | Rejects future-dated timestamps, malformed timestamps, deployment ID mismatch, chronological inversion, and timestamp-only `CONTROLLED_TRANSACTION_VERIFIED` without `PAYOS_CONTROLLED_TX_REF`. |
| 15 | Service Worker & Privacy | `PASS` | Private authenticated routes bypassed from SW cache; `Authorization` & `Set-Cookie` excluded; `signOutSupabase()` emits `CLEAR_RUNTIME_CACHE`. |
| 16 | UI/UX Final Polish | `PARTIAL` | Design System 2.0 preserved; Admin payment evidence cards show inline stale/pending reasons and `paymentMode`. Visual viewport E2E: `BLOCKED`. |
| 17 | Performance (Measured Build) | `PASS` | Measured `dist/` assets: `6,123.4 KB` raw / `1,391.0 KB` gzip across 77 files (see `MEGA_19_EXECUTION_REPORT.md`). Core Web Vitals (LCP/CLS/INP): `NOT_TESTED`. |
| 18 | Admin Readiness Center | `PASS` | Consolidated version, commit SHA, build/deployment ID, SQL `015` target, DB/Auth/Payment readiness, E2E status, commercial/SEO flags, and owner guide pointers with zero secrets. |
| 19 | Owner Execution Guide (VI) | `PASS` | Created `OWNER_SETUP_GUIDE_VI.md` (7 steps, dashboard locations, non-secret env var names, rollback). |
| 20 | Final Release Gate | `PARTIAL` | Version kept at `3.1.0-beta.1`; all flags safe. See `RELEASE_GATE_EVIDENCE.md`. |

## 3. References
- Detailed execution & measured bundle metrics: **`MEGA_19_EXECUTION_REPORT.md`**
- Evidence matrix & blockers: **`RELEASE_GATE_EVIDENCE.md`**
- Concise Vietnamese owner runbook: **`OWNER_SETUP_GUIDE_VI.md`** & **`OWNER_ACTIONS.md`**
