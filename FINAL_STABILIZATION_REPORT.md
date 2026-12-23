# NESTRA — Final Stabilization Report (3.1.0-beta.1)

**Repository**: `https://github.com/taminhnghia/NESTRA.git`  
**Production Domain**: `https://nestra.asia/`  
**Fallback Domain**: `https://nestra-jet-eight.vercel.app/`  
**Baseline Commit**: `32d393d8377fd86ff97f424ca45135fb3e0b0171`  
**Current Version**: **`3.1.0-beta.1`** (**HELD** — no bump before Gate A passes 2 consecutive clean CI runs + live checks)

## Summary of Fixes Across Mega 21 & Mega 21.1

| Area | Root Cause | Implemented Fix | Status |
|---|---|---|---|
| **CI Test 289 Blocker (Run `51305880885`)** | `NESTRA_RELEASE_STATUS.md` dropped `` `MOCK` `` and `auto-lock on debt` statements after earlier test run | Restored mandatory NESTRA Pro & tenant access policies; verified against `runtimeConfig.ts` & `nestraProSyncService.ts`; added canonical `src/config/releasePolicy.json` + Test `317` | **VERIFIED_PASS** |
| **Admin RBAC E2E Fixture Bug (`FLOW F`, `FLOW L`)** | Specs called non-existent `'usr-admin-1'` instead of seeded `'usr-admin'` | Fixed to `'usr-admin'`; added semantic `data-testid`/`data-status` safety hooks; guarded by Test `315` | **VERIFIED_PASS** (unit) / **PENDING_EXTERNAL_CI** (browser) |
| **Suspense Skeleton Race (`FLOW J` `Received: 0`, `FLOW A/I/K/L/N`)** | Empty `aria-busy="true"` fallbacks resolved `expect(main).toBeVisible()` immediately | Added `waitForRouteReady()` in `tests/e2e/helpers.ts` used across all 4 E2E spec files | **VERIFIED_PASS** (unit) / **PENDING_EXTERNAL_CI** (browser) |
| **Desktop Header Overflow (`1024–1440px`)** | 7–9 `whitespace-nowrap` inline links from `lg:` (`1024px`) + `DemoAccountSwitcher` role text (~120px) | Moved inline `<nav>` to `xl:flex` (`1280px`), drawer to `xl:hidden`, switcher label to `hidden 2xl:inline`, tightened `xl` spacing & `max-w-[1360px]` | **VERIFIED_PASS** (unit) / **PENDING_EXTERNAL_CI** (browser) |
| **Mobile Pipeline Card Overflow (`390px` iOS Safari)** | Long titles/badges pushed `RentalJourneyPage` pipeline cards past outer container; `GroupRentalPage` inputs lacked `min-w-0` | Hardened `RentalJourneyPage` (`w-full max-w-full min-w-0`, wrappable badge) and `GroupRentalPage` (`min-w-0 w-full`) | **VERIFIED_PASS** (unit) / **PENDING_EXTERNAL_CI** (browser) |
| **11-Width Responsive Coverage & Diagnostics** | Missing `375px` width and missing selector-level overflow JSON | Added `375×812` to `nestra-beta.spec.ts` (all 11 widths); added `collectOverflowDiagnostics()` uploaded by CI (`test-results/overflow-diagnostics.json`); added Test `318` | **VERIFIED_PASS** (unit) / **PENDING_EXTERNAL_CI** (browser) |
| **Unused Dependency Audit** | Check for safely removable deps | Verified `drizzle-orm`, `pg`, `firebase-admin` are actively imported by `src/db/`, `src/lib/firebase-admin.ts`, `src/middleware/auth.ts`, and `server.ts`; none removed to avoid breaking backend/ERP modules | **VERIFIED_PASS** |
| **Quality & Build Pipeline** | Exact CI parity on Node `v22.24.0` / Bun `1.4.5` | `tsc --noEmit` PASS, `API_TSC_OK`, **`318/318`** unit tests PASS, Playwright `1.66.1` lists **`147`** tests, `compile_applet` PASS, `HYGIENE_AND_SECRET_SCAN_CLEAN` | **VERIFIED_PASS** |
| **Local Chromium E2E** | Browser binary availability | `/root/.cache/ms-playwright/b` empty in sandbox | **BLOCKED** |
| **Live Production Probes** | Network access inside sandbox | External HTTPS unavailable inside sandbox | **NOT_TESTED** |
