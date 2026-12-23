# NESTRA — Overflow Diagnostics (Mega 21.1)

## Automated Diagnostics Instrumentation
`collectOverflowDiagnostics(page, route, viewport)` in `tests/e2e/helpers.ts` runs across:
- **11 viewports** in `nestra-beta.spec.ts`: `320, 360, 375, 390, 414, 768, 1024, 1280, 1366, 1440, 1920` on `/`
- Desktop re-checks at `1024, 1280, 1366, 1440` on `/ban-do` and `/hanh-trinh-thue`
- `FLOW O` mobile `390×844` on `/hanh-trinh-thue` (before & after reload) and `/tim-kiem`

Output file: `test-results/overflow-diagnostics.json` (uploaded by `.github/workflows/ci.yml` for 7 days). Captures `route`, `viewport`, `innerWidth`, `clientWidth`, `scrollWidth`, `overflowPx`, `hasOverflow`, and top 15 offending elements (`selector`, `width`, `right`, `scrollWidth`, `clientWidth`, `minWidth`, `display`, `position`, `parentTag`, `parentClass`, `textSample`).

## Table Scroll Safety Check (Test `318` — `VERIFIED_PASS`)
- `BrokerPortalPage.tsx`: 3 `<table>` / 3 `overflow-x-auto` wrappers
- `OwnerPortalPage.tsx`: 4 `<table>` / 4 `overflow-x-auto` wrappers
- `CompareModal.tsx`: 1 `<table>` / 1 `overflow-x-auto` wrapper
- `GroupRentalPage.tsx`: 1 `<table>` / 1 `overflow-x-auto` wrapper

## Runtime Diagnostics Status
- Actual Playwright `test-results/overflow-diagnostics.json`: **`BLOCKED`** locally (no Chromium binary in sandbox) / **`PENDING_EXTERNAL_CI`** on GitHub Actions.
