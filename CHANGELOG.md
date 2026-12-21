# Changelog

## 2.2.0 — Smart Rental Marketplace & Living Ecosystem (2026-12-21)
- **V1.7**: Added deployment environment helper, honest auth readiness status, profile/privacy/deactivation requests, workspace invitation guards, and multi-user org isolation validation (`src/services/accountService.ts`).
- **V1.8**: Added Operator Profile (`/don-vi-van-hanh/:slug`), Broker Agency Profile (`/cong-ty-moi-gioi/:slug`), Partner Center (`/doi-tac`), `ListingDistributionGrant` enforcement, and Partner Application workflow (`src/services/partnerService.ts`).
- **V1.9**: Added Subscription Plans (`FREE`→`ENTERPRISE`, demo pricing), shared Entitlement Engine, transparent Promotion checks, idempotent Sandbox Checkout, webhook signature verification guard (`POST /api/payments/webhook`), Affiliate tracking/reversal, and separated Demo vs Verified Real revenue (`src/services/monetizationService.ts`).
- **V2.0**: Upgraded True Cost Engine to V2 with optional moving/commute estimates and explicit `cashPreparedToday` vs `monthlyConsumedLivingCost`. Added Multi-Journey display on `RentalJourneyPage` and local `smartAlertService.ts`.
- **V2.1**: Upgraded `nestraProSyncService.ts` to contract v2.1.0 with forbidden-fields filter (`cccd`, `smartLockPin`, `debtLedger`, etc.), idempotency dedupe, conflict resolution, and consent-gated referral leads. Added Moving Assistant cost estimator on `MoveInChecklistPage`.
- **V2.2**: Added 6-state Moderation Cases (`moderationService.ts`), Master Data Center (`masterDataService.ts`), SEO hardening (`buildRobotsTxt`, `isPublicIndexablePath`, demo exclusion from JSON-LD), and lazy-loaded `AdminV22Panel`.
- **Migration & Tests**: Added idempotent `migrateStateToV22` (schema v7) and 21 new acceptance tests (174/174 passing).
