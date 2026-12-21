# VERCEL_BETA_CHECKLIST.md

- **Version**: `3.0.0-beta.1`
- **Date**: `2026-12-21`
- **Deployment URL**: `https://nestra-jet-eight.vercel.app/`
- **Repository**: `https://github.com/taminhnghia/NESTRA.git`

## Build & Config
- [x] `npm run lint` (`tsc --noEmit`): 0 errors
- [x] `npm test`: 200 / 200 PASS
- [x] `npm run build` → `dist` output (`1.95s`, entry `494.60 kB` < `500 kB`)
- [x] Zero third-party credentials required (`APP_ENV=BETA`, `DATA_MODE=DEMO_LOCAL`, `COMMERCIAL_MODE=DISABLED`)
- [x] SPA fallback configured in `vercel.json`
- [x] `/sw.js` served `no-cache, no-store, must-revalidate`, cache key `v3.0.0-beta.1`
- [x] `noindex` active (`ALLOW_INDEXING=false`)
- [x] Public build metadata visible in Footer & Admin header (`version`, `commitSha`, `dataMode`)
- [ ] Run Playwright E2E against Preview URL (`tests/e2e/nestra-beta.spec.ts`)
- [ ] Confirm live Vercel deployment matches latest GitHub push
