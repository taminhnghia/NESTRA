# V3_RELEASE_CHECKLIST.md

- **Version**: `3.0.0-beta.1`
- **Date**: `2026-12-21`
- **Target**: Vercel Beta Stabilization (Pre-Commercial Release Candidate)

## Acceptance Matrix
| Gate | Status | Evidence |
|------|--------|----------|
| TypeScript (`npm run lint`) | PASS | `tsc --noEmit` — 0 errors |
| Business Rules (`npm test`) | PASS | `200 / 200 PASS` (includes new V3.0 tests #193–#200) |
| Production Build (`npm run build`) | PASS | Vite 8.4.4, `1.95s`, entry `494.60 kB` (gzip `123.93 kB`) |
| Standalone Benchmark (`scripts/benchmark.ts`) | PASS | 500: `0.07 ms`, 2,000: `0.10 ms`, 10,000: `0.86 ms` |
| Operating Policy (`APP_ENV=BETA`, `DATA_MODE=DEMO_LOCAL`, `COMMERCIAL_MODE=DISABLED`) | PASS | Verified via `tests/businessRules.test.ts` #175 & #198 |
| Public Build Metadata (`version`, `commitSha`, `buildId`, `dataMode`) | PASS | Injected in `vite.config.ts`, displayed in Footer & Admin header |
| Multi-room Tour Selection Fix (BATCH 02) | PASS | `ListingPickerModal` keyed by `visitType:listingId:roomId:bedId` + Test #193 |
| Safe Async Backup/Restore (BATCH 03) | PASS | `importBackupJson` returns `Promise<ImportResult>`, awaited in `AdminPortalPage` + Test #194 |
| Service Worker Safe Update (BATCH 04) | PASS | `controllerchange` listener registered before `SKIP_WAITING`, 4s recovery timeout, reload-once guard, unsaved-input warning |
| Category-Specific Property Specs (BATCH 06) | PASS | `CategorySpecsSection` tailored for 6 property categories without fabricating fields |
| 40-Room Building Capacity Reconciliation (BATCH 07) | PASS | All 6 statuses displayed in `BuildingProfilePage` + Test #195 |
| Group Rental Security & Removal (BATCH 09) | PASS | Outsider blocked, no first-member fallback, member removal cleans votes + Test #196 |
| Browser E2E (Playwright / Chromium) | **BLOCKED** | Runtime binary unavailable in container; suite ready in `tests/e2e/` |
| Live Vercel Preview Deployment Check | **MANUAL** | Verify Preview URL after pushing to GitHub |

## Release Status Flags
- `SOURCE UPDATED`: YES
- `LOCAL BUILD VERIFIED`: YES
- `BUSINESS TESTS VERIFIED`: YES (200/200)
- `BROWSER TESTS VERIFIED`: **NO (BLOCKED — no browser binary in container)**
- `VERCEL PREVIEW VERIFIED`: **NO (requires external Preview URL)**
- `COMMERCIAL PRODUCTION NOT ACTIVATED`: YES (`COMMERCIAL_MODE = DISABLED`)
