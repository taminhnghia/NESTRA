import assert from 'node:assert/strict';
import { createSeedDatabase } from '../src/data/seed/nestraSeed';
import { runDatabaseIntegrityCheck } from '../src/services/integrityService';
import { buildMarketplaceListings } from '../src/services/listingService';
import { updateRoomPricing } from '../src/services/propertyService';
import { confirmRoomsBulk, evaluateRoomAvailability, updateRoomStatusSafe } from '../src/services/availabilityService';
import { createAppointment, transitionAppointmentStatus } from '../src/services/bookingService';
import { createAndActivateContract, renewContract, terminateAndSettleContract } from '../src/services/contractService';
import { claimContractByInviteCode, resolveTenantPortalScope } from '../src/services/tenantService';
import { recordMeterReadings } from '../src/services/utilityService';
import { generateInvoicesForPeriod } from '../src/services/invoiceService';
import { recordInvoicePayment, refundPayment } from '../src/services/paymentService';
import { calculateRoomTrueCost } from '../src/services/costCalculatorService';
import { canAccessOrganization, hasPermission } from '../src/services/authService';
import { LEGACY_STORAGE_KEYS, migrateLegacyStorageIntoState } from '../src/repositories/migration';
import { createProductionAdapterGuards, ExternalServiceNotConfiguredError } from '../src/repositories/productionRepository';
import { parsePathname, resolveLegacyHash } from '../src/utils/router';

const ANCHOR = '2026-12-20T05:00:00.000Z';
const ANCHOR_MS = new Date(ANCHOR).getTime();

let passed = 0;
async function test(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed += 1;
  console.log(`PASS  ${name}`);
}

await test('1. Seed database meets V1.1 scale and passes integrity audit with 0 errors', () => {
  const db = createSeedDatabase(ANCHOR);
  assert.ok(db.organizations.length >= 3, 'Need >= 3 organizations');
  assert.ok(db.rooms.length >= 50, `Need >= 50 rooms, got ${db.rooms.length}`);
  assert.ok(db.contracts.length >= 20, `Need >= 20 contracts, got ${db.contracts.length}`);
  assert.ok(db.payments.length > 0, 'Need payment ledger rows');
  const issues = runDatabaseIntegrityCheck(db);
  assert.equal(issues.length, 0, `Expected 0 integrity issues, got: ${JSON.stringify(issues)}`);
});

await test('2. Price update syncs Room -> Marketplace while freezing historical invoices', () => {
  const db = createSeedDatabase(ANCHOR);
  const landlord = db.users.find((u) => u.id === 'usr-landlord-1')!;
  const p101 = db.rooms.find((r) => r.code === 'P.101')!;
  const p302 = db.rooms.find((r) => r.code === 'P.302')!;
  const oldInvoiceP302 = db.invoices.find((i) => i.roomId === p302.id && i.period === '12/2026')!;

  const res1 = updateRoomPricing(db, p101.id, 3900000, 3900000, landlord, ANCHOR);
  assert.equal(res1.ok, true);
  const listings = buildMarketplaceListings(res1.nextState, { nowMs: ANCHOR_MS });
  const tm101 = listings.find((l) => l.id === 'tm-101')!;
  assert.equal(tm101.price, 3900000);
  assert.equal(tm101.deposit, 3900000);

  const res2 = updateRoomPricing(res1.nextState, p302.id, 5500000, undefined, landlord, ANCHOR);
  assert.equal(res2.ok, true);
  const afterInvoiceP302 = res2.nextState.invoices.find((i) => i.id === oldInvoiceP302.id)!;
  assert.equal(afterInvoiceP302.totalAmount, oldInvoiceP302.totalAmount);
  assert.equal(afterInvoiceP302.rentAmount, oldInvoiceP302.rentAmount);
});

await test('3. Availability 72h ageing, 7-day stale hiding, and bulk confirm restore', () => {
  const db = createSeedDatabase(ANCHOR);
  const landlord = db.users.find((u) => u.id === 'usr-landlord-1')!;
  const p103 = db.rooms.find((r) => r.code === 'P.103')!; // 96h
  const p401 = db.rooms.find((r) => r.code === 'P.401')!; // 216h (>7d)

  assert.equal(evaluateRoomAvailability(p103.status, p103.lastConfirmedAt, ANCHOR_MS).isAgeing, true);
  assert.equal(evaluateRoomAvailability(p401.status, p401.lastConfirmedAt, ANCHOR_MS).isStaleHidden, true);

  const visibleBefore = buildMarketplaceListings(db, { nowMs: ANCHOR_MS });
  assert.equal(visibleBefore.some((l) => l.id === 'tm-111'), false, 'P.401 should be hidden after 7 days');

  const bulk = confirmRoomsBulk(db, [p103.id, p401.id], landlord, ANCHOR);
  assert.equal(bulk.confirmedCount, 2);

  const visibleAfter = buildMarketplaceListings(bulk.nextState, { nowMs: ANCHOR_MS });
  assert.equal(visibleAfter.some((l) => l.id === 'tm-111'), true, 'P.401 should reappear after confirmation');
});

