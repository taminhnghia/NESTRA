# NESTRA — Architecture (V1.1)

## Tổng quan kiến trúc

- **Frontend**: React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + Lucide React.
- **Chế độ mặc định**: **Demo Mode (Functional)** — vận hành trực tiếp trên trình duyệt không cần API key hay backend ngoài.
- **Tầng lưu trữ**:
  - `src/repositories/storageRepository.ts`: IndexedDB (`nestra_v2`, object store `app_state`, key `unified_db_v1`), fallback `localStorage`, fallback memory.
  - `src/repositories/migration.ts`: migrate một chiều, idempotent từ 8 khóa `localStorage` cũ sang Unified Schema v2 **mà không xóa khóa gốc**.
  - `src/repositories/productionRepository.ts`: interface + stub báo lỗi rõ ràng (`ExternalServiceNotConfiguredError`) cho Auth, Database, Storage, Payment, AI, Notifications, Maps, E-Sign, ERP.
- **Tầng nghiệp vụ (`src/services/`)**: 14 module thuần TypeScript (pure functions, không phụ thuộc React) giúp kiểm thử tự động dễ dàng bằng Node `tsx`.
- **Tầng state (`src/contexts/AppStoreContext.tsx`)**: kết nối boot/migration, lưu bền vững, notification/toast và cung cấp action đã xác thực RBAC.
- **Tầng giao diện (`src/App.tsx`, `src/components/`)**:
  - `App.tsx` đóng vai trò shell (ErrorBoundary, AppStoreProvider, SPA router, global layout, modal điều phối).
  - `RoleGuard` bảo vệ các cổng `/host`, `/tenant`, `/admin` theo vai trò hiện tại.
  - Toàn bộ thông tin thương hiệu đọc từ `src/config/brand.ts` và `db.brandSettings`.

## Luồng dữ liệu

```text
User Action (UI Component)
  → AppStoreContext action
    → Pure Service (src/services/*.ts) — validate business rules & audit log
      → Updated UnifiedDatabaseState (immutable)
        → React State re-render + persistDemoState() → IndexedDB (nestra_v2)
```

## Routing (`src/utils/router.ts`)

| Đường dẫn | Màn hình | Bảo vệ |
| :--- | :--- | :--- |
| `/` | Trang chủ & Marketplace | Công khai |
| `/tim-kiem` | Kết quả tìm kiếm | Công khai |
| `/phong/:slug` | Chi tiết phòng (chia sẻ được) | Công khai |
| `/toa-nha/:slug` | Hồ sơ tòa nhà | Công khai |
| `/chu-nha/:slug` | Hồ sơ chủ nhà | Công khai |
| `/da-luu` | Phòng đã lưu | Công khai |
| `/so-sanh` | Modal so sánh 2–5 phòng | Công khai |
| `/lich-xem` | Lịch xem của tôi | Công khai (lọc theo phiên) |
| `/tim-bang-ai` | NESTRA AI (rule-based parser) | Công khai |
| `/huong-dan` | Trung tâm hướng dẫn | Công khai |
| `/host` | NESTRA Host Portal | `RoleGuard` (landlord, PM, accountant, maintenance, admin, super_admin) |
| `/tenant` | NESTRA Tenant Portal | `RoleGuard` (tenant, admin, super_admin) |
| `/admin` | Super Admin Console | `RoleGuard` (admin, super_admin) |

Legacy hash redirects: `#ai` → `/tim-bang-ai`, `#chu-nha` → `/host`, `#nguoi-thue` → `/tenant`, `#huong-dan` → `/huong-dan`, `#admin` → `/admin`.

## Sơ đồ thực thể (ERD)

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ USERS : employs
    ORGANIZATIONS ||--o{ BUILDINGS : owns
    BUILDINGS ||--o{ FLOORS : has
    BUILDINGS ||--o{ ROOMS : contains
    ROOMS ||--o{ BEDS : offers
    LISTINGS ||--o{ LISTING_UNITS : maps
    ROOMS ||--o{ LISTING_UNITS : linked_to
    ROOMS ||--o{ CONTRACTS : leases
    TENANT_PROFILES ||--o{ OCCUPANCIES : resides
    CONTRACTS ||--o{ OCCUPANCIES : creates
    CONTRACTS ||--o{ INVOICES : bills
    INVOICES ||--o{ PAYMENT_ALLOCATIONS : settled_by
    PAYMENTS ||--o{ PAYMENT_ALLOCATIONS : allocates
    CONTRACTS ||--o{ DEPOSIT_LEDGER : tracks_deposit
    ROOMS ||--o{ METER_READINGS : tracks
    ROOMS ||--o{ MAINTENANCE_TICKETS : reports
```
