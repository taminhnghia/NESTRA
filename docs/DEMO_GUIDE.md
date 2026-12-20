# Demo Guide — NESTRA V1.3.0

Chuyển vai trò nhanh bằng **DemoAccountSwitcher** ở góc phải Header để kiểm tra từng cổng:

1. **Chủ nhà / Đơn vị vận hành (`landlord` / `rental_operator` / `admin`)**:
   - Mở `/host` để quản lý phòng, lịch xem, hợp đồng, ghi chỉ số, hóa đơn, bảo trì.
   - Nhấn nút **`ERP V1.3`** (hoặc truy cập `/host/executive`) để mở **Operator ERP Workbench**: Owners, Master Leases (sinh AP001 idempotent), Brokers (duyệt/chi hoa hồng, so sánh chi phí trống phòng), Payables (sinh định kỳ/chi trả), Finance (tách cọc trả/nhận, dự báo dòng tiền 3 kịch bản), CAPEX, Báo cáo `R01`–`R26` + xuất CSV, Operator AI.
2. **Chủ sở hữu (`property_owner`)**:
   - Mở `/owner/dashboard` — chỉ thấy tài sản thuộc quyền sở hữu (`Nguyễn An Demo` và các chủ nhà mẫu), thỏa thuận, lịch thanh toán, đối soát; ẩn margin vận hành và PII khách thuê trên mô hình thuê cố định.
3. **Môi giới (`broker` / `agency_owner`)**:
   - Mở `/broker/dashboard` — giỏ hàng theo phân công (`BR00001`–`BR00020`), sao chép link giới thiệu `?ref=...`, đăng ký lead có bảo vệ chống trùng số đã che, xem hoa hồng cá nhân (không thể tự duyệt hoa hồng).
4. **Cư dân (`tenant`)**:
   - Mở `/tenant` — chỉ xem hợp đồng, hóa đơn, chỉ số công tơ và ticket thuộc phạm vi riêng của cư dân (đã vá P0.01).
5. **Khách tìm phòng (`guest` / `seeker`)**:
   - Mở `/`, `/ban-do`, `/tim-bang-ai`, `/lich-xem/ke-hoach`.
