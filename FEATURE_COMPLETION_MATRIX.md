# FEATURE_COMPLETION_MATRIX.md — NESTRA V3.2 Release Candidate Audit

Phân loại trung thực theo thực tế nguồn mã (`DEMO_LOCAL`):
- `DEMO_FUNCTIONAL`: Hoạt động đầy đủ trong trình duyệt với dữ liệu cục bộ, có test nghiệp vụ.
- `CONNECTED_READY`: Có hợp đồng adapter/validator sẵn sàng kết nối khi cấu hình backend.
- `E2E_VERIFIED`: **Chưa có tính năng nào được đánh dấu** cho đến khi Chromium/GitHub Actions chạy thực tế.

| Tính năng | Route | Component | Service | Phân loại | Giới hạn |
| --- | --- | --- | --- | --- | --- |
| Universal Draft Center 2.0 | `/hanh-trinh-thue`, `/hanh-trinh-xem-phong` | `RentalJourneyPage`, `TourPlannerV15Page` | `draftCenterService.ts` | `DEMO_FUNCTIONAL` | `localStorage` hoặc `SESSION_ONLY` |
| Transaction Engine 2.0 | Toàn app | `AppStoreContext` | `AppStoreContext.tsx` | `DEMO_FUNCTIONAL` | Ghi bất đồng bộ cục bộ (`persisted: false` khi đang xếp hàng) |
| Universal Rental Journey | `/hanh-trinh-thue` | `RentalJourneyPage` | `rentalPipelineService.ts` | `DEMO_FUNCTIONAL` | Không tạo hợp đồng pháp lý |
| Smart Search 2.0 & Match V3.1 | `/tim-bang-ai` | `NestraAIPage` | `aiMatchingService.ts` | `DEMO_FUNCTIONAL` | Rule-based local NLP |
| Rental Cost Intelligence | `/so-sanh`, `/phong/:slug` | `CompareModal`, `PropertyDetailPage` | `costCalculatorService.ts` | `DEMO_FUNCTIONAL` | Giá điện nước ước tính nếu chủ chưa khai |
| Neighborhood Explorer | `/khu-vuc/:slug` | `NeighborhoodExplorerPage` | `locationService.ts` | `DEMO_FUNCTIONAL` | Tọa độ gần đúng demo |
| Reverse Rental Marketplace | `/yeu-cau-thue` | `RentalRequestsPage` | `rentalRequestService.ts` | `DEMO_FUNCTIONAL` | Chỉ trong phạm vi `DEMO_LOCAL` |
| Multi-Owner Operator | `/don-vi-van-hanh/:slug`, `/host` | `OperatorERPWorkbench` | `ownerService.ts`, `masterLeaseService.ts` | `DEMO_FUNCTIONAL` | Mô phỏng cục bộ |
| Broker Network | `/broker/dashboard`, `/moi-gioi/:slug` | `BrokerPortalPage` | `brokerService.ts`, `commissionService.ts` | `DEMO_FUNCTIONAL` | Hoa hồng mô phỏng, không chuyển tiền thật |
| Living Services & Move-in | `/dich-vu`, `/chuyen-nha` | `LivingServicesPage`, `MoveInChecklistPage` | `livingServiceService.ts`, `moveInService.ts` | `DEMO_FUNCTIONAL` | Không thanh toán thật, đối tác demo |
| Connected Beta Foundation | N/A | N/A | `connectedBetaConfig.ts`, `futureAdapters.ts` | `CONNECTED_READY` | `NOT_CONFIGURED` (chưa có backend credentials) |
| NESTRA Pro Bridge 2.0 | `/admin` | `AdminPortalPage` | `nestraProSyncService.ts` | `CONNECTED_READY` | `MOCK_SUCCESS` — chưa kết nối production |
| Growth Funnel Analytics | Toàn app | N/A | `analyticsService.ts` | `DEMO_FUNCTIONAL` | Không tự gửi SMS/email |
