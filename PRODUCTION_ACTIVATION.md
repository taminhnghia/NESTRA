# NESTRA — Vercel-First Production Activation Guide

> Official domain: **`https://nestra.asia`** · Fallback deployment: **`https://nestra-jet-eight.vercel.app`**
> Current deployment mode: **`DEMO_LOCAL` (Zero External Configuration)** — builds and runs on Vercel with **zero API keys, zero VPS, zero Docker, zero Redis, zero paid services**.
> `NODE_ENV=production` on Vercel **never** enables `COMMERCIAL_MODE` or real payments.

## Progressive Activation Matrix

| Service | Tier | Provider Recommendation | Current Mode | Required Config (Server-Side) | Security / Cost / Rollback |
|---|---|---|---|---|---|
| **Hosting & CDN** | **REQUIRED NOW** | Vercel Hosting + CDN + Functions (`https://nestra.asia`) | `CONNECTED` (`VERCEL`) | `APP_BASE_URL=https://nestra.asia` | Fallback `https://nestra-jet-eight.vercel.app`; rollback via Vercel Deployment Promote |
| **Maps & Routing** | **REQUIRED NOW** | OpenStreetMap + Leaflet | `LOCAL` (`LEAFLET`) | None | Free; optional Google Maps later |
| **Database** | **REQUIRED FOR MULTI-USER** | **Supabase PostgreSQL** (migrations `001`→`014` + `NESTRA_MASTER_INIT.sql`) | `DEMO_LOCAL` (`IndexedDB/localStorage`) | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `VITE_DATA_MODE=CONNECTED_SUPABASE` | RLS on all exposed tables, atomic payment RPC, daily snapshots; rollback flag to `DEMO_LOCAL` |
| **Authentication** | **REQUIRED FOR MULTI-USER** | **Supabase Auth** (`SUPABASE_AUTH`) | `DEMO` (Role Switcher) | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | Redirect `https://nestra.asia/auth/callback` (fallback allowed); disable demo switcher completely in connected mode |
| **Object Storage** | **REQUIRED FOR MULTI-USER** | Supabase Storage (`009_storage_policies.sql`) | `LOCAL` | Included in Supabase project | MIME/size limits, prefix ownership, signed URLs for `private-documents` |
| **Realtime & Chat** | **REQUIRED FOR MULTI-USER** | Supabase Realtime (`008_notifications_realtime.sql`) | `LOCAL` | Included in Supabase project | Participant membership checks; dedup & cleanup on unmount |
| **Payment Gateway** | **REQUIRED FOR COMMERCIAL** | **payOS** (`@payos/node` v2.0.6, server-verified only) | `DISABLED` | `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, `APP_BASE_URL=https://nestra.asia`, `SUPABASE_SECRET_KEY` | Verify HMAC FIRST, `payment_webhook_security_logs`, atomic RPC `nestra_process_payos_webhook`, never confirm `PAID` from frontend; no escrow/auto-split |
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
