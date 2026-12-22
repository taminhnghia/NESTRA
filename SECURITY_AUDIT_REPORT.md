# NESTRA — Security Audit Report (Mega 17)

- **Version**: `3.1.0-beta.1`
- **Audit Scope**: Static code audit of `api/`, `src/config/`, `src/lib/`, `supabase/migrations/`, `vercel.json`.
- **Dynamic Live Penetration Testing**: `NOT_TESTED` (no live deployed environment accessible from sandbox).

## Key Verified Protections (`PASS` — Static / Unit)
- **Payment Mode Allowlist**: `api/_lib/paymentEnv.ts` allows only `DISABLED`, `TEST`, `LIVE`. Unknown values are rejected and forced to `DISABLED`.
- **Approved Origin Guard**: `APP_BASE_URL` must be HTTPS without credentials/query/path and match `https://nestra.asia` or `https://nestra-jet-eight.vercel.app`; `api/payment/create.ts` rejects unapproved origins with `503`.
- **Webhook Signature & Strict Field Validation**: `api/payment/webhook.ts` verifies HMAC-SHA256 timing-safely before any sample check or database access; never defaults missing `code`, `success`, or `currency` to success; strips counter-account fields before audit logging.
- **Strict RPC Response Validation**: `validateWebhookRpcResult` rejects malformed/unexpected RPC payloads with HTTP `500`.
- **Atomic Reconciliation & Idempotency**: `014_payment_security_p0.sql` locks order rows `FOR UPDATE`, prevents downgrading `PAID_VERIFIED`, logs invalid signatures in `payment_webhook_security_logs`, and restricts RPC execute privileges to `service_role`.
- **No Auto-Activated Payments**: `paymentReadinessStatus` never reports `CONNECTED` or `LIVE_APPROVED` solely from environment variables.
- **Client/Server Secret Separation**: Lazy server-only SDKs (`@payos/node`, `@supabase/supabase-js`) live in `api/_lib/`; `src/lib/supabase.ts` rejects `sb_secret_` keys.
- **CSP & Security Headers**: `vercel.json` restricts map tile/style/nominatim origins explicitly without wildcard `*`, and enables `worker-src 'self' blob:`.
- **NESTRA Pro Isolation**: Bridge remains `MOCK`; biometrics, lock codes, cameras, and auto-lock on debt are explicitly forbidden.

## Pending / Blocked Items
- Live Supabase RLS verification across two authenticated tenants: `NOT_TESTED` (owner action).
- Live payOS webhook delivery & replay probe on `https://nestra.asia`: `NOT_TESTED` (pending deployment).
- Server-side rate limiting & WAF rules on Vercel Edge / Cloudflare: `NOT_CONFIGURED`.
