import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  ALL_29_RESOURCES,
  buildParameterizedInsertSql,
  createUnifiedResource,
  deleteUnifiedResource,
  getUnifiedResourceById,
  listUnifiedResource,
  updateUnifiedResource,
} from '../shared/unified/businessResourceRouter';
import { ALL_18_COMMANDS, executeUnifiedCommand } from '../shared/unified/commandEngine';
import { simulatePayOSFlow } from '../shared/unified/payosSimulator';
import { computeUnifiedBIReport } from '../shared/unified/biReporting';
import { createUnifiedMemoryStore, DomainError, type AuthContext } from '../shared/unified/types';
import { ALL_TRANSLATION_KEYS, FLAT_TRANSLATIONS } from '../src/i18n/translations';
import {
  ALL_APP_LANGS,
  formatLocaleCurrency,
  formatLocaleDate,
  normalizeAppLang,
  searchLocales,
} from '../src/i18n/localeMeta';
import { parsePathname } from '../src/utils/router';
import { buildRoleMobileNavItems } from '../src/components/MobileBottomNav';
import { generateSeedSummary } from '../scripts/seed-v4-dataset';
import {
  getPayosEnvConfig,
  getServerPaymentHealthSnapshot,
  getServerSupabaseEnvConfig,
  isPaymentTestUserAllowed,
  parsePaymentTestAllowlist,
} from '../api/_lib/paymentEnv';
import { Compass } from 'lucide-react';

let passed = 0;
async function test(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed += 1;
  console.log(`PASS  ${name}`);
}

const ORG_A = 'org-alpha';
const ORG_B = 'org-beta';
const ownerCtx: AuthContext = { userId: 'u-owner-1', organizationId: ORG_A, role: 'org_owner', email: 'owner@nestra.test' };
const brokerCtx: AuthContext = { userId: 'u-broker-1', organizationId: ORG_A, role: 'broker', email: 'broker@nestra.test' };
const partnerCtx: AuthContext = { userId: 'u-partner-1', organizationId: ORG_A, role: 'partner' };
const providerCtx: AuthContext = { userId: 'u-provider-1', organizationId: ORG_A, role: 'service_provider' };
const tenantCtx: AuthContext = { userId: 'u-tenant-1', organizationId: ORG_A, role: 'tenant' };
const otherOrgCtx: AuthContext = { userId: 'u-other-1', organizationId: ORG_B, role: 'org_owner' };

await test('V4-01. Registry exposes all 29 canonical business resources and enforces partner vs provider separation', () => {
  assert.equal(ALL_29_RESOURCES.length, 29);
  const store = createUnifiedMemoryStore();

  // Partner can write minimart_products, cannot write maintenance_tickets
  const prod = createUnifiedResource(store, partnerCtx, 'minimart_products', {
    sku: 'SKU-01',
    name: 'Nước suối 500ml',
    cost_price_vnd: 4000,
    sale_price_vnd: 8000,
    stock_qty: 20,
    active: true,
  });
  assert.ok(prod.id);
  assert.throws(
    () => createUnifiedResource(store, partnerCtx, 'maintenance_tickets', { title: 'Fix AC' }),
    (err: unknown) => err instanceof DomainError && err.status === 403
  );

  // Service provider can write maintenance_tickets, cannot write minimart_products
  const tk = createUnifiedResource(store, providerCtx, 'maintenance_tickets', { title: 'Sửa điều hòa', cost_vnd: 300000 });
  assert.ok(tk.id);
  assert.throws(
    () => createUnifiedResource(store, providerCtx, 'minimart_products', { sku: 'X', name: 'Bad' }),
    (err: unknown) => err instanceof DomainError && err.status === 403
  );
});

