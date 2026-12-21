# CHANGELOG.md

## [3.0.0-beta.1] — 2026-12-21
### Fixed (P0 / P1)
- **Multi-Room Tour Selection Overwrite (BATCH 02)**: Replaced `listingId`-keyed `Map<string, string>` in `ListingPickerModal` with composite key `visitType:listingId:roomId:bedId`, added `selectedSelections` prop, removed `Record<string, string>` flattening in `TourPlannerV15Page`, updated `OffersPage` & `tourService.addStopToTourItinerary`. Selecting rooms `101`, `201`, `301` from the same listing now keeps all 3 distinct rooms.
- **Async Backup & Restore Race (BATCH 03)**: Converted `importBackupJson` in `AppStoreContext` to return `Promise<{ ok; error?; warnings? }>`, awaited `safeImportBackupJson` before returning `{ ok: true }`, guarded `commitDbState` during import/reset lock, and updated `AdminPortalPage` with loading state, error alerts, and warnings list.
- **Service Worker Reload Safety (BATCH 04)**: Registered `controllerchange` listener prior to `SKIP_WAITING`, enforced single-reload guard, added 4s recovery timeout + listener cleanup, blocked automatic reload when active form inputs have focus, excluded private routes from caching, bumped cache to `v3.0.0-beta.1`.
- **Group Rental Access Control (BATCH 09)**: Filtered visible groups strictly to members/owner/admin, removed insecure fallback to `activeGroup.members[0]` when voting, enforced membership checks in `groupRentalService`, added `removeMemberFromGroup` (cleaning active votes while preserving comment history), `addGroupComment`, and `updateGroupExpensePlan`.

### Added
- **Category-Specific Property Details (BATCH 06)**: Created `CategorySpecsSection` tailored for Boarding Rooms, Apartments/Studios, Serviced Apartments, Whole Houses, Dorms/Co-living, and multi-unit Corporate hints — strictly displaying declared fields without fabrication.
- **6-Status Building Capacity Breakdown (BATCH 07)**: Updated `BuildingProfilePage` header to show exact counts across all 6 room statuses reconciling to total building units.
- **Public Build Metadata (BATCH 18)**: Injected non-secret `__NESTRA_BUILD_META__` (`version`, `buildId`, `commitSha`, `buildTime`, `dataMode`) in `vite.config.ts`, exposed via `getPublicBuildMetadata()`, and displayed in Footer & Admin header.
- **Beta Contact Hygiene (BATCH 15)**: Replaced unconfirmed placeholder hotline/email (`1900 6868` / `hotro@nestra.vn`) with explicit Beta demo placeholders (`demo-support@nestra.local` / in-app Beta support).
- **Playwright E2E Suite Scaffold (BATCH 16)**: Added decoupled `tests/e2e/nestra-beta.spec.ts` + `tests/e2e/README.md` (`BLOCKED` in container without Chromium).
- **Automated Tests #193–#200**: Total **200 / 200 PASS**.
- **Reconciled Reports**: Added `BROWSER_TEST_REPORT.md`, `V3_RELEASE_CHECKLIST.md`, `ROUTE_COVERAGE.md`, `ROLE_PERMISSION_MATRIX.md`, `BETA_LIMITATIONS.md`, and synchronized all root docs.

## [2.9.0] — 2026-12-21
- V2.3–V2.9 Beta continuous upgrade, balanced brand identity redesign (logo, avatar, favicon, PWA icons, 1200×630 OG thumbnail), GPU-accelerated motion primitives, shimmer skeletons, and lazy image decoding (192 tests).
