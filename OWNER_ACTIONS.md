# NESTRA — Danh sách việc cần chủ sở hữu thực hiện (Owner Actions)

> Mọi kiểm tra code, phân tách `DEMO` / `OFFICIAL`, chuẩn hóa 20 vai trò, khóa an toàn thanh toán phía server, SQL bổ sung `016` và unit test đã được hoàn tất trong repo. Dưới đây là các bước **bắt buộc thực hiện bên ngoài** (Vercel / DNS / Supabase / Google Cloud / trình duyệt thật).

## 1. Tạo 2 dự án Vercel độc lập (tách riêng 2 thư mục `/` và `/demo`)
- **NESTRA-DEMO (`https://demo.nestra.asia`)**: đặt **Root Directory = `demo`**. Thư mục `/demo` đã khóa cứng `DEMO_LOCAL`, tắt thanh toán/email/Supabase/indexing sẵn trong mã nguồn. **Tuyệt đối KHÔNG** thêm `SUPABASE_SECRET_KEY`, `DATABASE_URL` hay key `PAYOS_*`.
- **NESTRA-OFFICIAL (`https://nestra.asia`)**: đặt **Root Directory = `/` (gốc repo)**, gắn `VITE_DEPLOYMENT_PROFILE=OFFICIAL`, `DEPLOYMENT_PROFILE=OFFICIAL`, `VITE_DATA_MODE=CONNECTED_SUPABASE`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, **`SUPABASE_SECRET_KEY`** *(hiện `/api/payment/health` báo còn thiếu biến này)*, `DATABASE_URL`.
- Xem bảng biến môi trường đầy đủ tại **`VERCEL_ENVIRONMENT_MATRIX.md`**. Lưu ý: **`/demo` đã được đóng băng** tại `demo/DEMO_FROZEN.json` — KHÔNG chạy `sync-demo-from-root.sh` để kéo thay đổi mới của `OFFICIAL` sang `/demo`.

## 2. Cấu hình DNS
- Trỏ CNAME `demo.nestra.asia` về địa chỉ Vercel của dự án `NESTRA-DEMO`.
- Giữ nguyên DNS hiện tại của `nestra.asia` trên `NESTRA-OFFICIAL`.

## 3. Supabase, Super Admin & Resend SMTP (`OFFICIAL` only)
- Chạy lần lượt 4 migration bổ sung không phá hủy dữ liệu trong Supabase SQL Editor (KHÔNG reset database, KHÔNG seed user giả):
  1. **`supabase/migrations/016_account_master_roles.sql`**
  2. Đăng nhập lần đầu trên `https://nestra.asia` bằng email đã xác thực **`taminhnghia.com@gmail.com`** (Google OAuth PKCE hoặc Email/Password có xác thực), sau đó chạy **`supabase/migrations/017_official_super_admin_bootstrap.sql`** (script kiểm tra `email_confirmed_at IS NOT NULL`, rồi nâng quyền lên `super_admin` và cấp `admin:super` an toàn).
  3. **`supabase/migrations/018_public_auth_account_center.sql`** (bổ sung bảng `role_applications`, `organization_requests`, `security_audit_logs`, mở rộng `profiles`, chặn tài khoản `SUSPENDED` qua `RESTRICTIVE` RLS trên 20 bảng, gia cố trigger chống leo thang quyền và tạo RPC `nestra_review_role_application`, `nestra_admin_set_account_status`).
  4. **`supabase/migrations/019_admin_org_review_and_audit.sql`** (chặn tự duyệt qua API trực tiếp với `<> auth.uid()` và `role_approved = true`, thêm RPC duyệt tổ chức `nestra_review_organization_request` khớp chuẩn cột `operating_model`/`role_key`, và RPC thu hồi vai trò về `seeker` `nestra_revoke_user_role` kèm nhật ký bảo mật).
  5. **`supabase/migrations/020_operations_email_support_center.sql`** (bổ sung bảng `support_ticket_notes` tách ghi chú nội bộ/khách hàng, `email_delivery_logs`, mở rộng SLA/ưu tiên/CSAT cho `support_tickets`, `RESTRICTIVE` RLS chặn tài khoản `SUSPENDED`, RPC `nestra_review_payment_refund` và `nestra_get_operations_snapshot`).
  6. Đăng xuất rồi đăng nhập lại trên `https://nestra.asia`.
- Trong Supabase Auth → URL Configuration: đặt Site URL `https://nestra.asia` và thêm Redirect URLs `/auth/callback`, `/auth/reset-password` cho `nestra.asia` & `nestra-jet-eight.vercel.app`.
- Bật Google Provider (PKCE) và chỉ dán Google Client Secret trong Supabase Dashboard (KHÔNG đưa vào `VITE_*`). Để bật thêm **Google 1 chạm (One Tap)**, thêm biến công khai **`VITE_GOOGLE_CLIENT_ID`** trên Vercel `NESTRA-OFFICIAL` (chỉ Client ID, tuyệt đối không đặt Client Secret).
- Cấu hình Resend SMTP trong Supabase Auth cho email xác thực và đặt lại mật khẩu (tên miền gửi thuộc `nestra.asia`), đồng thời thêm **`RESEND_API_KEY`** và **`RESEND_FROM_EMAIL`** vào Vercel `NESTRA-OFFICIAL` (chỉ server, tuyệt đối không dùng tiền tố `VITE_`).
- *(Tùy chọn khuyến nghị)* Bật CAPTCHA (Cloudflare Turnstile) trong Supabase Auth và thêm khóa công khai `VITE_TURNSTILE_SITE_KEY` trên Vercel `NESTRA-OFFICIAL`; gắn `SENTRY_DSN` (server-only) hoặc bật Vercel Log Drains để giám sát lỗi.
- Chi tiết từng bước xem **`SUPABASE_PRODUCTION_CHECKLIST.md`**, **`PUBLIC_AUTHENTICATION_GUIDE.md`** và **`ACCOUNT_CENTER_360_GUIDE.md`**.

## 4. Kiểm tra thực tế trước khi nâng phiên bản `3.1.0-beta.1` → `3.2.0-beta.1`
- Đẩy bản cập nhật mới nhất lên GitHub để kích hoạt đủ 5 job CI độc lập cho `OFFICIAL` và `/demo`.
- Bản **`OFFICIAL` (`/`)** hiện khởi tạo sạch ở mức **0** (0 dữ liệu mẫu, 0 tài khoản đăng nhập mẫu, không banner/switcher demo); toàn bộ dữ liệu huấn luyện & tài khoản mẫu nằm riêng trong **`/demo`**.
- Mở trình duyệt thật kiểm tra `https://nestra.asia` (và `https://demo.nestra.asia` sau khi gắn DNS): lỗi console, nút Đăng nhập/Đăng ký trên header & mobile, đăng ký email thật, xác thực email, Google OAuth PKCE, quên/đổi mật khẩu, onboarding `/onboarding`, Account Center 360 `/account/*`, tab **Tài khoản & Vai trò** trong `/admin` với `taminhnghia.com@gmail.com`, và xác nhận `OFFICIAL` **không** hiển thị Demo Center / chuyển vai trò demo.
- Giữ nguyên các khóa an toàn cho đến khi bạn chính thức phê duyệt thương mại: `PAYMENT_MODE=DISABLED`, `REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false`, `VITE_ALLOW_INDEXING=false`, `VITE_NESTRA_PRO_MODE=MOCK` (không chạm repo `NESTRA-Pro`, cấm chia sẻ sinh trắc học/khóa thông minh/camera riêng tư, cấm tự khóa cửa khi nợ phí).
