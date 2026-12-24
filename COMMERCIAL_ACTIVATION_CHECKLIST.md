# Commercial Activation Checklist (DISABLED IN `3.1.0-beta.1`)

All monetization, real payment, and indexing switches remain **`false`** / **`DISABLED`** (`PAYMENT_MODE=DISABLED`, `REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false`, `VITE_ALLOW_INDEXING=false`, `VITE_NESTRA_PRO_MODE=MOCK`).

## Prerequisites Before Enabling Any Commercial Feature
- [ ] All 5 GitHub Actions CI jobs pass on the latest commit (`QUALITY_CHECK`, `BUILD_CHECK`, `QUALITY_AND_BUILD_DEMO`, `BROWSER_E2E`, `BROWSER_SMOKE_OFFICIAL`).
- [ ] `NESTRA-OFFICIAL` (`https://nestra.asia`) verified on **Supabase Auth (PKCE + Resend SMTP) + PostgreSQL RLS + Migrations `001`–`019`** (zero fake accounts, zero Firebase Auth in `OFFICIAL`).
- [ ] Separate `NESTRA-DEMO` (`https://demo.nestra.asia`) frozen at `demo/DEMO_FROZEN.json` and isolated from production credentials, emails, and payments.
- [ ] Legal review for electronic contracts, Terms of Service, Privacy Policy, and Vietnam PDPL (Nghị định 13/2023) compliance.
- [ ] PayOS 6-stage evidence gate verified (`PAYMENT_MODE=SANDBOX` first → webhook HMAC + idempotency + atomic RPC `014`/`015` → controlled transaction ref → owner sign-off before `LIVE`; server-side secrets only).
- [ ] Dedicated commercial launch approval, `VITE_ALLOW_INDEXING=true` opt-in on `OFFICIAL` only (`DEMO` stays `noindex` forever), and verified `ROLLBACK_RUNBOOK.md`.
- [ ] Explicit owner sign-off to flip individual flags one at a time.
