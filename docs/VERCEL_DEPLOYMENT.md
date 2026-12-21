# NESTRA V1.5.0 — Hướng dẫn triển khai Vercel

Dự án tương thích hoàn toàn với Vercel ở chế độ **Functional Demo** (không yêu cầu API key trả phí hoặc database bắt buộc).

## Thiết lập Project trên Vercel
- **Framework Preset**: `Vite`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **Install Command**: `npm install`

## SPA Routing (`vercel.json`)
`vercel.json` đã cấu hình rewrite mọi đường dẫn SPA (`/tin-nhan`, `/de-nghi-gia`, `/hanh-trinh-xem-phong`, `/ho-so-thue`, `/chuyen-nha`, `/hanh-trinh-thue`, `/o-ghep/*`, `/dich-vu/*`, `/khu-vuc/*`, ...) về `index.html`.

## Lưu ý
- Khi chạy thuần static trên Vercel, toàn bộ dữ liệu Demo được lưu trên trình duyệt người dùng qua `IndexedDB` / `localStorage`.
- Không tự động deploy hoặc gắn tên miền thương mại khi chưa hoàn tất `docs/PRODUCTION_CHECKLIST.md`.
