# NESTRA Feature Matrix (V2.2.0)

Status legend: `IMPLEMENTED_AND_TESTED` | `IMPLEMENTED_NOT_TESTED` | `DEMO_ONLY` | `CONNECTED` | `CONFIGURATION_REQUIRED` | `PARTIAL` | `NOT_IMPLEMENTED`

| Domain / Feature | Status | Notes |
| --- | --- | --- |
| Core Marketplace, Search, Compare, Detail | `IMPLEMENTED_AND_TESTED` | Live room-price sync, bilingual VI/EN |
| Strict Room/Bed Selection (`rentalSelectionService`) | `IMPLEMENTED_AND_TESTED` | Zero `units[0]` fallback |
| Rental Passport Selective Share & Revocation | `IMPLEMENTED_AND_TESTED` | Audit logs (`CREATED`/`VIEWED`/`REVOKED`) |
| Universal Workspace Switcher & Org Isolation | `IMPLEMENTED_AND_TESTED` | Tested in #142–#143, #155 |
| Workspace Invitations & Deactivation Requests | `IMPLEMENTED_AND_TESTED` | Email match & expiry guard (#156–#157) |
| Operator Profile (`/don-vi-van-hanh/:slug`) | `IMPLEMENTED_AND_TESTED` | Distinguishes legal owner vs operator |
| Broker Agency Profile (`/cong-ty-moi-gioi/:slug`) | `IMPLEMENTED_AND_TESTED` | Linked brokers & territories |
| `ListingDistributionGrant` Enforcement | `IMPLEMENTED_AND_TESTED` | Expired/revoked blocks new actions (#158) |
| Partner Center & Application Workflow | `IMPLEMENTED_AND_TESTED` | Never auto-grants verification badge (#159) |
| Subscription Plans & Entitlement Engine | `IMPLEMENTED_AND_TESTED` | Demo pricing labeled explicitly (#161) |
| Transparent Sponsored Promotions | `IMPLEMENTED_AND_TESTED` | Never overrides filters/availability (#162) |
| Sandbox Checkout & Demo vs Real Revenue | `DEMO_ONLY` | Idempotent; zero real money charged (#163) |
| Live Payment Gateway Webhook | `CONFIGURATION_REQUIRED` | Guard endpoint `/api/payments/webhook` ready (#164) |
| Affiliate Referral Attribution & Reversal | `IMPLEMENTED_AND_TESTED` | Demo mode, no auto real payout (#165) |
| True Cost V2 (Moving + Commute + Cash Split) | `IMPLEMENTED_AND_TESTED` | Zero double-counting (#166) |
| Multi-Journey Workspace (10 steps) | `IMPLEMENTED_AND_TESTED` | Visible in `/hanh-trinh-thue` |
| Smart Alerts (Local Evaluation) | `DEMO_ONLY` | No background cron when closed (#167) |
| Moving Assistant Cost Estimator | `DEMO_ONLY` | Advisory only; no auto-booking (#168) |
| NESTRA Pro Sync Bridge v2.1.0 | `DEMO_ONLY` | Forbidden-fields filter + conflict resolver (#169–#171) |
| NESTRA Pro Live Production API | `CONFIGURATION_REQUIRED` | `DECOUPLED_INTERFACE_ONLY` |
| Moderation Cases (6 statuses) | `IMPLEMENTED_AND_TESTED` | No auto-confirm from 1 report (#172) |
| Master Data Center & JSON Export | `IMPLEMENTED_AND_TESTED` | Duplicate code guard (#173) |
| SEO Hardening (`robots.txt`, Sitemap, JSON-LD) | `IMPLEMENTED_AND_TESTED` | Excludes private & demo items (#174) |
| Outbound Email / SMS / Zalo Notifications | `CONFIGURATION_REQUIRED` | In-app demo notifications only |
| Live PostgreSQL RLS (`CONNECTED` mode) | `CONFIGURATION_REQUIRED` | Returns strict 503 when unconfigured |
