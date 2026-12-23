# NESTRA — Owner Actions (Consolidated Checklist)

> Bản hướng dẫn chi tiết đầy đủ bằng tiếng Việt: xem **`CONNECTED_BETA_SETUP_GUIDE_VI.md`**.

## 1. Required Before Bumping `3.1.0-beta.1` → `3.2.0-beta.1`
1. ~~**Second consecutive external GitHub Actions CI run**~~ — **VERIFIED_PASS** (`51332449165` on `cadd8acbb4` + `51337920860` on `fecac25416`).
2. ~~**Automated live HTTP/API/header/asset/SEO checks on both domains**~~ — **VERIFIED_PASS** (`dpl_DY85oWT6avAz48BKgSv8qHPpGnor`: `/api/health` 200, `/api/payment/health` 200 `DISABLED`, 14 routes 200, JS/CSS hash parity, `/assets/aistudio/` 404, `robots.txt` `Disallow: /`, `noindex, nofollow`, live bundle `3.1.0-beta.1`).
3. **Quick interactive real-browser pass** on `https://nestra.asia/` and `https://nestra-jet-eight.vercel.app/`: check browser console errors, auth callback URL cleanup, session restore, and logout.
4. **Sync version bump** across `package.json`, `src/config/releasePolicy.json`, `src/config/brand.ts`, and `server.ts` after confirming item 3.

## 2. Supabase & Google OAuth (When Ready for Connected Beta)
- Current live `/api/payment/health` reports `serverSupabaseStatus: "NOT_CONFIGURED"` (`missing: ["SUPABASE_SECRET_KEY"]`) and `payosConfigStatus: "CONFIG_PRESENT"` (keys present on Vercel, safely `DISABLED`).
- Follow **`CONNECTED_BETA_SETUP_GUIDE_VI.md`** sections B and C (never reset a production DB, never seed fake users into live DB, never place `SUPABASE_SECRET_KEY`, `DATABASE_URL`, or Google Client Secret in `VITE_*` / GitHub / frontend bundles).
- Test live Google OAuth PKCE on both domains (sign-in, callback URL cleanup, default `'seeker'` role, session restore, logout).

## 3. Keep Disabled Until Launch Approval
- `PAYMENT_MODE=DISABLED`, `REAL_PAYMENT_ENABLED=false`
- `COMMERCIAL_ENABLED=false`, `VITE_COMMERCIAL_MODE=DISABLED`
- `VITE_ALLOW_INDEXING=false`
- `VITE_NESTRA_PRO_MODE=MOCK` (never modify `NESTRA-Pro`; never enable biometrics, fingerprint templates, smart-lock credentials, private cameras, or auto-lock on debt)
