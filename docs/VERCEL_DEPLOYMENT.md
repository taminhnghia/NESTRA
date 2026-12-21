# Hướng dẫn triển khai Vercel (NESTRA V1.6.0)

> Tài liệu này chỉ hướng dẫn — hệ thống **không** tự động deploy production hay thay đổi domain/DNS.

## Functional Demo trên Vercel (không cần API key / DB)
- Framework Preset: **Vite**
- Build Command: `npm run build`
- Output Directory: `dist`
- Biến môi trường: `VITE_DATA_MODE=DEMO_LOCAL` (mặc định nếu bỏ trống)
- `vercel.json` đã loại trừ `/api/` khỏi SPA rewrite (`"source": "/((?!api/).*)"`) để tránh trả HTML cho API call.

## Chế độ `CONNECTED`
- Khi kết nối backend Express/Node riêng, cấu hình `VITE_DATA_MODE=CONNECTED` và `VITE_API_BASE_URL=https://<your-api-host>`.
- Toàn bộ khóa bí mật (`SQL_PASSWORD`, `GEMINI_API_KEY`, credentials Firebase Admin) chỉ đặt ở server-side — **tuyệt đối không** gắn tiền tố `VITE_`.
- Kiểm tra `/api/system/status` sau khi cấu hình để xác nhận `dbConfigured: true` và `firebaseAdminConfigured: true` trước khi bật cho người dùng thật.