await test('V4-02. Resource CRUD enforces org isolation, immutable guards, parameterized SQL, and closed-period lock', () => {
  const store = createUnifiedMemoryStore();
  const inv = createUnifiedResource(store, ownerCtx, 'invoices', {
    code: 'INV-001',
    period: '2026-11',
    total_vnd: 5000000,
    status: 'ISSUED',
  });
  assert.equal(listUnifiedResource(store, ownerCtx, 'invoices').total, 1);
  assert.equal(listUnifiedResource(store, otherOrgCtx, 'invoices').total, 0);
  assert.throws(() => getUnifiedResourceById(store, otherOrgCtx, 'invoices', inv.id), DomainError);

  // Close period then block direct invoice edit/delete
  executeUnifiedCommand(store, ownerCtx, 'PERIOD_CLOSE', { period: '2026-11' });
  assert.throws(
    () => updateUnifiedResource(store, ownerCtx, 'invoices', inv.id, { total_vnd: 1 }),
    (err: unknown) => err instanceof DomainError && err.code === 'PERIOD_CLOSED'
  );
  assert.throws(
    () => deleteUnifiedResource(store, ownerCtx, 'invoices', inv.id),
    (err: unknown) => err instanceof DomainError && err.code === 'PERIOD_CLOSED'
  );

  // Immutable ledger/audit/signature blocked from direct write
  for (const imm of ['ledger_entries', 'audit_logs', 'contract_signatures']) {
    assert.throws(
      () => createUnifiedResource(store, ownerCtx, imm, { note: 'tamper' }),
      (err: unknown) => err instanceof DomainError && err.code === 'IMMUTABLE_RESOURCE'
    );
  }

  // Parameterized SQL blocks disallowed columns
  const okPlan = buildParameterizedInsertSql('rooms', ORG_A, { code: 'P101', base_rent_vnd: 3500000 });
  assert.ok(okPlan.sql.includes('$1') && okPlan.sql.includes('$2') && okPlan.params.length === 3);
  assert.throws(() => buildParameterizedInsertSql('rooms', ORG_A, { is_super_admin: true }), DomainError);
});

