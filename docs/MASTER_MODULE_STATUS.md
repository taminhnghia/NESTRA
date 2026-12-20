# Master Module Status — NESTRA V1.3.0 (60 Modules)

Phân loại trung thực:
- `FUNCTIONAL_DEMO`: Chạy thật trên logic nghiệp vụ & dữ liệu cục bộ IndexedDB (Demo Mode).
- `UI_DEMO`: Giao diện hoạt động cho kịch bản demo.
- `PARTIAL_DEMO`: Hoạt động phần lõi, cần backend/quy trình mở rộng ở bản sau.
- `ARCHITECTURE_ONLY`: Chỉ định nghĩa type/interface/adapter chờ chưa kết nối (`configured: false`).

| # | Nhóm | Module | Trạng thái | Ghi chú |
|---|---|---|---|---|
| 1 | Core | Marketplace & Tìm kiếm nâng cao | FUNCTIONAL_DEMO | V1.2 bảo toàn |
| 2 | Core | Smart Maps (Leaflet) | FUNCTIONAL_DEMO | Tọa độ gần đúng `DEMO_APPROXIMATE` |
| 3 | Core | AI Matching V2 (Tìm phòng) | FUNCTIONAL_DEMO | Rule-based local |
| 4 | Core | So sánh phòng & True Cost Calculator | FUNCTIONAL_DEMO | Không tính trùng tiền cọc |
| 5 | Core | Collections động & cá nhân | FUNCTIONAL_DEMO | Cô lập theo người dùng |
| 6 | Core | Tour Planner & xuất `.ics` | FUNCTIONAL_DEMO | RFC 5545 |
| 7 | Core | Verified Reviews | FUNCTIONAL_DEMO | Chặn chủ nhà ẩn đánh giá xấu |
| 8 | Core | SEO Sitemap & Meta | FUNCTIONAL_DEMO | SPA dynamic meta |
| 9 | Core | Lịch xem phòng (Booking State Machine) | FUNCTIONAL_DEMO | Đã vá P0.02 reschedule |
| 10 | Core | Quản lý phòng & Availability 72h/7d | FUNCTIONAL_DEMO | Đồng bộ sang Marketplace |
| 11 | Core | Hợp đồng khách thuê & Tạm ngưng/Thanh lý | FUNCTIONAL_DEMO | Bảo toàn lịch sử |
| 12 | Core | Ghi chỉ số điện/nước | FUNCTIONAL_DEMO | Chặn số giảm trừ khi thay đồng hồ |
| 13 | Core | Hóa đơn & Thu tiền khách thuê | FUNCTIONAL_DEMO | Idempotent, hoàn tiền |
| 14 | Core | Bảo trì & Ticket | FUNCTIONAL_DEMO | Đã vá P0.01 visibilityScope |
| 15 | Core | Cổng cư dân (Tenant Portal) | FUNCTIONAL_DEMO | Cô lập dữ liệu nghiêm ngặt |
| 16 | Core | Quản trị Admin & Audit Log | FUNCTIONAL_DEMO | Đã bổ sung quyền ERP cho admin |
| 17 | Core | RBAC mở rộng U01–U25 & Đa vai trò | FUNCTIONAL_DEMO | `roleAssignments` |
| 18 | Core | Migration V1.2 → V1.3 (Schema v3) | FUNCTIONAL_DEMO | Backup JSON + idempotent |
| 19 | Core | Danh mục phí dịch vụ SV001–SV020 | FUNCTIONAL_DEMO | Khởi tạo trong migration |
| 20 | Owner | Hồ sơ Chủ sở hữu (Owner CRUD) | FUNCTIONAL_DEMO | Cô lập org, chặn xóa khi có HĐ |
| 21 | Owner | Đồng sở hữu (Co-ownership 100%) | FUNCTIONAL_DEMO | Kiểm tra tổng = 100% |
| 22 | Owner | Owner Portal (`/owner/*`) | FUNCTIONAL_DEMO | Ẩn margin & PII trên thuê cố định |
| 23 | Owner | Kho tài liệu sở hữu (PropertyDocument) | UI_DEMO | Lưu metadata cục bộ |
| 24 | Owner | Xuất danh sách Chủ sở hữu CSV | FUNCTIONAL_DEMO | `exportOwnersCsv` |
| 25 | ML | Hợp đồng Master Lease | FUNCTIONAL_DEMO | Chống xung đột phạm vi |
| 26 | ML | Lịch trả tiền thuê đầu vào & Trượt giá | FUNCTIONAL_DEMO | `PERCENTAGE`, `FIXED_AMOUNT`, cap |
| 27 | ML | Rent-free / Grace cải tạo / Trả trước | FUNCTIONAL_DEMO | Tính trong `generateMasterLeaseSchedule` |
| 28 | ML | Sinh công nợ thuê đầu vào AP001 | FUNCTIONAL_DEMO | Idempotent theo kỳ |
| 29 | ML | Xác thực quyền cho thuê lại (Sublease Auth) | FUNCTIONAL_DEMO | Kiểm tra hạn Master Lease |
| 30 | ML | Chấm dứt sớm Master Lease an toàn | FUNCTIONAL_DEMO | Không xóa HĐ khách thuê |
| 31 | Ops | Phí quản lý (6 mô hình + bonus) | FUNCTIONAL_DEMO | `calculateManagementFee` |
| 32 | Ops | Chia sẻ doanh thu (Revenue Share) | FUNCTIONAL_DEMO | Loại trừ cọc, `OPERATOR_ABSORBS` |
| 33 | Ops | Đối soát chủ sở hữu & Đóng băng snapshot | FUNCTIONAL_DEMO | `approveOwnerSettlement` |
| 34 | Broker | Quản lý Đại lý / Nhóm / Hồ sơ Môi giới | FUNCTIONAL_DEMO | 3 agencies, 5 teams, 20 brokers |
| 35 | Broker | Broker Portal (`/broker/*`) | FUNCTIONAL_DEMO | Giới hạn theo assignment |
| 36 | Broker | Link giới thiệu `?ref=BR00001` | FUNCTIONAL_DEMO | `buildReferralUrl` |
| 37 | CRM | Pipeline khách thuê (Lead CRM) | FUNCTIONAL_DEMO | 100 leads mẫu |
| 38 | CRM | Bảo vệ khách & Cảnh báo trùng số đã che | FUNCTIONAL_DEMO | Không lộ SĐT đầy đủ đối thủ |
| 39 | CRM | Hết hạn bảo vệ & Tranh chấp Lead | FUNCTIONAL_DEMO | Chuyển giao qua admin |
| 40 | CRM | Check-in dẫn khách & Rental Deal | FUNCTIONAL_DEMO | `checkInBrokerViewing`, `createRentalDeal` |
| 41 | Com | Chính sách hoa hồng COM01–COM12 | FUNCTIONAL_DEMO | Có bậc trống phòng COM08 |
| 42 | Com | Chia tỷ lệ hoa hồng 100% không sai số | FUNCTIONAL_DEMO | Zero-rounding-drift |
| 43 | Com | So sánh chi phí trống phòng vs Hoa hồng | FUNCTIONAL_DEMO | `compareVacancyCostVsCommission` |
| 44 | Com | Snapshot hoa hồng idempotent | FUNCTIONAL_DEMO | Chặn trùng deal + policy |
| 45 | Com | Phê duyệt hoa hồng (chặn tự duyệt) | FUNCTIONAL_DEMO | Tự sinh AP016 |
| 46 | Com | Chi trả hoa hồng (partial/idempotent/overpay) | FUNCTIONAL_DEMO | Chặn chi đúp/chi vượt |
| 47 | Com | Đảo bút toán hoa hồng (`REVERSAL`) | FUNCTIONAL_DEMO | Không xóa lịch sử chi |
| 48 | Fin | Công nợ phải trả AP001–AP024 | FUNCTIONAL_DEMO | 50 payables mẫu |
| 49 | Fin | Chi phí định kỳ & Kẹp ngày cuối tháng | FUNCTIONAL_DEMO | 31 → Feb 28/29, Apr 30 |
| 50 | Fin | Tách bạch cọc trả/nhận (`DEPOSIT_PAID`/`RECEIVED`) | FUNCTIONAL_DEMO | `computeDepositSummary` |
| 51 | Fin | Hiệu quả tài sản (P&L) & Hòa vốn | FUNCTIONAL_DEMO | An toàn mẫu số 0, tách CAPEX |
| 52 | Fin | Dự báo dòng tiền 3 kịch bản | FUNCTIONAL_DEMO | Cảnh báo âm quỹ |
| 53 | Fin | Dự án cải tạo CAPEX & Cảnh báo hoàn vốn | FUNCTIONAL_DEMO | So sánh với hạn thuê còn lại |
| 54 | Rep | Danh mục 26 báo cáo R01–R26 & CSV | FUNCTIONAL_DEMO | `reportService.ts` |
| 55 | AI | Operator AI (rule-based) | FUNCTIONAL_DEMO | Đọc state live theo quyền |
| 56 | V1.5 | Smart Access / Khóa thông minh | ARCHITECTURE_ONLY | `configured: false` |
| 57 | V1.5 | Camera AI / Bãi xe thông minh | ARCHITECTURE_ONLY | `configured: false` |
| 58 | V1.5 | Công tơ điện/nước IoT | ARCHITECTURE_ONLY | `configured: false` |
| 59 | V1.6 | NESTRA Mart & Thu hồi vỏ bình | ARCHITECTURE_ONLY | Type chờ trong `futureArchitecture.ts` |
| 60 | Ext | Backend/DB/Payment/eSign/Webhook (NEXO, n8n, Gemini, Bank) | ARCHITECTURE_ONLY | `configured: false` |
