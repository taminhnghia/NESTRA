# NESTRA Security Audit

- **Scope**: Root `OFFICIAL` application, serverless APIs (`api/*`), Supabase migrations (`001`–`021`), Service Worker, headers/CSP, and frozen `/demo` isolation.
- **Version**: `3.1.0-beta.1`
- **Overall Security Posture**: Code safeguards verified locally (`336/336` tests, zero unsafe DOM sinks, zero hardcoded secrets); live Supabase RLS, Resend DNS, Google OAuth origins, and payOS webhook checks require owner verification on production infrastructure.

## 1. Verified Safeguards

- **Secrets & Credential Boundaries**:
  - Private keys (`SUPABASE_SECRET_KEY`, `RESEND_API_KEY`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, `SENTRY_DSN`) stay strictly server-side in `process.env`.
  - Public browser config uses `VITE_` prefix only (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, optional `VITE_GOOGLE_CLIENT_ID`, optional `VITE_TURNSTILE_SITE_KEY`).
  - `/api/admin/readiness` and `/api/health` return non-secret status booleans/enums only.
- **Dual Deployment Isolation (`/demo` Frozen)**:
  - `demo/DEMO_FROZEN.json` prevents accidental sync from `OFFICIAL`.
  - `scripts/check-demo-drift.ts` enforces that `/demo` never receives `supabase.co`, `challenges.cloudflare.com`, `accounts.google.com`, `TurnstileWidget.tsx`, `GoogleOneTap.tsx`, `api/email/send.ts`, or `api/admin/readiness.ts`.
  - `/api/email/send` hard-blocks requests with `403 EMAIL_DISABLED_IN_DEMO` when `DEMO` profile is active.
- **Email Security & Open-Relay Prevention**:
  - `api/email/send.ts` validates template allowlist (11 keys), validates recipient format, requires an authenticated Supabase Bearer session verified via `/auth/v1/user`, enforces CRLF/header guards, and returns `NOT_CONFIGURED` cleanly when Resend env vars are missing.
  - Authorized test-email mode (`isTestEmail: true`) is restricted strictly to active approved `super_admin` sending only to their own verified email, with `5/hour` + `60s` cooldown rate limiting, bounded 1x retry on network/429/5xx, and audit logging.
  - `api/_lib/emailTemplates.ts` HTML-escapes all interpolated variables and restricts `actionUrl` to allowlisted `https://nestra.asia`, `https://nestra-jet-eight.vercel.app`, and localhost origins.
- **Database Access Control & Audit Trail (`016`–`021`)**:
  - `019`: Blocks direct-API self-approval (`user_id <> auth.uid()`, `requester_user_id <> auth.uid()`), requires `role_approved = true` and non-`SUSPENDED` admin caller, logs every org decision and role revocation to `security_audit_logs`.
  - `020`: Enables RLS on `support_ticket_notes` and `email_delivery_logs`; hides internal staff notes from customers; enforces `RESTRICTIVE` `SUSPENDED`-account mutation blocks across `support_ticket_notes`, `email_delivery_logs`, and `payment_refunds`; blocks refund self-approval via `nestra_review_payment_refund`.
  - `021`: Tightens `nestra_is_platform_admin()` to reject `SUSPENDED` admins; adds `role_approved = true` & `SUSPENDED` checks plus `iot_admin` block across `018` triggers/policies/RPCs; adds `SUSPENDED` blocks to Storage `009` policies and owner-scoped `private-documents` `UPDATE`; replaces blocking `support_tickets` `WITH CHECK (user_id = auth.uid())` policy with split policies + admin/CSAT RPCs; enforces strict one-way `payment_refunds` transitions; adds CRLF header guard trigger on `email_delivery_logs`; adds read-only `nestra_verify_migration_state()` RPC (admin or `service_role` only).
  - PostgREST `.or()` filter in `listSecurityAuditRows()` validates UUID format before querying.
- **Payment Security (`api/payment/*`)**:
  - Timing-safe HMAC verification before any state update in `api/payment/webhook.ts`.
  - Atomic `nestra_process_payos_webhook` RPC with idempotency and duplicate protection.
  - Frontend redirect URLs never mark orders paid.
- **Client, Storage & Service Worker Hardening**:
  - `public/sw.js` excludes private prefixes (`/account`, `/tai-khoan`, `/onboarding`, `/login`, `/register`, `/forgot-password`, `/tenant`, `/tin-nhan`, `/chat`, `/thong-bao`, `/ho-tro`) from runtime caching.
  - `src/utils/imageUpload.ts` performs binary magic-byte checks (JPEG/PNG/WebP/AVIF), compresses images to WebP prior to upload, enforces 5 MB limit, and rejects SVG/XSS `data:`/`javascript:` URLs; `deleteFromSupabaseStorage()` blocks leading `/` and `..` path traversal.
  - `src/components/auth/GoogleOneTap.tsx` clears its button mount via `replaceChildren()` instead of `innerHTML`.
  - `ErrorBoundary.tsx` masks raw runtime error messages from end users.
- **Dependency Audit**:
  - Prior `bun audit --prod` check reported **0 critical / 0 high** advisories (1 moderate dev-server advisory on transitive `esbuild <=0.24.2`, dev-only tooling not bundled into Vercel production output).

## 2. Residual External Risks (Owner Action Required)

1. Live RLS penetration tests on real Supabase database (cross-tenant reads, suspended user writes, self-approval attempts).
2. Resend domain verification (SPF, DKIM, DMARC) to avoid spoofing or spam delivery.
3. Google Cloud Console Authorized Origins locked strictly to `https://nestra.asia` and `https://nestra-jet-eight.vercel.app`.
4. Centralized log monitoring (`SENTRY_DSN` or Vercel Log Drains) and automated Supabase backups/PITR not yet verified live.
