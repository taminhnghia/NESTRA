# Known Limitations — NESTRA V1.3.0

1. **Chưa có backend/database thật**: Dữ liệu lưu ở IndexedDB/local state trong trình duyệt; đổi máy hoặc xóa bộ nhớ trình duyệt sẽ mất dữ liệu nếu chưa xuất JSON backup.
2. **Entry bundle > 500 kB**: `dist/assets/index-BQOoe-pk.js` (`812.16 kB`, gzip `225.99 kB`) vẫn còn cảnh báo Vite do gom React, `lucide-react` và dữ liệu seed V1.2/V1.3 vào entry chunk.
3. **Authentication Demo**: Chuyển đổi tài khoản qua `DemoAccountSwitcher` chỉ phục vụ kiểm thử nội bộ demo; chưa có JWT/OAuth server-side hay mật khẩu băm.
4. **Dịch vụ bên ngoài chưa kết nối**: Tất cả adapter (`NEXO_ERP`, `VINAOFFICE_AI`, `N8N`, `GEMINI_AI`, `PAYMENT_GATEWAY`, `BANK_RECONCILIATION`, Smart Access, Camera, Parking, IoT Meter) đều ở trạng thái `configured: false`.
5. **Operator AI rule-based**: Chỉ trả lời theo mẫu câu đọc từ dữ liệu live trong `UnifiedDatabaseState`, không dùng LLM thật.
6. **Tài liệu & Hợp đồng**: Ký số eSign và xuất PDF pháp lý chưa kết nối — toàn bộ hợp đồng đều đánh dấu `DEMO_DRAFT`.
