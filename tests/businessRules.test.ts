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

// ==================================================
// V1.2 TESTS (16–45) — Five P0 fixes + Smart Marketplace
// ==================================================
import { evaluateBookingDateTimeVN } from '../src/utils/vietnamTime';
import { computeSlotBookedCount } from '../src/services/bookingService';
import { haversineDistanceKm, DEFAULT_LANDMARKS } from '../src/services/locationService';
import {
  convertLegacyAlertToSearchFilter,
  executeMarketplaceSearch,
  normalizeLegacyPriceToVnd,
  parseSearchFilterFromParams,
  serializeSearchFilterToParams,
} from '../src/services/searchService';
import { DEFAULT_RENTAL_COLLECTIONS, resolveCollectionListings } from '../src/services/collectionService';
import {
  addOrUpdateItemInCollection,
  createUserCollection,
  deleteUserCollection,
  ensureDefaultUserCollections,
  moveItemBetweenCollections,
  renameUserCollection,
} from '../src/services/favoritesService';
import {
  createDefaultTourChecklist,
  generateTourPlanIcs,
  suggestStraightLineTourOrder,
} from '../src/services/tourPlannerService';
import {
  addOwnerResponseToReview,
  createVerifiedReview,
  moderateReview,
} from '../src/services/reviewService';
import {
  evaluateAIMatchingV2,
  parseSmartPreferenceQuery,
} from '../src/services/aiMatchingService';
import { runDataQualityWarnings } from '../src/services/integrityService';
import { buildSitemapXml } from '../src/utils/seo';

// ANCHOR = 2026-12-20T05:00:00.000Z => 2026-12-20 12:00 Asia/Ho_Chi_Minh (+07:00)

await test('16. FIX 01: Past date booking is rejected in Asia/Ho_Chi_Minh', () => {
  const db = createSeedDatabase(ANCHOR);
  const res = createAppointment(db, {
    listingId: 'tm-101',
    visitorName: 'Test Past',
    visitorPhone: '0909000111',
    date: '2026-12-19',
    timeSlot: '14:00 – 15:30',
    note: '',
  }, ANCHOR);
  assert.equal(res.ok, false);
});

await test('17. FIX 01: Past time slot today (VN timezone) is rejected', () => {
  const ev = evaluateBookingDateTimeVN('2026-12-20', '09:00 – 10:30', ANCHOR);
  assert.equal(ev.valid, false);
  const db = createSeedDatabase(ANCHOR);
  const res = createAppointment(db, {
    listingId: 'tm-101',
    visitorName: 'Test Past Today',
    visitorPhone: '0909000222',
    date: '2026-12-20',
    timeSlot: '09:00 – 10:30',
    note: '',
  }, ANCHOR);
  assert.equal(res.ok, false);
});

await test('18. FIX 01: Future time slot today (VN timezone) is accepted', () => {
  const ev = evaluateBookingDateTimeVN('2026-12-20', '16:00 – 17:30', ANCHOR);
  assert.equal(ev.valid, true);
  const db = createSeedDatabase(ANCHOR);
  const res = createAppointment(db, {
    listingId: 'tm-101',
    visitorName: 'Test Future Today',
    visitorPhone: '0909000333',
    date: '2026-12-20',
    timeSlot: '16:00 – 17:30',
    note: '',
  }, ANCHOR);
  assert.equal(res.ok, true);
});

await test('19. FIX 02: Booking OCCUPIED room is blocked when preview policy is disabled', () => {
  const db = createSeedDatabase(ANCHOR);
  const p302 = db.rooms.find((r) => r.code === 'P.302')!;
  const res = createAppointment(db, {
    listingId: 'tm-101',
    roomId: p302.id,
    visitorName: 'Khách',
    visitorPhone: '0909000444',
    date: '2026-12-25',
    timeSlot: '14:00 – 15:30',
    note: '',
  }, ANCHOR);
  assert.equal(res.ok, false);
});

