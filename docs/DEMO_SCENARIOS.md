# NESTRA V1.5.0 — Kịch bản trải nghiệm Demo (Functional Demo)

> **Lưu ý quan trọng**: Demo Center chỉ phục vụ trải nghiệm cục bộ trên trình duyệt (`IndexedDB` / `localStorage`). Không sử dụng cơ chế đổi vai trò trong Demo Center làm xác thực hay phân quyền production.

1. **Hành trình tìm thuê 6 bước (`/hanh-trinh-thue`)**: Chọn tài khoản `usr-seeker-1`, xem số liệu thật được tổng hợp trực tiếp từ dữ liệu tài khoản (nhu cầu, đã lưu, so sánh, lịch trình xem phòng, đề nghị giá, tiến độ checklist chuyển nhà).
2. **Rental Request Marketplace (`/yeu-cau-thue`)**:
   - Đổi vai trò sang `landlord` / `broker` để chỉ thấy những tin đăng có quyền sở hữu hoặc ủy quyền hợp lệ.
   - Chọn cụ thể từng phòng/giường trống (không mặc định lấy phòng đầu tiên).
   - Xem cảnh báo vượt ngân sách và các khoản phí chưa rõ từ True Cost Engine.
   - Thử lưu nháp (`DRAFT`), gửi (`PENDING`), rút (`WITHDRAWN`), chấp nhận (`ACCEPTED` — không tự tạo hợp đồng hay đặt cọc).
3. **NESTRA Chat (`/tin-nhan`)**: Gửi câu hỏi nhanh (5 quick replies), đính kèm thẻ bảng chi phí thực tế (`COST_BREAKDOWN`), lưu trữ/chặn/báo cáo hội thoại. Đổi vai trò giữa người thuê và chủ nhà trong Demo Center để mô phỏng trả lời 2 phía.
4. **NESTRA Offer (`/de-nghi-gia`)**: Tạo đề nghị giá thuê, gửi phản đề xuất (`COUNTERED`), xem lịch sử từng vòng thương lượng (`revisions`), chấp nhận (`ACCEPTED` — khóa bất biến, không cho tự chấp nhận đề nghị của chính mình).
5. **NESTRA Tour V1.5 (`/hanh-trinh-xem-phong`)**: Tạo hành trình 1–10 phòng, đổi thứ tự điểm dừng, mô phỏng chủ nhà từ chối (giữ nguyên các lịch đã xác nhận), ghi chú riêng tư sau khi xem (không tự đăng công khai), xuất file `.ics`.
6. **NESTRA Roommates (`/o-ghep`)**: Trải nghiệm 7 tab (Khám phá, Hồ sơ của tôi, Đã lưu, Lời mời đã gửi, Lời mời đã nhận, Đã kết nối, Đã chặn), tạm ẩn hồ sơ, thu hồi lời mời, hủy kết nối, bỏ chặn, và **chia hóa đơn 5 chế độ** khớp từng đồng VND.
7. **NESTRA Living Services (`/dich-vu`)**: Gửi yêu cầu → giả lập đối tác gửi báo giá demo → chấp nhận báo giá → chốt lịch → đang thực hiện → hoàn tất → đánh giá / báo sự cố.
8. **NESTRA Passport (`/ho-so-thue`)**: Tự chọn từng trường muốn chia sẻ, xem trước đúng bản chủ nhà nhìn thấy, tạo lượt chia sẻ có thời hạn và thu hồi bất kỳ lúc nào (không chấm điểm tín dụng/con người).
9. **NESTRA Move-In (`/chuyen-nha`)**: Checklist 12 nhóm việc, thanh tiến độ, ghi chú cá nhân, thêm việc tùy chỉnh, liên kết trực tiếp sang Dịch vụ sinh hoạt.
