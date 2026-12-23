# NESTRA — Performance Audit Report (Mega 20)

- **Version**: `3.1.0-beta.1`
- **Measurement Tool**: Node.js `fs` + `zlib.gzipSync` on Vite production output `dist/assets/`
- **Runtime Web Vitals (LCP / CLS / INP / Lighthouse)**: `NOT_TESTED` (no headless Chromium / live network probe inside sandbox).

## Production Bundle Comparison (`dist/assets/`)

| Metric | Mega 19 Baseline | Mega 20 Current | Delta |
|---|---|---|---|
| Asset file count | `77` | `77` | `0` |
| Total raw size | `6,123.4 KB` | `6,138.2 KB` | `+14.8 KB` (+0.24%) |
| Total gzip size | `1,391.0 KB` | `1,394.2 KB` | `+3.2 KB` (+0.23%) |
| `dist/assets/aistudio/` present | `false` | `false` | Clean |
| `dist/sw.js` build stamp applied | `true` | `true` | Clean |

## Top 5 Largest Chunks (Measured)

| Chunk | Raw | Gzip | Notes |
|---|---|---|---|
| `vendor-maplibre-_LEol87I.js` | `1,238.2 KB` | `289.9 KB` | Lazy-loaded MapLibre vector engine (preserved) |
| `supabaseService-Bt-5eM4K.js` | `751.2 KB` | `161.2 KB` | Supabase client + schema integration |
| `index-mL4hzDwg.js` | `609.4 KB` | `140.2 KB` | Primary app bundle |
| `vendor-react-BgvRcSt-.js` | `535.0 KB` | `100.9 KB` | React 19 runtime |
| `maplibre-gl-worker-CLgqgpg1.mjs` | `495.0 KB` | `141.9 KB` | Self-hosted MapLibre Web Worker |

## CI Artifact Optimization (Batch 12)
- Previous GitHub Actions Run #14 uploaded **~981 MB** (`video: 'retain-on-failure'` + `trace: 'retain-on-failure'` across 3 viewports × 132 tests, plus duplicate `playwright-report/` + `test-results/` uploads).
- Updated `playwright.config.ts`: `video: 'off'`, `trace: 'on-first-retry'`, `screenshot: 'only-on-failure'`.
- Updated `.github/workflows/ci.yml`: uploads `playwright-report/`, `test-results/results.json`, and `test-results/playwright-run.log` with `retention-days: 7`.
- **Expected reduction**: Major artifact size drop (exact post-change MB will be measured on next GitHub Actions run — marked `NOT_TESTED` until CI executes).

## Dependency Security Note
- Previously reported moderate advisory (`esbuild <=0.24.2`, GHSA-67mh-4wv8-2f99) is nested exclusively inside CLI/dev package `drizzle-kit@0.31.11` (`vite` uses `0.28.2`, `tsx` uses `0.25.12`). Not bundled into client `dist/`.
