# NESTRA V3.2 — Demo Account Catalog (`DEMO` Deployment Only)

> **ISOLATION WARNING**: Demo accounts, one-click role switching, and `DemoCenterModal` exist **exclusively** in **`DEMO` (`https://demo.nestra.asia`)**.  
> On **`OFFICIAL` (`https://nestra.asia`)**, `isDemoModeAllowed()` returns **`false`**, hiding `DemoAccountSwitcher`, `DemoCenterModal`, Header Demo icon, and `UnauthorizedPanel` quick-switch buttons, and blocking `switchDemoUser()` / `resetDemoData()` in `AppStoreContext.tsx`.

## Seeded Demo Accounts (Simulated Local Data — Zero Real Credentials)

| Demo User ID | Display Name | Role Code | Organization(s) | Primary Route | Source Fixture |
|---|---|---|---|---|---|
| `usr-guest` | Khách tham quan | `guest` | — | `/` | `nestraSeed.ts` |
| `usr-seeker-1` | Nguyễn Minh Khoa | `seeker` | — | `/hanh-trinh-thue` | `nestraSeed.ts` |
| `usr-tenant-1` | Trần Gia Huy | `tenant` | `org-nestra-saigon` | `/tenant` | `nestraSeed.ts` |
| `usr-tenant-2` | Đặng Phương Linh | `tenant` | `org-nestra-central` | `/tenant` | `nestraSeed.ts` |
| `usr-tenant-empty` | Lê Thảo My | `tenant` | — (empty state) | `/tenant` | `nestraSeed.ts` |
| `usr-owner-1` | Nguyễn An Demo | `property_owner` | `org-nestra-saigon` | `/owner/dashboard` | `v13Seed.ts` |
| `usr-owner-2` | Trần Bảo Ngọc Demo | `property_owner` | `org-nestra-saigon` | `/owner/dashboard` | `v13Seed.ts` |
| `usr-landlord-1` | Nguyễn Minh Quân | `landlord` | `org-nestra-saigon` | `/host` | `nestraSeed.ts` |
| `usr-landlord-2` | Phạm Đức Thành | `landlord` | `org-nestra-hanoi` | `/host` | `nestraSeed.ts` |
| `usr-landlord-3` | Lê Hoàng Nam | `landlord` | `org-nestra-central` | `/host` | `nestraSeed.ts` |
| `usr-operator-1` | Minh Home Demo (Operator) | `rental_operator` | All seeded orgs | `/host` | `v13Seed.ts` |
| `usr-pm-1` | Võ Thị Ngọc Hân | `property_manager` | `org-nestra-saigon` | `/host` | `nestraSeed.ts` |
| `usr-pm-multi` | Đặng Thu Hà | `property_manager` | All seeded orgs | `/host` | `v13Seed.ts` |
| `usr-bm-1` | Ngô Quốc Huy | `building_manager` | `org-nestra-saigon` | `/host` | `v13Seed.ts` |
| `usr-broker-1` | Lê Minh Tuấn (Broker) | `broker` | `org-nestra-saigon` | `/broker` | `v13Seed.ts` |
| `usr-broker-lead` | Phạm Hoàng Nam (Trưởng nhóm) | `broker` | `org-nestra-saigon` | `/broker` | `v13Seed.ts` |
| `usr-agency-1` | Võ Thành Đạt (Chủ Agency) | `agency_owner` | `org-nestra-saigon` | `/broker` | `v13Seed.ts` |
| `usr-acct-1` | Hoàng Anh Tú | `accountant` | `org-nestra-saigon` | `/host` | `nestraSeed.ts` |
| `usr-maint-1` | Đỗ Văn Hùng | `maintenance_staff` | `org-nestra-saigon` | `/host` | `nestraSeed.ts` |
| `usr-admin` | Trần Minh Admin | `admin` | All seeded orgs | `/admin` | `nestraSeed.ts` |
| `usr-super` | Super Admin NESTRA | `super_admin` | All seeded orgs | `/admin` | `nestraSeed.ts` |

## Built-In Demo Scenarios (`DemoCenterModal.tsx`)
1. Connected Rental Pipeline (`/hanh-trinh-thue` — `usr-seeker-1`)
2. Two-Way Chat (`/tin-nhan` — `usr-seeker-1`)
3. Rental Offers & Counter Negotiation (`/de-nghi-gia` — `usr-landlord-1`)
4. Unified Multi-Stop Tour Planner (`/hanh-trinh-xem-phong` — `usr-seeker-1`)
5. Roommates & 5-Mode Exact-Sum Bill Split (`/o-ghep` — `usr-seeker-1`)
6. Living Services Workflow (`/dich-vu` — `usr-seeker-1`)
7. Rental Passport & Consent Audit (`/ho-so-thue` — `usr-seeker-1`)
8. 12-Group Move-In Checklist (`/chuyen-nha` — `usr-seeker-1`)

## Safe Reset Procedure (DEMO Only)
Open **Demo Center** (flask icon in header) → **Khôi phục dữ liệu mẫu / Reset demo data** → confirm. Resets IndexedDB/localStorage simulated records cleanly back to seeded defaults.
