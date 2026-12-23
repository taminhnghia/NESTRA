# NESTRA — Danh sách việc cần chủ sở hữu thực hiện (Owner Actions)

> Mọi kiểm tra code, phân tách `DEMO` / `OFFICIAL`, chuẩn hóa 20 vai trò, khóa an toàn thanh toán phía server, SQL bổ sung `016` và unit test đã được hoàn tất trong repo. Dưới đây là các bước **bắt buộc thực hiện bên ngoài** (Vercel / DNS / Supabase / Google Cloud / trình duyệt thật).

## 1. Tạo 2 dự án Vercel độc lập (tách riêng 2 thư mục `/` và `/demo`)
- **NESTRA-DEMO (`https://demo.nestra.asia`)**: đặt **Root Directory = `demo`**. Thư mục `/demo` đã khóa cứng `DEMO_LOCAL`, tắt thanh toán/email/Supabase/indexing sẵn trong mã nguồn. **Tuyệt đối KHÔNG** thêm `SUPABASE_SECRET_KEY`, `DATABASE_URL` hay key `PAYOS_*`.
- **NESTRA-OFFICIAL (`https://nestra.asia`)**: đặt **Root Directory = `/` (gốc repo)**, gắn `VITE_DEPLOYMENT_PROFILE=OFFICIAL`, `DEPLOYMENT_PROFILE=OFFICIAL`, `VITE_DATA_MODE=CONNECTED_SUPABASE`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, **`SUPABASE_SECRET_KEY`** *(hiện `/api/payment/health` báo còn thiếu biến này)*, `DATABASE_URL`.
- Xem bảng biến môi trường đầy đủ tại **`VERCEL_ENVIRONMENT_MATRIX.md`**. Khi cần kéo bản sửa lỗi từ `/` sang `/demo`, chạy `bash scripts/sync-demo-from-root.sh`.

## 2. Cấu hình DNS
- Trỏ CNAME `demo.nestra.asia` về địa chỉ Vercel của dự án `NESTRA-DEMO`.
- Giữ nguyên DNS hiện tại của `nestra.asia` trên `NESTRA-OFFICIAL`.

## 3. Supabase, Super Admin & Resend SMTP (`OFFICIAL` only)
- Chạy migration bổ sung không phá hủy dữ liệu: **`supabase/migrations/016_account_master_roles.sql`** trong Supabase SQL Editor (KHÔNG reset database, KHÔNG seed user giả).
- **Kích hoạt tài khoản Admin cấp cao nhất (`super_admin`) cho `taminhnghia.com@gmail.com`**:
  1. Đăng nhập lần đầu trên `https://nestra.asia` bằng email đã xác thực **`taminhnghia.com@gmail.com`** (Google OAuth PKCE hoặc Email/Password có xác thực).
  2. Chạy **`supabase/migrations/017_official_super_admin_bootstrap.sql`** trong Supabase SQL Editor (script kiểm tra email đã xác thực `email_confirmed_at IS NOT NULL`, sau đó nâng quyền lên `super_admin` và cấp `admin:super` an toàn).
  3. Đăng xuất rồi đăng nhập lại trên `https://nestra.asia`.
- Trong Supabase Auth → URL Configuration: đặt Site URL `https://nestra.asia` và thêm Redirect URLs `/auth/callback`, `/auth/reset-password` cho `nestra.asia` & `nestra-jet-eight.vercel.app`.
- Bật Google Provider (PKCE) và chỉ dán Google Client Secret trong Supabase Dashboard (KHÔNG đưa vào `VITE_*`).
- Cấu hình Resend SMTP trong Supabase Auth cho email xác thực và đặt lại mật khẩu (tên miền gửi thuộc `nestra.asia`).
- Chi tiết từng bước xem **`SUPABASE_PRODUCTION_CHECKLIST.md`**.

## 4. Kiểm tra thực tế trước khi nâng phiên bản `3.1.0-beta.1` → `3.2.0-beta.1`
- Bản **`OFFICIAL` (`/`)** hiện khởi tạo sạch ở mức **0** (0 dữ liệu mẫu, 0 tài khoản đăng nhập mẫu, không banner/switcher demo); toàn bộ dữ liệu huấn luyện & tài khoản mẫu nằm riêng trong **`/demo`**.
- Mở trình duyệt thật kiểm tra `https://nestra.asia` (và `https://demo.nestra.asia` sau khi gắn DNS): lỗi console, đăng ký email thật, xác thực email, Google OAuth PKCE, khôi phục phiên, đăng xuất, xác nhận `taminhnghia.com@gmail.com` có quyền `super_admin`, và xác nhận `OFFICIAL` **không** hiển thị Demo Center / chuyển vai trò demo.
- Giữ nguyên các khóa an toàn cho đến khi bạn chính thức phê duyệt thương mại: `PAYMENT_MODE=DISABLED`, `REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false`, `VITE_ALLOW_INDEXING=false`, `VITE_NESTRA_PRO_MODE=MOCK` (không chạm repo `NESTRA-Pro`, cấm chia sẻ sinh trắc học/khóa thông minh/camera riêng tư, cấm tự khóa cửa khi nợ phí).
