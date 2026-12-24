# NESTRA V3.2 — Vercel Environment Matrix (`NESTRA-DEMO` & `NESTRA-OFFICIAL`)

> **Verification note**: Separate Vercel projects (`NESTRA-DEMO`, `NESTRA-OFFICIAL`) and DNS records for `demo.nestra.asia` have **NOT** been created automatically from this sandbox. Create them manually in Vercel Dashboard + DNS provider using this exact matrix.

## Project Settings
- **Repository**: `https://github.com/taminhnghia/NESTRA.git`
- **Production Branch**: `main`
- **Root Directory**: **`demo`** for `NESTRA-DEMO` | **`/`** *(repository root)* for `NESTRA-OFFICIAL`
- **Framework Preset**: Vite
- **Node.js Version**: `22.x` (`engines.node`)
- **Install Command**: `bun install --frozen-lockfile`
- **Build Command**: `bun run build`
- **Output Directory**: `dist`

## Environment Variable Matrix

| Variable | Scope | `NESTRA-DEMO` (`demo.nestra.asia`) | `NESTRA-OFFICIAL` (`nestra.asia`) |
|---|---|---|---|
| `VITE_DEPLOYMENT_PROFILE` | Browser/Build | `DEMO` | `OFFICIAL` |
| `DEPLOYMENT_PROFILE` | Server | `DEMO` | `OFFICIAL` |
| `VITE_DATA_MODE` | Browser/Build | `DEMO_LOCAL` | `CONNECTED_SUPABASE` |
| `VITE_APP_ENV` | Browser/Build | `BETA` | `BETA` *(change to `PRODUCTION` only on launch)* |
| `VITE_COMMERCIAL_MODE` | Browser/Build | `DISABLED` | `DISABLED` *(gated)* |
| `VITE_PAYMENT_MODE` | Browser/Build | `DISABLED` | `DISABLED` *(gated)* |
| `VITE_ALLOW_INDEXING` | Browser/Build | `false` | `false` *(gated)* |
| `VITE_MAP_PROVIDER` | Browser/Build | `OPENFREEMAP` | `OPENFREEMAP` |
| `APP_URL` / `APP_BASE_URL` | Server | `https://demo.nestra.asia` | `https://nestra.asia` |
| `VITE_SUPABASE_URL` | Browser/Build | *(leave empty)* | `<your-supabase-project-url>` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Browser/Build | *(leave empty)* | `<your-publishable-anon-key>` |
| `VITE_TURNSTILE_SITE_KEY` | Browser/Build | *(leave empty — **never set**)* | `<optional-cloudflare-turnstile-site-key>` *(enforces CAPTCHA widget when set)* |
| `VITE_GOOGLE_CLIENT_ID` | Browser/Build | *(leave empty — **never set**)* | `<optional-google-web-client-id>` *(public ID only for Google One Tap; **NEVER** set Client Secret)* |
| `SUPABASE_SECRET_KEY` | **Server ONLY** | **NEVER SET** | `<server-secret-key>` *(missing on current live)* |
| `DATABASE_URL` | **Server ONLY** | **NEVER SET** | `<pooler-or-direct-postgres-url>` |
| `RESEND_API_KEY` | **Server ONLY** | **NEVER SET** | `<resend-sending-only-api-key>` |
| `RESEND_FROM_EMAIL` | **Server ONLY** | **NEVER SET** | `no-reply@nestra.asia` *(verified domain)* |
| `SENTRY_DSN` | **Server ONLY** | **NEVER SET** | `<optional-server-monitoring-dsn>` |
| `REAL_DATABASE_ENABLED` | Server | `false` | `false` → `true` after DB check |
| `REAL_AUTH_ENABLED` | Server | `false` | `false` → `true` after OAuth check |
| `REAL_STORAGE_ENABLED` | Server | `false` | `false` → `true` after bucket check |
| `REAL_CHAT_ENABLED` | Server | `false` | `false` → `true` after realtime check |
| `REAL_PAYMENT_ENABLED` | Server | **`false`** (hard-locked) | `false` *(until 6-stage evidence)* |
| `COMMERCIAL_ENABLED` | Server | **`false`** (hard-locked) | `false` *(until owner sign-off)* |
| `PAYMENT_MODE` | Server | **`DISABLED`** (hard-locked) | `DISABLED` *(until owner sign-off)* |
| `PAYOS_CLIENT_ID` / `PAYOS_API_KEY` / `PAYOS_CHECKSUM_KEY` | **Server ONLY** | **DO NOT SET** | Keep unset or disabled until approval |
| `VITE_NESTRA_PRO_MODE` | Browser/Build | `MOCK` | `MOCK` |

## `/demo` Freeze Policy
- Standalone `/demo` is **FROZEN** at baseline `b4b0aa672e4b1a2956da525c53d07ed250eda350` via `demo/DEMO_FROZEN.json`.
- Do **not** propagate new `OFFICIAL` auth, Turnstile CAPTCHA, or commercial changes into `/demo`. `scripts/sync-demo-from-root.sh` refuses to overwrite `/demo` unless `--allow-unfreeze` is explicitly passed.

## DNS Configuration
- `nestra.asia` / `www.nestra.asia` → attached to `NESTRA-OFFICIAL` (existing production DNS).
- `demo.nestra.asia` → `CNAME` record pointing to Vercel target shown when adding domain in `NESTRA-DEMO`.

## Rollback Instructions
1. **Vercel Instant Rollback**: Vercel Dashboard → Project (`NESTRA-DEMO` or `NESTRA-OFFICIAL`) → **Deployments** → select prior verified deployment → **Promote to Production** / **Rollback**.
2. **Code Rollback**: Revert commit on `main`, wait for all 5 CI jobs, then confirm `/api/health` and `/api/payment/health`.
3. **Database Rollback Safety**: Migrations `001`–`021` are strictly additive/non-destructive (`IF NOT EXISTS`, `ON CONFLICT DO NOTHING`). Never run `DROP TABLE` or `TRUNCATE` on `OFFICIAL`. See `OWNER_ACTIONS.md` (12-step sequence), `BACKUP_AND_RECOVERY.md`, and `ROLLBACK_RUNBOOK.md` for full procedures.
