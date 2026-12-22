# NESTRA (`3.1.0-beta.1`)

**Tổ ấm thông minh. Cuộc sống tốt hơn.** · *Smarter Homes. Better Living.*

NESTRA is a bilingual (VI/EN) Smart Rental Marketplace & Living Ecosystem built with React, TypeScript, Vite, and Tailwind CSS. Currently running in **Vercel Beta Stabilization Mode** (`APP_ENV=BETA`, `DATA_MODE=DEMO_LOCAL`, `COMMERCIAL_MODE=DISABLED`) with zero paid API keys or external database credentials required.

## Quick Commands
```bash
npm run dev       # Local development server (port 3000)
npm run lint      # TypeScript check (tsc --noEmit) — 0 errors
npm test          # 210 automated business rule tests
npm run test:e2e  # Playwright E2E Flows A–F (requires Chromium binary)
npm run build     # Production build -> dist/ (entry 408.10 kB, gzip 106.99 kB)
```

## Key Release Docs (`3.1.0-beta.1`)
- `V31_RELEASE_CHECKLIST.md` — release acceptance gates & honest status flags
- `NESTRA_PRO_INTEGRATION_CONTRACT.md` — v3.1.0 decoupled integration contract (`MOCK`)
- `COMMERCIAL_FEATURE_FLAGS.md` — 10 future monetization flags (all `false` in Beta)
- `DATA_OWNERSHIP_MATRIX.md` — data ownership & isolation rules
- `TEST_REPORT.md` — automated test & benchmark report (210/210 PASS)
- `BROWSER_TEST_REPORT.md` — Playwright E2E suite status (`BLOCKED` in container without Chromium)
- `CHANGELOG.md` — release history
- `ROUTE_COVERAGE.md`, `ROLE_PERMISSION_MATRIX.md`, `BETA_LIMITATIONS.md`, `VERCEL_BETA_CHECKLIST.md`, `KNOWN_ISSUES.md`

## Operating Policy (Beta)
- `APP_ENV = BETA`
- `DATA_MODE = DEMO_LOCAL`
- `AUTH_MODE = DEMO` (cold start = Guest/Seeker `usr-seeker-1`)
- `PAYMENT_MODE = SANDBOX`
- `AI_MODE = LOCAL`
- `MAP_MODE = LEAFLET`
- `COMMERCIAL_MODE = DISABLED`
