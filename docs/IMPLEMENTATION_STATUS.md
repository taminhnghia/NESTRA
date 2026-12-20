# NESTRA – Implementation Status

| Module | Trạng thái | Ghi chú |
| :--- | :--- | :--- |
| Brand Identity & Centralized Config (`src/config/brand.ts`, `BrandLogo.tsx`) | `IMPLEMENTED` | Logo SVG phẳng không gradient, hỗ trợ Super Admin cập nhật trực tiếp |
| Marketplace Home, Search & Filters | `FUNCTIONAL_DEMO` | Lọc thành phố/quận, loại hình, giá, diện tích, tiện ích, đã lưu |
| Property Detail, NESTRA Reels & Viewing Booking | `FUNCTIONAL_DEMO` | Gallery, video chapters, hiện số, đặt lịch lưu `localStorage` |
| True Cost Calculator (`src/utils/costCalculator.ts`) | `IMPLEMENTED` | Tính tổng chi phí/tháng, chi phí/người, tiền cọc ban đầu, tách khoản chưa rõ |
| Compare Rooms (`CompareModal.tsx`) | `FUNCTIONAL_DEMO` | So sánh 2–5 phòng cùng lúc, tô nổi giá/diện tích/tổng chi phí tốt nhất |
| NESTRA AI (`NestraAIPage.tsx`) | `FUNCTIONAL_DEMO` | Phân tích tiếng Việt có/không dấu bằng rule-based parser + trọng số tùy chỉnh |
| NESTRA Match (Tìm trọ tự động) | `FUNCTIONAL_DEMO` | Tạo, tạm dừng, xóa tiêu chí và áp dụng lọc ngay |
| NESTRA Host Portal (`HostPortalPage.tsx`) | `FUNCTIONAL_DEMO` | KPI động, biểu đồ thu/lập hóa đơn, phòng & tòa nhà, hợp đồng/cọc riêng, hóa đơn/thanh toán một phần, chỉ số điện nước, bảo trì |
| NESTRA Tenant Portal (`TenantPortalPage.tsx`) | `FUNCTIONAL_DEMO` | Hợp đồng, thanh toán demo hóa đơn, biểu đồ điện, gửi yêu cầu bảo trì đồng bộ Host |
| Guide Center (`/huong-dan`) | `IMPLEMENTED` | Tìm kiếm, tab Người thuê/Chủ trọ, FAQ Accordion |
| Super Admin Console (`AdminPortalPage.tsx`) | `FUNCTIONAL_DEMO` | Feature Flags, tình trạng tích hợp trung thực, kiểm duyệt Verify, cấu hình thương hiệu, sao lưu JSON & Reset Demo |
| PostgreSQL Schema (`database/schema.sql`) | `PRODUCTION_READY_AFTER_CONFIGURATION` | Cần triển khai Supabase/Postgres thực |
| Live Payments, SMS, Email, E-Signature, Maps Routing | `BLOCKED_BY_EXTERNAL_SERVICE` | Cần cấu hình credentials production |
