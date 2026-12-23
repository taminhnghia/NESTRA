# NESTRA — Responsive Audit Report (Mega 21)

**Verified Target Widths (10)**: `320`, `360`, `390`, `414`, `768`, `1024`, `1280`, `1366`, `1440`, `1920`  
**Policy**: Zero global `overflow-x: hidden` hacks. Fix root causes at flex/grid/breakpoint boundaries.

## Viewport Status Matrix

| Width × Height | Profile | Mega 20 CI Result (Run `51299646248`) | Mega 21 Root-Cause Fix | Post-Fix Browser Verification |
|---|---|---|---|---|
| `320×568` | Phone XS | Guarded | Existing Mega 20 compact mobile strips + `RentalJourneyPage` `w-full max-w-full min-w-0` | `NOT_TESTED` (CI pending) |
| `360×800` | Android small | Guarded | Same mobile containment + wrappable stage badge | `NOT_TESTED` |
| `390×844` | iPhone 14 | Guarded (`FLOW O`) + live Safari overflow screenshot | Fixed `RentalJourneyPage` pipeline card overflow + `GroupRentalPage` `min-w-0` | `NOT_TESTED` |
| `414×896` | iPhone Plus | Guarded | Same mobile containment | `NOT_TESTED` |
| `768×1024` | Tablet portrait | Guarded | Drawer remains active (`xl:hidden`), no cramped inline nav | `NOT_TESTED` |
| **`1024×768`** | Tablet landscape | **FAIL** | Inline `<nav>` moved from `lg:flex` → **`xl:flex`** (`1280px`); hamburger active at `1024px` (~600px << 1024px) | `NOT_TESTED` (unit `#313` PASS) |
| **`1280×800`** | Desktop SM | **FAIL** | `xl` nav tightened (`text-[13px]`, `gap-2.5`, `min-w-0 overflow-x-auto no-scrollbar`); `DemoAccountSwitcher` label hidden `< 2xl`; header `max-w-[1360px]` | `NOT_TESTED` (unit `#313` PASS) |
| **`1366×768`** | Laptop | **FLAKY** | Same `xl` tightening + hidden switcher role label (~120px headroom) | `NOT_TESTED` (unit `#313` PASS) |
| **`1440×900`** | Desktop | **FLAKY** | Same `xl`/`2xl` progressive layout + structured overflow capture on `/`, `/ban-do`, `/hanh-trinh-thue` | `NOT_TESTED` (unit `#313` PASS) |
| `1920×1080` | Desktop FHD | Guarded | Full `2xl` inline nav + role label cleanly fits inside `max-w-[1360px]` | `NOT_TESTED` |

## Additional Real Device Observation (Owner iOS Safari Screenshots)
- **Screenshot 1 (`/hanh-trinh-thue`)**: Connected pipeline cards clipped/overflowed right past their container on live `nestra.asia`. Fixed in `RentalJourneyPage.tsx` (`w-full max-w-full min-w-0` + wrappable stage badge). Requires re-deployment to Vercel to confirm on device.
- **Screenshot 2 (`/ban-do`)**: Map tiles rendered cleanly via OpenFreeMap.
- **Screenshot 3 (`/o-ghep`)**: Clean layout, readable pills, zero overflow visible.
- **Screenshot 4 (`/de-nghi-gia`)**: Clean cards and status tabs, zero overflow visible.
- **Screenshot 5 (`/hanh-trinh-xem-phong`)**: Clean card layout and readable controls; minor visual spacing note on heading icon alignment (non-blocking).
