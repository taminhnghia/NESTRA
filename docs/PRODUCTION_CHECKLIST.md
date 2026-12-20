# NESTRA — Production Activation Checklist

Các hạng mục cần hoàn thành khi chuyển từ **Demo Mode** sang môi trường **Production**:

- [ ] **Auth & RBAC server-side**: Kết nối Supabase Auth / OIDC, cấp JWT, enforce RBAC & `organization_id` bằng Row-Level Security (RLS) trên PostgreSQL. Tắt `ENABLE_DEMO_MODE` / `DemoAccountSwitcher`.
- [ ] **Database**: Triển khai `database/schema.sql` lên PostgreSQL/Supabase, cấu hình backup tự động, index, và migration runner.
- [ ] **Object Storage**: Lưu ảnh phòng/video review/biên lai trên S3/R2/Supabase Storage thay vì data URL cục bộ.
- [ ] **AI Server Proxy**: Định tuyến `NESTRA AI` qua backend `/api/*` dùng `GEMINI_API_KEY` (không bao giờ lộ key ở client).
- [ ] **Thanh toán & Đối soát**: Tích hợp cổng thanh toán (VNPay/MoMo/PayOS/VietQR), webhook xác thực chữ ký và `idempotency_key` ở DB.
- [ ] **Thông báo**: Cấu hình SMTP/Resend/SES và SMS/ZNS OTP cho nhắc lịch xem phòng, hóa đơn và hợp đồng.
- [ ] **Hợp đồng & Hóa đơn pháp lý**: Tích hợp nhà cung cấp chữ ký số (e-sign) và hóa đơn điện tử thuế khi cần giá trị pháp lý.
- [ ] **Bản đồ & Routing**: Tích hợp Maps API để tính khoảng cách/thời gian di chuyển thực tế.
- [ ] **Observability & Bảo mật**: Rate limiting, audit log bất biến server-side, CORS chặt, HTTPS, CSP và error monitoring.
- [ ] **Kiểm thử E2E**: Bổ sung Playwright/Cypress cho các luồng quan trọng trên trình duyệt thực.
