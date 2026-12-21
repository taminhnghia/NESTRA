# CHANGELOG — NESTRA Platform

## [1.5.0] — 2026-12-21
### Đã sửa (P0 Audit V1.4)
- **Rental Request Marketplace (`rentalRequestService.ts`, `RentalRequestsPage.tsx`)**: Kiểm tra đầy đủ RBAC/tổ chức/quyền sở hữu/ủy quyền môi giới (`brokerId`, `agencyId`, `active`), chặn tự đề xuất, chọn đúng phòng/giường trống (không mặc định lấy phòng đầu tiên), tính True Cost Engine & cảnh báo vượt ngân sách/phí chưa rõ, vòng đời 8 trạng thái kèm lịch sử, chặn chấp nhận đề xuất hết hạn.
- **Roommate Marketplace (`roommateService.ts`, `RoommateMarketplacePage.tsx`)**: Đủ 7 tab (Khám phá, Hồ sơ của tôi, Đã lưu, Lời mời đã gửi/nhận, Đã kết nối, Đã chặn), nối UI phản hồi lời mời, thu hồi/hủy kết nối/bỏ chặn/tạm ẩn, chặn ngược hai chiều, và **máy tính chia hóa đơn 5 chế độ** khớp chính xác từng đồng VND (`EQUAL`, `BY_AREA`, `BY_DAYS`, `CUSTOM_RATIO`, `ITEMIZED`).
- **Living Services (`livingServiceService.ts`, `LivingServicesPage.tsx`)**: Workflow 9 trạng thái chặt chẽ (`REQUESTED → RECEIVED → QUOTED → ACCEPTED → SCHEDULED → IN_PROGRESS → COMPLETED` + `CANCELLED`/`DISPUTED`), chi tiết đối tác (`/dich-vu/:slug`), tab Yêu cầu của tôi (`/dich-vu/yeu-cau-cua-toi`), báo giá, hẹn lịch, đánh giá và báo sự cố.

### Đã thêm (V1.5.0 Smart Rental Experience)
- **NESTRA Chat (`/tin-nhan`, `/tin-nhan/:id`)**: RBAC theo thành viên hội thoại, quick replies, thẻ chi phí thực tế, lưu trữ/chặn/báo cáo (Demo cục bộ).
- **NESTRA Offer (`/de-nghi-gia`, `/de-nghi-gia/:id`)**: Thương lượng giá thuê có lịch sử vòng lặp, khóa bất biến khi chấp nhận, chặn tự chấp nhận & quá hạn.
- **NESTRA Tour V1.5 (`/hanh-trinh-xem-phong`, `/hanh-trinh-xem-phong/:id`)**: Lập lộ trình 1–10 phòng, sắp xếp lại, cảnh báo trùng giờ, giữ nguyên lịch đã xác nhận khi chủ khác từ chối, ghi chú riêng tư & xuất `.ics`.
- **NESTRA Commute đa điểm (`commuteService.ts`)**: Tối ưu 2 người tối đa 3 địa điểm với tọa độ làm tròn (không lộ GPS gốc) và tổng chi phí thuê + di chuyển ước tính.
- **NESTRA Neighborhood (`/khu-vuc/:slug`)**: Thống kê trung vị, khoảng giá, phân bố loại hình & so sánh khu vực từ dữ liệu thật (không bịa điểm an ninh/ngập lụt/ô nhiễm).
- **NESTRA Trust (`trustService.ts`)**: 8 loại xác minh độc lập (thêm `BROKER_AUTH`), lịch sử thay đổi và xử lý báo cáo vi phạm cho admin.
- **NESTRA Passport (`/ho-so-thue`)**: Tự chọn trường chia sẻ, xem trước bản chủ nhà nhìn thấy, chia sẻ có thời hạn & thu hồi (không chấm điểm tín dụng/con người).
- **NESTRA Move-In (`/chuyen-nha`)**: Checklist 12 nhóm việc, ghi chú, việc tùy chỉnh & liên kết Dịch vụ sinh hoạt.
- **My Rental Journey (`/hanh-trinh-thue`)** & **Demo Center Modal**.
- **Migration & Seed V1.5 (`migrationV15.ts`, `v15Seed.ts`)**: Idempotent `V15_SCHEMA_VERSION = 5`, seed deterministic (25 hội thoại, 100 tin nhắn, 15 offer/10 counter, 8 tour, 20 lời mời/10 kết nối, 20 yêu cầu dịch vụ/10 báo giá, 10 checklist chuyển nhà).
- **Kiểm thử & Tài liệu**: Bổ sung Tests 104–125 (**125/125 PASS**), thêm `docs/DEMO_SCENARIOS.md`, `docs/PRODUCTION_CHECKLIST.md`, `docs/VERCEL_DEPLOYMENT.md`.

## [1.4.0] — 2026-12-21
### Đã sửa (Audit & Bugfixes §03)
- **Quick Booking (`QuickBookingModal.tsx`)**: Nút Đặt lịch xem phòng mở trực tiếp form đặt lịch cho đúng tin/phòng (chọn phòng khi có nhiều phòng, chọn xem trực tiếp / video, không tự tạo lịch khi chưa xác nhận).
- **Location Search & Privacy (`locationSession.ts`, `SmartMapPage.tsx`, `searchService.ts`)**: Tìm quanh đây lưu tọa độ GPS trong `sessionStorage` thay vì URL chia sẻ; giữ nguyên bán kính & sắp xếp khoảng cách khi chuyển sang bản đồ hoặc tải lại trang.
- **Compare URL Sync (`App.tsx`, `CompareModal.tsx`)**: Đồng bộ trạng thái so sánh với `/so-sanh?ids=...` (refresh, back/forward, deep link, nút sao chép liên kết, cảnh báo tin đã xóa/ẩn, giới hạn 4 tin).
- **Unified Cost Engine (`costCalculatorService.ts`, `costCalculator.ts`)**: Chuẩn hóa thành 1 công thức nghiệp vụ duy nhất tách bạch giá thuê niêm yết, tổng chi phí tháng và tổng tiền khi nhận phòng; `calculateTrueCost` giữ vai trò adapter tương thích ngược.

