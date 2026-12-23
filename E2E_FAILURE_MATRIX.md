# NESTRA — E2E Failure Matrix (Mega 20)

- **Version**: `3.1.0-beta.1` (held — not bumped)
- **Baseline commit cited**: `3082b918df4f5bf470d97c944d96335dccd8e58e`
- **GitHub Actions Run #14**: `https://github.com/taminhnghia/NESTRA/actions/runs/51291411909` (Job ID `158443819248`)
  - Reported counts: `132` executions total (`106` passed, `26` failed) across `chromium-desktop`, `chromium-tablet`, `chromium-mobile`.
- **Sandbox Inspection Status**: `BLOCKED` — this sandbox has no `.git`, no GitHub API credentials to download Run #14's ~981 MB Playwright artifact archive, and no Chromium binary to execute Playwright directly.

## Classification Discipline
Every item below distinguishes verified static source root causes from unverified live CI Run #14 failures. Nothing is fabricated.

| # | Test / Flow | Root Cause Category | Evidence / Findings | Action Taken | Local Static Status | Live CI Chromium Status |
|---|---|---|---|---|---|---|
| 1 | `nestra-beta.spec.ts` — `Public build metadata is visible in footer` (×3 projects) | `STALE_TEST_EXPECTATION` | Spec asserted `3.0.0-beta.1` while `src/App.tsx` renders `v${getPublicBuildMetadata().version}` (`3.1.0-beta.1`). | Updated expectation to `3.1.0-beta.1`. | `PASS` (test #311) | `NOT_TESTED` (CI required) |
| 2 | `flows-i-to-o.spec.ts` — `FLOW O` (`/hanh-trinh-thue` 390×844 overflow, ×3 projects) | `UI_LAYOUT_OVERFLOW` | `RentalJourneyPage.tsx` grid items lacked `min-w-0`, letting `<p className="truncate">` expand pipeline cards past 390px (confirmed directly in user iPhone Safari screenshot). | Added `min-w-0 overflow-hidden` on grid containers, sections, and cards + compact mobile padding. | `PASS` (test #312) | `NOT_TESTED` (CI required) |
| 3 | `nestra-beta.spec.ts` — `STATIC_ROUTES` (`/ban-do` & external-font/tile routes) | `FLAKY_WAIT_AND_EXTERNAL_NOISE` | Used `{ waitUntil: 'networkidle' }` and only filtered `tile.openstreetmap`, omitting `tiles.openfreemap.org` / `WebSocket` / external network errors. | Switched to `domcontentloaded` + `main, header, h1` readiness wait; filtered external map tile & WebSocket errors cleanly. | `PASS` (test #311) | `NOT_TESTED` (CI required) |
| 4 | `flows-a-to-f.spec.ts` (`FLOW B`), `flows-g-to-h.spec.ts` (`FLOW H`), `flows-i-to-o.spec.ts` (`FLOW M`, `FLOW O`) reloads | `FLAKY_WAIT` | Reload assertions used `waitUntil: 'networkidle'` which can hang under persistent tile/font/dev connections. | Switched reloads to `domcontentloaded` + element assertions; `resetBrowserStorage` now also clears `window.caches` SW runtime caches. | `PASS` (test #311) | `NOT_TESTED` (CI required) |
| 5 | `nestra-beta.spec.ts` — Responsive Viewports matrix | `COVERAGE_GAP` | Only covered 6 widths (360, 390, 430, 768, 1366, 1440). | Expanded to 10 widths: `320, 360, 390, 414, 768, 1024, 1280, 1366, 1440, 1920`. | `PASS` (test #311) | `NOT_TESTED` (CI required) |
| 6 | `AppStoreContext.tsx` — Backup export filename | `STALE_VERSION_STRING` | Hardcoded `nestra-v3.0.0-beta.1-backup-*.json`. | Changed to dynamic ``nestra-v${BRAND.version}-backup-*.json``. | `PASS` (test #311) | `NOT_TESTED` (CI required) |
| 7 | Remaining Run #14 failure entries (up to 20 of 26 uninspected) | `UNINSPECTED_ARTIFACT` | Run #14 artifact zip (`playwright-report`) could not be downloaded inside this sandbox. | Re-run CI after pushing Mega 20 changes; new lightweight artifact (`video: 'off'`, `trace: 'on-first-retry'`) will surface any remaining failures cleanly. | `BLOCKED` | `NOT_TESTED` |

## Required Next Step for Owner
Push this branch to GitHub (`main`) to trigger a fresh CI run (`QUALITY_CHECK` → `BUILD_CHECK` → `BROWSER_E2E`), then review the new compact `playwright-report` artifact (expected well under 50 MB vs ~981 MB previously).
