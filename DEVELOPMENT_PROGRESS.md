# DEVELOPMENT_PROGRESS.md

- **Project**: NESTRA (`nestra-platform`)
- **Current Version**: `3.0.0-beta.1`
- **Previous Version**: `2.9.0`
- **Date**: `2026-12-21`
- **Operating Policy**: `APP_ENV=BETA` · `DATA_MODE=DEMO_LOCAL` · `AUTH_MODE=DEMO` · `PAYMENT_MODE=SANDBOX` · `AI_MODE=LOCAL` · `NOTIFICATION_MODE=IN_APP` · `MAP_MODE=LEAFLET` · `NESTRA_PRO_MODE=MOCK` · `COMMERCIAL_MODE=DISABLED`

## Completed Release Phases
- **V1.0–V1.6**: Marketplace search, Leaflet maps, True Cost engine, Booking/Chat/Offer flow, Host/Owner/Broker/Operator portals, unified Tour Planner.
- **V1.7–V2.2**: Multi-role workspaces, Sandbox commercial architecture, Smart Alerts, Moving Assistant, Moderation & Master Data, SEO `noindex` guards.
- **V2.3–V2.9**: Universal Favorites, Availability Calendar & Flexible Rental, Group Cost Splitter (exact VND), Corporate Multi-Room Quotes, Decision Center, Bulk Room Generator (40 rooms), Support & Beta Feedback, QA Center.
- **Brand & UX Upgrade**: Balanced symmetrical SVG/PNG logo, avatar, favicon, PWA icons, 1200×630 OG thumbnail, GPU-accelerated motion primitives, shimmer skeletons, lazy image decoding.
- **V3.0.0-beta.1 (Stabilization & Acceptance)**:
  - **BATCH 02**: Fixed multi-room Tour Planner selections end-to-end (`ListingPickerModal` keyed by `visitType:listingId:roomId:bedId`, `TourPlannerV15Page` passes explicit `selections[]`, `OffersPage` updated, `tourService` avoids legacy map overwrite).
  - **BATCH 03**: Converted `importBackupJson` to async `Promise<ImportResult>`, guarded `commitDbState` during import/reset lock, updated `AdminPortalPage` to await & show real progress/errors/warnings.
  - **BATCH 04**: Hardened Service Worker update lifecycle (`controllerchange` before `SKIP_WAITING`, 4s recovery timeout, reload-once guard, unsaved-input warning, bumped cache to `v3.0.0-beta.1`, excluded private routes).
  - **BATCH 06**: Added `CategorySpecsSection` displaying tailored truthful specs per property category (Boarding Room, Apartment, Serviced Apartment, Whole House, Dorm/Co-living, Corporate multi-room).
  - **BATCH 07**: Exposed full 6-status capacity breakdown in `BuildingProfilePage` verifying 40-room reconciliation with zero tenant PII.
  - **BATCH 09**: Hardened `GroupRentalPage` & `groupRentalService` (outsiders cannot read/mutate groups, removed first-member voting fallback, added member removal with vote cleanup & budget recalculation, comments, and saved expense plans).
  - **BATCH 16**: Created decoupled Playwright E2E spec suite at `tests/e2e/` (`BLOCKED` in container without Chromium; documented in `BROWSER_TEST_REPORT.md`).
  - **BATCH 18**: Injected safe public build metadata (`version`, `buildId`, `commitSha`, `buildTime`, `dataMode`) in `vite.config.ts`, displayed in Footer & Admin header.
  - **BATCH 19**: Reconciled all documentation to `3.0.0-beta.1` with 200/200 test results and 494.60 kB entry bundle.

## Verification Snapshot
- `npm run lint` (`tsc --noEmit`): **0 errors**
- `npm test`: **200 / 200 PASS**
- `npm run build`: **PASS (`1.95s`, entry `494.60 kB`, gzip `123.93 kB`)**
- `npx tsx scripts/benchmark.ts`: 500 = `0.07 ms`, 2,000 = `0.10 ms`, 10,000 = `0.86 ms`
- Browser E2E: **BLOCKED** (no Chromium binary in container)
