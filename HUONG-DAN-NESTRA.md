# Hướng dẫn vận hành NESTRA V4 Unified (Dành cho Chủ sở hữu — TIM)

Tài liệu duy nhất bằng tiếng Việt giúp bạn thiết lập, kiểm thử từng vai trò, tạo/dọn dữ liệu mẫu và nắm rõ các cổng cần xác nhận trước khi mở thương mại.

## 1. Kiến trúc hợp nhất sau V4
- **Một ứng dụng duy nhất**: giữ toàn bộ giao diện và luồng của `NESTRA`, tích hợp đầy đủ parity từ `NESTRA-Pro` (`2af7789a5b14e857882e0c03915ba8eccaabb8c5`) theo ma trận tại `docs/PRO_PARITY.md`.
- **Tổng số serverless function**: `12` tệp dưới `/api` (đúng trần Hobby của Vercel): giữ nguyên `health`, `admin/readiness`, `email/send`, `payment/*` và bổ sung `api/v1/{resource,commands,bi,saas}.ts`.
- **Thư mục `/demo` đóng băng**: không sửa đổi, không trộn dữ liệu sang `OFFICIAL`.
- **Thanh toán thật & thương mại**: vẫn **khóa mặc định** (`PAYMENT_MODE=DISABLED`, `REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false`, `VITE_ALLOW_INDEXING=false`) cho đến khi bạn trực tiếp phê duyệt.

## 2. Thiết lập một lần trên Supabase (bộ 5 file SQL, chỉ bổ sung)
- Dự án Supabase chính thức: **`https://drtgwvhwjpqbxyhwxxua.supabase.co`** (giữ nguyên toàn bộ 52 bảng `NESTRA-Pro`, đã bật RLS).
Chạy theo đúng thứ tự trong **Supabase SQL Editor**:
1. **`NESTRA_UNIFIED_PREFLIGHT.sql`** *(chỉ đọc)* — kiểm tra 52 bảng, RLS, bảng thiếu policy, trạng thái bảng payOS bridge và tài khoản `taminhnghia.com@gmail.com`.
2. **`NESTRA_UNIFIED_SETUP.sql`** *(chạy 1 lần, chạy lại an toàn)*:
   - Khóa/bổ sung policy tối thiểu cho **5 bảng chưa có policy**: `user_profiles`, `subscription_plans`, `rate_limit_buckets`, `replay_nonces`, `schema_migrations`.
   - Thêm cột `experience_batch_id`, cờ `is_simulated` + cấm tự khóa cửa vì công nợ, trigger khóa kỳ kế toán.
   - Tạo thêm (nếu chưa có) 6 bảng cầu nối `payment_orders`, `payment_transactions`, `payment_webhook_events`, `payment_webhook_security_logs`, `payment_reconciliations`, `payment_audit_logs` + RPC `nestra_process_payos_webhook` (chỉ `service_role`).
   - Cài RPC `nestra_bootstrap_super_admin_verified(target_email)` và `nestra_verify_unified_schema()`.
3. Kích hoạt Super Admin (sau khi đăng nhập thật & xác minh email):
   ```sql
   SELECT public.nestra_bootstrap_super_admin_verified('taminhnghia.com@gmail.com');
   ```
4. **`NESTRA_UNIFIED_SEED.sql`** *(chỉ khi cần dữ liệu trải nghiệm)* — mặc định `v_tier := 'SMALL'`, gắn `EXP_MASTER_V4`, **0 tài khoản `auth.users`**.
5. **`NESTRA_UNIFIED_VERIFY.sql`** *(chỉ đọc)* — xác nhận `ok = true`, đủ 52 bảng + RLS + policy, tách bạch dữ liệu thật vs mẫu, và không có thiết bị nào tự khóa cửa vì nợ.
6. *(Khi cần dọn mẫu trước mở bán)* **`NESTRA_UNIFIED_CLEANUP.sql`** — mặc định `ROLLBACK;`, chỉ đổi `COMMIT;` sau khi đối chiếu số lượng.

