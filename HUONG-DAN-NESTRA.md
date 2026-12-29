# Hướng dẫn vận hành NESTRA V4 Unified (Dành cho Chủ sở hữu — TIM)

Tài liệu duy nhất bằng tiếng Việt giúp bạn thiết lập, kiểm thử từng vai trò, tạo/dọn dữ liệu mẫu và nắm rõ các cổng cần xác nhận trước khi mở thương mại.

## 1. Kiến trúc hợp nhất sau V4
- **Một ứng dụng duy nhất**: giữ toàn bộ giao diện và luồng của `NESTRA`, tích hợp đầy đủ parity từ `NESTRA-Pro` (`2af7789a5b14e857882e0c03915ba8eccaabb8c5`) theo ma trận tại `docs/PRO_PARITY.md`.
- **Tổng số serverless function**: `12` tệp dưới `/api` (đúng trần Hobby của Vercel): giữ nguyên `health`, `admin/readiness`, `email/send`, `payment/*` và bổ sung `api/v1/{resource,commands,bi,saas}.ts`.
- **Thư mục `/demo` đóng băng**: không sửa đổi, không trộn dữ liệu sang `OFFICIAL`.
- **Thanh toán thật & thương mại**: vẫn **khóa mặc định** (`PAYMENT_MODE=DISABLED`, `REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false`, `VITE_ALLOW_INDEXING=false`) cho đến khi bạn trực tiếp phê duyệt.

## 2. Thiết lập một lần trên Supabase (chỉ bổ sung, không xóa dữ liệu)
- Dự án Supabase chính thức: **`https://drtgwvhwjpqbxyhwxxua.supabase.co`** (đã có 52 bảng `NESTRA-Pro`, bật RLS cả 52 bảng, 47 bảng đã có policy).
1. Sao chép `.env.example` thành `.env.local` và điền biến môi trường thật (không bao giờ commit secret key).
2. Mở **Supabase SQL Editor** và chạy **1 lần** tệp **`NESTRA_UNIFIED_SETUP.sql`**:
   - Khóa/bổ sung policy tối thiểu cho **5 bảng chưa có policy**: `user_profiles`, `subscription_plans`, `rate_limit_buckets`, `replay_nonces`, `schema_migrations` (3 bảng nội bộ bị chặn hoàn toàn với `anon`/`authenticated`).
   - Thêm cột `experience_batch_id` (nullable) và partial index để tách biệt dữ liệu trải nghiệm khỏi dữ liệu thật.
   - Bổ sung cờ `is_simulated` và ràng buộc cấm tự khóa cửa vì công nợ (`auto_lock_on_debt_forbidden = TRUE`).
   - Cài trigger khóa sửa/xóa kỳ kế toán đã đóng trên `invoices` và `ledger_entries`.
   - Cài RPC `nestra_bootstrap_super_admin_verified(target_email)` (chỉ cấp `platform_admin` khi `email_confirmed_at IS NOT NULL`) và `nestra_verify_unified_schema()`.
3. Kiểm tra cuối script trả về `"ok": true`, `"expectedTables": 52`, `"tablesWithoutPolicies": []`.
4. Sau khi đăng nhập thật ít nhất 1 lần và đã xác minh email, chạy trong SQL Editor:
   ```sql
   SELECT public.nestra_bootstrap_super_admin_verified('taminhnghia.com@gmail.com');
   ```

## 3. Cách kiểm tra nhanh từng vai trò
- **Khách tìm nhà**: `/`, `/tim-kiem`, `/phong-tro`, `/studio`, `/can-ho`, `/duplex`, `/ky-tuc-xa`, `/co-living`, `/nha-nguyen-can`, `/video`, `/ban-do`, `/qr/:token`.
- **Đổi 6 bản hiển thị (5 ngôn ngữ)**: nhấn nút ngôn ngữ trên thanh tiêu đề để tìm và chọn **`Tiếng Việt`**, **`English`**, **`简体中文`**, **`繁體中文`**, **`한국어`**, **`Русский`**. Gói `zh-Hans`, `zh-Hant`, `ko`, `ru` gắn nhãn **Beta**. Đơn vị tiền tệ gốc của giao dịch luôn được giữ nguyên.
- **Chủ nhà / Vận hành**: `/host`, `/host/executive`, `/dang-tin`.
- **Chủ sở hữu**: `/owner/dashboard` (cách ly 2 phía, không lộ biên lợi nhuận nội bộ hay hoa hồng môi giới).
- **Cư dân**: `/tenant` (mọi thiết bị IoT/khóa chưa liên kết phần cứng thật được gắn nhãn **MÔ PHỎNG**; **tuyệt đối không tự khóa cửa vì công nợ**).
- **Môi giới**: `/broker/dashboard` (chặn tự duyệt hoa hồng).
- **Đối tác & Nhà cung cấp dịch vụ**: `/partner` và `/provider`.
- **Quản trị tối cao**: `/admin` (Trung tâm trạng thái 15 dịch vụ — kiểm tra trực tiếp 52 bảng schema, 5 bảng policy và allowlist payOS).

