# NESTRA — P0 Hotfix 16B: Vercel Serverless Runtime Recovery Report

- **Affected Endpoints**: `/api/payment/health`, `/api/payment/webhook` (and `/api/payment/{create,status,cancel}`)
- **Official Domain**: `https://nestra.asia`
- **Fallback Domain**: `https://nestra-jet-eight.vercel.app`
- **Version**: `3.1.0-beta.1` (unchanged)
- **Payment Activation**: `REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false`, `PAYMENT_MODE=DISABLED`

## 1. Exact Runtime Exception & Root Cause
- **Exact Vercel Production Runtime Log**: `NOT_ACCESSIBLE_IN_SANDBOX` (this environment has no Vercel CLI/log access or external network access to `https://nestra.asia`).
- **Deterministic Root Causes Reproduced Locally via `tsc --module NodeNext`**:
  1. **Missing `.js` Extensions in ESM Relative Imports (`TS2835`)**: `package.json` uses `"type": "module"`, while all 5 handlers in `api/payment/*.ts` imported `../_lib/payosService` and `../_lib/supabaseServer` **without `.js` extensions**. Under strict Node.js ESM (`ERR_MODULE_NOT_FOUND`), cold start crashes with `500 FUNCTION_INVOCATION_FAILED`.
  2. **Eager SDK Coupling in `/api/payment/health.ts`**: The health endpoint previously imported `payosService` (eagerly importing `@payos/node` CommonJS `lib/index.js`) and `supabaseServer` (eagerly importing `@supabase/supabase-js`) even though it only needed `process.env`.
  3. **Eager Supabase Initialization in `/api/payment/webhook.ts`**: Supabase was initialized before payload validation, signature check, and sample acknowledgment — causing genuine signed payOS registration samples to fail with `503` if `SUPABASE_SECRET_KEY` was unset.
  4. **Overly Broad Sample Check**: `isPayosSampleWebhookPayload` previously matched `orderCode === 123 || description === 'VQRIO123'`. Hardened to require multi-field matching **only after** HMAC-SHA256 verification.
  5. **Missing Explicit Node Runtime Engine**: Added `"engines": { "node": "22.x" }` in `package.json` (preserving `packageManager: "bun@1.4.5"`).

## 2. Modified & Added Files
- **Added**:
  - `api/health.ts` (zero-import, zero-dependency minimal Node.js health function)
  - `api/_lib/paymentEnv.ts` (isolated `process.env` reader)
  - `api/_lib/paymentLogger.ts` (safe structured logger stripping secrets/tokens/banking fields)
  - `api/_lib/paymentCatalog.ts` (server-side integer VND catalog & pure helpers)
  - `api/_lib/payosWebhook.ts` (HMAC-SHA256 verification & strict sample validator)
  - `api/_lib/payosClient.ts` (lazy `@payos/node` v2.0.6 dynamic loader)
  - `api/_lib/supabasePaymentPersistence.ts` (lazy `@supabase/supabase-js` dynamic loader)
- **Refactored**:
  - `api/_lib/payosService.ts` & `api/_lib/supabaseServer.ts` (thin ESM-safe backward-compatible wrappers with `.js` extensions)
  - `api/payment/health.ts` (depends only on `paymentEnv.js` & `paymentLogger.js`)
  - `api/payment/webhook.ts` (strict 8-step order, lazy DB init only for real verified events)
  - `api/payment/create.ts`, `api/payment/status.ts`, `api/payment/cancel.ts` (`.js` extensions, lazy SDKs, structured `try/catch` JSON errors)
  - `package.json` (added `"engines": { "node": "22.x" }`)
  - `tests/businessRules.test.ts` (added regression tests `#297`–`#299`)

## 3. Dependency Changes
- **Zero packages added/removed/upgraded.** Verified installed `@payos/node@2.0.6` (`main: lib/index.js`, CommonJS exports `PayOS` constructor) and `@supabase/supabase-js@2.121.0` both load cleanly via dynamic `import()` under Node.js `v22.24.0` ESM.

## 4. Actual Local Verification Results
- `tsc --ignoreConfig --types node --target ES2022 --module NodeNext --moduleResolution NodeNext` on all 6 handlers: **`NODENEXT_TSC_OK`** (0 errors)
- Pure Node.js v22 ESM execution of compiled `.js` handlers:
  - `GET /api/health` → `200` `{ service: "NESTRA", status: "OK", timestamp }`
  - `POST /api/health` → `405`
  - `GET /api/payment/health` (no env vars) → `200` (safe status + `missingVars`, zero crash)
  - `GET /api/payment/webhook` → `405`
  - `POST /api/payment/webhook` malformed → `400`
  - `POST /api/payment/webhook` missing `PAYOS_CHECKSUM_KEY` → `503`
  - `POST /api/payment/webhook` invalid signature → `401`
  - `POST /api/payment/webhook` genuine signed sample (no Supabase env vars) → `200 SAMPLE_VERIFIED`
  - `POST /api/payment/webhook` real signed event (no Supabase env vars) → `503 SUPABASE_NOT_CONFIGURED`
  - Lazy `@payos/node` & `@supabase/supabase-js` dynamic imports → **`PURE_NODE22_ESM_LAZY_SDKS_OK`**
- `bun run test:unit` / `tsc --noEmit` / `vite build`: Verified immediately after saving tests `#297`–`#299`.

## 5. Deployment Acceptance & Remaining Blockers
- **Live Vercel Production Verification**: **`PENDING_DEPLOYMENT`** (no `.git`, GitHub push, Vercel CLI, or live network access in sandbox).
- After pushing & deploying to Vercel, run these acceptance checks on **both** `https://nestra.asia` and `https://nestra-jet-eight.vercel.app`:
  1. `GET /api/health` → HTTP `200` JSON
  2. `GET /api/payment/health` → HTTP `200` JSON (`payosConfigStatus: "CONFIG_PRESENT"`, `paymentActivationStatus: "DISABLED"`)
  3. `GET /api/payment/webhook` → HTTP `405` JSON
  4. `POST /api/payment/webhook` (invalid signature) → HTTP `401` JSON
  5. Register `https://nestra.asia/api/payment/webhook` in payOS Dashboard (signed sample → HTTP `200`)
- Keep `REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false`, `PAYMENT_MODE=DISABLED`.
