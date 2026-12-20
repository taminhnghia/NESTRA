# NESTRA Marketplace V1.2 Overview

## Mục tiêu phiên bản
Nâng cấp trải nghiệm khám phá và tìm thuê từ nền tảng CRUD demo V1.1 lên trải nghiệm Marketplace thông minh hoàn chỉnh V1.2, giữ nguyên dữ liệu demo cục bộ, khả năng chạy offline-first cho tài nguyên tĩnh và không phụ thuộc API trả phí.

## Thiết kế & Brand Tokens V1.2
- Deep Navy: `#102A43`
- Emerald: `#00A982`
- Dark Emerald: `#007F64`
- Mint: `#E5F8F2`
- Coral: `#FF6846`
- White: `#FFFFFF`, Cloud: `#F5F7FA`, Text: `#0F172A`, Secondary Text: `#64748B`, Border: `#E2E8F0`
- Logo hình học phẳng SVG (`src/components/BrandLogo.tsx`), không sử dụng gradient.

## Bản đồ màn hình & Routes
| Đường dẫn | Component | Chức năng |
| --- | --- | --- |
| `/` | `HomeSections.tsx` | 16 section cấu hình động từ Admin, hero search, thống kê giá trực tiếp từ DB |
| `/ban-do` | `maps/SmartMapPage.tsx` (lazy) | Bản đồ Leaflet/OSM, price pills, clustering, lọc theo bounds & bán kính |
| `/phong/:slug` | `PropertyDetailPage.tsx` | Trang chi tiết độc lập, multi-unit picker, True Cost Calculator, reviews, Q&A |
| `/bo-suu-tap/:slug` | `CollectionsPage.tsx` | Bộ sưu tập động (dưới 3tr, đã xác thực, nuôi thú cưng...) |
| `/khu-vuc/:slug` | `CollectionsPage.tsx` | Khám phá theo quận/khu vực |
| `/gan-truong/:slug` | `CollectionsPage.tsx` | Phòng gần trường đại học (dữ liệu tọa độ `DEMO_APPROXIMATE`) |
| `/da-luu` | `FavoritesPage.tsx` | Danh sách yêu thích cá nhân CRUD, ghi chú, theo dõi đổi giá |
| `/lich-xem` | `BookingsPage.tsx` | Quản lý lịch xem phòng, đổi lịch chuẩn múi giờ VN |
| `/lich-xem/ke-hoach` | `TourPlannerPage.tsx` | Lập lịch đi xem nhiều phòng, gợi ý thứ tự đường chim bay, checklist 15 mục, xuất `.ics` |
| `/ai-match` | `NestraAIPage.tsx` | AI Matching V2 (rule-based local NLP + 7 trọng số tùy chỉnh) |
| `/admin` | `AdminPortalPage.tsx` | Thêm tab **Marketplace V1.2** quản trị cấu hình toàn sàn |

## Dữ liệu thật vs Dữ liệu Demo
- Mọi khoảng cách trong bản đồ và Tour Planner đều dùng công thức Haversine (đường chim bay). Nếu thiếu tọa độ sẽ trả về `null`, không bao giờ tự bịa số km.
- Không hiển thị thời gian di chuyển giả lập (vì chưa kết nối Routing Provider như OSRM/Mapbox/Google Directions).
- Tọa độ các trường học/địa điểm trong `DEFAULT_LANDMARKS` đều gắn nhãn `source: 'DEMO_APPROXIMATE'` và `isDemo: true`.
