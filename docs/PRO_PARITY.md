# NESTRA V4 Unified — Ma trận đối chiếu tính năng (`NESTRA` ↔ `NESTRA-Pro`)

- **Target Repository**: `https://github.com/taminhnghia/NESTRA` (`main` baseline SHA: `09dfdab0ec59f6f4c51247e85569fe3e9a659612`)
- **Reference Repository (chỉ đọc, không sửa/xóa)**: `https://github.com/taminhnghia/NESTRA-Pro` (`main` SHA: `2af7789a5b14e857882e0c03915ba8eccaabb8c5`, `364` tệp, `0` PR mở)
- **Nguyên tắc hợp nhất**: Một ứng dụng duy nhất, một router, một phiên đăng nhập Supabase Auth, một hệ RBAC, một sổ cái (ledger). Giữ nguyên `/demo` đóng băng (`demo/DEMO_FROZEN.json`), không kích hoạt thanh toán thật (`PAYMENT_MODE=DISABLED`), không tự động khóa cửa vì công nợ.

## 1. Màn hình & Tuyến đường (Routes)

| Nhóm | Route / Alias trong `NESTRA-Pro` | Nguồn (`NESTRA-Pro`) | Đích trong `NESTRA` | Vai trò truy cập | Trạng thái | Ghi chú thực/giả lập |
| --- | --- | --- | --- | --- | --- | --- |
| Public Discovery | `/`, `/tim-kiem` | `HomePage`, `SearchPage` | `src/App.tsx` | Public | Đã có & hợp nhất | Dữ liệu thật qua Supabase hoặc empty-state trên OFFICIAL |
| Danh mục rút gọn | `/phong-tro`, `/studio`, `/can-ho`, `/duplex`, `/ky-tuc-xa`, `/co-living`, `/nha-nguyen-can` | `src/App.tsx` redirects | `src/utils/router.ts`, `src/App.tsx` | Public | **Đã bổ sung V4** | Redirect giữ filter & reload deep-link |
| Bản đồ | `/ban-do` | `MapPage`, `GeoProviderAdapter.ts` | `src/components/maps/SmartMapPage.tsx` | Public | Đã có | OpenFreeMap / OSM (giữ attribution, bỏ khẩu hiệu "bản đồ miễn phí") |
| Video & Bảng giá & Đăng tin | `/video`, `/bang-gia-thue`, `/bang-gia`, `/dang-tin` | `VideoReelsPage`, `CommunityPages` | `src/utils/router.ts`, `src/App.tsx` | Public / Host | **Đã bổ sung V4** | Alias ánh xạ về module sẵn có của NESTRA |
| Tìm bằng AI / So sánh / Đã lưu | `/tim-bang-ai`, `/so-sanh`, `/da-luu`, `/o-ghep`, `/dich-vu` | `AISearchPage`, `CompareFavoritesPage`, `CommunityPages` | `src/App.tsx` | Public / Auth | Đã có | Giữ nguyên route cũ & bổ sung redirect |
| QR / Mô phỏng thuê | `/qr/:token`, `/tools/rental-business-simulator` | `QRResolverPage`, `RentalSimulatorPage` | `src/utils/router.ts`, `src/App.tsx` | Public | **Đã bổ sung V4** | `/tools/rental-business-simulator` gắn nhãn mô phỏng |
| Auth & Tài khoản | `/auth`, `/login`, `/register`, `/forgot-password`, `/auth/callback`, `/onboarding`, `/account/*` | `AuthPage` | `PublicAuthPage`, `OnboardingPage`, `AccountCenterPage` | Public / Auth | Đã có + `/auth` alias | Google OAuth PKCE & Google One Tap (không có nút đăng nhập nhanh công khai) |
| Host / Operator ERP | `/host`, `/host/*` | `HostPortal` | `HostPortalPage`, `OperatorERPWorkbench` | `org_owner`, `property_manager`, `building_manager`, `receptionist`, `accountant` | Đã có | Tách quyền tài chính / vận hành, chuyển đổi org xóa cache cũ |
| Tenant Portal | `/tenant`, `/tenant/*` | `TenantPortal` | `TenantPortalPage` | `tenant` | Đã có + Safety Banner | Mọi thiết bị IoT/khóa chưa liên kết gắn nhãn **Mô phỏng**; **cấm tự động khóa cửa vì công nợ** |
| Owner Portal | `/owner`, `/owner/*` | `OwnerPortal` | `OwnerPortalPage` | `property_owner` | Đã có | Cách ly 2 phía (không lộ biên lợi nhuận nội bộ/hoa hồng môi giới) |
| Broker Portal | `/broker`, `/broker/*` | `BrokerPortal` | `BrokerPortalPage` | `broker` | Đã có | Cấm tự duyệt hoa hồng (`SELF_APPROVAL_FORBIDDEN`) |
| Partner Portal | `/partner`, `/partner/*` | `PartnerPortal` | `PartnerCenterPage` | `partner` | **Đã bổ sung V4 alias** | Phân quyền tách biệt khỏi `service_provider` |
| Service Provider Portal | `/provider`, `/provider/*` | `ServiceProviderPortal` | `PartnerCenterPage` (mode provider) | `service_provider` | **Đã bổ sung V4 alias** | Phân quyền riêng (`maintenance`/dịch vụ) tách khỏi `partner` |
| Admin Portal | `/admin`, `/admin/*` | `AdminPortal` | `AdminPortalPage` | `platform_admin` / `super_admin` | Đã có | Production Readiness V2 (SQL `023`), Operations Center, Email/Support/Refund, Translations |

