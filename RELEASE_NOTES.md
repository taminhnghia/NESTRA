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
- **Documentation Suite**:
  - Added `PRODUCTION_READINESS_REPORT.md`, `SECURITY_AUDIT.md`, `UAT_CHECKLIST.md`, `COMMERCIAL_ACTIVATION_GUIDE.md`, `BACKUP_AND_RECOVERY.md`, and `RELEASE_NOTES.md`; reconciled `FINAL_PRODUCTION_AUDIT.md`, `OWNER_ACTIONS.md`, and `VERCEL_ENVIRONMENT_MATRIX.md`.

### Preserved
- Standalone frozen `/demo` (`demo/DEMO_FROZEN.json`) untouched and verified isolated by `scripts/check-demo-drift.ts`.
- Safety flags locked: `PAYMENT_MODE=DISABLED`, `REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false`, `VITE_ALLOW_INDEXING=false`, `VITE_NESTRA_PRO_MODE=MOCK`.
- Previous multi-photo listing upload, avatar upload, Google One Tap ID-token auth, and SQL `019` admin/org audit workflows preserved.
