# Search Engine V2 (`src/services/searchService.ts`)

## Kiến trúc xử lý truy vấn
1. **Chuẩn hóa chuỗi tiếng Việt**: hàm `normalizeSearchText` chuyển chữ thường, bỏ dấu thanh/mũ (NFD + xóa dấu tổ hợp, chuyển `đ -> d`) để tìm kiếm không dấu (`binh thanh` khớp `Bình Thạnh`).
2. **Đồng nghĩa thành phố & từ khóa**: hỗ trợ `sai gon`, `hcm`, `tphcm` -> `TP. Hồ Chí Minh`; `hn`, `ha noi` -> `Hà Nội`; `dn`, `da nang` -> `Đà Nẵng`; và từ khóa mở rộng quản trị được trong tab Admin V1.2.
3. **Sửa lỗi FIX 05 (AutoSearchAlert)**:
   - `normalizeLegacyPriceToVnd(value)`: chuyển giá cũ đơn vị triệu (ví dụ `5`) sang VND (`5_000_000`), giữ nguyên nếu đã là VND (idempotent).
   - `convertLegacyAlertToSearchFilter(alert)`: tạo khoảng `[0, maxPriceVnd]` để đảm bảo các phòng giá thấp hơn ngưỡng (ví dụ 2.5M–3.5M khi đặt tối đa 5M) luôn xuất hiện đầy đủ.
4. **Lọc tổng chi phí hàng tháng trung thực**:
   - Khi lọc `maxTotalMonthlyCost`, engine tách kết quả thành:
     - `completeItems`: đủ dữ liệu phí điện, nước, internet, gửi xe, quản lý để kết luận chắc chắn.
     - `needsConfirmationItems`: thiếu hoặc là phí tự lắp (`SELF_SETUP`), gắn cảnh báo cần hỏi chủ nhà thay vì giấu phòng hoặc tự ước lượng sai.
5. **Lọc không gian & ranh giới**: hỗ trợ lọc `bounds` (`north`, `south`, `east`, `west`) cho Smart Maps và lọc biên giá thuê chính xác (`minRent`, `maxRent`).
6. **Đồng bộ URL hai chiều**: `serializeSearchFilterToParams` và `parseSearchFilterFromParams` đảm bảo chia sẻ link tìm kiếm tái tạo nguyên vẹn trạng thái lọc và sắp xếp.
