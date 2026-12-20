# CHANGELOG — NESTRA Platform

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