await test('V4-03. All 18 commands execute with idempotency, conflict checks, self-approval block, and double-booking protection', () => {
  assert.equal(ALL_18_COMMANDS.length, 18);
  const store = createUnifiedMemoryStore();

  // Seed a room & minimart product
  const room = createUnifiedResource(store, ownerCtx, 'rooms', { code: 'P201', base_rent_vnd: 4500000, occupancy_status: 'AVAILABLE' });
  const prod = createUnifiedResource(store, ownerCtx, 'minimart_products', {
    sku: 'WATER', name: 'Water', cost_price_vnd: 5000, sale_price_vnd: 10000, stock_qty: 10, active: true,
  });

  // 1. CONTRACT_CREATE + idempotent replay + conflict
  const c1 = executeUnifiedCommand(store, ownerCtx, 'CONTRACT_CREATE', {
    roomId: room.id, tenantId: 't-1', monthlyRentVnd: 4500000, depositVnd: 4500000, startDate: '2026-12-01', endDate: '2027-11-30',
  }, { idempotencyKey: 'k-contract-1' });
  assert.equal(c1.status, 201);
  const c1Replay = executeUnifiedCommand(store, ownerCtx, 'CONTRACT_CREATE', {
    roomId: room.id, tenantId: 't-1', monthlyRentVnd: 4500000, depositVnd: 4500000, startDate: '2026-12-01', endDate: '2027-11-30',
  }, { idempotencyKey: 'k-contract-1' });
  assert.equal(c1Replay.replayed, true);
  assert.throws(
    () => executeUnifiedCommand(store, ownerCtx, 'CONTRACT_CREATE', {
      roomId: room.id, tenantId: 't-2', monthlyRentVnd: 5000000, depositVnd: 0, startDate: '2026-12-01', endDate: '2027-11-30',
    }, { idempotencyKey: 'k-contract-1' }),
    (err: unknown) => err instanceof DomainError && err.code === 'IDEMPOTENCY_CONFLICT'
  );
  const contractId = (c1.data.contract as { id: string }).id;

  // Unauthorized command rejected
  assert.throws(
    () => executeUnifiedCommand(store, tenantCtx, 'INVOICE_ISSUE', { contractId, totalVnd: 1000 }),
    (err: unknown) => err instanceof DomainError && err.status === 403
  );

  // 2. CONTRACT_RENEW
  const renewed = executeUnifiedCommand(store, ownerCtx, 'CONTRACT_RENEW', {
    contractId, newEndDate: '2028-11-30', newMonthlyRentVnd: 4800000, expectedRevision: 1,
  });
  assert.equal(renewed.status, 200);

  // 3. INVOICE_ISSUE + 4. PAYMENT_POST + 5. PAYMENT_HISTORY + 6. PAYMENT_REVERSE
  const inv = executeUnifiedCommand(store, ownerCtx, 'INVOICE_ISSUE', {
    contractId, period: '2026-12', totalVnd: 4800000,
  });
  const invoiceId = (inv.data.invoice as { id: string }).id;
  const pay = executeUnifiedCommand(store, ownerCtx, 'PAYMENT_POST', {
    invoiceId, amountVnd: 4800000, provider: 'BANK_TRANSFER',
  });
  const paymentId = (pay.data.payment as { id: string }).id;
  assert.equal(executeUnifiedCommand(store, tenantCtx, 'PAYMENT_HISTORY', { invoiceId }).data.total, 1);
  assert.equal(executeUnifiedCommand(store, ownerCtx, 'PAYMENT_REVERSE', { paymentId, reason: 'Bank reversal test' }).status, 200);

  // 7. OWNER_SETTLEMENT
  const settle = executeUnifiedCommand(store, ownerCtx, 'OWNER_SETTLEMENT', {
    ownerUserId: 'u-prop-owner', buildingId: 'b-1', period: '2026-12', grossRentCollectedVnd: 10000000, operatingExpenseVnd: 1000000, managementFeePercent: 10,
  });
  assert.equal((settle.data.settlement as { net_payable_vnd: number }).net_payable_vnd, 8000000);

  // 8. BROKER_COMMISSION blocks self-approval
  assert.throws(
    () => executeUnifiedCommand(store, ownerCtx, 'BROKER_COMMISSION', {
      contractId, brokerUserId: ownerCtx.userId, amountVnd: 500000,
    }),
    (err: unknown) => err instanceof DomainError && err.code === 'SELF_APPROVAL_FORBIDDEN'
  );
  assert.equal(
    executeUnifiedCommand(store, ownerCtx, 'BROKER_COMMISSION', {
      contractId, brokerUserId: brokerCtx.userId, amountVnd: 500000,
    }).status,
    201
  );

  // 9. MINIMART_ORDER deducts stock
  const order = executeUnifiedCommand(store, tenantCtx, 'MINIMART_ORDER', { items: [{ productId: prod.id, qty: 3 }] });
  assert.equal((order.data.order as { total_vnd: number }).total_vnd, 30000);

  // 10. RESERVATION_CREATE blocks overlapping double-booking
  const r1 = executeUnifiedCommand(store, ownerCtx, 'RESERVATION_CREATE', {
    roomId: room.id, prospectName: 'Guest A', checkInDate: '2027-01-10', checkOutDate: '2027-01-20',
  });
  assert.equal(r1.status, 201);
  assert.throws(
    () => executeUnifiedCommand(store, ownerCtx, 'RESERVATION_CREATE', {
      roomId: room.id, prospectName: 'Guest B', checkInDate: '2027-01-15', checkOutDate: '2027-01-25',
    }),
    (err: unknown) => err instanceof DomainError && err.code === 'RESERVATION_OVERLAP'
  );

  // 11. CONTRACT_SIGN creates immutable hash
  const signed = executeUnifiedCommand(store, tenantCtx, 'CONTRACT_SIGN', { contractId, signerName: 'Tenant One' });
  assert.equal(String((signed.data.signature as { evidence_hash: string }).evidence_hash).length, 64);

  // 12. EMAIL_DISPATCH + 13. EMAIL_TEMPLATE_PREVIEW (6 locales) + 14. CONNECT_RETRY_DLQ
  assert.equal(executeUnifiedCommand(store, ownerCtx, 'EMAIL_DISPATCH', { to: 'user@nestra.test', templateCode: 'OPS_ALERT' }).status, 202);
  for (const locale of ALL_APP_LANGS) {
    const prev = executeUnifiedCommand(store, ownerCtx, 'EMAIL_TEMPLATE_PREVIEW', {
      templateCode: 'INVOICE_ISSUED', language: locale, vars: { period: '2026-12', amount: '4.800.000 ₫' },
    });
    assert.ok(String(prev.data.body).includes('2026-12'));
  }
  store.connectDlq.push({ id: 'dlq-1', organization_id: ORG_A, event_type: 'ROOM_UPDATED', status: 'DEAD_LETTER', attempts: 1 });
  assert.equal((executeUnifiedCommand(store, ownerCtx, 'CONNECT_RETRY_DLQ', { eventId: 'dlq-1' }).data.event as { status: string }).status, 'RETRY_QUEUED');

  // 15. PAYOS_STATUS + 16. PAYOS_CANCEL
  assert.equal(executeUnifiedCommand(store, ownerCtx, 'PAYOS_STATUS', { orderCode: 'ORD-X' }).status, 200);
  assert.equal(executeUnifiedCommand(store, ownerCtx, 'PAYOS_CANCEL', { orderCode: 'ORD-X' }).status, 200);

  // 17. BI excludes refundable deposit from revenue/NOI
  const bi = computeUnifiedBIReport(store, ORG_A, '2026-12');
  assert.equal(bi.depositLiabilityHeldVnd, 4500000);
  assert.equal(bi.recognizedRentRevenueVnd, 4800000);

  // 18. RESIDENT_CHECKOUT + PERIOD_CLOSE
  assert.equal(executeUnifiedCommand(store, ownerCtx, 'RESIDENT_CHECKOUT', { contractId, refundVnd: 4500000, forfeitVnd: 0 }).status, 200);
  assert.equal(executeUnifiedCommand(store, ownerCtx, 'PERIOD_CLOSE', { period: '2026-12' }).status, 200);
});

