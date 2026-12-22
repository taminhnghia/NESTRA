# Commercial Activation Checklist (DISABLED IN BETA)

All monetization switches in `src/config/commercialFlags.ts` are currently **`false`** (`COMMERCIAL_MODE=DISABLED`, `ALLOW_INDEXING=false`).

## Prerequisites Before Enabling Any Commercial Feature
- [ ] V3.2 Stable Gate passed (CI + Browser E2E + Vercel live verification).
- [ ] `CONNECTED_BETA` verified with `POSTGRES_DRIZZLE_WITH_FIREBASE_AUTH` (`INTEGRATION_VERIFIED`).
- [ ] Legal review for electronic contracts, privacy policy, and Vietnam PDPL (Nghị định 13/2023) compliance.
- [ ] Payment gateway sandbox & webhook HMAC signature verification (server-side secrets only).
- [ ] Dedicated commercial domain, DNS, SEO indexing opt-in (`ALLOW_INDEXING=true`), and rollback runbook.
- [ ] Explicit owner sign-off to flip individual flags one at a time.
