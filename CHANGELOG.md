# CHANGELOG.md

## [3.2.0-rc (dev)] — 2026-12-22 (`CONNECTED BETA & FINAL ACCEPTANCE` — package version kept at `3.1.0-beta.1`)
### Prompt 09 Fixes & Hardening (Baseline `b013178`, N01–N06)
- **N01 Permission Matrix 2.0 & Service Wiring**: Rewrote `src/services/permissionMatrixService.ts` as strictly deny-by-default across 9 actions × 13 entity types with runtime input checks, mandatory owner/workspace checks on private entities, grant expiry/revocation, self-approval denial, and `RENTAL_PASSPORT` re-share denial. Wired `authorizeEntityAction()` into `favoritesService.ts`, `offerService.ts`, `commissionService.ts`, and `bookingService.ts`.
- **N02 Mutation Journal 5.0**: Deterministic memory-vs-disk merge (never lets stale disk overwrite newer memory), strict persisted record validation, and `flushMutationJournalToStorage()` recovery.
- **N03 Pure Event Validation & 9-State Lifecycle**: `validateBridgeEventReplayProtection()` is now strictly pure with stream-scoped replay keys; added `validateEvent()`, `reserveEvent()`, `processEvent()`, `commitEvent()`, `acknowledgeEvent()`, commit-gated sequence advance, and `dispatchEventWithConsentCheck()` (blocks revoked/expired consent at dispatch).
- **N04 Operation-Scoped Idempotency**: `AppStoreContext.tsx` now computes operation-scoped fingerprints (`operationType` + `targetEntityId` + normalized payload + `actor` + `workspace`), handles `NEW`/`IN_PROGRESS`/`REPLAY_COMMITTED`/`RETRYABLE_FAILURE`/`CONFLICT`/`EXPIRED`, warns when journal is memory-only, and uses Web Locks API when available.
- **N05 Business E2E Rewrite**: Upgraded `tests/e2e/flows-i-to-o.spec.ts` with explicit classifications (`BUSINESS_E2E`, `INTEGRATION_E2E`, `PERSISTENCE_E2E`, `SMOKE_TEST`) and outcome assertions.
- **N06 Service Worker & Build-Stamped Cache**: Removed extension-only caching from `public/sw.js`; enforces verified public prefixes, `Cache-Control` (`private`/`no-store` blocked), and destination/Content-Type checks; `vite.config.ts` stamps unique build-specific `__NESTRA_BUILD_ID__` into `dist/sw.js`.
- **Verification**: **`251 / 251` unit tests PASS**, `tsc --noEmit` PASS, `vite build` PASS. CLI micro-benchmark: 500/2,000/10,000 listings filter+sort in `1.42ms`/`1.77ms`/`0.70ms`.

### Prompt 08 Additions & Hardening (Baseline `7b476f2`)
- **Persisted Mutation Journal 4.0**: Added `src/services/mutationJournalService.ts` (actor+workspace-scoped, canonical FNV-1a payload fingerprint with zero raw sensitive payloads, retention cap `250` / 7d TTL, `NEW`/`REPLAY`/`CONFLICT`). Wired into both `commitDbState` and `commitDbStateDurable` in `AppStoreContext.tsx` alongside concurrent-safe rollback guard (`if (dbRevisionRef.current === prevRevision)`).
- **Canonical Permission Matrix**: Added `src/services/permissionMatrixService.ts` covering 9 actions × 13 entity types with explicit `DEMO_LOCAL_SIMULATION` vs `SERVER_REQUIRED` boundary.
- **Master Lease & Canonical Referral Attribution**: Added `src/services/masterLeaseService.ts` (explicit subletting authorization, expired/revoked keeps resident contracts intact, deterministic first-valid broker referral attribution preventing duplicate commissions).
- **NESTRA Pro Contract 3.2.0 Hardening**: Tightened `validateConsentRecord` time-window/array checks, strict safe-integer `sequenceNumber` replay guard, and 5-stage `EVENT_PROCESSING_STAGES` (`VALIDATED` → `RESERVED` → `PROCESSING` → `COMMITTED` → `ACKNOWLEDGED`).
- **Allowlist-First Service Worker (`public/sw.js`)**: Switched from denylist-first to strict `PUBLIC_SHELL_ALLOWLIST` + static asset allowlist; HTML shell cached only for `/` or `/index.html`; `/api/*` never cached.
- **E2E Flows I–O & Tests #237–#244**: Added `tests/e2e/flows-i-to-o.spec.ts` and expanded unit test suite to **244 tests** (`BROWSER_E2E=BLOCKED` in sandbox due to `NO_CHROMIUM_BIN`, `CI_LOG_ACCESS_BLOCKED`, `LIVE_VERIFICATION_NOT_TESTED`).

