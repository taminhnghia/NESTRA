# NESTRA — Release Gate Evidence (Mega 21)

**Current Version**: `3.1.0-beta.1` (**HELD** — do NOT bump to V3.2 until Gate A passes **two consecutive clean CI E2E runs** + live Vercel verification)  
**Target Milestone**: V3.2 Stable Beta  
**External CI Baseline**: GitHub Actions Run **`51299646248`** · Job **`158471583906`** (`116` passed / `21` failed / `7` flaky / `144` total, exit `1`)

## Release Gate Table

| Gate | Requirement | Current Status | Evidence |
|---|---|---|---|
| **Quality Check** | `tsc --noEmit` + NodeNext API check + unit/security tests | **PASS** (local) | `tsc --noEmit` exit `0`; `API_TSC_OK`; **`316/316`** unit tests passing (`#313`–`#316` added) |
| **Build Check** | Production Vite build + hygiene + secret scan | **PASS** (local) | `compile_applet` PASS; `77` files / `6,140.8 KB` raw / `1,394.8 KB` gzip; `dist/assets/aistudio` absent; `sw.js` stamped; `SECRET_SCAN_CLEAN` |
| **Gate A — Browser E2E (Local)** | Chromium Playwright run in sandbox | **BLOCKED** | No Chromium binary installed in sandbox container |
| **Gate A — Browser E2E (CI)** | **2 consecutive clean CI runs** (`0 failed`, `0 flaky`) on Mega 21 commit | **NOT_TESTED** | Prior baseline Run `51299646248` failed (`21 failed`, `7 flaky`); awaiting push of Mega 21 fixes |
| **Live Production Probes** | `https://nestra.asia` & `https://nestra-jet-eight.vercel.app` HTTP + `/api/health` + `/api/payment/health` | **NOT_TESTED** | No external network access in sandbox |
| **Safety Defaults** | Demo/Disabled/Mock flags untouched | **PASS** | `DEMO_LOCAL`, `DISABLED`, `false`, `VITE_ALLOW_INDEXING=false`, `NESTRA Pro=MOCK` verified (`#316`) |
| **Connected Beta (Supabase / payOS)** | Owner credentials & migration `015` | **NOT_CONFIGURED** | Owner actions tracked in `OWNER_ACTIONS.md` |

## Certification Verdict
- **V3.1.0-beta.1 Stabilization Fixes**: **READY FOR CI PUSH**
- **V3.2 Stable Beta Promotion**: **BLOCKED** (requires 2 consecutive clean GitHub Actions `BROWSER_E2E` runs + live Vercel verification)
