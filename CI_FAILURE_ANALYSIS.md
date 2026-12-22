# CI_FAILURE_ANALYSIS.md

## Commit Kiểm Tra
- **Audited commit**: `f4e1790a48ce13312a7176ebdb359616717e3477`
- **Workflow**: `.github/workflows/ci.yml`

## Nguyên Nhân Gốc Đã Xác Định
1. **Thiếu `@playwright/test` trong `devDependencies`**: `package.json` khai báo `"test:e2e": "playwright test"` và CI gọi `npm run test:e2e`, nhưng chưa cài `@playwright/test` khiến trình chạy E2E không thể resolve `@playwright/test` hoặc lệnh `playwright`.
2. **Chưa đồng bộ `package-lock.json` trong container**: Container AI Studio sử dụng `bun.lock`, trong khi GitHub Actions chạy `npm ci` (bắt buộc có `package-lock.json` khớp với `package.json`).

## Đã Khắc Phục
- Đã cài **`@playwright/test`** vào `devDependencies` trong `package.json` (và cập nhật `bun.lock` bằng trình quản lý gói thật).
- Giữ nguyên nguyên tắc: **không dùng `continue-on-error`**, **không bỏ qua test để làm CI xanh**, **không phụ thuộc API keys**.

## Hành Động Cần Thực Hiện Trên Máy Local Trước Khi Push Lên GitHub
```bash
npm install
npm ci
npm run lint
npm run test:unit
npm run build
npx playwright install --with-deps chromium
npm run test:e2e
```
*(Đảm bảo commit cả `package.json` và `package-lock.json` mới nhất lên `main`.)*

## Trạng Thái CI Thực Tế
- **LOCAL `lint` / `test:unit` / `build`**: **PASS** (`0` TS errors, `220/220` tests, `1.81s`).
- **GITHUB ACTIONS CI**: **PENDING** (chưa thể xác nhận `success` từ môi trường container không có quyền Git/GitHub API).
