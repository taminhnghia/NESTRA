# NESTRA — E2E & CI Root Cause Report (Mega 21.1)

## Root Cause #6 (NEW — Verified CI Blocker Run `51305880885`, Job `158492305008`)
- **Affected**: `QUALITY_CHECK` → `tests/businessRules.test.ts:6400` (**Test 289**)
- **Category**: `DOC_POLICY_REGRESSION` (process ordering bug)
- **Evidence**: Mega 21 overwrote `NESTRA_RELEASE_STATUS.md` in step 6 *after* running unit tests in step 5, removing backticked `` `MOCK` `` and the explicit `auto-lock on debt` prohibition wording required by Test 289.
- **Fix**:
  1. Restored all mandatory NESTRA Pro `MOCK`, biometrics, fingerprint template, smart-lock credential, private camera, **no auto-lock on debt**, and never-deny-physical-access statements in `NESTRA_RELEASE_STATUS.md`.
  2. Verified runtime enforcement in `src/config/runtimeConfig.ts:95-97` and `src/services/nestraProSyncService.ts:115-132,328-350`.
  3. Added canonical `src/config/releasePolicy.json` + **Test `317`** cross-checking manifest, `package.json`, runtime config, bridge, and release status doc.
  4. Executed full CI checks **after** all final doc updates.

## Prior Root Causes (#1–#5 from Mega 21 — All Fixed & Preserved)
1. **Wrong Admin Demo ID (`usr-admin-1` → `usr-admin`)** — `FLOW F`, `FLOW L` (`TEST_FIXTURE_BUG`).
2. **React.lazy `<Suspense>` Skeleton Race (`Received: 0`)** — `FLOW J`, `FLOW A/I/K/L/N` (`ASYNC_RENDERING`).
3. **Desktop/Laptop Header Horizontal Overflow (`1024–1440px`)** — `Header.tsx` `lg:flex` → `xl:flex` + `DemoAccountSwitcher` `hidden 2xl:inline` (`RESPONSIVE_OVERFLOW`).
4. **Mobile Card & Grid Overflow** — `RentalJourneyPage` pipeline cards + `GroupRentalPage` `min-w-0` (`RESPONSIVE_OVERFLOW`).
5. **Empty `/so-sanh` Modal & Missing Semantic Hooks** — Added `data-testid`/`data-status` across portals and upgraded `FLOW A/K/L/N` (`STALE_TEST_EXPECTATION`).
