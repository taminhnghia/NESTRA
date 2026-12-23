# NESTRA DEMO (`/demo`)

Thư mục độc lập chứa bản **NESTRA DEMO** dùng để **huấn luyện nhân sự và cho khách hàng trải nghiệm ("vọc") an toàn** mà không bao giờ ảnh hưởng đến bản chính (`NESTRA OFFICIAL` ở thư mục gốc `/`).

## Nguyên tắc cô lập
- **100% dữ liệu giả lập (`DEMO_LOCAL`)**: lưu cục bộ trên trình duyệt (IndexedDB/localStorage), khách reset dữ liệu mẫu thoải mái.
- **Khóa cứng an toàn**: Không kết nối Supabase/Firebase thật, không gọi payOS, không gửi email thật, không cho Google index (`noindex, nofollow`, `Disallow: /`).
- **Tự chủ hoàn toàn**: Có `package.json`, `vite.config.ts`, `vercel.json`, `api/`, `public/`, `src/` riêng — không phụ thuộc code ngoài thư mục `/demo`.
- **Chứa đủ tài khoản mẫu**: Đổi vai trò nhanh và Demo Center hoạt động mặc định để hướng dẫn quy trình.

## Chạy thử trên máy cá nhân
```bash
cd demo
bun install
bun run dev
```
Mở `http://localhost:3001`.

## Triển khai lên Vercel (`demo.nestra.asia`)
1. Tạo project Vercel mới tên **`NESTRA-DEMO`**.
2. Chọn cùng repo GitHub NESTRA nhưng đặt **Root Directory = `demo`**.
3. **Không cần thêm biến môi trường bí mật** (`SUPABASE_*`, `PAYOS_*`, `RESEND_*`, `DATABASE_URL`).
4. Gắn domain **`demo.nestra.asia`** (trỏ DNS theo hướng dẫn Vercel).

> Nếu muốn chạy dưới đường dẫn con thay vì subdomain (ví dụ `https://nestra.asia/demo/`), chỉ cần đặt biến build `VITE_BASE_PATH=/demo/` (và cấu hình rewrite tương ứng).

## Đồng bộ cập nhật từ bản Official (khi cần)
Thư mục `/demo` có thể chỉnh sửa độc lập cho mục đích đào tạo. Khi muốn kéo bản sửa lỗi giao diện/tính năng mới nhất từ thư mục gốc `/` sang `/demo`:
```bash
bash scripts/sync-demo-from-root.sh
```
Script này giữ nguyên các file khóa cứng của `/demo` (`deploymentProfile.ts`, `runtimeConfig.ts`, `api/`, `vercel.json`, `index.html`, `public/robots.txt`, `public/manifest.webmanifest`, `README.md`).
