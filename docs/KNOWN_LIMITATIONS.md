# NESTRA — Known Limitations (V1.1.0)

1. **Dữ liệu cục bộ theo trình duyệt**: Trong Demo Mode, dữ liệu nằm trong IndexedDB của trình duyệt người dùng. Mở liên kết chia sẻ (`/phong/:slug`) trên thiết bị khác chỉ hiển thị được dữ liệu seed mặc định, chưa có tin người dùng vừa tự đăng trên máy cũ.
2. **Bảo mật phía client**: `RoleGuard` và `organizationId` filtering chạy ở client để mô phỏng đúng UX phân quyền; môi trường production bắt buộc kiểm soát tại backend/database (RLS).
3. **Không có giao dịch tài chính hay pháp lý thật**: Thanh toán, hoàn tiền, biên lai và hợp đồng trong Demo Mode chỉ phục vụ vận hành thử nghiệm; chưa kết nối cổng thanh toán, chữ ký số hay hóa đơn điện tử thuế.
4. **NESTRA AI dùng parser quy tắc**: Phân tích nhu cầu tiếng Việt có/không dấu chạy cục bộ (rule-based), chưa gọi mô hình ngôn ngữ lớn (LLM).
5. **Chưa có bản đồ routing & thông báo đẩy ngoài app**: Chưa tích hợp Google Maps routing, SMS, Email hay n8n webhooks.
6. **Upload ảnh trong modal đăng tin**: Lưu cục bộ trong trình duyệt, chưa đẩy lên cloud object storage.
7. **Kiểm thử trình duyệt tự động**: Hiện có 15 unit/integration tests bằng Node `tsx` cho business logic (`tests/businessRules.test.ts`); chưa thiết lập E2E browser suite (Playwright).