### Earlier 3.2.0-rc Additions & Hardening
- **CI Root-Cause Fix (BATCH 01)**: Added `@playwright/test` to `devDependencies` (updated `package.json` & `bun.lock`). Documented `npm install` lockfile sync needed for `npm ci` in `CI_FAILURE_ANALYSIS.md`.
- **Security & NESTRA Pro Bridge 2.0 (BATCH 03 & 17)**: Upgraded `nestraProSyncService.ts` to contract `3.2.0` with strict event-specific allowlist schemas (`EVENT_PAYLOAD_ALLOWLIST`), recursive nested object/array sensitive field blocking, size (`32 KB`) & depth (`6`) limits, safe error messages without echoing values, outbox retry/dead-letter simulation, and strict `MOCK_SUCCESS` vs `SYNCED` separation.
- **Draft Center 2.0 (BATCH 04)**: Fixed stale memory fallback reads when `localStorage` returns `null`, added explicit `PERSISTED` / `SESSION_ONLY` / `FAILED` statuses, strict ISO date validation, per-type allowlists for all 8 draft types, and targeted sensitive key filtering preserving benign `mapPin`.
- **Transaction Engine 2.0 (BATCH 05)**: Extended `MutationResult` in `AppStoreContext.tsx` with `status`, honest `persisted: false` on queued commits, `CONFLICT`, and `UNAUTHORIZED` error codes.
- **Universal Rental Journey & Command Center (BATCH 07 & 08)**: Added `buildUniversalRentalJourneys` and integrated Draft Center 2.0 panel (with `SESSION_ONLY` warning and delete controls) into `/hanh-trinh-thue` (`RentalJourneyPage.tsx`).
- **Rental Cost Intelligence (BATCH 10)**: Added `computeStandardTermMatrix` (1/3/6/12/full-term) and remainder-safe 5-mode `splitRentalCostCustom` strictly separating refundable deposit from recurring consumption.
- **Connected Beta Foundation & Growth Funnel (BATCH 16 & 18)**: Added `src/services/connectedBetaConfig.ts` (strictly separates `DEMO_LOCAL` vs `CONNECTED_BETA`, blocks `VITE_*` secrets, never silently falls back) and `GROWTH_FUNNEL_EVENTS` + PII-free `buildSafeShareUrl`.
- **Tests & Docs**: Expanded automated tests to **`220 / 220 PASS`**; entry bundle **`408.39 kB` (gzip `107.07 kB`)**; added `CI_FAILURE_ANALYSIS.md`, `FEATURE_COMPLETION_MATRIX.md`, `DATA_PRIVACY_TEST_REPORT.md`, `CONNECTED_BETA_SETUP.md`, `RENTAL_JOURNEY_MATRIX.md`, and `V32_RELEASE_CHECKLIST.md`.

## [3.1.0-beta.1] — 2026-12-22 (`SMART LIVING MARKETPLACE`)
### Added & Upgraded
- **Safe Data Transactions (`AppStoreContext.tsx`)**: Added exported `MutationResult` (`LOCKED`, `STALE_REVISION`, `STORAGE_ERROR`, `VALIDATION_ERROR`), monotonic `dbRevisionRef`, stale-revision guard, and cross-tab `storage` event listener for demo user sync without overwriting newer local state.
- **Universal Draft Center (`src/services/draftCenterService.ts`)**: Added zero-dependency draft service supporting all 8 types (`LISTING`, `SEARCH`, `TOUR`, `OFFER`, `RENTAL_REQUEST`, `GROUP`, `PASSPORT`, `SERVICE_REQUEST`), strict `userId` + `workspaceId` isolation, automatic sensitive key stripping, TTL expiry, and wired debounced auto-save + restore/discard banner into `TourPlannerV15Page`.
- **Smart Search 2.0 & Smart Match V3.1 (`src/services/aiMatchingService.ts`)**: Extended Vietnamese natural-language extraction (`bedrooms`, `minArea`, `leaseDurationMonths`, `parsedMoveInHint`, `furnishedRequired`, `mezzanineRequired`, `familyMode`, `carParkingRequired`, `mandatoryFilters`, `preferredFilters`). Added `SMART_MATCH_V31_WEIGHTS` (`30/25/15/15/10/5`) and `computeSmartMatchV31` (zero demographic fields, never mutates rent price).
- **NESTRA Pro Integration Contract v3.1.0 (`src/services/nestraProSyncService.ts`)**: Upgraded contract to `3.1.0`, expanded `FORBIDDEN_NESTRA_PRO_SYNC_FIELDS`, added `mockIntegrationAdapter`, `futureApiIntegrationAdapter`, `NESTRA_PRO_RETRY_POLICY`, and `supportsAutoLockDisableOnDebt: false`.
- **Commercial Feature Flags (`src/config/commercialFlags.ts`)**: Centralized all 10 future monetization flags, strictly disabled (`false`) whenever `COMMERCIAL_MODE !== 'ENABLED'`.
- **Entry Bundle Optimization (`src/App.tsx`)**: Lazy-loaded `CollectionsPage`, `FavoritesPage`, `BookingsPage`, `BuildingProfilePage`, `LandlordProfilePage`, and `PostListingModal`, reducing entry bundle from `494.60 kB` (gzip `123.93 kB`) to **`408.10 kB` (gzip `106.99 kB`)**.
- **Playwright E2E Suite & GitHub Actions CI**: Added `playwright.config.ts`, `tests/e2e/helpers.ts`, `tests/e2e/flows-a-to-f.spec.ts` (Flows A–F on desktop + mobile), and `.github/workflows/ci.yml`.
- **Automated Tests #201–#210**: Total **210 / 210 PASS**. Fixed canonical routes discovered by test #210 (`/tim-bang-ai`, `/broker/dashboard`, `/owner/dashboard`).
- **Release Docs**: Added `NESTRA_PRO_INTEGRATION_CONTRACT.md`, `COMMERCIAL_FEATURE_FLAGS.md`, `DATA_OWNERSHIP_MATRIX.md`, `V31_RELEASE_CHECKLIST.md`.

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
