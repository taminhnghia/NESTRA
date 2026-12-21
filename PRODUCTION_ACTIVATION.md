# NESTRA — Production Activation Guide (Future Commercial Production)

> Current status: **VERCEL BETA READY** (NOT Commercial Production Ready).
> Complete all 20 items below before enabling `APP_ENV=PRODUCTION` and `COMMERCIAL_MODE=ENABLED`.

1. **Domain thương mại**: Point custom domain & TLS to Vercel Production.
2. **Database thực**: Provision PostgreSQL, set `SQL_HOST`, `SQL_PORT`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD`, run Drizzle migrations & verify RLS policies.
3. **Authentication thực**: Configure Firebase Auth (Email/Google/Phone OTP) and `FIREBASE_PROJECT_ID` server-side Admin verification.
4. **Server-side authorization**: Audit RBAC/org isolation on every `/api/*` route.
5. **Object storage**: Connect S3/GCS/Cloudflare R2 for listing photos & attachments (remove any base64 fallbacks).
6. **Email provider**: Configure Resend/SES/SendGrid for verification, booking, and receipt emails.
7. **SMS / OTP provider**: Configure verified SMS gateway for Vietnam phone OTP.
8. **AI provider**: Enable server-side `GEMINI_API_KEY` proxy with rate limiting & budget caps.
9. **Map & routing provider**: Optionally upgrade Leaflet/OSM heuristics to Google Maps / Mapbox routing key.
10. **Payment gateway**: Configure VNPay/MoMo/Stripe, set `PAYMENT_WEBHOOK_SECRET`, implement HMAC verification & idempotent webhooks.
11. **Backup**: Automated daily PostgreSQL snapshots + tested restore drill.
12. **Monitoring**: Uptime checks, error tracking, Core Web Vitals (`LCP <= 2.5s`, `CLS <= 0.1`, `INP <= 200ms`).
13. **Logging**: Structured request/audit logs without PII or secrets.
14. **Privacy configuration**: Consent records, data export & deletion workflows aligned with Vietnam Decree 13/2023/NĐ-CP.
15. **Điều khoản và chính sách**: Publish finalized Terms of Service, Privacy Policy, Refund Policy, confirmed support hotline & email.
16. **NESTRA Pro integration**: Replace mock adapter with live signed webhook/API contract (preserving forbidden-fields blocklist).
17. **Sandbox-to-production migration**: Reset all `isDemo: true` orders, affiliate commissions, and mock revenue to `0`.
18. **Loại bỏ demo accounts**: Remove Demo Center switcher & `usr-*-demo` accounts from production build.
19. **Kiểm thử tải**: Load-test search, map queries, bookings, and webhooks.
20. **Kế hoạch rollback**: Follow `ROLLBACK_GUIDE.md` before and after cutover.
