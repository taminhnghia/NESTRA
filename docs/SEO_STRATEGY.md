# SEO & PWA Strategy

## SEO (`index.html`, `src/utils/seo.ts`, `public/robots.txt`)
- Đồng bộ thẻ `<title>`, `<meta name="description">`, Open Graph (`og:title`, `og:description`, `og:type`), Twitter card và `theme-color: #102A43`.
- Schema.org `WebApplication` JSON-LD khai báo sẵn trong `index.html`.
- Khi chuyển route (`/` -> `/phong/:slug`, `/ban-do`, `/bo-suu-tap/:slug`...), `applyPageSeoMeta` cập nhật tiêu đề và mô tả động (phục vụ chia sẻ và kiểm tra client-side; để tối ưu crawler đầy đủ cần SSR/prerender ở production).
- Hàm `buildSitemapXml(paths, baseUrl)` tạo XML sitemap hợp lệ, tự động loại bỏ URL trùng lặp (được kiểm tra bởi Test 45).
- `public/robots.txt` cho phép thu thập các trang public và trỏ tới sitemap.

## PWA (`public/manifest.webmanifest`, `public/sw.js`, `src/hooks/usePWAInstall.ts`)
- Không dùng `vite-plugin-pwa` để tránh xung đột với Vite 8; thay bằng cấu hình gọn nhẹ kiểm soát trực tiếp.
- 4 icon PNG RGBA hợp lệ được tạo trong `public/`: `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, `apple-touch-icon.png`.
- Service Worker (`public/sw.js`) **chỉ cache tài nguyên tĩnh** (app shell, CSS/JS/icon), không bao giờ cache dữ liệu cá nhân, lịch hẹn, hóa đơn hoặc API private.
- `OfflineIndicator.tsx` theo dõi kết nối qua `useOnlineStatus` và `PWAInstallButton.tsx` hiển thị nút cài đặt khi trình duyệt phát sự kiện `beforeinstallprompt`.
