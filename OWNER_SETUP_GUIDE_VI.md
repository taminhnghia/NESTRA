# Hướng Dẫn Thiết Lập & Xác Minh Cho Chủ Dự Án (NESTRA — Mega 19)

Tài liệu ngắn gọn gồm 7 bước cần chính chủ dự án thực hiện. **Tuyệt đối không dán giá trị secret vào chat, GitHub issue hoặc mã nguồn.**

---

## 1. Cấu hình biến môi trường trên Vercel
- **Đường dẫn**: Vercel Dashboard → Project `nestra` → **Settings → Environment Variables** (môi trường Production).
- **Biến công khai (Client — an toàn cho trình duyệt)**:
  - `VITE_APP_ENV=BETA`
  - `VITE_DATA_MODE=DEMO_LOCAL` *(chỉ đổi sang `CONNECTED_SUPABASE` sau khi hoàn tất bước 2–4)*
  - `VITE_COMMERCIAL_MODE=DISABLED`
  - `VITE_ALLOW_INDEXING=false`
  - `VITE_MAP_PROVIDER=OPENFREEMAP`
  - `VITE_SUPABASE_URL` *(project `djnytcfxjipjdgwetksc`)*
  - `VITE_SUPABASE_PUBLISHABLE_KEY`
- **Biến bảo mật (Server-only — KHÔNG dùng tiền tố `VITE_`)**:
  - `APP_BASE_URL=https://nestra.asia`
  - `SUPABASE_SECRET_KEY`
  - `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`
  - `PAYMENT_MODE=DISABLED`, `REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false`
- **Kiểm tra**: Sau khi redeploy, mở:
  - `https://nestra.asia/api/health` → HTTP `200` (`status: "OK"`)
  - `https://nestra.asia/api/payment/health` → HTTP `200` (`paymentActivated: false`)
  - Kiểm tra tương tự trên domain dự phòng `https://nestra-jet-eight.vercel.app`.

---

## 2. Chạy Supabase Migrations (không reset dữ liệu)
- **Đường dẫn**: Supabase Dashboard → Project `djnytcfxjipjdgwetksc` → **SQL Editor → New Query**.
- **Trường hợp DB trống hoàn toàn**: Chạy file gộp `supabase/NESTRA_MASTER_INIT.sql` *(đã bao gồm `001`–`012`, `014` và **`015`**; không chứa `013_demo_seed_optional.sql`)*.
- **Trường hợp DB đã có bảng**: Kiểm tra danh sách migration đã chạy rồi chạy bổ sung lần lượt các file còn thiếu (đặc biệt `014_payment_security_p0.sql` trước, sau đó `015_payment_webhook_strict_p0.sql`).
- **Xác minh**: Chạy 3 câu truy vấn kiểm tra RLS, quyền RPC `nestra_process_payos_webhook`, và bucket `private-documents` trong `SUPABASE_MIGRATION_CHECKLIST.md`.

---

## 3. Cấu hình Redirect URL xác thực (Supabase Auth)
- **Đường dẫn**: Supabase Dashboard → **Authentication → URL Configuration**.
- **Site URL**: `https://nestra.asia`
- **Redirect URLs** (thêm đầy đủ 4 dòng):
  - `https://nestra.asia/auth/callback`
  - `https://nestra.asia/auth/reset-password`
  - `https://nestra-jet-eight.vercel.app/auth/callback`
  - `https://nestra-jet-eight.vercel.app/auth/reset-password`
- **Xác minh**: Thử đăng ký email, xác minh email, quên mật khẩu và đăng nhập trên `nestra.asia` — xác nhận sau khi vào `/auth/callback`, tham số `?code=` tự động biến mất trên thanh địa chỉ.

---

## 4. Kiểm thử đa tài khoản & RLS (6 vai trò)
- Tạo tối thiểu 2 tài khoản thường (không phải admin) để test chéo trên các luồng: Người thuê, Chủ nhà, Đơn vị vận hành, Môi giới, Nhà cung cấp dịch vụ, và 1 tài khoản Admin.
- Xác nhận:
  - Tài khoản B **không** đọc/ghi được dữ liệu riêng tư của tài khoản A.
  - Khách chưa đăng nhập (`anon`) bị từ chối trên bảng riêng tư, bucket `private-documents`, và RPC `nestra_process_payos_webhook`.
  - Khi bật `VITE_DATA_MODE=CONNECTED_SUPABASE`, lỗi mạng/chưa cấu hình **không** tự rơi về dữ liệu demo.
- Ghi kết quả thực tế vào `SUPABASE_RLS_TEST_REPORT.md`.

---

## 5. Đăng ký Webhook payOS (không thu tiền thật)
- **Đường dẫn**: payOS Dashboard → **Webhook** của kênh thanh toán tương ứng.
- **Webhook URL**: `https://nestra.asia/api/payment/webhook`
- **Kết quả mong đợi**: Mẫu kiểm tra có chữ ký từ payOS nhận HTTP `200` (`status: "SAMPLE_VERIFIED"`), không tạo/sửa đơn thật.
- **Ghi nhận bằng chứng trên Vercel Env** (không phải secret):
  - `PAYOS_EVIDENCE_ENV=production`
  - `PAYOS_EVIDENCE_DEPLOYMENT_ID` *(trùng `VERCEL_DEPLOYMENT_ID` đang chạy)*
  - `PAYOS_EVIDENCE_WEBHOOK_URL=https://nestra.asia/api/payment/webhook`
  - `PAYOS_WEBHOOK_VERIFIED_AT` *(chuẩn ISO-8601 UTC, ví dụ `2026-12-23T10:00:00.000Z`)*

---

## 6. Điều kiện trước khi xác minh giao dịch & bật LIVE
Hệ thống **từ chối** bằng chứng sai định dạng, thời gian tương lai, lệch môi trường/deployment, sai thứ tự thời gian, hoặc chỉ có timestamp không kèm mã tham chiếu:
1. Ghi `PAYOS_AUTH_VERIFIED_AT` (sau khi kiểm tra xác thực payOS API).
2. Ghi `PAYOS_RECONCILIATION_VERIFIED_AT` (sau khi kiểm tra RPC migration `015`).
3. Thực hiện giao dịch giá trị nhỏ do chủ dự án phê duyệt → ghi đồng thời **`PAYOS_CONTROLLED_TX_VERIFIED_AT`** và **`PAYOS_CONTROLLED_TX_REF`**.
4. Hoàn tất duyệt pháp lý/giá/chính sách hoàn tiền → ghi **`PAYOS_ACTIVATION_APPROVAL_REF`**, **`PAYOS_ACTIVATION_APPROVED_AT`**, rồi mới cân nhắc bật `PAYMENT_MODE=LIVE`, `REAL_PAYMENT_ENABLED=true`, `COMMERCIAL_ENABLED=true`.

---

## 7. Quy trình Rollback nhanh
- **Thanh toán khẩn cấp**: Trên Vercel, đặt `PAYMENT_MODE=DISABLED`, `REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false` → Redeploy (ngắt tạo link thanh toán ngay lập tức).
- **Frontend / API**: Vercel Dashboard → **Deployments** → chọn bản ổn định trước đó → **Promote to Production** (hoặc `git revert <commit>`).
- **Connected Beta → Demo an toàn**: Đổi `VITE_DATA_MODE=DEMO_LOCAL` trên Vercel → Redeploy.
- **Cơ sở dữ liệu**: Khôi phục từ bản sao lưu PITR của Supabase (**không** chạy `DROP TABLE` / `TRUNCATE TABLE`).
