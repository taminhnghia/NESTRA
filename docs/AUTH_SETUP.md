# Hướng dẫn thiết lập Xác thực (Firebase Auth JWT & Universal Workspace)

## Chế độ `DEMO_LOCAL`
- Sử dụng `DemoCenterModal` để chuyển nhanh giữa các tài khoản mẫu và **không gian làm việc (Workspaces)** hợp lệ của cùng một tài khoản (`RENTER`, `HOST`, `OWNER`, `BROKER`, `SERVICE_PROVIDER`, `ADMIN`).
- **Cảnh báo**: Bộ chuyển tài khoản demo **CHỈ** dành cho trình diễn cục bộ; tuyệt đối không dùng làm cơ chế đăng nhập/phân quyền production.

## Chế độ `CONNECTED`
1. Backend (`src/middleware/auth.ts`) xác minh Firebase ID Token qua header `Authorization: Bearer <token>` bằng `firebase-admin`. Token thiếu, sai định dạng hoặc hết hạn sẽ trả **`401 Unauthorized`**.
2. Cấu hình biến môi trường server-side `FIREBASE_PROJECT_ID` (và thông tin service account thông qua cơ chế secret của môi trường chạy, không commit vào Git).
3. Client-side (`src/config/runtimeConfig.ts`) chỉ đọc các cờ không nhạy cảm (`VITE_DATA_MODE`, `VITE_API_BASE_URL`, `VITE_FIREBASE_PROJECT_ID`).
4. `workspaceService.ts` kiểm tra chặt `switchWorkspaceSafe()` để tài khoản không thể chuyển sang vai trò/không gian làm việc chưa được cấp quyền.
