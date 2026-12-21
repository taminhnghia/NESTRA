# Kịch bản trải nghiệm nhanh (NESTRA V1.6.0 Demo Scenarios)

Mở **Demo Center** (nút bình thí nghiệm trên header) để thử toàn bộ luồng mà không cần API key hay database:

1. **Universal Account & Workspace Switcher**: Dùng mục *Không gian làm việc (cùng 1 tài khoản)* để chuyển đổi giữa các workspace được cấp quyền mà không đăng xuất.
2. **Transaction Hub 12 CTA (`/phong/:slug`)**: Chọn phòng / giường (`PER_BED`), xem **Listing Quality Score 100 điểm** (tách biệt với xác minh danh tính), bấm Chat / Đặt lịch xem / Thêm vào Tour / Đề nghị giá / Chia sẻ Passport / Xem tòa nhà / Chủ nhà / Môi giới.
3. **Owner Storefront (`/chu-nha/:slug`)**: Xem 7 tab công khai, bấm Theo dõi và Nhắn tin chủ nhà.
4. **Building Detail (`/toa-nha/:slug`)**: Chuyển giữa Sơ đồ tầng / Lưới / Danh sách, lọc trạng thái và so sánh nhiều phòng trong cùng tòa nhà.
5. **Broker Profile (`/moi-gioi/:slug`)**: Chỉ hiển thị tin đang có hiệu lực ủy quyền, không lộ hoa hồng nội bộ.
6. **Unified Tour Planner (`/hanh-trinh-xem-phong`)**: Kiểm tra cả đường dẫn cũ `/lich-xem/ke-hoach` (hiển thị banner tương thích ngược), dùng `ListingPickerModal` không còn giới hạn 15 tin, tối ưu khoảng cách, đồng bộ `Appointment` idempotent, checklist 15 điểm & xuất `.ics`.
7. **Rental Passport (`/ho-so-thue`)**: Xác nhận người nhận tường minh (không còn auto-pick `users[0]`), kiểm tra tab *Đã nhận* và *Nhật ký chia sẻ (Audit)*.
8. **Connected Pipeline (`/hanh-trinh-thue`)**: Theo dõi pipeline tự động tổng hợp từ Chat / Lịch xem / Offer / Passport / Move-in kèm ghi chú rõ *"Chưa tạo hợp đồng pháp lý"*.
9. **Notifications 14 Groups (`/thong-bao`)**: Lọc 14 nhóm, lưu trữ/khôi phục và kiểm tra bảng tùy chọn kênh (chỉ in-app; Email/SMS/Zalo tắt trung thực).
10. **Admin System Status (`/admin`)**: Mở tab Hệ thống để xem trạng thái `DEMO_LOCAL` vs `CONNECTED` (không lộ khóa bí mật).