await test('V4-04. Isolated payOS simulator covers all 8 scenarios and refuses frontend redirect bypass', () => {
  const store = createUnifiedMemoryStore();

  assert.throws(
    () => simulatePayOSFlow(store, {
      organizationId: ORG_A, invoiceId: 'inv-1', orderCode: 'S-1', expectedAmountVnd: 1000000, scenario: 'success', fromFrontendRedirect: true,
    }),
    (err: unknown) => err instanceof DomainError && err.code === 'FRONTEND_REDIRECT_UNTRUSTED'
  );

  // Scenario: success -> duplicate -> out-of-order -> refund
  const paid = simulatePayOSFlow(store, { organizationId: ORG_A, invoiceId: 'inv-1', orderCode: 'S-OK', expectedAmountVnd: 1000000, scenario: 'success' });
  assert.equal(paid.status, 'PAID');
  assert.equal(paid.ledgerNamespace, 'SIMULATED_LEDGER');
  const dup = simulatePayOSFlow(store, { organizationId: ORG_A, invoiceId: 'inv-1', orderCode: 'S-OK', expectedAmountVnd: 1000000, scenario: 'duplicate' });
  assert.equal(dup.status, 'PAID');
  const ooo = simulatePayOSFlow(store, { organizationId: ORG_A, invoiceId: 'inv-1', orderCode: 'S-OK', expectedAmountVnd: 1000000, scenario: 'out-of-order' });
  assert.equal(ooo.status, 'PAID');
  const ref = simulatePayOSFlow(store, { organizationId: ORG_A, invoiceId: 'inv-1', orderCode: 'S-OK', expectedAmountVnd: 1000000, scenario: 'refund' });
  assert.equal(ref.status, 'REFUNDED');

  // Scenarios: underpaid, cancel, expired, offline
  assert.equal(simulatePayOSFlow(store, { organizationId: ORG_A, invoiceId: 'inv-2', orderCode: 'S-LOW', expectedAmountVnd: 1000000, scenario: 'underpaid', receivedAmountVnd: 400000 }).status, 'UNDERPAID');
  assert.equal(simulatePayOSFlow(store, { organizationId: ORG_A, invoiceId: 'inv-3', orderCode: 'S-CAN', expectedAmountVnd: 1000000, scenario: 'cancel' }).status, 'CANCELLED');
  assert.equal(simulatePayOSFlow(store, { organizationId: ORG_A, invoiceId: 'inv-4', orderCode: 'S-EXP', expectedAmountVnd: 1000000, scenario: 'expired' }).status, 'EXPIRED');
  assert.equal(simulatePayOSFlow(store, { organizationId: ORG_A, invoiceId: 'inv-5', orderCode: 'S-OFF', expectedAmountVnd: 1000000, scenario: 'offline' }).status, 'OFFLINE_RETRY_QUEUED');

  // Zero real ledger entries written
  assert.equal((store.tables.ledger_entries ?? []).length, 0);
  assert.ok(store.simulatedLedger.length >= 3);
});

await test('V4-05. 6-display i18n parity (vi, en, zh-Hans, zh-Hant, ko, ru) with distinct Chinese scripts and preserved currency', () => {
  assert.deepEqual([...ALL_APP_LANGS], ['vi', 'en', 'zh-Hans', 'zh-Hant', 'ko', 'ru']);
  for (const locale of ALL_APP_LANGS) {
    const missing = ALL_TRANSLATION_KEYS.filter((k) => !FLAT_TRANSLATIONS[locale][k]?.trim());
    assert.deepEqual(missing, [], `Locale ${locale} missing keys: ${missing.join(', ')}`);
  }
  assert.notEqual(FLAT_TRANSLATIONS['zh-Hans'].heroHeadline, FLAT_TRANSLATIONS['zh-Hant'].heroHeadline);
  assert.equal(normalizeAppLang('zh-TW'), 'zh-Hant');
  assert.equal(normalizeAppLang('zh-CN'), 'zh-Hans');
  assert.equal(normalizeAppLang('vi'), 'vi');
  assert.equal(normalizeAppLang('en'), 'en');
  assert.ok(searchLocales('繁體').some((l) => l.code === 'zh-Hant'));
  assert.ok(searchLocales('русский').some((l) => l.code === 'ru'));

  // Currency code preserved regardless of UI language
  assert.ok(formatLocaleCurrency(4500000, 'ko', 'VND').includes('4,500,000'));
  assert.ok(formatLocaleCurrency(4500000, 'ru', 'VND').includes('₫') || formatLocaleCurrency(4500000, 'ru', 'VND').includes('VND'));
  assert.ok(formatLocaleDate('2026-12-29T00:00:00Z', 'zh-Hant').length > 0);
});

