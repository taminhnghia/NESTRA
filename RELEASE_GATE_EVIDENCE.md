# NESTRA — Release Gate Evidence (Final E2E Root Cause Fix)

**Current Version**: **`3.1.0-beta.1`** (**HELD** — no bump until two consecutive clean CI runs + live Vercel verification pass)  
**Baseline Commit**: `51f5c55bf2ebd9c166cd4a0d88b97d9db9e8bd00`  
**Prior CI Evidence**:
- Run **`51312002550`** / Job **`158513764874`**: Unit Tests **`318/318 PASS`**, `QUALITY_CHECK` **`PASS`**, `BUILD_CHECK` **`PASS`**, `BROWSER_E2E` **`VERIFIED_FAIL`** (`123 PASS, 24 FAIL, 147 total`, `14.9 minutes`).
- Run **`51305880885`** / Job **`158492305008`**: `QUALITY_CHECK` **`VERIFIED_FAIL`** (`Test 289`, fixed in Mega 21.1).
- Run **`51299646248`** / Job **`158471583906`**: `BROWSER_E2E` **`VERIFIED_FAIL`** (`116/144` pass, `21` fail, `7` flaky).

## Release Gate Table

| Gate | Requirement | Status | Evidence |
|---|---|---|---|
| **Test 289 & 317 Policy Gate** | Explicit `` `MOCK` `` + `auto-lock on debt` + biometrics/fingerprint/smart-lock/camera/physical access policy in `NESTRA_RELEASE_STATUS.md` | **VERIFIED_PASS** | Preserved + cross-checked via `src/config/releasePolicy.json` & Test `317` |
| **E2E Root Cause Regression Gate (`#319`)** | Canonical `UI_PREF_CURRENT_USER_KEY`, `persistStateNow`, `pagehide`, `dbPersistedRev`, `compare-bar`, `saved-item-card`, `remove-saved-item`, `waitForDbPersisted` | **VERIFIED_PASS** | Locked down by Test `319` (`319/319` local unit suite) |
| **Quality Check (Local CI Parity)** | Node `v22.24.0`, Bun `1.4.5`, `tsc --noEmit`, NodeNext API check, `319/319` unit tests | **VERIFIED_PASS** | Verified after all code & doc edits; Playwright `1.66.1` lists **`147`** tests across `4` files |
| **Build Check (Local CI Parity)** | Vite production build, `dist/assets/aistudio` absent, `sw.js` stamped, secret scan clean | **VERIFIED_PASS** | `compile_applet` + hygiene/secret scan clean |
| **Gate A — Browser E2E (Local)** | Playwright Chromium in sandbox | **BLOCKED** | `/root/.cache/ms-playwright/b` empty |
| **Gate A — Browser E2E (CI)** | **2 consecutive clean runs** (`0` fail, `0` flaky, `0` skip, `147` executions) | **PENDING_EXTERNAL_CI** | Requires pushing this fix to `main` and running GitHub Actions |
| **Live Production Probes** | `https://nestra.asia` & `https://nestra-jet-eight.vercel.app` | **NOT_TESTED** | No external network access in sandbox |
| **Safety Defaults** | `BETA`, `DEMO_LOCAL`, `DISABLED`, `false`, `MOCK` | **VERIFIED_PASS** | Unchanged across `releasePolicy.json`, `runtimeConfig.ts`, `.env.example`, `.github/workflows/ci.yml` |
| **Connected Beta (Supabase / payOS)** | Owner credentials & migration `015` | **NOT_TESTED** | Intentionally disabled until owner setup |
