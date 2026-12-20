# Migration V1.2 → V1.3 (`src/repositories/migrationV13.ts`)

- **Schema Version**: `3` (`V13_SCHEMA_VERSION = 3`)
- **Tính chất**: Idempotent, giữ nguyên toàn bộ rooms, contracts, invoices, payments, tickets, appointments của V1.1/V1.2.
- **Sao lưu**: `AppStoreContext` hỗ trợ xuất bản sao JSON `nestra-v1.3-backup-*.json` trước khi ghi đè.

## Quy tắc chuyển đổi an toàn

1. Hợp đồng thuê cũ **không có `masterLeaseId`** mặc định giữ mô hình `DIRECT_RENTAL` — **không tự bịa quyền cho thuê lại (`subleaseAuthorization`)**.
2. Ticket cũ không có `visibilityScope` được gán an toàn thành `PROPERTY_INTERNAL` để không rò rỉ dữ liệu cũ sang tài khoản cư dân mới.
3. Khởi tạo danh mục chuẩn phí dịch vụ `SV001`–`SV020` nếu chưa có (chạy lặp lại không sinh bản ghi trùng).
4. `hydrateV13DemoData` chỉ chèn các bộ sưu tập mẫu V1.3 nếu chưa tồn tại (`owner`, `masterLease`, `broker`, `lead`, `payable`, `recurringExpense`, `renovationProject`).