await test('V4-06. Route aliases, max-5 role mobile nav, tenant safety copy, and deterministic seed generator', () => {
  assert.equal(parsePathname('/studio').name, 'search');
  assert.equal(parsePathname('/partner/orders').name, 'partners');
  assert.equal(parsePathname('/provider/jobs').section, 'provider');
  assert.equal(parsePathname('/qr/abc-123').section, 'qr');
  assert.equal(parsePathname('/tools/rental-business-simulator').section, 'simulator');
  assert.equal(parsePathname('/auth').name, 'auth_login');

  const labels = { explore: 'E', map: 'M', saved: 'S', account: 'A', host: 'H', owner: 'O', broker: 'B', tenant: 'T', admin: 'Ad', partner: 'P' };
  for (const r of ['home', 'host', 'host_sub', 'owner', 'broker', 'tenant', 'admin'] as const) {
    assert.ok(buildRoleMobileNavItems(r, 3, labels).length <= 5, `Role ${r} exceeded 5 bottom nav items`);
  }

  const tenantSrc = fs.readFileSync('src/components/TenantPortalPage.tsx', 'utf8');
  assert.ok(tenantSrc.includes('MÔ PHỎNG') && tenantSrc.includes('tự động khóa cửa'));

  const s1 = generateSeedSummary('batch-test', 'ci');
  const s2 = generateSeedSummary('batch-test', 'ci');
  assert.deepEqual(s1, s2);
  assert.equal(s1.spec.constraintsVerified.noNegativeRent, true);
  assert.equal(s1.spec.constraintsVerified.noDuplicateRoomCodes, true);
  const full = generateSeedSummary('batch-full', 'full');
  assert.equal(full.spec.months, 24);
  assert.equal(full.spec.areas, 34);
  assert.equal(full.spec.rooms, 10000);
});

await test('V4-07. NESTRA_UNIFIED_SETUP.sql secures 52 tables, 5 unpolicied tables, zero DROP TABLE, and verified-only admin RPC', () => {
  const setupSql = fs.readFileSync('NESTRA_UNIFIED_SETUP.sql', 'utf8');
  assert.ok(!/\bDROP\s+TABLE\b/i.test(setupSql), 'Must never DROP TABLE');
  assert.ok(!/(^|;)\s*TRUNCATE\b|\bTRUNCATE\s+TABLE\b/im.test(setupSql), 'Must never execute TRUNCATE');

  const unpolicied5 = [
    'user_profiles',
    'subscription_plans',
    'rate_limit_buckets',
    'replay_nonces',
    'schema_migrations',
  ];
  for (const tbl of unpolicied5) {
    assert.ok(setupSql.includes(`public.${tbl}`), `Missing policy/RLS coverage for ${tbl}`);
  }
  assert.ok(setupSql.includes('USING (FALSE)'), 'Internal tables must deny client access');
  assert.ok(setupSql.includes('email_confirmed_at IS NULL'), 'Super admin bootstrap must require verified email');
  assert.ok(setupSql.includes('auto_lock_on_debt_forbidden'), 'Must forbid auto-lock on debt');
  assert.ok(setupSql.includes('REVOKE ALL ON FUNCTION public.nestra_bootstrap_super_admin_verified'), 'Bootstrap RPC must be restricted');
  assert.ok(setupSql.includes('REVOKE ALL ON FUNCTION public.nestra_verify_unified_schema'), 'Schema audit RPC must be restricted');

  const match = setupSql.match(/v_expected_tables TEXT\[\] := ARRAY\[([\s\S]*?)\];/);
  assert.ok(match, 'Must list expected 52 tables');
  const tables = match[1].match(/'([a-z0-9_]+)'/g) ?? [];
  assert.equal(new Set(tables).size, 52, `Expected exactly 52 unique tables, got ${new Set(tables).size}`);
});

