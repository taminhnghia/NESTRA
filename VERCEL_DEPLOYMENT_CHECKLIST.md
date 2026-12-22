# NESTRA — Vercel Deployment Checklist (Mega 17)

- **Official Domain**: `https://nestra.asia`
- **Fallback Domain**: `https://nestra-jet-eight.vercel.app`
- **Node Runtime**: `22.x` (`package.json` `engines.node`)
- **Package Manager**: `bun@1.4.5`
- **Live Probe Status**: `NOT_TESTED` (no Vercel CLI or external network access in sandbox)

## Pre-Deploy Verification
- [x] `tsc --noEmit` passes (`0` errors).
- [x] `tsc --module NodeNext` passes on `api/health.ts` & `api/payment/*.ts` (`0` errors).
- [x] `api/health.ts` has zero imports; `api/payment/health.ts` imports only `paymentEnv.js` and `paymentLogger.js`.
- [x] MapLibre worker uses bundled `?url` import + `setWorkerUrl` + `optimizeDeps.exclude: ['maplibre-gl']`.
- [x] All relative imports inside `api/payment/*.ts` use explicit `.js` extensions.

## Post-Deploy Checks (Owner Action)
- [ ] Confirm `APP_BASE_URL=https://nestra.asia` and `SUPABASE_SECRET_KEY` are configured in Vercel Production.
- [ ] Keep `VITE_DATA_MODE=DEMO_LOCAL`, `PAYMENT_MODE=DISABLED`, `REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false` until Gates B/C/D are signed off.
- [ ] Probe `https://nestra.asia/api/health` → expect HTTP `200` `{ service: "NESTRA", status: "OK" }`.
- [ ] Probe `https://nestra.asia/api/payment/health` → expect HTTP `200` JSON with zero secrets.
- [ ] Confirm `/ban-do` renders map tiles without CSP or worker console errors in real browsers.
