# NESTRA — Owner Actions (Consolidated Checklist)

> Bản hướng dẫn chi tiết đầy đủ bằng tiếng Việt: xem **`CONNECTED_BETA_SETUP_GUIDE_VI.md`**.

## 1. Required Before Bumping `3.1.0-beta.1` → `3.2.0-beta.1`
1. **Run a second consecutive external GitHub Actions CI run** on the same release candidate (`main`) and confirm `QUALITY_CHECK`, `BUILD_CHECK`, and `BROWSER_E2E` (`147/147`, `0` failed, `0` flaky) all **PASS**.
2. **Verify both live deployed domains** (`https://nestra.asia/` and `https://nestra-jet-eight.vercel.app/`):
   - Public routes (`/`, `/ban-do`, `/hanh-trinh-thue`, `/nhom-tim-nha`, `/auth/callback`, `/owner/dashboard`, `/host`, `/admin`), static assets, responsive nav, and browser console errors.
   - `/api/health` (`200 OK`, `status: "OK"`), `/api/payment/health` (`200 OK`, safe `DISABLED`), `/robots.txt` (`Disallow: /`), and `<meta name="robots" content="noindex, nofollow" />`.
3. **Sync version bump** across `package.json`, `src/config/releasePolicy.json`, `src/config/brand.ts`, and `server.ts` only after items 1–2 pass.

## 2. Supabase & Google OAuth (When Ready for Connected Beta)
- Follow **`CONNECTED_BETA_SETUP_GUIDE_VI.md`** sections B and C (never reset a production DB, never seed fake users into live DB, never place `SUPABASE_SECRET_KEY`, `DATABASE_URL`, or Google Client Secret in `VITE_*` / GitHub / frontend bundles).
- Test live Google OAuth PKCE on both domains (sign-in, callback URL cleanup, default `'seeker'` role, session restore, logout).

## 3. Keep Disabled Until Launch Approval
- `PAYMENT_MODE=DISABLED`, `REAL_PAYMENT_ENABLED=false`
- `COMMERCIAL_ENABLED=false`, `VITE_COMMERCIAL_MODE=DISABLED`
- `VITE_ALLOW_INDEXING=false`
- `VITE_NESTRA_PRO_MODE=MOCK` (never modify `NESTRA-Pro`; never enable biometrics, fingerprint templates, smart-lock credentials, private cameras, or auto-lock on debt)
