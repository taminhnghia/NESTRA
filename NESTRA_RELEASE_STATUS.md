# NESTRA — Single Source of Truth Release Status (Mega 20)

- **Reviewed Baseline Commit**: `3082b918df4f5bf470d97c944d96335dccd8e58e` (GitHub Actions Run #14: `106` passed, `26` failed, `132` total executions; sandbox has no `.git` dir)
- **Current Version**: `3.1.0-beta.1` (**NOT bumped** — pending live V3.2 Stable Beta CI E2E & V3.3 Connected Beta gates)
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
| **Gate A — V3.2 Stable Beta (Web)** | `PARTIAL` | `tsc --noEmit`, serverless NodeNext check (`API_TSC_OK`), Vite production build (`6,138.2 KB` raw / `1,394.2 KB` gz across 77 files), dist hygiene, and `312/312` unit/security tests `PASS`. Run #14 artifact (`~981 MB`) is `BLOCKED` in sandbox; post-Mega 20 GitHub Actions CI (`144` Playwright executions), Chromium E2E, live iPhone Safari check, and live Vercel HTTP probes remain `NOT_TESTED` / `BLOCKED`. |
| **Gate B — V3.3 Connected Beta (Supabase)** | `NOT_CONFIGURED` | `supabase/NESTRA_MASTER_INIT.sql` includes `001`–`012`, `014`, and `015` (excludes optional `013`). Live DB execution, Auth redirect config, and 2-user RLS/multi-role acceptance remain `NOT_TESTED`. |
| **Gate C — Payment Ready (payOS)** | `NOT_CONFIGURED` | Strict webhook validation, RPC consistency, payment mode isolation, and hardened 6-stage evidence validation `PASS` in unit tests. Live webhook sample & controlled transaction remain `NOT_TESTED`. |
| **Gate D — Commercial Production** | `BLOCKED` | Strictly disabled by default. Requires Gates A–C, legal/pricing approval, and explicit owner sign-off. |

## 2. Mega 20 Stabilization Summary (E2E Recovery & Compact Mobile UI)
| Workstream | Status | Key Outcome |
|---|---|---|
| E2E Footer & Backup Version Alignment | `PASS` | Fixed deterministic footer version check (`3.0.0-beta.1` → `3.1.0-beta.1`) in `tests/e2e/nestra-beta.spec.ts` and dynamic ``BRAND.version`` backup filename in `AppStoreContext.tsx`. |
| Playwright Determinism & Viewport Matrix | `PASS` | Expanded `VIEWPORTS` from 6 → **10 widths** (`320`–`1920px`, `144` total configured executions); replaced `networkidle` with `domcontentloaded` + selector waits across specs & helpers; filtered external map-tile/WebSocket console noise; added SW cache cleanup. |
| CI Artifact Optimization | `PASS` | Set `trace: 'on-first-retry'`, `video: 'off'`, kept `screenshot: 'only-on-failure'`; narrowed GitHub Actions artifact upload (`playwright-report/`, `results.json`, `playwright-run.log`) with `retention-days: 7`. |
| Mobile Overflow & Compact UI (12 iPhone Safari Screenshots) | `PARTIAL` | Fixed `RentalJourneyPage` horizontal overflow (`min-w-0`), `NestraAIPage` Safari input height collapse (`h-11 shrink-0`), `SmartMapPage` floating notice collision, raw roommate lifestyle tags (`LIFESTYLE_TAG_LABELS`), single-line `no-scrollbar` strips across 10+ screens, `TenantPortalPage` 2-col KPIs, and slimmed `Header`/`MobileBottomNav`/Beta banner. Zero global `overflow-x: hidden` hacks. Live Safari visual re-test pending. |
| Regression Tests & Build Hygiene | `PASS` | Added unit tests `#311`–`#312` (`312/312` passing); `compile_applet` PASS; `lint_applet` PASS; `API_TSC_OK`; `dist/assets/aistudio` absent; `dist/sw.js` stamped. |
| Run #14 Artifact Triage (`~981 MB`) | `BLOCKED` | No `.git` dir or GitHub API credentials in sandbox. |
| Live Browser E2E Execution | `BLOCKED` | No Chromium binary in sandbox; ready to verify on GitHub Actions upon push. |

## 3. Prior Mega 19 Batch Matrix (Preserved)
| Batch | Area | Status | Notes |
|---|---|---|---|
| 01–02 | Baseline Audit & Documentation Reconciliation | `PASS` | Reconciled `NESTRA_MASTER_INIT.sql`, `AdminPortalPage.tsx`, `server.ts` version (`3.1.0-beta.1`), `SUPABASE_MIGRATION_CHECKLIST.md`, `SUPABASE_SETUP.md`. |
| 03 | Dependency Validation (`bun.lock` + `bun audit`) | `PARTIAL` | `bun install --frozen-lockfile --dry-run` `PASS`; 1 moderate advisory (`esbuild <=0.24.2` nested under `drizzle-kit@0.31.11`; not in client `dist/`). |
| 04–05 | CI & Playwright Setup | `PARTIAL` | Upgraded in Mega 20 (`144` configured executions, lean artifacts). Live GitHub run: `NOT_TESTED`. |
| 06–07 | Vercel Runtime & SQL Migration `015` | `PARTIAL` | `api/health.ts` & `api/payment/*.ts` pass NodeNext check; `NESTRA_MASTER_INIT.sql` includes `015`. Live execution: `NOT_TESTED`. |
| 08–12 | Auth, Multi-User, Marketplace & Smart Map | `PARTIAL` | PKCE `?code=` stripped; no silent demo fallback; OpenFreeMap/MapLibre + OSM Leaflet fallback intact. Live DB/E2E pending. |
| 13–15 | payOS Security, Evidence & SW Privacy | `PASS` | Verified by unit tests `#309`–`#310` (all passing in `312/312` run). |
| 16–20 | UI Polish, Bundle, Admin Readiness, Owner Guide | `PARTIAL` | Updated in Mega 20 with compact mobile UI and measured `6,138.2 KB` raw / `1,394.2 KB` gzip bundle. Version held at `3.1.0-beta.1`. |

## 4. References
- Mega 20 execution report: **`MEGA_20_EXECUTION_REPORT.md`**
- E2E failure matrix & Run #14 analysis: **`E2E_FAILURE_MATRIX.md`**
- Mobile/responsive audit (12 screenshots): **`RESPONSIVE_AUDIT_REPORT.md`**
- Performance & bundle report: **`PERFORMANCE_AUDIT_REPORT.md`**
- Browser test report: **`BROWSER_TEST_REPORT.md`**
- Evidence matrix & blockers: **`RELEASE_GATE_EVIDENCE.md`**
- Vietnamese owner runbook: **`OWNER_SETUP_GUIDE_VI.md`** & **`OWNER_ACTIONS.md`**