await test('20. FIX 02: Booking MAINTENANCE room is always blocked', () => {
  const db = createSeedDatabase(ANCHOR);
  const p101 = db.rooms.find((r) => r.code === 'P.101')!;
  const mutated = {
    ...db,
    rooms: db.rooms.map((r) => (r.id === p101.id ? { ...r, status: 'MAINTENANCE' as const } : r)),
  };
  const res = createAppointment(mutated, {
    listingId: 'tm-101',
    roomId: p101.id,
    visitorName: 'Khách',
    visitorPhone: '0909000555',
    date: '2026-12-25',
    timeSlot: '14:00 – 15:30',
    note: '',
  }, ANCHOR);
  assert.equal(res.ok, false);
});

await test('21. FIX 02: Booking stale (>7 days unconfirmed) listing is blocked', () => {
  const db = createSeedDatabase(ANCHOR);
  const res = createAppointment(db, {
    listingId: 'tm-111', // P.401 > 7 days unconfirmed
    visitorName: 'Khách',
    visitorPhone: '0909000666',
    date: '2026-12-25',
    timeSlot: '14:00 – 15:30',
    note: '',
  }, ANCHOR);
  assert.equal(res.ok, false);
});

await test('22. FIX 02: Multi-unit listing requires explicit roomId and validates ListingUnit link', () => {
  const db = createSeedDatabase(ANCHOR);
  const extraRoom = db.rooms.find((r) => r.code === 'P.102')!;
  const multiDb = {
    ...db,
    listingUnits: [
      ...db.listingUnits,
      { id: 'lu-multi-extra', listingId: 'tm-101', roomId: extraRoom.id, isPrimary: false },
    ],
  };
  const noRoom = createAppointment(multiDb, {
    listingId: 'tm-101',
    visitorName: 'Khách Multi',
    visitorPhone: '0909000777',
    date: '2026-12-25',
    timeSlot: '14:00 – 15:30',
    note: '',
  }, ANCHOR);
  assert.equal(noRoom.ok, false);

  const wrongRoom = createAppointment(multiDb, {
    listingId: 'tm-101',
    roomId: 'room-non-existent',
    visitorName: 'Khách Multi',
    visitorPhone: '0909000777',
    date: '2026-12-25',
    timeSlot: '14:00 – 15:30',
    note: '',
  }, ANCHOR);
  assert.equal(wrongRoom.ok, false);
});

await test('23. FIX 03: Cancelling appointment recomputes and frees ViewingSlot capacity', () => {
  const db = createSeedDatabase(ANCHOR);
  const landlord = db.users.find((u) => u.id === 'usr-landlord-1')!;
  const slot = db.viewingSlots[0];
  const created = createAppointment(db, {
    listingId: 'tm-101',
    visitorName: 'Khách Slot',
    visitorPhone: '0912345678',
    date: slot.date,
    timeSlot: slot.timeSlot,
    note: '',
  }, ANCHOR);
  assert.equal(created.ok, true);
  assert.equal(computeSlotBookedCount(created.nextState.appointments, slot.buildingId, slot.date, slot.timeSlot), 2);

  const cancelled = transitionAppointmentStatus(created.nextState, created.appointment.id, 'CANCELLED', landlord, {}, ANCHOR);
  assert.equal(cancelled.ok, true);
  assert.equal(computeSlotBookedCount(cancelled.nextState.appointments, slot.buildingId, slot.date, slot.timeSlot), 1);
  const updatedSlot = cancelled.nextState.viewingSlots.find((s) => s.id === slot.id)!;
  assert.equal(updatedSlot.bookedCount, 1);
});

await test('24. FIX 03: Declining appointment frees slot & double-cancel cannot go negative', () => {
  const db = createSeedDatabase(ANCHOR);
  const landlord = db.users.find((u) => u.id === 'usr-landlord-1')!;
  const apt = db.appointments.find((a) => a.status === 'PENDING' && a.organizationId === 'org-nestra-saigon')!;
  const declined = transitionAppointmentStatus(db, apt.id, 'DECLINED', landlord, {}, ANCHOR);
  assert.equal(declined.ok, true);
  const slotAfter = declined.nextState.viewingSlots.find((s) => s.buildingId === apt.buildingId && s.date === apt.date && s.timeSlot === apt.timeSlot)!;
  assert.ok(slotAfter.bookedCount >= 0);

  const repeat = transitionAppointmentStatus(declined.nextState, apt.id, 'CANCELLED', landlord, {}, ANCHOR);
  assert.equal(repeat.ok, false);
});

