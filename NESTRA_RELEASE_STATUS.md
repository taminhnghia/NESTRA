# NESTRA — Release Status & Honest Gate Report (Mega Prompt 14)

- **Version**: `3.1.0-beta.1` (NOT bumped — release gate not yet met)
- **Official Domain**: `https://nestra.asia`
- **Fallback Deployment**: `https://nestra-jet-eight.vercel.app`
- **Commercial Mode**: **`DISABLED`** (`COMMERCIAL_MODE=DISABLED`, `REAL_PAYMENT_ENABLED=false`, `PAYMENT_MODE=DISABLED`)
- **Data Mode Default**: **`DEMO_LOCAL`** (no auto-switch to `CONNECTED_SUPABASE` when API keys are present)
- **Auth Mode (Connected)**: **`SUPABASE_AUTH`** (bug fixed from `'FIREBASE_JWT'` display)
- **NESTRA Pro Integration**: **`MOCK`** (no biometrics, cameras, lock codes, or auto-lock on debt; NESTRA Pro repository untouched)

## 1. Honest Milestone Status
| Area | Status | Notes |
|---|---|---|
| Official domain configuration (`https://nestra.asia`) | `SOURCE_IMPLEMENTED` | Updated `brand.ts`, `index.html`, `robots.txt`, `seo.ts`, Auth redirects, payOS URLs, Admin Center, docs. |
| Live domain probe (`https://nestra.asia`) | `LIVE_DOMAIN_NOT_TESTED` | No live external network probe access in sandbox. |
| Supabase SQL migrations (`001`→`014` + `NESTRA_MASTER_INIT.sql`) | `PENDING_OWNER_EXECUTION` | Audited statically: 0 `DROP TABLE`, 0 `TRUNCATE TABLE`, all `SECURITY DEFINER` set `search_path = public`. |
| Auth callback & reset routes (`/auth/callback`, `/auth/reset-password`) | `SOURCE_IMPLEMENTED` | PKCE exchange & password reset form with zero demo fallback. |
| Connected repository & capability matrix | `SOURCE_IMPLEMENTED` | Expanded methods; dry-run migration preview blocks demo users & demo payments. |
| P0 Payment webhook hardening (`014` + `api/payment/*`) | `SOURCE_IMPLEMENTED` | HMAC verified first, `payment_webhook_security_logs`, atomic `nestra_process_payos_webhook`, minimized payload, strict DB error handling (`500`). |
| payOS live webhook verification | `PENDING_DEPLOYMENT` | Requires deploy + `APP_BASE_URL=https://nestra.asia` + `SUPABASE_SECRET_KEY`. |
| Real payment / commercial activation | `DISABLED` | Requires explicit owner approval after legal/provider review. |
| GitHub Actions CI run | `CI_RESULT_UNVERIFIED` | Sandbox has no `.git` directory or GitHub API access. |
| Chromium Playwright E2E | `BROWSER_E2E=BLOCKED` | No Chromium binary available in sandbox. |
| Design System 2.0, Motion System & Hero/Search (Mega 15) | `SOURCE_IMPLEMENTED` | Forest Green `#123D35`, Emerald `#20A47B`, Champagne `#D5B47C`, Warm Ivory `#F7F6F2`, 10 motion primitives, 2-slide architectural hero, keyboard autocomplete, removable chips, 4-card Lifestyle Showcase. See `UI_UX_AUDIT_REPORT.md`. |
| Smart Map 2.0 & P0 Gray Basemap Fix (Mega 15A) | `SOURCE_IMPLEMENTED` | OpenFreeMap + MapLibre GL JS primary (`vendor-maplibre`) + Leaflet OSM fallback (`vendor-leaflet`, no `{s}`), GeoJSON clustering, `ResizeObserver`, Nominatim non-autocomplete, CSP headers. Visual tile screenshot: `BROWSER_E2E=BLOCKED`. See `NESTRA_MAP_ARCHITECTURE.md`. |
| Unit & security regression tests | `UPDATED_BELOW` | Run `bun run test:unit` (covers Mega 14 `#284`–`#290` and Mega 15/15A `#291`–`#296`). |

## 2. Immediate Owner Actions (Do NOT Share Secrets)
1. Add `APP_BASE_URL=https://nestra.asia` and `SUPABASE_SECRET_KEY` to Vercel Production environment variables.
2. Execute `supabase/NESTRA_MASTER_INIT.sql` (fresh DB) or missing migrations up to `014_payment_security_p0.sql` (existing DB) in Supabase SQL Editor.
3. Configure Supabase Auth Site URL (`https://nestra.asia`) and Redirect URLs (`/auth/callback`, `/auth/reset-password` for both official & fallback origins).
4. After deploying, verify `GET https://nestra.asia/api/payment/health` returns JSON, then register `https://nestra.asia/api/payment/webhook` on payOS Dashboard.
5. Keep `REAL_PAYMENT_ENABLED=false` and `COMMERCIAL_ENABLED=false` until formal acceptance sign-off.
