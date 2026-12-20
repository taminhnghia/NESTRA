# NESTRA — Implementation Status (V1.1.0)

Báo cáo trung thực trạng thái từng phân hệ:

| Module | Trạng thái | Ghi chú |
| :--- | :--- | :--- |
| Brand Identity & Config (`src/config/brand.ts`, `BrandLogo.tsx`) | `IMPLEMENTED` | Logo SVG phẳng không gradient, zero tên cũ trong UI công khai |
| Unified Schema v2 & Seed (`src/types/domain.ts`, `src/data/seed/nestraSeed.ts`) | `IMPLEMENTED` | 3 tổ chức, 13 user (9 vai trò), 7 tòa nhà, 54 phòng, 28 hợp đồng, 11 tin đăng |
| IndexedDB Persistence + Legacy Migration | `IMPLEMENTED` | `nestra_v2` + fallback `localStorage`/memory; migrate 8 khóa cũ không phá hủy |
| Pure Business Services (`src/services/*.ts`) | `IMPLEMENTED` | 14 services + 15/15 test tự động `npm test` PASS |
| SPA Routing (`/phong/:slug`, `/toa-nha/:slug`, `/chu-nha/:slug`, `/lich-xem`...) | `IMPLEMENTED` | Kèm legacy hash redirect và `vercel.json` rewrite |
| RBAC & Organization Isolation (`Guards.tsx`, `DemoAccountSwitcher.tsx`) | `FUNCTIONAL_DEMO` | Kiểm tra quyền phía client trong Demo Mode; production cần enforce tại server/RLS |
| Marketplace, Filters, 72h/7d Freshness & Compare | `FUNCTIONAL_DEMO` | Lọc đa tiêu chí, cảnh báo ageing, tự ẩn stale >7 ngày, so sánh 2–5 phòng |
| True Cost Calculator (`costCalculatorService.ts`) | `IMPLEMENTED` | Tách tiền cọc khỏi chi phí hàng tháng, đánh dấu phí `UNKNOWN` |
| Viewing Booking & Notification Center | `FUNCTIONAL_DEMO` | Kiểm tra trùng/slot, gửi thông báo hai chiều Host ↔ Seeker |
| NESTRA AI (`NestraAIPage.tsx`) | `FUNCTIONAL_DEMO` | Rule-based Vietnamese parser (chưa nối LLM API thực) |
| NESTRA Host Portal (`HostPortalPage.tsx`) | `FUNCTIONAL_DEMO` | Đồng bộ giá live, xác nhận hàng loạt, hợp đồng, hóa đơn, sổ quỹ thanh toán/hoàn tiền, điện nước, bảo trì |
| NESTRA Tenant Portal (`TenantPortalPage.tsx`) | `FUNCTIONAL_DEMO` | Cô lập chặt theo hợp đồng, empty state + mã mời, biên lai, lịch sử điện nước, bảo trì |
| Super Admin Console (`AdminPortalPage.tsx`) | `FUNCTIONAL_DEMO` | KPI sống, Verify, Integrity Check, AuditLog, Feature Flags, backup JSON/reset |
| PostgreSQL Blueprint (`database/schema.sql`) | `PARTIAL` | Có file schema khởi tạo, chưa kết nối DB server thực |
| Production Adapters (`src/repositories/productionRepository.ts`) | `EXTERNAL_SERVICE_REQUIRED` | Fail-loud stub; cần backend & credentials thật |
| Thanh toán thật, SMS/Email OTP, E-Signature pháp lý, Maps routing, ERP/n8n | `NOT_IMPLEMENTED` | Bị chặn bởi dịch vụ bên ngoài (`EXTERNAL_SERVICE_REQUIRED`) |
