# NESTRA — Performance Audit Report (Mega 21)

**Build Version**: `3.1.0-beta.1`  
**Measured Artifact**: `dist/assets/` (**77 files**, **`6,140.8 KB`** raw / **`1,394.8 KB`** gzip)  
**Delta vs Mega 20**: `+2.6 KB` raw / `+0.6 KB` gzip (semantic `data-testid`/`data-status` hooks + header breakpoint classes)

## Top 10 Production Chunks (Measured Post-Build)

| Chunk | Raw (KB) | Gzip (KB) | Notes |
|---|---:|---:|---|
| `vendor-maplibre-_LEol87I.js` | `1,238.2` | `289.9` | Lazy-loaded only on Smart Map routes |
| `supabaseService-Bt-5eM4K.js` | `751.2` | `161.2` | Connected-mode adapter (lazy / isolated) |
| `index-jNx21Iig.js` | `609.6` | `140.3` | Main app shell & customer routes |
| `vendor-react-BgvRcSt-.js` | `535.0` | `100.9` | React runtime vendor chunk |
| `maplibre-gl-worker-CLgqgpg1.mjs` | `495.0` | `141.9` | Bundled MapLibre worker (`?url` import) |
| `vendor-firebase-SBKE4iGD.js` | `354.3` | `68.1` | Still imported by `CloudAccountButton` / `OperatorERPWorkbench` (do not remove blindly) |
| `vendor-leaflet-BDFPXu6e.js` | `236.6` | `53.2` | Fallback map engine (preserved per rules) |
| `OperatorERPWorkbench-_f-lULSw.js` | `153.8` | `27.9` | Lazy-loaded operator module |
| `index-BFexrMZ4.css` | `112.2` | `16.8` | Tailwind v4 compiled styles |
| `AdminPortalPage-CN-4m-72.js` | `108.4` | `22.2` | Lazy-loaded admin portal |

## Safe Future Optimization Opportunities (Not Executed in Stabilization Cycle)
- Defer `supabaseService` chunk split further when `VITE_DATA_MODE=DEMO_LOCAL` (potential ~160 KB gzip deferral on initial boot).
- Audit whether `CloudAccountButton.tsx` still requires Firebase when Supabase Auth is the canonical Connected Beta target (`~68 KB` gzip vendor chunk).
- Keep MapLibre + Leaflet fallback intact per non-negotiable Smart Map architecture rules.

## Runtime & CI Hygiene
- `dist/assets/aistudio`: **ABSENT** (`false`)
- `dist/sw.js`: **STAMPED** (`__NESTRA_BUILD_ID__` replaced)
- Secret scan: **`SECRET_SCAN_CLEAN`**
- Playwright artifact policy: `video: 'off'`, `trace: 'on-first-retry'`, `screenshot: 'only-on-failure'`, `retention-days: 7`
