#!/usr/bin/env bash
set -euo pipefail

# Deterministic one-way sync from OFFICIAL (/) to standalone DEMO (/demo).
# Strictly preserves all DEMO-specific security locks, configs, APIs, and 20-role fixtures.
#
# Usage:
#   bash scripts/sync-demo-from-root.sh          # perform sync + verify invariants
#   bash scripts/sync-demo-from-root.sh --check  # read-only drift + security check

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEMO_DIR="${ROOT_DIR}/demo"

if [[ "${1:-}" == "--check" ]]; then
  exec bun "${ROOT_DIR}/scripts/check-demo-drift.ts" --strict
fi

if [[ -f "${DEMO_DIR}/DEMO_FROZEN.json" && "${1:-}" != "--allow-unfreeze" ]]; then
  echo "BLOCKED: Standalone /demo is FROZEN (demo/DEMO_FROZEN.json)." >&2
  echo "Do not propagate new OFFICIAL account features into /demo." >&2
  echo "Use --check to verify DEMO security invariants, or pass --allow-unfreeze only with explicit owner approval." >&2
  exit 2
fi

BACKUP_DIR="$(mktemp -d)"
cleanup() {
  rm -rf "${BACKUP_DIR}"
}
trap cleanup EXIT

PRESERVED_REL_FILES=(
  "src/config/deploymentProfile.ts"
  "src/config/runtimeConfig.ts"
  "src/lib/firebase.ts"
  "src/data/seed/v13Seed.ts"
  "public/robots.txt"
  "public/manifest.webmanifest"
)

echo "1/4 Backing up DEMO-locked security & fixture files..."
for rel in "${PRESERVED_REL_FILES[@]}"; do
  mkdir -p "${BACKUP_DIR}/$(dirname "${rel}")"
  cp "${DEMO_DIR}/${rel}" "${BACKUP_DIR}/${rel}"
done

echo "2/4 Syncing shared src/ & public/ (excluding server-only & OFFICIAL-only files)..."
rm -rf "${DEMO_DIR}/src" "${DEMO_DIR}/public"
mkdir -p "${DEMO_DIR}/src" "${DEMO_DIR}/public"
cp -r "${ROOT_DIR}/src/." "${DEMO_DIR}/src/"
rm -rf \
  "${DEMO_DIR}/src/db" \
  "${DEMO_DIR}/src/middleware" \
  "${DEMO_DIR}/src/lib/firebase-admin.ts"
cp -r "${ROOT_DIR}/public/." "${DEMO_DIR}/public/"
rm -rf "${DEMO_DIR}/public/assets/aistudio"

echo "3/4 Restoring DEMO-locked security & fixture files..."
for rel in "${PRESERVED_REL_FILES[@]}"; do
  mkdir -p "${DEMO_DIR}/$(dirname "${rel}")"
  cp "${BACKUP_DIR}/${rel}" "${DEMO_DIR}/${rel}"
done

echo "4/4 Verifying DEMO security invariants & zero unexpected drift..."
bun "${ROOT_DIR}/scripts/check-demo-drift.ts" --strict
