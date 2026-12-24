# NESTRA E2E Test Report

- **Date**: 2026-12-24
- **Environment**: Local AI Studio Sandbox (no Playwright Chromium binary installed; `/root/.cache/ms-playwright/b` empty)
- **Automated Unit/Integration/Security Suite**:
  - `DEPLOYMENT_PROFILE=DEMO bun run test:unit` → **335 / 335 PASS** (0 failed)
  - `DEPLOYMENT_PROFILE=OFFICIAL bun run test:unit` → **335 / 335 PASS** (0 failed)
- **Build & Static Checks**:
  - `bun scripts/check-demo-drift.ts --strict` → **PASS** (`238` shared files checked, `6` DEMO overrides preserved, `21` OFFICIAL-only files skipped, `0` leaks)
  - API TypeScript (`NodeNext`) → **PASS** (`API_TSC_OK`)
  - Demo TypeScript + hostile-env build → **PASS** (`DEMO_BUILD_OK`)
  - Root `compile_applet` → **PASS**
  - Root `lint_applet` (`tsc --noEmit`) → **PASS** (after narrowing fix in `src/services/locationService.ts`)
- **Playwright Browser E2E Suites** (`tests/e2e/`):
  - **Status**: **BLOCKED** in local sandbox (missing Chromium binary).
  - **Action Required**: Push latest branch to GitHub to execute the Desktop, Tablet (`chromium-tablet`), and Mobile Playwright E2E CI jobs and attach the passing run artifact.
