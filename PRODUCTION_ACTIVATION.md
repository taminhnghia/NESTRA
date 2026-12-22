# NESTRA — Vercel-First Production Activation Guide

> Current deployment mode: **`DEMO_LOCAL` (Zero External Configuration)** — builds and runs on Vercel with **zero API keys, zero VPS, zero Docker, zero Redis, zero paid services**.
> `NODE_ENV=production` on Vercel **never** enables `COMMERCIAL_MODE` or real payments.

## Progressive Activation Matrix

| Service | Tier | Provider Recommendation | Current Mode | Required Config (Server-Side) | Security / Cost / Rollback |
|---|---|---|---|---|---|
| **Hosting & CDN** | **REQUIRED NOW** | Vercel Hosting + CDN + Functions | `CONNECTED` (`VERCEL`) | None for Beta | Free/Hobby → Pro when scaling; rollback via Vercel Deployment Promote |
| **Maps & Routing** | **REQUIRED NOW** | OpenStreetMap + Leaflet | `LOCAL` (`LEAFLET`) | None | Free; optional Google Maps later |
| **Database** | **REQUIRED FOR MULTI-USER** | PostgreSQL + Drizzle (ADR-001; **Supabase PostgreSQL** evaluated as hosted candidate) | `DEMO_LOCAL` (`IndexedDB/localStorage`) | `DATABASE_URL` (server-only), `VITE_DATA_MODE=CONNECTED` | Migrations, org/workspace RLS, daily snapshots, tested restore; rollback flag to previous deployment |
| **Authentication** | **REQUIRED FOR MULTI-USER** | Firebase Auth (existing ADR-001) or Supabase Auth | `DEMO` (Role Switcher) | `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`, `FIREBASE_PROJECT_ID` | Disable demo switcher completely; verify JWT server-side on every `/api/*` |
| **Object Storage** | **REQUIRED FOR MULTI-USER** | Cloudflare R2 / S3 / Supabase Storage | `LOCAL` | `OBJECT_STORAGE_BUCKET`, `OBJECT_STORAGE_ACCESS_KEY` | MIME/size limits, signed URLs, zero base64 DB bloat |
| **Realtime & Chat** | **REQUIRED FOR MULTI-USER** | Supabase Realtime / managed WS (no in-memory Express state) | `LOCAL` | `REALTIME_ENDPOINT` | Participant auth checks; rollback to polling/read-only |
| **Payment Gateway** | **REQUIRED FOR COMMERCIAL** | **payOS** / **VNPay** / **MoMo** (server-verified only) | `SANDBOX` | `PAYMENT_PROVIDER`, `PAYMENT_WEBHOOK_SECRET` | HMAC webhook verification, idempotency, reconciliation; **never** confirm `PAID` from frontend; no escrow/auto-split before legal review |
| **Transactional Email** | **REQUIRED FOR COMMERCIAL** | Resend / SES / SendGrid | `DISABLED` | `EMAIL_API_KEY`, `EMAIL_FROM` | SPF/DKIM domain auth, bounce handling |
| **NESTRA Pro Bridge** | **REQUIRED FOR COMMERCIAL** | Versioned API contract v3.2.0 | `MOCK` | `NESTRA_PRO_API_BASE`, `NESTRA_PRO_WEBHOOK_SECRET` | Strict allowlist, forbidden biometrics/lock codes, zero auto-lock on debt |
| **Commercial Flags & SEO** | **REQUIRED FOR COMMERCIAL** | Server-gated feature flags (`commercialFlags.ts`) | `DISABLED` / `Disallow: /` | `VITE_APP_ENV=PRODUCTION`, `VITE_DATA_MODE=CONNECTED`, `VITE_COMMERCIAL_MODE=ENABLED` | Reset all demo orders/revenue to `0`, finalize ToS/Privacy/Refund policies (Decree 13/2023/NĐ-CP) |
| **External AI Proxy** | **OPTIONAL** | Server-side Gemini API proxy | `LOCAL` (rule engine) | `GEMINI_API_KEY` (server-only) | Rate limiting + budget cap; never expose in `VITE_*` |
| **SMS / OTP** | **OPTIONAL** | Vietnam SMS Brandname gateway | `DISABLED` | `SMS_GATEWAY_TOKEN` | OTP rate limiting & anti-spam |
| **Smart Lock / IoT** | **NOT REQUIRED** | Managed by NESTRA Pro only | `DISABLED` | `IOT_PROVIDER_KEY` (NESTRA Pro) | Strictly forbidden: auto-lock on debt |
| **Camera** | **NOT REQUIRED** | Managed by NESTRA Pro only | `DISABLED` | `CAMERA_GATEWAY_TOKEN` (NESTRA Pro) | Zero browser-stored credentials |

## Rollout Phases
1. **Now (Vercel Beta — Zero Cost)**: `DEMO_LOCAL`, all 13 external flags `false`, `ALLOW_INDEXING=false`.
2. **Multi-User Phase (`CONNECTED_BETA`)**: Activate **Database → Authentication → Storage → Realtime** (keep payments `SANDBOX` & commercial `DISABLED`).
3. **Commercial Phase**: Activate **Payment (server-verified) → Email → NESTRA Pro signed API → Commercial Flags → Search Indexing**.

## Rollback Procedure
- Revert commit on `main` or promote previous healthy Vercel deployment; `dist/sw.js` build-stamp ensures clean client cache rollover (`A → B`).
- Keep `VITE_COMMERCIAL_MODE=DISABLED` during any partial rollback so zero live charges can start without verified server checks.