await test('V4-08. NESTRA_UNIFIED_SEED.sql and CLEANUP.sql default to MEDIUM, stay isolated, unverified, and consistent', () => {
  const seedSql = fs.readFileSync('NESTRA_UNIFIED_SEED.sql', 'utf8');
  assert.ok(seedSql.includes("v_tier TEXT := 'MEDIUM'"), 'Default tier must be MEDIUM');
  assert.ok(seedSql.includes("v_batch TEXT := 'EXP_MASTER_V4'"));
  assert.ok(seedSql.includes('v_props := 1000') && seedSql.includes('v_rooms := 10000') && seedSql.includes('v_listings := 5000'));
  assert.ok(seedSql.includes('v_contracts := 8000') && seedSql.includes('v_invoices := 50000') && seedSql.includes('v_payments := 30000'));
  assert.ok(seedSql.includes('v_products := 2000') && seedSql.includes('v_months := 24'));
  assert.ok(!/INSERT\s+INTO\s+auth\.users/i.test(seedSql), 'Must never insert into auth.users');
  // City-accurate coordinates for all 6 cities
  for (const city of ['TP. Hồ Chí Minh', 'Hà Nội', 'Đà Nẵng', 'Cần Thơ', 'Hải Phòng', 'Huế']) {
    assert.ok(seedSql.includes(`'${city}'`), `Missing city center coords for ${city}`);
  }
  assert.ok(seedSql.includes('v_base_lats') && seedSql.includes('v_base_lngs') && seedSql.includes('v_wards_by_city'));
  // Unverified coords & unpublished marketplace isolation
  assert.ok(seedSql.includes("'DEMO'"), 'Listings must use location_source = DEMO');
  assert.ok(!seedSql.includes("'MANUAL_CONFIRMED'"), 'Sample coords must never be marked MANUAL_CONFIRMED');
  assert.ok(seedSql.includes('location_confirmed, location_updated_at'), 'Must explicitly set location_confirmed = FALSE');
  assert.ok(seedSql.includes('SEED_INVARIANT_FAILED'), 'Must run post-seed invariant verification');
  // Dynamic user_profiles -> auth.users FK guard
  assert.ok(seedSql.includes('v_profiles_require_auth_fk'));
  assert.ok(seedSql.includes("con.confrelid = 'auth.users'::regclass"));
  // Simulated payments never pretend webhook_verified or PAYOS
  assert.ok(seedSql.includes("'MANUAL_ADJUSTMENT'"), 'Simulated payments must not use PAYOS provider');
  assert.ok(seedSql.includes('webhook_verified'), 'Payments insert must explicitly set webhook_verified = FALSE');
  assert.ok(seedSql.includes('idempotency_key'), 'payments insert must include idempotency_key');
  assert.ok(seedSql.includes('city'), 'organizations insert must include city');

  const cleanupSql = fs.readFileSync('NESTRA_UNIFIED_CLEANUP.sql', 'utf8');
  assert.ok(cleanupSql.trimEnd().endsWith('ROLLBACK;'), 'Cleanup must default to ROLLBACK;');
  assert.ok(cleanupSql.includes("experience_batch_id = 'EXP_MASTER_V4'"));
  assert.ok(cleanupSql.includes('remaining_exp_rows_should_be_zero'));
  assert.ok(cleanupSql.includes('auth_sandbox_users'));
  assert.ok(cleanupSql.includes('organization_memberships'));
  assert.ok(!/DELETE\s+FROM\s+public\.[a-z_]+\s*;/i.test(cleanupSql), 'Every DELETE must be strictly scoped');
});

await test('V4-09. /api/v1/* endpoints use live unifiedSupabaseService instead of fixed-503 placeholders', () => {
  for (const file of ['api/v1/resource.ts', 'api/v1/commands.ts', 'api/v1/bi.ts', 'api/v1/saas.ts']) {
    const src = fs.readFileSync(file, 'utf8');
    assert.ok(src.includes('unifiedSupabaseService'), `${file} must wire unifiedSupabaseService`);
  }
});

await test('V4-10. payOS controlled live-test allowlist enforces isolation without leaking raw emails', () => {
  const baseEnv = {
    DEPLOYMENT_PROFILE: 'OFFICIAL',
    PAYMENT_MODE: 'LIVE',
    REAL_PAYMENT_ENABLED: 'true',
    COMMERCIAL_ENABLED: 'false',
    PAYOS_CLIENT_ID: 'cid',
    PAYOS_API_KEY: 'key',
    PAYOS_CHECKSUM_KEY: 'chk',
    APP_BASE_URL: 'https://nestra-jet-eight.vercel.app',
    PAYMENT_TEST_ALLOWLIST_EMAILS: ' QA1@Nestra.Asia , qa2@nestra.asia, invalid-email ',
  } as unknown as NodeJS.ProcessEnv;

  assert.deepEqual(parsePaymentTestAllowlist(baseEnv), ['qa1@nestra.asia', 'qa2@nestra.asia']);
  assert.equal(isPaymentTestUserAllowed('qa1@nestra.asia', baseEnv), true);
  assert.equal(isPaymentTestUserAllowed('stranger@nestra.asia', baseEnv), false);

  const cfg = getPayosEnvConfig(baseEnv);
  assert.equal(cfg.enabled, false, 'Mass commercial mode stays locked when COMMERCIAL_ENABLED=false');
  assert.equal(cfg.controlledLiveTestAllowed, true);
  assert.equal(cfg.testAllowlistCount, 2);

  const snap = getServerPaymentHealthSnapshot(baseEnv);
  assert.equal(snap.paymentModeIsolation.liveLinkCreationAllowed, false);
  assert.equal(snap.paymentModeIsolation.controlledLiveTestAllowed, true);
  assert.equal(snap.paymentModeIsolation.testAllowlistCount, 2);
  assert.ok(!JSON.stringify(snap).includes('qa1@nestra.asia'), 'Raw allowlist emails must never be exposed');

  // DEMO profile ALWAYS locks allowlist even if configured
  const demoSnap = getServerPaymentHealthSnapshot({ ...baseEnv, DEPLOYMENT_PROFILE: 'DEMO' });
  assert.equal(demoSnap.paymentModeIsolation.controlledLiveTestAllowed, false);
  assert.equal(demoSnap.paymentModeIsolation.testAllowlistCount, 0);
});