await test('4. Cannot flip occupied room with active contract to AVAILABLE manually', () => {
  const db = createSeedDatabase(ANCHOR);
  const landlord = db.users.find((u) => u.id === 'usr-landlord-1')!;
  const p302 = db.rooms.find((r) => r.code === 'P.302')!;
  const res = updateRoomStatusSafe(db, p302.id, 'AVAILABLE', landlord, 'test', ANCHOR);
  assert.equal(res.ok, false);
});

await test('5. Booking validates duplicates, slot capacity, and sends notifications', () => {
  const db = createSeedDatabase(ANCHOR);
  const landlord = db.users.find((u) => u.id === 'usr-landlord-1')!;
  const date = db.viewingSlots[0].date;
  const slot = db.viewingSlots[0].timeSlot;

  // Duplicate booking with same phone/slot should fail
  const dup = createAppointment(db, {
    listingId: 'tm-101',
    visitorName: 'Nguyễn Minh Khoa',
    visitorPhone: '0901 234 567',
    date,
    timeSlot: slot,
    note: '',
  }, ANCHOR);
  assert.equal(dup.ok, false);

  // Second distinct booking fills capacity (2/2)
  const ok2 = createAppointment(db, {
    listingId: 'tm-101',
    visitorName: 'Trần Anh Thư',
    visitorPhone: '0911 222 333',
    date,
    timeSlot: slot,
    note: '',
    seekerUserId: 'usr-seeker-1',
  }, ANCHOR);
  assert.equal(ok2.ok, true);

  // Third booking exceeds capacity -> blocked
  const over = createAppointment(ok2.nextState, {
    listingId: 'tm-101',
    visitorName: 'Lê Văn Ba',
    visitorPhone: '0922 333 444',
    date,
    timeSlot: slot,
    note: '',
  }, ANCHOR);
  assert.equal(over.ok, false);

  // Transition notifies seeker
  const notifBefore = ok2.nextState.notifications.length;
  const confirmed = transitionAppointmentStatus(ok2.nextState, ok2.appointment.id, 'CONFIRMED', landlord, { hostNote: 'OK' }, ANCHOR);
  assert.equal(confirmed.ok, true);
  assert.ok(confirmed.nextState.notifications.length > notifBefore);
});

await test('6. Contract prevents overlap, activates occupancy/deposit, renews, and settles cleanly', () => {
  const db = createSeedDatabase(ANCHOR);
  const landlord = db.users.find((u) => u.id === 'usr-landlord-1')!;
  const p302 = db.rooms.find((r) => r.code === 'P.302')!;
  const p101 = db.rooms.find((r) => r.code === 'P.101')!;

  // Overlap on P.302 rejected
  const overlap = createAndActivateContract(db, {
    roomId: p302.id,
    tenantName: 'Người thuê mới',
    tenantPhone: '0900 111 222',
    monthlyRent: 4600000,
    depositAmount: 4600000,
    startDate: '2026-12-01',
    endDate: '2027-03-01',
  }, landlord, ANCHOR);
  assert.equal(overlap.ok, false);

  // Activate on vacant P.101
  const act = createAndActivateContract(db, {
    roomId: p101.id,
    tenantName: 'Vũ Hoàng Anh',
    tenantPhone: '0908 000 111',
    monthlyRent: 3400000,
    depositAmount: 3400000,
    startDate: '2026-12-20',
    endDate: '2027-12-19',
  }, landlord, ANCHOR);
  assert.equal(act.ok, true);
  assert.equal(act.nextState.rooms.find((r) => r.id === p101.id)!.status, 'OCCUPIED');
  assert.ok(act.nextState.depositLedger.some((d) => d.contractId === act.contract.id && d.type === 'COLLECTED'));

  // Renew
  const ren = renewContract(act.nextState, act.contract.id, '2028-06-30', 3600000, landlord, ANCHOR);
  assert.equal(ren.ok, true);
  assert.equal(ren.nextState.contracts.find((c) => c.id === act.contract.id)!.monthlyRent, 3600000);

  // Terminate & settle with 400k deduction -> 3,000,000 refund
  const term = terminateAndSettleContract(ren.nextState, act.contract.id, 400000, 'Sơn lại tường', landlord, ANCHOR);
  assert.equal(term.ok, true);
  assert.equal(term.refundedAmount, 3000000);
  assert.equal(term.nextState.rooms.find((r) => r.id === p101.id)!.status, 'AVAILABLE');
  assert.equal(term.nextState.contracts.find((c) => c.id === act.contract.id)!.depositHeld, 0);
});

