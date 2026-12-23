# NESTRA — Overflow Diagnostics (Mega 21)

## Automated Diagnostics Instrumentation
Added `collectOverflowDiagnostics(page, route, viewport)` in `tests/e2e/helpers.ts`. On every viewport check across:
- `nestra-beta.spec.ts`: all **10 widths** (`320, 360, 390, 414, 768, 1024, 1280, 1366, 1440, 1920`) on `/`, plus `/ban-do` and `/hanh-trinh-thue` at `1024`, `1280`, `1366`, `1440`
- `flows-i-to-o.spec.ts`: `FLOW O` at `390×844` on `/hanh-trinh-thue` (before & after reload) and `/tim-kiem`

Each check records to `test-results/overflow-diagnostics.json` (uploaded by GitHub Actions CI for 7 days):
- `route`, `viewport`, `innerWidth`, `clientWidth`, `scrollWidth`, `overflowPx`, `hasOverflow`
- Top 15 offending elements sorted by `overflowPx` descending: `selector`, `tag`, `width`, `right`, `scrollWidth`, `clientWidth`, `minWidth`, `display`, `position`, `parentTag`, `parentClass`, `textSample`.

## Width Budget Analysis — `Header.tsx` (Pre- vs Post-Mega 21)

| Viewport | Pre-Mega 21 Worst-Case (9 links + EN + role label) | Post-Mega 21 Worst-Case | Margin |
|---|---|---|---|
| `1024×768` | ~1,220–1,340px (**OVERFLOW**) | Inline `<nav>` hidden (`xl:flex`); hamburger drawer ≈ **~600px** | **+424px** |
| `1280×800` | ~1,220–1,340px (**OVERFLOW**) | Tight `xl` nav (~620px) + logo (130px) + Zone 3 w/o label (~415px) + gaps/pad (~72px) ≈ **~1,237px** (plus `min-w-0 overflow-x-auto`) | **+43px+** |
| `1366×768` | Intermittent (**FLAKY**) | ~1,237px (label hidden `< 2xl`) | **+129px+** |
| `1440×900` | Intermittent (**FLAKY**) | ~1,237px (label hidden `< 2xl`) | **+203px+** |
| `1920×1080` | Fits | Full `2xl` nav + role label ≈ ~1,400px inside `max-w-[1360px]` | **Clean** |

## Confirmed Source-Level Fixes
1. `src/components/Header.tsx` — `lg:flex` → `xl:flex`, `lg:hidden` → `xl:hidden`, `min-w-0 overflow-x-auto no-scrollbar` on `<nav>`, tighter `xl` sizing/gaps.
2. `src/components/DemoAccountSwitcher.tsx` — `hidden lg:inline` → `hidden 2xl:inline`.
3. `src/components/RentalJourneyPage.tsx` — `w-full max-w-full min-w-0 overflow-hidden` on pipeline cards; wrappable mobile badge (`whitespace-normal sm:whitespace-nowrap`).
4. `src/components/GroupRentalPage.tsx` — `min-w-0 w-full` on `grid-cols-3` add-member inputs and `lg:col-span-7` right column.

> **Status**: Actual Playwright runtime output (`test-results/overflow-diagnostics.json`) is **`NOT_TESTED`** inside this sandbox (Chromium absent) and will be generated automatically on the next GitHub Actions CI run.
