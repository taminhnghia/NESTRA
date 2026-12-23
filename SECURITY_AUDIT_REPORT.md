# NESTRA — Security Audit Report (Mega 18)

- **Version**: `3.1.0-beta.1`
- **Scope**: Static source audit + unit security regression checks (`api/`, `src/`, `public/`, `supabase/migrations/`, `vercel.json`).
- **Live Penetration / Runtime Testing**: `NOT_TESTED` (no live deployment accessible in sandbox).

## Verified Safeguards (`PASS` — Static / Unit)
- **Public Build Hygiene**: `vite.config.ts` strips `dist/assets/aistudio/` on every production build and `.gitignore` excludes `public/assets/aistudio/`, ensuring internal prompt attachments are never committed or published in `dist/`.
- **Strict Signed Webhook Validation**: `validateVerifiedWebhookData` (shared by pure evaluator and HTTP handler) verifies `orderCode` (positive safe integer, reserves `123`), `amount` (positive safe integer), `currency` (`VND`), `reference`/`paymentLinkId`, and requires explicit signed `data.code` — never derives signed transaction status from unsigned envelope fields.
- **Strict RPC Reconciliation Validation**: `validateWebhookRpcResult` rejects `SAMPLE_VERIFIED` from the real transaction RPC and verifies consistency across `httpStatus`, `processingStatus`, `duplicate`, `reconciliationStatus`, and `nextOrderStatus`.
- **Flat Audit Payload Sanitization**: `sanitizeWebhookPayloadForAudit` validates allowed keys strictly by primitive type and max length, stripping nested objects/arrays and banking counter-account fields.
- **Payment Mode Isolation & Evidence-Based Readiness**: `DISABLED`/`MOCK`/`SANDBOX`/`LIVE` isolated; live payment link creation requires `LIVE` mode plus all 6 non-stale evidence records (`CONFIG_PRESENT`, `PROVIDER_AUTH_VERIFIED`, `WEBHOOK_REGISTRATION_VERIFIED`, `RECONCILIATION_VERIFIED`, `CONTROLLED_TRANSACTION_VERIFIED`, `OWNER_ACTIVATION_APPROVED`). Stale evidence auto-invalidates on environment or webhook URL drift.
- **SQL Migration 015 (`015_payment_webhook_strict_p0.sql`)**: Removes silent `'00'`/`'VND'` defaults, reserves `order_code = 123`, rejects non-positive amounts, preserves `FOR UPDATE` row locking and `service_role`-only execution.
- **Service Worker Cache Protection**: `public/sw.js` excludes `/api/*`, `no-store`, `private`, `Set-Cookie` responses, and `Authorization` requests.
- **Strict Numeric Parsing on Payment Routes**: `api/payment/status.ts` and `api/payment/cancel.ts` use `parseStrictPositiveSafeInt` to reject booleans, arrays, floats, and oversized values.
- **Client/Server Secret Boundaries**: Server-only SDKs load lazily inside `api/_lib/`; `src/lib/supabase.ts` rejects `sb_secret_` keys; `robots.txt` blocks Beta indexing.

## Pending / Blocked Items
- Live 2-user Supabase RLS test & anonymous bucket test: `NOT_TESTED`.
- Live payOS webhook registration & controlled transaction test: `NOT_TESTED`.
- Edge rate limiting / WAF policies: `NOT_CONFIGURED`.
