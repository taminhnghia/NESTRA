# BETA_LIMITATIONS.md

- **Version**: `3.0.0-beta.1`
- **Date**: `2026-12-21`
- **Operating Mode**: `APP_ENV=BETA` · `DATA_MODE=DEMO_LOCAL` · `COMMERCIAL_MODE=DISABLED`

## Honest Limitations in Vercel Beta
1. **Local Persistence Only**: All user records, listings, tours, groups, offers, messages, and support tickets persist in the visitor's browser (`IndexedDB` / `localStorage`). Data does not sync across devices.
2. **Demo Auth Switcher**: Account switching simulates roles for testing; real Firebase Auth / JWT requires external credentials before commercial launch.
3. **No Real Payments or Payouts**: All checkout, deposit, and broker commission flows run in `SANDBOX` mode with simulation labels. Zero real money moves.
4. **Heuristic Distance & Commute**: Straight-line Haversine distance estimates are used instead of live turn-by-turn routing APIs (Google Maps/OSRM).
5. **Local AI Matching**: Natural-language search parsing runs locally without Gemini API charges.
6. **Support Tickets & Feedback**: Stored locally (`LOCAL_ONLY_DEMO`); export sanitized JSON/CSV from `/ho-tro` to share feedback externally.
7. **Placeholder Contact Metadata**: `demo-support@nestra.local` and in-app Beta support replace unconfirmed hotline/email values.
8. **Browser E2E Not Executed in Container**: Playwright suite is prepared at `tests/e2e/nestra-beta.spec.ts` and requires a Chromium runtime to execute.
9. **Indexing Disabled**: `ALLOW_INDEXING=false` (`noindex`) remains active during Beta.