## 2. Toàn bộ 29 Tài nguyên nghiệp vụ (`shared/unified/businessResourceRouter.ts`)

Nguồn gốc: `NESTRA-Pro/shared/api/businessResourceRouter.ts` → Đích: `shared/unified/businessResourceRouter.ts` & `api/v1/resource.ts`.
Tất cả truy vấn bắt buộc có `organization_id` scoping (trừ truy vấn platform_admin có chỉ định org hợp lệ), column allowlist (chống mass assignment), parameterized SQL (`$1, $2...`) và giới hạn phân trang.

| # | Resource | Bảng DB | Quyền ghi | Ghi chú bất biến / bảo vệ |
| --- | --- | --- | --- | --- |
| 1 | `organizations` | `organizations` | `ADMIN` | Soft delete |
| 2 | `organization_memberships` (alias `memberships`) | `organization_memberships` | `ADMIN` | Quota `staff` |
| 3 | `properties` | `properties` | `OPS` | Soft delete |
| 4 | `buildings` | `buildings` | `OPS` | Quota `buildings`, soft delete |
| 5 | `floors` | `floors` | `OPS` | Org-scoped |
| 6 | `rooms` | `rooms` | `OPS` | Quota `rooms`, soft delete |
| 7 | `beds` | `beds` | `OPS` | Org-scoped |
| 8 | `listings` | `listings` | `OPS` | Soft delete |
| 9 | `tenants` | `tenants` | `OPS` | Soft delete |
| 10 | `contracts` | `contracts` | `OPS + accountant` | Tạo/gia hạn chuẩn qua command atomic |
| 11 | `master_leases` | `master_leases` | `FIN` | Org-scoped |
| 12 | `deposits` | `deposits` | `FIN` (read-only CRUD) | Ghi qua command atomic |
| 13 | `invoices` | `invoices` | `FIN` | **Chặn sửa trực tiếp kỳ đã khóa (`PERIOD_CLOSED`)** |
| 14 | `payments` | `payments` | `FIN` (read-only CRUD) | Ghi qua `PAYMENT_POST` / `PAYMENT_REVERSE` |
| 15 | `utility_meters` | `utility_meters` | `OPS` | Org-scoped |
| 16 | `meter_readings` | `meter_readings` | `OPS + maintenance` | Org-scoped |
| 17 | `maintenance_tickets` | `maintenance_tickets` | `OPS + maintenance + service_provider + tenant` | Scope theo tenant/provider |
| 18 | `visitors` | `visitors` | `OPS + tenant` | Org-scoped |
| 19 | `broker_leads` | `broker_leads` | `OPS + broker` | Scope theo broker |
| 20 | `broker_commissions` | `broker_commissions` | `FIN` (read-only CRUD) | Ghi qua `BROKER_COMMISSION` (chặn tự duyệt) |
| 21 | `owner_settlements` | `owner_settlements` | `FIN` (read-only CRUD) | Ghi qua `OWNER_SETTLEMENT` |
| 22 | `minimart_products` | `minimart_products` | `OPS + sales_staff + partner` | Org-scoped |
| 23 | `minimart_orders` | `minimart_orders` | `OPS + sales_staff + tenant` (read-only CRUD) | Ghi qua `MINIMART_ORDER` |
| 24 | `notification_outbox` | `notification_outbox` | `ADMIN` (read-only CRUD) | Ghi qua `EMAIL_DISPATCH` |
| 25 | `documents` | `documents` | `OPS` (read-only CRUD) | Ghi qua upload pipeline xác thực |
| 26 | `ledger_entries` | `ledger_entries` | `[]` (**bất biến**) | Cấm sửa/xóa trực tiếp; khóa theo kỳ |
| 27 | `audit_logs` | `audit_logs` | `[]` (**append-only**) | Cấm sửa/xóa trực tiếp |
| 28 | `reservations` | `reservations` | `OPS` | Tạo qua `RESERVATION_CREATE` (chặn double-booking trùng lịch) |
| 29 | `contract_signatures` | `contract_signatures` | `[]` (**bất biến**) | Ghi qua `CONTRACT_SIGN` (hash bằng chứng) |