await test('7. Strict tenant isolation & invite code claiming', () => {
  const db = createSeedDatabase(ANCHOR);
  const t1 = db.users.find((u) => u.id === 'usr-tenant-1')!;
  const t2 = db.users.find((u) => u.id === 'usr-tenant-2')!;
  const tEmpty = db.users.find((u) => u.id === 'usr-tenant-empty')!;

  const s1 = resolveTenantPortalScope(db, t1);
  const s2 = resolveTenantPortalScope(db, t2);
  const sEmpty = resolveTenantPortalScope(db, tEmpty);

  assert.equal(s1.selectedContract?.roomCode, 'P.302');
  assert.equal(s2.selectedContract?.roomCode, 'S.202');
  assert.equal(sEmpty.selectedContract, null, 'Empty tenant must never fallback to P.302 or contracts[0]');

  // Claim an unclaimed contract via invite code
  const unclaimed = db.contracts.find((c) => c.roomCode === 'P.102')!;
  const claim = claimContractByInviteCode(db, tEmpty, unclaimed.inviteCode, ANCHOR);
  assert.equal(claim.ok, true);
  const sAfter = resolveTenantPortalScope(claim.nextState, tEmpty);
  assert.equal(sAfter.selectedContract?.roomCode, 'P.102');
});

await test('8. Meter reading rejects decreasing values unless meter replacement is flagged', () => {
  const db = createSeedDatabase(ANCHOR);
  const pm = db.users.find((u) => u.id === 'usr-pm-1')!;
  const p302 = db.rooms.find((r) => r.code === 'P.302')!;

  const bad = recordMeterReadings(db, {
    roomId: p302.id,
    period: '01/2027',
    electricityValue: p302.prevElectricityReading - 50,
    waterValue: p302.currWaterReading + 2,
  }, pm, ANCHOR);
  assert.equal(bad.ok, false);

  const repl = recordMeterReadings(db, {
    roomId: p302.id,
    period: '01/2027',
    electricityValue: 18,
    waterValue: 2,
    isMeterReplacement: true,
    replacementNote: 'Thay công tơ điện tử mới',
  }, pm, ANCHOR);
  assert.equal(repl.ok, true);
  assert.equal(repl.nextState.rooms.find((r) => r.id === p302.id)!.currElectricityReading, 18);
});

await test('9. Invoice generator prevents duplicate (contractId, period) bills', () => {
  const db = createSeedDatabase(ANCHOR);
  const acct = db.users.find((u) => u.id === 'usr-acct-1')!;

  const run1 = generateInvoicesForPeriod(db, '12/2026', 'all', acct, ANCHOR);
  assert.equal(run1.createdCount, 0, 'All active contracts already have 12/2026 invoices');
  assert.ok(run1.skippedDuplicates >= 20);

  const run2 = generateInvoicesForPeriod(db, '01/2027', 'all', acct, ANCHOR);
  assert.ok(run2.createdCount >= 20);
  const run3 = generateInvoicesForPeriod(run2.nextState, '01/2027', 'all', acct, ANCHOR);
  assert.equal(run3.createdCount, 0);
});

