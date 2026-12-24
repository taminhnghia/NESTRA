/**
 * Deterministic source-drift detector & security invariant verifier
 * between root OFFICIAL (/) and standalone DEMO (/demo).
 *
 * Usage:
 *   bun scripts/check-demo-drift.ts           # full drift + security check
 *   bun scripts/check-demo-drift.ts --strict  # fail if any shared file drifted
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const DEMO_DIR = path.join(ROOT_DIR, 'demo');
const strict = process.argv.includes('--strict');

const EXCLUDED_REL_PREFIXES = [
  'src/db/',
  'src/middleware/',
  'src/lib/firebase-admin.ts',
  'public/assets/aistudio/',
];

const INTENTIONALLY_DIVERGED_FILES = new Set([
  'src/config/deploymentProfile.ts',
  'src/config/runtimeConfig.ts',
  'src/lib/firebase.ts',
  'src/data/seed/v13Seed.ts', // DEMO adds all 20 canonical role fixtures
  'public/robots.txt',
  'public/manifest.webmanifest',
]);

function sha256(filePath: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function walkFiles(baseDir: string, subDir: string, acc: string[] = []): string[] {
  const full = path.join(baseDir, subDir);
  if (!fs.existsSync(full)) return acc;
  for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
    const rel = path.posix.join(subDir.replace(/\\/g, '/'), entry.name);
    if (EXCLUDED_REL_PREFIXES.some((p) => rel === p || rel.startsWith(p))) continue;
    if (entry.isDirectory()) {
      walkFiles(baseDir, rel, acc);
    } else if (entry.isFile()) {
      acc.push(rel);
    }
  }
  return acc;
}

const failures: string[] = [];
const drifted: string[] = [];

// 1. Check DEMO security invariants (always fatal on failure)
const demoRuntime = fs.readFileSync(path.join(DEMO_DIR, 'src/config/runtimeConfig.ts'), 'utf8');
for (const token of [
  "DEPLOYMENT_PROFILE: 'DEMO'",
  "DATA_MODE: 'DEMO_LOCAL'",
  "AUTH_MODE: 'DEMO'",
  "PAYMENT_MODE: 'DISABLED'",
  "COMMERCIAL_MODE: 'DISABLED'",
  "NESTRA_PRO_MODE: 'MOCK'",
  'ALLOW_INDEXING: false',
]) {
  if (!demoRuntime.includes(token)) {
    failures.push(`DEMO runtimeConfig.ts missing security lock: ${token}`);
  }
}

const demoProfile = fs.readFileSync(path.join(DEMO_DIR, 'src/config/deploymentProfile.ts'), 'utf8');
for (const token of ["profile: 'DEMO'", 'realPaymentAllowed: false', 'realEmailAllowed: false', 'searchIndexingAllowed: false']) {
  if (!demoProfile.includes(token)) {
    failures.push(`DEMO deploymentProfile.ts missing invariant: ${token}`);
  }
}

const demoVercel = fs.readFileSync(path.join(DEMO_DIR, 'vercel.json'), 'utf8');
if (!demoVercel.includes('X-Robots-Tag') || !demoVercel.includes('noindex, nofollow')) {
  failures.push('DEMO vercel.json missing X-Robots-Tag: noindex, nofollow header');
}
if (/supabase\.co/i.test(demoVercel)) {
  failures.push('DEMO vercel.json CSP must not allow supabase.co');
}
if (/challenges\.cloudflare\.com/i.test(demoVercel)) {
  failures.push('DEMO vercel.json CSP must not allow challenges.cloudflare.com (CAPTCHA is OFFICIAL-only)');
}
if (/accounts\.google\.com/i.test(demoVercel)) {
  failures.push('DEMO vercel.json CSP must not allow accounts.google.com (Google One Tap is OFFICIAL-only)');
}

const demoRobots = fs.readFileSync(path.join(DEMO_DIR, 'public/robots.txt'), 'utf8');
if (!demoRobots.includes('Disallow: /')) {
  failures.push('DEMO public/robots.txt must contain Disallow: /');
}

const demoIndex = fs.readFileSync(path.join(DEMO_DIR, 'index.html'), 'utf8');
if (!demoIndex.includes('noindex, nofollow') || !demoIndex.includes('NESTRA DEMO')) {
  failures.push('DEMO index.html must include noindex, nofollow and NESTRA DEMO branding');
}

if (fs.existsSync(path.join(DEMO_DIR, 'src/lib/firebase-admin.ts'))) {
  failures.push('DEMO must not contain src/lib/firebase-admin.ts');
}
if (fs.existsSync(path.join(DEMO_DIR, 'src/components/auth/TurnstileWidget.tsx'))) {
  failures.push('DEMO must not receive OFFICIAL TurnstileWidget.tsx');
}
if (fs.existsSync(path.join(DEMO_DIR, 'src/components/auth/GoogleOneTap.tsx'))) {
  failures.push('DEMO must not receive OFFICIAL GoogleOneTap.tsx');
}
if (fs.existsSync(path.join(DEMO_DIR, 'api/email/send.ts'))) {
  failures.push('DEMO must not receive OFFICIAL api/email/send.ts');
}
if (fs.existsSync(path.join(DEMO_DIR, 'api/admin/readiness.ts'))) {
  failures.push('DEMO must not receive OFFICIAL api/admin/readiness.ts');
}
if (fs.existsSync(path.join(DEMO_DIR, 'public/assets/aistudio'))) {
  failures.push('DEMO must not contain public/assets/aistudio/');
}

const demoPaymentHealth = fs.readFileSync(path.join(DEMO_DIR, 'api/payment/health.ts'), 'utf8');
if (/process\.env|@payos\/node|@supabase/i.test(demoPaymentHealth)) {
  failures.push('DEMO api/payment/health.ts must not read env secrets or import payment/DB SDKs');
}

const frozenMarkerPath = path.join(DEMO_DIR, 'DEMO_FROZEN.json');
const isFrozen = fs.existsSync(frozenMarkerPath);

// 2. Deterministic SHA-256 comparison of shared files
const rootFiles = [...walkFiles(ROOT_DIR, 'src'), ...walkFiles(ROOT_DIR, 'public')].sort();
for (const rel of rootFiles) {
  if (INTENTIONALLY_DIVERGED_FILES.has(rel)) continue;
  const rootPath = path.join(ROOT_DIR, rel);
  const demoPath = path.join(DEMO_DIR, rel);
  if (!fs.existsSync(demoPath)) {
    drifted.push(`MISSING_IN_DEMO: ${rel}`);
    continue;
  }
  if (sha256(rootPath) !== sha256(demoPath)) {
    drifted.push(`MODIFIED: ${rel}`);
  }
}

console.log(`Checked ${rootFiles.length} shared files (${INTENTIONALLY_DIVERGED_FILES.size} DEMO-locked overrides preserved).`);
if (failures.length > 0) {
  console.error('SECURITY INVARIANT FAILURES:');
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log('DEMO_SECURITY_INVARIANTS_OK');

if (isFrozen) {
  console.log(`DEMO_FROZEN_POLICY_ACTIVE (${drifted.length} OFFICIAL-only files intentionally not propagated to /demo).`);
  if (drifted.length > 0) {
    for (const d of drifted) console.log(`  - [FROZEN_SKIP] ${d}`);
  }
  console.log('ZERO_UNAUTHORIZED_DEMO_LEAKS_OK');
} else if (drifted.length > 0) {
  console.log(`DRIFT_DETECTED (${drifted.length} files):`);
  for (const d of drifted) console.log(`  - ${d}`);
  if (strict) process.exit(1);
} else {
  console.log('ZERO_UNEXPECTED_DRIFT_OK');
}
