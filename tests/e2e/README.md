# NESTRA V3.0.0-beta.1 — Browser E2E Suite

Status in current container: **BLOCKED** (no Playwright/Chromium binary installed in this environment).
Do NOT mark these browser tests as PASS until executed in an environment with Playwright + Chromium installed.

## How to run locally or in CI

```bash
npm install -D @playwright/test
npx playwright install chromium
npm run build
npx vite preview --port 4173 &
E2E_BASE_URL=http://127.0.0.1:4173 npx playwright test tests/e2e/
```

## Covered Specs (`nestra-beta.spec.ts`)
- Homepage, Search, Map, Listing Detail, Building Explorer (40-room check)
- Favorites, Compare, Booking, Multi-room Tour (101/201/301), Offer, Chat
- Roommates, Group Rental (permissions & member removal), Landlord, Broker, Living Services
- Safe async Backup/Restore, Routing (18 static + 6 dynamic), Mobile viewports (360×800, 390×844, 430×932, 768×1024, 1366×768, 1440×900), Service Worker safe update lifecycle
