# NESTRA V3.2 — Account Master (20 Canonical Account Roles)

**Single Source of Truth in Code**: `src/config/accountMaster.ts`  
**Reconciled With**: `src/services/authService.ts`, `src/services/permissionMatrixService.ts`, `src/services/supabaseService.ts`, `supabase/migrations/001_core_identity.sql`, `supabase/migrations/016_account_master_roles.sql`, `src/data/seed/nestraSeed.ts`, `src/data/seed/v13Seed.ts`.

## Core Security Invariants
- Default role on every new signup (`auth.users` trigger `nestra_handle_new_auth_user`) is ALWAYS **`seeker`** (`role_approved = false`).
- Privileged roles (**`org_admin`**, **`moderator`**, **`admin`**, **`super_admin`**) and internal/invite-only roles can **NEVER** be self-assigned via registration or client metadata.
- Database trigger `nestra_guard_profile_privilege_escalation` blocks client updates to `platform_role`, `role_approved`, and `is_verified`.

## 20 Canonical Account Roles

| # | Code | Vietnamese / English | Category | Registration Eligibility | Approval Workflow | Default Dashboard | SQL 001 | Demo Fixture |
|---:|---|---|---|---|---|---|---|---|
| 1 | `seeker` | Người tìm nhà / Rental Seeker | Public Consumer | `SELF_SERVICE_OPEN` | Tự động kích hoạt `seeker` | `/hanh-trinh-thue` | Yes | `usr-seeker-1` |
| 2 | `tenant` | Khách thuê / Tenant | Public Consumer | `SELF_SERVICE_APPROVAL_REQUIRED` | Gắn hợp đồng/mã mời hợp lệ | `/tenant` | Yes | `usr-tenant-1` |
| 3 | `roommate` | Bạn ở ghép / Roommate | Public Consumer | `INVITE_ONLY_ORG` | Được mời bởi khách thuê chính/nhóm | `/o-ghep` | SQL 016 | — |
| 4 | `property_owner` | Chủ sở hữu / Property Owner | Supply & Owner | `SELF_SERVICE_APPROVAL_REQUIRED` | Admin duyệt `role_approved=true` + KYC | `/owner/dashboard` | Yes | `usr-owner-1` |
| 5 | `landlord` | Chủ nhà trực tiếp / Direct Landlord | Supply & Owner | `SELF_SERVICE_APPROVAL_REQUIRED` | Admin duyệt + xác minh quyền khai thác | `/host` | Yes | `usr-landlord-1` |
| 6 | `rental_operator` | Đơn vị khai thác / Rental Operator | Supply & Owner | `SELF_SERVICE_APPROVAL_REQUIRED` | Admin duyệt pháp nhân & ủy quyền | `/host` | Yes | `usr-operator-1` |
| 7 | `property_manager` | Quản lý nhiều tòa nhà / Property Manager | Operations | `INVITE_ONLY_ORG` | `org_admin` mời & phân tòa nhà | `/host` | SQL 016 | `usr-pm-1` |
| 8 | `building_manager` | Quản lý một tòa nhà / Building Manager | Operations | `INVITE_ONLY_ORG` | `org_admin` gán 1 `building_id` | `/host` | SQL 016 | `usr-bm-1` |
| 9 | `broker` | Môi giới cá nhân / Broker | Brokerage | `SELF_SERVICE_APPROVAL_REQUIRED` | Admin duyệt hồ sơ môi giới | `/broker` | Yes | `usr-broker-1` |
| 10 | `agency_owner` | Chủ công ty môi giới / Broker Agency Owner | Brokerage | `SELF_SERVICE_APPROVAL_REQUIRED` | Admin duyệt pháp nhân sàn | `/broker` | Yes | `usr-agency-1` |
| 11 | `receptionist` | Lễ tân / Receptionist | Operations | `INVITE_ONLY_ORG` | `org_admin` / PM kích hoạt | `/host` | SQL 016 | — |
| 12 | `security_staff` | Bảo vệ / Security Staff | Operations | `INVITE_ONLY_ORG` | `org_admin` / BM kích hoạt | `/host` | SQL 016 | — |
| 13 | `accountant` | Kế toán / Accountant | Operations | `INVITE_ONLY_ORG` | `org_admin` / Landlord kích hoạt | `/host` | SQL 016 | `usr-acct-1` |
| 14 | `maintenance_staff` | Nhân viên bảo trì / Maintenance Staff | Operations | `INVITE_ONLY_ORG` | `org_admin` / BM kích hoạt | `/host` | SQL 016 | `usr-maint-1` |
| 15 | `housekeeping` | Vệ sinh / Buồng phòng / Housekeeping | Operations | `INVITE_ONLY_ORG` | `org_admin` / BM kích hoạt | `/host` | SQL 016 | — |
| 16 | `service_provider` | Đối tác dịch vụ đời sống / Living Service Provider | Living Ecosystem | `SELF_SERVICE_APPROVAL_REQUIRED` | Admin duyệt hồ sơ đối tác | `/dich-vu` | Yes | — |
| 17 | `org_admin` | Quản trị tổ chức / Organization Admin | Governance (**Privileged**) | `INTERNAL_ADMIN_ONLY` | Bổ nhiệm server/DB (cấm tự đăng ký) | `/host` | Yes | — |
| 18 | `moderator` | Kiểm duyệt viên / Platform Moderator | Governance (**Privileged**) | `INTERNAL_ADMIN_ONLY` | `super_admin` cấp (cấm tự đăng ký) | `/admin` | Yes | — |
| 19 | `admin` | Admin nền tảng / Platform Admin | Governance (**Privileged**) | `INTERNAL_ADMIN_ONLY` | `super_admin` cấp + 2FA | `/admin` | Yes | `usr-admin` |
| 20 | `super_admin` | Siêu quản trị / Super Admin | Governance (**Privileged**) | `INTERNAL_ADMIN_ONLY` | SQL/Server init + 2FA bảo mật cao | `/admin` | Yes | `usr-super` |

