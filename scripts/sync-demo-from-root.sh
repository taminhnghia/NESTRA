#!/usr/bin/env bash
set -euo pipefail

# Đồng bộ một chiều mã nguồn giao diện/nghiệp vụ từ thư mục gốc (OFFICIAL) sang /demo
# Vẫn GIỮ NGUYÊN toàn bộ file khóa cứng DEMO trong /demo:
#   - demo/src/config/deploymentProfile.ts
#   - demo/src/config/runtimeConfig.ts
#   - demo/api/*
#   - demo/vercel.json
#   - demo/vite.config.ts
#   - demo/package.json
#   - demo/tsconfig.json
#   - demo/index.html
#   - demo/.env.example
#   - demo/public/robots.txt
#   - demo/public/manifest.webmanifest
#   - demo/README.md

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEMO_DIR="${ROOT_DIR}/demo"
BACKUP_DIR="$(mktemp -d)"

cleanup() {
  rm -rf "${BACKUP_DIR}"
}
trap cleanup EXIT

echo "1/4 Backup các file khóa cứng của /demo..."
mkdir -p "${BACKUP_DIR}/config" "${BACKUP_DIR}/lib" "${BACKUP_DIR}/public"
cp "${DEMO_DIR}/src/config/deploymentProfile.ts" "${BACKUP_DIR}/config/deploymentProfile.ts"
cp "${DEMO_DIR}/src/config/runtimeConfig.ts" "${BACKUP_DIR}/config/runtimeConfig.ts"
cp "${DEMO_DIR}/src/lib/firebase.ts" "${BACKUP_DIR}/lib/firebase.ts"
cp "${DEMO_DIR}/public/robots.txt" "${BACKUP_DIR}/public/robots.txt"
cp "${DEMO_DIR}/public/manifest.webmanifest" "${BACKUP_DIR}/public/manifest.webmanifest"

echo "2/4 Copy src/ (bỏ db/, middleware/, firebase-admin.ts) và public/ (bỏ assets/aistudio/)..."
rm -rf "${DEMO_DIR}/src" "${DEMO_DIR}/public"
mkdir -p "${DEMO_DIR}/src" "${DEMO_DIR}/public"
cp -r "${ROOT_DIR}/src/." "${DEMO_DIR}/src/"
rm -rf "${DEMO_DIR}/src/db" "${DEMO_DIR}/src/middleware" "${DEMO_DIR}/src/lib/firebase-admin.ts"
cp -r "${ROOT_DIR}/public/." "${DEMO_DIR}/public/"
rm -rf "${DEMO_DIR}/public/assets/aistudio"

echo "3/4 Khôi phục các file khóa cứng DEMO..."
cp "${BACKUP_DIR}/config/deploymentProfile.ts" "${DEMO_DIR}/src/config/deploymentProfile.ts"
cp "${BACKUP_DIR}/config/runtimeConfig.ts" "${DEMO_DIR}/src/config/runtimeConfig.ts"
cp "${BACKUP_DIR}/src/lib/firebase.ts" "${DEMO_DIR}/src/lib/firebase.ts" 2>/dev/null || true
cp "${BACKUP_DIR}/lib/firebase.ts" "${DEMO_DIR}/src/lib/firebase.ts"
cp "${BACKUP_DIR}/public/robots.txt" "${DEMO_DIR}/public/robots.txt"
cp "${BACKUP_DIR}/public/manifest.webmanifest" "${DEMO_DIR}/public/manifest.webmanifest"

echo "4/4 Hoàn tất! Hãy kiểm tra lại bằng: cd demo && bun run lint && bun run build"
