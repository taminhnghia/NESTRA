# NESTRA — Migration Guide (Legacy → V1.1 Unified DB)

## Mục tiêu

Nâng cấp an toàn người dùng đã có dữ liệu ở các phiên bản trước sang Unified Schema v2 (`IndexedDB: nestra_v2`) mà **không làm mất dữ liệu** và **không phá hủy khóa cũ**.

## Danh sách 8 khóa `localStorage` được đọc khi migration

| Khóa cũ | Ý nghĩa | Trạng thái khóa gốc |
| :--- | :--- | :--- |
| `tromoi_saved_ids_v1` | Danh sách ID phòng đã lưu | Giữ nguyên |
| `tromoi_user_listings_v1` | Tin người dùng đã đăng | Giữ nguyên |
| `tromoi_alerts_v1` | Tiêu chí tìm trọ tự động | Giữ nguyên |
| `tromoi_appointments_v1` | Lịch hẹn xem phòng | Giữ nguyên |
| `nestra_demo_db_v1` | Demo DB v1 | Giữ nguyên |
| `nestra_brand_overrides_v1` | Tùy chỉnh thương hiệu | Giữ nguyên |
| `nestra_compare_ids_v1` | Danh sách so sánh phòng | Giữ nguyên |
| `nestra_verify_overrides_v1` | Trạng thái duyệt Verify | Giữ nguyên |

## Cơ chế an toàn (`src/repositories/migration.ts`)

1. **Idempotent**: Chạy lại nhiều lần không tạo bản ghi trùng lặp (chống trùng theo `id`, đếm vào `skippedDuplicates`).
2. **Chịu lỗi JSON**: Nếu một khóa cũ chứa JSON lỗi hoặc sai định dạng, lỗi được ghi vào `MigrationReport.errors` mà không làm sập ứng dụng.
3. **Báo cáo minh bạch**: `MigrationReport` được lưu lại và hiển thị trực tiếp trong `/admin`.
4. **Reset an toàn**: Tính năng Reset trong `/admin` chỉ khôi phục Unified DB v2 trong IndexedDB về seed gốc V1.1, không xóa các khóa `localStorage` tương thích ngược trừ khi người dùng tự xóa bộ nhớ trình duyệt.
