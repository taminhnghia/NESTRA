# NESTRA (`3.1.0-beta.1`)

**Tổ ấm thông minh. Cuộc sống tốt hơn.** · *Smarter Homes. Better Living.*

NESTRA is a bilingual (VI/EN) Smart Rental Marketplace & Living Ecosystem built with React, TypeScript, Vite, and Tailwind CSS. Currently running in **Vercel Beta Stabilization Mode** (`APP_ENV=BETA`, `DATA_MODE=DEMO_LOCAL`, `COMMERCIAL_MODE=DISABLED`) with zero paid API keys or external database credentials required.

## Quick Commands
```bash
npm run dev       # Local development server (port 3000)
npm run lint      # TypeScript check (tsc --noEmit) — 0 errors
npm test          # 220 automated business rule tests
npm run test:e2e  # Playwright E2E Flows A–F (requires Chromium binary)
npm run build     # Production build -> dist/ (entry 408.39 kB, gzip 107.07 kB)
```

## Key Release Docs (`3.1.0-beta.1` / `V3.2 RC`)
- `V32_RELEASE_CHECKLIST.md` — honest release gate & status flags
- `CI_FAILURE_ANALYSIS.md` — root cause of CI failure & fix steps
- `FEATURE_COMPLETION_MATRIX.md` — honest feature audit matrix
- `DATA_PRIVACY_TEST_REPORT.md` — recursive allowlist & privacy verification
- `CONNECTED_BETA_SETUP.md` — `DEMO_LOCAL` vs `CONNECTED_BETA` contract
- `RENTAL_JOURNEY_MATRIX.md` — Universal Rental Journey & mutation audit
- `NESTRA_PRO_INTEGRATION_CONTRACT.md` — Bridge 2.0 (`v3.2.0` `MOCK_SUCCESS`)
- `TEST_REPORT.md` & `BROWSER_TEST_REPORT.md` — unit (`220/220`) & E2E status (`BLOCKED`)
- `CHANGELOG.md` — release history

## Operating Policy (Beta)
- `APP_ENV = BETA`
- `DATA_MODE = DEMO_LOCAL`
- `AUTH_MODE = DEMO` (cold start = Guest/Seeker `usr-seeker-1`)
- `PAYMENT_MODE = SANDBOX`
- `AI_MODE = LOCAL`
- `MAP_MODE = LEAFLET`
- `COMMERCIAL_MODE = DISABLED`
