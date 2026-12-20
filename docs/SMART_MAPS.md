# Smart Maps (`src/components/maps/SmartMapPage.tsx` & `src/services/locationService.ts`)

## Công nghệ sử dụng
- **Leaflet** (`leaflet` + `@types/leaflet`) kết hợp tile **OpenStreetMap** miễn phí (hiển thị đầy đủ attribution OpenStreetMap).
- Tải lười (lazy-loaded chunk `SmartMapPage-*.js`, ~20.73 kB) để giữ dung lượng bundle ban đầu gọn nhẹ.

## Tính năng chính
- **Price Pills**: marker hiển thị giá thuê ngắn gọn (vd. `3.5tr`), nổi bật khi được chọn hoặc hover.
- **Grid Clustering**: gom cụm marker theo lưới tọa độ khi có nhiều phòng gần nhau ở mức zoom xa.
- **Tìm kiếm theo vùng bản đồ (bounds)**: tính khung nhìn hiện tại và lọc lại qua `executeMarketplaceSearch`.
- **Bán kính quanh địa điểm/trường học**: vẽ vòng tròn bán kính quanh `DEFAULT_LANDMARKS` (hỗ trợ nhiều cơ sở UEH).
- **Geolocation**: xin quyền vị trí trình duyệt an toàn, có fallback thông báo rõ ràng nếu từ chối hoặc lỗi.
- **Tile Error Fallback**: hiển thị thông báo thân thiện khi mạng lỗi hoặc tile server OSM bị chặn.

## Nguyên tắc trung thực dữ liệu
- Hàm `haversineDistanceKm` trả về `null` nếu thiếu bất kỳ tọa độ nào (không bao giờ trả `0` hoặc khoảng cách giả).
- Mọi khoảng cách đều ghi rõ là **đường chim bay (ước lượng)**.
- Thời gian di chuyển thực tế cần tích hợp Routing Provider ở môi trường production (xem `docs/EXTERNAL_SERVICES.md`).
- Toàn bộ điểm mốc mặc định đều gắn cờ `source: 'DEMO_APPROXIMATE'` và `isDemo: true`.
