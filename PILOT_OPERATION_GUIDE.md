# Pilot Operation Guide (NESTRA Beta)

1. **Pre-Pilot Check**: Confirm GitHub CI (`QUALITY_CHECK`, `BUILD_CHECK`, `BROWSER_E2E`) passes and `vercel.json` builds with `bun install --frozen-lockfile`.
2. **Mode Verification**:
   - Use `DEMO_LOCAL` exclusively for `DEMO_USER` and `INTERNAL_TESTER` cohorts with synthetic/demo data.
   - Never invite real users to enter personal documents, CCCD, passwords, or payment details into `DEMO_LOCAL`.
3. **Connected Pilot Gate**: Only onboard `INVITED_PILOT_USER` after `connectedBetaConfig` reaches `DATABASE_VERIFIED` on a provisioned PostgreSQL + Firebase Auth backend.
4. **Incident Handling**: If a `SESSION_ONLY` warning appears on drafts, advise users not to close the tab until storage recovers (`flushSessionDraftsToStorage`).
5. **Analytics Hygiene**: Keep `DEMO_LOCAL_EVENTS` separated from `CONNECTED_EVENTS` when reviewing funnel rates.
