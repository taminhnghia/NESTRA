# NESTRA — Release Gate Evidence Matrix (Mega 19)

- **Version**: `3.1.0-beta.1` (Version bump **held** until mandatory live gates pass)
- **Commercial Mode**: `DISABLED` · **Payment Mode**: `DISABLED` · **NESTRA Pro**: `MOCK` · **SEO Indexing**: `DISABLED`

| Requirement | Gate | Classification | Evidence / Reason |
|---|---|---|---|
| TypeScript app compile (`tsc --noEmit`) | V3.2 | `PASS` | `lint_applet` exited `0` (0 errors) |
| Vercel serverless NodeNext compile (`api/`) | V3.2 | `PASS` | `API_TSC_OK` (exit `0`) |
| Unit & security regression suite | V3.2 | `PASS` | `npx tsx tests/businessRules.test.ts` → `ALL 310 TESTS PASSED` (exit `0`) |
| Production build (`vite build`) | V3.2 | `PASS` | `compile_applet` succeeded; `dist/sw.js` stamped; `dist/assets/aistudio` absent |
| Server-only secret scan on `dist/` | V3.2 | `PASS` | 0 matches for `sb_secret_[A-Za-z0-9_-]{12,}`, private keys, or `sk_live_` |
| Frozen Bun lockfile check | V3.2 | `PASS` | `bun install --frozen-lockfile --dry-run` exited `0` |
| Dependency advisory audit (`bun audit`) | V3.2 | `PARTIAL` | 1 moderate advisory (`esbuild <=0.24.2` nested under `drizzle-kit`); `vite`/`tsx` patched |
| Payment evidence hardening (Batch 14) | Gate C | `PASS` | Unit test `#309` verifies future-date, malformed, deployment-mismatch, chronology, and missing `PAYOS_CONTROLLED_TX_REF` rejection |
| SW privacy & logout cache cleanup (Batch 15) | V3.2 | `PASS` | Private route bypass + `CLEAR_RUNTIME_CACHE` verified by unit test `#310` |
| Migration `015` & `NESTRA_MASTER_INIT.sql` sync | V3.3 | `PASS` | Verified byte-identically appended; zero `DROP TABLE` / `TRUNCATE TABLE` |
| GitHub Actions live CI run | V3.2 | `NOT_TESTED` | No `.git` dir or GitHub API access in sandbox |
| Playwright E2E (Desktop / Tablet / Mobile) | V3.2 | `BLOCKED` | No Chromium binary in sandbox; CI configured for 3 viewports |
| Live Vercel `/api/health` & `/api/payment/health` | V3.2 | `NOT_TESTED` | No external network probe access in sandbox |
| Core Web Vitals (LCP, CLS, INP) | V3.2 | `NOT_TESTED` | Requires real browser Lighthouse run |
| Live Supabase migrations (`001`–`015`) | V3.3 | `NOT_CONFIGURED` | Owner execution pending in Supabase SQL Editor |
| Live Auth redirects & email/OAuth flows | V3.3 | `NOT_TESTED` | Owner configuration pending in Supabase Auth URL settings |
| Live 6-role multi-user & RLS isolation | V3.3 | `NOT_TESTED` | Requires 2+ real Supabase accounts |
| Live payOS webhook sample (`200 SAMPLE_VERIFIED`) | Gate C | `NOT_TESTED` | Requires payOS dashboard registration |
| Live controlled low-value transaction | Gate C | `NOT_TESTED` | Requires owner authorization + `PAYOS_CONTROLLED_TX_REF` |
| Commercial production sign-off & legal review | Gate D | `BLOCKED` | Explicitly disabled by default until Gates A–C pass |

## Promotion Decision
- **Promote to V3.2 Stable Beta**: **HOLD** (awaiting live GitHub Actions CI, Playwright E2E on desktop/tablet/mobile, and live Vercel health probes).
- **Certify V3.3 Connected Beta**: **HOLD** (awaiting live Supabase migrations through `015`, Auth redirect setup, and multi-user RLS tests).
- **Enable Commercial / Live Payments**: **BLOCKED**.
