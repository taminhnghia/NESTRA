# NESTRA — E2E Failure Matrix (Final Patch: Owner & Host RBAC)

**Baseline Commit**: `cc37ff1a7f2bf533da38b07032212d26c6260d8f`  
**Verified GitHub Actions Run**: **`51323809724`** · Browser Job: **`158554064609`**  
**Actual External CI Results on `51323809724`**: `QUALITY_CHECK`: **PASS** · `BUILD_CHECK`: **PASS** · Vercel deployment: **PASS** · Browser E2E: **`141 PASS, 6 FAIL, 147 total`** (all responsive viewport checks **PASS**; `FLOW A, D, F, J, L, N` **PASS**).

## Remaining 6-Failure Matrix (`51323809724` / `158554064609`)

| # | Test Name | Project / Viewport | Failure Point | Expected State | Actual State | Root Cause | Implemented Fix | Status |
|---|---|---|---|---|---|---|---|---|
| 1 | `FLOW C` | `chromium-desktop` (`1440×900`) | `flows-a-to-f.spec.ts:116` | Landlord `/host` + Owner `/owner/dashboard` | `usr-owner-1` rejected on `/host`; Owner Portal regex expected `chủ nhà` instead of `Chủ sở hữu`/`Bất động sản`/`Đối soát` | Test conflated `property_owner` (`usr-owner-1`) with `landlord` (`usr-landlord-1`) | Test `usr-landlord-1` on `/host` (`host-portal`, buildings, rooms, bookings, reload) + `usr-owner-1` on `/owner/dashboard` (semantic tabs) | **PENDING_EXTERNAL_CI** |
| 2 | `FLOW C` | `chromium-tablet` (`768×1024`) | `flows-a-to-f.spec.ts:116` | Same as #1 | Same as #1 | Same as #1 | Same as #1 | **PENDING_EXTERNAL_CI** |
| 3 | `FLOW C` | `chromium-mobile` (`390×844`) | `flows-a-to-f.spec.ts:116` | Same as #1 | Same as #1 | Same as #1 | Same as #1 | **PENDING_EXTERNAL_CI** |
| 4 | `FLOW I` | `chromium-desktop` (`1440×900`) | `flows-i-to-o.spec.ts:34` | Owner/Host workspace labels & `DEMO_LOCAL` | `/host` correctly displayed `"Bạn không có quyền truy cập khu vực này."` for `Nguyễn An Demo – Chủ sở hữu` | Test expected `property_owner` to access direct-landlord `/host` route | Assert Owner allowed on `/owner/dashboard`, assert `unauthorized-panel` on `/host`, switch to `usr-landlord-1`, verify `/host` controls + isolation (`owner-portal-empty`) + reload persistence | **PENDING_EXTERNAL_CI** |
| 5 | `FLOW I` | `chromium-tablet` (`768×1024`) | `flows-i-to-o.spec.ts:34` | Same as #4 | Same as #4 | Same as #4 | Same as #4 | **PENDING_EXTERNAL_CI** |
| 6 | `FLOW I` | `chromium-mobile` (`390×844`) | `flows-i-to-o.spec.ts:34` | Same as #4 | Same as #4 | Same as #4 | Same as #4 | **PENDING_EXTERNAL_CI** |

- **Resolved from Prior Run `51312002550` (`123 PASS, 24 FAIL`)**: `FLOW A`, `FLOW D`, `FLOW F`, `FLOW J`, `FLOW L`, `FLOW N` (18/24 failures) all **VERIFIED_PASS** in Run `51323809724`.
- **RBAC Preserved**: Zero route guards weakened; `property_owner` remains strictly denied on `/host`.
- **Local Verification**: Unit/regression tests `320/320` (Test `#320` locks down Owner vs Landlord/Host RBAC and Google OAuth safeguards); local Chromium E2E **`BLOCKED`** (no Chromium binary in sandbox).
