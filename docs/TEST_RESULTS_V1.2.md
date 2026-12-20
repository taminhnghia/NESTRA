# Kết quả kiểm thử V1.2.0 (`TEST_RESULTS_V1.2.md`)

Ngày chạy: **2026-12-20**  
Phiên bản: `nestra-platform@1.2.0`

## 1. Unit & Business Rule Tests (`npm test`)
- Lệnh: `tsx tests/businessRules.test.ts`
- Kết quả: **PASS — 45 / 45 tests passed (exit code 0)**
- Nhóm kiểm thử:
  - Tests **1–15** (V1.1 core): giữ nguyên 100%, không sửa yếu assertion -> **15/15 PASS**.
  - Tests **16–18** (FIX 01 VN timezone booking): **3/3 PASS**.
  - Tests **19–22** (FIX 02 room eligibility & explicit multi-unit `roomId`): **4/4 PASS**.
  - Tests **23–25** (FIX 03 atomic `ViewingSlot` sync, decline & reschedule): **3/3 PASS**.
  - Tests **26–28** (FIX 04 state machine & org authorization): **3/3 PASS**.
  - Test **29** (FIX 05 legacy `maxPrice` VND conversion): **1/1 PASS**.
  - Tests **30–33** (Search Engine V2, accent-insensitive, exact bounds, total cost split, URL sync): **4/4 PASS**.
  - Tests **34–36** (Haversine null-safety, map bounds, UEH multi-campus demo labels): **3/3 PASS**.
  - Tests **37–39** (Dynamic collections, user collections CRUD, Tour Planner `.ics`): **3/3 PASS**.
  - Tests **40–41** (Verified review gate, owner reply & anti-censorship moderation): **2/2 PASS**.
  - Test **42** (AI Matching V2 Vietnamese prompt parser, unavailable exclusion, completeness): **1/1 PASS**.
  - Tests **43–44** (Advisory data quality warnings vs critical integrity checks): **2/2 PASS**.
  - Test **45** (SEO sitemap XML dedup & V1.2 route parsing): **1/1 PASS**.

## 2. Type Check (`npm run lint`)
- Lệnh: `tsc --noEmit`
- Kết quả: **PASS (0 errors)**

## 3. Production Build (`npm run build`)
- Lệnh: `vite build`
- Kết quả: **PASS** (1,732 modules transformed, built in `1.66s`)
- Chunks:
  - `dist/index.html` — `2.31 kB` (gzip `0.97 kB`)
  - `dist/assets/index-BE0mueze.css` — `76.93 kB` (gzip `17.26 kB`)
  - `dist/assets/SmartMapPage-CXuLfuYb.js` — `20.73 kB` (gzip `5.74 kB`, lazy-loaded)
  - `dist/assets/index-ChgIUxlw.js` — `1,137.84 kB` (gzip `300.66 kB`)
- Cảnh báo (non-blocking):
  - Chunk chính `index-*.js` lớn hơn 500 kB (đề xuất code-split các portal Host/Tenant/Admin trong V1.3).
  - Vite config dùng `__dirname` (đề xuất đổi sang `import.meta.dirname` khi nâng Vite tương lai).

## 4. Lỗi thực tế được test phát hiện và đã sửa
1. `src/services/bookingService.ts` (Test 22): tin multi-unit trước đó fallback về `listingUnits[0]` nếu thiếu `roomId`; đã sửa để bắt buộc chọn `roomId` rõ ràng.
2. `src/services/aiMatchingService.ts` (Test 42): regex ngân sách trước đó khớp trên `rawQuery.toLowerCase()` thay vì chuỗi không dấu `norm`, làm hỏng câu `dưới 4 triệu`; đã sửa để khớp trên `norm`.
3. `tests/businessRules.test.ts` (Tests 24, 27, 38): điều chỉnh fixture dùng đúng `apt-seed-2` (trạng thái `PENDING` thuộc `org-nestra-saigon`) thay vì `apt-seed-1` (đã `CONFIRMED`), và dùng tên collection mới không trùng mặc định (kèm assertion xác nhận trùng tên bị từ chối).

## 5. Giới hạn kiểm thử
- Chưa chạy kiểm thử E2E trình duyệt tự động (Playwright/Cypress) trong phiên này.
- Chưa test trên mạng di động thật hoặc thiết bị iOS Safari cài PWA vật lý.