## 3. Cách kiểm tra nhanh từng vai trò
- **Khách tìm nhà**: `/`, `/tim-kiem`, `/phong-tro`, `/studio`, `/can-ho`, `/duplex`, `/ky-tuc-xa`, `/co-living`, `/nha-nguyen-can`, `/video`, `/ban-do`, `/qr/:token`.
- **Đổi 6 bản hiển thị (5 ngôn ngữ)**: nhấn nút ngôn ngữ trên thanh tiêu đề để chọn **`Tiếng Việt`**, **`English`**, **`简体中文`**, **`繁體中文`**, **`한국어`**, **`Русский`**.
- **Chủ nhà / Vận hành**: `/host`, `/host/executive`, `/dang-tin`.
- **Chủ sở hữu**: `/owner/dashboard` (cách ly 2 phía).
- **Cư dân**: `/tenant` (thiết bị IoT chưa nối phần cứng thật gắn nhãn **MÔ PHỎNG**; **cấm tự khóa cửa vì công nợ**).
- **Môi giới**: `/broker/dashboard` (chặn tự duyệt hoa hồng).
- **Đối tác & Nhà cung cấp dịch vụ**: `/partner` và `/provider`.
- **Quản trị tối cao**: `/admin` (kiểm tra 15 dịch vụ, schema 52 bảng & payOS allowlist).

## 4. Tạo & dọn dữ liệu trải nghiệm (gắn thẻ `EXP_MASTER_V4`, 0 tài khoản `auth.users`)
- **`SMALL`** (mặc định, Supabase Free): 20 tài sản, 200 phòng, 120 tin, 160 hợp đồng, 600 hóa đơn, 400 thanh toán mô phỏng `SIM-`, 100 Mini Mart, 6 tháng.
- **`MEDIUM`** / **`FULL`** (1.000 tài sản, 10.000 phòng, 5.000 tin, 500 chủ nhà, 500 môi giới, 8.000 hợp đồng, 50.000 hóa đơn, 30.000 thanh toán mô phỏng, 2.000 Mini Mart, 24 tháng).
- Script cục bộ (không đụng Supabase): `bun scripts/seed-v4-dataset.ts --batch=ci-v4 --profile=ci --dry-run`.

## 5. Thanh toán payOS & chế độ kiểm thử có kiểm soát
- Giữ **`COMMERCIAL_ENABLED=false`**, **`PAYMENT_MODE=DISABLED`**.
- Không đánh dấu đã thanh toán từ URL redirect; chỉ qua webhook HMAC `POST /api/payment/webhook`.
- Kiểm thử thật có giới hạn (chỉ tài khoản đã duyệt và đã xác minh email): đặt `PAYMENT_MODE=LIVE`, `REAL_PAYMENT_ENABLED=true`, `COMMERCIAL_ENABLED=false`, và `PAYMENT_TEST_ALLOWLIST_EMAILS=email@domain.com`.

## 6. Biến môi trường Vercel & kích hoạt Live Pilot tuần tự (`nestra.asia`)
- **Đã có (8 biến)**: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `APP_BASE_URL`, `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`.
- **Cần thêm bắt buộc trên Vercel**:
  - `SUPABASE_SECRET_KEY` *(chỉ Server, định dạng `sb_secret_...`, tuyệt đối KHÔNG dùng `sb_publishable_...` hay tiền tố `VITE_`)*
  - `DEPLOYMENT_PROFILE=OFFICIAL`, `VITE_DEPLOYMENT_PROFILE=OFFICIAL`, `VITE_DATA_MODE=CONNECTED_SUPABASE`
  - `APP_URL=https://nestra.asia` (đảm bảo `APP_BASE_URL=https://nestra.asia`)
- **Kích hoạt tuần tự (chỉ bật sau khi test PASS)**: `REAL_DATABASE_ENABLED` → `REAL_AUTH_ENABLED` → `REAL_STORAGE_ENABLED` → `REAL_CHAT_ENABLED`.
- **Tùy chọn**: `VITE_GOOGLE_CLIENT_ID` (Google One Tap), `RESEND_API_KEY` + `RESEND_FROM_EMAIL` (Email), `PAYMENT_TEST_ALLOWLIST_EMAILS` (test payOS có giới hạn).
- **Redeploy**: sau khi thêm biến trên Vercel → `Deployments` → `Redeploy` (bỏ cache build) → kiểm tra `GET https://nestra.asia/api/health` trả `"edition": "V4 Unified"`, `"status": "OK"`, `"databaseReadiness": "CONFIG_PRESENT"`.
