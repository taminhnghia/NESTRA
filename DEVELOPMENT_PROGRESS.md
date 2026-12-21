# NESTRA Development Progress

- **Current Version**: `2.2.0` (`DEMO_LOCAL` default mode)
- **Schema Version**: `7` (`migrationV22.ts`, idempotent upgrade from V1.0–V1.6)
- **Tests**: `174 / 174 PASS` (`npm test`)
- **TypeScript**: `0 errors` (`npm run lint`)
- **Build**: `PASS` (`npm run build`, entry chunk `466.45 kB` < `500 kB`)

## Completed Milestones
1. **V1.0–V1.5**: Marketplace core, GIS smart map, True Cost Engine, Rental Requests, Roommates, Living Services, Chat, Offers, Tour V1.5, Commute, Passport, Move-In Checklist.
2. **V1.6**: Connected Rental Marketplace & Multi-User Foundation (`rentalSelectionService`, Passport audit logs, Tour unification, Universal Workspace Switcher, Live 12-stage Pipeline, Listing Quality Score, Analytics, Notification 14 groups).
3. **V1.7**: Deployment Environment separation, Auth provider readiness honesty, Profile/Privacy/Deactivation & Workspace Invitations, Multi-User org isolation & idempotency guard.
4. **V1.8**: Operator Profile (`/don-vi-van-hanh/:slug`), Broker Agency Profile (`/cong-ty-moi-gioi/:slug`), Partner Center (`/doi-tac`), `ListingDistributionGrant` lifecycle/expiration/revocation enforcement, Partner Application state machine (no auto-verification badge).
5. **V1.9**: Configurable Subscription Plans (`FREE`→`ENTERPRISE`, demo pricing), Entitlement Engine, Transparent Promotion eligibility, Idempotent Sandbox Checkout, Payment Webhook verification guard (`/api/payments/webhook` + `processVerifiedPaymentWebhook`), Affiliate attribution/dedupe/reversal, separated Demo vs Real revenue.
6. **V2.0**: True Cost V2 (`estimatedMovingCost`, `estimatedMonthlyCommuteCost`, `cashPreparedToday` vs `monthlyConsumedLivingCost`), Multi-Journey Workspace (`RentalJourneyInstance`), Smart Alerts (`smartAlertService`, local evaluation disclaimer).
7. **V2.1**: Partner Service Offerings, Moving Assistant prep cost estimator, NESTRA Pro Sync Bridge v2.1.0 (versioned mock contract, forbidden-fields filter blocking CCCD/smart locks/debt ledger, idempotent sync, conflict resolver, consent-gated referral lead).
8. **V2.2**: 6-state Moderation Cases (no auto-confirmation from 1 report), Master Data Center (duplicate guard, versioning, JSON export), SEO hardening (`buildRobotsTxt`, private route exclusion, demo listing exclusion from JSON-LD), Admin V2.2 Operations Panel.

## Honest Pending Items for Live Production (`CONFIGURATION_REQUIRED`)
- Live PostgreSQL execution of V1.6–V2.2 SQL migrations.
- Live Firebase Auth + cross-device session sync in `CONNECTED` mode.
- Real payment gateway HMAC webhook implementation (VNPay/MoMo/Stripe).
- Outbound Email / SMS / Zalo notification providers.
- Real NESTRA Pro production API connection (`DECOUPLED_INTERFACE_ONLY`).
