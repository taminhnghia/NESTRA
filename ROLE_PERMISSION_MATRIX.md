# ROLE_PERMISSION_MATRIX.md

- **Version**: `3.0.0-beta.1`
- **Date**: `2026-12-21`
- **Auth Mode**: `DEMO` (default cold-start visitor = Seeker/Guest `usr-seeker-1`, never Landlord/Admin)

| Capability | Guest / Seeker | Tenant | Landlord / Owner | Operator | Broker / Agency | Admin / Super Admin |
|------------|----------------|--------|------------------|----------|-----------------|---------------------|
| Browse Home / Search / Map | YES | YES | YES | YES | YES | YES |
| Favorites / Compare / Tour Planner | YES | YES | YES | YES | YES | YES |
| Group Rental (read/vote/comment) | **Members only** | **Members only** | **Members only** | **Members only** | **Members only** | Audit read |
| Remove Group Member | Self only (non-owner) | Self only (non-owner) | Group owner | Self only | Self only | YES |
| Create Offer | YES (not own listing) | YES | Non-own only | Non-own only | Non-own only | YES |
| Accept Own Offer | **BLOCKED** | **BLOCKED** | **BLOCKED** | **BLOCKED** | **BLOCKED** | **BLOCKED** |
| Submit Landlord Proposal on Request | **BLOCKED** | **BLOCKED** | YES | YES | Assigned only | YES |
| Manage Rooms / Bulk Create 40 Rooms | **BLOCKED** | **BLOCKED** | Own org | Managed org | **BLOCKED** | YES |
| Broker Deal / Commission Payout | **BLOCKED** | **BLOCKED** | View | View | Assigned rooms (Sandbox only) | Sandbox review |
| Admin / Backup & Restore JSON | **BLOCKED** | **BLOCKED** | **BLOCKED** | **BLOCKED** | **BLOCKED** | YES |

## Privacy Rules Enforced
- Public Building Explorer & Availability Calendar NEVER expose tenant name, phone, door code, or camera layout.
- Rental Request phone numbers are masked by default.
- Unauthenticated / new visitors always land on the customer homepage (`usr-seeker-1`).
