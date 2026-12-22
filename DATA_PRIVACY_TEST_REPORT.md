# DATA_PRIVACY_TEST_REPORT.md

- **Module chính**: `src/services/nestraProSyncService.ts` (`v3.2.0`), `src/services/draftCenterService.ts` (`v2`), `src/services/connectedBetaConfig.ts`, `src/services/analyticsService.ts`.
- **Cơ chế bảo vệ chính**: Allowlist nghiêm ngặt theo từng loại sự kiện (`EVENT_PAYLOAD_ALLOWLIST`) và từng loại bản nháp (`DRAFT_PAYLOAD_ALLOWLIST`), **kết hợp** kiểm tra đệ quy trường nhạy cảm (object lồng nhau, mảng, mảng lồng nhau), giới hạn kích thước payload (`32 KB`), giới hạn độ sâu (`6`).
- **Không rò rỉ giá trị nhạy cảm trong log**: Thông báo lỗi chỉ nêu tên đường dẫn trường bị chặn (ví dụ `meta.items[0][0].cccd`), không bao giờ in giá trị.
- **Giữ lại trường vô hại**: `isSensitiveDraftKey('mapPin') === false` trong khi `isSensitiveDraftKey('smartLockPin') === true`.
- **Cấm bí mật trình duyệt**: `validateConnectedBetaConfig` từ chối mọi biến `VITE_*` chứa `SECRET`, `PRIVATE_KEY`, `DATABASE_URL`, `STRIPE_SECRET`, v.v.
- **Kết quả kiểm thử tự động**: Tests `#202`, `#206`, `#211`, `#212`, `#213`, `#215`, `#218` — **ALL PASS**.
