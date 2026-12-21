# Checklist kiểm tra trước khi Production (V1.6.0)

> Lưu ý: Bản V1.6.0 hiện hoàn thiện **Functional Demo (`DEMO_LOCAL`)** và **khung kết nối đa người dùng (`CONNECTED` skeleton)**. KHÔNG công bố production-ready cho tới khi toàn bộ mục dưới đây được kiểm thử với database & auth thật.

## Đã hoàn tất trong source V1.6.0
- [x] Không còn fallback tự chọn `db.users[0]` ở Rental Passport; bắt buộc xác nhận người nhận + audit log.
- [x] Không còn fallback `units[0]` hay giới hạn `slice(0, 15)` / `slice(0, 20)` ở Offer / Tour / Picker.
- [x] Hợp nhất Tour Planner tại `/hanh-trinh-xem-phong` (giữ alias `/lich-xem/ke-hoach`).
- [x] Tách rõ `VITE_DATA_MODE=DEMO_LOCAL | CONNECTED`; không silent fallback về demo ở `CONNECTED`.
- [x] `/api/system/status` chỉ trả trạng thái non-secret; `/api/viewings` trả `503` khi thiếu PostgreSQL.
- [x] Entry chunk Vite `< 500 kB`, `tsc --noEmit` 0 lỗi, **153/153 tests PASS**.
- [x] Thông báo trung thực: chỉ in-app DEMO; Email/SMS/Zalo tắt.

## Cần hoàn tất trước khi Go-Live đa người dùng
- [ ] Triển khai migration SQL cho bảng `viewings`, `conversations`, `offers`, `passport_share_grants`, `notifications` kèm RLS policy.
- [ ] Kiểm thử end-to-end 2 trình duyệt / 2 tài khoản thật khác vai trò & khác tổ chức (chặn truy cập chéo 403/RLS).
- [ ] Tích hợp Object Storage thật cho ảnh/video tin đăng (signed upload URL, kiểm tra MIME/dung lượng).
- [ ] Tích hợp nhà cung cấp gửi thông báo thật (Email/SMS/Zalo OA) nếu bật ngoài in-app.
- [ ] Hoàn thiện chính sách quyền riêng tư, điều khoản sử dụng và cơ chế xóa tài khoản/dữ liệu.
- [ ] Tắt Demo Center (`ENABLE_DEMO_MODE=false`) và đặt `VITE_DATA_MODE=CONNECTED`.