await test('25. FIX 03: Rescheduling transfers capacity from old slot to new slot', () => {
  const db = createSeedDatabase(ANCHOR);
  const landlord = db.users.find((u) => u.id === 'usr-landlord-1')!;
  const apt = db.appointments[0];
  const oldDate = apt.date;
  const oldSlot = apt.timeSlot;
  const res = transitionAppointmentStatus(db, apt.id, 'RESCHEDULED', landlord, {
    newDate: '2026-12-26',
    newTimeSlot: '16:00 – 17:30',
  }, ANCHOR);
  assert.equal(res.ok, true);
  assert.equal(computeSlotBookedCount(res.nextState.appointments, apt.buildingId, oldDate, oldSlot), 0);
  assert.equal(computeSlotBookedCount(res.nextState.appointments, apt.buildingId, '2026-12-26', '16:00 – 17:30'), 1);
});

await test('26. FIX 04: Invalid transition CANCELLED -> CONFIRMED is blocked without notification', () => {
  const db = createSeedDatabase(ANCHOR);
  const landlord = db.users.find((u) => u.id === 'usr-landlord-1')!;
  const apt = db.appointments[0];
  const cancelled = transitionAppointmentStatus(db, apt.id, 'CANCELLED', landlord, {}, ANCHOR);
  assert.equal(cancelled.ok, true);
  const notifCount = cancelled.nextState.notifications.length;
  const bad = transitionAppointmentStatus(cancelled.nextState, apt.id, 'CONFIRMED', landlord, {}, ANCHOR);
  assert.equal(bad.ok, false);
  assert.equal(cancelled.nextState.notifications.length, notifCount);
});

await test('27. FIX 04: Invalid transition COMPLETED -> CANCELLED & PENDING -> COMPLETED are blocked', () => {
  const db = createSeedDatabase(ANCHOR);
  const landlord = db.users.find((u) => u.id === 'usr-landlord-1')!;
  const apt = db.appointments.find((a) => a.status === 'PENDING' && a.organizationId === 'org-nestra-saigon')!;
  const pendingToComplete = transitionAppointmentStatus(db, apt.id, 'COMPLETED', landlord, {}, ANCHOR);
  assert.equal(pendingToComplete.ok, false);

  const confirmed = transitionAppointmentStatus(db, apt.id, 'CONFIRMED', landlord, {}, ANCHOR);
  assert.equal(confirmed.ok, true);
  const completed = transitionAppointmentStatus(confirmed.nextState, apt.id, 'COMPLETED', landlord, {}, ANCHOR);
  assert.equal(completed.ok, true);
  const cancelAfter = transitionAppointmentStatus(completed.nextState, apt.id, 'CANCELLED', landlord, {}, ANCHOR);
  assert.equal(cancelAfter.ok, false);
});

await test('28. FIX 04: Unauthorized landlord from another org cannot confirm appointment', () => {
  const db = createSeedDatabase(ANCHOR);
  const otherUser = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const apt = db.appointments[0];
  const res = transitionAppointmentStatus(db, apt.id, 'CONFIRMED', otherUser, {}, ANCHOR);
  assert.equal(res.ok, false);
});

await test('29. FIX 05: Alert maxPrice=5 converts to [0, 5M] and keeps lower-priced rooms', () => {
  assert.equal(normalizeLegacyPriceToVnd(5), 5_000_000);
  assert.equal(normalizeLegacyPriceToVnd(5_000_000), 5_000_000); // idempotent
  const filter = convertLegacyAlertToSearchFilter({
    id: 'al-1',
    city: 'TP. Hồ Chí Minh',
    district: '',
    category: 'all',
    maxPrice: 5,
    minArea: 0,
    contact: '0900000000',
    moveInDate: '',
    active: true,
    createdAt: ANCHOR,
  });
  assert.equal(filter.minRent, 0);
  assert.equal(filter.maxRent, 5_000_000);

  const db = createSeedDatabase(ANCHOR);
  const listings = buildMarketplaceListings(db, { nowMs: ANCHOR_MS });
  const res = executeMarketplaceSearch(listings, filter);
  assert.ok(res.completeItems.some((i) => i.listing.price <= 3_500_000), 'Must retain rooms priced <= 3.5M!');
});

