# NESTRA — Responsive Audit Report (Mega 21.1)

**Verified Target Widths (11)**: `320`, `360`, `375`, `390`, `414`, `768`, `1024`, `1280`, `1366`, `1440`, `1920`  
**Policy**: Zero global `overflow-x: hidden` hacks. Root-cause fixes at flex/grid/breakpoint boundaries + every portal table wrapped in `overflow-x-auto` (guarded by **Test `318`**).

## 11-Width Viewport Matrix

| Width × Height | Profile | Prior CI (`51299646248`) | Mega 21 / 21.1 Fix | Static Check | Browser CI |
|---|---|---|---|---|---|
| `320×568` | Phone XS | Guarded | Compact mobile strips + `RentalJourneyPage` `w-full max-w-full min-w-0` | **VERIFIED_PASS** | `PENDING_EXTERNAL_CI` |
| `360×800` | Android small | Guarded | Same mobile containment + wrappable stage badge | **VERIFIED_PASS** | `PENDING_EXTERNAL_CI` |
| **`375×812`** | iPhone SE/Mini | Added in Mega 21.1 | Added `iphone-375` to `nestra-beta.spec.ts` | **VERIFIED_PASS** | `PENDING_EXTERNAL_CI` |
| `390×844` | iPhone 14 | Guarded + live Safari screenshot | Fixed `RentalJourneyPage` pipeline card overflow + `GroupRentalPage` `min-w-0` | **VERIFIED_PASS** | `PENDING_EXTERNAL_CI` |
| `414×896` | iPhone Plus | Guarded | Same mobile containment | **VERIFIED_PASS** | `PENDING_EXTERNAL_CI` |
| `768×1024` | Tablet portrait | Guarded | Drawer active (`xl:hidden`), no cramped inline nav | **VERIFIED_PASS** | `PENDING_EXTERNAL_CI` |
| **`1024×768`** | Tablet landscape | **VERIFIED_FAIL** | Inline `<nav>` moved `lg:flex` → `xl:flex` (`1280px`); hamburger active (~600px << 1024px) | **VERIFIED_PASS** | `PENDING_EXTERNAL_CI` |
| **`1280×800`** | Desktop SM | **VERIFIED_FAIL** | Tight `xl` nav (`text-[13px]`, `gap-2.5`, `min-w-0 overflow-x-auto no-scrollbar`); switcher label hidden `< 2xl`; `max-w-[1360px]` | **VERIFIED_PASS** | `PENDING_EXTERNAL_CI` |
| **`1366×768`** | Laptop | **VERIFIED_FAIL** (flaky) | Same `xl` tightening + hidden switcher role label (~120px headroom) | **VERIFIED_PASS** | `PENDING_EXTERNAL_CI` |
| **`1440×900`** | Desktop | **VERIFIED_FAIL** (flaky) | Same `xl`/`2xl` progressive layout + structured diagnostics on `/`, `/ban-do`, `/hanh-trinh-thue` | **VERIFIED_PASS** | `PENDING_EXTERNAL_CI` |
| `1920×1080` | Desktop FHD | Guarded | Full `2xl` inline nav + role label cleanly inside `max-w-[1360px]` | **VERIFIED_PASS** | `PENDING_EXTERNAL_CI` |
