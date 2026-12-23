# NESTRA — Release Gate Evidence (Mega 21.1)

**Current Version**: **`3.1.0-beta.1`** (**HELD** — no bump until two consecutive clean CI runs + live Vercel verification pass)  
**Baseline Commit**: `32d393d8377fd86ff97f424ca45135fb3e0b0171`  
**Prior CI Evidence**:
- Run **`51299646248`** / Job **`158471583906`**: `QUALITY_CHECK` PASS, `BUILD_CHECK` PASS, `BROWSER_E2E` **VERIFIED_FAIL** (`116/144` pass, `21` fail, `7` flaky).
- Run **`51305880885`** / Job **`158492305008`**: `QUALITY_CHECK` **VERIFIED_FAIL** (`Test 289`, **FIXED in Mega 21.1**).

## Release Gate Table

| Gate | Requirement | Status | Evidence |
|---|---|---|---|
| **Test 289 Blocker Fix** | Explicit `` `MOCK` `` + `auto-lock on debt` + biometrics/lock/camera policy in `NESTRA_RELEASE_STATUS.md` | **VERIFIED_PASS** | Restored + cross-checked via `src/config/releasePolicy.json` & Test `317` |
| **Quality Check (Local CI Parity)** | Node `v22.24.0`, Bun `1.4.5`, `tsc --noEmit`, NodeNext API check, `318/318` unit tests | **VERIFIED_PASS** | `bun run lint` exit `0`; `API_TSC_OK`; **`318/318`** unit tests passing (including Test `289` and `317`–`318`); Playwright `1.66.1` lists **`147`** tests across `4` files |
| **Build Check (Local CI Parity)** | `bun run build`, `dist/assets/aistudio` absent, `sw.js` stamped, secret scan clean | **VERIFIED_PASS** | `compile_applet` PASS; `HYGIENE_AND_SECRET_SCAN_CLEAN` |
| **Gate A — Browser E2E (Local)** | Playwright Chromium in sandbox | **BLOCKED** | `/root/.cache/ms-playwright/b` empty |
| **Gate A — Browser E2E (CI)** | **2 consecutive clean runs** (`0` fail, `0` flaky, `0` skip, `>=144` executions) | **PENDING_EXTERNAL_CI** | Suite now configured for **`147`** executions (`375px` added) |
| **Live Production Probes** | `https://nestra.asia` & `https://nestra-jet-eight.vercel.app` | **NOT_TESTED** | No external network access in sandbox |
| **Safety Defaults** | `BETA`, `DEMO_LOCAL`, `DISABLED`, `false`, `MOCK` | **VERIFIED_PASS** | Verified in `releasePolicy.json`, `runtimeConfig.ts`, `.env.example`, `.github/workflows/ci.yml` |
| **Connected Beta (Supabase / payOS)** | Owner credentials & migration `015` | **NOT_TESTED** | Disabled until owner setup |

> Updated immediately after the final local pipeline execution with exact measured output counts.