## 4. Tạo & dọn dữ liệu trải nghiệm (gắn thẻ `EXP_MASTER_V4`, 0 tài khoản `auth.users`)
- **Tạo dữ liệu trên Supabase**: mở SQL Editor và chạy **`NESTRA_UNIFIED_SEED.sql`**:
  - Mặc định **`v_tier := 'SMALL'`** (an toàn với gói Supabase Free: 20 tài sản, 200 phòng, 120 tin, 160 hợp đồng, 600 hóa đơn, 400 thanh toán mô phỏng `SIM-`, 100 Mini Mart, 6 tháng).
  - Có thể đổi thành **`'MEDIUM'`** hoặc **`'FULL'`** (1.000 tài sản, 10.000 phòng, 5.000 tin, 500 chủ nhà, 500 môi giới, 8.000 hợp đồng, 50.000 hóa đơn, 30.000 thanh toán mô phỏng, 2.000 Mini Mart, 24 tháng — nên dùng gói Supabase Pro).
  - Toàn bộ dòng mẫu đều gắn `experience_batch_id = 'EXP_MASTER_V4'` và không tạo bất kỳ dòng nào trong `auth.users`.
- **Dọn dữ liệu mẫu trước khi Go Live**: chạy **`NESTRA_UNIFIED_CLEANUP.sql`**:
  - Mặc định kết thúc bằng **`ROLLBACK;`** để xem trước số lượng bản ghi sẽ xóa.
  - Chỉ đổi thành **`COMMIT;`** sau khi bạn xác nhận toàn bộ số đếm đều chỉ thuộc lô `EXP_MASTER_V4`.
- **Script cục bộ (tùy chọn không đụng Supabase)**:
  ```bash
  bun scripts/seed-v4-dataset.ts --batch=ci-v4 --profile=ci --dry-run
  bun scripts/seed-v4-dataset.ts --cleanup --batch=ci-v4
  ```

## 5. Thanh toán payOS & chế độ kiểm thử có kiểm soát
- Thương mại đại trà vẫn **TẮT mặc định** (`COMMERCIAL_ENABLED=false`, `PAYMENT_MODE=DISABLED`).
- Không đánh dấu đã thanh toán từ URL redirect trình duyệt; chỉ cập nhật qua webhook HMAC hợp lệ (`POST /api/payment/webhook`).
- Khi cần kiểm thử thật một số tài khoản được duyệt mà **không** mở bán đại trà, đặt trên Vercel:
  - `PAYMENT_MODE=LIVE`, `REAL_PAYMENT_ENABLED=true`, `COMMERCIAL_ENABLED=false`
  - `PAYMENT_TEST_ALLOWLIST_EMAILS=email1@domain.com,email2@domain.com`
  - Hệ thống vẫn chặn mọi email ngoài danh sách hoặc chưa xác minh (`email_confirmed_at`).
- Với kiểm thử không tốn tiền, dùng bộ mô phỏng 8 kịch bản tại `shared/unified/payosSimulator.ts`.

## 6. Việc bạn cần làm 1 lần trên dashboard ngoài
- [ ] **GitHub**: Đẩy code lên repo `taminhnghia/NESTRA` từ máy có `.git` (sandbox này không gắn `.git`).
- [ ] **Supabase (`drtgwvhwjpqbxyhwxxua`)**: Chạy `NESTRA_UNIFIED_SETUP.sql` → đăng nhập thật & chạy `nestra_bootstrap_super_admin_verified('taminhnghia.com@gmail.com')` → chạy `NESTRA_UNIFIED_SEED.sql` (chọn `SMALL` trước).
- [ ] **Vercel (`nestra-jet-eight.vercel.app` & `nestra.asia`)**: Khai báo biến môi trường server (`SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `APP_URL`, `APP_BASE_URL`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `VITE_GOOGLE_CLIENT_ID`, `PAYOS_*`), giữ `COMMERCIAL_ENABLED=false` cho đến khi duyệt mở bán.
- [ ] **payOS**: Đăng ký webhook HTTPS `https://nestra-jet-eight.vercel.app/api/payment/webhook` (hoặc `https://nestra.asia/api/payment/webhook` khi chuyển domain chính).
- [ ] **Kiểm tra trình duyệt & ngôn ngữ**: Chạy Playwright E2E trên máy/CI có Chromium và duyệt bản dịch 4 gói ngôn ngữ Beta (`简体中文`, `繁體中文`, `한국어`, `Русский`).
