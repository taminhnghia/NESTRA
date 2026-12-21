# TEST_REPORT.md

- **Version**: `3.0.0-beta.1`
- **Date**: `2026-12-21`
- **Commit tested**: Local workspace (`.git` not initialized in container)
- **Environment**: Linux, Node.js, Vite `8.4.4`, TypeScript `7.0.2`

## Executed Commands & Actual Results
| Command | Result | Details |
|---------|--------|---------|
| `npm run lint` | **PASS** | `tsc --noEmit` — **0 errors** |
| `npm test` | **PASS** | **`200 / 200` business rules tests PASSED** |
| `npm run build` | **PASS** | `1831 modules`, built in **`1.95s`**, entry chunk `dist/assets/index-B2dBW7RX.js` = **`494.60 kB`** (gzip **`123.93 kB`**) |
| `npx tsx scripts/benchmark.ts` | **PASS** | 500: `0.07 ms` · 2,000: `0.10 ms` · 10,000: `0.86 ms` |
| Browser E2E (`tests/e2e/`) | **BLOCKED** | No Playwright/Chromium binary installed (`no-browser-cli`) |

## New V3.0.0-beta.1 Regression Tests (#193–#200)
- **#193** `[V3.0 Tour Fix]`: Single listing with 3 rooms (`101`, `201`, `301`) retains all 3 distinct stops, deduplicates repeats, groups same-address distance to `0`, and rejects invalid room without silent fallback.
- **#194** `[V3.0 Safe Backup]`: `safeImportBackupJson` rejects corrupt JSON, future `schemaVersion`, and invalid empty payloads without mutating existing snapshot.
- **#195** `[V3.0 Building 40 Rooms]`: 5 floors × 8 rooms = 40 rooms (20 occupied, 10 available, 5 available_soon, 3 maintenance, 2 inactive); sum = 40; availability calendar exposes zero tenant PII.
- **#196** `[V3.0 Group Security]`: Outsider blocked from adding members; member cannot spoof another member's vote; member removal cleans active votes, preserves comments, recalculates budget.
- **#197** `[V3.0 True Cost Consistency]`: Exact prompt scenario: `3,500,000` rent + `350,000` elec + `200,000` water + `100,000` internet + `200,000` parking + `100,000` service = **`4,450,000 đ/mo`**, **`2,225,000 đ/person`**, move-in **`7,000,000 đ`**.
- **#198** `[V3.0 Build & Beta Policy]`: Enforces `APP_ENV=BETA`, `DATA_MODE=DEMO_LOCAL`, `COMMERCIAL_MODE=DISABLED`, `ALLOW_INDEXING=false`, and safe `getPublicBuildMetadata()`.
- **#199** `[V3.0 Route Coverage]`: All 18 static + 6 dynamic Vercel Beta routes resolve cleanly in `parsePathname()`.
- **#200** `[V3.0 Offer & Commission Safety]`: Offer sender cannot self-accept their own offer.