## 3. Toàn bộ 18 Lệnh nghiệp vụ Atomic (`shared/unified/commandEngine.ts`)

Nguồn gốc: `NESTRA-Pro/shared/cloudHandlersV2.ts` & `TransactionEngineV4.ts` → Đích: `shared/unified/commandEngine.ts` & `api/v1/commands.ts`.

| # | Command | Quyền | Idempotency | Quy tắc an toàn cốt lõi |
| --- | --- | --- | --- | --- |
| 1 | `CONTRACT_CREATE` | `OPS` | Có | Chặn tạo trùng phòng đang có hợp đồng ACTIVE |
| 2 | `CONTRACT_RENEW` | `OPS` | Có | Optimistic revision check (`expectedRevision`) |
| 3 | `RESIDENT_CHECKOUT` | `OPS` | Có | Ghi quyết toán cọc hoàn/giữ & trả trạng thái phòng |
| 4 | `INVOICE_ISSUE` | `FIN` | Có | Chặn phát hành vào kỳ đã khóa (`PERIOD_CLOSED`) |
| 5 | `PAYMENT_POST` | `FIN` | Có | Ghi nhận phiếu thu + bút toán sổ cái atomic |
| 6 | `PAYMENT_REVERSE` | `ADMIN + accountant` | Có | Bút toán đảo chiều, **không xóa lịch sử thanh toán** |
| 7 | `PERIOD_CLOSE` | `FIN` | Có | Đóng kỳ kế toán; khóa chỉnh sửa `invoices`/`ledger_entries` kỳ đó |
| 8 | `OWNER_SETTLEMENT` | `FIN` | Có | Tính doanh thu - chi phí - phí quản lý; tách riêng tiền cọc hoàn lại |
| 9 | `BROKER_COMMISSION` | `FIN` | Có | **Chặn tự duyệt (`actorUserId === brokerUserId` → `403`)** |
| 10 | `MINIMART_ORDER` | `OPS + sales_staff + tenant` | Có | Kiểm tồn kho atomic, tính giá server-side |
| 11 | `PAYOS_STATUS` | `FIN` | Không (đọc) | Đọc trạng thái mô phỏng/cổng payOS qua adapter cô lập |
| 12 | `PAYOS_CANCEL` | `FIN` | Có | Hủy intent chưa hoàn tất (không hoàn tiền thật khi `DISABLED`) |
| 13 | `EMAIL_DISPATCH` | `ADMIN + OPS` | Có | Xếp hàng `notification_outbox`; không gửi email thật khi chưa cấu hình Resend |
| 14 | `CONNECT_RETRY_DLQ` | `ADMIN` | Có | Đưa sự kiện Connect DLQ vào hàng đợi thử lại |
| 15 | `RESERVATION_CREATE` | `OPS` | Có | **Chặn double-booking trùng khoảng ngày cùng phòng (`409 RESERVATION_OVERLAP`)** |
| 16 | `CONTRACT_SIGN` | `OPS + FIN + tenant + owner` | Có | Ghi bằng chứng SHA-256 bất biến vào `contract_signatures` |
| 17 | `PAYMENT_HISTORY` | `FIN + tenant + property_owner` | Không (đọc) | Trả lịch sử có kiểm tra quyền theo org |
| 18 | `EMAIL_TEMPLATE_PREVIEW` | `OPS + FIN` | Không (đọc) | Hỗ trợ 6 bản hiển thị: `vi`, `en`, `zh-Hans`, `zh-Hant`, `ko`, `ru` |

