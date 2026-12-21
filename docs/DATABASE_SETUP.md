# Hướng dẫn thiết lập Cơ sở dữ liệu (PostgreSQL + Drizzle + RLS)

NESTRA V1.6.0 hỗ trợ hai chế độ tách biệt:
1. **`DEMO_LOCAL` (mặc định)**: Không cần PostgreSQL. Dữ liệu lưu trong IndexedDB / localStorage của trình duyệt.
2. **`CONNECTED`**: Yêu cầu PostgreSQL cấu hình qua các biến môi trường có cấu trúc (`SQL_HOST`, `SQL_PORT`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD`).

## Thành phần đã có trong source
- `src/db/schema.ts` — Schema Drizzle cho người dùng, tổ chức, hợp đồng, Master Lease, chính sách hoa hồng, yêu cầu phê duyệt, biên bản đối soát.
- `src/db/index.ts` — Connection pool `pg` dùng biến `SQL_*` (không probe DB eager khi khởi động) + `withRlsContext()` đặt `app.current_user_uid` và `app.current_org_id` bằng `set_config` có tham số hóa.
- `src/db/rls.sql` — Chính sách Row-Level Security cô lập theo tổ chức.
- `src/db/users.ts` — Upsert người dùng xác thực và kiểm tra membership tổ chức.

## Quy tắc an toàn bắt buộc ở chế độ `CONNECTED`
- Khi thiếu `SQL_HOST`, `SQL_USER`, hoặc `SQL_DB_NAME`, các route `/api/viewings` trong `server.ts` trả về **`503 SERVICE_NOT_CONFIGURED`** — **không** tự động fallback về dữ liệu in-memory hoặc `DEMO_LOCAL`.
- Không ghi thông tin đăng nhập database vào bundle frontend (`VITE_*`).
- Trước khi bật `/api/viewings` production, cần bổ sung bảng `viewings` + `idempotency_key` unique index và kiểm thử RLS hai tài khoản khác tổ chức.
