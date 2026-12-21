# NESTRA Changelog

## [2.9.0-beta] — 2026-12-21 (`VERCEL BETA READY` — NOT Commercial Production Ready)
### Added / Fixed (V2.3 → V2.9 Beta Continuous Upgrade)
- **V2.3 Data Integrity**:
  - Removed silent `units[0]` fallback in `src/services/tourService.ts`; explicit invalid room selections return failure with same-building available room suggestions.
  - Added multi-room same-listing tour selections (`selections[]`) and `BUILDING_VISIT` support, distinguishing `distinctStopCount` vs `roomVisitCount` vs `buildingVisitCount`.
  - Added **Universal Favorites** (`PROPERTY_FAVORITE`, `BUILDING_FAVORITE`, `LISTING_FAVORITE`, `ROOM_FAVORITE`, `BED_FAVORITE`, `PROVIDER_FAVORITE`) with duplicate guards, room-specific preservation, and price/status delta tracking.
  - Upgraded backup restore via `safeImportBackupJson`: rejects malformed JSON, future `schemaVersion`, and broken `organizationId` references; snapshots current state; persists before swapping; concurrency locked with `importLockRef`.
- **V2.4 Availability Calendar, Flexible Rental & Multi-Room Compare**:
  - Added `src/services/flexibleRentalService.ts` with privacy-safe availability calendar buckets (`NOW`, `WITHIN_7D`, `WITHIN_15D`, `WITHIN_30D`, `UNKNOWN_DATE`) — never leaks personal contract end dates or tenant names.
  - Added flexible residential rental term comparison (1–3m, 6–12m, semester, 12m+) and multi-room compare badges (`cheapestRent`, `lowestTotalMonthly`, `lowestMoveIn`, `closest`, `bestMatch`).
  - Integrated Availability Calendar & Flexible Rental preview into `BuildingProfilePage.tsx`.
- **V2.5 Student, Worker, Corporate Housing & NESTRA Group**:
  - Added `src/services/groupRentalService.ts`: reuses V1.5 `calculateBillSplitV15` for exact VND group cost splitting (equal & per-vehicle parking separated — verified against exact `9,850,000đ` scenario).
  - Group voting (`FAVORITE | CONSIDER | UNSUITABLE`) never auto-books or auto-reserves.
  - Added Corporate multi-room inquiry & quote capacity/budget validator.
  - Added lazy-loaded pages: `/phong-tro-sinh-vien`, `/nha-o-cong-nhan`, `/nha-o-doanh-nghiep`, `/nhom-tim-nha`.
- **V2.6 Decision Center**:
  - Added `src/services/decisionCenterService.ts` and lazy-loaded `/quyet-dinh-thue` with editable weighted scoring, transparent reasons, 6m/12m cost totals, and Smart Wishlist stage transitions.
- **V2.7 Bulk Room Management**:
  - Added `src/services/bulkRoomService.ts` (floor × rooms generator e.g. 5×8 = 40 rooms, duplicate guard, update preview, CSV export & validated import).
- **V2.8 Support Center & Beta Feedback**:
  - Added `src/services/supportFeedbackService.ts` and lazy-loaded `/ho-tro` with local-only Beta support tickets (honest disclaimer: no real email/live staff) and sanitized JSON/CSV feedback export.
- **V2.9 Beta Hardening, QA Center & Standalone Benchmark**:
  - Updated `public/sw.js` to `v2.9.0-beta` and removed forced `skipWaiting()` on install so active forms never reload unexpectedly.
  - Added non-intrusive SW update banner with **Update now / Later** buttons in `src/App.tsx`.
  - Added **Beta QA Center** (20 honest UAT scenarios) in `AdminV22Panel.tsx`.
  - Added standalone `scripts/benchmark.ts` (excluded from Vite bundle).
  - Added `src/repositories/migrationV29.ts` (`V29_SCHEMA_VERSION = 8`, idempotent).
  - Expanded test suite from 177 → **192/192 PASS**.
  - Verified entry bundle `dist/assets/index-u2si71yc.js` = **486.93 kB** (< 500 kB budget).

## [2.2.0] — Vercel First Beta Baseline
- Full V1.0–V2.2 verified baseline (`177/177 PASS`).