## 4. Module nền tảng bổ sung (`BI`, `SaaS`, `Connect V3`, `PayOS Simulator`, `Geo`)

| Module nguồn (`NESTRA-Pro`) | Đích (`NESTRA`) | Trạng thái | Ghi chú |
| --- | --- | --- | --- |
| `shared/services/BIReportingEngine.ts` + `api/v1/bi.ts` | `shared/unified/biReporting.ts` + `api/v1/bi.ts` | Ported | Loại tiền cọc hoàn lại khỏi doanh thu & NOI |
| `shared/services/SaaSServerEngine.ts` + `api/v1/saas.ts` | `shared/unified/saasQuota.ts` + `api/v1/saas.ts` | Ported | Giới hạn quota (tòa nhà, phòng, nhân sự) |
| `shared/services/ConnectV3Engine.ts` + `api/v1/connect/events.ts` | `shared/unified/commandEngine.ts` (`CONNECT_RETRY_DLQ`) | Ported (logic DLQ) | Giữ tổng số serverless function đúng trần Hobby `12` |
| `shared/services/PayOSPaymentEngine.ts` | `shared/unified/payosSimulator.ts` | Ported (cô lập mô phỏng 8 kịch bản) | `success`, `cancel`, `underpaid`, `expired`, `offline`, `duplicate`, `out-of-order`, `refund` trên `SIMULATED_LEDGER` riêng |
| `shared/services/GeoProviderAdapter.ts` | Giữ `SmartMapPage.tsx` + attribution | Tuân thủ trung thực | Không tự bịa route đường bộ hay khẩu hiệu "bản đồ miễn phí" |

## 5. Đa ngôn ngữ 6 bản hiển thị (5 ngôn ngữ)

- `vi` — **Tiếng Việt** (mặc định, đã xác thực)
- `en` — **English** (đã xác thực)
- `zh-Hans` — **简体中文** (Cần người bản ngữ duyệt trước khi launch thương mại)
- `zh-Hant` — **繁體中文** (Độc lập với `zh-Hans`; cần người bản ngữ duyệt)
- `ko` — **한국어** (Cần người bản ngữ duyệt)
- `ru` — **Русский** (Cần người bản ngữ duyệt)
- Giữ nguyên tên riêng, địa chỉ thực, UGC và hợp đồng đã ký; giữ nguyên **đơn vị tiền tệ gốc** của giao dịch khi định dạng `Intl`.

## 6. Trạng thái kiểm chứng thực tế

- **Local Unit & Typecheck**: Chạy trực tiếp trong sandbox (xem `PRODUCTION_READINESS_REPORT.md` và `HUONG-DAN-NESTRA.md`).
- **Live Infrastructure (Vercel, Supabase SQL `023`, Resend SMTP, live payOS, GitHub PR)**: `BLOCKED / OWNER ACTION REQUIRED` — môi trường sandbox không có `.git`, không có Vercel CLI, không có khóa Supabase production/payOS và không bật thanh toán thật.
- **Playwright Chromium/WebKit E2E**: Kiểm tra và ghi trung thực trạng thái binary nếu không khả dụng trong sandbox.
