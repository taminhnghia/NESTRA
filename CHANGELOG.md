# CHANGELOG

## [1.1.0] — Core Architecture & Business Integration

### Added
- Unified database schema v2 (`src/types/domain.ts`) với `SCHEMA_VERSION = 2` và `SEED_VERSION = '1.1.0-seed-1'`.
- Seed dữ liệu nhất quán (`src/data/seed/nestraSeed.ts`): 3 tổ chức, 13 người dùng demo (9 vai trò), 7 tòa nhà (4 thành phố), 54 phòng, 28 hợp đồng, 11 tin đăng liên kết `ListingUnit`, hóa đơn nhiều kỳ (`10/2026`, `11/2026`, `12/2026`), sổ cái `Payment` + `PaymentAllocation`, `DepositLedgerEntry`, công tơ/chỉ số điện nước, ticket bảo trì, thông báo và audit log.
- IndexedDB repository (`nestra_v2`) có fallback `localStorage` và bộ nhớ tạm (`src/repositories/storageRepository.ts`).
- Bộ migration tự động idempotent không phá hủy dữ liệu cũ (`src/repositories/migration.ts`) giữ nguyên toàn bộ 8 khóa `localStorage` trước đó.
- Production adapter stubs báo lỗi rõ ràng (`ExternalServiceNotConfiguredError`) thay vì trả dữ liệu giả âm thầm (`src/repositories/productionRepository.ts`).
- 14 pure business services (`src/services/`), bao gồm kiểm tra toàn vẹn dữ liệu (`integrityService.ts`).
- RBAC & Organization isolation (`RoleGuard`, `PermissionGuard`, `OrganizationGuard`, `DemoAccountSwitcher`).
- Hệ thống thông báo trong ứng dụng (`NotificationCenter`), lịch xem của tôi (`/lich-xem`), trang hồ sơ tòa nhà (`/toa-nha/:slug`), trang hồ sơ chủ nhà (`/chu-nha/:slug`), trang 404 tiếng Việt và điều hướng di động (`MobileBottomNav`).
- SPA routing (`src/utils/router.ts`) + redirect legacy hash + `vercel.json` rewrite.
- 15 kiểm thử tự động business rules (`tests/businessRules.test.ts`).
- Bộ tài liệu kỹ thuật đầy đủ trong `docs/`.

### Changed
- Chuẩn hóa `package.json`: `"name": "nestra-platform"`, `"version": "1.1.0"`, thêm script `"test"`.
- Tách toàn bộ business logic khỏi `src/App.tsx` sang `AppStoreContext` và `src/services/`.
- Cập nhật `Room.baseRent` làm nguồn chân lý duy nhất: sửa giá tại Host Portal tự đồng bộ ra Marketplace trong khi hóa đơn đã phát hành giữ nguyên snapshot.
- Nâng cấp `TenantPortalPage`, `HostPortalPage` và `AdminPortalPage` sử dụng dữ liệu sống từ Unified DB và tuân thủ phân quyền RBAC/tổ chức.

### Fixed
- Loại bỏ hardcode `P.302` / `contracts[0]` tại Tenant Portal, thêm trạng thái trống & nhập mã mời nhận hợp đồng.
- Chặn đặt phòng trùng/vượt slot, chặn đổi phòng có hợp đồng đang hoạt động về `AVAILABLE`, chặn hợp đồng chồng ngày, chặn chỉ số điện nước giảm (trừ thay đồng hồ), chặn hóa đơn trùng `(contractId, period)`, chặn thanh toán âm/`NaN`/vượt dư và chống trùng `idempotencyKey`.
- Khắc phục route `/chu-nha/:slug` hiển thị trang hồ sơ chủ nhà hoàn chỉnh (`LandlordProfilePage`).
