# Production Readiness Checklist — NESTRA

## Bảo mật & Hạ tầng
- [ ] Thay thế `DemoAccountSwitcher` và local repository bằng xác thực + database server-side có Row-Level Security (Supabase/PostgreSQL hoặc Firebase Auth + Firestore).
- [ ] Không lưu secret/API key trên frontend; đưa toàn bộ Gemini, SMS, Email, Payment calls qua backend API có rate limiting và xác thực chữ ký webhook.
- [ ] Bật HTTPS, CSP headers, kiểm tra phân quyền RBAC ở server cho mọi mutation (`booking`, `contract`, `invoice`, `payment`, `review moderation`).

## Dữ liệu & Tích hợp ngoài
- [ ] Thay thế tọa độ `DEMO_APPROXIMATE` bằng dữ liệu xác thực từ Geocoding Provider.
- [ ] Kết nối Routing Provider để tính thời gian di chuyển xe máy/đi bộ/bus thực tế.
- [ ] Chuyển lưu trữ ảnh/video phòng và ảnh CCCD/hợp đồng sang Cloud Storage có signed URL.
- [ ] Tích hợp Payment Gateway cho đặt cọc & thanh toán hóa đơn kèm đối soát idempotency.

## SEO, Hiệu năng & QA
- [ ] Áp dụng SSR / Pre-rendering cho `/`, `/phong/:slug`, `/bo-suu-tap/:slug`, `/khu-vuc/:slug`, `/gan-truong/:slug` và xuất `sitemap.xml` động từ DB.
- [ ] Code-split `HostPortalPage`, `TenantPortalPage`, `AdminPortalPage`, `GuideCenterPage` để giảm chunk chính xuống dưới 500 kB.
- [ ] Đổi `__dirname` sang `import.meta.dirname` trong `vite.config.ts`.
- [ ] Thiết lập Playwright E2E test trên mobile & desktop + kiểm tra cài đặt PWA trên iOS Safari và Android Chrome.
