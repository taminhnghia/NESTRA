# NESTRA (`3.0.0-beta.1`)

**Tổ ấm thông minh. Cuộc sống tốt hơn.** · *Smarter Homes. Better Living.*

NESTRA is a bilingual (VI/EN) Smart Rental Marketplace & Living Ecosystem built with React, TypeScript, Vite, and Tailwind CSS. Currently running in **Vercel Beta Stabilization Mode** (`APP_ENV=BETA`, `DATA_MODE=DEMO_LOCAL`, `COMMERCIAL_MODE=DISABLED`) with zero paid API keys or external database credentials required.

## Quick Commands
```bash
npm run dev       # Local development server (port 3000)
npm run lint      # TypeScript check (tsc --noEmit) — 0 errors
npm test          # 200 automated business rule tests
npm run build     # Production build -> dist/ (entry 494.60 kB)
```

## Key Release Docs (`3.0.0-beta.1`)
- `V3_RELEASE_CHECKLIST.md` — release acceptance gates & honest status flags
- `FEATURE_MATRIX.md` — full 11-column feature audit matrix
- `TEST_REPORT.md` — automated test & benchmark report (200/200 PASS)
- `BROWSER_TEST_REPORT.md` — Playwright E2E suite status (`BLOCKED` in container without Chromium)
- `ROUTE_COVERAGE.md` — 18 static + 6 dynamic verified routes
- `ROLE_PERMISSION_MATRIX.md` — RBAC & privacy rules
- `BETA_LIMITATIONS.md` — honest `DEMO_LOCAL` boundaries
- `CHANGELOG.md` & `DEVELOPMENT_PROGRESS.md` — release history & progress
- `VERCEL_BETA_CHECKLIST.md` — Vercel Beta deployment validation
- `KNOWN_ISSUES.md` — P0–P3 issue tracker

## Operating Policy (Beta)
- `APP_ENV = BETA`
- `DATA_MODE = DEMO_LOCAL`
- `AUTH_MODE = DEMO` (cold start = Guest/Seeker `usr-seeker-1`)
- `PAYMENT_MODE = SANDBOX`
- `AI_MODE = LOCAL`
- `MAP_MODE = LEAFLET`
- `COMMERCIAL_MODE = DISABLED`
