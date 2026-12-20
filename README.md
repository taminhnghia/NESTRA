# NESTRA — Smart Rental & Living Platform (V1.2.0)

> **Tổ ấm thông minh. Cuộc sống tốt hơn.** — *Smarter Homes. Better Living.*  
> **Tìm đúng nhà. Sống đúng chất.**

NESTRA V1.2.0 là nền tảng tìm thuê và quản lý nhà ở thông minh chạy **100% ở chế độ FUNCTIONAL DEMO** (React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React, Leaflet + OpenStreetMap, IndexedDB/localStorage). Không yêu cầu dịch vụ trả phí hay API key để chạy trải nghiệm đầy đủ.

## Tính năng nổi bật V1.2.0

- **5 bản vá nghiệp vụ P0**: kiểm tra ngày giờ đặt lịch theo `Asia/Ho_Chi_Minh`, kiểm tra `ListingUnit` & phòng khả dụng khi đặt lịch (kể cả tin nhiều phòng), đồng bộ atomic sức chứa `ViewingSlot`, máy trạng thái lịch hẹn nghiêm ngặt (`APPOINTMENT_ALLOWED_TRANSITIONS`), và sửa lỗi lọc `maxPrice` (VND) trong `AutoSearchAlert`.
- **Smart Marketplace**: 16 section trang chủ cấu hình động từ Admin (`homepageConfigService`), trang chi tiết độc lập `/phong/:slug` với gallery, video tab, chọn từng phòng, True Cost Calculator V2, mini-map, Q&A, đánh giá xác thực và báo cáo tin sai.
- **Search Engine & Collections**: tìm kiếm không dấu, đồng nghĩa khu vực/thành phố VN, lọc tổng chi phí tháng tách biệt tin thiếu dữ liệu (`needsConfirmation`), đồng bộ filter lên URL, và bộ sưu tập động (`/bo-suu-tap/:slug`, `/khu-vuc/:slug`, `/gan-truong/:slug`).
- **Smart Maps (Leaflet + OSM)**: bản đồ lazy-loaded `/ban-do` có clustering theo lưới, price pills, tìm kiếm theo vùng bản đồ, bán kính quanh địa điểm/trường học (Haversine đường chim bay — không bao giờ giả lập thời gian di chuyển).
- **Favorites & Tour Planner**: danh sách yêu thích cá nhân CRUD (`/da-luu`) có ghi chú và theo dõi biến động giá; công cụ lập kế hoạch đi xem nhiều phòng (`/lich-xem/ke-hoach`) gợi ý thứ tự đường chim bay, checklist 15 mục và xuất file `.ics` (RFC 5545).
- **AI Matching V2 & Verified Reviews**: phân tích prompt tiếng Việt (UEH, ngân sách, số người, tiện ích), 7 trọng số tùy chỉnh, chấm điểm `dataCompleteness`; đánh giá xác thực bắt buộc đã xem phòng xong hoặc đang thuê/có hợp đồng, chủ nhà được phản hồi nhưng không được ẩn đánh giá tiêu cực.
- **Admin Marketplace V1.2, SEO & PWA**: tab quản trị Marketplace V1.2 trong `/admin`, cảnh báo chất lượng dữ liệu (`runDataQualityWarnings`), metadata/OG/Schema.org động, sitemap XML helper, `manifest.webmanifest`, icon PNG PWA và service worker (`public/sw.js`) chỉ cache tài nguyên tĩnh.

## Chạy cục bộ

```bash
npm install
npm run dev      # Dev server (cổng 3000)
npm test         # 45 bài kiểm thử nghiệp vụ (tsx tests/businessRules.test.ts)
npm run lint     # Kiểm tra kiểu TypeScript (tsc --noEmit)
npm run build    # Build production (vite build)
```

## Tài khoản Demo

Sử dụng **Demo Account Switcher** ngay trên giao diện để chuyển giữa Người tìm thuê (`usr-seeker-1`), Người thuê đang ở (`usr-tenant-1`), Chủ nhà (`usr-landlord-1`) và Quản trị viên (`usr-admin`).

## Tài liệu kỹ thuật

- [`CHANGELOG.md`](./CHANGELOG.md)
- [`docs/MARKETPLACE_V1.2.md`](./docs/MARKETPLACE_V1.2.md)
- [`docs/SEARCH_ENGINE.md`](./docs/SEARCH_ENGINE.md)
- [`docs/SMART_MAPS.md`](./docs/SMART_MAPS.md)
- [`docs/AI_MATCHING.md`](./docs/AI_MATCHING.md)
- [`docs/BOOKING_STATE_MACHINE.md`](./docs/BOOKING_STATE_MACHINE.md)
- [`docs/SEO_STRATEGY.md`](./docs/SEO_STRATEGY.md)
- [`docs/TEST_RESULTS_V1.2.md`](./docs/TEST_RESULTS_V1.2.md)
- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md)
- [`docs/BUSINESS_RULES.md`](./docs/BUSINESS_RULES.md)
- [`docs/DATABASE_SCHEMA.md`](./docs/DATABASE_SCHEMA.md)
- [`docs/EXTERNAL_SERVICES.md`](./docs/EXTERNAL_SERVICES.md)
- [`docs/IMPLEMENTATION_STATUS.md`](./docs/IMPLEMENTATION_STATUS.md)
- [`docs/KNOWN_LIMITATIONS.md`](./docs/KNOWN_LIMITATIONS.md)
- [`docs/PRODUCTION_CHECKLIST.md`](./docs/PRODUCTION_CHECKLIST.md)
