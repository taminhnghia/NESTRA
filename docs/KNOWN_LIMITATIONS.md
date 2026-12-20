# Known Limitations — NESTRA V1.2.0

1. **Chế độ dữ liệu Demo cục bộ**: toàn bộ dữ liệu lưu trên IndexedDB/localStorage của trình duyệt hiện tại, chưa đồng bộ đa thiết bị hay đa người dùng qua backend.
2. **Bảo mật/Auth demo**: bộ chuyển tài khoản (Demo Account Switcher) chỉ phục vụ minh họa phân quyền RBAC trên client, **không dùng làm xác thực production**.
3. **Tọa độ & khoảng cách**: các trường học/địa điểm trong `DEFAULT_LANDMARKS` gắn nhãn `DEMO_APPROXIMATE`. Khoảng cách là đường chim bay (Haversine); chưa có thời gian di chuyển theo giao thông thật vì chưa nối Routing Provider.
4. **AI Matching**: đang chạy rule-based local NLP trên trình duyệt (chưa nối server-side Gemini API).
5. **SEO phía Client**: thẻ meta/OG/JSON-LD cập nhật bằng JS khi đổi route; để crawler mạng xã hội và công cụ tìm kiếm index tối ưu nhất cần SSR/prerendering ở production.
6. **PWA & Thông báo**: Service Worker chỉ cache tài nguyên tĩnh để hoạt động offline cho app shell; chưa có Web Push notification server, chưa gửi SMS/Email thật khi đặt lịch.
7. **Bundle size & Vite config**: chunk `index-*.js` hiện khoảng `1.13 MB` minified (`300 kB` gzip) do chưa lazy-load các portal Host/Tenant/Admin. `vite.config.ts` có cảnh báo nhỏ về `__dirname` với `configLoader: 'native'` trong tương lai.
8. **Kiểm thử E2E**: đã kiểm chứng 45 unit/integration tests, TypeScript check và production build; chưa chạy Playwright/Cypress trên trình duyệt thật.
