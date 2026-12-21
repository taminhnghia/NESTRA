# NESTRA V1.5.0 — Production Readiness Checklist

## Đã hoàn thành trong bản Functional Demo V1.5.0
- Kiến trúc modular React 19 + TypeScript + Vite 8 + Tailwind CSS v4.
- Schema migration idempotent V1.4 → V1.5 (`V15_SCHEMA_VERSION = 5`), bảo toàn dữ liệu cũ.
- Kiểm tra phân quyền tại tầng business services (`canUserProposeListing`, `canAccessConversation`, `respondRentalOffer`, `recordTrustVerification`, `resolveListingReport`).
- Zero fake payments / zero fake online credit scoring / zero fabricated neighborhood safety scores.
- 125/125 business rule regression tests PASS (`npm test`).
- TypeScript strict check PASS (`npm run lint`).
- Build tĩnh tối ưu chia vendor chunks & lazy routes (`npm run build`).
- Tách biệt hoàn toàn `NESTRA` Marketplace và `NESTRA Pro` (`nestraProSyncService.ts` ở trạng thái decoupled).

## Bắt buộc cấu hình trước khi lên Production thật
- [ ] Thay thế `DemoAccountSwitcher` / `DemoCenterModal` bằng Auth server-side (JWT/session HTTP-only hoặc Firebase Auth + custom claims) và tắt flag Demo.
- [ ] Kết nối database PostgreSQL / Cloud SQL hoặc Firestore thật và bật Row-Level Security / Security Rules tương ứng mọi service RBAC.
- [ ] Tích hợp Realtime WebSocket / Server-Sent Events hoặc Firestore listener cho NESTRA Chat đa thiết bị.
- [ ] Tích hợp Maps Routing API thật (Google Maps / Mapbox / OSRM) để thay thế ước tính đường chim bay (`isStraightLineEstimate: true`).
- [ ] Kiểm duyệt quy trình KYC / bằng chứng xác thực `Trust` qua nhân sự thực tế (không dùng cờ `DEMO_SEED`).
- [ ] Thiết lập biến môi trường trên Vercel/Server (`.env.example`, tuyệt đối không commit secret).
- [ ] Cấu hình backup định kỳ, logging lỗi (Sentry/OpenTelemetry), rate limiting & chống spam ở tầng API.
