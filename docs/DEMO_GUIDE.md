# NESTRA — Demo Guide (V1.1)

Ứng dụng có **Demo Account Switcher** ngay trên thanh tiêu đề để chuyển nhanh giữa các vai trò trong chế độ Demo.

## Luồng trải nghiệm gợi ý

1. **Người tìm thuê (`seeker` / `guest`)**:
   - Lọc phòng theo thành phố/quận, giá, diện tích, tiện ích và nhãn **Đã xác thực**.
   - Xem phòng có cảnh báo `"Cần xác nhận lại"` (`tm-110`, quá 72 giờ chưa xác nhận).
   - Mở `/phong/:slug`, xem chi phí thực tế (True Cost Calculator), chia sẻ URL hoặc đặt lịch xem phòng.
   - Xem lại lịch đã đặt tại `/lich-xem`, hoặc lưu/so sánh 2–5 phòng cùng lúc.
   - Thử **NESTRA AI** (`/tim-bang-ai`) với câu lệnh tiếng Việt có/không dấu.
   - Khám phá `/toa-nha/:slug` và `/chu-nha/:slug`.

2. **Chủ nhà & Vận hành (`landlord`, `property_manager`, `accountant`, `maintenance_staff`)**:
   - Chuyển tài khoản sang chủ nhà, mở `/host`.
   - Sửa giá phòng trực tiếp và quay lại Marketplace để kiểm chứng đồng bộ live (`Room.baseRent`).
   - Bấm xác nhận phòng hàng loạt để khôi phục tin `ageing`/`stale` (`P.103`, `P.401`).
   - Thử chuyển phòng đang có hợp đồng về `AVAILABLE` → hệ thống sẽ chặn an toàn.
   - Lập hóa đơn hàng loạt theo kỳ, ghi nhận thanh toán một phần/đủ hoặc hoàn tiền, ghi chỉ số điện nước (thử nhập số giảm để xem cảnh báo, hoặc bật cờ thay đồng hồ), xử lý ticket bảo trì và duyệt lịch xem phòng.

3. **Người thuê (`tenant`)**:
   - Tài khoản có hợp đồng (`P.302` hoặc `S.202`): xem hợp đồng, biên lai thanh toán, biểu đồ lịch sử điện nước, gửi ticket bảo trì đồng bộ sang `/host`.
   - Tài khoản trống (`usr-tenant-empty`): kiểm chứng không rò rỉ dữ liệu phòng khác và có thể nhập mã mời (`inviteCode`) để nhận hợp đồng.

4. **Quản trị viên (`admin`, `super_admin`)**:
   - Mở `/admin`: xem KPI sống từ toàn bộ tổ chức, kiểm duyệt `NESTRA Verify`, chạy **Kiểm tra toàn vẹn dữ liệu**, xem `AuditLog`, chỉnh cấu hình thương hiệu, bật/tắt feature flags, xuất/nhập JSON sao lưu, xem báo cáo migration và reset dữ liệu Demo.
