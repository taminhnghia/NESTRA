# Permission Matrix — NESTRA V1.3.0 (U01–U25)

Nguồn sự thật: `src/services/authService.ts`. Hệ thống hỗ trợ **đa vai trò** qua `user.roleAssignments` (`getUserEffectiveRoles`).

| Vai trò tiêu biểu | Portal chính | Quyền nổi bật |
|---|---|---|
| `guest` | Marketplace | `marketplace:read` |
| `seeker` | Marketplace / Bookings | `marketplace:read`, `booking:create` |
| `tenant` / `roommate` | `/tenant` | `tenant:access`, `maintenance:create` (cô lập theo HĐ/phòng) |
| `property_owner` | `/owner/*` | `owner:access`, `finance:reports` (ẩn margin & PII khi thuê cố định) |
| `broker` | `/broker/*` | `broker:access`, `crm:manage`, `commission:view` (chặn tự duyệt hoa hồng) |
| `agency_owner` | `/broker/*` | Thêm `brokers:manage`, `finance:reports` |
| `rental_operator` / `landlord` / `org_admin` | `/host`, `/host/*` | Đầy đủ `ALL_HOST_PERMS` (`owners`, `master_lease`, `brokers`, `crm`, `commission`, `payables`, `capex`, `finance:reports`) |
| `property_manager` | `/host`, `/host/*` | Vận hành phòng/HĐ/bảo trì/chủ sở hữu/Master Lease/CRM |
| `accountant` | `/host`, `/host/*` | Hóa đơn, thu chi, chi trả hoa hồng, `payables:manage/approve`, `finance:reports` |
| `admin` | `/admin`, `/host/*`, `/owner/*`, `/broker/*` | Quản trị + phê duyệt hoa hồng/AP + `master_lease:manage`, `crm:manage`, `commission:pay`, `payables:manage`, `capex:manage` |
| `super_admin` | Toàn hệ thống | Toàn bộ quyền kể cả `brand:manage`, `data:manage` |

Các vai trò chuẩn bị sẵn trong danh mục U01–U25 cho V1.5/V1.6 (`store_manager`, `store_staff`, `delivery_staff`, `supplier`, `service_provider`, `iot_admin`, `receptionist`, `security_staff`, `housekeeping`) hiện chỉ có quyền đọc tối thiểu hoặc quyền host cơ bản.
