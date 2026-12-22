# NESTRA (`3.1.0-beta.1`)

**Tổ ấm thông minh. Cuộc sống tốt hơn.** · *Smarter Homes. Better Living.*

NESTRA is a bilingual (VI/EN) Smart Rental Marketplace & Living Ecosystem built with React, TypeScript, Vite, and Tailwind CSS. Currently running in **Vercel Beta Stabilization Mode** (`APP_ENV=BETA`, `DATA_MODE=DEMO_LOCAL`, `COMMERCIAL_MODE=DISABLED`) with zero paid API keys or external database credentials required.

- **Official Domain**: `https://nestra.asia`
- **Fallback Deployment**: `https://nestra-jet-eight.vercel.app`

## Quick Commands
```bash
npm run dev       # Local development server (port 3000)
npm run lint      # TypeScript check (tsc --noEmit) — 0 errors
npm test          # Automated unit & security regression tests
npm run test:e2e  # Playwright E2E Flows A–F (requires Chromium binary)
npm run build     # Production build -> dist/
```

## Key Docs (`3.1.0-beta.1` / Mega Prompt 14)
- `DOMAIN_ACTIVATION_REPORT.md` — official domain `https://nestra.asia` & fallback notes
- `SUPABASE_SETUP.md` & `SUPABASE_MIGRATION_CHECKLIST.md` — migrations `001`→`014` & `NESTRA_MASTER_INIT.sql`
- `SUPABASE_SECURITY_AUDIT.md` — RLS & privilege-escalation audit
- `PAYOS_SETUP.md` — payOS webhook & Vercel Serverless setup
- `PAYMENT_SECURITY_REPORT.md` & `PAYMENT_WEBHOOK_TEST_REPORT.md` — P0 atomic webhook hardening
- `CONNECTED_BETA_ACCEPTANCE.md` — 5-account multi-user acceptance plan
- `NESTRA_RELEASE_STATUS.md` — honest release gate & blockers
- `PRODUCTION_ACTIVATION.md` — progressive activation matrix

## Operating Policy (Beta)
- `APP_ENV = BETA`
- `DATA_MODE = DEMO_LOCAL` (default; explicit `CONNECTED_SUPABASE` required to connect)
- `AUTH_MODE = DEMO` (`SUPABASE_AUTH` when connected)
- `PAYMENT_MODE = DISABLED` (`REAL_PAYMENT_ENABLED=false`)
- `AI_MODE = LOCAL`
- `MAP_MODE = LEAFLET`
- `COMMERCIAL_MODE = DISABLED`
