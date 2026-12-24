# NESTRA Release Notes

## Current Release: `3.1.0-beta.1` (Holding — `3.2.0` Stable Pending Live Acceptance)

> **Hold Notice**: Version intentionally remains at **`3.1.0-beta.1`** until all Release Gates A–E pass on live infrastructure (`https://nestra.asia`), Chromium E2E passes in GitHub Actions, and the project owner provides final sign-off.

### Added in Go-Live, Commercial Readiness & Operation Center Pass
- **Production Readiness Center (`Sẵn sàng 15 dịch vụ`)**:
  - New `GET /api/admin/readiness` endpoint reporting non-secret, non-simulated status (`Connected`, `Disconnected`, `Not configured`, `Verification required`, `Degraded`) for all 15 required services.
  - Fail-closed Release Gates A–E evaluation board displaying honest `NO-GO` decisions for Production and Commercial activation until verified.
  - Built-in **Owner Configuration Wizard** (no secret input fields in UI).
- **Business Operations, Email & Refund Center (`Vận hành & Email`)**:
  - New additive SQL migration `020_operations_email_support_center.sql` adding `support_ticket_notes` (internal vs customer isolation), `email_delivery_logs`, support ticket SLA/priority/CSAT columns, `nestra_review_payment_refund`, and real-only `nestra_get_operations_snapshot`.
  - New `api/_lib/emailTemplates.ts` with 11 escaped bilingual VI/EN transactional email templates.
  - New `POST /api/email/send` Resend dispatcher (authenticated, hard-disabled in `DEMO`, returns `NOT_CONFIGURED` cleanly when keys are absent).
- **SEO & Public Sitemap**:
  - Added public-only `public/sitemap.xml` excluding all private/admin/account/API routes while keeping search indexing disabled (`Disallow: /`, `noindex, nofollow`) until owner approval.
- **Certification Remediation Pass (BUG-01 to BUG-06)**:
  - Hardened `api/email/send.ts` with admin/self RBAC, `SUSPENDED` account block, CRLF header check, non-private HTTPS Supabase URL validation, and 60s idempotency/duplicate cooldown.
  - Hardened `api/admin/readiness.ts` with non-private HTTPS URL validation and active approved admin Bearer token guard prior to live outbound probes (`ProductionReadinessCenter.tsx` now sends session token).
  - Fixed `locationService.ts` (`isValidGeoCoordinate` range validation `-90..90` / `-180..180`) and `geocodingAdapter.ts` (`AbortSignal.timeout(6000)` + coordinate validation).
  - Wired `SupportCenterPage.tsx` to persist tickets to Supabase `support_tickets` when running in `OFFICIAL` mode and updated stale SQL target label in `AdminPortalPage.tsx` (`015 → 020`).
  - Added Test `#335` (**335/335** tests passing in both `DEMO` and `OFFICIAL` env matrices) and recorded real local concurrency timings in `PERFORMANCE_BASELINE.md`.
- **Documentation Suite**:
  - Added `NESTRA_FINAL_CERTIFICATION.md`, `UAT_MASTER_MATRIX.md`, `E2E_TEST_REPORT.md`, `BUG_FIX_REGISTER.md`, `PERFORMANCE_BASELINE.md`, `SECURITY_CERTIFICATION.md`, `DISASTER_RECOVERY_PLAN.md`, `COMMERCIAL_LAUNCH_CHECKLIST.md`, plus updated `OWNER_ACTIONS.md` and `RELEASE_NOTES.md`.

### Preserved
- Standalone frozen `/demo` (`demo/DEMO_FROZEN.json`) untouched and verified isolated by `scripts/check-demo-drift.ts`.
- Safety flags locked: `PAYMENT_MODE=DISABLED`, `REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false`, `VITE_ALLOW_INDEXING=false`, `VITE_NESTRA_PRO_MODE=MOCK`.
- Previous multi-photo listing upload, avatar upload, Google One Tap ID-token auth, and SQL `019`–`020` workflows preserved.
