# TEST_REPORT.md

- **Version**: `3.1.0-beta.1`
- **Date**: `2026-12-22`
- **Commit tested**: Local workspace (`.git` not initialized in container)
- **Environment**: Linux, Node.js `v22.24.0`, Vite `8.4.4`, TypeScript `7.0.2`

## Executed Commands & Actual Results
| Command | Result | Details |
|---------|--------|---------|
| `npm run lint` | **PASS** | `tsc --noEmit` — **0 errors** |
| `npm test` | **PASS** | **`210 / 210` business rules tests PASSED** |
| `npm run build` | **PASS** | `1832 modules`, built in **`1.96s`**, entry chunk `dist/assets/index-BkOPS-X1.js` = **`408.10 kB`** (gzip **`106.99 kB`**) — reduced from `494.60 kB` (-86.50 kB / -17.5%) |
| `npx tsx scripts/benchmark.ts` | **PASS** | 500: `0.08 ms` · 2,000: `0.12 ms` · 10,000: `1.25 ms` |
| Browser E2E (`tests/e2e/flows-a-to-f.spec.ts`) | **BLOCKED** | No Playwright/Chromium binary installed in container (`no-browser-cli`); GitHub Actions CI workflow ready in `.github/workflows/ci.yml` |

## New V3.1.0-beta.1 Regression Tests (#201–#210)
- **#201** `[V3.1 Safe Transactions]`: `MutationResult` typed errors (`LOCKED`, `STALE_REVISION`, `STORAGE_ERROR`, `VALIDATION_ERROR`) & `dbRevisionRef` guard.
- **#202** `[V3.1 Draft Center]`: All 8 draft types, strict `userId`/`workspaceId` isolation, sensitive key stripping, TTL expiry & cleanup.
- **#203** `[V3.1 Smart Search 2.0]`: Vietnamese natural-language extraction (`UEH + loft + cat + 4tr + next month`, `2BR apartment + car + 65m2 + 12tr + 12mo`).
- **#204** `[V3.1 Smart Match]`: Exact `30/25/15/15/10/5` weights (= 100), zero demographic fields, never mutates rent price.
- **#205** `[V3.1 Total Living Cost]`: Exact `4,450,000 đ/mo`, `2,225,000 đ/person`, `7,000,000 đ` move-in, plus 3/6/12-month projections (`13,350,000` / `26,700,000` / `53,400,000`).
- **#206** `[V3.1 NESTRA Pro Contract]`: Contract `3.1.0`, forbidden camera/lock/private debt blocked, mock vs future adapter separated, `supportsAutoLockDisableOnDebt: false`.
- **#207** `[V3.1 Commercial Feature Flags]`: All 10 monetization flags strictly disabled (`false`) in Beta.
- **#208** `[V3.1 Multi-Owner Operator]`: Portfolio sums `10 + 20 + 15 = 45` units with isolated owner scoping.
- **#209** `[V3.1 Version & Policy]`: `BRAND.version = 3.1.0-beta.1`, `APP_ENV=BETA`, `DATA_MODE=DEMO_LOCAL`, `COMMERCIAL_MODE=DISABLED`, `ALLOW_INDEXING=false`.
- **#210** `[V3.1 Route Coverage]`: Canonical routes resolve cleanly (`/tim-bang-ai`, `/host`, `/owner/dashboard`, `/broker/dashboard`, `/nhom-tim-nha`, `/admin`, `/doi-tac`, `/don-vi-van-hanh/vh-demo`).
