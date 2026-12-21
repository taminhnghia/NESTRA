# KNOWN_ISSUES.md

- **Version**: `3.0.0-beta.1`
- **Date**: `2026-12-21`

## Open Issues & Severity
- **P0**: None identified in automated business tests (`200/200 PASS`) or static TypeScript analysis (`0 errors`).
- **P1**:
  - **Browser E2E Runtime Unavailable**: Automated headless Chromium E2E tests (`tests/e2e/nestra-beta.spec.ts`) could not execute in this container (`BLOCKED`). Must be run locally or in CI before promoting to `BROWSER TESTS VERIFIED`.
- **P2**:
  - `src/contexts/AppStoreContext.tsx` and `src/App.tsx` remain relatively large orchestration modules (`index-*.js` entry bundle = `494.60 kB`, safely below `500 kB` target but close to ceiling — future feature additions should split into lazy chunks).
  - Unreferenced generated image `src/assets/images/nestra_brand_avatar_1797854218686.jpg` can be removed in future cleanup (does not affect `index-*.js` bundle).
- **P3**:
  - Support contact email (`demo-support@nestra.local`) and hotline string are intentional Beta placeholders pending official commercial support confirmation.
