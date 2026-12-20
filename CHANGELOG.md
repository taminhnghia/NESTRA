# Changelog — NESTRA Platform

## [1.2.0] — Smart Marketplace & Rental Experience (2026-12-20)

### Fixed (5 P0 Business Fixes)
- **FIX 01**: Kiểm tra ngày và khung giờ đặt lịch/đổi lịch theo múi giờ `Asia/Ho_Chi_Minh` (`src/utils/vietnamTime.ts`, `src/services/bookingService.ts`). Chặn ngày quá khứ và khung giờ đã qua trong ngày hôm nay.
- **FIX 02**: Kiểm tra tính khả dụng của phòng, độ mới xác nhận (>7 ngày ẩn tự động), liên kết `ListingUnit`, và bắt buộc truyền `roomId` rõ ràng khi tin đăng có nhiều phòng.
- **FIX 03**: Đồng bộ atomic `ViewingSlot.bookedCount` từ danh sách `appointments` đang hoạt động (`computeSlotBookedCount` & `syncViewingSlotsBookedCount`). Hủy/từ chối/đổi lịch không bao giờ làm âm hoặc vượt sức chứa slot.
- **FIX 04**: Áp dụng máy trạng thái nghiêm ngặt `APPOINTMENT_ALLOWED_TRANSITIONS` và kiểm tra phân quyền chủ nhà theo tổ chức; chặn chuyển đổi không hợp lệ (ví dụ `CANCELLED -> CONFIRMED`, `COMPLETED -> CANCELLED`, `PENDING -> COMPLETED`) mà không phát sinh thông báo giả.
- **FIX 05**: Sửa lỗi `AutoSearchAlert.maxPrice` bằng hàm chuẩn hóa VND idempotent (`normalizeLegacyPriceToVnd`) và chuyển đổi thành khoảng `[0, maxPriceVnd]` (`convertLegacyAlertToSearchFilter`) để không loại nhầm phòng giá thấp hơn.

### Added
- **Smart Maps (`/ban-do`)**: `SmartMapPage.tsx` (lazy-loaded) tích hợp Leaflet + OpenStreetMap, clustering theo lưới, price pills, tìm kiếm theo vùng bản đồ, vòng tròn bán kính, định vị thiết bị và fallback khi lỗi tile.
- **Property Detail (`/phong/:slug`)**: `PropertyDetailPage.tsx` độc lập với gallery/lightbox, video review tab, chọn phòng con cho tin multi-unit, True Cost Calculator V2, mini-map địa điểm lân cận, Q&A, đánh giá xác thực, báo cáo tin đăng, so sánh, chia sẻ, và nút thêm vào Tour Planner.
- **Home & Collections**: `HomeSections.tsx` hiển thị 16 section cấu hình từ Admin (`homepageConfigService.ts`); `CollectionsPage.tsx` hỗ trợ `/bo-suu-tap/:slug`, `/khu-vuc/:slug`, `/gan-truong/:slug` với `collectionService.ts` (20+ bộ sưu tập động).
- **Search Engine V2**: `searchService.ts` hỗ trợ tìm kiếm không dấu, từ đồng nghĩa tiếng Việt, lọc tổng chi phí tháng tách `completeItems` và `needsConfirmationItems`, và serial hóa filter lên URL.
- **Favorites V2 (`/da-luu`)**: `FavoritesPage.tsx` + `favoritesService.ts` hỗ trợ danh sách yêu thích cá nhân CRUD, ghi chú, chuyển phòng giữa các danh sách và theo dõi chênh lệch giá.
- **Tour Planner (`/lich-xem/ke-hoach`)**: `TourPlannerPage.tsx` + `tourPlannerService.ts` cho phép lên lịch nhiều điểm xem, gợi ý thứ tự đường chim bay (Haversine), checklist 15 mục và xuất `.ics` chuẩn RFC 5545.
- **Verified Reviews & Moderation**: `reviewService.ts` yêu cầu người dùng đã xem phòng xong hoặc có hợp đồng/đang ở; chủ nhà có thể phản hồi nhưng không được ẩn đánh giá tiêu cực.
- **AI Matching V2**: `aiMatchingService.ts` & `NestraAIPage.tsx` nâng cấp parser tiếng Việt (sửa lỗi regex khớp trên chuỗi không dấu `norm`), 7 trọng số tùy chỉnh, hard/soft constraints và `dataCompleteness`.
- **Compare Modal V2**: `CompareModal.tsx` dùng `UserCostProfile` và nút "Chỉ hiện điểm khác nhau".
- **Admin Marketplace V1.2**: bổ sung tab **Marketplace V1.2** trong `AdminPortalPage.tsx` (Homepage Manager, Collection CRUD, Search Synonyms, Booking/Availability Policies, Cost Defaults, SEO Config, Review Moderation và cảnh báo chất lượng dữ liệu `runDataQualityWarnings`).
- **SEO & PWA**: `src/utils/seo.ts` (dynamic meta/OG/JSON-LD/sitemap XML), `public/manifest.webmanifest`, `public/sw.js` (chỉ cache tài nguyên tĩnh), `public/robots.txt`, 4 icon PNG RGBA hợp lệ (`192`, `512`, `maskable`, `apple-touch-icon`), `OfflineIndicator.tsx`, `PWAInstallButton.tsx`.
- **Tests**: mở rộng từ 15 lên **45 bài kiểm thử** trong `tests/businessRules.test.ts` (100% PASS).

### Changed
- Cập nhật nhận diện & token thiết kế V1.2 trong `src/config/brand.ts`, `src/index.css`, `src/components/BrandLogo.tsx`.
- Bổ sung `'INACTIVE'` vào `RoomStatus` (`src/types/saas.ts`) và `ROOM_STATUS_META` (`src/data/demoDatabase.ts`).
- `package.json`: nâng phiên bản lên `1.2.0`, thêm `leaflet` và `@types/leaflet`.

## [1.1.0] — Core Architecture & Business Integration
- Chuẩn hóa thương hiệu NESTRA, tách services/repositories/contexts, tích hợp IndexedDB, 15 bài test nghiệp vụ nền tảng.
