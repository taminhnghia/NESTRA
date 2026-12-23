# NESTRA — Owner Actions (Consolidated Checklist)

Only actions that **cannot** be performed inside this sandbox environment are listed below.

## 1. Required to Certify Stable Beta (Gate A)
1. **Push this Mega 21.1 commit** to `https://github.com/taminhnghia/NESTRA.git` (`main`).
2. **Verify two consecutive clean GitHub Actions CI runs** (`QUALITY_CHECK`, `BUILD_CHECK`, `BROWSER_E2E` all **PASS**, `0` failed, `0` flaky, `0` skipped, **`318/318`** unit tests, **`147`** browser executions).
   - If any viewport overflows, download the `playwright-report` artifact and inspect `test-results/overflow-diagnostics.json`.
3. **Verify both live Vercel domains** using exact commands:
   ```bash
   curl -fsS https://nestra.asia/api/health
   curl -fsS https://nestra.asia/api/payment/health
   curl -fsS https://nestra-jet-eight.vercel.app/api/health
   curl -fsS https://nestra-jet-eight.vercel.app/api/payment/health
   curl -sI https://nestra.asia/ | grep -iE 'x-robots-tag|content-security-policy|referrer-policy'
   ```
   - Confirm `/api/health` returns `200 OK` JSON (`{ "service": "NESTRA", "status": "OK" }`).
   - Confirm `/api/payment/health` returns `200 OK` with safe non-secret status (`DISABLED`).
   - Hard-refresh **`https://nestra.asia/hanh-trinh-thue`** on iPhone Safari (390px) and confirm pipeline cards stay cleanly inside their rounded card containers.
   - Check `/`, `/ban-do`, `/hanh-trinh-thue`, `/nhom-tim-nha`, and `/auth/callback` route rendering and beta `noindex` behavior.
4. **Version Bump**: Only after both consecutive CI runs **and** live checks pass, bump `package.json` and `src/config/releasePolicy.json` from `3.1.0-beta.1` → `3.2.0-beta.1`.

## 2. Deferred / Keep Disabled Until Authorized
- **Supabase Connected Mode**: Configure Vercel env vars and execute SQL migrations through `015_payment_webhook_strict_p0.sql` when ready to leave `DEMO_LOCAL`.
- **payOS Live / Sandbox**: Keep `PAYMENT_MODE=DISABLED` and `REAL_PAYMENT_ENABLED=false` until webhook URL, checksum key, and 6-stage evidence checks are verified.
- **Commercial Mode & SEO Indexing**: Keep `COMMERCIAL_ENABLED=false`, `VITE_COMMERCIAL_MODE=DISABLED`, and `VITE_ALLOW_INDEXING=false`.
- **NESTRA Pro**: Keep `VITE_NESTRA_PRO_MODE=MOCK`; never enable biometrics, fingerprint templates, smart-lock credentials, camera access, or auto-lock on debt.
