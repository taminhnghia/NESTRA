# Data Ownership Matrix — NESTRA V3.1.0-beta.1

| Nhóm dữ liệu | Chủ sở hữu | Nơi lưu trong Beta (`DEMO_LOCAL`) | Quy tắc cô lập |
| --- | --- | --- | --- |
| Bản nháp (`DraftRecord`) | `userId` + `workspaceId` | `localStorage` (`nestra:draft:v1:*`) | Tự lọc bỏ khóa nhạy cảm, có `expiresAt`, cô lập theo user/workspace |
| Hành trình xem phòng (`TourItinerary`) | `userId` | IndexedDB / `localStorage` | Ghi chú riêng không bao giờ tự công khai |
| Nhóm tìm nhà (`GroupRental`) | `ownerId` + `members` | IndexedDB / `localStorage` | RBAC: người ngoài không sửa/bình chọn |
| Tin đăng / Phòng / Tòa nhà | `organizationId` | IndexedDB / `localStorage` | Phân quyền theo `owner` / `landlord` / `operator` / `admin` |
| Danh mục nhiều chủ nhà (Operator) | `operatorId` + từng `ownerId` | IndexedDB / `localStorage` | Tổng hợp công suất nhưng tách phạm vi từng chủ nhà |
| Sao lưu JSON | `admin` / `super_admin` | File tải xuống cục bộ | Kiểm tra schemaVersion & cấu trúc, từ chối JSON lỗi |
| Dữ liệu nhạy cảm / CCCD / Khóa cửa | N/A | **Không lưu / Không đồng bộ** | Bị chặn bởi `stripSensitiveDraftFields` & `detectForbiddenSyncFields` |