await test('10. Payment ledger enforces partial/full, idempotency, overpayment, invalid amount, and refund', () => {
  const db = createSeedDatabase(ANCHOR);
  const acct = db.users.find((u) => u.id === 'usr-acct-1')!;
  const p302Inv = db.invoices.find((i) => i.roomCode === 'P.302' && i.period === '12/2026')!;

  assert.equal(recordInvoicePayment(db, { invoiceId: p302Inv.id, amount: 0 }, acct, ANCHOR).ok, false);
  assert.equal(recordInvoicePayment(db, { invoiceId: p302Inv.id, amount: -500000 }, acct, ANCHOR).ok, false);
  assert.equal(recordInvoicePayment(db, { invoiceId: p302Inv.id, amount: Number.NaN }, acct, ANCHOR).ok, false);
  assert.equal(recordInvoicePayment(db, { invoiceId: p302Inv.id, amount: p302Inv.totalAmount + 100000 }, acct, ANCHOR).ok, false);

  // Partial payment with idempotency key
  const pay1 = recordInvoicePayment(db, { invoiceId: p302Inv.id, amount: 1500000, idempotencyKey: 'idem-test-1' }, acct, ANCHOR);
  assert.equal(pay1.ok, true);
  assert.equal(pay1.nextState.invoices.find((i) => i.id === p302Inv.id)!.status, 'PARTIALLY_PAID');

  // Replaying same idempotency key does NOT double-charge
  const replay = recordInvoicePayment(pay1.nextState, { invoiceId: p302Inv.id, amount: 1500000, idempotencyKey: 'idem-test-1' }, acct, ANCHOR);
  assert.equal(replay.ok, true);
  assert.equal(replay.duplicate, true);
  assert.equal(replay.nextState.invoices.find((i) => i.id === p302Inv.id)!.paidAmount, 1500000);

  // Refund restores invoice balance
  const ref = refundPayment(pay1.nextState, pay1.payment.id, 'Thu nhầm kỳ', acct, ANCHOR);
  assert.equal(ref.ok, true);
  assert.equal(ref.nextState.invoices.find((i) => i.id === p302Inv.id)!.paidAmount, 0);
  assert.equal(ref.nextState.invoices.find((i) => i.id === p302Inv.id)!.status, 'ISSUED');
});

await test('11. True Cost Calculator handles unknown fees and never double-counts deposit', () => {
  const db = createSeedDatabase(ANCHOR);
  const n01 = db.rooms.find((r) => r.code === 'N.01')!; // SELF_SETUP internet
  const result = calculateRoomTrueCost(n01, { occupants: 2, motorbikes: 1, electricityKwh: 100, waterM3: 6 });
  assert.equal(result.initialMoveInCost, n01.depositAmount + n01.baseRent);
  assert.ok(result.unknownCount >= 1, 'SELF_SETUP internet should be marked unknown');
  assert.equal(result.costPerPerson, Math.round(result.monthlyEstimatedTotal / 2));
});

await test('12. RBAC & organization isolation', () => {
  const db = createSeedDatabase(ANCHOR);
  const guest = db.users.find((u) => u.id === 'usr-guest')!;
  const landlordSg = db.users.find((u) => u.id === 'usr-landlord-1')!;
  assert.equal(hasPermission(guest, 'host:access'), false);
  assert.equal(canAccessOrganization(landlordSg, 'org-nestra-saigon'), true);
  assert.equal(canAccessOrganization(landlordSg, 'org-nestra-hanoi'), false);
});

await test('13. Safe idempotent migration handles legacy keys & corrupt JSON without duplicates', () => {
  const db = createSeedDatabase(ANCHOR);
  const rawStore = new Map<string, string>([
    [LEGACY_STORAGE_KEYS.savedIds, JSON.stringify(['tm-101', 'tm-105'])],
    [LEGACY_STORAGE_KEYS.brandOverrides, JSON.stringify({ name: 'NESTRA Custom' })],
    [LEGACY_STORAGE_KEYS.alerts, '{invalid-json'],
  ]);
  const reader = { getItem: (k: string) => rawStore.get(k) ?? null };

  const run1 = migrateLegacyStorageIntoState(db, reader);
  assert.equal(run1.report.migratedCounts.savedIds, 1); // tm-101 was already in seed
  assert.equal(run1.report.errors.length, 1);
  assert.equal(run1.nextState.brandSettings.name, 'NESTRA Custom');
  assert.equal(rawStore.has(LEGACY_STORAGE_KEYS.alerts), true, 'Original key must NOT be deleted on error');

  const run2 = migrateLegacyStorageIntoState(run1.nextState, reader);
  assert.equal(run2.report.migratedCounts.savedIds, 0, 'Second run must be idempotent');
});

await test('14. Production adapter stubs fail loudly instead of silently returning demo data', async () => {
  const guards = createProductionAdapterGuards();
  await assert.rejects(() => guards.auth.signIn(), ExternalServiceNotConfiguredError);
  await assert.rejects(() => guards.database.loadState(), ExternalServiceNotConfiguredError);
  await assert.rejects(() => guards.payment.createPaymentIntent(), ExternalServiceNotConfiguredError);
});

await test('15. Router parses shareable paths and legacy hash redirects', () => {
  assert.equal(resolveLegacyHash('#chu-nha'), '/host');
  assert.equal(resolveLegacyHash('#nguoi-thue'), '/tenant');
  assert.equal(resolveLegacyHash('#ai'), '/tim-bang-ai');
  assert.equal(parsePathname('/phong/studio-my-khe-tm-103').name, 'listing_detail');
  assert.equal(parsePathname('/khong-ton-tai').name, 'not_found');
});

console.log(`\nALL ${passed} TESTS PASSED`);