await test('V4-11. Complete 5-file SQL suite: PREFLIGHT & VERIFY are read-only, SETUP includes additive payOS bridge RPC', () => {
  for (const f of ['NESTRA_UNIFIED_PREFLIGHT.sql', 'NESTRA_UNIFIED_SETUP.sql', 'NESTRA_UNIFIED_SEED.sql', 'NESTRA_UNIFIED_VERIFY.sql', 'NESTRA_UNIFIED_CLEANUP.sql']) {
    assert.ok(fs.existsSync(f), `Missing ${f}`);
  }
  for (const ro of ['NESTRA_UNIFIED_PREFLIGHT.sql', 'NESTRA_UNIFIED_VERIFY.sql']) {
    const sql = fs.readFileSync(ro, 'utf8');
    assert.ok(!/\b(INSERT\s+INTO|UPDATE\s+public|DELETE\s+FROM|DROP\s+TABLE|TRUNCATE|ALTER\s+TABLE)\b/i.test(sql), `${ro} must be strictly read-only`);
  }
  const setupSql = fs.readFileSync('NESTRA_UNIFIED_SETUP.sql', 'utf8');
  for (const obj of ['payment_orders', 'payment_transactions', 'payment_webhook_events', 'payment_webhook_security_logs', 'payment_reconciliations', 'payment_audit_logs', 'nestra_process_payos_webhook']) {
    assert.ok(setupSql.includes(obj), `SETUP missing additive payOS bridge object: ${obj}`);
  }
  assert.ok(setupSql.includes('TO service_role'), 'nestra_process_payos_webhook must be granted to service_role only');
});

await test('V4-12. Supabase publishable/secret key compatibility guard and V4 Unified edition metadata', () => {
  const pubOnly = getServerSupabaseEnvConfig({
    SUPABASE_URL: 'https://drtgwvhwjpqbxyhwxxua.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_demo_only',
  } as unknown as NodeJS.ProcessEnv);
  assert.equal(pubOnly.publishableKeyConfigured, true);
  assert.equal(pubOnly.configured, false, 'Publishable key must never satisfy SUPABASE_SECRET_KEY');
  assert.deepEqual(pubOnly.missingVars, ['SUPABASE_SECRET_KEY']);

  const swapped = getServerSupabaseEnvConfig({
    SUPABASE_URL: 'https://drtgwvhwjpqbxyhwxxua.supabase.co',
    SUPABASE_SECRET_KEY: 'sb_publishable_wrongly_placed',
  } as unknown as NodeJS.ProcessEnv);
  assert.equal(swapped.secretKeyMisconfigured, true);
  assert.equal(swapped.configured, false);
  assert.equal(swapped.secretKey, '');

  const policy = JSON.parse(fs.readFileSync('src/config/releasePolicy.json', 'utf8'));
  assert.equal(policy.edition, 'V4 Unified');
  assert.equal(policy.unifiedVersion, '4.0.0-pilot.1');
  const healthSrc = fs.readFileSync('api/health.ts', 'utf8');
  assert.ok(healthSrc.includes("edition: 'V4 Unified'") && healthSrc.includes("unifiedVersion: '4.0.0-pilot.1'"));
});

