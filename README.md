# NESTRA – Smart Rental & Living Platform

> **Smarter Homes. Better Living.**  
> **Tổ ấm thông minh. Cuộc sống tốt hơn.**

Nền tảng tìm thuê và quản lý nhà ở thông minh dành cho người thuê trọ, sinh viên, người đi làm và chủ nhà tại Việt Nam.

## Hệ sinh thái NESTRA

- **NESTRA Home** — Tìm kiếm phòng trọ, nhà nguyên căn, căn hộ mini và ký túc xá / ở ghép.
- **NESTRA Verify** — Quy trình xác thực tin đăng thực tế, minh bạch chi phí điện nước.
- **NESTRA Reels** — Video review trực quan từng khu vực trong phòng trước khi đi xem.
- **NESTRA Match** — Tính năng tìm trọ tự động theo khu vực, ngân sách và diện tích.
- **NESTRA Host** — Đăng tin miễn phí và quản lý danh sách phòng cho thuê dành cho chủ nhà.
- **NESTRA Living** — Đặt lịch hẹn xem phòng và quản lý phòng đã lưu.
- **NESTRA Maps** — Khám phá chỗ ở theo thành phố và quận/huyện.
- **NESTRA Insights** — Trung tâm hướng dẫn (`/huong-dan`) và cẩm nang kinh nghiệm thuê trọ.
- **NESTRA AI**, **NESTRA Services**, **NESTRA Partner**, **NESTRA Business** — Các phân hệ mở rộng trong hệ sinh thái.

## Cấu hình thương hiệu tập trung

Toàn bộ tên thương hiệu, khẩu hiệu, email hỗ trợ, hotline, SEO metadata và danh mục hệ sinh thái được quản lý tại một file duy nhất:

```
src/config/brand.ts
```

Logo chữ phẳng tối giản (không sử dụng gradient) được quản lý tại `src/components/BrandLogo.tsx`.

## Tương thích ngược dữ liệu trình duyệt

Để bảo toàn toàn bộ dữ liệu người dùng đã lưu trước đó (phòng đã lưu, tin đã đăng, tiêu chí tìm tự động và lịch hẹn xem phòng), ứng dụng giữ nguyên các khóa `localStorage` hiện có:

- `tromoi_saved_ids_v1`
- `tromoi_user_listings_v1`
- `tromoi_alerts_v1`
- `tromoi_appointments_v1`
