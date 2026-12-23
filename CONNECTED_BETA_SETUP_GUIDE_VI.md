# NESTRA — Hướng Dẫn Thiết Lập Connected Beta & Checklist Chủ Dự Án (Tiếng Việt)

> Tài liệu hợp nhất duy nhất dành cho chủ dự án. Không bật thanh toán thật, thương mại hóa hay SEO indexing khi chưa hoàn tất toàn bộ bước kiểm chứng bên dưới.  
> Phiên bản hiện hành: **`3.1.0-beta.1`** (giữ nguyên cho tới khi hoàn tất CI Run #2 và kiểm thử live 2 tên miền).

## A. Xác nhận phát hành Stable Beta (Trước khi nâng lên `3.2.0-beta.1`)
1. **Chạy CI lần 2 liên tiếp trên GitHub Actions** (`main`, commit phát hành hiện tại): xác nhận `QUALITY_CHECK`, `BUILD_CHECK`, `BROWSER_E2E` (`147/147`, `0` fail, `0` flaky).
2. **Kiểm tra live cả 2 tên miền** (`https://nestra.asia/` và `https://nestra-jet-eight.vercel.app/`):
   ```bash
   curl -fsS https://nestra.asia/api/health
   curl -fsS https://nestra.asia/api/payment/health
   curl -fsS https://nestra-jet-eight.vercel.app/api/health
   curl -fsS https://nestra-jet-eight.vercel.app/api/payment/health
   curl -sI https://nestra.asia/ | grep -iE 'content-security-policy|referrer-policy|x-content-type-options|x-frame-options'
   curl -fsS https://nestra.asia/robots.txt
   ```
   - `/api/health` trả `200 OK`, `{ "service": "NESTRA", "status": "OK" }`.
   - `/api/payment/health` trả `200 OK`, trạng thái an toàn `DISABLED`.
   - `/robots.txt` chứa `Disallow: /` và `<meta name="robots" content="noindex, nofollow" />`.
   - Mở trình duyệt desktop + mobile (Safari/Chrome), kiểm tra không có lỗi console trên `/`, `/ban-do`, `/hanh-trinh-thue`, `/nhom-tim-nha`, `/auth/callback`, `/owner/dashboard`, `/host`, `/admin`, kiểm tra asset tĩnh và thanh điều hướng responsive.
3. **Chỉ sau khi đạt đủ mục 1–2**: đồng bộ nâng phiên bản `3.1.0-beta.1` → `3.2.0-beta.1` tại `package.json`, `src/config/releasePolicy.json`, `src/config/brand.ts`, và `server.ts` (Test `#321` kiểm tra đồng bộ tự động).

## B. Supabase Connected Readiness (TUYỆT ĐỐI KHÔNG reset database production, KHÔNG nạp dữ liệu demo vào DB thật)
1. **Lấy thông tin kết nối trên Supabase Dashboard** (Project Settings → API):
   - Biến trình duyệt (**công khai, an toàn cho bundle**): `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` (dạng `sb_publishable_...` hoặc anon key; **cấm** dán `secret`/`service_role`).
   - Biến server-only (**chỉ đặt trên Vercel Environment Variables, cấm prefix `VITE_`**): `SUPABASE_SECRET_KEY`, `DATABASE_URL`.
2. **Sao lưu trước khi chạy migration**: vào **Database → Backups** (kiểm tra Point-in-Time Recovery / snapshot hàng ngày) hoặc xuất backup thủ công `pg_dump` (chỉ đọc, không chạy lệnh DROP/TRUNCATE).
3. **Chạy migration theo đúng thứ tự** (`supabase/migrations/001` → `015`, hoặc `supabase/NESTRA_MASTER_INIT.sql` cho dự án trống mới tinh):
   - `001_core_identity.sql` (trigger `nestra_handle_new_auth_user()` gán vai trò mặc định `'seeker'`, `role_approved = false` — chặn tự nâng quyền admin).
   - `002`–`008` (tổ chức, workspace, kho phòng, marketplace, giao dịch, broker/operator, dịch vụ đời sống, thông báo/realtime).
   - `009_storage_policies.sql` (5 bucket ảnh công khai `5MB` + bucket riêng tư `private-documents` `10MB` chỉ chủ sở hữu/admin đọc được theo tiền tố `<auth.uid()>/`).
   - `010`–`012` (payment foundation, RLS bật trên toàn bộ bảng public, database functions).
   - `013_demo_seed_optional.sql` (tùy chọn — **chỉ chứa danh mục tham khảo**, không có tài khoản giả, mọi gói `commercial_plans` giữ `active = false`).
   - `014_payment_security_p0.sql` & `015_payment_webhook_strict_p0.sql` (bảo mật webhook payOS nghiêm ngặt).
4. **Kiểm tra RLS & cô lập dữ liệu** (trên Supabase SQL Editor / 2 tài khoản thử nghiệm thật):
   - Tài khoản A không đọc/sửa được `favorites`, `rental_passports` (nếu chưa consent), `messages`, `notifications`, `private-documents` của tài khoản B.
   - Tổ chức A không xem được `buildings`, `rooms`, `contracts`, `broker_leads` của tổ chức B.
   - Không bao giờ tắt RLS để sửa lỗi API.
5. **Bật chế độ kết nối có kiểm soát trên Vercel** (chỉ khi đã qua bước 1–4):
   - Đặt `VITE_DATA_MODE=CONNECTED_SUPABASE` cùng các biến public/server-only trên Vercel, redeploy và kiểm tra Admin Readiness Center.
   - Khi chưa sẵn sàng, giữ nguyên `VITE_DATA_MODE=DEMO_LOCAL`.

## C. Google OAuth (PKCE — Tuyệt đối KHÔNG commit/expose Google Client Secret)
1. **Trên Google Cloud Console** (OAuth 2.0 Client):
   - *Authorized JavaScript origins*: `https://nestra.asia`, `https://nestra-jet-eight.vercel.app`, `http://localhost:3000`.
   - *Authorized redirect URIs*: `https://<project-ref>.supabase.co/auth/v1/callback`.
2. **Trên Supabase Dashboard → Authentication → Providers → Google**:
   - Nhập `Client ID` và `Client Secret` **trực tiếp trên Supabase Dashboard** (không đưa vào GitHub, `.env` frontend, `VITE_*`, hay log).
3. **Trên Supabase Dashboard → Authentication → URL Configuration**:
   - *Site URL*: `https://nestra.asia`
   - *Additional Redirect URLs*:
     - `https://nestra.asia/auth/callback`
     - `https://nestra-jet-eight.vercel.app/auth/callback`
     - `https://nestra.asia/auth/reset-password`
     - `https://nestra-jet-eight.vercel.app/auth/reset-password`
     - `http://localhost:3000/auth/callback`
4. **Kiểm thử OAuth thật sau khi cấu hình**:
   - Đăng nhập Google trên cả `nestra.asia` và `nestra-jet-eight.vercel.app`.
   - Xác nhận redirect `/auth/callback` xóa `?code=` trên thanh địa chỉ, tạo profile với `platform_role = 'seeker'` (`role_approved = false`), khôi phục phiên sau khi tải lại trang, và đăng xuất xóa phiên/cache runtime sạch.
   - **Lưu ý kỹ thuật**: hiện `CloudAccountButton.tsx` đang dùng Firebase Google Auth; hàm Supabase `signInWithGoogleOAuth()` (PKCE) đã sẵn sàng trong `src/services/supabaseService.ts` để gắn vào nút đăng nhập Supabase khi chuyển sang `CONNECTED_SUPABASE`.

## D. Cờ an toàn bắt buộc giữ nguyên
- `REAL_PAYMENT_ENABLED=false` · `PAYMENT_MODE=DISABLED`
- `COMMERCIAL_ENABLED=false` · `VITE_COMMERCIAL_MODE=DISABLED`
- `VITE_ALLOW_INDEXING=false`
- `VITE_NESTRA_PRO_MODE=MOCK` (không chỉnh sửa repo `NESTRA-Pro`; nghiêm cấm sinh trắc học, vân tay, khóa thông minh, camera riêng tư, tự động khóa khi nợ)
