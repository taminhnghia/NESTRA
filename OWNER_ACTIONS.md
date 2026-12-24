# NESTRA — Danh sách hành động hợp nhất của chủ sở hữu (12 bước tuần tự)

> Tất cả thay đổi mã nguồn, **Production Readiness Center V2**, **Owner Activation Wizard 12 bước**, migration bổ sung **`021_remediation_readiness_integrity.sql`**, kiểm tra tự động **`336/336`** (`DEMO` & `OFFICIAL`), kiểm tra `/demo` độc lập và quét bảo mật đều đã hoàn tất.  
> Phiên bản hiện vẫn giữ nguyên **`3.1.0-beta.1`** (mục tiêu `3.2.0 Stable`). Dưới đây là **danh sách duy nhất** gồm các bước bắt buộc thực hiện bên ngoài sandbox (không lưu mật khẩu/khóa bí mật vào giao diện web hoặc git).

---

## Checklist 12 bước theo đúng thứ tự (khớp Owner Activation Wizard trong `/admin`)

1. **Cấu hình biến môi trường Vercel (`NESTRA-OFFICIAL`)**  
   Đặt Root Directory = `/` (gốc repo), khai báo đủ `VITE_DEPLOYMENT_PROFILE=OFFICIAL`, `DEPLOYMENT_PROFILE=OFFICIAL`, `VITE_DATA_MODE=CONNECTED_SUPABASE`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, **`SUPABASE_SECRET_KEY`** *(chỉ server)*, `DATABASE_URL` *(chỉ server)*, giữ nguyên các khóa an toàn (`PAYMENT_MODE=DISABLED`, `REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false`, `VITE_ALLOW_INDEXING=false`, `VITE_NESTRA_PRO_MODE=MOCK`). Xem bảng đầy đủ tại `VERCEL_ENVIRONMENT_MATRIX.md`.
2. **Chạy migration bổ sung Supabase `001`–`021` (không reset dữ liệu)**  
   Trong Supabase SQL Editor (xác nhận đã có bản sao lưu trước khi chạy), chạy tuần tự các file chưa áp dụng đến hết:
   - `016_account_master_roles.sql` (đồng bộ 20 vai trò, `ON CONFLICT DO NOTHING`)
   - `018_public_auth_account_center.sql` (Account Center, `RESTRICTIVE` RLS, RPC vai trò/khóa tài khoản)
   - `019_admin_org_review_and_audit.sql` (duyệt tổ chức đúng cột `operating_model`/`role_key`, thu hồi vai trò, chặn tự duyệt)
   - `020_operations_email_support_center.sql` (SLA/CSAT, `support_ticket_notes`, `email_delivery_logs`, hoàn tiền & snapshot vận hành)
   - **`021_remediation_readiness_integrity.sql`** (gia cố `nestra_is_platform_admin()` chặn admin `SUSPENDED`, bổ sung `role_approved = true` & chặn `iot_admin` ở `018`, gia cố Storage `009` + policy `private-documents` `UPDATE`, sửa RLS cập nhật `support_tickets` cho admin + RPC `nestra_admin_update_support_ticket` / `nestra_submit_support_csat`, khóa chuyển trạng thái hoàn tiền một chiều, trigger chặn CRLF cho `email_delivery_logs`, thêm RPC kiểm tra `nestra_verify_migration_state()`).
3. **Kích hoạt Super Admin chính thức (`017`)**  
   Đăng nhập lần đầu trên `https://nestra.asia` bằng **`taminhnghia.com@gmail.com`** (email đã xác thực), chạy `017_official_super_admin_bootstrap.sql`, sau đó đăng xuất rồi đăng nhập lại. Xác minh mở được `/admin` → tab **Sẵn sàng 15 dịch vụ**.
