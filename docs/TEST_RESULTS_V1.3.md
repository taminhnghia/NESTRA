# Test & Verification Results — NESTRA V1.3.0

Ngày chạy thực tế: **2026-12-20**

## 1. Automated Business Rules Tests (`npm test`)

- Lệnh: `tsx tests/businessRules.test.ts`
- Kết quả: **`ALL 91 TESTS PASSED` (Exit code 0)**
- **Tests 1–45 (V1.1/V1.2 cũ)**: 45/45 PASS (không chỉnh sửa bất kỳ assertion cũ nào).
- **Tests 46–91 (V1.3 mới)**: 46/46 PASS:
  - `46`: P0.01 Tenant isolation (ẩn ticket `PROPERTY_INTERNAL` & chỉ số công tơ cũ)
  - `47`: P0.02 Chặn reschedule/confirm lịch hẹn sang phòng `MAINTENANCE`, giữ nguyên `PENDING`
  - `48–49`: Migration idempotent (schema v3, SV001–SV020) & V1.3 Seed integrity (0 lỗi)
  - `50–51`: Owner CRUD, cô lập tổ chức, chặn archive khi có HĐ, đồng sở hữu = 100%
  - `52–58`: Master Lease scope conflict, chống overlap, trượt giá/cap, rent-free/prepaid, AP001 idempotent, xác thực sublease, chấm dứt an toàn không xóa HĐ khách thuê
  - `59–63`: Owner privacy, 6 công thức phí quản lý, chia doanh thu loại trừ cọc, `OPERATOR_ABSORBS`, duyệt & đóng băng snapshot đối soát
  - `64–67`: Broker inventory scope, referral URL, che SĐT, bảo vệ lead chống trùng, hết hạn bảo vệ, tranh chấp & chuyển giao lead
  - `68–73`: Commission engine (fixed, % tháng 1, % giá trị HĐ, bậc trống phòng), split 100% không lệch, so sánh chi phí trống phòng, chặn tự duyệt, AP016, partial pay, idempotency, overpay guard, reversal
  - `74–81`: Kẹp ngày cuối tháng (31→28/29/30), recurring payables idempotent, AP partial/overpay, tách cọc trả/nhận, profitability tách CAPEX/loại cọc, hòa vốn mẫu số 0, dự báo dòng tiền cảnh báo âm quỹ, cảnh báo hoàn vốn CAPEX
  - `82–85`: Báo cáo R01–R26 + CSV, Operator AI rule-based, đa vai trò `roleAssignments`, router V1.3
  - `86`: **Kịch bản E2E §48**: Nguyễn An Demo → Minh Home Demo → tòa 12 phòng → Master Lease 30M AP001 → Broker BR00001 → Deal 4M → Hoa hồng 50% (2M) → Duyệt (AP016 2M) → Thanh toán idempotent (`PAID`)
  - `87–91`: Commission snapshot idempotent, Operator AI an toàn với lệnh phá hủy, adapters `configured: false`, seed checkpoints, bảo toàn dữ liệu V1.2 qua migration

## 2. Lỗi thật được test V1.3 phát hiện và đã vá
1. `src/services/bookingService.ts:224` — `input.note.trim()` gây lỗi khi caller truyền `note` undefined → đã vá `(input.note || '').trim()`.
2. `src/services/authService.ts` — vai trò `admin` thiếu các quyền ERP (`master_lease:manage`, `crm:manage`, `commission:pay`, `payables:manage`, `capex:manage`) → đã bổ sung đầy đủ.

## 3. TypeScript Check (`npm run lint`)
- Lệnh: `tsc --noEmit`
- Kết quả: **PASS (Exit code 0, 0 lỗi)**

## 4. Production Build (`npm run build`)
- Lệnh: `vite build` (Vite `8.4.4`)
- Kết quả: **PASS trong 1.36s**
- Chunks sau code splitting (`React.lazy` + `<Suspense>`):
  - `dist/assets/index-BQOoe-pk.js` — `812.16 kB` (gzip `225.99 kB`) *(cảnh báo Vite > 500 kB do gom React/lucide/seed data vào entry)*
  - `dist/assets/leaflet-1Mj-qrp4.js` — `148.46 kB` (gzip `43.24 kB`)
  - `dist/assets/OperatorERPWorkbench-CGtz2hps.js` — `55.66 kB` (gzip `12.16 kB`)
  - `dist/assets/HostPortalPage-RQyjBCyM.js` — `50.12 kB` (gzip `9.12 kB`)
  - `dist/assets/PropertyDetailPage-BdaJoq6e.js` — `47.36 kB` (gzip `9.95 kB`)
  - `dist/assets/AdminPortalPage-Cib3osrm.js` — `41.89 kB` (gzip `8.87 kB`)
  - `dist/assets/GuideCenterPage-DWoOGJS1.js` — `28.29 kB` (gzip `8.12 kB`)
  - `dist/assets/TenantPortalPage-MM9PoEic.js` — `23.56 kB` (gzip `5.18 kB`)
  - `dist/assets/OwnerPortalPage-B2Ra2uWt.js` — `22.73 kB` (gzip `4.54 kB`)
  - `dist/assets/BrokerPortalPage-BJMifa5y.js` — `20.91 kB` (gzip `5.60 kB`)
  - `dist/assets/SmartMapPage-D6rTz6qB.js` — `20.77 kB` (gzip `5.77 kB`)
  - `dist/assets/NestraAIPage-DCHKj-sw.js` — `20.07 kB` (gzip `6.47 kB`)
  - `dist/assets/CompareModal-Dm2QLask.js` — `12.32 kB` (gzip `3.53 kB`)