await test('V4-13. NESTRA_UNIFIED_SETUP.sql passes all 8 final SQL safety hardening checks & VERIFY checks them', () => {
  const setupSql = fs.readFileSync('NESTRA_UNIFIED_SETUP.sql', 'utf8');
  const verifySql = fs.readFileSync('NESTRA_UNIFIED_VERIFY.sql', 'utf8');

  // 1. Atomic transaction wrap
  assert.ok(/^\s*BEGIN;\s*$/m.test(setupSql), 'SETUP must wrap migration in BEGIN;');
  assert.ok(setupSql.trimEnd().endsWith('COMMIT;'), 'SETUP must end with COMMIT;');

  // 2. user_profiles anti-escalation: column-level UPDATE grant + guard trigger checking immutable fields
  assert.ok(setupSql.includes('GRANT UPDATE (full_name, phone_masked, updated_at) ON TABLE public.user_profiles TO authenticated;'));
  assert.ok(setupSql.includes('trg_nestra_guard_user_profile_update'));
  assert.ok(setupSql.includes('FORBIDDEN_PROFILE_FIELD'));
  assert.ok(setupSql.includes("current_setting('role', true)"), 'Guard trigger must check role GUC inside SECURITY DEFINER');

  // 3. Every SECURITY DEFINER function pins search_path ending in pg_temp and has REVOKE ALL
  const secDefBlocks = setupSql.match(/CREATE OR REPLACE FUNCTION\s+public\.([a-z0-9_]+)[\s\S]*?SECURITY DEFINER[\s\S]*?SET search_path = ([^\n]+)/g) ?? [];
  assert.equal(secDefBlocks.length, 6, `Expected 6 SECURITY DEFINER functions, got ${secDefBlocks.length}`);
  for (const blk of secDefBlocks) {
    const fnName = blk.match(/public\.([a-z0-9_]+)/)?.[1] ?? '';
    assert.ok(blk.includes('pg_temp'), `Function ${fnName} search_path must include pg_temp`);
    assert.ok(
      new RegExp(`REVOKE ALL ON FUNCTION public\\.${fnName}\\b`).test(setupSql),
      `Function ${fnName} must explicitly REVOKE ALL`
    );
  }
  assert.ok(setupSql.includes('REVOKE ALL ON FUNCTION public.nestra_is_platform_admin() FROM PUBLIC, anon;'));

  // 4. Super Admin bootstrap strictly locked to verified owner email
  assert.ok(setupSql.includes("v_allowed_email CONSTANT TEXT := 'taminhnghia.com@gmail.com';"));
  assert.ok(setupSql.includes('EMAIL_NOT_ALLOWED'));
  assert.ok(setupSql.includes('EMAIL_NOT_VERIFIED'));

  // 5. payOS webhook cross-order provider_reference collision guard (no silent ON CONFLICT DO NOTHING)
  assert.ok(setupSql.includes('WEBHOOK_REFERENCE_CONFLICT'));
  assert.ok(setupSql.includes('MANUAL_REVIEW'));
  assert.ok(setupSql.includes("'httpStatus', 409"));
  assert.ok(!/INSERT INTO public\.payment_transactions[^;]*ON CONFLICT[^;]*DO NOTHING/i.test(setupSql));
  const checkIdx = setupSql.indexOf('WEBHOOK_REFERENCE_CONFLICT');
  const updatePaidIdx = setupSql.indexOf('UPDATE public.payment_orders');
  assert.ok(checkIdx > 0 && updatePaidIdx > checkIdx, 'Cross-order provider_reference check must run before UPDATE payment_orders');

  // 6. Closed accounting period checks BOTH OLD and NEW on INSERT OR UPDATE OR DELETE
  assert.ok(setupSql.includes('OLD.period') && setupSql.includes('NEW.period'));
  assert.ok(setupSql.includes('BEFORE INSERT OR UPDATE OR DELETE ON public.invoices'));
  assert.ok(setupSql.includes('BEFORE INSERT OR UPDATE OR DELETE ON public.ledger_entries'));

  // 7. subscription_plans never overwritten + split anon/authenticated read-only policies
  assert.ok(setupSql.includes('ON CONFLICT (code) DO NOTHING;'));
  assert.ok(!/INSERT INTO public\.subscription_plans[^;]*DO UPDATE/i.test(setupSql));
  assert.ok(setupSql.includes('nestra_subscription_plans_public_read'));
  assert.ok(setupSql.includes('nestra_subscription_plans_auth_read'));

  // 8. VERIFY.sql covers the new hardening checks (still strictly read-only)
  for (const marker of ['column_privileges', 'trg_nestra_guard_user_profile_update', 'trg_nestra_invoices_period_lock', 'trg_nestra_ledger_period_lock', 'has_function_privilege', 'proconfig', 'role_table_grants']) {
    assert.ok(verifySql.includes(marker), `VERIFY.sql missing check: ${marker}`);
  }
});

console.log(`\nALL ${passed}/${passed} NESTRA V4 Unified tests PASSED.`);

