# Workspace & User Isolation Report

## Scope & Fixes
- **Drafts (`draftCenterService.ts`)**: Strictly keyed by `userId` + `workspaceId` + `draftType` + `draftId`. Records failing exact owner/workspace match are rejected.
- **Rental Journey (`RentalJourneyPage.tsx`)**: Fixed demo leakage where `savedCount` and `compareCount` previously read global `db.savedListingIds` / `db.compareListingIds` regardless of active user. Now scoped by `userCollections.filter(c => c.ownerUserId === currentUser.id)` (falling back to global demo arrays strictly for `usr-seeker-1`).
- **Rental Pipeline & Journeys (`rentalPipelineService.ts`)**: Scoped to participants (`renterUserId`, `hostUserId`, or matching `organizationIds`).
- **E2E Verification Spec**: `tests/e2e/flows-g-to-h.spec.ts` (`FLOW G [@SECURITY_E2E]`).

## Honest Boundary
In `DEMO_LOCAL`, all data lives client-side in the user's browser for demonstration. True multi-tenant isolation requires server-side PostgreSQL row/org scoping + Firebase Auth JWT enforcement in `CONNECTED_BETA`.
