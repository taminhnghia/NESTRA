# NESTRA — Vercel Beta Checklist (`https://nestra-jet-eight.vercel.app/`)

- [x] Runs cleanly with **zero external env vars** (`APP_ENV=BETA`, `DATA_MODE=DEMO_LOCAL`, `COMMERCIAL_MODE=DISABLED`).
- [x] Build command: `npm run build` · Output directory: `dist`.
- [x] `vercel.json` excludes `/api/*`, `/assets/*`, `/sw.js`, `/manifest.webmanifest`, `/robots.txt`, `/sitemap.xml`, and files with extensions from SPA rewrite.
- [x] Cache headers configured (`sw.js` no-cache, `index.html` no-cache, `/assets/*` immutable).
- [x] `public/sw.js` updated to `nestra-static-v2.2.0-beta` (network-first HTML, NESTRA-only cache cleanup, never caches `/api/*` or private routes).
- [x] Single-shot `vite:preloadError` reload recovery prevents `ChunkLoadError` loops on new deployments.
- [x] `loadState` skeleton (`INITIALIZING` / `LOADING` / `READY` / `EMPTY` / `ERROR` + Retry) eliminates the `10 rooms → 130 rooms` and `0 partners` flash.
- [x] New visitors default to `usr-seeker-1` (Guest/Seeker).
- [x] `demoRepository.ts` preserves `schemaVersion >= SCHEMA_VERSION` so user edits survive refreshes across migrations.
- [x] Beta banner shown: *"Bản thử nghiệm – Dữ liệu minh họa (chưa phát sinh giao dịch thật)"*.
- [x] `noindex, nofollow` in `index.html` + `public/robots.txt` (`Disallow: /`) prevent indexing sample listings.
- [x] Verify deep-link refresh on Vercel Preview before promoting to `nestra-jet-eight.vercel.app`.
