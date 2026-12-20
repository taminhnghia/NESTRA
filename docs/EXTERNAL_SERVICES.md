# External Services Integration Blueprint — NESTRA V1.2.0

Tất cả dịch vụ dưới đây **chưa được kết nối thật trong chế độ Demo V1.2.0** và chỉ liệt kê để lên kế hoạch kích hoạt ở môi trường production. Không có API key hay thông tin nhạy cảm nào được giả lập hay gắn cứng trong mã nguồn.

| Dịch vụ | Vai trò trong NESTRA | Trạng thái V1.2 | Ghi chú tích hợp |
| --- | --- | --- | --- |
| **Supabase** | PostgreSQL, Auth, RLS, Realtime, Storage | Chưa kết nối (Stub) | Thay `storageRepository` bằng `productionRepository`, ánh xạ `UnifiedDatabaseState` sang bảng quan hệ có RLS theo `organizationId`/`tenantId`. |
| **Gemini** | Phân tích câu hỏi tự nhiên, tóm tắt đánh giá, gợi ý phòng nâng cao | Chưa kết nối (Local rule-based) | Gọi qua server-side API route (`/api/*`) triển khai giao diện `AIProvider` trong `aiMatchingService.ts`. |
| **Routing Provider** | Tính thời gian di chuyển xe máy/ô tô/đi bộ/bus (OSRM, Mapbox, Google Directions) | Chưa kết nối | V1.2 chỉ hiển thị khoảng cách Haversine (đường chim bay) và không giả lập phút di chuyển. |
| **Geocoding Provider** | Chuyển đổi địa chỉ sang tọa độ lat/lng chính xác | Chưa kết nối | Thay thế tọa độ `DEMO_APPROXIMATE` khi chủ nhà tạo/cập nhật tòa nhà. |
| **Cloud Storage** | Lưu ảnh phòng, video review, hợp đồng PDF, ảnh CCCD (S3 / R2 / Supabase Storage) | Chưa kết nối | Dùng presigned upload URL và kiểm soát quyền truy cập private cho hồ sơ thuê. |
| **Payment Gateway** | Đặt cọc online, thanh toán hóa đơn VietQR/VNPay/MoMo/Stripe | Chưa kết nối | Kết nối webhook có kiểm tra chữ ký và idempotency key với `paymentService.ts`. |
| **SMS** | OTP đăng nhập, nhắc lịch xem phòng, xác nhận SĐT | Chưa kết nối | Gửi qua backend queue; tuân thủ quy định đầu số brandname VN. |
| **Email** | Biên lai, hợp đồng PDF, thông báo đổi lịch & `AutoSearchAlert` | Chưa kết nối | Gửi transactional email (Resend/SES/SendGrid) kèm cơ chế unsubscribe. |
| **Push Notifications** | Web Push / Mobile Push cho lịch xem, hóa đơn mới, tin nhắn bảo trì | Chưa kết nối | Triển khai VAPID keys & handler trong `public/sw.js` sau khi có backend. |
| **n8n** | Tự động hóa luồng nhắc xác nhận phòng trống 72h/7 ngày, đồng bộ CRM/marketing | Chưa kết nối | Webhook outbox từ backend events (`APPOINTMENT_*`, `INVOICE_*`, `ROOM_*`). |
| **NEXO ERP** | Đồng bộ sổ cái kế toán, doanh thu tòa nhà, công nợ và hóa đơn điện tử | Chưa kết nối | Tích hợp 2 chiều qua REST API server-side theo kỳ chốt sổ. |
| **VinaOffice AI** | Trợ lý vận hành văn phòng, xử lý hồ sơ thuê/hợp đồng và CSKH tự động | Chưa kết nối | Tích hợp qua gateway nội bộ có kiểm soát phân quyền và audit log. |
