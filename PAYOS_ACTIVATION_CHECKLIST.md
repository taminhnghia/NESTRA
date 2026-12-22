# NESTRA — payOS Activation Checklist (Mega 17)

Current Status: **`DISABLED`** (`paymentReadinessStatus`: `DISABLED` when flags are off; `CONFIG_PRESENT` never implies `CONNECTED` or `LIVE_APPROVED`).

## Readiness Stages
1. `DISABLED` — Default safe state (`PAYMENT_MODE=DISABLED`, `REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false`).
2. `NOT_CONFIGURED` — Enabled requested, but credentials missing or `APP_BASE_URL` is not an approved HTTPS origin.
3. `CONFIG_PRESENT` — All required env vars exist and `APP_BASE_URL` is approved (`https://nestra.asia` or `https://nestra-jet-eight.vercel.app`).
4. `WEBHOOK_VERIFIED` — Real signed payOS webhook registration test returned HTTP `200 SAMPLE_VERIFIED` on deployed endpoint.
5. `TRANSACTION_TESTED` — Controlled low-value test transaction verified end-to-end (create → pay → webhook → DB reconciliation → status).
6. `LIVE_APPROVED` — Owner legal/pricing/operations sign-off completed.

## Pre-Activation Gates (All Required)
- [ ] `GET https://nestra.asia/api/health` returns `200 OK`.
- [ ] `GET https://nestra.asia/api/payment/health` returns `200 OK` JSON with `missingVars: []` and `appBaseUrlApproved: true`.
- [ ] Migration `014_payment_security_p0.sql` executed on live Supabase.
- [ ] `https://nestra.asia/api/payment/webhook` registered on payOS Dashboard (`WEBHOOK_VERIFIED`).
- [ ] Third-party rent/deposit/utility collection remains disabled (`THIRD_PARTY_FUNDS_DEFERRED`).
- [ ] Controlled test transaction & reconciliation verified (`TRANSACTION_TESTED`).
- [ ] Explicit owner sign-off to change `PAYMENT_MODE`, `REAL_PAYMENT_ENABLED`, and `COMMERCIAL_ENABLED`.