### Đã thêm (V1.4.0 Smart Rental Marketplace)
- **Master Data 20 loại hình & phân cấp phòng/giường** (`src/types/v14.ts`, `src/services/capacityService.ts`): Ngăn bán trùng công suất giữa thuê nguyên phòng và thuê từng giường.
- **Trang chủ & Hero mới (`HeroSearch.tsx`, `HomeSections.tsx`, `homepageConfigService.ts`)**: Headline V1.4, thanh 8 Quick Actions và các section lấy dữ liệu trực tiếp từ store (`pet_friendly`, `furnished_apartments`, `budget_friendly`, `near_workplaces`, `rental_requests`, `living_services`).
- **3 phân hệ mới lazy-load**: Yêu cầu thuê (`/yeu-cau-thue`), Tìm bạn ở ghép + chia tiền phòng (`/o-ghep`), Dịch vụ đời sống 12 danh mục (`/dich-vu`).
- **Cần Thơ & Hải Phòng + Smart Match V1.4**: Mở rộng landmarks/synonyms, hỗ trợ parse `3tr5` / `k`, thang điểm 6 tiêu chí (tổng 100%, không dùng đặc điểm nhạy cảm).
- **Seed deterministic V1.4 (`src/data/seed/v14Seed.ts`)**: 120+ tin đăng, 300+ phòng, 30 yêu cầu thuê, 20 hồ sơ ở ghép, 20 nhà cung cấp dịch vụ, 40+ lịch hẹn (lazy-load, tách khỏi entry chunk).
- **Tách ranh giới NESTRA Pro (`src/services/nestraProSyncService.ts`, `docs/NESTRA_PRO_INTEGRATION.md`)**.
- **Kiểm thử**: Bổ sung Tests 92–103 trong `tests/businessRules.test.ts`.

## [1.3.0] — 2026-12-20
### Đã sửa (P0 từ V1.2)
- **P0.01 Tenant Isolation** (`src/services/tenantService.ts`, `src/services/maintenanceService.ts`): Cô lập `tickets` theo `organizationId`, `visibilityScope` (`PROPERTY_INTERNAL`, `BUILDING_PUBLIC`, `ROOM_NOTICE`, `CONTRACT_PRIVATE`), `contractId`, `occupancyId`, `tenantProfileId`, `reporterUserId`; cô lập `meterReadings` & `invoices` theo hợp đồng/kỳ thuê.
- **P0.02 Reschedule Validation** (`src/services/bookingService.ts`): Dùng chung `validateBookingEligibility` cho tạo lịch, `CONFIRMED`, và `RESCHEDULED`; giữ nguyên slot gốc & không phát thông báo khi bị chặn. Bổ sung phòng thủ `(input.note || '').trim()`.
- **P0.03 ESM & Dependency** (`package.json`, `vite.config.ts`): Gỡ `esbuild` xung đột trực tiếp với Vite 8; thay `__dirname` bằng `import.meta.dirname`.
- **P0.04 Code Splitting** (`src/App.tsx`): Tách 11 cổng/trang nặng sang `React.lazy` + `<Suspense>` (`OperatorERPWorkbench`, `HostPortalPage`, `PropertyDetailPage`, `AdminPortalPage`, `GuideCenterPage`, `TenantPortalPage`, `OwnerPortalPage`, `BrokerPortalPage`, `SmartMapPage`, `NestraAIPage`, `CompareModal`).
- **RBAC Admin ERP Fix** (`src/services/authService.ts`): Bổ sung `master_lease:manage`, `crm:manage`, `commission:pay`, `payables:manage`, `capex:manage` cho role `admin` (phát hiện qua Test 58).

### Đã thêm (V1.3 Rental Operator, Owner & Broker Management)
- Hệ thống vai trò mở rộng U01–U25 & đa vai trò (`roleAssignments`).
- Migration an toàn idempotent `V13_SCHEMA_VERSION = 3` (`src/repositories/migrationV13.ts`) kèm danh mục phí SV001–SV020.
- Services mới: `ownerService.ts`, `masterLeaseService.ts`, `settlementService.ts`, `brokerService.ts`, `commissionService.ts`, `financeService.ts`, `reportService.ts`, `operatorAIService.ts`, `futureAdapters.ts`.
- Dữ liệu mẫu V1.3 (`src/data/seed/v13Seed.ts`): 8 owners (`Nguyễn An Demo`), 10 Master Leases, 3 Agencies, 5 Teams, 20 Brokers (`BR00001`–`BR00020`), 100 Leads, 40 LeadProtections, 25 Deals, 10 Commission Policies, 20 Commission Snapshots, 50 Payables, 20 Recurring Expenses, 5 Renovation Projects.
- Cổng mới: `OwnerPortalPage.tsx`, `BrokerPortalPage.tsx`, `OperatorERPWorkbench.tsx`.
- Kiểm thử: Giữ nguyên **Tests 1–45**, bổ sung **Tests 46–91** (tổng **91/91 PASS**).

## [1.2.0]
- Marketplace V1.2, Smart Maps (Leaflet), AI Matching V2, Collections, Tour Planner, Verified Reviews, 45/45 tests.

## [1.1.0]
- Rebrand NESTRA, tách kiến trúc service/repository, UnifiedDatabaseState, Demo Mode.
