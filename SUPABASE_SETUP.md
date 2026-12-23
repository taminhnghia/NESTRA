# NESTRA — Supabase Connected Beta Setup Guide

- **Official Domain (Canonical)**: `https://nestra.asia`
- **Fallback Deployment**: `https://nestra-jet-eight.vercel.app`
- **Supabase Project URL**: `https://djnytcfxjipjdgwetksc.supabase.co`
- **Database Migration Execution Status**: **`PENDING_OWNER_EXECUTION`** (chưa chạy trên Supabase thật từ môi trường sandbox)
- **Latest Migration**: `015_payment_webhook_strict_p0.sql` (cộng script gộp `supabase/NESTRA_MASTER_INIT.sql` đã đồng bộ đến `015` cho DB trống)
- **Payment Status**: **`DISABLED`** (`payOS` đã chuẩn bị adapter & Vercel Functions, chưa kích hoạt thanh toán thật)

---

## 1. Biến môi trường trên Vercel (Environment Variables)

### Public (Frontend — an toàn cho trình duyệt)
| Variable | Value |
|---|---|
| `VITE_DATA_MODE` | `DEMO_LOCAL` (mặc định test) hoặc `CONNECTED_SUPABASE` (sau khi chạy xong migrations) |
| `VITE_SUPABASE_URL` | `https://djnytcfxjipjdgwetksc.supabase.co` (chủ dự án đã cấu hình) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Publishable/anon key từ Supabase Dashboard (chủ dự án đã cấu hình) |
| `VITE_APP_ENV` | `BETA` |
| `VITE_COMMERCIAL_MODE` | `DISABLED` |

### Server-Only (CHỈ đặt trên Vercel Serverless Environment — KHÔNG BAO GIỜ dùng tiền tố `VITE_`)
| Variable | Purpose |
|---|---|
| `SUPABASE_SECRET_KEY` | Secret / service role key dùng riêng trong `/api/*` |
| `DATABASE_URL` | Connection string PostgreSQL (tùy chọn cho tác vụ CLI/migration) |
| `APP_BASE_URL` | `https://nestra.asia` (fallback: `https://nestra-jet-eight.vercel.app`) |
| `PAYOS_CLIENT_ID` | *(Tương lai)* payOS Client ID |
| `PAYOS_API_KEY` | *(Tương lai)* payOS API Key |
| `PAYOS_CHECKSUM_KEY` | *(Tương lai)* payOS Checksum Key để xác minh webhook HMAC-SHA256 |
| `PAYMENT_MODE` | `DISABLED` |
| `REAL_PAYMENT_ENABLED` | `false` |
| `COMMERCIAL_ENABLED` | `false` |

---

## 2. Thứ tự chạy SQL Migrations trên Supabase SQL Editor

Mở **Supabase Dashboard → SQL Editor → New Query** và chạy tuần tự từng file trong `supabase/migrations/`:

1. `001_core_identity.sql` — Roles, permissions, profiles, trigger tạo profile an toàn & khóa tự nâng quyền.
2. `002_organizations_permissions.sql` — Organizations, workspaces & hàm kiểm tra quyền `SECURITY DEFINER`.
3. `003_property_inventory.sql` — Properties, buildings, floors, units, rooms, beds, media, availability, pricing (integer VND).
4. `004_rental_marketplace.sql` — Listings, distribution grants, favorites, compare, saved searches, requests, applications, rental passports & consents.
5. `005_rental_transactions.sql` — Appointments, tours, conversations, messages, offers, journeys, rental groups.
6. `006_broker_operator.sql` — Operator authorizations, brokers, leads, attributions, commissions (khóa tự duyệt hoa hồng).
7. `007_living_marketplace.sql` — Service providers, catalog, requests, quotations, bookings, reviews, products.
8. `008_notifications_realtime.sql` — Notifications, support, moderation, audit logs, mutation records & selective Realtime publication.
9. `009_storage_policies.sql` — Buckets (`listing-images`, `property-images`, `provider-images`, `product-images`, `avatars`, private `private-documents`) + RLS.
10. `010_payment_foundation.sql` — Commercial plans, subscriptions, payment orders, webhook events, reconciliations, refunds.
11. `011_rls_policies.sql` — Bật RLS toàn bộ bảng exposed và thiết lập chính sách `auth.uid()` cô lập dữ liệu.
12. `012_database_functions.sql` — RPC giao dịch (`nestra_create_appointment`, `nestra_transition_appointment`, `nestra_submit_rental_offer`, `nestra_approve_commission`).
13. `013_demo_seed_optional.sql` — *(Tùy chọn)* Danh mục tiện ích, nhóm dịch vụ & gói tham chiếu ở trạng thái `active = false`. **Không tạo tài khoản giả.**
14. `014_payment_security_p0.sql` — Bảng `payment_webhook_security_logs` tách riêng cho chữ ký không hợp lệ, RPC nguyên tử `nestra_process_payos_webhook` (`SECURITY DEFINER SET search_path = public`, khóa `FOR UPDATE`, không ghi đè `PAID_VERIFIED`, `REVOKE ALL` khỏi `anon`/`authenticated`).
15. `015_payment_webhook_strict_p0.sql` — Siết chặt đối soát webhook: không tự mặc định `'00'`/`'VND'`, dành riêng `order_code = 123` cho mẫu đăng ký payOS, từ chối số tiền không dương (chạy SAU `014`).

