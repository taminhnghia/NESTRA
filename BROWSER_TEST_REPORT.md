# NESTRA — Browser Test Report (Mega 21)

**App Version**: `3.1.0-beta.1`  
**Local Sandbox Browser Status**: **`BLOCKED`** (Playwright package present, **no Chromium binary** installed in container; `/root/.cache/ms-playwright/` empty).  
**Last Verified External CI Run**: GitHub Actions Run **`51299646248`** · Job **`158471583906`** (**before Mega 21 fixes**): `144` total · `116` passed · `21` failed · `7` flaky (exit code `1`).  
**Post-Mega 21 CI Status**: **`NOT_TESTED`** (awaiting push to GitHub Actions).

## Test Suite Architecture (`tests/e2e/`)
- `helpers.ts` — `resetBrowserStorage` (clears localStorage, sessionStorage, IndexedDB, SW caches), `waitForRouteReady` (waits for `[aria-busy="true"]` count === `0`, non-empty `main`, optional `testId` / `heading`), `switchDemoRole`, `collectOverflowDiagnostics` (JSON output to `test-results/overflow-diagnostics.json`), `attachConsoleErrorGuard`.
- `flows-a-to-f.spec.ts` — Real Save/Compare/AI/Journey flow (`FLOW A`), Tour draft persistence (`FLOW B`), Landlord/Owner (`FLOW C`), Broker (`FLOW D`), Group rental (`FLOW E`), Admin version & readiness (`FLOW F` using valid **`usr-admin`**).
- `flows-g-to-h.spec.ts` — Cross-account draft isolation (`FLOW G`) and storage quota honest `SESSION_ONLY` recovery (`FLOW H`).
- `flows-i-to-o.spec.ts` — Scoped Owner/Host (`FLOW I`), Broker inventory/payout boundary (`FLOW J`), Living Services quote request (`FLOW K`), Admin `MOCK`/`DISABLED`/`DEMO_LOCAL` safety assertions (`FLOW L` using valid **`usr-admin`**), Mutation journal isolation (`FLOW M`), Compare modal + live VND Group Splitter recalculation (`FLOW N`), Mobile `390×844` overflow & reload (`FLOW O`).
- `nestra-beta.spec.ts` — 18 static routes, 10 responsive viewports (`320`–`1920px`) plus desktop re-checks of `/ban-do` and `/hanh-trinh-thue`, plus 5 critical functional checks.

## Playwright Config & CI Artifact Discipline
- `playwright.config.ts`: `chromium-desktop` (`1440×900`), `chromium-tablet` (`768×1024`), `chromium-mobile` (`390×844`), `trace: 'on-first-retry'`, `screenshot: 'only-on-failure'`, `video: 'off'`, `retries: CI ? 1 : 0`.
- `.github/workflows/ci.yml`: uploads `playwright-report/`, `test-results/results.json`, `test-results/playwright-run.log`, and `test-results/overflow-diagnostics.json` (`retention-days: 7`).
- Zero `test.skip`, zero `test.fixme`, zero deleted tests.

## Cross-Browser Note (WebKit / Safari)
- WebKit automated project is **`NOT_TESTED`** / deferred until Chromium CI achieves two consecutive clean runs (`0 failed`, `0 flaky`), keeping CI fast and deterministic. Manual iOS Safari verification screenshots were supplied by the owner (catching `RentalJourneyPage` pipeline card overflow, fixed in Mega 21).
