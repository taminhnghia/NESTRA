# NESTRA — Browser Test Report (Mega 20)

- **Version**: `3.1.0-beta.1`
- **Previous CI Reference (GitHub Actions Run #14)**: `106` passed, `26` failed, `132` total executions (`BROWSER_E2E=FAIL`, Job ID `158443819248`).
- **Sandbox Execution Status**: **`BLOCKED`** (no Chromium binary / Playwright browser download inside AI Studio sandbox).
- **Live Run #14 Artifact Inspection**: **`BLOCKED`** (no `.git` / GitHub API access in sandbox).

## Configured Test Suites (Preserved — Zero Tests Skipped or Weakened)
- `tests/e2e/nestra-beta.spec.ts`
  - 18 static routes × 3 projects (`chromium-desktop`, `chromium-tablet`, `chromium-mobile`)
  - **10 responsive viewports** (`320, 360, 390, 414, 768, 1024, 1280, 1366, 1440, 1920`) × 3 projects
  - 5 critical functional tests (updated footer version assertion to `3.1.0-beta.1`) × 3 projects
- `tests/e2e/flows-a-to-f.spec.ts` (6 flows × 3 projects)
- `tests/e2e/flows-g-to-h.spec.ts` (2 flows × 3 projects)
- `tests/e2e/flows-i-to-o.spec.ts` (7 flows × 3 projects; `FLOW O` mobile overflow root cause fixed in `RentalJourneyPage.tsx`)
- **Total configured executions**: **144** (up from 132 after expanding responsive matrix from 6 → 10 viewports).

## Stability & Artifact Improvements Applied
- Replaced `waitUntil: 'networkidle'` with `domcontentloaded` + explicit element waits across specs and helpers.
- Added Service Worker cache cleanup (`window.caches.delete`) in `resetBrowserStorage`.
- Filtered external map tile/WebSocket network noise (`tiles.openfreemap.org`, `tile.openstreetmap.org`, `WebSocket`, `ERR_NAME_NOT_RESOLVED`).
- Reduced CI artifact size via `video: 'off'`, `trace: 'on-first-retry'`, `screenshot: 'only-on-failure'`, `retention-days: 7`, and deduplicated upload paths.

## Status Summary
| Layer | Status |
|---|---|
| Static TypeScript / Vite Build | `PASS` |
| Unit & Regression Tests (`312/312`) | `PASS` |
| Local Chromium Playwright Run | `BLOCKED` |
| Post-Mega-20 GitHub Actions `BROWSER_E2E` | `NOT_TESTED` (run after push) |
