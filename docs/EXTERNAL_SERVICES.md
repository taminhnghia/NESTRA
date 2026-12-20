# NESTRA – External Services Status

| Dịch vụ | Mục đích | Bắt buộc | Hành vi Demo | Hành vi Production | Biến môi trường | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Gemini AI | Phân tích hội thoại tìm phòng nâng cao | Không | Rule-based Vietnamese parser | Gọi qua backend route | `GEMINI_API_KEY` | Demo |
| Supabase / PostgreSQL | Lưu trữ dữ liệu & xác thực server | Có (Production) | `localStorage` | Kết nối Postgres + RLS | `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Demo |
| Map / Routing Provider | Bản đồ & thời gian di chuyển thực tế | Không | Lọc theo khu vực & thành phố | Routing API thực | `MAPS_API_KEY` | Not Configured |
| Payment Gateway | Thanh toán hóa đơn trực tuyến | Không | Thanh toán mô phỏng | Webhook đối soát | `PAYMENT_SECRET_KEY` | Demo |
| Email / SMS | Nhắc lịch, hóa đơn & OTP | Không | Thông báo trong ứng dụng | SMTP / SMS gateway | `SMTP_URL`, `SMS_API_KEY` | Not Configured |
| E-signature | Ký hợp đồng điện tử pháp lý | Không | Chưa kích hoạt | Provider adapter | `ESIGN_API_KEY` | Not Configured |
| n8n Webhooks | Tự động hóa CRM & nhắc lịch | Không | Chưa kích hoạt | Webhook có chữ ký | `N8N_WEBHOOK_URL` | Not Configured |
| NEXO ERP | Đồng bộ chứng từ kế toán | Không | Chưa kích hoạt | REST adapter | `NEXO_ERP_URL` | Not Configured |
