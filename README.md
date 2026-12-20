# NESTRA – Smart Rental & Living Platform

> **Smarter Homes. Better Living.**  
> **Tổ ấm thông minh. Cuộc sống tốt hơn.**

Phiên bản hiện tại: **`1.1.0`** (`nestra-platform`)

Nền tảng tìm thuê và quản lý nhà ở thông minh dành cho người thuê trọ, sinh viên, người đi làm, chủ nhà và đơn vị vận hành bất động sản cho thuê tại Việt Nam.

## Chạy ngay trong Demo Mode

Ứng dụng chạy hoàn chỉnh ngay sau khi khởi động **không cần** đăng ký Supabase, Firebase, Gemini API Key, Google Maps hay cổng thanh toán:

```bash
npm install
npm run dev      # Khởi chạy môi trường phát triển
npm test         # Chạy 15 kiểm thử tự động business rules
npm run lint     # Kiểm tra TypeScript (tsc --noEmit)
npm run build    # Build production bundle
```

Dữ liệu Demo được lưu bền vững trên trình duyệt bằng **IndexedDB** (`nestra_v2`), kèm fallback `localStorage` và bộ nhớ tạm. Có thể xuất/nhập JSON sao lưu hoặc reset dữ liệu mẫu ngay trong `/admin`.

## Cấu trúc chính V1.1

- `src/config/brand.ts` — Nguồn cấu hình thương hiệu tập trung (`NESTRA`, khẩu hiệu, màu sắc, hotline, email).
- `src/types/domain.ts` — Unified Database Schema v2 (`Organization`, `PropertyBuilding`, `Room`, `Listing`, `ListingUnit`, `Contract`, `Occupancy`, `Invoice`, `Payment`, `PaymentAllocation`, `DepositLedgerEntry`, `MeterReading`, `MaintenanceTicket`, `NotificationItem`, `AuditLog`...).
- `src/repositories/` — `storageRepository.ts` (IndexedDB), `migration.ts` (nâng cấp dữ liệu cũ không xóa khóa gốc), `demoRepository.ts`, `productionRepository.ts` (fail-loud stub adapters).
- `src/services/` — 14 pure business services (auth/RBAC, availability 72h/7 ngày, pricing sync, booking, tenant isolation, contract lifecycle, meter readings, invoice generator, payment ledger, maintenance, notifications, true cost calculator, integrity audit).
- `src/contexts/AppStoreContext.tsx` — Kết nối store, IndexedDB persistence, migration và toast thông báo.
- `src/utils/router.ts` — SPA routing hỗ trợ đường dẫn chia sẻ được (`/phong/:slug`, `/toa-nha/:slug`, `/chu-nha/:slug`, `/lich-xem`, `/host`, `/tenant`, `/admin`, `/tim-bang-ai`, `/huong-dan`) và redirect từ legacy hash.
- `tests/businessRules.test.ts` — 15 bài kiểm thử tự động nghiệp vụ cốt lõi.

## Hệ sinh thái NESTRA

- **NESTRA Home** — Tìm kiếm phòng trọ, nhà nguyên căn, căn hộ mini, ký túc xá / ở ghép.
- **NESTRA Verify** — Kiểm duyệt nhãn xác thực tin đăng thực tế.
- **NESTRA Reels** — Video review theo từng khu vực trong phòng.
- **NESTRA Match** — Tìm trọ tự động theo tiêu chí cá nhân.
- **NESTRA AI** — Phân tích nhu cầu tiếng Việt có/không dấu bằng rule-based parser.
- **NESTRA Host** — Cổng vận hành chủ nhà (phòng, xác nhận hàng loạt, giá đồng bộ live, hợp đồng, hóa đơn, sổ quỹ thanh toán, điện nước, bảo trì).
- **NESTRA Living** — Cổng người thuê (cách ly dữ liệu chặt theo hợp đồng, nhận hợp đồng bằng mã mời, biên lai, lịch sử điện nước, gửi yêu cầu bảo trì).
- **NESTRA Insights** — Trung tâm hướng dẫn (`/huong-dan`) và cẩm nang thuê trọ.

## Tài liệu chi tiết

- [CHANGELOG.md](./CHANGELOG.md)
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)
- [docs/DATABASE_SCHEMA.md](./docs/DATABASE_SCHEMA.md)
- [docs/BUSINESS_RULES.md](./docs/BUSINESS_RULES.md)
- [docs/DEMO_GUIDE.md](./docs/DEMO_GUIDE.md)
- [docs/MIGRATION_GUIDE.md](./docs/MIGRATION_GUIDE.md)
- [docs/IMPLEMENTATION_STATUS.md](./docs/IMPLEMENTATION_STATUS.md)
- [docs/EXTERNAL_SERVICES.md](./docs/EXTERNAL_SERVICES.md)
- [docs/PRODUCTION_CHECKLIST.md](./docs/PRODUCTION_CHECKLIST.md)
- [docs/KNOWN_LIMITATIONS.md](./docs/KNOWN_LIMITATIONS.md)
