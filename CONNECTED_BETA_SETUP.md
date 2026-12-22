# CONNECTED_BETA_SETUP.md

## Kiến Trúc Mặc Định
- `DEMO_LOCAL` là chế độ mặc định (`APP_ENV=BETA`, `DATA_MODE=DEMO_LOCAL`, `COMMERCIAL_MODE=DISABLED`, `ALLOW_INDEXING=false`).
- Chạy độc lập 100% trên Vercel mà không cần API key hay database ngoài.

## Điều Kiện Bật `CONNECTED_BETA` (Tùy Chọn Trong Tương Lai)
- Kiểm tra bằng `validateConnectedBetaConfig` trong `src/services/connectedBetaConfig.ts`.
- Yêu cầu server-side proxy (`VITE_API_BASE_URL`) và xác thực thật; **tắt** chuyển vai trò demo (`demoRoleSwitchAllowed = false`).
- **Tuyệt đối không** đặt mật khẩu, DB URL, Stripe secret hoặc token vào biến `VITE_*`.
- **Không fallback im lặng**: Khi thiếu cấu hình hoặc backend lỗi, hệ thống trả `NOT_CONFIGURED` / `INVALID_CONFIG` thay vì tự chuyển về `DEMO_LOCAL`.

## Trạng Thái Hiện Tại
`CONNECTED_BETA = NOT_CONFIGURED` (chưa cấp backend credentials).
