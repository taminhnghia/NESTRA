# NESTRA — Unified Database Schema (v2)

Định nghĩa TypeScript tại `src/types/domain.ts`, seed tại `src/data/seed/nestraSeed.ts` (`SCHEMA_VERSION = 2`, `SEED_VERSION = '1.1.0-seed-1'`), và blueprint PostgreSQL tại `database/schema.sql`.

## Quy mô dữ liệu seed mặc định

| Bảng / Tập dữ liệu | Số lượng | Ghi chú |
| :--- | ---: | :--- |
| `organizations` | 3 | `org-nestra-saigon`, `org-nestra-hanoi`, `org-nestra-central` |
| `users` | 13 | Phủ đủ 9 vai trò RBAC (`guest`, `seeker`, `tenant` x3 gồm 1 user chưa có hợp đồng, `landlord` x3, `property_manager`, `accountant`, `maintenance_staff`, `admin`, `super_admin`) |
| `buildings` | 7 | TP. HCM, Hà Nội, Đà Nẵng, Thừa Thiên Huế |
| `rooms` | 54 | Gồm `P.103` ageing (>72h) và `P.401` stale (>7 ngày) để kiểm thử freshness |
| `listings` & `listingUnits` | 11 | 9 tin chủ đạo + `tm-110` ageing + `tm-111` stale, mỗi tin liên kết trực tiếp `roomId` thực |
| `contracts` | 28 | Có liên kết `occupancies` & `depositLedger` riêng |
| `invoices` | Đa kỳ | Các kỳ `10/2026`, `11/2026`, `12/2026`, lưu snapshot `items` bất biến |
| `payments` & `paymentAllocations` | Đồng bộ | Sổ cái thanh toán có `idempotencyKey` |
| `depositLedger` | Tách biệt | Tách tiền cọc (`COLLECTED`, `REFUNDED`, `DEDUCTION`) khỏi doanh thu |
| `meters` & `meterReadings` | Đầy đủ | Lưu `isMeterReplacement` khi thay đồng hồ |
| `maintenanceTickets` | Có sẵn | Đồng bộ giữa Tenant Portal và Host Portal |
| `notifications`, `verifications`, `roomStatusHistory`, `auditLogs` | Có sẵn | Phục vụ kiểm toán và theo dõi hoạt động |

## Nguyên tắc mô hình hóa

1. **Single Source of Truth**: Giá thuê phòng lấy từ `Room.baseRent` → chiếu sang `MarketplaceListingView`. Hóa đơn đã phát hành giữ snapshot `InvoiceItem` riêng nên đổi giá phòng mới không làm thay đổi lịch sử hóa đơn cũ.
2. **Tách tiền cọc khỏi doanh thu**: Tiền cọc ghi trong `depositLedger`, không cộng vào doanh thu tiền thuê.
3. **Cách ly theo tổ chức**: Hầu hết bản ghi vận hành mang `organizationId` để kiểm soát quyền truy cập ở tầng service.
4. **Kiểm tra toàn vẹn tự động**: `runDatabaseIntegrityCheck` (`src/services/integrityService.ts`) kiểm tra:
   - Phòng `OCCUPIED` không có hợp đồng hoạt động.
   - Phòng `AVAILABLE` nhưng có hợp đồng hoạt động.
   - Hợp đồng chồng chéo thời gian trên cùng phòng.
   - Hóa đơn trùng `(contractId, period)`.
   - Chênh lệch `invoice.paidAmount` so với tổng `paymentAllocations`.
   - `ListingUnit` mồ côi trỏ tới `roomId`/`listingId` không tồn tại.
