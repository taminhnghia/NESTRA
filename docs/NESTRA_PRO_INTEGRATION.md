# NESTRA Marketplace & NESTRA Pro Integration Boundary

In **NESTRA V1.4.0**, the public **NESTRA Smart Rental Marketplace** operates completely independently from **NESTRA Pro** (the professional property management & ERP operations platform).

## Design Principles

1. **Zero mandatory coupling**: Marketplace search, true cost calculation, quick booking, rental requests, roommates, and living services work standalone in `DEMO_MODE` without requiring NESTRA Pro.
2. **Future-ready sync interface**: `src/types/v14.ts` defines `NestraProSyncAdapter` and `NestraProSyncPayload`.
3. **Demo stub**: `src/services/nestraProSyncService.ts` provides `demoNestraProSyncAdapter` which returns explicit non-production demo responses.

## Sync Surface

- `syncAvailability(payload)` — Push/pull room & bed availability snapshots (`AVAILABLE`, `AVAILABLE_SOON`, `RESERVED`, `OCCUPIED`, `MAINTENANCE`).
- `syncListingStatus(listingId, status)` — Keep public listing visibility aligned with building operations.
- Whole-room vs. per-bed capacity guards (`src/services/capacityService.ts`) prevent double-selling across both products.

## Implementing a Live Connector

To connect a live NESTRA Pro backend in the future:
1. Implement `NestraProSyncAdapter` against authenticated server-side API endpoints (`/api/pro-sync/*`).
2. Never expose internal ERP credentials or raw tenant PII in client bundles.
3. Keep `DEMO_MODE` fallback active when no live endpoint is configured.
