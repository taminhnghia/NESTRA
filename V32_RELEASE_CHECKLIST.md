# V32_RELEASE_CHECKLIST.md — Honest Release Gate Report

## Phiên Bản Thực Tế
- **Package version giữ nguyên**: **`3.1.0-beta.1`** (tuân thủ nguyên tắc không tăng version lên `3.2.0-beta.1` khi **CI**, **Browser E2E**, và **Vercel Preview** chưa đạt trạng thái verified).
- **Trạng thái**: **`V3.2 Release Candidate (Development)`**.

## Cờ Trạng Thái Trung Thực
- **SOURCE UPDATED**: YES (BATCH 01–20 đã triển khai các phần không bị chặn)
- **UNIT TESTS VERIFIED**: **YES (`220 / 220 PASS`)**
- **TYPESCRIPT LINT**: **YES (`0 errors`)**
- **BUILD VERIFIED**: **YES (`vite build` 1.81s, entry `408.39 kB` / gzip `107.07 kB`, dưới ngưỡng `450 kB`)**
- **BROWSER E2E VERIFIED**: **BLOCKED** (container không có binary Chromium; suite `tests/e2e/flows-a-to-f.spec.ts` đã nâng cấp locator theo role/label và bỏ `waitForTimeout`)
- **CI VERIFIED**: **PENDING** (đã bổ sung `@playwright/test` vào `devDependencies`, cần chạy `npm install` cập nhật `package-lock.json` và push lên GitHub)
- **VERCEL BETA VERIFIED**: **PENDING** (cần kiểm tra URL preview thực tế sau khi push)
- **CONNECTED BETA**: **`NOT_CONFIGURED`** (`DEMO_LOCAL` mặc định)
- **NESTRA PRO BRIDGE 2.0**: **`MOCK_SUCCESS` / `NOT_CONFIGURED`** (hợp đồng `v3.2.0`)
- **COMMERCIAL PRODUCTION**: **`DISABLED`** (`COMMERCIAL_MODE=DISABLED`, `ALLOW_INDEXING=false`)