4. **Cấu hình Google OAuth PKCE & Google One Tap (`OFFICIAL` only)**  
   - Trong Supabase Auth → URL Configuration: Site URL `https://nestra.asia`, thêm Redirect URLs `/auth/callback`, `/auth/reset-password` cho `nestra.asia` và `nestra-jet-eight.vercel.app`.
   - Khóa Google Cloud Authorized Origins đúng tên miền `nestra.asia` / `nestra-jet-eight.vercel.app`.
   - Dán Google Client Secret **chỉ trong Supabase Dashboard**; nếu bật Google One Tap, chỉ thêm biến công khai `VITE_GOOGLE_CLIENT_ID` trên Vercel `NESTRA-OFFICIAL`.
5. **Xác minh tên miền gửi email trên Resend**  
   Thêm và xác minh đủ bản ghi DNS (`SPF`, `DKIM`, `DMARC`) cho `nestra.asia`, tạo API key chỉ có quyền gửi (`sending-only`).
6. **Cấu hình SMTP & biến server Resend**  
   Cấu hình Resend SMTP trong Supabase Auth cho email xác thực & quên mật khẩu; thêm **`RESEND_API_KEY`** và **`RESEND_FROM_EMAIL`** (server-only, tuyệt đối không dùng tiền tố `VITE_`) trên Vercel `NESTRA-OFFICIAL`.
7. **Gửi & xác minh email thử nghiệm của Super Admin**  
   Trong `/admin` → tab **Vận hành & Email**, dùng nút gửi email thử nghiệm (chỉ gửi tới email đã xác thực của chính Super Admin, giới hạn 5 lần/giờ & nghỉ 60s), kiểm tra email đến hộp thư thực tế và có bản ghi trong `email_delivery_logs`.
8. **Tạo dự án Vercel độc lập `NESTRA-DEMO` & gắn DNS**  
   Đặt **Root Directory = `demo`**, trỏ `CNAME` `demo.nestra.asia` về Vercel. **Không** gắn `SUPABASE_SECRET_KEY`, `DATABASE_URL`, `RESEND_API_KEY`, `VITE_GOOGLE_CLIENT_ID` hay key `PAYOS_*`. Giữ nguyên đóng băng `/demo` (`demo/DEMO_FROZEN.json`), không chạy `sync-demo-from-root.sh`.
9. **Xác nhận Backup / PITR & Giám sát lỗi**  
   Bật Supabase Daily Backups / PITR (mục tiêu RPO/RTO xem `BACKUP_AND_RECOVERY.md`), bật Vercel Log Drains hoặc gắn `SENTRY_DSN` (server-only), lên lịch diễn tập khôi phục định kỳ.
10. **Chạy CI Chromium E2E & UAT trực tiếp**  
    Đẩy mã nguồn lên GitHub (sandbox này không có `.git` để tự kiểm tra/push commit) để chạy đủ 5 job CI + Playwright Chromium (Desktop, Tablet, Mobile). Hoàn thành `UAT_CHECKLIST.md` trên trình duyệt thật tại `https://nestra.asia` và `https://demo.nestra.asia`, gồm kiểm tra tải ảnh thật lên `listing-images`/`avatars`, RLS chặn `SUSPENDED`/tự duyệt, và ghi chú nội bộ CSKH.
11. **Kiểm chứng payOS Sandbox 6 bước (Tùy chọn — giữ khóa thanh toán)**  
    Giữ `PAYMENT_MODE=DISABLED` trong khi chạy 6 bước xác minh Sandbox (`COMMERCIAL_ACTIVATION_GUIDE.md`), gồm chữ ký HMAC webhook, chống trùng idempotency và sai lệch số tiền.
12. **Phê duyệt tách biệt hai quyết định phát hành**  
    - **Phê duyệt Go-Live Production (`3.2.0 Stable`)**: chỉ sau khi bước 1–10 đạt `PASS` và không còn lỗi P0/P1.
    - **Phê duyệt Thương mại & Thanh toán thật (`PAYMENT_MODE=LIVE`)**: quyết định riêng biệt, chỉ sau khi bước 11 đủ 6 mốc bằng chứng và có văn bản chấp thuận của chủ sở hữu.
