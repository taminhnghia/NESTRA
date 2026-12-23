# NESTRA — Release Gate Evidence (Final Patch: Owner & Host RBAC)

**Current Version**: **`3.1.0-beta.1`** (**HELD** — no bump until two consecutive clean CI runs + live Vercel verification pass)  
**Baseline Commit**: `cc37ff1a7f2bf533da38b07032212d26c6260d8f`  
**Prior CI Evidence**:
- Run **`51323809724`** / Job **`158554064609`**: `QUALITY_CHECK` **PASS**, `BUILD_CHECK` **PASS**, Vercel deployment **PASS**, `BROWSER_E2E` **`141 PASS, 6 FAIL, 147 total`** (only `FLOW C` & `FLOW I` × 3 failed).
- Run **`51312002550`** / Job **`158513764874`**: `BROWSER_E2E` `123 PASS, 24 FAIL, 147 total`.

## Release Gate Table

| Gate | Requirement | Status | Evidence |
|---|---|---|---|
| **Test 289 & 317 Policy Gate** | Explicit `` `MOCK` `` + `auto-lock on debt` + biometrics/fingerprint/smart-lock/camera/physical access policy in `NESTRA_RELEASE_STATUS.md` | **VERIFIED_PASS** | Preserved + cross-checked via `src/config/releasePolicy.json` & Test `317` |
| **RBAC & Google OAuth Guard (`#320`)** | Owner vs Landlord/Host isolation, negative `/host` denial, PKCE redirect allowlist, `VITE_GOOGLE_CLIENT_SECRET` blocked | **VERIFIED_PASS** | Test `#320` (`320/320` local suite) |
| **Quality Check (Local CI Parity)** | `tsc --noEmit`, API NodeNext `tsc`, `320/320` unit tests, Playwright `147` tests parsed | **VERIFIED_PASS** | Executed after all edits and doc updates |
| **Build Check (Local CI Parity)** | Production Vite build, `dist/assets/aistudio` absent, secret scan clean | **VERIFIED_PASS** | `compile_applet` + hygiene/secret scan clean |
| **Gate A — Browser E2E (Local)** | Playwright Chromium in sandbox | **BLOCKED** | `/root/.cache/ms-playwright/b` empty |
| **Gate A — Browser E2E (CI)** | **2 consecutive clean runs** (`147/147`, `0` fail, `0` flaky, `0` skip) | **PENDING_EXTERNAL_CI** | Push this patch to `main` |
| **Google OAuth Live Sign-In** | Real Supabase Google OAuth round-trip on `nestra.asia` / fallback | **NOT_TESTED** | Client created externally; no live network probe in sandbox |
| **Safety Defaults** | `BETA`, `DEMO_LOCAL`, `DISABLED`, `false`, `MOCK` | **VERIFIED_PASS** | Unchanged |
