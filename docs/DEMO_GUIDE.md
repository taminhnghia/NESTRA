# Hướng dẫn trải nghiệm Demo — NESTRA V1.2.0

## Kịch bản đề xuất
1. **Trang chủ & Khám phá**: mở `/`, cuộn qua 16 section động (số liệu lấy trực tiếp từ DB), thử tìm kiếm không dấu (`binh thanh`, `sai gon`, `UEH`).
2. **Bản đồ thông minh**: bấm **Bản đồ** (`/ban-do`), quan sát price pills, cụm marker, vẽ vòng tròn bán kính quanh ĐH Kinh tế (UEH) và bấm "Tìm trong vùng này". Lưu ý mọi khoảng cách là đường chim bay demo (`DEMO_APPROXIMATE`).
3. **Trang chi tiết độc lập**: mở `/phong/:slug`, xem ảnh/video, thử chọn phòng con trên tin multi-unit, thay đổi số người/xe trong True Cost Calculator V2, đặt lịch xem phòng (thử chọn giờ quá khứ để thấy hệ thống chặn theo giờ VN).
4. **Danh sách yêu thích & Tour Planner**: lưu nhiều phòng vào `/da-luu`, tạo danh sách riêng và ghi chú; thêm phòng vào `/lich-xem/ke-hoach`, bấm gợi ý thứ tự xem phòng, tích checklist 15 mục và xuất file `.ics`.
5. **AI Matching V2**: vào `/ai-match`, nhập *"Phòng gần UEH dưới 4 triệu cho 2 người, có máy lạnh, cửa sổ"*, kéo thử 7 thanh trọng số để xem điểm xếp hạng và `dataCompleteness` thay đổi theo thời gian thực.
6. **Đánh giá xác thực**: chuyển sang `usr-tenant-1` để gửi đánh giá cho phòng đang thuê; chuyển sang `usr-landlord-1` để phản hồi (và kiểm chứng không có nút ẩn đánh giá tiêu cực).
7. **Quản trị Marketplace V1.2**: chuyển sang `usr-admin`, vào `/admin` -> tab **Marketplace V1.2** để bật/tắt section trang chủ, chỉnh bộ sưu tập, từ đồng nghĩa, policy đặt lịch và xem cảnh báo chất lượng dữ liệu.
