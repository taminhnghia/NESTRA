# NESTRA — payOS & Vercel Serverless Integration Guide (Mega Prompt 14)

- **Official Webhook URL**: `https://nestra.asia/api/payment/webhook`
- **Health Check URL**: `https://nestra.asia/api/payment/health`
- **Return URL**: `https://nestra.asia/payment/return`
- **Cancel URL**: `https://nestra.asia/payment/cancel`
- **Fallback Deployment**: `https://nestra-jet-eight.vercel.app`
- **Payment Activation Status**: **`DISABLED`** (`REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false`)

---

## 1. Ma trận trạng thái trung thực (Milestone Readiness Matrix)

| Milestone | Status | Ghi chú |
|---|---|---|
| `SOURCE_IMPLEMENTED` | **YES** | Đã triển khai `@payos/node` v2.0.6, Vercel API (`/api/payment/{create,status,webhook,cancel,health}`), Payment UX (`/thanh-toan`, `/payment/return`, `/payment/cancel`, `/lich-su-thanh-toan`), SQL `010_payment_foundation.sql`, `011_rls_policies.sql`, và P0 `014_payment_security_p0.sql` (RPC nguyên tử `nestra_process_payos_webhook` + bảng `payment_webhook_security_logs`). |
| `CONFIG_PRESENT` | **OWNER_CONFIRMED_ON_VERCEL** | Chủ dự án xác nhận đã cấu hình `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` trên Vercel Production. Cần bổ sung `APP_BASE_URL=https://nestra.asia` và `SUPABASE_SECRET_KEY`. |
| `DATABASE_CONNECTED` | **PENDING_OWNER_EXECUTION** | Chưa chạy migrations `001`→`014` trên Supabase SQL Editor từ sandbox. |
| `WEBHOOK_VERIFIED` | **PENDING_DEPLOYMENT** | Phải deploy lên Vercel & gán domain `https://nestra.asia` trước khi nhấn xác minh webhook trên payOS Dashboard. |
| `PAYMENT_TESTED` | **UNIT_TESTED_ONLY** | Đã kiểm thử chữ ký HMAC, chống chiếm dụng `event_key`, payload tối giản, payload mẫu, sai số tiền, trùng lặp, hết hạn, hủy đơn, khóa ghi đè `PAID_VERIFIED` & chặn tự duyệt hoàn tiền ở unit tests. Chưa thử nghiệm live. |
| `PAYMENT_ACTIVATED` | **NO (`DISABLED`)** | Không tự động kích hoạt thương mại dù đã có credentials. |

---

## 2. Danh sách biến môi trường trên Vercel Production

### Public (Frontend — an toàn cho trình duyệt)
- `VITE_SUPABASE_URL` *(đã cấu hình)*
- `VITE_SUPABASE_PUBLISHABLE_KEY` *(đã cấu hình)*
- `VITE_DATA_MODE=DEMO_LOCAL` *(chỉ đổi sang `CONNECTED_SUPABASE` sau khi chạy xong migrations `001`→`014`)*

### Server-Only (TUYỆT ĐỐI KHÔNG thêm tiền tố `VITE_`)
- `PAYOS_CLIENT_ID` *(đã cấu hình)*
- `PAYOS_API_KEY` *(đã cấu hình)*
- `PAYOS_CHECKSUM_KEY` *(đã cấu hình)*
- `APP_BASE_URL=https://nestra.asia` *(cần bổ sung ngay)*
- `SUPABASE_SECRET_KEY` *(cần bổ sung để `/api/payment/*` xác thực JWT và chạy RPC nguyên tử `nestra_process_payos_webhook`)*
- `PAYMENT_MODE=DISABLED`
- `REAL_PAYMENT_ENABLED=false`
- `COMMERCIAL_ENABLED=false`

---

## 3. Hướng dẫn cấu hình Webhook trên payOS Dashboard

1. **Deploy code lên Vercel & xác nhận HTTPS `https://nestra.asia` hoạt động**.
2. Kiểm tra `GET https://nestra.asia/api/payment/health` trả JSON hợp lệ (`payosConfigStatus: "CONFIG_PRESENT"`, `paymentActivationStatus: "DISABLED"`).
3. Đăng nhập **payOS Dashboard → Kênh thanh toán (Payment Channel)**.
4. Ở mục **Webhook URL**, nhập:
   ```text
   https://nestra.asia/api/payment/webhook
   ```
5. Nhấn **Lưu & Xác minh (Verify)**. Endpoint NESTRA xác minh chữ ký HMAC-SHA256 **trước mọi ghi nhận**, ghi chữ ký sai vào bảng riêng `payment_webhook_security_logs` (không chiếm dụng `event_key`), và phản hồi `200 OK` (`SAMPLE_VERIFIED`) cho payload thử nghiệm (`orderCode: 123` / `VQRIO123`) mà **không tạo đơn thanh toán giả** trong database.
6. **Không tự giả định payOS có môi trường sandbox tách biệt.** Chỉ bật `REAL_PAYMENT_ENABLED=true` và `COMMERCIAL_ENABLED=true` khi chủ dự án hoàn tất nghiệm thu và phê duyệt rõ ràng.

---

## 4. Phạm vi thanh toán & Giới hạn an toàn pháp lý

- **Hỗ trợ sẵn (SKU tính giá hoàn toàn phía server)**: phí đăng tin, tin nổi bật 7 ngày, quảng cáo khu vực, gói Chủ nhà/Môi giới/Operator, phí dịch vụ đời sống, phí đơn sản phẩm, phí dịch vụ đối tác.
- **Tạm hoãn (`403 THIRD_PARTY_FUNDS_DEFERRED`)**: tiền thuê nhà, hóa đơn điện/nước, phí gửi xe, phí quản lý tòa nhà, tiền đặt cọc thuê. Không thu hộ vào tài khoản NESTRA mặc định; không escrow, không ví số dư, không chia tiền tự động (auto-split).

---

## 5. Rollback tức thì

- Đặt `REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false`, `PAYMENT_MODE=DISABLED` trên Vercel Production và Redeploy — toàn bộ `/api/payment/{create,status,cancel}` lập tức trả về `503 PAYMENT_DISABLED` an toàn.
