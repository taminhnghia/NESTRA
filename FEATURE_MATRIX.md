# FEATURE_MATRIX.md

- **Version**: `3.0.0-beta.1`
- **Date**: `2026-12-21`
- **Legend**: `COMPLETE` (wired + tested locally) · `PARTIAL` · `DEMO_ONLY` (local browser persistence / sandbox) · `CONFIGURATION_REQUIRED` (external service for commercial launch)

| Feature ID | Feature Name | Route | Component | Business Service | Persistence | Permission | Unit Test | Browser Test | Current Status | Remaining Issue |
|------------|--------------|-------|-----------|------------------|-------------|------------|-----------|--------------|----------------|-----------------|
| F-01 | Customer Home & Search | `/`, `/tim-kiem` | `HeroSearch`, `HomeSections` | `searchService` | `DEMO_LOCAL` | Public | PASS | BLOCKED | DEMO_ONLY | Needs Chromium E2E |
| F-02 | Smart Map (Leaflet) | `/ban-do` | `SmartMapPage` | `locationService`, `commuteService` | `DEMO_LOCAL` | Public | PASS | BLOCKED | DEMO_ONLY | Heuristic distance |
| F-03 | Category Property Detail | `/phong/:slug` | `PropertyDetailPage`, `CategorySpecsSection` | `costCalculatorService`, `reviewService` | `DEMO_LOCAL` | Public | PASS | BLOCKED | COMPLETE | Undeclared fields honestly marked |
| F-04 | Building Explorer (40 units) | `/toa-nha/:slug` | `BuildingProfilePage` | `flexibleRentalService`, `bulkRoomService` | `DEMO_LOCAL` | Public (no PII) | PASS (#195) | BLOCKED | COMPLETE | None |
| F-05 | True Cost Engine | All views | `ListingCard`, `PropertyDetailPage`, `CompareModal` | `costCalculatorService` | `DEMO_LOCAL` | Public | PASS (#92–94, #197) | BLOCKED | COMPLETE | Exact 4,450,000 / 7,000,000 verified |
| F-06 | Multi-Room Tour Planner | `/hanh-trinh-xem-phong` | `TourPlannerV15Page`, `ListingPickerModal` | `tourService` | `DEMO_LOCAL` | Owner | PASS (#178–180, #193) | BLOCKED | COMPLETE | Fixed multi-room key overwrite |
| F-07 | Favorites & Compare | `/so-sanh` | `FavoritesPage`, `CompareModal` | `favoritesService` | `DEMO_LOCAL` | User | PASS (#181) | BLOCKED | COMPLETE | None |
| F-08 | Booking, Chat & Offers | `/tin-nhan`, `/de-nghi-gia` | `ChatCenterPage`, `OffersPage` | `bookingService`, `offerService` | `DEMO_LOCAL` | Actor RBAC | PASS (#200) | BLOCKED | COMPLETE | Self-accept blocked |
| F-09 | Group Rental & Cost Splitter | `/nhom-tim-nha` | `GroupRentalPage` | `groupRentalService` | `DEMO_LOCAL` | Members only | PASS (#185–186, #196) | BLOCKED | COMPLETE | Hardened outsider & vote checks |
| F-10 | Decision Center | `/quyet-dinh-thue` | `DecisionCenterPage` | `decisionCenterService` | `DEMO_LOCAL` | User | PASS (#188) | BLOCKED | COMPLETE | None |
| F-11 | Housing Hubs (Student/Worker/Corp) | `/phong-tro-sinh-vien`, `/nha-o-cong-nhan`, `/nha-o-doanh-nghiep` | `HousingHubPage` | `groupRentalService` | `DEMO_LOCAL` | Public / Org | PASS (#187, #192) | BLOCKED | DEMO_ONLY | None |
| F-12 | Roommates & Rental Requests | `/o-ghep`, `/yeu-cau-thue` | `RoommateMarketplacePage`, `RentalRequestsPage` | `roommateService`, `rentalRequestService` | `DEMO_LOCAL` | Masked PII | PASS (#100) | BLOCKED | DEMO_ONLY | Local demo only |
| F-13 | Living Services | `/dich-vu` | `LivingServicesPage` | `partnerService` | `DEMO_LOCAL` | User | PASS | BLOCKED | DEMO_ONLY | No live vendor dispatch |
| F-14 | Landlord / Operator / Bulk Rooms | `/host`, `/owner/dashboard` | `HostPortalPage`, `OwnerPortalPage` | `bulkRoomService`, `ownerService` | `DEMO_LOCAL` | Role-gated | PASS (#189) | BLOCKED | DEMO_ONLY | ERP stays decoupled |
| F-15 | Broker / Agency / Affiliate | `/broker/dashboard` | `BrokerPortalPage`, `BrokerAgencyProfilePage` | `commissionService` | `DEMO_LOCAL` | Role-gated | PASS (#165) | BLOCKED | DEMO_ONLY | Sandbox payouts only |
| F-16 | Safe Async Backup & Restore | `/admin` | `AdminPortalPage` | `demoRepository` | `IndexedDB/LS` | Admin | PASS (#182, #194) | BLOCKED | COMPLETE | Returns `Promise<ImportResult>` |
| F-17 | Service Worker Safe Update | Global | `App.tsx`, `public/sw.js` | Browser SW | Static cache | Public | Code verified | BLOCKED | COMPLETE | `v3.0.0-beta.1`, no reload loop |
| F-18 | Support & Beta Feedback | `/ho-tro` | `SupportCenterPage` | `supportFeedbackService` | `LOCAL_ONLY_DEMO` | Public | PASS (#190) | BLOCKED | DEMO_ONLY | Export JSON/CSV manually |
| F-19 | External Auth / DB / Payments / AI | `/api/*` | Server adapters | `runtimeConfig` | Disabled | — | PASS (#198) | — | CONFIGURATION_REQUIRED | Intentional for Vercel Beta |
