# Hướng dẫn vận hành NESTRA V4 Unified (Dành cho Chủ sở hữu — TIM)

Tài liệu duy nhất bằng tiếng Việt giúp bạn thiết lập, kiểm thử từng vai trò, tạo/dọn dữ liệu mẫu và nắm rõ các cổng cần xác nhận trước khi mở thương mại.

## 1. Kiến trúc hợp nhất sau V4
- **Một ứng dụng duy nhất**: giữ toàn bộ giao diện và luồng của `NESTRA`, tích hợp đầy đủ parity từ `NESTRA-Pro` (`2af7789a5b14e857882e0c03915ba8eccaabb8c5`) theo ma trận tại `docs/PRO_PARITY.md`.
- **Tổng số serverless function**: `12` tệp dưới `/api` (đúng trần Hobby của Vercel): giữ nguyên `health`, `admin/readiness`, `email/send`, `payment/*` và bổ sung `api/v1/{resource,commands,bi,saas}.ts`.
- **Thư mục `/demo` đóng băng**: không sửa đổi, không trộn dữ liệu sang `OFFICIAL`.
- **Thanh toán thật & thương mại**: vẫn **khóa mặc định** (`PAYMENT_MODE=DISABLED`, `REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false`, `VITE_ALLOW_INDEXING=false`) cho đến khi bạn trực tiếp phê duyệt.

## 2. Thiết lập biến môi trường & Supabase (chỉ bổ sung SQL)
1. Sao chép `.env.example` thành `.env.local` và điền giá trị thực từ dashboard của bạn (tuyệt đối không commit key thật lên Git).
2. Trên **Supabase SQL Editor**, chạy nối tiếp theo đúng thứ tự các tệp **chỉ bổ sung** (không reset DB, không xóa dữ liệu thật):
   - Các migration cũ `001` → `022` (nếu chưa chạy)
   - Migration mới **`supabase/migrations/023_v4_unified_parity.sql`** (tạo bảng `accounting_periods`, `ledger_entries`, `reservations`, `contract_signatures`, `command_idempotency_keys`, `notification_outbox`, `connect_dlq`, `minimart_products`, `minimart_orders`, trigger khóa kỳ kế toán, bật RLS và cập nhật `nestra_verify_migration_state()` lên `'023'`).
3. Trong SQL Editor, chạy `SELECT public.nestra_verify_migration_state();` để xác nhận `"targetVersion": "023"` và `"ok": true`.
4. Sau khi đăng nhập Google / Email thật ít nhất 1 lần, kích hoạt Super Admin theo `017_official_super_admin_bootstrap.sql`.

## 3. Cách kiểm tra nhanh từng vai trò
- **Khách tìm nhà**: `/`, `/tim-kiem`, `/phong-tro`, `/studio`, `/can-ho`, `/duplex`, `/ky-tuc-xa`, `/co-living`, `/nha-nguyen-can`, `/video`, `/ban-do`, `/qr/:token`.
- **Đổi 6 bản hiển thị (5 ngôn ngữ)**: nhấn nút ngôn ngữ trên thanh tiêu đề để tìm và chọn **`Tiếng Việt`**, **`English`**, **`简体中文`**, **`繁體中文`**, **`한국어`**, **`Русский`**. Gói `zh-Hans`, `zh-Hant`, `ko`, `ru` gắn nhãn **Beta** vì cần người bản ngữ duyệt trước khi launch thương mại. Đơn vị tiền tệ gốc của giao dịch luôn được giữ nguyên.
- **Chủ nhà / Vận hành**: `/host`, `/host/executive`, `/dang-tin`.
- **Chủ sở hữu**: `/owner/dashboard` (cách ly 2 phía, không lộ biên lợi nhuận nội bộ hay hoa hồng môi giới).
- **Cư dân**: `/tenant` (mọi thiết bị IoT/khóa chưa liên kết phần cứng thật được gắn nhãn **MÔ PHỎNG**; **tuyệt đối không tự khóa cửa vì công nợ**).
- **Môi giới**: `/broker/dashboard` (chặn tự duyệt hoa hồng).
- **Đối tác & Nhà cung cấp dịch vụ**: `/partner` và `/provider` (quyền ghi tách biệt giữa sản phẩm minimart và phiếu bảo trì).
- **Quản trị tối cao**: `/admin` (Production Readiness V2, Operations Center, Email/Support/Refund, Translations).

## 4. Lệnh tạo dữ liệu mẫu & dọn dẹp an toàn (Dry-run mặc định)
Script `scripts/seed-v4-dataset.ts` tạo dữ liệu cố định theo `batchId` (chạy lại nhiều lần cho kết quả giống hệt nhau) và luôn xem trước trước khi ghi/xóa:

```bash
# Xem trước dataset nhỏ cho CI (30 phòng, 6 khu vực, 3 tháng)
bun scripts/seed-v4-dataset.ts --batch=ci-v4 --profile=ci --dry-run

# Xem trước spec dataset lớn (10.000 phòng, 34 khu vực, 24 tháng)
bun scripts/seed-v4-dataset.ts --batch=local-full --profile=full --dry-run

# Ghi dataset cục bộ vào tmp/seed-batch-ci-v4.json (không đụng Supabase thật)
bun scripts/seed-v4-dataset.ts --batch=ci-v4 --profile=ci --execute

# Xem trước dọn dẹp theo batch
bun scripts/seed-v4-dataset.ts --cleanup --batch=ci-v4

# Thực thi xóa file batch cục bộ
bun scripts/seed-v4-dataset.ts --cleanup --batch=ci-v4 --execute
```

## 5. Mô phỏng payOS 8 kịch bản (an toàn, 0 đồng thật)
Module `shared/unified/payosSimulator.ts` hỗ trợ đầy đủ 8 kịch bản: `success`, `cancel`, `underpaid`, `expired`, `offline`, `duplicate`, `out-of-order`, `refund`. Toàn bộ bút toán ghi vào không gian riêng `SIMULATED_LEDGER`, chặn đánh dấu đã thanh toán từ URL redirect trình duyệt, và tự khóa nếu `PAYMENT_MODE=LIVE`.

## 6. Việc cần chủ sở hữu xác nhận trước khi mở thương mại
- [ ] Đẩy mã nguồn từ môi trường có `.git` lên nhánh/PR mới trên GitHub và kiểm tra Vercel Preview.
- [ ] Chạy SQL `016` → `023` trên Supabase production và kiểm tra RLS trực tiếp.
- [ ] Kiểm tra Resend SMTP, Google OAuth PKCE & Google One Tap client ID trên domain thật `nestra.asia`.
- [ ] Nhờ người bản ngữ duyệt 4 gói ngôn ngữ mới (`简体中文`, `繁體中文`, `한국어`, `Русский`).
- [ ] Chạy Playwright E2E thật trên máy/CI có cài Chromium & WebKit.
- [ ] Chỉ bật `PAYMENT_MODE=LIVE` / `COMMERCIAL_ENABLED=true` sau khi bạn ký duyệt nghiệm thu sandbox payOS và đối soát webhook HMAC.