await test('30. Search engine handles accent-insensitive query and Vietnamese city synonyms', () => {
  const db = createSeedDatabase(ANCHOR);
  const listings = buildMarketplaceListings(db, { nowMs: ANCHOR_MS });
  const res = executeMarketplaceSearch(listings, { keyword: 'binh thanh', provinceId: 'sai gon' });
  assert.ok(res.completeItems.length > 0);
});

await test('31. Search engine filters exact rent boundaries accurately', () => {
  const db = createSeedDatabase(ANCHOR);
  const listings = buildMarketplaceListings(db, { nowMs: ANCHOR_MS });
  const sample = listings[0];
  const exact = executeMarketplaceSearch(listings, { minRent: sample.price, maxRent: sample.price });
  assert.ok(exact.completeItems.some((i) => i.listing.id === sample.id));
  assert.ok(exact.completeItems.every((i) => i.listing.price === sample.price));
});

await test('32. Total monthly cost filter separates incomplete-fee listings into needsConfirmation', () => {
  const db = createSeedDatabase(ANCHOR);
  const listings = buildMarketplaceListings(db, { nowMs: ANCHOR_MS });
  const res = executeMarketplaceSearch(listings, { maxTotalMonthlyCost: 15_000_000 });
  assert.ok(res.needsConfirmationItems.some((i) => i.listing.roomCode === 'N.01'), 'N.01 with SELF_SETUP internet must be flagged needs_confirmation');
  assert.equal(res.completeItems.some((i) => i.listing.roomCode === 'N.01'), false);
});

await test('33. Search filter URL serialization round-trips cleanly', () => {
  const orig = {
    keyword: 'UEH',
    categoryIds: ['phong-tro' as const],
    provinceId: 'TP. Hồ Chí Minh',
    maxRent: 4_000_000,
    verifiedOnly: true,
    petAllowed: true,
    sortBy: 'price-asc' as const,
  };
  const qs = serializeSearchFilterToParams(orig);
  const parsed = parseSearchFilterFromParams(qs);
  assert.equal(parsed.keyword, 'UEH');
  assert.equal(parsed.maxRent, 4_000_000);
  assert.equal(parsed.verifiedOnly, true);
  assert.equal(parsed.petAllowed, true);
  assert.equal(parsed.sortBy, 'price-asc');
});

await test('34. Haversine returns null when coordinates are missing (never fakes distance)', () => {
  assert.equal(haversineDistanceKm(10.76, 106.66, undefined, 106.7), null);
  const d = haversineDistanceKm(10.7611, 106.6688, 10.7721, 106.6579);
  assert.ok(d !== null && d > 1 && d < 3);
});

await test('35. Map bounds filter excludes listings outside bounding box', () => {
  const db = createSeedDatabase(ANCHOR);
  const listings = buildMarketplaceListings(db, { nowMs: ANCHOR_MS });
  const res = executeMarketplaceSearch(listings, {
    bounds: { north: 10.9, south: 10.6, east: 106.9, west: 106.5 },
  });
  assert.ok(res.completeItems.length > 0);
  assert.ok(res.completeItems.every((i) => i.listing.city === 'TP. Hồ Chí Minh'));
});

await test('36. Landmark dataset includes multi-campus UEH and marks coordinates as DEMO_APPROXIMATE', () => {
  const ueh = DEFAULT_LANDMARKS.filter((l) => l.alternativeNames.some((n) => n.toLowerCase().includes('ueh')));
  assert.ok(ueh.length >= 2);
  assert.ok(DEFAULT_LANDMARKS.every((l) => l.source === 'DEMO_APPROXIMATE' && l.isDemo));
});