## Detailed Field Notes (All 20 Roles)
Every role entry in `src/config/accountMaster.ts` explicitly defines `verificationRequirements`, `allowedModules`, `crudPermissions`, `dataOwnership`, `orgWorkspaceScope`, `financialPermissions`, and `lifecycle` (creation → active → suspension → recovery).

## Anonymous & Deferred Extension Keys (Non-redundant Mapping)
- `guest`: phiên khách chưa đăng nhập (chỉ xem tin `PUBLISHED`).
- `store_manager`, `store_staff`, `delivery_staff`, `supplier`: vai trò mở rộng thương mại V3.3+ (chưa kích hoạt ở BETA).
- `iot_admin`: vai trò khóa cứng khi `IOT_MODE=DISABLED` / `NESTRA_PRO_MODE=MOCK` (tuyệt đối không truy cập sinh trắc học, khóa thông minh, camera riêng tư, không tự động khóa cửa khi nợ).

## Account Center 360 & SQL `018` Addendum
- **Migration**: `supabase/migrations/018_public_auth_account_center.sql` (additive, idempotent; **pending live execution** on Supabase).
- **Workflow Tables**: `public.role_applications` (`PENDING` / `APPROVED` / `REJECTED` / `SUSPENDED`), `public.organization_requests`, and `public.security_audit_logs` (all RLS-enabled).
- **Self-Service Enforcement**: `validateRoleApplicationRequest()` (`src/services/accountCenterService.ts`) and PostgreSQL RLS both reject `INVITE_ONLY_ORG` and privileged roles (`org_admin`, `moderator`, `admin`, `super_admin`) from public self-application.
- **Server-Side Approval**: `public.nestra_review_role_application(UUID, TEXT, TEXT)` requires `admin` / `super_admin`, blocks self-approval, blocks privileged targets, and records an audit log entry.
- **Trigger Hardening**: `nestra_guard_profile_privilege_escalation()` now also guards `account_status`, `suspended_at`, and `suspension_reason`.

