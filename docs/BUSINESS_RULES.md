# NESTRA — Business Rules (V1.1)

Toàn bộ quy tắc nghiệp vụ nằm trong `src/services/` và được kiểm thử tự động bởi `tests/businessRules.test.ts`.

| Mã | Quy tắc | Service phụ trách |
| :--- | :--- | :--- |
| BR-01 | **Single Source of Truth về giá**: Cập nhật `Room.baseRent` tự đồng bộ lên Marketplace; hóa đơn đã phát hành giữ snapshot `items` bất biến. | `propertyService.ts`, `listingService.ts` |
| BR-02 | **Độ tươi tin đăng 72h / 7 ngày**: Quá 72 giờ chưa xác nhận sẽ đánh dấu `isAgeing` (hiển thị `"Cần xác nhận lại"`, xếp sau tin mới); quá 7 ngày sẽ tạm ẩn khỏi Marketplace (`isStaleHidden`). Xác nhận hàng loạt tại Host khôi phục ngay. | `availabilityService.ts` |
| BR-03 | **Bảo vệ phòng đang thuê**: Chặn thao tác chuyển thủ công phòng có hợp đồng hoạt động về `AVAILABLE`. | `availabilityService.ts` |
| BR-04 | **Đặt lịch xem phòng**: Chặn lịch trùng và kiểm tra sức chứa khung giờ (`ViewingSlot.capacity`), đồng thời gửi thông báo cho chủ nhà và người thuê khi đổi trạng thái. | `bookingService.ts` |
| BR-05 | **Vòng đời hợp đồng**: Chặn hợp đồng chồng ngày trên cùng phòng; khi kích hoạt tự tạo `Occupancy`, chuyển phòng `OCCUPIED`, ghi `DepositLedgerEntry`, sinh mã mời (`inviteCode`) và `AuditLog`; hỗ trợ gia hạn và thanh lý. | `contractService.ts` |
| BR-06 | **Cách ly dữ liệu người thuê**: Tenant Portal phân giải chặt theo `user → tenantProfile → activeOccupancy → contract → room`. Tài khoản chưa có hợp đồng thấy trạng thái trống và ô nhập mã mời nhận hợp đồng. | `tenantService.ts` |
| BR-07 | **Chỉ số điện nước**: Từ chối chỉ số mới nhỏ hơn chỉ số cũ trừ khi bật cờ `isMeterReplacement` (thay đồng hồ). | `utilityService.ts` |
| BR-08 | **Phát hành hóa đơn**: Không cho phép sinh trùng hóa đơn cho cùng cặp `(contractId, period)`. | `invoiceService.ts` |
| BR-09 | **Sổ cái thanh toán**: Ghi nhận qua cặp `Payment` + `PaymentAllocation`; hỗ trợ trả một phần hoặc đủ; kiểm tra `idempotencyKey`; từ chối số tiền `<= 0`, `NaN` hoặc trả vượt dư; hỗ trợ hoàn tiền (`refundPayment`). | `paymentService.ts` |
| BR-10 | **True Cost Calculator**: Tính tổng chi phí hàng tháng, chi phí mỗi người và tiền cọc ban đầu; gắn cờ khoản phí chưa rõ (`UNKNOWN`); không cộng trùng tiền cọc vào chi phí hàng tháng. | `costCalculatorService.ts` |
| BR-11 | **RBAC & cô lập tổ chức**: 9 vai trò với ma trận quyền (`ROLE_PERMISSIONS`), giới hạn dữ liệu Host theo `organizationId`. | `authService.ts` |
| BR-12 | **Migration không phá hủy**: Đọc 8 khóa `localStorage` cũ, bỏ qua trùng ID, xử lý JSON lỗi an toàn và **không xóa khóa gốc**. | `migration.ts` |
| BR-13 | **Fail-loud production adapters**: Khi cấu hình sang adapter production chưa có backend/credentials, hệ thống ném `ExternalServiceNotConfiguredError` thay vì âm thầm dùng dữ liệu giả. | `productionRepository.ts` |
