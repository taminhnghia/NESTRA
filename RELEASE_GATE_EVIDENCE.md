# NESTRA — Release Gate Evidence Matrix (Mega 20)

- **Version**: `3.1.0-beta.1` (Version bump **held** until mandatory live CI `BROWSER_E2E` & owner gates pass)
- **Reviewed Baseline Commit**: `3082b918df4f5bf470d97c944d96335dccd8e58e` (GitHub Actions Run #14: `106` passed, `26` failed, `132` total executions)
- **Commercial Mode**: `DISABLED` · **Payment Mode**: `DISABLED` · **NESTRA Pro**: `MOCK` · **SEO Indexing**: `DISABLED`

| Requirement | Gate | Classification | Evidence / Reason |
|---|---|---|---|
| TypeScript app compile (`tsc --noEmit`) | V3.2 | `PASS` | `lint_applet` exited `0` (0 errors) after Mega 20 edits |
| Vercel serverless NodeNext compile (`api/`) | V3.2 | `PASS` | `API_TSC_OK` (exit `0`) |
| Unit & security regression suite | V3.2 | `PASS` | `npx tsx tests/businessRules.test.ts` → `ALL 312 TESTS PASSED` (includes `#311`–`#312`) |
| Production build (`vite build`) | V3.2 | `PASS` | `compile_applet` succeeded; `dist/sw.js` stamped; `dist/assets/aistudio` absent |
| Measured production bundle (`dist/assets/`) | V3.2 | `PASS` | 77 files · `6,138.2 KB` raw (`+14.8 KB` vs Mega 19) · `1,394.2 KB` gzip (`+3.2 KB` vs Mega 19) |
| Server-only secret scan on `dist/` | V3.2 | `PASS` | 0 matches for `sb_secret_[A-Za-z0-9_-]{12,}`, private keys, or `sk_live_` |
| Frozen Bun lockfile check | V3.2 | `PASS` | `bun install --frozen-lockfile --dry-run` exited `0` (Mega 19 baseline; `package.json`/`bun.lock` unchanged) |
| Dependency advisory audit (`bun audit`) | V3.2 | `PARTIAL` | 1 moderate advisory (`esbuild <=0.24.2` nested under CLI/dev `drizzle-kit@0.31.11`); not in client `dist/` |
| E2E footer version & backup filename alignment | V3.2 | `PASS` | `nestra-beta.spec.ts` checks `3.1.0-beta.1`; `AppStoreContext.tsx` uses dynamic ``BRAND.version`` |
| Mobile overflow & compact UI (12 iPhone Safari screenshots) | V3.2 | `PARTIAL` | Root-cause fixes (`min-w-0`, NestraAI `h-11 shrink-0`, single-line `no-scrollbar` strips, map notice reposition, Vietnamese lifestyle tags, slimmed header/bottom nav) verified by build/lint; real device/browser re-test pending |
| Run #14 CI artifact triage (`~981 MB`) | V3.2 | `BLOCKED` | No `.git` dir or GitHub API credentials in sandbox; artifact download inaccessible (`NOT_TESTED`) |
| GitHub Actions live CI run (post-Mega 20) | V3.2 | `NOT_TESTED` | Requires owner push to trigger CI (`144` configured Playwright executions across Desktop/Tablet/Mobile & 10 widths) |
| Playwright E2E (Desktop / Tablet / Mobile) | V3.2 | `BLOCKED` | No Chromium binary in sandbox; configured with `trace: 'on-first-retry'`, `video: 'off'`, `retention-days: 7` |
| Live Vercel `/api/health` & `/api/payment/health` | V3.2 | `NOT_TESTED` | No external network probe access in sandbox |
| Core Web Vitals (LCP, CLS, INP) | V3.2 | `NOT_TESTED` | Requires real browser Lighthouse run |
| Payment evidence hardening (Batch 14) | Gate C | `PASS` | Unit test `#309` verifies future-date, malformed, deployment-mismatch, chronology, and missing `PAYOS_CONTROLLED_TX_REF` rejection |
| SW privacy & logout cache cleanup (Batch 15) | V3.2 | `PASS` | Private route bypass + `CLEAR_RUNTIME_CACHE` verified by unit test `#310` |
| Migration `015` & `NESTRA_MASTER_INIT.sql` sync | V3.3 | `PASS` | Verified byte-identically appended; zero `DROP TABLE` / `TRUNCATE TABLE` |
| Live Supabase migrations (`001`–`015`) | V3.3 | `NOT_CONFIGURED` | Owner execution pending in Supabase SQL Editor |
| Live Auth redirects & email/OAuth flows | V3.3 | `NOT_TESTED` | Owner configuration pending in Supabase Auth URL settings |
| Live 6-role multi-user & RLS isolation | V3.3 | `NOT_TESTED` | Requires 2+ real Supabase accounts |
| Live payOS webhook sample (`200 SAMPLE_VERIFIED`) | Gate C | `NOT_TESTED` | Requires payOS dashboard registration |
| Live controlled low-value transaction | Gate C | `NOT_TESTED` | Requires owner authorization + `PAYOS_CONTROLLED_TX_REF` |
| Commercial production sign-off & legal review | Gate D | `BLOCKED` | Explicitly disabled by default until Gates A–C pass |

## Promotion Decision
- **Promote to V3.2 Stable Beta**: **HOLD** (awaiting fresh GitHub Actions CI run confirming `BROWSER_E2E` passes across 144 executions, live iPhone Safari check of compact mobile UI, and live Vercel health probes).
- **Certify V3.3 Connected Beta**: **HOLD** (awaiting live Supabase migrations through `015`, Auth redirect setup, and multi-user RLS tests).
- **Enable Commercial / Live Payments**: **BLOCKED**.
