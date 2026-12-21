# NESTRA V2.9.0-beta — Data Migration Guide

## Schema Version History
- `v2`: Base V1.2 unified database seed (`src/data/seed/nestraSeed.ts`).
- `v3–v6`: V1.3 ERP, V1.4 Smart Marketplace, V1.5 Experience, V1.6 Multi-User Foundation.
- `v7`: V2.2.0 Partners, Distribution Grants, Monetization Sandbox, Smart Alerts, NESTRA Pro Mock Sync (`src/repositories/migrationV22.ts`).
- `v8`: **V2.9.0-beta** (`src/repositories/migrationV29.ts`) — adds optional non-breaking collections:
  - `universalFavorites` (migrated non-destructively from `savedListingIds`)
  - `flexibleRentalPlans` (default sample terms for first 12 rooms)
  - `rentalSearchGroups` (1 demo 4-person group matching the 9,850,000đ cost-split test)
  - `corporateInquiries` (1 demo multi-room corporate inquiry)
  - `smartWishlistEntries`, `ownerStorefronts`, `supportTickets`, `betaFeedbacks`

## Safety Guarantees
- **Idempotent**: Re-running `migrateStateToV29()` does not duplicate records or append duplicate `migrationHistory` entries.
- **Persistence on Refresh**: `bootDemoRepository()` accepts `(existing.schemaVersion || 0) >= SCHEMA_VERSION` so migrated v8 states persist across reloads.
- **Safe Import Guard**: `safeImportBackupJson()` rejects invalid JSON, future `schemaVersion > 8`, and buildings with missing `organizationId`. It persists before swapping in-memory state.
