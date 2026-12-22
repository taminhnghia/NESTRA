# Commercial Feature Flags — NESTRA V3.1.0-beta.1

**Policy:** `COMMERCIAL_MODE = DISABLED`  
**Source Module:** `src/config/commercialFlags.ts`

Tất cả 10 cờ tính năng thương mại tương lai đều mặc định **TẮT (`false`)** trong chế độ Beta và không khóa bất kỳ tính năng Beta nào hiện có:

1. `LISTING_PACKS` — Gói đăng tin theo số lượng (`false`)
2. `PRO_LANDLORD_PLAN` — Gói Chủ nhà Chuyên nghiệp (`false`)
3. `PRO_BROKER_PLAN` — Gói Môi giới Chuyên nghiệp (`false`)
4. `AGENCY_PLAN` — Gói Sàn / Agency (`false`)
5. `OPERATOR_PLAN` — Gói Đơn vị Vận hành / Master Lease (`false`)
6. `FEATURED_LISTING` — Tin nổi bật / Đẩy tin (`false`)
7. `VERIFIED_LEAD_FEE` — Phí Lead xác thực (`false`)
8. `LIVING_SERVICE_FEE` — Phí dịch vụ đời sống (`false`)
9. `AFFILIATE_OFFERS` — Ưu đãi đối tác Affiliate (`false`)
10. `NESTRA_PRO_INTEGRATION` — Kết nối NESTRA Pro Production (`false`)

Điều kiện kích hoạt tương lai: chỉ có thể bật khi đồng thời có `APP_ENV=PRODUCTION`, `DATA_MODE=CONNECTED`, `COMMERCIAL_MODE=ENABLED`, hệ thống backend + thanh toán thật đã nghiệm thu.