await test('37. Dynamic rental collections resolve live matching listings', () => {
  const db = createSeedDatabase(ANCHOR);
  const listings = buildMarketplaceListings(db, { nowMs: ANCHOR_MS });
  assert.ok(DEFAULT_RENTAL_COLLECTIONS.length >= 20);
  const verifiedCol = DEFAULT_RENTAL_COLLECTIONS.find((c) => c.slug === 'phong-da-xac-thuc')!;
  const items = resolveCollectionListings(verifiedCol, listings, { landmarks: DEFAULT_LANDMARKS });
  assert.ok(items.length > 0);
  assert.ok(items.every((l) => l.verified));
});

await test('38. Personal user collections isolate per user and support full CRUD', () => {
  const db = createSeedDatabase(ANCHOR);
  const listings = buildMarketplaceListings(db, { nowMs: ANCHOR_MS });
  const dupDefault = createUserCollection(db, 'usr-seeker-1', 'Gần công ty');
  assert.equal(dupDefault.ok, false);
  const created = createUserCollection(db, 'usr-seeker-1', 'Gần văn phòng mới');
  assert.equal(created.ok, true);
  const renamed = renameUserCollection(created.nextState, 'usr-seeker-1', created.collection.id, 'Gần Quận 1');
  assert.equal(renamed.ok, true);
  const defaults = ensureDefaultUserCollections(renamed.nextState, 'usr-seeker-1');
  const defId = defaults.find((c) => c.userId === 'usr-seeker-1' && c.isDefault)!.id;
  const withItem = addOrUpdateItemInCollection(renamed.nextState, 'usr-seeker-1', defId, listings[0], 'Phòng thoáng');
  const moved = moveItemBetweenCollections(withItem, 'usr-seeker-1', listings[0].id, defId, created.collection.id);
  const target = (moved.userCollections || []).find((c) => c.id === created.collection.id)!;
  assert.equal(target.items.length, 1);
  assert.equal(target.items[0].note, 'Phòng thoáng');
  const deleted = deleteUserCollection(moved, 'usr-seeker-1', created.collection.id);
  assert.equal(deleted.ok, true);
});

await test('39. Tour Planner suggests straight-line order and exports valid RFC 5545 .ics', () => {
  const db = createSeedDatabase(ANCHOR);
  const listings = buildMarketplaceListings(db, { nowMs: ANCHOR_MS });
  const stops = listings.slice(0, 3).map((l, idx) => ({
    listingId: l.id,
    roomId: l.roomId,
    order: idx + 1,
    scheduledDate: '2026-12-25',
    timeSlot: '09:00 – 10:30',
    durationMinutes: 45,
    note: 'Hỏi phí gửi xe',
  }));
  const ordered = suggestStraightLineTourOrder(stops, listings);
  assert.equal(ordered.length, 3);
  const checklist = createDefaultTourChecklist();
  assert.equal(checklist.length, 15);
  const ics = generateTourPlanIcs({
    id: 'tour-1',
    userId: 'usr-seeker-1',
    title: 'Tour',
    stops: ordered,
    checklist,
    createdAt: ANCHOR,
    updatedAt: ANCHOR,
  }, listings);
  assert.ok(ics.includes('BEGIN:VCALENDAR') && ics.includes('BEGIN:VEVENT') && ics.includes('END:VCALENDAR'));
});

await test('40. Verified review requires completed viewing or occupancy/contract', () => {
  const db = createSeedDatabase(ANCHOR);
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const p101 = db.rooms.find((r) => r.code === 'P.101')!;
  const ratings = { accuracy: 5, quality: 5, costTransparency: 5, location: 5, amenities: 5, hostResponse: 5, maintenance: 5, overall: 5 };
  const unverified = createVerifiedReview(db, seeker, {
    listingId: 'tm-101',
    roomId: p101.id,
    ratings,
    comment: 'Đánh giá thử khi chưa xem phòng.',
  }, ANCHOR);
  assert.equal(unverified.ok, false);
});

