# NESTRA V3.2 — Account Permission Matrix

**Enforced By**:
- **Client UX/Simulation**: `src/services/authService.ts` + `src/services/permissionMatrixService.ts` (deny-by-default) + `src/components/auth/Guards.tsx`.
- **Server / Production Boundary (`OFFICIAL`)**: PostgreSQL RLS (`supabase/migrations/011_rls_policies.sql`), privilege-escalation trigger (`001_core_identity.sql`), and atomic payment RPCs (`014`–`015`).

## Absolute-Deny Invariants (Evaluated Before Every Allow Branch)
1. **No Self-Approval**: Actors cannot approve their own `OFFER` or `COMMISSION_STATEMENT` (not even via delegation or admin role).
2. **No Re-Sharing Passports**: Only `owner_user_id` can `SHARE` a `RENTAL_PASSPORT`.
3. **Private Entity Isolation**: `DRAFT`, `FAVORITE`, `COMPARE_SET` strictly require matching `owner_user_id` AND `workspace_id`.
4. **No Cross-Organization Leakage**: Org membership grants only explicit role-scoped actions (`ROLE_ORG_SCOPES`), never blanket read/write across orgs.
5. **No Physical Access Denial / Biometrics**: No role (including `admin`, `super_admin`, `security_staff`, `iot_admin`) can share biometrics, fingerprint templates, smart-lock credentials, private camera feeds, or trigger auto-lock on debt.

## Permission Matrix Summary

| Role | Marketplace / Discovery | Saved / Drafts / Passport | Host Buildings / Rooms / Contracts | Owner Portal / Settlements | Broker Leads / Commissions | Finance / Payments | Living Services | Admin / Moderation |
|---|---|---|---|---|---|---|---|---|
| `seeker` | Read | CRUD own | None | None | None | Estimate only | Request / Book | None |
| `tenant` | Read | CRUD own | Read own contract/room + Create maintenance | None | None | Read own invoices | Request / Book | None |
| `roommate` | Read | CRUD own + group | Create maintenance | None | None | Group bill split only | Request / Book | None |
| `property_owner` | Read | CRUD own | Read own owned assets (no Operator P&L) | Read/Approve agreements & settlements | Read/Share org leads | Read own settlements | Request | None |
| `landlord` | Read | CRUD own | Full CRUD own org | Read own org | Manage org leads & approve commission (no self-approve) | Invoices, record/refund manual | Request | None |
| `rental_operator` | Read | CRUD own | Full CRUD authorized org / Master Lease | Manage multi-owner settlements | Manage org leads & approve commission | Full ERP P&L, payables | Request | None |
| `property_manager` | Read | CRUD own | CRUD assigned buildings | Read owners/master lease | CRM / Read commission | Read finance reports | Request | None |
| `building_manager` | Read | CRUD own | CRUD 1 building (bookings, meters, maint) | None | CRM only | Meters only | Request | None |
| `broker` | Read | CRUD own | Read authorized inventory | None | CRUD own leads; Read/Export commission | None (cannot approve/pay) | Request | None |
| `agency_owner` | Read | CRUD own | Read authorized inventory | None | CRUD agency team/leads; Read/Export commission | Read agency finance | Request | None |
| `receptionist` | Read | CRUD own | Read/Update bookings | None | None | None | None | None |
| `security_staff` | Read | CRUD own | Read entry schedule only | None | None | None | None | None |
| `accountant` | Read | CRUD own | None (no private messages/passport) | Read settlements | Read/Pay commission (no self-approve) | Invoices, payments, payables, reports | None | None |
| `maintenance_staff` | Read | CRUD own | Read/Update assigned tickets | None | None | None | None | None |
| `housekeeping` | Read | CRUD own | Read/Update cleaning tasks | None | None | None | None | None |
| `service_provider` | Read | CRUD own | None | None | None | Submit quotes (live pay `DISABLED`) | CRUD own catalog/quotes/bookings | None |
| `org_admin` | Read | CRUD own | Full org scope | Full org scope | Full org scope | Org finance/approvals | Org requests | Org audit logs only |
| `moderator` | Read | None (cannot read private msgs/passports) | Read/Revoke flagged | None | Read/Revoke flagged | None | Read/Revoke flagged | Moderation queue |
| `admin` | Read | None (private isolated) | Confirm/Moderation | Read | Read/Approve (no self-approve) | Read/Approve (live pay gated) | Moderation | Full Admin Portal |
| `super_admin` | Read | None (private isolated) | Governance | Governance | Governance (no self-approve) | Governance (6-stage evidence required for LIVE) | Governance | Full Admin + Policy |

## Regression Verification
- `tests/businessRules.test.ts` Test `#320`: Owner vs Direct Landlord RBAC isolation (`property_owner` has `owner:access`, denied `host:access`).
- `tests/businessRules.test.ts` Test `#323`: Account Master reconciliation & zero self-registration of privileged roles.
- `tests/businessRules.test.ts` Test `#326`: `moderator` strictly scoped to `['admin:access', 'marketplace:read', 'verify:moderate']` (no finance/payment/super_admin powers).
- `tests/businessRules.test.ts` Test `#327`: Public Auth routes, safe redirects, error localization, rate limiting, 9 onboarding activities, `validateRoleApplicationRequest`, and SQL `018` RLS/RPC/trigger hardening.
- GitHub Actions Runs `51332449165` & `51337920860`: `FLOW C` & `FLOW I` pass across Desktop, Tablet, and Mobile.

## Account Center 360 & Role Application Enforcement (SQL `018`)
- `public.role_applications`: users may only insert `status = 'PENDING'` rows for their own `user_id` and non-privileged, non-invite-only roles; only `admin` / `super_admin` may approve/reject/suspend via `public.nestra_review_role_application`.
- `public.organization_requests`: users may submit and read their own requests; only `admin` / `super_admin` may review.
- `public.security_audit_logs`: users read only their own entries; `admin` / `super_admin` read all entries.
- `public.profiles`: trigger guards `platform_role`, `role_approved`, `is_verified`, `account_status`, `suspended_at`, and `suspension_reason` against direct client tampering.

