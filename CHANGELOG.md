# CHANGELOG — NESTRA Platform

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
