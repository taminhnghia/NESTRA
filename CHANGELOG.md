# NESTRA — Changelog

## 3.1.0-beta.1 (Mega 18 — Technical Hardening & Release Certification, Unreleased to Live)
- Removed 7 internal prompt artifacts from `public/assets/aistudio/` so build output contains only public assets.
- Eliminated derivation of signed transaction status (`data.code`) from unsigned webhook envelope fields in `api/_lib/payosWebhook.ts` and `api/payment/webhook.ts`.
- Added shared `validateVerifiedWebhookData`, strict `parseStrictPositiveSafeInt` (rejecting booleans/arrays/objects/floats), reserved sample `orderCode = 123`, strict flat `sanitizeWebhookPayloadForAudit`, and RPC state-consistency enforcement in `validateWebhookRpcResult` (forbidding `SAMPLE_VERIFIED` from DB RPC).
- Added additive SQL migration `supabase/migrations/015_payment_webhook_strict_p0.sql` removing silent `'00'`/`'VND'` defaults and rejecting non-positive amounts / reserved sample `order_code = 123`.
- Isolated payment modes (`DISABLED`, `MOCK`, `SANDBOX`, `LIVE`) and replaced config-only readiness with 6-stage evidence-based readiness with automatic stale-evidence invalidation in `api/_lib/paymentEnv.ts`, `api/payment/health.ts`, `api/payment/create.ts`, and `AdminPortalPage.tsx`.
- Hardened `public/sw.js` to bypass `Authorization` requests and refuse caching `Set-Cookie` responses.
- Refined `SmartMapPage.tsx` so straight-line distance disclosure appears only when a distance/radius filter is active.
- Added `OWNER_ACTIONS.md` and updated release/security/migration/activation documentation honestly without bumping version (`3.1.0-beta.1`).

## 3.1.0-beta.1 (Mega 17 — Product Completion & Safeguards)
- Added explicit payment mode allowlist, approved HTTPS `APP_BASE_URL` validation, strict RPC validation, and Smart Map 2.1 customer-facing copy cleanup.
- Fixed MapLibre GL worker URL resolution via bundled `?url` import + `setWorkerUrl` + `optimizeDeps.exclude`.

## 3.1.0-beta.1 (P0 Hotfix 16B — Vercel Serverless Runtime Recovery)
- Added zero-dependency `api/health.ts`, isolated `api/payment/health.ts`, split `api/_lib/` with lazy `@payos/node` & `@supabase/supabase-js`, added explicit `.js` ESM extensions and `engines.node: "22.x"`.
