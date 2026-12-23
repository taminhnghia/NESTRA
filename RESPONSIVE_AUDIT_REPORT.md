# NESTRA — Responsive & Mobile UI Audit Report (Mega 20)

- **Version**: `3.1.0-beta.1`
- **Audit Sources**: 12 real iPhone Safari screenshots from `https://nestra.asia` (~390px viewport) + static DOM/CSS layout audit across all primary routes.
- **Global `overflow-x: hidden` hack used**: **NO** — fixed actual element sizing (`min-w-0`, `flex-nowrap overflow-x-auto no-scrollbar`, `grid-cols-2`, `shrink-0`).

## Findings & Fixes Applied (All 12 Mobile Screenshots)

| Route | Component | Issue Observed on Mobile | Fix Applied | Status |
|---|---|---|---|---|
| `/hanh-trinh-thue` | `src/components/RentalJourneyPage.tsx` | **P0 Horizontal Overflow**: Pipeline cards spilled past 390px right edge because CSS grid children lacked `min-w-0` (`<p className="truncate">` could not shrink). Also clipped top header/banner. | Added `min-w-0 overflow-hidden` on sections, grid wrappers, and pipeline cards; compact mobile padding (`px-3 py-4`). | `PASS` (source fixed; live Safari `NOT_TESTED`) |
| `/tim-bang-ai` | `src/components/NestraAIPage.tsx` | **P0 Safari Flex Input Collapse**: `<input className="flex-1 h-12">` inside `flex-col` collapsed vertically on iPhone Safari (`flex-basis: 0%` applies to height in column direction). | Changed to `w-full sm:flex-1 h-11 sm:h-12 shrink-0 sm:shrink`; single-line scrollable quick-prompt strip. | `PASS` (source fixed; live Safari `NOT_TESTED`) |
| `/dich-vu` | `src/components/LivingServicesPage.tsx` | 12 category chips wrapped into 5 vertical rows, pushing first provider card off-screen. | Converted category chips to single-line horizontal scroll strip (`flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap`); compact mobile cards (`p-3.5`). | `PASS` (source fixed; live Safari `NOT_TESTED`) |
| `/o-ghep` | `src/components/RoommateMarketplacePage.tsx` | 7 tabs wrapped across 3 rows; filter bar wrapped across 3 rows; raw uppercase lifestyle codes (`EARLY_BIRD`, `VERY_TIDY`, `QUIET`, `OK_WITH_PETS`, `OFFICE`). | Single-line scrollable tabs & filters; localized human-readable lifestyle labels (`LIFESTYLE_TAG_LABELS`); compact card padding. | `PASS` (source fixed; live Safari `NOT_TESTED`) |
| `/de-nghi-gia` | `src/components/OffersPage.tsx` | 7 status chips wrapped loosely across 2 rows; tall header/card padding. | Single-line scrollable status strip; compact mobile padding & clamped subtitle. | `PASS` (source fixed; live Safari `NOT_TESTED`) |
| `/hanh-trinh-xem-phong` | `src/components/TourPlannerV15Page.tsx` | Action buttons & tour chips wrapped loosely; tall header subtitle. | Single-line scrollable action button row & tour chip strip; compact mobile spacing. | `PASS` (source fixed; live Safari `NOT_TESTED`) |
| `/ho-so-thue` | `src/components/RentalPassportPage.tsx` | 3 tabs wrapped across 2 rows; tall DEMO banner & verbose subtitle. | Single-line scrollable tabs with shorter mobile labels; compact DEMO notice & tighter form grid. | `PASS` (source fixed; live Safari `NOT_TESTED`) |
| `/chuyen-nha` | `src/components/MoveInChecklistPage.tsx` | Checklist selector chips stacked full-width; loose task card padding. | Single-line scrollable checklist chip strip; compact task cards (`p-3 sm:p-4`). | `PASS` (source fixed; live Safari `NOT_TESTED`) |
| `/yeu-cau-thue` | `src/components/RentalRequestsPage.tsx` | 7 province filter chips wrapped across 2–3 rows. | Single-line scrollable city/status strip; compact card padding & `min-w-0`. | `PASS` (source fixed; live Safari `NOT_TESTED`) |
| `/tenant` | `src/components/TenantPortalPage.tsx` | 4 KPI cards stacked 1-per-row, pushing invoices below the fold. | Switched to `grid-cols-2 lg:grid-cols-4` with compact `p-3 sm:p-5` mobile cards. | `PASS` (source fixed; live Safari `NOT_TESTED`) |
| `/ban-do` | `src/components/maps/SmartMapPage.tsx` | Top toolbar wrapped into 3 loose rows; floating notice crowded style switcher. | Compact 2-row mobile toolbar with horizontal scroll control row; moved mobile floating notice cleanly to bottom-left (`sm:hidden`). | `PASS` (source fixed; live Safari `NOT_TESTED`) |
| `/nhom-tim-nha` | `src/components/GroupRentalPage.tsx` | Hero banner, group chips, and cards used heavy padding on small screens. | Compact hero & cards, single-line scrollable group selector strip, `min-w-0` grid safety. | `PASS` (source fixed; live Safari `NOT_TESTED`) |
| `/admin` | `src/components/AdminPortalPage.tsx` | Oversized mobile padding & KPI cards; visible scrollbar on tabs. | Tighter mobile spacing, `no-scrollbar` tabs, compact KPI typography. | `PASS` (source fixed; live Safari `NOT_TESTED`) |
| Global Shell | `Header.tsx`, `MobileBottomNav.tsx`, `App.tsx`, `index.css` | Tall chrome (64px header + 64px bottom nav) reduced usable viewport on mobile. | Slimmed mobile header (`h-14 sm:h-16`), bottom nav (`h-14`), beta banner (`py-0.5 sm:py-1`), added `.no-scrollbar` utility. | `PASS` (source fixed; live Safari `NOT_TESTED`) |

## Viewport Test Matrix Configured
`tests/e2e/nestra-beta.spec.ts` checks horizontal overflow at 10 viewports: `320×568`, `360×800`, `390×844`, `414×896`, `768×1024`, `1024×768`, `1280×800`, `1366×768`, `1440×900`, `1920×1080`.
- Live Chromium execution status in sandbox: `BLOCKED` (no Chromium binary). Verify in GitHub Actions `BROWSER_E2E` and on iPhone Safari after deploy.
