# NESTRA Security Certification

- **Reviewed Scope**: `src/`, `api/`, `supabase/migrations/001`–`020`, `public/sw.js`, `vercel.json`, `scripts/check-demo-drift.ts`, frozen `/demo`.
- **Verified Critical/High Issues Resolved in This Pass**: **2** (`BUG-01` in `api/email/send.ts`, `BUG-02` in `api/admin/readiness.ts`).
- **Remaining Critical/High Issues in Code**: **0 verified**.

## 1. Key Safeguards Verified
- **Secret Handling**: Private credentials (`SUPABASE_SECRET_KEY`, `RESEND_API_KEY`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, `SENTRY_DSN`) stay strictly server-side; zero hardcoded secrets found in scan.
- **Email Dispatch Protection (`api/email/send.ts`)**: Hard-locked in `DEMO` (`403`), CRLF header injection blocked (`400`), HTTPS non-private Supabase URL validated, active approved admin RBAC required for privileged templates and third-party recipients (non-admins restricted to self-service `welcome`/`customer_support` to their own verified email), `SUSPENDED` accounts blocked, and 60s idempotency/cooldown deduplication active (`409`).
- **Readiness Endpoint Protection (`api/admin/readiness.ts`)**: Validates HTTPS non-private Supabase URL before probing, requires active approved admin Bearer token before running live DB/Auth/Storage probes, returns non-secret statuses only.
- **Database Access Control (`001`–`020`)**: RLS enabled across public tables, `RESTRICTIVE` `SUSPENDED` mutation blocks on protected tables (including `support_ticket_notes`, `email_delivery_logs`, `payment_refunds`), direct-API self-approval blocked (`<> auth.uid()`), internal support notes hidden from customer reads, and refund self-approval blocked.
- **Payment Security**: Timing-safe HMAC verification, sample-webhook zero-DB shortcut, atomic RPC idempotency, frontend redirects never mark orders paid.
- **Client & SW Hygiene**: Private route prefixes excluded from `public/sw.js` cache; uploaded images restricted to safe MIME types (`jpg/png/webp/avif`, `≤5 MB`, SVG blocked); `ErrorBoundary.tsx` hides raw exception text; geographic coordinates validated against `-90..90` / `-180..180` with Nominatim `6s` timeout.
- **Dependency Audit**: `bun audit --prod` reported `0` critical, `0` high, and `1` moderate dev-only advisory (`esbuild <=0.24.2`, `GHSA-67mh-4wv8-2f99`, via `drizzle-kit`/`tsx`/`vite`).

## 2. Unresolved External Verification Items
- Live RLS direct-API tests against real Supabase database.
- Resend domain DNS verification (`SPF`, `DKIM`, `DMARC`).
- Google Cloud Console Authorized Origins restricted to `https://nestra.asia` and `https://nestra-jet-eight.vercel.app`.
- Live Supabase backup/PITR and monitoring (`SENTRY_DSN` / Vercel Log Drains).
