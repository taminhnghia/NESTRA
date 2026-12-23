# NESTRA — Owner Actions (Mega 21)

## 1. Required Now (To Certify V3.2 Stable Beta)
1. **Push Mega 21 commit** to `https://github.com/taminhnghia/NESTRA.git` (`main`).
2. **Verify GitHub Actions CI Run #1 and Run #2**:
   - Confirm `QUALITY_CHECK`, `BUILD_CHECK`, and **`BROWSER_E2E`** all succeed (`0 failed`, `0 flaky`) across **two consecutive runs**.
   - If any overflow occurs, download `playwright-report` artifact and share `test-results/overflow-diagnostics.json`.
3. **Verify Live Vercel Deployment (`https://nestra.asia` & `https://nestra-jet-eight.vercel.app`)**:
   - Confirm `GET /api/health` returns `200 OK` JSON (`{ "service": "NESTRA", "status": "OK" }`).
   - Confirm `GET /api/payment/health` returns `200 OK` JSON with safe non-secret config status (`DISABLED` / missing env var names).
   - Hard-refresh **`https://nestra.asia/hanh-trinh-thue`** on iPhone Safari (390px) and confirm pipeline cards stay cleanly inside their rounded card containers.
   - Only after **both** consecutive CI E2E runs pass AND live checks succeed should `package.json` version be bumped from `3.1.0-beta.1` → `3.2.0-beta.1`.

## 2. Still Pending / Deferred (Keep Disabled Until Authorized)
- **Supabase Connected Mode (`NOT_CONFIGURED`)**: Configure env vars in Vercel and execute SQL migrations through `015_payment_webhook_strict_p0.sql` when ready to switch off `DEMO_LOCAL`.
- **payOS Live / Sandbox (`DISABLED`)**: Keep `PAYMENT_MODE=DISABLED` and `REAL_PAYMENT_ENABLED=false` until webhook URL, checksum key, and 6-stage evidence checks are verified.
- **Commercial Mode & SEO Indexing (`DISABLED`)**: Keep `COMMERCIAL_ENABLED=false`, `VITE_COMMERCIAL_MODE=DISABLED`, and `VITE_ALLOW_INDEXING=false` during beta.
- **NESTRA Pro (`MOCK`)**: Keep read-only mock integration; separate repo unchanged.