await test('41. Verified tenant can review, landlord can reply but CANNOT hide negative review', () => {
  const db = createSeedDatabase(ANCHOR);
  const tenant = db.users.find((u) => u.id === 'usr-tenant-1')!;
  const landlord = db.users.find((u) => u.id === 'usr-landlord-1')!;
  const admin = db.users.find((u) => u.id === 'usr-admin')!;
  const p302 = db.rooms.find((r) => r.code === 'P.302')!;
  const ratings = { accuracy: 3, quality: 3, costTransparency: 4, location: 4, amenities: 3, hostResponse: 4, maintenance: 3, overall: 3 };
  const created = createVerifiedReview(db, tenant, {
    listingId: 'tm-101',
    roomId: p302.id,
    ratings,
    comment: 'Phòng ổn nhưng cách âm hơi yếu vào buổi tối.',
  }, ANCHOR);
  assert.equal(created.ok, true);
  assert.equal(created.review.type, 'TENANT');

  const replied = addOwnerResponseToReview(created.nextState, created.review.id, landlord, 'Cảm ơn bạn, mình sẽ kiểm tra ron cửa.', ANCHOR);
  assert.equal(replied.ok, true);

  const landlordHide = moderateReview(replied.nextState, created.review.id, landlord, 'HIDDEN', 'Không thích', ANCHOR);
  assert.equal(landlordHide.ok, false, 'Landlord must NOT hide valid negative reviews');

  const adminHide = moderateReview(replied.nextState, created.review.id, admin, 'HIDDEN', 'Kiểm duyệt vi phạm', ANCHOR);
  assert.equal(adminHide.ok, true);
});

await test('42. AI Matching V2 parses UEH prompt, excludes unavailable rooms, and computes completeness', () => {
  const db = createSeedDatabase(ANCHOR);
  const listings = buildMarketplaceListings(db, { nowMs: ANCHOR_MS });
  const profile = parseSmartPreferenceQuery('Phòng gần UEH dưới 4 triệu cho 2 người, có máy lạnh, cửa sổ', DEFAULT_LANDMARKS);
  assert.equal(profile.landmarkId, 'lm-ueh-b');
  assert.equal(profile.maxRent, 4_000_000);
  assert.equal(profile.occupants, 2);
  assert.ok(profile.requiredAmenities.includes('dieu-hoa'));

  const res = evaluateAIMatchingV2(listings, profile, { landmarks: DEFAULT_LANDMARKS, includeNearMatches: true });
  const all = [...res.exactMatches, ...res.nearMatches];
  assert.ok(all.every((r) => r.listing.roomStatus !== 'OCCUPIED' && r.listing.roomStatus !== 'MAINTENANCE'));
  assert.ok(all.every((r) => r.dataCompleteness > 0 && r.dataCompleteness <= 100));
});

await test('43. Data quality warnings detect incomplete cost metadata without polluting critical integrity errors', () => {
  const db = createSeedDatabase(ANCHOR);
  assert.equal(runDatabaseIntegrityCheck(db).length, 0);
  const warnings = runDataQualityWarnings(db);
  assert.ok(warnings.some((w) => w.category === 'Chi phí chưa đầy đủ'));
});

await test('44. Integrity check catches duplicate room slug and negative rent', () => {
  const db = createSeedDatabase(ANCHOR);
  const bad = {
    ...db,
    rooms: db.rooms.map((r, i) => (i === 0 ? { ...r, baseRent: -100 } : r)),
    listings: db.listings.map((l, i) => (i === 1 ? { ...l, slug: db.listings[0].slug } : l)),
  };
  const issues = runDatabaseIntegrityCheck(bad);
  assert.ok(issues.some((i) => i.category === 'Giá phòng'));
  assert.ok(issues.some((i) => i.category === 'Trùng slug'));
});

await test('45. SEO sitemap XML generator produces valid deduplicated entries & map route parses', () => {
  assert.equal(parsePathname('/ban-do').name, 'map');
  assert.equal(parsePathname('/bo-suu-tap/phong-duoi-3-trieu').name, 'collection_detail');
  assert.equal(parsePathname('/lich-xem/ke-hoach').name, 'tour_planner');
  assert.equal(resolveLegacyHash('#ban-do'), '/ban-do');
  const xml = buildSitemapXml(['/', '/ban-do', '/ban-do', '/phong/a'], 'https://nestra.vn');
  assert.ok(xml.includes('<loc>https://nestra.vn/ban-do</loc>'));
  assert.equal(xml.match(/\/ban-do/g)?.length, 1);
});

console.log(`\nALL ${passed} TESTS PASSED`);
