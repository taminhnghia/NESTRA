# NESTRA V2.9.0-beta — Verification & Test Report

**Release Status**: `VERCEL BETA READY` / `LOCAL BUILD VERIFIED` / `VERCEL DEPLOYMENT VERIFICATION PENDING`
**Commercial Status**: **NOT COMMERCIAL PRODUCTION READY** (`APP_ENV=BETA`, `DATA_MODE=DEMO_LOCAL`, `COMMERCIAL_MODE=DISABLED`)

## Automated Verification Results (Actual Runs)
| Check | Command | Result |
|---|---|---|
| TypeScript | `npm run lint` (`tsc --noEmit`) | **0 errors** |
| Business Rules & Regression | `npm test` (`tsx tests/businessRules.test.ts`) | **192 / 192 PASS** (177 preserved + 15 new V2.3–V2.9 tests) |
| Production Bundle Build | `npm run build` (`vite build`) | **PASS** (1.56s) |
| Entry Chunk Budget (< 500 kB) | `dist/assets/index-u2si71yc.js` | **486.93 kB** (gzip: `121.87 kB`) |

## New Lazy Chunks (Kept Out of Entry Bundle)
- `HousingHubPage`: 15.35 kB (gzip 4.22 kB)
- `GroupRentalPage`: 17.48 kB (gzip 4.58 kB)
- `DecisionCenterPage`: 12.90 kB (gzip 4.10 kB)
- `SupportCenterPage`: 12.90 kB (gzip 3.60 kB)
- `migrationV29`: 6.08 kB (gzip 2.62 kB)

## Standalone Scalability Benchmark (`npx tsx scripts/benchmark.ts`)
*Executed locally in Node.js outside the Vite app bundle (synthetic listings, not real database latency):*
| Dataset Size | Generate Time | Filter + Sort Time | Matched |
|---|---|---|---|
| 500 | 0.42 ms | 0.07 ms | 5 |
| 2,000 | 0.89 ms | 0.09 ms | 17 |
| 10,000 | 9.41 ms | 0.85 ms | 72 |

## Manual Verification Pending
- Mobile viewport review of `/phong-tro-sinh-vien`, `/nha-o-cong-nhan`, `/nhom-tim-nha`, `/quyet-dinh-thue`, `/ho-tro`.
- Service Worker prompt (`Update now / Later`) verification on HTTPS (`https://nestra-jet-eight.vercel.app/`).
- Live Vercel deployment check after pushing this version.
