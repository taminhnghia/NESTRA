# NESTRA — Browser Test Report (Mega 21.1)

**App Version**: `3.1.0-beta.1`  
**Local Sandbox Browser Status**: **`BLOCKED`** (`/root/.cache/ms-playwright/b` is empty — no Chromium binary installed in container).  
**Last Verified Browser CI Run**: Run **`51299646248`** · Job **`158471583906`** (**VERIFIED_FAIL** before Mega 21 fixes): `144` total · `116` passed · `21` failed · `7` flaky (exit `1`).  
**Mega 21 CI Run**: Run **`51305880885`** · Job **`158492305008`**: stopped at `QUALITY_CHECK` (Test 289, **FIXED in Mega 21.1**), so `BROWSER_E2E` did not run.  
**Post-Mega 21.1 CI Status**: **`PENDING_EXTERNAL_CI`**.

## Suite Coverage (`tests/e2e/`)
- **Configured browser executions**: **`147`** across `chromium-desktop` (`1440×900`), `chromium-tablet` (`768×1024`), and `chromium-mobile` (`390×844`) — 18 static routes + **11 responsive widths** (`320, 360, 375, 390, 414, 768, 1024, 1280, 1366, 1440, 1920`) + 5 critical checks + 15 classified flows (`FLOW A–O`).
  *(3 additional viewport checks compared to Mega 20's `144`, from adding `375×812` across 3 browser projects.)*
- Zero `test.skip`, zero `test.fixme`, zero deleted tests, zero `networkidle` waits.
- `playwright.config.ts`: `trace: 'on-first-retry'`, `screenshot: 'only-on-failure'`, `video: 'off'`.
- CI uploads `playwright-report/`, `test-results/results.json`, `test-results/playwright-run.log`, and `test-results/overflow-diagnostics.json` (`retention-days: 7`).
