# NESTRA – Architecture & ERD

## Tổng quan kiến trúc

- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS v4.
- **Chế độ mặc định**: **FUNCTIONAL DEMO** — chạy đầy đủ nghiệp vụ mà không cần Supabase, Gemini API Key hay cổng thanh toán ngoài.
- **Dữ liệu cục bộ**:
  - Khóa tương thích ngược (`localStorage`): `tromoi_saved_ids_v1`, `tromoi_user_listings_v1`, `tromoi_alerts_v1`, `tromoi_appointments_v1`.
  - Khóa nền tảng NESTRA (`localStorage`): `nestra_demo_db_v1`, `nestra_brand_overrides_v1`, `nestra_compare_ids_v1`, `nestra_verify_overrides_v1`.
- **Cấu hình thương hiệu tập trung**: `src/config/brand.ts` (kết hợp chỉnh sửa trực tiếp trong Super Admin).
- **Cơ sở dữ liệu production**: Blueprint PostgreSQL tại `database/schema.sql` (UUID, BIGINT VND, ràng buộc trùng kỳ, tách tiền cọc khỏi doanh thu).

## Sơ đồ thực thể (ERD)

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ USERS : employs
    ORGANIZATIONS ||--o{ BUILDINGS : owns
    BUILDINGS ||--o{ ROOMS : contains
    ROOMS ||--o{ LISTINGS : publishes
    ROOMS ||--o{ CONTRACTS : leases
    USERS ||--o{ CONTRACTS : rents
    CONTRACTS ||--o{ INVOICES : bills
    ROOMS ||--o{ METER_READINGS : tracks
    ROOMS ||--o{ MAINTENANCE_TICKETS : reports
```
