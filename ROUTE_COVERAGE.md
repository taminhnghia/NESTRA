# ROUTE_COVERAGE.md

- **Version**: `3.0.0-beta.1`
- **Date**: `2026-12-21`
- **Router Source**: `src/utils/router.ts` (verified via Test #199)

## Static Routes (18/18 Verified in Router Parser)
| Route | Parsed Name | Primary Component | Persistence / Mode |
|-------|-------------|-------------------|--------------------|
| `/` | `home` | `HeroSearch` + `HomeSections` | `DEMO_LOCAL` |
| `/tim-kiem` | `search` | Search Results Grid | URL + `DEMO_LOCAL` |
| `/ban-do` | `map` | `SmartMapPage` (Leaflet) | `DEMO_LOCAL` |
| `/o-ghep` | `roommates` | `RoommateMarketplacePage` | `DEMO_LOCAL` |
| `/yeu-cau-thue` | `rental_requests` | `RentalRequestsPage` | `DEMO_LOCAL` |
| `/dich-vu` | `living_services` | `LivingServicesPage` | `DEMO_LOCAL` |
| `/so-sanh` | `compare` | `CompareModal` | URL + `DEMO_LOCAL` |
| `/tin-nhan` | `chat` | `ChatCenterPage` | `DEMO_LOCAL` |
| `/de-nghi-gia` | `offers` | `OffersPage` | `DEMO_LOCAL` |
| `/hanh-trinh-xem-phong` | `tour_planner` | `TourPlannerV15Page` | `DEMO_LOCAL` |
| `/hanh-trinh-thue` | `rental_journey` | `RentalJourneyPage` | `DEMO_LOCAL` |
| `/ho-so-thue` | `rental_passport` | `RentalPassportPage` | `DEMO_LOCAL` |
| `/phong-tro-sinh-vien` | `housing_student` | `HousingHubPage` | `DEMO_LOCAL` |
| `/nha-o-cong-nhan` | `housing_worker` | `HousingHubPage` | `DEMO_LOCAL` |
| `/nha-o-doanh-nghiep` | `housing_corporate` | `HousingHubPage` | `DEMO_LOCAL` |
| `/nhom-tim-nha` | `group_rental` | `GroupRentalPage` | `DEMO_LOCAL` |
| `/quyet-dinh-thue` | `decision_center` | `DecisionCenterPage` | `DEMO_LOCAL` |
| `/ho-tro` | `support_center` | `SupportCenterPage` | `LOCAL_ONLY_DEMO` |

## Dynamic Routes (6/6 Verified in Router Parser)
| Pattern | Example Test Path | Component |
|---------|-------------------|-----------|
| `/phong/:slug` | `/phong/phong-demo` | `PropertyDetailPage` |
| `/toa-nha/:slug` | `/toa-nha/toa-demo` | `BuildingProfilePage` |
| `/chu-nha/:slug` | `/chu-nha/chu-demo` | `LandlordProfilePage` |
| `/moi-gioi/:slug` | `/moi-gioi/mg-demo` | `BrokerProfilePage` |
| `/don-vi-van-hanh/:slug` | `/don-vi-van-hanh/vh-demo` | `OperatorProfilePage` |
| `/cong-ty-moi-gioi/:slug` | `/cong-ty-moi-gioi/ct-demo` | `BrokerAgencyProfilePage` |

## Vercel SPA Fallback
- Configured in `vercel.json`: rewrites all non-asset/non-API routes to `/index.html`.
- `/sw.js` served with `no-cache, no-store, must-revalidate`.
- `/assets/*` served with `public, max-age=31536000, immutable`.
