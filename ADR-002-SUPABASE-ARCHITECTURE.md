# ADR-002: Vercel-First + Supabase Connected Beta Architecture

- **Status**: Accepted (Mega Prompt 12)
- **Decision**: **`VERCEL_WITH_SUPABASE_POSTGRES_AUTH`**
- **Supersedes (for new connected deployments)**: ADR-001 (`POSTGRES_DRIZZLE_WITH_FIREBASE_AUTH`). Legacy ADR-001 validators remain preserved for backward-compatibility tests.

## Architecture Policy
1. **Primary Hosting & Serverless**: Vercel Hosting + CDN + Node.js Serverless Functions (`api/payment/*.ts`). No VPS, Docker server, Redis, or persistent Express process required.
2. **Connected Backend**: Supabase (PostgreSQL + RLS, Supabase Auth, Supabase Storage, Supabase Realtime).
3. **Zero Dual Competing Databases**: `DEMO_LOCAL` runs strictly in browser IndexedDB/localStorage for testing/demo; `CONNECTED_SUPABASE` uses Supabase PostgreSQL exclusively. Never silently falls back to demo data when connected mode fails.
4. **Future Payment Provider**: payOS (`@payos/node` v2) via Vercel serverless endpoints with HMAC-SHA256 webhook verification, integer VND server-side pricing, and idempotency. Remains **`DISABLED`** until commercial readiness gates pass.
5. **Security Boundaries**:
   - Browser bundle receives ONLY `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
   - `SUPABASE_SECRET_KEY`, `DATABASE_URL`, `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, and `PAYOS_CHECKSUM_KEY` are strictly server-only.
   - All privileged roles require authorized server/database approval; user metadata is never trusted for authorization.
