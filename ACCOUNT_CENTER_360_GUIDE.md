# NESTRA — Account Center 360 & Onboarding Guide

> **Version Held**: `3.1.0-beta.1`  
> **Database Migration**: `supabase/migrations/018_public_auth_account_center.sql` (additive & idempotent)

## 1. Status Matrix: Code vs. External Verification

| Item | Status | Notes |
|---|---|---|
| Guided Onboarding (`/onboarding`, 3 steps, 9 intended activities) | **Implemented in Code** | Always keeps default role `seeker`; no auto-escalation |
| Account Center 360 (`/account` + 6 sections) | **Implemented in Code** | Profile, Roles, Security, Notifications, Organizations, Activity |
| Role Application Center (20-role Account Master) | **Implemented in Code** | Enforces `Pending` / `Approved` / `Rejected` / `Suspended` |
| Admin Account Management tab in `AdminPortalPage` | **Implemented in Code** | Directory, search/filter, role approval RPC, org requests, suspend/restore, audit logs |
| SQL migration `018_public_auth_account_center.sql` | **Implemented in Code** | Adds columns, 3 RLS-protected tables, hardened trigger, `nestra_review_role_application` RPC |
| Running SQL `016`, `017`, `018` on live Supabase project | **Pending External Verification** | Execute in order in Supabase SQL Editor on `OFFICIAL` only |
| End-to-end live avatar upload, role approval RPC & account deletion review | **Pending External Verification** | Verify with real non-admin and `super_admin` sessions on `https://nestra.asia` |

## 2. Routes

| Path | Alias | Section |
|---|---|---|
| `/onboarding` | `/bat-dau` | 3-step onboarding (profile basics, 9 intended activities, review) |
| `/account` | `/tai-khoan` | Personal info, avatar upload (`avatars` bucket), email/phone, verification, account deletion request |
| `/account/roles` | — | Active role, role application form, status tracking, invite-only & privileged role reference |
| `/account/security` | — | Password change, session guidance, sign out this device / all devices |
| `/account/notifications` | — | Notification preferences & privacy controls |
| `/account/organizations` | — | Organization memberships & organization registration requests |
| `/account/activity` | — | Personal security & account audit history |

## 3. Onboarding Intended Activities (9)

1. Find a rental property (`find_rental`)
2. Manage an existing rental (`manage_existing_rental`)
3. Find roommates (`find_roommates`)
4. List properties for rent (`list_properties`)
5. Manage owned properties (`manage_owned_properties`)
6. Operate rental buildings (`operate_buildings`)
7. Work as a broker (`work_as_broker`)
8. Provide living services (`provide_living_services`)
9. Register an organization (`register_organization`)

Selecting an activity updates `intended_activities` and provides suggested next steps—it **never** automatically grants privileged roles or bypasses approval.

## 4. Role Application & Approval Workflow

- **Default Active Role**: `seeker` (no application required).
- **Self-Service With Approval**: `tenant`, `property_owner`, `landlord`, `rental_operator`, `broker`, `agency_owner`, `service_provider`. Submitted to `public.role_applications` with `status = 'PENDING'`.
- **Invite-Only Internal Roles**: `roommate`, `property_manager`, `building_manager`, `receptionist`, `security_staff`, `accountant`, `maintenance_staff`, `housekeeping`. Blocked from public self-application both in `validateRoleApplicationRequest()` and PostgreSQL RLS.
- **Privileged Governance Roles**: `org_admin`, `moderator`, `admin`, `super_admin`. Strictly blocked from self-registration, self-application, and RPC approval.
- **Admin Approval RPC**: `public.nestra_review_role_application(p_application_id UUID, p_decision TEXT, p_review_note TEXT)` (`SECURITY DEFINER`) checks caller role (`admin` / `super_admin`), blocks self-approval, blocks privileged roles, updates `profiles` safely when approved, and appends a row to `public.security_audit_logs`.

## 5. SQL `018` Schema Additions

- **`public.profiles` extensions**: `account_status`, `bio`, `city`, `onboarding_completed`, `intended_activities`, `notification_prefs`, `privacy_prefs`, `suspended_at`, `suspension_reason`, `deletion_requested_at`, `deletion_reason`.
- **Trigger hardening**: `nestra_guard_profile_privilege_escalation()` now also protects `account_status`, `suspended_at`, and `suspension_reason` from client modification.
- **New RLS-protected tables**:
  - `public.role_applications`
  - `public.organization_requests`
  - `public.security_audit_logs`
