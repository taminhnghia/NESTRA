# Architecture — NESTRA V1.2.0

## Tổng quan kiến trúc
- **Frontend SPA**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React, Leaflet (lazy-loaded trong `SmartMapPage.tsx`).
- **Quản lý trạng thái**: `src/contexts/AppStoreContext.tsx` làm single source of truth cho `UnifiedDatabaseState`, lưu trữ cục bộ qua IndexedDB / localStorage adapter (`src/repositories/`), kèm hydration tự động `hydrateV12Defaults`.
- **Routing client-side**: `src/utils/router.ts` hỗ trợ đường dẫn chia sẻ được (`/phong/:slug`, `/ban-do`, `/bo-suu-tap/:slug`, `/khu-vuc/:slug`, `/gan-truong/:slug`, `/da-luu`, `/lich-xem/ke-hoach`, `/ai-match`, `/host`, `/tenant`, `/admin`) và chuyển hướng ngược từ legacy hash (`#ban-do`).

## Tầng Services (`src/services/`) — 22 modules
- **Vận hành & P0**: `authService.ts`, `propertyService.ts`, `availabilityService.ts`, `bookingService.ts`, `tenantService.ts`, `contractService.ts`, `utilityService.ts`, `invoiceService.ts`, `paymentService.ts`, `maintenanceService.ts`, `notificationService.ts`, `integrityService.ts`.
- **Marketplace V1.2**: `listingService.ts`, `searchService.ts`, `locationService.ts`, `costCalculatorService.ts`, `collectionService.ts`, `favoritesService.ts`, `reviewService.ts`, `tourPlannerService.ts`, `aiMatchingService.ts`, `homepageConfigService.ts`.

## Tầng Tiện ích & PWA
- `src/utils/vietnamTime.ts` (múi giờ `Asia/Ho_Chi_Minh`)
- `src/utils/seo.ts` (meta/OG/JSON-LD/sitemap XML)
- `src/hooks/usePWAInstall.ts`, `src/hooks/useOnlineStatus.ts`
- `public/sw.js` (static asset cache only), `public/manifest.webmanifest`, `public/robots.txt`

## Kiểm thử & chất lượng
- `tests/businessRules.test.ts` chạy bằng `tsx`, gồm 45 test độc lập phủ cả nghiệp vụ V1.1 và V1.2.
