# Package Manager Unification Decision

- **Chosen Package Manager**: **Bun (`bun@1.4.5`)**
- **Committed Lockfile**: `bun.lock` (127,796 bytes)
- **Removed Conflict**: `package-lock.json` does not exist in this workspace; running `npm ci` in `.github/workflows/ci.yml` caused deterministic CI failure.

## Changes Applied
1. `package.json`: Added `"packageManager": "bun@1.4.5"`, updated `test:all` to `bun run test:unit && bun run test:e2e`.
2. `vercel.json`: Added `"installCommand": "bun install --frozen-lockfile"` and `"buildCommand": "bun run build"`.
3. `.github/workflows/ci.yml`: Replaced `setup-node` + `npm ci` with `oven-sh/setup-bun@v2` (`1.4.5`) + `bun install --frozen-lockfile`, split into 3 strict jobs (`QUALITY_CHECK`, `BUILD_CHECK`, `BROWSER_E2E`), removed any acceptance failure swallowing, and uploaded `playwright-report/` & `test-results/`.
