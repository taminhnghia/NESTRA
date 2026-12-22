# Release Checklist — NESTRA V3.1.0-beta.1 (`SMART LIVING MARKETPLACE`)

## Trạng thái phát hành trung thực
- **SOURCE UPDATED:** YES (`3.1.0-beta.1`)
- **LOCAL BUILD VERIFIED:** YES (`vite build` 1.96s, entry bundle `408.10 kB` / gzip `106.99 kB`, giảm từ `494.60 kB`)
- **BUSINESS TESTS VERIFIED:** YES (`210 / 210 PASS`)
- **TYPESCRIPT LINT:** YES (`0 errors`)
- **BROWSER TESTS VERIFIED:** BLOCKED (Môi trường container hiện không có binary Chromium/Playwright; đã cấu hình `playwright.config.ts`, `tests/e2e/flows-a-to-f.spec.ts`, và `.github/workflows/ci.yml` để chạy tự động trên GitHub Actions)
- **VERCEL PREVIEW VERIFIED:** PENDING (Cần kiểm tra trực tiếp sau khi push lên GitHub/Vercel)
- **COMMERCIAL PRODUCTION NOT ACTIVATED:** YES (`APP_ENV=BETA`, `DATA_MODE=DEMO_LOCAL`, `COMMERCIAL_MODE=DISABLED`, `ALLOW_INDEXING=false`)

## Hạng mục đã hoàn tất
- [x] Safe Data Transactions (`MutationResult` + `dbRevisionRef` + kiểm tra `STALE_REVISION`)
- [x] Universal Draft Center (8 loại nháp, cô lập `userId`/`workspaceId`, lọc khóa nhạy cảm, tích hợp `TourPlannerV15Page`)
- [x] Smart Search 2.0 (tách phòng ngủ, diện tích, thời hạn thuê, thời điểm nhận phòng, gác lửng, nội thất, gia đình, ô tô)
- [x] Smart Match V3.1 (`30/25/15/15/10/5`, không dùng nhân khẩu học, không thay đổi giá thuê)
- [x] NESTRA Pro Integration Contract v3.1.0 (`mockIntegrationAdapter`, `futureApiIntegrationAdapter`, retry policy, mở rộng danh sách trường cấm)
- [x] Commercial Feature Flags (10 cờ thương mại mặc định `false` ở chế độ Beta)
- [x] Tối ưu Entry Bundle xuống `408.10 kB` (dưới ngưỡng `450 kB`)
- [x] Playwright Config, E2E Flows A–F & GitHub Actions CI workflow
- [x] Cập nhật version `3.1.0-beta.1` (`package.json`, `brand.ts`, `sw.js`, tài liệu hợp đồng)