> **DB trống hoàn toàn**: Có thể dùng script gộp `supabase/NESTRA_MASTER_INIT.sql`. **DB đã chạy một phần**: chỉ chạy file migration còn thiếu theo thứ tự (tuyệt đối không chạy `DROP TABLE` / `TRUNCATE`).

---

## 3. Xác minh schema sau khi chạy migrations

Chạy truy vấn sau trong SQL Editor:

```sql
-- Kiểm tra tất cả bảng đã bật RLS chưa (kết quả mong muốn: 0 dòng)
SELECT tablename
FROM pg_tables
WHERE schemaname = 'public' AND rowsecurity = false;

-- Kiểm tra buckets Storage đã tạo
SELECT id, public, file_size_limit FROM storage.buckets ORDER BY id;

-- Kiểm tra các bảng được bật Realtime
SELECT tablename FROM pg_publication_tables
WHERE pubname = 'supabase_realtime' AND schemaname = 'public'
ORDER BY tablename;
```

Sau khi xác minh xong, vào **Admin → System → "Kiểm tra kết nối Supabase"** để chạy chẩn đoán trực tiếp.

---

## 4. Cấu hình Supabase Auth

1. Vào **Authentication → URL Configuration**:
   - **Site URL**: `https://nestra.asia`
   - **Redirect URLs**:
     - `https://nestra.asia/auth/callback`
     - `https://nestra.asia/auth/reset-password`
     - `https://nestra.asia/**`
     - `https://nestra-jet-eight.vercel.app/auth/callback` (fallback deployment)
     - `https://nestra-jet-eight.vercel.app/auth/reset-password` (fallback deployment)
2. **Email Provider**:
   - Mặc định Supabase giới hạn số lượng email/giờ trên dịch vụ tích hợp (phù hợp kiểm thử nội bộ giới hạn). Khi mở rộng production cần cấu hình Custom SMTP (Resend/SES).
3. **Google OAuth (tùy chọn, không bắt buộc khi khởi chạy Beta)**:
   - Bật tại **Authentication → Providers → Google**, điền Client ID/Secret từ Google Cloud Console, và thêm callback URL do Supabase cung cấp.
4. **Phân quyền an toàn**:
   - `raw_user_meta_data.requested_role` chỉ dùng để ghi nhận nhu cầu vai trò thường (`seeker`, `tenant`, `landlord`, `broker`, ...). Các vai trò đặc quyền (`admin`, `super_admin`, `moderator`, `org_admin`) bị chặn tuyệt đối ở trigger & RPC và phải do quản trị viên phê duyệt trực tiếp.

---

## 5. Rollback Procedure

- Nếu migration gặp lỗi trước khi có dữ liệu người dùng thật, chỉ rollback đối tượng bị lỗi theo thứ tự ngược lại (`012` → `001`) hoặc khôi phục snapshot từ **Supabase Dashboard → Database → Backups**.
- Để quay về chế độ Demo tức thì mà không ảnh hưởng database: đặt `VITE_DATA_MODE=DEMO_LOCAL` trên Vercel và Redeploy.

---

## 6. Hướng dẫn tích hợp payOS (Tương lai — Chưa kích hoạt)

Các Vercel Serverless Functions đã sẵn sàng tại:
- `POST /api/payment/create` — Tạo payment link với giá lấy từ catalog server-side (tuyệt đối không tin số tiền từ frontend).
- `POST /api/payment/webhook` — Xác minh HMAC-SHA256 timing-safe, hỗ trợ payload mẫu `orderCode: 123 / VQRIO123`, kiểm tra số tiền/tiền tệ, chống xử lý trùng lặp idempotent & ghi đối soát.
- `GET /api/payment/status` — Kiểm tra trạng thái đơn hàng theo quyền sở hữu (KHÔNG đánh dấu `PAID` từ `returnUrl`).
- `POST /api/payment/cancel` — Hủy đơn hàng chưa thanh toán của chính người dùng.

**Lưu ý**: Không tự giả định payOS có môi trường sandbox tách biệt. Không kích hoạt `REAL_PAYMENT_ENABLED=true` / `COMMERCIAL_ENABLED=true` khi chưa hoàn tất đối soát pháp lý & kiểm thử nghiệm thu thực tế.
