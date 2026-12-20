# Business Rules — NESTRA V1.2.0

## Quy tắc cốt lõi V1.1 (Giữ nguyên 100%)
- Cập nhật giá trên `Room` đồng bộ sang Marketplace nhưng **đóng băng hóa đơn lịch sử**.
- Quá 72 giờ cảnh báo cập nhật trạng thái; quá 7 ngày tự ẩn tin đăng khỏi tìm kiếm công khai cho đến khi xác nhận lại.
- Không thể chuyển phòng đang ở (`OCCUPIED`) có hợp đồng active về `AVAILABLE` thủ công.
- Hợp đồng không cho chồng lấn thời gian; chỉ số công tơ không giảm (trừ khi đánh dấu thay đồng hồ); hóa đơn chống trùng `(contractId, period)`.
- Sổ cái thanh toán hỗ trợ trả một phần/đủ, idempotency, chặn trả dư, hoàn tiền hợp lệ.
- True Cost Calculator không cộng đôi tiền cọc và đánh dấu rõ chi phí chưa xác định.
- Phân quyền RBAC và cách ly dữ liệu theo `organizationId` / `tenantId`.

## Quy tắc mới & 5 bản vá P0 V1.2
1. **FIX 01 (Múi giờ VN)**: đặt/đổi lịch phải nằm trong tương lai theo múi giờ `Asia/Ho_Chi_Minh`.
2. **FIX 02 (Tính khả dụng & multi-unit)**: chỉ đặt được tin `PUBLISHED`, phòng hợp lệ (không `MAINTENANCE`/`INACTIVE`/`OCCUPIED` nếu policy cấm, không stale >7 ngày), và bắt buộc truyền `roomId` rõ ràng với tin nhiều phòng.
3. **FIX 03 (Sức chứa slot)**: `ViewingSlot.bookedCount` luôn được suy diễn atomic từ `appointments` active, kẹp `[0, capacity]`.
4. **FIX 04 (State machine lịch hẹn)**: tuân thủ nghiêm `APPOINTMENT_ALLOWED_TRANSITIONS`; chuyển sai bị chặn và không gửi thông báo.
5. **FIX 05 (Giá `AutoSearchAlert`)**: chuẩn hóa VND idempotent và lọc khoảng `[0, maxPriceVnd]`.
6. **Verified Reviews**: chỉ user đã hoàn tất xem phòng hoặc có hợp đồng/đang thuê mới được gửi đánh giá; chủ nhà được phản hồi nhưng **không được ẩn** đánh giá tiêu cực (chỉ Admin có quyền kiểm duyệt).
7. **Chất lượng dữ liệu vs Lỗi nghiêm trọng**: thiếu phí phụ/tọa độ nằm ở `runDataQualityWarnings(db)` (cảnh báo advisory), còn lỗi cấu trúc (trùng slug, giá âm, vỡ khóa ngoại) nằm ở `runDatabaseIntegrityCheck(db)`.
