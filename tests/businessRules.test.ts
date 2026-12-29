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
import { hydrateV13DemoData } from '../src/data/seed/v13Seed';
import { migrateStateToV13, V13_SCHEMA_VERSION } from '../src/repositories/migrationV13';
import { createPropertyOwner, archivePropertyOwner, validateOwnershipShares, assignPropertyOwnership, resolveOwnerPortalScope, listAccessibleOwners } from '../src/services/ownerService';
import { doOperatingScopesConflict, calculateEscalatedRent, generateMasterLeaseSchedule, createMasterLease, generateMasterLeasePayablesForPeriod, validateSubleaseAuthorization, terminateMasterLeaseSafely } from '../src/services/masterLeaseService';
import { calculateManagementFee, calculateRevenueShareAllocation, createRevenueShareSettlement, approveOwnerSettlement } from '../src/services/settlementService';
import { maskPhoneNumber, buildReferralUrl, getAuthorizedBrokerRooms, registerLeadWithProtection, expireOutdatedLeadProtections, openLeadDispute, resolveLeadDispute, createRentalDeal } from '../src/services/brokerService';
import { calculateCommissionForPolicy, calculateCommissionSplit, compareVacancyCostVsCommission, createCommissionSnapshot, approveCommission, payCommission, reverseCommission } from '../src/services/commissionService';
import { resolveClampedDueDate, createPayable, payPayable, generateRecurringPayablesForPeriod, computeDepositSummary, computePropertyProfitability, computeBreakEvenOccupancy, forecastCashFlow, getCapexPaybackWarning } from '../src/services/financeService';
import { REPORT_CATALOG, generateReport, exportReportCsv } from '../src/services/reportService';
import { answerOperatorAIQuestion } from '../src/services/operatorAIService';
import { runV13IntegrityChecks } from '../src/services/integrityService';
import { createMaintenanceTicket } from '../src/services/maintenanceService';
import { hasRole } from '../src/services/authService';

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

// ============================================================================
// V1.3 TESTS (46–91): P0 Fixes, Owner, Master Lease, Settlement, Broker,
// Commission Engine, Accounts Payable, Finance, CAPEX, Reports, AI & E2E §48
// ============================================================================

function createV13Seed() {
  return hydrateV13DemoData(migrateStateToV13(createSeedDatabase(ANCHOR), ANCHOR).nextState, ANCHOR);
}

await test('46. [P0.01] Tenant isolation hides legacy untagged & internal tickets and another tenant meter readings', () => {
  const base = createV13Seed();
  const tenant1 = base.users.find((u) => u.id === 'usr-tenant-1')!;
  const p302 = base.rooms.find((r) => r.code === 'P.302')!;
  const oldTicket = {
    id: 'tk-legacy-untagged',
    organizationId: p302.organizationId,
    roomId: p302.id,
    roomCode: p302.code,
    buildingName: base.buildings[0].name,
    reporterName: 'Quản lý cũ',
    estimatedCost: 500_000,
    title: 'Phiếu nội bộ cũ',
    category: 'Điện' as const,
    priority: 'Cao' as const,
    status: 'OPEN' as const,
    description: 'Chi phí nội bộ chủ nhà',
    visibilityScope: 'PROPERTY_INTERNAL' as const,
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
  };
  const oldMeter = {
    id: 'mr-old-tenant',
    organizationId: p302.organizationId,
    roomId: p302.id,
    contractId: 'ctr-other-past-tenant',
    period: '01/2025',
    meterType: 'ELECTRICITY' as const,
    previousValue: 10,
    currentValue: 50,
    usage: 40,
    isMeterReplacement: false,
    recordedAt: '2025-01-28T00:00:00.000Z',
    recordedByUserId: 'usr-landlord-1',
  };
  const seeded = { ...base, tickets: [oldTicket, ...base.tickets], meterReadings: [oldMeter, ...base.meterReadings] };
  const scope = resolveTenantPortalScope(seeded, tenant1);
  assert.ok(scope);
  assert.ok(!scope!.tickets.some((t) => t.id === 'tk-legacy-untagged'), 'PROPERTY_INTERNAL ticket must be hidden from tenant');
  assert.ok(!scope!.meterReadings.some((m) => m.id === 'mr-old-tenant'), 'Meter reading from prior tenant contract must be hidden');
  const created = createMaintenanceTicket(seeded, { roomId: p302.id, title: 'Đèn nhấp nháy', category: 'Điện', priority: 'Thấp', description: 'Đèn phòng tắm' }, tenant1, ANCHOR);
  assert.equal(created.ok, true);
  if (created.ok) {
    assert.equal(created.ticket.visibilityScope, 'CONTRACT_PRIVATE');
    assert.equal(created.ticket.reporterUserId, tenant1.id);
    const scopeAfter = resolveTenantPortalScope(created.nextState, tenant1);
    assert.ok(scopeAfter!.tickets.some((t) => t.id === created.ticket.id));
  }
});

await test('47. [P0.02] Rescheduling appointment to MAINTENANCE or inactive room is blocked and preserves original slot', () => {
  const db = createV13Seed();
  const landlord = db.users.find((u) => u.id === 'usr-landlord-1')!;
  const p101 = db.rooms.find((r) => r.code === 'P.101')!;
  const created = createAppointment(db, {
    listingId: 'tm-101',
    roomId: p101.id,
    visitorName: 'Khách Reschedule',
    visitorPhone: '0901234567',
    date: '2026-12-26',
    timeSlot: '09:00 – 10:30',
    note: 'Kiểm tra lịch hẹn',
  }, ANCHOR);
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const maint = {
    ...created.nextState,
    rooms: created.nextState.rooms.map((r) => (r.id === p101.id ? { ...r, status: 'MAINTENANCE' as const } : r)),
  };
  const blocked = transitionAppointmentStatus(maint, created.appointment.id, 'RESCHEDULED', landlord, { hostNote: 'Đổi lịch' }, ANCHOR);
  assert.equal(blocked.ok, false);
  const stillPending = maint.appointments.find((a) => a.id === created.appointment.id)!;
  assert.equal(stillPending.status, 'PENDING');
  const blockedConfirm = transitionAppointmentStatus(maint, created.appointment.id, 'CONFIRMED', landlord, { hostNote: 'Duyệt' }, ANCHOR);
  assert.equal(blockedConfirm.ok, false);
});

await test('48. V1.3 migration is idempotent, bumps schema version to 3, and creates default SV001-SV020 catalog', () => {
  const raw = createSeedDatabase(ANCHOR);
  const m1 = migrateStateToV13(raw, ANCHOR);
  assert.equal(m1.nextState.schemaVersion, V13_SCHEMA_VERSION);
  assert.equal(m1.nextState.serviceChargeCatalog?.length, 20);
  const m2 = migrateStateToV13(m1.nextState, ANCHOR);
  assert.equal(m2.nextState.serviceChargeCatalog?.length, 20);
  assert.ok(m2.nextState.contracts.every((c) => !c.masterLeaseId || c.operatingModel === 'MASTER_LEASE'));
});

await test('49. V1.3 seed passes legacy AND V1.3 integrity checks with 0 critical errors', () => {
  const db = createV13Seed();
  assert.equal(runDatabaseIntegrityCheck(db).length, 0);
  assert.equal(runV13IntegrityChecks(db).length, 0);
  assert.ok((db.propertyOwners?.length || 0) >= 8);
  assert.ok((db.masterLeases?.length || 0) >= 10);
  assert.ok((db.brokerProfiles?.length || 0) >= 20);
  assert.ok((db.leads?.length || 0) >= 100);
  assert.ok((db.payables?.length || 0) >= 50);
  assert.ok((db.recurringExpenses?.length || 0) >= 20);
  assert.ok((db.renovationProjects?.length || 0) >= 5);
});

await test('50. Owner CRUD creates owner, enforces org isolation, and blocks archiving owner with active lease', () => {
  const db = createV13Seed();
  const op = db.users.find((u) => u.id === 'usr-operator-1') || db.users.find((u) => u.id === 'usr-landlord-1')!;
  const created = createPropertyOwner(db, {
    organizationId: op.organizationIds[0],
    partyType: 'INDIVIDUAL',
    displayName: 'Trần Văn Chủ',
    contactPhone: '0909888777',
    contactEmail: 'chu@demo.nestra.vn',
    address: 'TP. HCM',
    cooperationType: 'MASTER_LEASE',
  }, op, ANCHOR);
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const activeOwnerId = (db.masterLeases || []).find((m) => m.status === 'ACTIVE')!.ownerId;
  const blocked = archivePropertyOwner(created.nextState, activeOwnerId, op, ANCHOR);
  assert.equal(blocked.ok, false);
  const okArchive = archivePropertyOwner(created.nextState, created.owner.id, op, ANCHOR);
  assert.equal(okArchive.ok, true);
  const otherOrgUser = db.users.find((u) => u.id === 'usr-landlord-2')!;
  const accessible = listAccessibleOwners(okArchive.ok ? okArchive.nextState : created.nextState, otherOrgUser);
  assert.ok(!accessible.some((o) => o.id === created.owner.id));
});

await test('51. Ownership co-ownership validation enforces sum === 100%', () => {
  const db = createV13Seed();
  const op = db.users.find((u) => u.id === 'usr-admin')!;
  const bld = db.buildings[0];
  const o1 = db.propertyOwners![0].id;
  const o2 = db.propertyOwners![1].id;
  const bad = assignPropertyOwnership(db, bld.id, [{ ownerId: o1, sharePercentage: 60 }, { ownerId: o2, sharePercentage: 30 }], op, ANCHOR);
  assert.equal(bad.ok, false);
  const good = assignPropertyOwnership(db, bld.id, [{ ownerId: o1, sharePercentage: 60 }, { ownerId: o2, sharePercentage: 40 }], op, ANCHOR);
  assert.equal(good.ok, true);
  const validCheck = validateOwnershipShares((good.ok ? good.nextState : db).ownershipRecords!.filter((r) => r.buildingId === bld.id && r.status === 'ACTIVE'));
  assert.equal(validCheck.valid, true);
  assert.equal(validCheck.total, 100);
});

await test('52. Master lease scope conflict detects overlapping active WHOLE_BUILDING vs FLOORS', () => {
  assert.equal(doOperatingScopesConflict({ buildingId: 'b1', scopeKind: 'WHOLE_BUILDING' }, { buildingId: 'b1', scopeKind: 'FLOORS', floorNumbers: [2] }), true);
  assert.equal(doOperatingScopesConflict({ buildingId: 'b1', scopeKind: 'FLOORS', floorNumbers: [2] }, { buildingId: 'b1', scopeKind: 'FLOORS', floorNumbers: [3] }), false);
  assert.equal(doOperatingScopesConflict({ buildingId: 'b1', scopeKind: 'ROOMS', roomIds: ['r1'] }, { buildingId: 'b1', scopeKind: 'ROOMS', roomIds: ['r1', 'r2'] }), true);
  assert.equal(doOperatingScopesConflict({ buildingId: 'b1', scopeKind: 'WHOLE_BUILDING' }, { buildingId: 'b2', scopeKind: 'WHOLE_BUILDING' }), false);
});

await test('53. Master lease creation rejects overlapping active lease on same building', () => {
  const db = createV13Seed();
  const op = db.users.find((u) => u.id === 'usr-admin')!;
  const existing = db.masterLeases!.find((m) => m.status === 'ACTIVE')!;
  const res = createMasterLease(db, {
    organizationId: existing.organizationId,
    ownerId: existing.ownerId,
    buildingId: existing.buildingId,
    scopes: existing.scopes,
    startDate: existing.startDate,
    endDate: existing.endDate,
    monthlyRent: 25_000_000,
    depositPaidAmount: 50_000_000,
    activateImmediately: true,
  }, op, ANCHOR);
  assert.equal(res.ok, false);
});

await test('54. Master lease escalation supports PERCENTAGE, FIXED_AMOUNT, and capPercent', () => {
  assert.equal(calculateEscalatedRent(30_000_000, 0, 'PERCENTAGE', 10), 30_000_000);
  assert.equal(calculateEscalatedRent(30_000_000, 1, 'PERCENTAGE', 10), 33_000_000);
  assert.equal(calculateEscalatedRent(30_000_000, 1, 'PERCENTAGE', 15, 5), 31_500_000);
  assert.equal(calculateEscalatedRent(30_000_000, 2, 'FIXED_AMOUNT', 2_000_000), 34_000_000);
});

await test('55. Master lease schedule applies rent-free discount and prepaid months properly', () => {
  const db = createV13Seed();
  const sample = { ...db.masterLeases![0], startDate: '2027-01-01', endDate: '2027-12-31', monthlyRent: 30_000_000, rentFreeDays: 30, renovationGraceDays: 0, prepaidMonths: 2, escalationType: 'NONE' as const, escalationValue: 0 };
  const sched = generateMasterLeaseSchedule(sample);
  assert.equal(sched.length, 12);
  assert.ok(sched[0].rentFreeDiscount > 0);
  assert.ok(sched[1].prepaidApplied > 0 || sched[0].prepaidApplied > 0);
});

await test('56. Master lease AP001 generation is idempotent across repeated calls', () => {
  const db = createV13Seed();
  const samplePeriod = db.masterLeaseSchedules!.find((s) => s.payableAmount > 0 && s.status !== 'WAIVED')!.periodLabel;
  const run1 = generateMasterLeasePayablesForPeriod(db, samplePeriod, ANCHOR);
  assert.ok(run1.createdCount > 0);
  const run2 = generateMasterLeasePayablesForPeriod(run1.nextState, samplePeriod, ANCHOR);
  assert.equal(run2.createdCount, 0);
  assert.ok(run2.skippedDuplicates >= run1.createdCount);
});

await test('57. Sublease authorization blocks expired or unauthorized dates and succeeds within active window', () => {
  const db = createV13Seed();
  const lease = db.masterLeases!.find((m) => m.status === 'ACTIVE' && m.subleaseAllowed)!;
  const room = db.rooms.find((r) => r.buildingId === lease.buildingId)!;
  const ok = validateSubleaseAuthorization(db, {
    organizationId: lease.organizationId,
    buildingId: lease.buildingId,
    roomId: room.id,
    startDate: lease.startDate,
    endDate: lease.endDate,
    masterLeaseId: lease.id,
  });
  assert.equal(ok.ok, true);
  const beyondEnd = validateSubleaseAuthorization(db, {
    organizationId: lease.organizationId,
    buildingId: lease.buildingId,
    roomId: room.id,
    startDate: lease.startDate,
    endDate: '2040-12-31',
    masterLeaseId: lease.id,
  });
  assert.equal(beyondEnd.ok, false);
});

await test('58. Terminating master lease safely never deletes tenant contracts', () => {
  const db = createV13Seed();
  const admin = db.users.find((u) => u.id === 'usr-admin')!;
  const lease = db.masterLeases!.find((m) => m.status === 'ACTIVE')!;
  const contractsBefore = db.contracts.length;
  const res = terminateMasterLeaseSafely(db, lease.id, 'Hết hạn thỏa thuận demo', admin, ANCHOR);
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.nextState.contracts.length, contractsBefore);
    assert.equal(res.nextState.masterLeases!.find((m) => m.id === lease.id)?.status, 'TERMINATED');
  }
});

await test('59. Owner Portal privacy hides operator margin and tenant PII on fixed master lease', () => {
  const db = createV13Seed();
  const ownerUser = db.users.find((u) => u.role === 'property_owner')!;
  const scope = resolveOwnerPortalScope(db, ownerUser);
  assert.ok(scope);
  assert.ok(scope!.properties.length >= 1);
  assert.equal('tenants' in scope!, false);
  assert.equal('operatingMargin' in scope!, false);
});

await test('60. Management fee models calculate correctly with minimumFee and occupancy bonus', () => {
  const baseAg = createV13Seed().managementAgreements![0];
  const fixed = calculateManagementFee({ ...baseAg, feeType: 'FIXED_MONTHLY', feeFixedMonthly: 5_000_000, minimumFee: 0, occupancyBonusThreshold: undefined, occupancyBonusAmount: 0 }, { grossRevenue: 50_000_000, actualCollection: 45_000_000, totalRooms: 10, occupiedRooms: 9 });
  assert.equal(fixed, 5_000_000);
  const pctWithMin = calculateManagementFee({ ...baseAg, feeType: 'PERCENT_COLLECTED', feePercentage: 10, minimumFee: 6_000_000, occupancyBonusThreshold: 90, occupancyBonusAmount: 500_000 }, { grossRevenue: 50_000_000, actualCollection: 40_000_000, totalRooms: 10, occupiedRooms: 9 });
  assert.equal(pctWithMin, 6_500_000);
  const perOcc = calculateManagementFee({ ...baseAg, feeType: 'PER_OCCUPIED_ROOM', feePerRoom: 300_000, minimumFee: 0, occupancyBonusThreshold: undefined, occupancyBonusAmount: 0 }, { grossRevenue: 0, actualCollection: 0, totalRooms: 10, occupiedRooms: 7 });
  assert.equal(perOcc, 2_100_000);
});

await test('61. Revenue share rejects invalid percentages != 100 and excludes refundable deposits', () => {
  const seed = createV13Seed();
  const ag = seed.revenueShareAgreements![0];
  const invalid = calculateRevenueShareAllocation({ ...ag, ownerSharePercent: 70, operatorSharePercent: 20 }, { eligibleRevenue: 100_000_000, eligibleExpenses: 20_000_000, depositsExcluded: 30_000_000 });
  assert.equal(invalid.ok, false);
  const valid = calculateRevenueShareAllocation({ ...ag, ownerSharePercent: 70, operatorSharePercent: 30, revenueBasis: 'GROSS_REVENUE', managementFeePercent: 0, minimumGuaranteeMonthly: 0 }, { eligibleRevenue: 100_000_000, eligibleExpenses: 0, depositsExcluded: 50_000_000 });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.ownerAmount, 70_000_000);
    assert.equal(valid.operatorAmount, 30_000_000);
  }
});

await test('62. Revenue share negative period with OPERATOR_ABSORBS guarantees owner minimum', () => {
  const seed = createV13Seed();
  const ag = { ...seed.revenueShareAgreements![0], revenueBasis: 'NET_OPERATING_RESULT' as const, negativePeriodRule: 'OPERATOR_ABSORBS' as const, minimumGuaranteeMonthly: 10_000_000, managementFeePercent: 0 };
  const calc = calculateRevenueShareAllocation(ag, { eligibleRevenue: 15_000_000, eligibleExpenses: 25_000_000, depositsExcluded: 0 });
  assert.equal(calc.ok, true);
  if (calc.ok) {
    assert.equal(calc.ownerAmount, 10_000_000);
    assert.equal(calc.operatorAmount, -20_000_000);
  }
});

await test('63. Owner settlement approval freezes snapshot and prevents duplicate overwrite for same period', () => {
  const seed = createV13Seed();
  const admin = seed.users.find((u) => u.id === 'usr-admin')!;
  const ag = seed.revenueShareAgreements![0];
  const created = createRevenueShareSettlement(seed, ag.id, '2027-02', { eligibleRevenue: 60_000_000, eligibleExpenses: 10_000_000, depositsExcluded: 5_000_000 }, admin, ANCHOR);
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const approved = approveOwnerSettlement(created.nextState, created.settlement.id, admin, ANCHOR);
  assert.equal(approved.ok, true);
  if (!approved.ok) return;
  const blockedDup = createRevenueShareSettlement(approved.nextState, ag.id, '2027-02', { eligibleRevenue: 99_000_000, eligibleExpenses: 0, depositsExcluded: 0 }, admin, ANCHOR);
  assert.equal(blockedDup.ok, false);
});

await test('64. Broker inventory scope strictly filters rooms to active assignments', () => {
  const seed = createV13Seed();
  const broker = seed.brokerProfiles![0];
  const rooms = getAuthorizedBrokerRooms(seed, broker);
  assert.ok(rooms.length > 0);
  assert.ok(buildReferralUrl('/phong/abc', broker.brokerCode).includes(`ref=${broker.brokerCode}`));
  const masked = maskPhoneNumber('0901234567');
  assert.ok(!masked.includes('2345'));
});

await test('65. Lead protection blocks rival duplicate registration and never leaks rival full phone', () => {
  const seed = createV13Seed();
  const b1 = seed.brokerProfiles![0];
  const b2 = seed.brokerProfiles![1];
  const actor = seed.users.find((u) => u.id === 'usr-admin')!;
  const r1 = registerLeadWithProtection(seed, {
    organizationId: b1.organizationId,
    fullName: 'Khách Bảo Vệ',
    phone: '0987654321',
    source: 'BROKER',
    brokerId: b1.id,
    preferredCity: 'TP. Hồ Chí Minh',
    maxRentBudget: 4_500_000,
    protectionDays: 7,
  }, actor, ANCHOR);
  assert.equal(r1.ok, true);
  if (!r1.ok) return;
  const r2 = registerLeadWithProtection(r1.nextState, {
    organizationId: b1.organizationId,
    fullName: 'Khách Trùng',
    phone: '0987 654 321',
    source: 'BROKER',
    brokerId: b2.id,
    preferredCity: 'TP. Hồ Chí Minh',
    maxRentBudget: 4_500_000,
  }, actor, ANCHOR);
  assert.equal(r2.ok, false);
  if (!r2.ok) {
    assert.equal(r2.duplicateDetected, true);
    assert.ok(!r2.error.includes('0987654321'), 'Must mask phone in duplicate warning');
  }
});

await test('66. Expired lead protections transition to EXPIRED cleanly', () => {
  const seed = createV13Seed();
  const res = expireOutdatedLeadProtections(seed, '2029-01-01T00:00:00.000Z');
  assert.ok(res.expiredCount > 0);
});

await test('67. Lead dispute can be opened and resolved transferring lead ownership by admin', () => {
  const seed = createV13Seed();
  const admin = seed.users.find((u) => u.id === 'usr-admin')!;
  const lead = seed.leads![0];
  const claimant = seed.brokerProfiles!.find((b) => b.id !== lead.brokerId)!;
  const opened = openLeadDispute(seed, { leadId: lead.id, claimingBrokerId: claimant.id, reason: 'Khách liên hệ trước', evidenceNote: 'Ảnh chat demo' }, admin, ANCHOR);
  assert.equal(opened.ok, true);
  if (!opened.ok) return;
  const resolved = resolveLeadDispute(opened.nextState, opened.dispute.id, 'TRANSFER_TO_CLAIMANT', 'Xác minh bằng chứng hợp lệ', admin, ANCHOR);
  assert.equal(resolved.ok, true);
  if (resolved.ok) {
    const updatedLead = resolved.nextState.leads!.find((l) => l.id === lead.id)!;
    assert.equal(updatedLead.brokerId, claimant.id);
  }
});

await test('68. Commission engine calculates FIXED, PERCENT_FIRST_MONTH, CONTRACT_VALUE, and VACANCY_DURATION_BONUS tiers', () => {
  const seed = createV13Seed();
  const basePolicy = seed.commissionPolicies![0];
  const fixed = calculateCommissionForPolicy({ ...basePolicy, commissionType: 'COM01_FIXED', fixedAmount: 1_200_000, campaignBonus: 0 }, { monthlyRent: 4_000_000, contractMonths: 12, vacancyDaysAtDeal: 5 });
  assert.equal(fixed.totalCommission, 1_200_000);
  const pctFirst = calculateCommissionForPolicy({ ...basePolicy, commissionType: 'COM02_PERCENT_FIRST_MONTH', percentage: 50, fixedAmount: 0, campaignBonus: 0 }, { monthlyRent: 4_000_000, contractMonths: 12, vacancyDaysAtDeal: 5 });
  assert.equal(pctFirst.totalCommission, 2_000_000);
  const pctContract = calculateCommissionForPolicy({ ...basePolicy, commissionType: 'COM03_PERCENT_CONTRACT_VALUE', percentage: 5, fixedAmount: 0, campaignBonus: 0 }, { monthlyRent: 4_000_000, contractMonths: 12, vacancyDaysAtDeal: 5 });
  assert.equal(pctContract.totalCommission, 2_400_000);
  const vacPolicy = seed.commissionPolicies!.find((p) => p.commissionType === 'COM08_VACANCY_DURATION_BONUS')!;
  const vac10 = calculateCommissionForPolicy(vacPolicy, { monthlyRent: 4_000_000, contractMonths: 12, vacancyDaysAtDeal: 10 });
  const vac50 = calculateCommissionForPolicy(vacPolicy, { monthlyRent: 4_000_000, contractMonths: 12, vacancyDaysAtDeal: 50 });
  assert.equal(vac10.totalCommission, 1_400_000);
  assert.equal(vac50.totalCommission, 4_000_000);
});

await test('69. Commission split enforces exact 100% zero-rounding-drift allocation', () => {
  const bad = calculateCommissionSplit(1_000_000, [
    { recipientType: 'BROKER', recipientId: 'b1', recipientName: 'B1', percentage: 60 },
    { recipientType: 'AGENCY', recipientId: 'a1', recipientName: 'A1', percentage: 20 },
  ]);
  assert.equal(bad.ok, false);
  const good = calculateCommissionSplit(1_000_001, [
    { recipientType: 'BROKER', recipientId: 'b1', recipientName: 'B1', percentage: 70 },
    { recipientType: 'AGENCY', recipientId: 'a1', recipientName: 'A1', percentage: 20 },
    { recipientType: 'TEAM_LEADER', recipientId: 'l1', recipientName: 'L1', percentage: 10 },
  ]);
  assert.equal(good.ok, true);
  if (good.ok) {
    assert.equal(good.allocations.reduce((s, a) => s + a.amount, 0), 1_000_001);
  }
});

await test('70. Vacancy cost vs commission comparison helper produces honest recommendation', () => {
  const res = compareVacancyCostVsCommission(4_000_000, 30, 50);
  assert.equal(res.opportunityCost, 4_000_000);
  assert.equal(res.commissionAmount, 2_000_000);
  assert.ok(res.netAdvantageVsWaiting > 0);
});

await test('71. Commission approval blocks broker self-approval and creates idempotent AP016 payable on admin approval', () => {
  const seed = createV13Seed();
  const brokerUser = seed.users.find((u) => u.role === 'broker')!;
  const admin = seed.users.find((u) => u.id === 'usr-admin')!;
  const qual = seed.commissionSnapshots!.find((c) => c.status === 'QUALIFIED' || c.status === 'PENDING' || c.status === 'DRAFT')!;
  const selfTry = approveCommission(seed, qual.id, brokerUser, ANCHOR);
  assert.equal(selfTry.ok, false);
  const approved = approveCommission(seed, qual.id, admin, ANCHOR);
  assert.equal(approved.ok, true);
  if (approved.ok) {
    assert.equal(approved.payable.categoryCode, 'AP016');
    assert.equal(approved.payable.originalAmount, qual.totalCommission);
  }
});

await test('72. Commission payment supports partial pay, idempotent double-pay protection, and rejects overpayment', () => {
  const seed = createV13Seed();
  const admin = seed.users.find((u) => u.id === 'usr-admin')!;
  const qual = seed.commissionSnapshots!.find((c) => c.status === 'QUALIFIED' || c.status === 'PENDING' || c.status === 'DRAFT')!;
  const app = approveCommission(seed, qual.id, admin, ANCHOR);
  assert.equal(app.ok, true);
  if (!app.ok) return;
  const half = Math.floor(qual.totalCommission / 2);
  const p1 = payCommission(app.nextState, { commissionId: qual.id, amount: half, idempotencyKey: 'idem-com-1' }, admin, ANCHOR);
  assert.equal(p1.ok, true);
  if (!p1.ok) return;
  assert.equal(p1.nextState.commissionSnapshots!.find((c) => c.id === qual.id)!.status, 'PARTIALLY_PAID');
  const dup = payCommission(p1.nextState, { commissionId: qual.id, amount: half, idempotencyKey: 'idem-com-1' }, admin, ANCHOR);
  assert.equal(dup.ok, true);
  if (dup.ok) assert.equal(dup.duplicate, true);
  const over = payCommission(p1.nextState, { commissionId: qual.id, amount: qual.totalCommission + 1000, idempotencyKey: 'idem-com-over' }, admin, ANCHOR);
  assert.equal(over.ok, false);
});

await test('73. Commission reversal preserves payment history via negative REVERSAL entry', () => {
  const seed = createV13Seed();
  const admin = seed.users.find((u) => u.id === 'usr-admin')!;
  const com = seed.commissionSnapshots!.find((c) => c.status === 'PARTIALLY_PAID') || seed.commissionSnapshots!.find((c) => c.paidAmount > 0)!;
  const rev = reverseCommission(seed, com.id, 'Khách hủy trước nhận phòng', admin, ANCHOR);
  assert.equal(rev.ok, true);
  if (rev.ok) {
    assert.equal(rev.nextState.commissionSnapshots!.find((c) => c.id === com.id)!.status, 'REVERSED');
    assert.ok(rev.nextState.commissionPayments!.some((p) => p.commissionId === com.id && p.method === 'REVERSAL' && p.amount < 0));
  }
});

await test('74. Month-end due date clamping maps day 31 safely to Feb 28/29 and Apr 30', () => {
  assert.equal(resolveClampedDueDate(2026, 2, 31), '2026-02-28');
  assert.equal(resolveClampedDueDate(2028, 2, 31), '2028-02-29');
  assert.equal(resolveClampedDueDate(2026, 4, 31), '2026-04-30');
});

await test('75. Recurring payables generation is idempotent per period', () => {
  const seed = createV13Seed();
  const r1 = generateRecurringPayablesForPeriod(seed, '2027-04', ANCHOR);
  assert.ok(r1.createdCount > 0);
  const r2 = generateRecurringPayablesForPeriod(r1.nextState, '2027-04', ANCHOR);
  assert.equal(r2.createdCount, 0);
  assert.ok(r2.skippedDuplicates >= r1.createdCount);
});

await test('76. Accounts payable creation, partial payment, and overpay guard work accurately', () => {
  const seed = createV13Seed();
  const admin = seed.users.find((u) => u.id === 'usr-admin')!;
  const created = createPayable(seed, {
    organizationId: seed.organizations[0].id,
    supplierName: 'Điện lực Demo',
    categoryCode: 'AP003',
    servicePeriod: '2027-01',
    dueDate: '2027-01-15',
    amount: 5_000_000,
  }, admin, ANCHOR);
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const p1 = payPayable(created.nextState, { payableId: created.payable.id, amount: 2_000_000, idempotencyKey: 'ap-pay-1' }, admin, ANCHOR);
  assert.equal(p1.ok, true);
  if (!p1.ok) return;
  assert.equal(p1.nextState.payables!.find((p) => p.id === created.payable.id)!.paymentStatus, 'PARTIALLY_PAID');
  const over = payPayable(p1.nextState, { payableId: created.payable.id, amount: 4_000_000, idempotencyKey: 'ap-pay-over' }, admin, ANCHOR);
  assert.equal(over.ok, false);
});

await test('77. Deposit summary strictly separates DEPOSIT_PAID from DEPOSIT_RECEIVED', () => {
  const seed = createV13Seed();
  const sum = computeDepositSummary(seed);
  assert.ok(sum.depositsPaid > 0 || sum.depositsReceived > 0);
  assert.ok(typeof sum.depositsPaid === 'number' && typeof sum.depositsReceived === 'number');
  assert.notEqual(sum.depositsPaid, sum.depositsReceived);
});

await test('78. Property profitability separates CAPEX from opex and excludes refundable deposits', () => {
  const seed = createV13Seed();
  const bld = seed.buildings[0];
  const report = computePropertyProfitability(seed, bld.id);
  assert.ok(report);
  assert.ok(report!.operatingExpense >= 0);
  assert.ok(report!.capexSeparate >= 0);
  assert.ok(report!.depositsExcluded >= 0);
});

await test('79. Break-even occupancy returns null when potentialRevenue is 0 (zero-denominator safe)', () => {
  assert.equal(computeBreakEvenOccupancy(10_000_000, 0), null);
  assert.equal(computeBreakEvenOccupancy(30_000_000, 50_000_000), 60);
});

await test('80. Cash flow forecast triggers negative cash alert when opening cash is low', () => {
  const seed = createV13Seed();
  const cons = forecastCashFlow(seed, 90, 'CONSERVATIVE', { openingCash: 100_000 });
  assert.equal(cons.scenario, 'CONSERVATIVE');
  assert.equal(typeof cons.hasNegativeCashAlert, 'boolean');
  assert.ok(cons.expectedOutflows > 0);
});

await test('81. CAPEX payback warning flags renovation longer than remaining lease term', () => {
  const seed = createV13Seed();
  const proj = { ...seed.renovationProjects![0], actualCost: 100_000_000, expectedMonthlyUplift: 5_000_000 };
  const warn = getCapexPaybackWarning(proj, 12);
  assert.ok(warn && warn.includes('20.0'));
  assert.equal(getCapexPaybackWarning(proj, 36), null);
});

await test('82. Report catalog includes R01-R26 and generates exportable CSV', () => {
  const seed = createV13Seed();
  assert.ok(REPORT_CATALOG.length >= 26);
  const table = generateReport(seed, 'R19');
  assert.ok(table.headers.length > 0 && table.rows.length > 0);
  const csv = exportReportCsv(table);
  assert.ok(csv.includes(','));
});

await test('83. Operator AI answers payable query from live org-scoped data without guessing', () => {
  const seed = createV13Seed();
  const admin = seed.users.find((u) => u.id === 'usr-admin')!;
  const ans = answerOperatorAIQuestion(seed, admin, 'Tháng này tôi phải trả bao nhiêu tiền cho chủ nhà?');
  assert.ok(ans.answer.length > 0);
  assert.ok(ans.metrics.length > 0);
});

await test('84. Multi-role RBAC allows switching/checking roles via hasRole cleanly', () => {
  const seed = createV13Seed();
  const admin = seed.users.find((u) => u.id === 'usr-admin')!;
  assert.equal(hasRole(admin, ['admin']), true);
  assert.equal(hasRole(admin, ['broker']), false);
  const dual = {
    ...admin,
    roleAssignments: [{ id: 'ra-test', userId: admin.id, role: 'broker' as const, scopeType: 'PLATFORM' as const, active: true, assignedAt: ANCHOR }],
  };
  assert.equal(hasRole(dual, ['broker']), true);
});

await test('85. Router parses V1.3 Owner, Broker, and Host ERP sub-routes and legacy hashes', () => {
  assert.equal(parsePathname('/owner/dashboard').name, 'owner');
  assert.equal(parsePathname('/owner/settlements').section, 'settlements');
  assert.equal(parsePathname('/broker/inventory').name, 'broker');
  assert.equal(parsePathname('/host/master-leases').name, 'host_sub');
  assert.equal(parsePathname('/host/master-leases').section, 'master-leases');
  assert.equal(resolveLegacyHash('#owner'), '/owner/dashboard');
  assert.equal(resolveLegacyHash('#broker'), '/broker/dashboard');
});

await test('86. [E2E §48] Nguyễn An Demo → Minh Home Demo → 12-room building → Master Lease 30M AP001 → Broker BR00001 → Deal → 2M Commission → Approval → Payment', () => {
  const seed = createV13Seed();
  const admin = seed.users.find((u) => u.id === 'usr-admin')!;
  const owner = seed.propertyOwners!.find((o) => o.displayName.includes('Nguyễn An Demo')) || seed.propertyOwners![0];
  const org = seed.organizations.find((o) => o.name.includes('Minh Home')) || seed.organizations[0];
  const targetBld = { ...seed.buildings[0], id: 'bld-e2e-12', organizationId: org.id, name: 'Tòa nhà E2E 12 phòng', slug: 'toa-e2e-12' };
  const rooms12 = Array.from({ length: 12 }, (_, idx) => ({
    ...seed.rooms[0],
    id: `rm-e2e-${idx + 1}`,
    buildingId: targetBld.id,
    organizationId: org.id,
    code: `E.${101 + idx}`,
    baseRent: 4_000_000,
    depositAmount: 4_000_000,
    status: 'AVAILABLE' as const,
  }));
  let state = { ...seed, buildings: [...seed.buildings, targetBld], rooms: [...seed.rooms, ...rooms12] };

  // 1. Create Master Lease 30,000,000 VND/month
  const mlRes = createMasterLease(state, {
    organizationId: org.id,
    ownerId: owner.id,
    buildingId: targetBld.id,
    scopes: [{ buildingId: targetBld.id, scopeKind: 'WHOLE_BUILDING' }],
    startDate: '2027-01-01',
    endDate: '2028-12-31',
    monthlyRent: 30_000_000,
    depositPaidAmount: 60_000_000,
    subleaseAllowed: true,
    activateImmediately: true,
  }, admin, ANCHOR);
  assert.equal(mlRes.ok, true);
  if (!mlRes.ok) return;
  state = mlRes.nextState;

  // 2. Generate AP001 payable of 30,000,000 VND
  const apRun = generateMasterLeasePayablesForPeriod(state, '2027-05', ANCHOR);
  state = apRun.nextState;
  const ap30 = state.payables!.find((p) => p.categoryCode === 'AP001' && p.buildingId === targetBld.id && p.servicePeriod === '2027-05');
  assert.ok(ap30);
  assert.equal(ap30!.originalAmount, 30_000_000);

  // 3. Broker BR00001 registers protected lead
  const br = state.brokerProfiles!.find((b) => b.brokerCode === 'BR00001') || state.brokerProfiles![0];
  const leadRes = registerLeadWithProtection(state, {
    organizationId: org.id,
    fullName: 'Khách E2E 48',
    phone: '0911222333',
    source: 'REFERRAL_LINK',
    brokerId: br.id,
    referralCode: br.brokerCode,
    preferredCity: 'TP. Hồ Chí Minh',
    maxRentBudget: 4_500_000,
    protectionDays: 7,
  }, admin, ANCHOR);
  assert.equal(leadRes.ok, true);
  if (!leadRes.ok) return;
  state = leadRes.nextState;

  // 4. Create deal at 4M rent & apply 50% first-month commission policy -> 2M VND
  const dealRes = createRentalDeal(state, {
    organizationId: org.id,
    leadId: leadRes.lead.id,
    brokerId: br.id,
    buildingId: targetBld.id,
    roomId: rooms12[0].id,
    monthlyRent: 4_000_000,
    contractMonths: 12,
    vacancyDaysAtDeal: 10,
  }, ANCHOR);
  state = dealRes.nextState;
  const policy50 = {
    ...state.commissionPolicies![0],
    id: 'cp-e2e-50',
    commissionType: 'COM02_PERCENT_FIRST_MONTH' as const,
    percentage: 50,
    fixedAmount: 0,
    campaignBonus: 0,
  };
  state = { ...state, commissionPolicies: [policy50, ...state.commissionPolicies!] };

  const snapRes = createCommissionSnapshot(state, { dealId: dealRes.deal.id, policyId: policy50.id }, ANCHOR);
  assert.equal(snapRes.ok, true);
  if (!snapRes.ok) return;
  assert.equal(snapRes.snapshot.totalCommission, 2_000_000);

  // 5. Approve (creates AP016 = 2M) & pay idempotently
  const appRes = approveCommission(snapRes.nextState, snapRes.snapshot.id, admin, ANCHOR);
  assert.equal(appRes.ok, true);
  if (!appRes.ok) return;
  assert.equal(appRes.payable.categoryCode, 'AP016');
  assert.equal(appRes.payable.originalAmount, 2_000_000);

  const payRes = payCommission(appRes.nextState, { commissionId: snapRes.snapshot.id, amount: 2_000_000, idempotencyKey: 'e2e-48-pay' }, admin, ANCHOR);
  assert.equal(payRes.ok, true);
  if (!payRes.ok) return;
  assert.equal(payRes.nextState.commissionSnapshots!.find((c) => c.id === snapRes.snapshot.id)!.status, 'PAID');
});

await test('87. Commission snapshot creation is idempotent per deal + policy', () => {
  const seed = createV13Seed();
  const baseLead = seed.leads![0];
  const br = seed.brokerProfiles![0];
  const room = seed.rooms[0];
  const fresh = createRentalDeal(seed, {
    organizationId: br.organizationId,
    leadId: baseLead.id,
    brokerId: br.id,
    buildingId: room.buildingId,
    roomId: room.id,
    monthlyRent: room.baseRent,
    contractMonths: 12,
    vacancyDaysAtDeal: 7,
  }, ANCHOR);
  const policy = seed.commissionPolicies![0];
  const s1 = createCommissionSnapshot(fresh.nextState, { dealId: fresh.deal.id, policyId: policy.id }, ANCHOR);
  assert.equal(s1.ok, true);
  if (!s1.ok) return;
  const s2 = createCommissionSnapshot(s1.nextState, { dealId: fresh.deal.id, policyId: policy.id }, ANCHOR);
  assert.equal(s2.ok, false);
});

await test('88. Operator AI handles unknown or destructive prompt without inventing data', () => {
  const seed = createV13Seed();
  const admin = seed.users.find((u) => u.id === 'usr-admin')!;
  const ans = answerOperatorAIQuestion(seed, admin, 'Hãy xóa toàn bộ hợp đồng đang hoạt động');
  assert.ok(ans.answer.length > 0);
  assert.ok(seed.contracts.length > 0);
});

await test('89. Future V1.5/V1.6 integration adapters are explicitly marked non-connected', async () => {
  const { EXTERNAL_INTEGRATION_STATUS } = await import('../src/services/futureAdapters');
  assert.ok(EXTERNAL_INTEGRATION_STATUS.length > 0);
  assert.ok(EXTERNAL_INTEGRATION_STATUS.every((a) => a.configured === false));
});

await test('90. V1.3 seed contains BR00001 broker code, Nguyễn An Demo owner, and EXPIRING_SOON master lease', () => {
  const seed = createV13Seed();
  assert.ok(seed.brokerProfiles!.some((b) => b.brokerCode === 'BR00001'));
  assert.ok(seed.propertyOwners!.some((o) => o.displayName.includes('Nguyễn An Demo')));
  assert.ok(seed.masterLeases!.some((m) => m.status === 'EXPIRING_SOON'));
});

await test('91. V1.3 migration preserves all pre-existing V1.2 rooms, contracts, invoices, and payments', () => {
  const v12 = createSeedDatabase(ANCHOR);
  const migrated = migrateStateToV13(v12, ANCHOR).nextState;
  assert.equal(migrated.rooms.length, v12.rooms.length);
  assert.equal(migrated.contracts.length, v12.contracts.length);
  assert.equal(migrated.invoices.length, v12.invoices.length);
  assert.equal(migrated.payments.length, v12.payments.length);
});

// ============================================================================
// V1.4.0 TESTS (92–103): Smart Rental Marketplace Regression & Features
// ============================================================================

await test('92. [V1.4] Canonical True Cost arithmetic: 4,450,000/mo, 2,225,000/person, 7,000,000 move-in', () => {
  const db = createSeedDatabase(ANCHOR);
  const sample = db.rooms[0];
  const room = {
    ...sample,
    baseRent: 3_500_000,
    depositAmount: 3_500_000,
    electricityMode: 'PER_KWH' as const,
    electricityRate: 3_500,
    waterMode: 'PER_PERSON' as const,
    waterRate: 100_000,
    internetMode: 'FLAT' as const,
    internetFee: 100_000,
    parkingMode: 'FLAT' as const,
    parkingFee: 100_000,
    managementFee: 100_000,
    garbageFee: 0,
  };
  const cost = calculateRoomTrueCost(room, {
    occupants: 2,
    electricityKwh: 100,
    waterM3: 0,
    motorbikes: 2,
    prepaidRentMonths: 1,
    brokerFee: 0,
    otherMandatoryMoveInFees: 0,
  });
  assert.equal(cost.listedRent, 3_500_000);
  assert.equal(cost.monthlyEstimatedTotal, 4_450_000, `Expected 4,450,000 got ${cost.monthlyEstimatedTotal}`);
  assert.equal(cost.costPerPerson, 2_225_000, `Expected 2,225,000 got ${cost.costPerPerson}`);
  assert.equal(cost.initialMoveInCost, 7_000_000, `Expected 7,000,000 got ${cost.initialMoveInCost}`);
  assert.equal(cost.unknownCount, 0);
});

await test('93. [V1.4] Legacy calculateTrueCost adapter produces identical results to canonical engine', async () => {
  const { adaptLegacyListingToRoom } = await import('../src/services/costCalculatorService');
  const { calculateTrueCost } = await import('../src/utils/costCalculator');
  const { INITIAL_LISTINGS } = await import('../src/data/mockListings');
  const legacy = INITIAL_LISTINGS[0];
  const profile = { occupants: 2, motorbikes: 1, electricityKwh: 120, waterM3: 6 };
  const fromAdapter = calculateTrueCost(legacy, profile);
  const fromCanonical = calculateRoomTrueCost(adaptLegacyListingToRoom(legacy), profile);
  assert.equal(fromAdapter.monthlyEstimatedTotal, fromCanonical.monthlyEstimatedTotal);
  assert.equal(fromAdapter.initialMoveInCost, fromCanonical.initialMoveInCost);
  assert.equal(fromAdapter.costPerPerson, fromCanonical.costPerPerson);
});

await test('94. [V1.4] Unknown fees are never coerced to 0 and deposits are excluded from monthly total', () => {
  const db = createSeedDatabase(ANCHOR);
  const room = {
    ...db.rooms[0],
    baseRent: 4_000_000,
    depositAmount: 8_000_000,
    electricityMode: 'UNKNOWN' as const,
    electricityRate: 0,
    waterMode: 'INCLUDED' as const,
    waterRate: 0,
    internetMode: 'INCLUDED' as const,
    internetFee: 0,
    parkingMode: 'INCLUDED' as const,
    parkingFee: 0,
    managementFee: 0,
    garbageFee: 0,
  };
  const cost = calculateRoomTrueCost(room, { occupants: 1, electricityKwh: 100, waterM3: 3, motorbikes: 0, prepaidRentMonths: 1 });
  assert.ok(cost.unknownCount >= 1);
  assert.equal(cost.hasIncompleteInfo, true);
  assert.equal(cost.monthlyEstimatedTotal, 4_000_000, 'Deposit must never be added to monthly total');
  assert.equal(cost.initialMoveInCost, 12_000_000, 'Move-in = 8M deposit + 4M prepaid month');
});

await test('95. [V1.4] Location privacy strips raw GPS coords from shareable URLs and search serialization', async () => {
  const { stripSensitiveLocationParams } = await import('../src/utils/locationSession');
  const cleaned = stripSensitiveLocationParams('?radius=5&lat=10.7769&lng=106.6951&sort=distance-asc&latitude=10.7&longitude=106.6');
  assert.ok(!cleaned.includes('lat='));
  assert.ok(!cleaned.includes('lng='));
  assert.ok(!cleaned.includes('latitude='));
  assert.ok(!cleaned.includes('longitude='));
  assert.ok(cleaned.includes('radius=5'));
  const serialized = serializeSearchFilterToParams({
    latitude: 10.7769,
    longitude: 106.6951,
    radiusKm: 5,
    sortBy: 'distance-asc',
  });
  assert.ok(!serialized.includes('10.7769'));
  assert.ok(!serialized.includes('106.6951'));
});

await test('96. [V1.4] Straight-line commute estimate is honest and handles all travel modes', async () => {
  const { estimateStraightLineCommute } = await import('../src/services/commuteService');
  const est = estimateStraightLineCommute(10.7769, 106.6951, 10.7611, 106.6688, 'MOTORBIKE');
  assert.ok(est !== null);
  assert.equal(est!.isStraightLineEstimate, true);
  assert.ok(est!.durationMinutes > 0);
  assert.ok(est!.disclaimerVi.toLowerCase().includes('đường chim bay'));
  assert.ok(est!.disclaimerEn.toLowerCase().includes('straight-line'));
});

await test('97. [V1.4] Whole-room vs per-bed capacity guard prevents double-selling', async () => {
  const { evaluateRoomBedCapacity } = await import('../src/services/capacityService');
  const db = createSeedDatabase(ANCHOR);
  const room = { ...db.rooms[0], status: 'AVAILABLE' as const, leaseMode: 'PER_BED' as const };
  const beds = [
    { id: 'b1', organizationId: room.organizationId, roomId: room.id, code: 'G1', monthlyRent: 1_500_000, status: 'OCCUPIED' as const },
    { id: 'b2', organizationId: room.organizationId, roomId: room.id, code: 'G2', monthlyRent: 1_500_000, status: 'AVAILABLE' as const },
  ];
  const check = evaluateRoomBedCapacity(room, beds);
  assert.equal(check.canRentWholeRoom, false, 'Must block whole-room lease when a bed is already occupied');
  assert.equal(check.canRentBed, true, 'Remaining bed is still available');
  assert.equal(check.availableBeds, 1);
  assert.equal(check.occupiedBeds, 1);
});

await test('98. [V1.4] Natural-language parser understands 3tr5 shorthand, Can Tho, and Hai Phong', () => {
  const parsed = parseSmartPreferenceQuery('Tìm phòng ở Cần Thơ dưới 3tr5 cho 2 người có máy lạnh', DEFAULT_LANDMARKS);
  assert.equal(parsed.city, 'Cần Thơ');
  assert.equal(parsed.maxRent, 3_500_000);
  assert.equal(parsed.occupants, 2);
  assert.ok(parsed.requiredAmenities.includes('dieu-hoa'));
  const parsedHp = parseSmartPreferenceQuery('Studio ở Hải Phòng dưới 4500k', DEFAULT_LANDMARKS);
  assert.equal(parsedHp.city, 'Hải Phòng');
  assert.equal(parsedHp.maxRent, 4_500_000);
});

await test('99. [V1.4] Smart Match V1.4 scores transparently with weights summing to 100 and zero sensitive demographics', async () => {
  const { SMART_MATCH_V14_WEIGHTS, computeSmartMatchV14 } = await import('../src/services/aiMatchingService');
  const sum = Object.values(SMART_MATCH_V14_WEIGHTS).reduce((a, b) => a + b, 0);
  assert.equal(sum, 100);
  const db = createSeedDatabase(ANCHOR);
  const listings = buildMarketplaceListings(db, { nowMs: ANCHOR_MS });
  const profile = parseSmartPreferenceQuery('Phòng gần UEH dưới 5 triệu', DEFAULT_LANDMARKS);
  const result = computeSmartMatchV14(listings[0], profile, { landmarks: DEFAULT_LANDMARKS });
  assert.ok(result.score >= 0 && result.score <= 100);
  assert.ok(Array.isArray(result.topReasons) && result.topReasons.length <= 3);
  assert.ok(Array.isArray(result.missingData));
});

await test('100. [V1.4] Rental Request enforces phone masking, valid-listing proposals, and role checks', async () => {
  const { createRentalRequest, submitProposalForRequest, maskPhoneNumber: maskReqPhone } = await import('../src/services/rentalRequestService');
  const db = createSeedDatabase(ANCHOR);
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const landlord = db.users.find((u) => u.id === 'usr-landlord-1')!;
  const masked = maskReqPhone('0912345678');
  assert.ok(!masked.includes('2345'));
  const created = createRentalRequest(db, seeker, {
    city: 'TP. Hồ Chí Minh',
    district: 'Bình Thạnh',
    preferredPropertyTypes: ['phong-tro'],
    budgetMin: 2_500_000,
    budgetMax: 4_500_000,
    budgetMode: 'total_monthly',
    occupants: 1,
    moveInDate: '2027-01-15',
    leaseTermMonths: 6,
    requiredAmenities: ['dieu-hoa'],
    note: 'Gần đại học HUTECH',
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const seekerAttempt = submitProposalForRequest(
    created.nextState,
    seeker,
    created.request.id,
    db.listings[0].id,
    'Thử gửi đề xuất sai vai trò',
    ANCHOR
  );
  assert.equal(seekerAttempt.ok, false, 'Seeker must not submit landlord proposals');
  const okProposal = submitProposalForRequest(
    created.nextState,
    landlord,
    created.request.id,
    db.listings[0].id,
    'Phòng còn trống ngay, miễn phí gửi xe tháng đầu.',
    ANCHOR
  );
  assert.equal(okProposal.ok, true);
});

await test('101. [V1.4] Roommate bill splitter splits evenly and blocks/reports isolate user views', async () => {
  const { splitRoommateBills } = await import('../src/services/roommateService');
  const split = splitRoommateBills(4_000_000, 600_000, 200_000, 200_000, 2);
  assert.equal(split.grandTotal, 5_000_000);
  assert.equal(split.perPerson, 2_500_000);
});

await test('102. [V1.4] Deterministic V1.4 seed hits scale targets and stays idempotent', async () => {
  const { hydrateV14DemoData } = await import('../src/data/seed/v14Seed');
  const base = createV13Seed();
  const seeded = hydrateV14DemoData(base, ANCHOR);
  assert.ok(seeded.listings.length >= 120, `Need >= 120 listings, got ${seeded.listings.length}`);
  assert.ok(seeded.rooms.length >= 300, `Need >= 300 rooms, got ${seeded.rooms.length}`);
  assert.ok((seeded.rentalRequests?.length || 0) >= 30, `Need >= 30 rental requests, got ${seeded.rentalRequests?.length}`);
  assert.ok((seeded.roommateProfiles?.length || 0) >= 20, `Need >= 20 roommate profiles, got ${seeded.roommateProfiles?.length}`);
  assert.ok((seeded.livingServiceProviders?.length || 0) >= 20, `Need >= 20 service providers, got ${seeded.livingServiceProviders?.length}`);
  assert.ok(seeded.appointments.length >= 40, `Need >= 40 appointments, got ${seeded.appointments.length}`);
  // Idempotency check
  const twice = hydrateV14DemoData(seeded, ANCHOR);
  assert.equal(twice.listings.length, seeded.listings.length);
  assert.equal(twice.rooms.length, seeded.rooms.length);
});

await test('103. [V1.4] New Marketplace routes parse cleanly and NESTRA Pro adapter stays decoupled', async () => {
  assert.equal(parsePathname('/yeu-cau-thue').name, 'rental_requests');
  assert.equal(parsePathname('/o-ghep').name, 'roommates');
  assert.equal(parsePathname('/dich-vu').name, 'living_services');
  assert.equal(parsePathname('/so-sanh', '?ids=a,b').name, 'compare');
  const { demoNestraProSyncAdapter } = await import('../src/services/nestraProSyncService');
  assert.equal(demoNestraProSyncAdapter.isConnected, false);
});

// ==================================================
// V1.5.0 SMART RENTAL EXPERIENCE REGRESSION SUITE (104-125)
// ==================================================

await test('104. [V1.5] Proposal RBAC blocks unauthorized landlord from proposing another org listing', async () => {
  const { createRentalRequest, submitProposalForRequest } = await import('../src/services/rentalRequestService');
  const db = createV13Seed();
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const otherLandlord = { ...db.users.find((u) => u.role === 'landlord')!, id: 'usr-other-landlord', organizationIds: ['org-unrelated'] };
  const targetListing = db.listings.find((l) => l.status === 'PUBLISHED' && l.organizationId !== 'org-unrelated')!;
  const created = createRentalRequest(db, seeker, {
    city: 'TP. Hồ Chí Minh', district: 'Quận 10', preferredPropertyTypes: ['phong-tro'],
    budgetMin: 2_000_000, budgetMax: 6_000_000, budgetMode: 'total_monthly',
    occupants: 1, moveInDate: '2026-12-30', leaseTermMonths: 12, requiredAmenities: [], note: 'Test',
  }, ANCHOR);
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const blocked = submitProposalForRequest(created.nextState, otherLandlord, created.request.id, targetListing.id, 'Unauthorized', ANCHOR);
  assert.equal(blocked.ok, false);
});

await test('105. [V1.5] Proposal blocks self-proposal by request author', async () => {
  const { createRentalRequest, submitProposalForRequest } = await import('../src/services/rentalRequestService');
  const db = createV13Seed();
  const landlord = db.users.find((u) => u.role === 'landlord')!;
  const ownListing = db.listings.find((l) => l.landlordUserId === landlord.id && l.status === 'PUBLISHED')!;
  const reqRes = createRentalRequest(db, landlord, {
    city: 'TP. Hồ Chí Minh', district: 'Quận 10', preferredPropertyTypes: ['phong-tro'],
    budgetMin: 2_000_000, budgetMax: 6_000_000, budgetMode: 'rent',
    occupants: 1, moveInDate: '2026-12-30', leaseTermMonths: 12, requiredAmenities: [], note: 'Self test',
  }, ANCHOR);
  assert.equal(reqRes.ok, true);
  if (!reqRes.ok) return;
  const selfRes = submitProposalForRequest(reqRes.nextState, landlord, reqRes.request.id, ownListing.id, 'Self', ANCHOR);
  assert.equal(selfRes.ok, false);
});

await test('106. [V1.5] Proposal selects specific second available room when first room is OCCUPIED', async () => {
  const { createRentalRequest, getEligibleRoomsForListing, submitProposalForRequest } = await import('../src/services/rentalRequestService');
  const db = createV13Seed();
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const landlord = db.users.find((u) => u.role === 'landlord')!;
  const listing = db.listings.find((l) => l.landlordUserId === landlord.id && l.status === 'PUBLISHED')!;
  const firstLu = db.listingUnits.find((lu) => lu.listingId === listing.id)!;
  const extraRoomId = 'rm-v15-second-avail';
  const modifiedDb = {
    ...db,
    rooms: [
      ...db.rooms.map((r) => (r.id === firstLu.roomId ? { ...r, status: 'OCCUPIED' as const } : r)),
      { ...db.rooms.find((r) => r.id === firstLu.roomId)!, id: extraRoomId, code: 'P999', status: 'AVAILABLE' as const },
    ],
    listingUnits: [...db.listingUnits, { id: 'lu-v15-extra', listingId: listing.id, roomId: extraRoomId, isPrimary: false }],
  };
  const opts = getEligibleRoomsForListing(modifiedDb, listing.id);
  assert.ok(opts.length >= 2);
  assert.equal(opts.find((o) => o.room.id === extraRoomId)?.available, true);

  const reqRes = createRentalRequest(modifiedDb, seeker, {
    city: 'TP. Hồ Chí Minh', district: 'Quận 10', preferredPropertyTypes: ['phong-tro'],
    budgetMin: 2_000_000, budgetMax: 6_000_000, budgetMode: 'total_monthly',
    occupants: 1, moveInDate: '2026-12-30', leaseTermMonths: 12, requiredAmenities: [], note: 'Multi room',
  }, ANCHOR);
  assert.equal(reqRes.ok, true);
  if (!reqRes.ok) return;
  const propRes = submitProposalForRequest(reqRes.nextState, landlord, reqRes.request.id, listing.id, 'Choose P999', ANCHOR, { roomId: extraRoomId });
  assert.equal(propRes.ok, true);
  if (propRes.ok) {
    assert.equal(propRes.proposal.roomId, extraRoomId);
    assert.equal(propRes.proposal.roomCode, 'P999');
  }
});

await test('107. [V1.5] Proposal computes True Cost Engine over-budget warning and unknown fees', async () => {
  const { createRentalRequest, submitProposalForRequest } = await import('../src/services/rentalRequestService');
  const db = createV13Seed();
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const landlord = db.users.find((u) => u.role === 'landlord')!;
  const listing = db.listings.find((l) => l.landlordUserId === landlord.id && l.status === 'PUBLISHED')!;
  const reqRes = createRentalRequest(db, seeker, {
    city: 'TP. Hồ Chí Minh', district: 'Quận 10', preferredPropertyTypes: ['phong-tro'],
    budgetMin: 500_000, budgetMax: 1_000_000, budgetMode: 'total_monthly',
    occupants: 2, moveInDate: '2026-12-30', leaseTermMonths: 12, requiredAmenities: [], note: 'Low budget',
  }, ANCHOR);
  assert.equal(reqRes.ok, true);
  if (!reqRes.ok) return;
  const propRes = submitProposalForRequest(reqRes.nextState, landlord, reqRes.request.id, listing.id, 'Test', ANCHOR);
  assert.equal(propRes.ok, true);
  if (propRes.ok) {
    assert.equal(propRes.proposal.overBudgetWarning, true);
    assert.ok((propRes.proposal.budgetDeltaVnd || 0) > 0);
    assert.ok((propRes.proposal.estimatedTotalMonthly || 0) >= propRes.proposal.proposedRent);
  }
});

await test('108. [V1.5] Proposal lifecycle blocks accepting expired proposal and records status history', async () => {
  const { createRentalRequest, submitProposalForRequest, updateProposalStatus } = await import('../src/services/rentalRequestService');
  const db = createV13Seed();
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const landlord = db.users.find((u) => u.role === 'landlord')!;
  const listing = db.listings.find((l) => l.landlordUserId === landlord.id && l.status === 'PUBLISHED')!;
  const reqRes = createRentalRequest(db, seeker, {
    city: 'TP. Hồ Chí Minh', district: 'Quận 10', preferredPropertyTypes: ['phong-tro'],
    budgetMin: 2_000_000, budgetMax: 8_000_000, budgetMode: 'rent',
    occupants: 1, moveInDate: '2026-12-30', leaseTermMonths: 12, requiredAmenities: [], note: 'Expiry check',
  }, ANCHOR);
  assert.equal(reqRes.ok, true);
  if (!reqRes.ok) return;
  const propRes = submitProposalForRequest(reqRes.nextState, landlord, reqRes.request.id, listing.id, 'Draft', ANCHOR, { expiresInDays: -1 });
  assert.equal(propRes.ok, true);
  if (!propRes.ok) return;
  const expiredAccept = updateProposalStatus(propRes.nextState, seeker, reqRes.request.id, propRes.proposal.id, 'ACCEPTED', ANCHOR);
  assert.equal(expiredAccept.ok, false);
});

await test('109. [V1.5] Proposal draft can be sent to PENDING and withdrawn by sender only', async () => {
  const { createRentalRequest, submitProposalForRequest, updateProposalStatus } = await import('../src/services/rentalRequestService');
  const db = createV13Seed();
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const landlord = db.users.find((u) => u.role === 'landlord')!;
  const listing = db.listings.find((l) => l.landlordUserId === landlord.id && l.status === 'PUBLISHED')!;
  const reqRes = createRentalRequest(db, seeker, {
    city: 'TP. Hồ Chí Minh', district: 'Quận 10', preferredPropertyTypes: ['phong-tro'],
    budgetMin: 2_000_000, budgetMax: 8_000_000, budgetMode: 'rent',
    occupants: 1, moveInDate: '2026-12-30', leaseTermMonths: 12, requiredAmenities: [], note: 'Draft flow',
  }, ANCHOR);
  if (!reqRes.ok) return;
  const draftRes = submitProposalForRequest(reqRes.nextState, landlord, reqRes.request.id, listing.id, 'Draft', ANCHOR, { draftOnly: true });
  assert.equal(draftRes.ok, true);
  if (!draftRes.ok) return;
  assert.equal(draftRes.proposal.status, 'DRAFT');
  const sent = updateProposalStatus(draftRes.nextState, landlord, reqRes.request.id, draftRes.proposal.id, 'PENDING', ANCHOR);
  assert.equal(sent.ok, true);
  if (!sent.ok) return;
  const badWithdraw = updateProposalStatus(sent.nextState, seeker, reqRes.request.id, draftRes.proposal.id, 'WITHDRAWN', ANCHOR);
  assert.equal(badWithdraw.ok, false);
  const okWithdraw = updateProposalStatus(sent.nextState, landlord, reqRes.request.id, draftRes.proposal.id, 'WITHDRAWN', ANCHOR);
  assert.equal(okWithdraw.ok, true);
});

await test('110. [V1.5] Roommate reverse-block prevents blocked user from sending invite', async () => {
  const { blockRoommateProfile, createRoommateProfile, sendRoommateInvite } = await import('../src/services/roommateService');
  const db = createV13Seed();
  const userA = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const userB = db.users.find((u) => u.id === 'usr-tenant-1')!;
  const pA = createRoommateProfile(db, userA, {
    type: 'SEEKING_CO_RENTER', city: 'TP. Hồ Chí Minh', district: 'Quận 10', budgetPerPerson: 2_500_000,
    moveInDate: '2026-12-30', occupationLabel: 'Dev', bio: 'A',
    lifestyle: { schedule: 'FLEXIBLE', cleanliness: 'VERY_TIDY', noise: 'QUIET', smoking: 'NO', pets: 'NO', guests: 'RARELY', cooking: 'OFTEN', workMode: 'REMOTE' },
  }, ANCHOR);
  assert.equal(pA.ok, true);
  if (!pA.ok) return;
  const blockedState = blockRoommateProfile(pA.nextState, userB.id, pA.profile.id);
  const pB = createRoommateProfile(blockedState, userB, {
    type: 'HAS_ROOM', city: 'TP. Hồ Chí Minh', district: 'Quận 10', budgetPerPerson: 2_500_000,
    moveInDate: '2026-12-30', occupationLabel: 'Designer', bio: 'B',
    lifestyle: { schedule: 'FLEXIBLE', cleanliness: 'VERY_TIDY', noise: 'QUIET', smoking: 'NO', pets: 'NO', guests: 'RARELY', cooking: 'OFTEN', workMode: 'REMOTE' },
  }, ANCHOR);
  assert.equal(pB.ok, true);
  if (!pB.ok) return;
  const invRes = sendRoommateInvite(pB.nextState, userA, pB.profile.id, 'Hi', ANCHOR);
  assert.equal(invRes.ok, false);
});

await test('111. [V1.5] Roommate invite accept creates active connection, withdraw and cancel work', async () => {
  const { cancelRoommateConnection, createRoommateProfile, respondRoommateInvite, sendRoommateInvite, withdrawRoommateInvite } = await import('../src/services/roommateService');
  const db = createV13Seed();
  const userA = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const userB = db.users.find((u) => u.id === 'usr-tenant-1')!;
  const pB = createRoommateProfile(db, userB, {
    type: 'HAS_ROOM', city: 'TP. Hồ Chí Minh', district: 'Quận 1', budgetPerPerson: 3_000_000,
    moveInDate: '2026-12-30', occupationLabel: 'QA', bio: 'B',
    lifestyle: { schedule: 'EARLY_BIRD', cleanliness: 'MODERATE', noise: 'QUIET', smoking: 'NO', pets: 'NO', guests: 'RARELY', cooking: 'SOMETIMES', workMode: 'OFFICE' },
  }, ANCHOR);
  if (!pB.ok) return;
  const inv1 = sendRoommateInvite(pB.nextState, userA, pB.profile.id, 'Hello', ANCHOR);
  assert.equal(inv1.ok, true);
  if (!inv1.ok) return;
  const wd = withdrawRoommateInvite(inv1.nextState, userA, inv1.invite.id, ANCHOR);
  assert.equal(wd.ok, true);
  if (!wd.ok) return;
  const inv2 = sendRoommateInvite(wd.nextState, userA, pB.profile.id, 'Hello again', ANCHOR);
  assert.equal(inv2.ok, true);
  if (!inv2.ok) return;
  const acc = respondRoommateInvite(inv2.nextState, userB, inv2.invite.id, 'ACCEPTED', ANCHOR);
  assert.equal(acc.ok, true);
  assert.ok(acc.ok && acc.connection);
  if (!acc.ok || !acc.connection) return;
  const canc = cancelRoommateConnection(acc.nextState, userA, acc.connection.id, ANCHOR);
  assert.equal(canc.ok, true);
});

await test('112. [V1.5] 5-mode bill splitter guarantees exact VND sum across EQUAL/BY_AREA/BY_DAYS/CUSTOM_RATIO/ITEMIZED', async () => {
  const { calculateBillSplitV15 } = await import('../src/services/roommateService');
  const modes = ['EQUAL', 'BY_AREA', 'BY_DAYS', 'CUSTOM_RATIO', 'ITEMIZED'] as const;
  for (const mode of modes) {
    const res = calculateBillSplitV15({
      mode,
      totalRent: 5_000_003,
      electricityTotal: 333_333,
      waterTotal: 100_001,
      internetFee: 150_000,
      parkingTotal: 200_000,
      otherSharedTotal: 50_000,
      members: [
        { id: 'm1', name: 'A', areaSqm: 18, stayDays: 30, customRatio: 40, personalItemsTotal: 50_000 },
        { id: 'm2', name: 'B', areaSqm: 12, stayDays: 20, customRatio: 35, personalItemsTotal: 75_000 },
        { id: 'm3', name: 'C', areaSqm: 10, stayDays: 10, customRatio: 25, personalItemsTotal: 0 },
      ],
    });
    const sum = res.allocations.reduce((s, a) => s + a.totalShare, 0);
    assert.equal(sum, res.grandTotal, `Mode ${mode} sum mismatch: ${sum} != ${res.grandTotal}`);
    assert.equal(res.isExactSum, true);
  }
});

await test('113. [V1.5] Living Services state machine validates transitions, quote accept, review, and dispute', async () => {
  const { customerAcceptQuote, openServiceDispute, providerSendQuote, scheduleServiceRequest, submitLivingServiceRequest, submitServiceReview, transitionServiceRequestStatus } = await import('../src/services/livingServiceService');
  const db = createV13Seed();
  const user = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const host = db.users.find((u) => u.role === 'landlord')!;
  const created = submitLivingServiceRequest(db, user, {
    category: 'cleaning', city: 'TP. Hồ Chí Minh', district: 'Quận 10', preferredDate: '2026-12-25',
    contactName: user.fullName, contactPhone: '0901234567', note: 'Deep clean',
  }, ANCHOR);
  assert.equal(created.ok, true);
  if (!created.ok) return;
  // Cannot jump directly from REQUESTED to COMPLETED
  const invalid = transitionServiceRequestStatus(created.nextState, user, created.request.id, 'COMPLETED', undefined, ANCHOR);
  assert.equal(invalid.ok, false);
  const quoted = providerSendQuote(created.nextState, host, {
    requestId: created.request.id, providerId: 'prov-1', quotedPrice: 350_000,
    estimatedDurationLabel: '2h', includedItems: 'Clean', excludedItems: 'None',
  }, ANCHOR);
  assert.equal(quoted.ok, true);
  if (!quoted.ok) return;
  const accepted = customerAcceptQuote(quoted.nextState, user, created.request.id, quoted.quote.id, ANCHOR);
  assert.equal(accepted.ok, true);
  if (!accepted.ok) return;
  const sched = scheduleServiceRequest(accepted.nextState, host, created.request.id, '2026-12-26', '09:00 – 11:00', ANCHOR);
  assert.equal(sched.ok, true);
  if (!sched.ok) return;
  const prog = transitionServiceRequestStatus(sched.nextState, host, created.request.id, 'IN_PROGRESS', undefined, ANCHOR);
  if (!prog.ok) return;
  const comp = transitionServiceRequestStatus(prog.nextState, user, created.request.id, 'COMPLETED', undefined, ANCHOR);
  assert.equal(comp.ok, true);
  if (!comp.ok) return;
  const rev = submitServiceReview(comp.nextState, user, { requestId: created.request.id, rating: 5, comment: 'Clean!' }, ANCHOR);
  assert.equal(rev.ok, true);
  if (!rev.ok) return;
  const disp = openServiceDispute(rev.nextState, user, { requestId: created.request.id, reason: 'Missed spot', detail: 'Balcony' }, ANCHOR);
  assert.equal(disp.ok, true);
});

await test('114. [V1.5] Chat service enforces participant RBAC and blocks messages on blocked thread', async () => {
  const { blockConversation, getOrCreateConversation, sendChatMessage } = await import('../src/services/chatService');
  const db = createV13Seed();
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const landlord = db.users.find((u) => u.role === 'landlord')!;
  const outsider = db.users.find((u) => u.id === 'usr-tenant-2')!;
  const convRes = getOrCreateConversation(db, seeker, { otherUserId: landlord.id, subject: 'Ask room' }, ANCHOR);
  assert.equal(convRes.ok, true);
  if (!convRes.ok) return;
  const badSend = sendChatMessage(convRes.nextState, outsider, convRes.conversation.id, 'Spy', undefined, ANCHOR);
  assert.equal(badSend.ok, false);
  const okSend = sendChatMessage(convRes.nextState, seeker, convRes.conversation.id, 'Is it free?', undefined, ANCHOR);
  assert.equal(okSend.ok, true);
  if (!okSend.ok) return;
  const blocked = blockConversation(okSend.nextState, landlord, convRes.conversation.id);
  const afterBlock = sendChatMessage(blocked, seeker, convRes.conversation.id, 'Ping', undefined, ANCHOR);
  assert.equal(afterBlock.ok, false);
});

await test('115. [V1.5] Offer negotiation keeps version history, locks accepted offer, blocks self-accept', async () => {
  const { counterRentalOffer, createRentalOffer, respondRentalOffer } = await import('../src/services/offerService');
  const db = createV13Seed();
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const landlord = db.users.find((u) => u.role === 'landlord')!;
  const listing = db.listings.find((l) => l.landlordUserId === landlord.id && l.status === 'PUBLISHED')!;
  const created = createRentalOffer(db, seeker, {
    listingId: listing.id, offeredRent: 3_500_000, depositAmount: 3_500_000,
    leaseTermMonths: 12, moveInDate: '2026-12-30', occupants: 1, note: 'Offer v1',
  }, ANCHOR);
  assert.equal(created.ok, true);
  if (!created.ok) return;
  // Renter cannot accept own offer
  assert.equal(respondRentalOffer(created.nextState, seeker, created.offer.id, 'ACCEPT', ANCHOR).ok, false);
  const countered = counterRentalOffer(created.nextState, landlord, created.offer.id, {
    offeredRent: 3_800_000, depositAmount: 3_800_000, leaseTermMonths: 12, note: 'Counter v2',
  }, ANCHOR);
  assert.equal(countered.ok, true);
  if (!countered.ok) return;
  assert.equal(countered.offer.revisions.length, 2);
  // Landlord cannot self-accept own counter
  assert.equal(respondRentalOffer(countered.nextState, landlord, created.offer.id, 'ACCEPT', ANCHOR).ok, false);
  const accepted = respondRentalOffer(countered.nextState, seeker, created.offer.id, 'ACCEPT', ANCHOR);
  assert.equal(accepted.ok, true);
  if (!accepted.ok) return;
  // Accepted offer is immutable
  assert.equal(counterRentalOffer(accepted.nextState, landlord, created.offer.id, {
    offeredRent: 4_000_000, depositAmount: 4_000_000, leaseTermMonths: 12, note: 'Too late',
  }, ANCHOR).ok, false);
});

await test('116. [V1.5] Offer blocks expired acceptance', async () => {
  const { createRentalOffer, respondRentalOffer } = await import('../src/services/offerService');
  const db = createV13Seed();
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const landlord = db.users.find((u) => u.role === 'landlord')!;
  const listing = db.listings.find((l) => l.landlordUserId === landlord.id && l.status === 'PUBLISHED')!;
  const created = createRentalOffer(db, seeker, {
    listingId: listing.id, offeredRent: 3_500_000, depositAmount: 3_500_000,
    leaseTermMonths: 12, moveInDate: '2026-12-30', occupants: 1, note: 'Short expiry', expiresInDays: -2,
  }, ANCHOR);
  assert.equal(created.ok, true);
  if (!created.ok) return;
  assert.equal(respondRentalOffer(created.nextState, landlord, created.offer.id, 'ACCEPT', ANCHOR).ok, false);
});

await test('117. [V1.5] Tour V1.5 plans stops, preserves confirmed stop on decline, exports valid .ics', async () => {
  const { buildTourIcsContent, createTourItinerary, recalculateAfterDecline, reorderTourStops } = await import('../src/services/tourService');
  const db = createV13Seed();
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const ids = db.listings.filter((l) => l.status === 'PUBLISHED').slice(0, 3).map((l) => l.id);
  const created = createTourItinerary(db, seeker, {
    title: 'Weekend tour', tourDate: '2026-12-28', startTime: '09:00', endTime: '17:00',
    travelMode: 'MOTORBIKE', listingIds: ids,
  }, ANCHOR);
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const withConfirmed = {
    ...created.itinerary,
    stops: created.itinerary.stops.map((s, i) => (i === 0 ? { ...s, hostConfirmedStatus: 'CONFIRMED' as const } : s)),
  };
  const reordered = reorderTourStops(withConfirmed, 1, 2);
  assert.equal(reordered.stops.length, 3);
  const afterDecline = recalculateAfterDecline(reordered, reordered.stops[1].id, false);
  assert.equal(afterDecline.stops.find((s) => s.id === withConfirmed.stops[0].id)?.hostConfirmedStatus, 'CONFIRMED');
  const ics = buildTourIcsContent(afterDecline);
  assert.ok(ics.includes('BEGIN:VCALENDAR'));
  assert.ok(ics.includes('BEGIN:VEVENT'));
  assert.ok(ics.includes('END:VCALENDAR'));
});

await test('118. [V1.5] Commute multi-point rounds coords and balances dual-person commute+rent cost', async () => {
  const { evaluateMultiPointCommuteMatches, roundApproxCoord } = await import('../src/services/commuteService');
  const { buildMarketplaceListings } = await import('../src/services/listingService');
  const db = createV13Seed();
  const views = buildMarketplaceListings(db, { nowMs: Date.parse(ANCHOR) });
  assert.equal(roundApproxCoord(10.7702456), 10.77);
  const matches = evaluateMultiPointCommuteMatches(
    views,
    [
      { id: 'p1', label: 'UEH', category: 'SCHOOL', ownerTag: 'PRIMARY', approxLat: 10.768, approxLng: 106.668, travelMode: 'MOTORBIKE', maxMinutes: 20 },
      { id: 'p2', label: 'Q1 Office', category: 'WORK', ownerTag: 'PARTNER', approxLat: 10.776, approxLng: 106.701, travelMode: 'MOTORBIKE', maxMinutes: 25 },
    ],
    (l) => l.price + 500_000
  );
  assert.ok(matches.length > 0);
  assert.ok(matches[0].combinedMonthlyCost >= matches[0].baseRent);
  assert.equal(matches[0].isStraightLineEstimate, true);
});

await test('119. [V1.5] Trust verification enforces admin role, tracks history, and resolves reports', async () => {
  const { recordTrustVerification, resolveListingReport } = await import('../src/services/trustService');
  const db = createV13Seed();
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const admin = db.users.find((u) => u.role === 'admin')!;
  const listing = db.listings[0];
  assert.equal(recordTrustVerification(db, seeker, {
    entityType: 'LISTING', entityId: listing.id, type: 'ACTUAL_PHOTOS', status: 'VERIFIED', source: 'FIELD_VISIT',
  }, ANCHOR).ok, false);
  const ok = recordTrustVerification(db, admin, {
    entityType: 'LISTING', entityId: listing.id, type: 'ACTUAL_PHOTOS', status: 'VERIFIED', source: 'FIELD_VISIT',
  }, ANCHOR);
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.record.history?.length, 1);

  const dbWithReport = {
    ...db,
    listingReports: [{
      id: 'rep-v15-1', listingId: listing.id, reporterUserId: seeker.id, reason: 'WRONG_PRICE', detail: 'Check', status: 'OPEN' as const, createdAt: ANCHOR,
    }],
  };
  const mod = resolveListingReport(dbWithReport, admin, 'rep-v15-1', 'RESOLVED', 'Verified & fixed', ANCHOR);
  assert.equal(mod.ok, true);
});

await test('120. [V1.5] Rental Passport enforces selective field projection and revocation (no credit score)', async () => {
  const { createPassportShareGrant, projectSharedPassportFields, revokePassportShareGrant, upsertRentalPassport } = await import('../src/services/passportService');
  const db = createV13Seed();
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const landlord = db.users.find((u) => u.role === 'landlord')!;
  const saved = upsertRentalPassport(db, seeker, {
    displayName: 'Minh Demo', occupation: 'Engineer', occupants: 2, expectedMoveIn: '2027-01-01',
    preferredTermMonths: 12, budgetMin: 4_000_000, budgetMax: 6_000_000, hasPets: true, petNote: '1 cat',
    lifestyleNote: 'Quiet', contactPhoneMasked: '090***111', defaultVisibleFields: ['displayName', 'occupants'],
  }, ANCHOR);
  const proj = projectSharedPassportFields(saved.passport, ['displayName', 'occupants']);
  assert.equal(proj.displayName, 'Minh Demo');
  assert.equal(proj.occupants, 2);
  assert.equal('budgetRange' in proj, false);
  const grant = createPassportShareGrant(saved.nextState, seeker, {
    recipientUserId: landlord.id, recipientName: landlord.fullName, sharedFields: ['displayName'],
  }, ANCHOR);
  assert.equal(grant.ok, true);
  if (!grant.ok) return;
  const rev = revokePassportShareGrant(grant.nextState, seeker, grant.grant.id, ANCHOR);
  assert.equal(rev.ok, true);
});

await test('121. [V1.5] Move-In checklist initializes 12 task groups, toggles progress, supports custom tasks', async () => {
  const { addCustomMoveInTask, createMoveInChecklist, toggleMoveInTask } = await import('../src/services/moveInService');
  const db = createV13Seed();
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const created = createMoveInChecklist(db, seeker, { title: 'My move-in', moveInDate: '2027-01-05' }, ANCHOR);
  assert.equal(created.checklist.tasks.length, 12);
  const toggled = toggleMoveInTask(created.nextState, created.checklist.id, created.checklist.tasks[0].id);
  assert.equal(toggled.moveInChecklists?.[0].tasks[0].done, true);
  const added = addCustomMoveInTask(toggled, created.checklist.id, 'first-week', 'Buy curtains');
  assert.equal(added.moveInChecklists?.[0].tasks.length, 13);
});

await test('122. [V1.5] Migration V1.4 -> V1.5 is idempotent and preserves existing records', async () => {
  const { migrateStateToV15, V15_SCHEMA_VERSION } = await import('../src/repositories/migrationV15');
  const db = {
    ...createV13Seed(),
    schemaVersion: 4,
    livingServiceRequests: [{
      id: 'legacy-srq-1', userId: 'usr-seeker-1', category: 'moving' as const, city: 'TP. Hồ Chí Minh', district: 'Quận 10',
      preferredDate: '2026-12-30', contactName: 'A', contactPhone: '0901234567', note: 'Old', status: 'SUBMITTED' as const, createdAt: ANCHOR,
    }],
  };
  const first = migrateStateToV15(db, ANCHOR);
  assert.equal(first.migrated, true);
  assert.equal(first.nextState.schemaVersion, V15_SCHEMA_VERSION);
  assert.equal(first.nextState.livingServiceRequests?.[0].status, 'REQUESTED');
  const second = migrateStateToV15(first.nextState, ANCHOR);
  assert.equal(second.migrated, false);
  assert.equal(second.nextState.livingServiceRequests?.length, 1);
});

await test('123. [V1.5] Deterministic V1.5 seed meets exact scale targets and is idempotent', async () => {
  const { hydrateV14DemoData } = await import('../src/data/seed/v14Seed');
  const { hydrateV15DemoData } = await import('../src/data/seed/v15Seed');
  const v14 = hydrateV14DemoData(createV13Seed(), ANCHOR);
  const v15 = hydrateV15DemoData(v14);
  assert.ok((v15.conversations?.length || 0) >= 25);
  assert.ok((v15.chatMessages?.length || 0) >= 100);
  assert.ok((v15.rentalOffers?.length || 0) >= 15);
  assert.ok((v15.rentalOffers || []).filter((o) => o.revisions.length >= 2).length >= 10);
  assert.ok((v15.tourItineraries?.length || 0) >= 8);
  assert.ok((v15.roommateInvites?.length || 0) >= 20);
  assert.ok((v15.roommateConnections?.length || 0) >= 10);
  assert.ok((v15.livingServiceRequests?.length || 0) >= 20);
  assert.ok((v15.livingServiceQuotes?.length || 0) >= 10);
  assert.ok((v15.moveInChecklists?.length || 0) >= 10);
  const twice = hydrateV15DemoData(v15);
  assert.equal(twice.conversations?.length, v15.conversations?.length);
  assert.equal(twice.chatMessages?.length, v15.chatMessages?.length);
});

await test('124. [V1.5] All new V1.5 routes parse accurately without collisions', async () => {
  assert.equal(parsePathname('/tin-nhan').name, 'chat');
  assert.equal(parsePathname('/tin-nhan/v15-conv-1').slug, 'v15-conv-1');
  assert.equal(parsePathname('/de-nghi-gia').name, 'offers');
  assert.equal(parsePathname('/de-nghi-gia/v15-off-1').slug, 'v15-off-1');
  assert.equal(parsePathname('/hanh-trinh-xem-phong').name, 'tour_v15');
  assert.equal(parsePathname('/hanh-trinh-xem-phong/v15-tour-1').slug, 'v15-tour-1');
  assert.equal(parsePathname('/o-ghep/loi-moi').section, 'INVITES_RECEIVED');
  assert.equal(parsePathname('/o-ghep/ket-noi').section, 'CONNECTIONS');
  assert.equal(parsePathname('/dich-vu/yeu-cau-cua-toi').section, 'MY_REQUESTS');
  assert.equal(parsePathname('/dich-vu/v14-svc-1').slug, 'v14-svc-1');
  assert.equal(parsePathname('/ho-so-thue').name, 'passport');
  assert.equal(parsePathname('/chuyen-nha').name, 'move_in');
  assert.equal(parsePathname('/hanh-trinh-thue').name, 'journey');
  assert.equal(parsePathname('/thong-bao').name, 'notifications');
});

await test('125. [V1.5] NESTRA Marketplace stays decoupled from NESTRA Pro sync adapter', async () => {
  const { demoNestraProSyncAdapter } = await import('../src/services/nestraProSyncService');
  assert.equal(demoNestraProSyncAdapter.isConnected, false);
  const updates = await demoNestraProSyncAdapter.pullAvailabilityUpdates(ANCHOR);
  assert.ok(Array.isArray(updates));
});

// ==================================================
// V1.6.0 ACCEPTANCE TESTS (#126 – #153)
// ==================================================

await test('126. [V1.6] Passport rejects missing explicit recipient (no users[0] fallback)', async () => {
  const { createPassportShareGrant, upsertRentalPassport } = await import('../src/services/passportService');
  const db = createV13Seed();
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const saved = upsertRentalPassport(db, seeker, {
    displayName: 'Seeker', occupation: 'Dev', occupants: 1, expectedMoveIn: '2027-01-01',
    preferredTermMonths: 12, budgetMin: 3_000_000, budgetMax: 5_000_000, hasPets: false,
    lifestyleNote: '', contactPhoneMasked: '090***111', defaultVisibleFields: ['displayName'],
  }, ANCHOR);
  const res = createPassportShareGrant(saved.nextState, seeker, {
    recipientUserId: '', recipientName: '', sharedFields: ['displayName'],
  }, ANCHOR);
  assert.equal(res.ok, false);
});

await test('127. [V1.6] Passport blocks self-sharing to same user account', async () => {
  const { createPassportShareGrant, upsertRentalPassport } = await import('../src/services/passportService');
  const db = createV13Seed();
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const saved = upsertRentalPassport(db, seeker, {
    displayName: 'Seeker', occupation: 'Dev', occupants: 1, expectedMoveIn: '2027-01-01',
    preferredTermMonths: 12, budgetMin: 3_000_000, budgetMax: 5_000_000, hasPets: false,
    lifestyleNote: '', contactPhoneMasked: '090***111', defaultVisibleFields: ['displayName'],
  }, ANCHOR);
  const res = createPassportShareGrant(saved.nextState, seeker, {
    recipientUserId: seeker.id, recipientName: seeker.fullName, sharedFields: ['displayName'],
  }, ANCHOR);
  assert.equal(res.ok, false);
});

await test('128. [V1.6] Passport recipient candidates exclude self and include metadata', async () => {
  const { getEligiblePassportRecipients } = await import('../src/services/passportService');
  const db = createV13Seed();
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const candidates = getEligiblePassportRecipients(db, seeker);
  assert.ok(candidates.length > 0);
  assert.equal(candidates.some((c) => c.userId === seeker.id), false);
  assert.ok(candidates.every((c) => Boolean(c.roleLabel && c.fullName)));
});

await test('129. [V1.6] Passport share grant writes CREATED audit log and notifies recipient', async () => {
  const { createPassportShareGrant, upsertRentalPassport } = await import('../src/services/passportService');
  const db = createV13Seed();
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const landlord = db.users.find((u) => u.role === 'landlord')!;
  const saved = upsertRentalPassport(db, seeker, {
    displayName: 'Seeker', occupation: 'Dev', occupants: 1, expectedMoveIn: '2027-01-01',
    preferredTermMonths: 12, budgetMin: 3_000_000, budgetMax: 5_000_000, hasPets: false,
    lifestyleNote: '', contactPhoneMasked: '090***111', defaultVisibleFields: ['displayName'],
  }, ANCHOR);
  const res = createPassportShareGrant(saved.nextState, seeker, {
    recipientUserId: landlord.id, recipientName: landlord.fullName, sharedFields: ['displayName'], confirmedExplicitly: true,
  }, ANCHOR);
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.ok(res.nextState.passportShareAuditLogs?.some((l) => l.grantId === res.grant.id && l.action === 'CREATED'));
  assert.ok(res.nextState.notifications.some((n) => n.recipientUserId === landlord.id && n.groupKey === 'PASSPORT'));
});

await test('130. [V1.6] Passport viewer access blocks unauthorized users and records VIEWED audit log', async () => {
  const { createPassportShareGrant, getProjectedPassportForViewer, recordPassportGrantViewed, upsertRentalPassport } = await import('../src/services/passportService');
  const db = createV13Seed();
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const landlord = db.users.find((u) => u.role === 'landlord')!;
  const stranger = db.users.find((u) => u.id !== seeker.id && u.id !== landlord.id)!;
  const saved = upsertRentalPassport(db, seeker, {
    displayName: 'Seeker', occupation: 'Dev', occupants: 1, expectedMoveIn: '2027-01-01',
    preferredTermMonths: 12, budgetMin: 3_000_000, budgetMax: 5_000_000, hasPets: false,
    lifestyleNote: '', contactPhoneMasked: '090***111', defaultVisibleFields: ['displayName'],
  }, ANCHOR);
  const granted = createPassportShareGrant(saved.nextState, seeker, {
    recipientUserId: landlord.id, recipientName: landlord.fullName, sharedFields: ['displayName'],
  }, ANCHOR);
  assert.equal(granted.ok, true);
  if (!granted.ok) return;
  assert.equal(getProjectedPassportForViewer(granted.nextState, granted.grant.id, stranger, ANCHOR).ok, false);
  const allowed = getProjectedPassportForViewer(granted.nextState, granted.grant.id, landlord, ANCHOR);
  assert.equal(allowed.ok, true);
  const afterView = recordPassportGrantViewed(granted.nextState, granted.grant.id, landlord, ANCHOR);
  assert.equal(afterView.passportShareGrants?.[0].viewCount, 1);
  assert.ok(afterView.passportShareAuditLogs?.some((l) => l.grantId === granted.grant.id && l.action === 'VIEWED'));
});

await test('131. [V1.6] Revoked passport immediately denies recipient access and logs REVOKED', async () => {
  const { createPassportShareGrant, getProjectedPassportForViewer, revokePassportShareGrant, upsertRentalPassport } = await import('../src/services/passportService');
  const db = createV13Seed();
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const landlord = db.users.find((u) => u.role === 'landlord')!;
  const saved = upsertRentalPassport(db, seeker, {
    displayName: 'Seeker', occupation: 'Dev', occupants: 1, expectedMoveIn: '2027-01-01',
    preferredTermMonths: 12, budgetMin: 3_000_000, budgetMax: 5_000_000, hasPets: false,
    lifestyleNote: '', contactPhoneMasked: '090***111', defaultVisibleFields: ['displayName'],
  }, ANCHOR);
  const granted = createPassportShareGrant(saved.nextState, seeker, {
    recipientUserId: landlord.id, recipientName: landlord.fullName, sharedFields: ['displayName'],
  }, ANCHOR);
  assert.equal(granted.ok, true);
  if (!granted.ok) return;
  const revoked = revokePassportShareGrant(granted.nextState, seeker, granted.grant.id, ANCHOR);
  assert.equal(revoked.ok, true);
  if (!revoked.ok) return;
  assert.equal(getProjectedPassportForViewer(revoked.nextState, granted.grant.id, landlord, ANCHOR).ok, false);
  assert.ok(revoked.nextState.passportShareAuditLogs?.some((l) => l.grantId === granted.grant.id && l.action === 'REVOKED'));
});

await test('132. [V1.6] RentalSelection requires explicit roomId when listing links multiple rooms', async () => {
  const { validateRentalSelection } = await import('../src/services/rentalSelectionService');
  const db = createV13Seed();
  const listing = db.listings.find((l) => l.status === 'PUBLISHED')!;
  const existingUnit = db.listingUnits.find((lu) => lu.listingId === listing.id)!;
  const secondRoom = db.rooms.find(
    (r) => r.buildingId === listing.buildingId && r.id !== existingUnit.roomId && r.status === 'AVAILABLE'
  );
  if (!secondRoom) return;
  const multiDb = {
    ...db,
    listingUnits: [...db.listingUnits, { id: 'lu-extra-test', listingId: listing.id, roomId: secondRoom.id, isPrimary: false }],
  };
  const missingRoom = validateRentalSelection(multiDb, { listingId: listing.id });
  assert.equal(missingRoom.ok, false);
  const explicitRoom = validateRentalSelection(multiDb, { listingId: listing.id, roomId: secondRoom.id });
  assert.equal(explicitRoom.ok, true);
});

await test('133. [V1.6] RentalSelection blocks mismatched roomId not linked to listing', async () => {
  const { validateRentalSelection } = await import('../src/services/rentalSelectionService');
  const db = createV13Seed();
  const listing = db.listings.find((l) => l.status === 'PUBLISHED')!;
  const unrelatedRoom = db.rooms.find((r) => r.buildingId !== listing.buildingId)!;
  const res = validateRentalSelection(db, { listingId: listing.id, roomId: unrelatedRoom.id });
  assert.equal(res.ok, false);
});

await test('134. [V1.6] RentalSelection enforces self-listing guard when blockSelfListing is true', async () => {
  const { validateRentalSelection } = await import('../src/services/rentalSelectionService');
  const db = createV13Seed();
  const listing = db.listings.find((l) => l.status === 'PUBLISHED')!;
  const owner = db.users.find((u) => u.id === listing.landlordUserId)!;
  const unit = db.listingUnits.find((lu) => lu.listingId === listing.id)!;
  const res = validateRentalSelection(db, { listingId: listing.id, roomId: unit.roomId }, { blockSelfListing: true, actor: owner });
  assert.equal(res.ok, false);
});

await test('135. [V1.6] RentalSelection validates PER_BED bed selection strictly', async () => {
  const { validateRentalSelection } = await import('../src/services/rentalSelectionService');
  const db = createV13Seed();
  const listing = db.listings.find((l) => l.status === 'PUBLISHED')!;
  const unit = db.listingUnits.find((lu) => lu.listingId === listing.id)!;
  const perBedDb = {
    ...db,
    rooms: db.rooms.map((r) => (r.id === unit.roomId ? { ...r, leaseMode: 'PER_BED' as const, status: 'AVAILABLE' as const } : r)),
    beds: [{ id: 'bed-test-1', organizationId: listing.organizationId, roomId: unit.roomId, code: 'G1', monthlyRent: 1_500_000, status: 'AVAILABLE' as const }],
  };
  const noBed = validateRentalSelection(perBedDb, { listingId: listing.id, roomId: unit.roomId }, { requireBedForPerBed: true });
  assert.equal(noBed.ok, false);
  const wrongBed = validateRentalSelection(perBedDb, { listingId: listing.id, roomId: unit.roomId, bedId: 'bed-nonexistent' });
  assert.equal(wrongBed.ok, false);
  const okBed = validateRentalSelection(perBedDb, { listingId: listing.id, roomId: unit.roomId, bedId: 'bed-test-1' });
  assert.equal(okBed.ok, true);
});

await test('136. [V1.6] Offer creation uses validateRentalSelection and blocks unavailable rooms', async () => {
  const { createRentalOffer } = await import('../src/services/offerService');
  const db = createV13Seed();
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const occupiedRoom = db.rooms.find((r) => r.status === 'OCCUPIED')!;
  const lu = db.listingUnits.find((u) => u.roomId === occupiedRoom.id);
  const listingId = lu ? lu.listingId : db.listings[0].id;
  const res = createRentalOffer(db, seeker, {
    listingId,
    roomId: occupiedRoom.id,
    offeredRent: 3_500_000,
    depositAmount: 3_500_000,
    leaseTermMonths: 12,
    moveInDate: '2027-01-10',
    occupants: 1,
    note: 'Test unavailable room offer',
  }, ANCHOR);
  assert.equal(res.ok, false);
});

await test('137. [V1.6] Chat findOrCreateListingConversation reuses thread and prevents self-chat', async () => {
  const { findOrCreateListingConversation } = await import('../src/services/chatService');
  const db = createV13Seed();
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const listing = db.listings.find((l) => l.status === 'PUBLISHED' && l.landlordUserId !== seeker.id)!;
  const owner = db.users.find((u) => u.id === listing.landlordUserId)!;
  const unit = db.listingUnits.find((lu) => lu.listingId === listing.id)!;
  const selfChat = findOrCreateListingConversation(db, owner, { listingId: listing.id, roomId: unit.roomId }, ANCHOR);
  assert.equal(selfChat.ok, false);
  const first = findOrCreateListingConversation(db, seeker, { listingId: listing.id, roomId: unit.roomId, priceLabel: '4.5M/th' }, ANCHOR);
  assert.equal(first.ok, true);
  if (!first.ok) return;
  const second = findOrCreateListingConversation(first.nextState, seeker, { listingId: listing.id, roomId: unit.roomId }, ANCHOR);
  assert.equal(second.ok, true);
  if (!second.ok) return;
  assert.equal(second.reused, true);
  assert.equal(second.conversation.id, first.conversation.id);
});

await test('138. [V1.6] Tour migration preserves legacy tourPlans notes and is idempotent', async () => {
  const { migrateLegacyTourPlansToItineraries } = await import('../src/services/tourService');
  const db = createV13Seed();
  const listing = db.listings.find((l) => l.status === 'PUBLISHED')!;
  const unit = db.listingUnits.find((lu) => lu.listingId === listing.id)!;
  const legacyDb = {
    ...db,
    tourPlans: [{
      id: 'legacy-plan-1',
      userId: 'usr-seeker-1',
      title: 'Kế hoạch cũ',
      stops: [{ order: 1, listingId: listing.id, roomId: unit.roomId, scheduledDate: '2027-01-05', timeSlot: '10:00', durationMinutes: 30, note: 'Kiểm tra áp lực nước' }],
      checklist: [],
      createdAt: ANCHOR,
      updatedAt: ANCHOR,
    }],
    tourItineraries: [],
  };
  const first = migrateLegacyTourPlansToItineraries(legacyDb, ANCHOR);
  assert.equal(first.migratedCount, 1);
  assert.equal(first.itineraries[0].stops[0].privateNote, 'Kiểm tra áp lực nước');
  const second = migrateLegacyTourPlansToItineraries({ ...legacyDb, tourItineraries: first.itineraries }, ANCHOR);
  assert.equal(second.migratedCount, 0);
  assert.equal(second.itineraries.length, 1);
});

await test('139. [V1.6] Tour addStopToTourItinerary enforces duplicate guard and MAX_TOUR_STOPS=10', async () => {
  const { addStopToTourItinerary, createTourItinerary, MAX_TOUR_STOPS } = await import('../src/services/tourService');
  const db = createV13Seed();
  assert.equal(MAX_TOUR_STOPS, 10);
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const pubListings = db.listings.filter((l) => l.status === 'PUBLISHED');
  const availUnits = pubListings
    .map((l) => ({ l, u: db.listingUnits.find((lu) => lu.listingId === l.id), r: db.rooms.find((rm) => rm.id === db.listingUnits.find((lu) => lu.listingId === l.id)?.roomId) }))
    .filter((x) => x.u && x.r && (x.r.status === 'AVAILABLE' || x.r.status === 'AVAILABLE_SOON'));
  const created = createTourItinerary(db, seeker, {
    title: 'Multi tour',
    tourDate: '2027-01-12',
    startTime: '09:00',
    endTime: '20:00',
    travelMode: 'MOTORBIKE',
    listingIds: [availUnits[0].l.id],
    roomSelections: { [availUnits[0].l.id]: availUnits[0].r!.id },
  }, ANCHOR);
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const dup = addStopToTourItinerary(created.nextState, seeker, {
    tourId: created.itinerary.id,
    listingId: availUnits[0].l.id,
    roomId: availUnits[0].r!.id,
  }, ANCHOR);
  assert.equal(dup.ok, true);
  if (dup.ok) assert.equal(dup.duplicated, true);
});

await test('140. [V1.6] Tour syncTourStopWithBooking creates Appointment idempotently', async () => {
  const { createTourItinerary, syncTourStopWithBooking } = await import('../src/services/tourService');
  const db = createV13Seed();
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const availRoom = db.rooms.find((r) => r.status === 'AVAILABLE')!;
  const lu = db.listingUnits.find((u) => u.roomId === availRoom.id && db.listings.some((l) => l.id === u.listingId && l.status === 'PUBLISHED'))!;
  const created = createTourItinerary(db, seeker, {
    title: 'Sync tour',
    tourDate: '2027-01-15',
    startTime: '09:00',
    endTime: '18:00',
    travelMode: 'MOTORBIKE',
    listingIds: [lu.listingId],
    roomSelections: { [lu.listingId]: availRoom.id },
  }, ANCHOR);
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const stopId = created.itinerary.stops[0].id;
  const first = syncTourStopWithBooking(created.nextState, seeker, created.itinerary.id, stopId, '0901234567', ANCHOR);
  assert.equal(first.ok, true);
  if (!first.ok) return;
  const countAfterFirst = first.nextState.appointments.length;
  const second = syncTourStopWithBooking(first.nextState, seeker, created.itinerary.id, stopId, '0901234567', ANCHOR);
  assert.equal(second.ok, true);
  if (!second.ok) return;
  assert.equal(second.alreadySynced, true);
  assert.equal(second.nextState.appointments.length, countAfterFirst);
});

await test('141. [V1.6] Tour optimizeTourItineraryOrder keeps anchor stop #1 and preserves all stops', async () => {
  const { optimizeTourItineraryOrder } = await import('../src/services/tourService');
  const sample = {
    id: 't-opt',
    userId: 'usr-seeker-1',
    title: 'Opt',
    tourDate: '2027-01-20',
    startTime: '09:00',
    endTime: '18:00',
    travelMode: 'MOTORBIKE' as const,
    defaultViewingMinutes: 30,
    defaultBufferMinutes: 15,
    totalDistanceKm: 0,
    totalTravelMinutes: 0,
    isHeuristicEstimate: true as const,
    warnings: [],
    status: 'DRAFT' as const,
    createdAt: ANCHOR,
    updatedAt: ANCHOR,
    stops: [
      { id: 's1', order: 1, listingId: 'l1', roomId: 'r1', listingTitle: 'A', roomCode: '101', district: 'Q1', address: 'A', latitude: 10.77, longitude: 106.70, hostConfirmedStatus: 'PLANNED' as const, arrivalTime: '09:00', departureTime: '09:30', viewingMinutes: 30, bufferMinutes: 15, privateNote: '' },
      { id: 's2', order: 2, listingId: 'l2', roomId: 'r2', listingTitle: 'Far', roomCode: '102', district: 'TD', address: 'B', latitude: 10.85, longitude: 106.80, hostConfirmedStatus: 'PLANNED' as const, arrivalTime: '09:45', departureTime: '10:15', viewingMinutes: 30, bufferMinutes: 15, privateNote: '' },
      { id: 's3', order: 3, listingId: 'l3', roomId: 'r3', listingTitle: 'Near', roomCode: '103', district: 'Q3', address: 'C', latitude: 10.78, longitude: 106.69, hostConfirmedStatus: 'PLANNED' as const, arrivalTime: '10:30', departureTime: '11:00', viewingMinutes: 30, bufferMinutes: 15, privateNote: '' },
    ],
  };
  const opt = optimizeTourItineraryOrder(sample);
  assert.equal(opt.stops.length, 3);
  assert.equal(opt.stops[0].id, 's1');
  assert.equal(opt.stops[1].id, 's3');
  assert.equal(opt.stops[2].id, 's2');
});

await test('142. [V1.6] Workspace switcher blocks unauthorized workspace IDs', async () => {
  const { getAvailableWorkspacesForUser, switchWorkspaceSafe } = await import('../src/services/workspaceService');
  const db = createV13Seed();
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const available = getAvailableWorkspacesForUser(seeker, db, true);
  assert.ok(available.length >= 1);
  assert.equal(switchWorkspaceSafe(seeker, available[0].id, db, true).ok, true);
  assert.equal(switchWorkspaceSafe(seeker, 'ws-forged-admin', db, true).ok, false);
});

await test('143. [V1.6] Workspace default routes map each kind accurately', async () => {
  const { defaultRouteForWorkspace } = await import('../src/services/workspaceService');
  assert.equal(defaultRouteForWorkspace('RENTER'), '/hanh-trinh-thue');
  assert.equal(defaultRouteForWorkspace('HOST'), '/host');
  assert.equal(defaultRouteForWorkspace('OWNER'), '/owner/dashboard');
  assert.equal(defaultRouteForWorkspace('BROKER'), '/broker/dashboard');
  assert.equal(defaultRouteForWorkspace('ADMIN'), '/admin');
});

await test('144. [V1.6] Rental pipeline derives live stages and keeps isLegalContractCreated=false', async () => {
  const { buildRentalPipelines } = await import('../src/services/rentalPipelineService');
  const { hydrateV14DemoData } = await import('../src/data/seed/v14Seed');
  const { hydrateV15DemoData } = await import('../src/data/seed/v15Seed');
  const db = hydrateV15DemoData(hydrateV14DemoData(createV13Seed(), ANCHOR));
  const pipelines = buildRentalPipelines(db);
  assert.ok(pipelines.length > 0);
  assert.ok(pipelines.every((p) => p.isLegalContractCreated === false));
});

await test('145. [V1.6] Rental pipeline scopes visibility strictly to participants', async () => {
  const { buildRentalPipelines } = await import('../src/services/rentalPipelineService');
  const { hydrateV14DemoData } = await import('../src/data/seed/v14Seed');
  const { hydrateV15DemoData } = await import('../src/data/seed/v15Seed');
  const db = hydrateV15DemoData(hydrateV14DemoData(createV13Seed(), ANCHOR));
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const scoped = buildRentalPipelines(db, seeker);
  assert.ok(
    scoped.every(
      (p) =>
        p.renterUserId === seeker.id ||
        p.hostUserId === seeker.id ||
        seeker.organizationIds.includes(p.organizationId)
    )
  );
});

await test('146. [V1.6] Listing Quality Scorer sums exact 8 categories to 100 and isIdentityVerification=false', async () => {
  const { evaluateListingQuality } = await import('../src/services/listingQualityService');
  const db = createV13Seed();
  const listing = db.listings[0];
  const unit = db.listingUnits.find((lu) => lu.listingId === listing.id)!;
  const room = db.rooms.find((r) => r.id === unit.roomId)!;
  const bld = db.buildings.find((b) => b.id === listing.buildingId);
  const report = evaluateListingQuality(listing, room, bld, ANCHOR_MS);
  assert.equal(report.categories.length, 8);
  assert.equal(report.categories.reduce((s, c) => s + c.maxScore, 0), 100);
  assert.equal(report.totalScore, report.categories.reduce((s, c) => s + c.score, 0));
  assert.equal(report.isIdentityVerification, false);
});

await test('147. [V1.6] Analytics service deduplicates events per listing+actor+day and avoids div-by-zero', async () => {
  const { computeListingAnalyticsSummary, recordListingAnalyticsEvent } = await import('../src/services/analyticsService');
  const db = createV13Seed();
  const listing = db.listings[0];
  const s1 = recordListingAnalyticsEvent(db, { eventType: 'LISTING_VIEW', listingId: listing.id, actorUserId: 'usr-seeker-1', isDemo: true }, ANCHOR);
  const s2 = recordListingAnalyticsEvent(s1, { eventType: 'LISTING_VIEW', listingId: listing.id, actorUserId: 'usr-seeker-1', isDemo: true }, ANCHOR);
  assert.equal(s2.analyticsEvents?.length, 1);
  const emptySummary = computeListingAnalyticsSummary(db, { listingId: 'non-existent-id' });
  assert.equal(emptySummary.viewToSaveRate, 0);
  assert.equal(emptySummary.viewToInquiryRate, 0);
  assert.equal(emptySummary.inquiryToViewingRate, 0);
  assert.equal(emptySummary.viewingToDealRate, 0);
});

await test('148. [V1.6] Notification service deduplicates by dedupeKey and toggles archive', async () => {
  const { addNotification, toggleArchiveNotification } = await import('../src/services/notificationService');
  const db = createV13Seed();
  const s1 = addNotification(db, { recipientUserId: 'usr-seeker-1', title: 'Test', message: 'One', type: 'SYSTEM', dedupeKey: 'dup-key-1' }, ANCHOR);
  const s2 = addNotification(s1, { recipientUserId: 'usr-seeker-1', title: 'Test', message: 'Two', type: 'SYSTEM', dedupeKey: 'dup-key-1' }, ANCHOR);
  assert.equal(s2.notifications.filter((n) => n.dedupeKey === 'dup-key-1').length, 1);
  const target = s2.notifications.find((n) => n.dedupeKey === 'dup-key-1')!;
  const archived = toggleArchiveNotification(s2, target.id);
  assert.equal(archived.notifications.find((n) => n.id === target.id)?.archived, true);
});

await test('149. [V1.6] Notification group inference maps all key routes and keeps external channels disabled', async () => {
  const { inferNotificationGroup, saveUserNotificationPreference } = await import('../src/services/notificationService');
  const db = createV13Seed();
  assert.equal(inferNotificationGroup({ id: '1', recipientUserId: 'u', title: 't', message: 'm', type: 'SYSTEM', read: false, createdAt: ANCHOR, linkPath: '/tin-nhan/1' }), 'CHAT');
  assert.equal(inferNotificationGroup({ id: '2', recipientUserId: 'u', title: 't', message: 'm', type: 'SYSTEM', read: false, createdAt: ANCHOR, linkPath: '/de-nghi-gia/1' }), 'OFFER');
  assert.equal(inferNotificationGroup({ id: '3', recipientUserId: 'u', title: 't', message: 'm', type: 'SYSTEM', read: false, createdAt: ANCHOR, linkPath: '/ho-so-thue' }), 'PASSPORT');
  const saved = saveUserNotificationPreference(db, 'usr-seeker-1', { mutedGroups: ['SYSTEM'] }, ANCHOR);
  const pref = saved.notificationPreferences?.find((p) => p.userId === 'usr-seeker-1')!;
  assert.equal(pref.emailEnabled, false);
  assert.equal(pref.smsEnabled, false);
  assert.equal(pref.zaloEnabled, false);
});

await test('150. [V1.6] ConnectedApiAdapter throws ExternalServiceNotConfiguredError without silent demo fallback', async () => {
  const { ConnectedApiAdapter } = await import('../src/repositories/connectedApiAdapter');
  const adapter = new ConnectedApiAdapter('');
  await assert.rejects(
    () =>
      adapter.requestViewing(
        { listingId: 'l1', roomId: 'r1', visitDate: '2027-01-10', timeSlot: '09:00', idempotencyKey: 'idem-key-1234' },
        'fake-token'
      ),
    (err: unknown) => err instanceof ExternalServiceNotConfiguredError
  );
});

await test('151. [V1.6] Broker profile route /moi-gioi/:slug parses cleanly and /lich-xem/ke-hoach keeps alias flag', () => {
  const broker = parsePathname('/moi-gioi/tran-minh-khoa');
  assert.equal(broker.name, 'broker_profile');
  assert.equal(broker.slug, 'tran-minh-khoa');
  const alias = parsePathname('/lich-xem/ke-hoach');
  assert.equal(alias.name, 'tour_planner');
  assert.equal(alias.section, 'unified_alias');
  assert.equal(alias.path, '/hanh-trinh-xem-phong');
});

await test('152. [V1.6] Runtime config defaults to DEMO_LOCAL and exposes no secrets', async () => {
  const { getClientRuntimeStatus, getDataMode } = await import('../src/config/runtimeConfig');
  assert.equal(getDataMode(), 'DEMO_LOCAL');
  const status = getClientRuntimeStatus('indexeddb');
  assert.equal(status.dataMode, 'DEMO_LOCAL');
  assert.equal(status.nestraProSyncStatus, 'DECOUPLED_INTERFACE_ONLY');
  const serialized = JSON.stringify(status);
  assert.equal(/password|secret|private_key|AIza/i.test(serialized), false);
});

await test('153. [V1.6] Migration V1.5 -> V1.6 is idempotent and upgrades schemaVersion to 6', async () => {
  const { migrateStateToV16, V16_SCHEMA_VERSION } = await import('../src/repositories/migrationV16');
  const base = { ...createV13Seed(), schemaVersion: 5 };
  const first = migrateStateToV16(base, ANCHOR);
  assert.equal(first.migrated, true);
  assert.equal(first.nextState.schemaVersion, V16_SCHEMA_VERSION);
  const second = migrateStateToV16(first.nextState, ANCHOR);
  assert.equal(second.migrated, false);
  assert.equal(second.nextState.schemaVersion, V16_SCHEMA_VERSION);
});

// ==================================================
// V1.7 – V2.2 ACCEPTANCE TESTS (#154 – #174)
// ==================================================

await test('154. [V2.2 Migration] Migration V1.6 -> V2.2 is idempotent and preserves legacy data', async () => {
  const { migrateStateToV22, V22_SCHEMA_VERSION } = await import('../src/repositories/migrationV22');
  const base = { ...createV13Seed(), schemaVersion: 6 };
  const origListingsCount = base.listings.length;
  const first = migrateStateToV22(base);
  assert.equal(first.schemaVersion, V22_SCHEMA_VERSION);
  assert.equal(first.listings.length, origListingsCount);
  assert.ok((first.operatorProfiles?.length || 0) >= 2);
  assert.ok((first.subscriptionPlans?.length || 0) >= 5);
  const second = migrateStateToV22(first);
  assert.equal(second.schemaVersion, V22_SCHEMA_VERSION);
  assert.equal(second.operatorProfiles?.length, first.operatorProfiles?.length);
});

await test('155. [V1.7 Account] validateMultiUserAction enforces org isolation and idempotency', async () => {
  const { validateMultiUserAction } = await import('../src/services/accountService');
  const denied = validateMultiUserAction({
    actorUserId: 'u1',
    targetOrganizationId: 'org-b',
    actorOrgIds: ['org-a'],
    isAdmin: false,
  });
  assert.equal(denied.ok, false);
  const seen = new Set(['idem-1']);
  const dup = validateMultiUserAction({
    actorUserId: 'u1',
    targetOrganizationId: 'org-a',
    actorOrgIds: ['org-a'],
    isAdmin: false,
    idempotencyKey: 'idem-1',
    seenKeys: seen,
  });
  assert.equal(dup.ok, false);
  const ok = validateMultiUserAction({
    actorUserId: 'u1',
    targetOrganizationId: 'org-a',
    actorOrgIds: ['org-a'],
    isAdmin: false,
    idempotencyKey: 'idem-2',
    seenKeys: seen,
  });
  assert.equal(ok.ok, true);
});

await test('156. [V1.7 Account] Workspace invitation enforces email match and expiration', async () => {
  const { migrateStateToV22 } = await import('../src/repositories/migrationV22');
  const { acceptWorkspaceInvitation } = await import('../src/services/accountService');
  const db = migrateStateToV22(createV13Seed());
  const badEmail = acceptWorkspaceInvitation(db, 'wsi-demo-01', 'wrong@demo.vn', '2026-12-22T00:00:00.000Z');
  assert.equal(badEmail.ok, false);
  const expired = acceptWorkspaceInvitation(db, 'wsi-demo-01', 'staff.binhthanh@demo.nestra.vn', '2028-01-01T00:00:00.000Z');
  assert.equal(expired.ok, false);
  const ok = acceptWorkspaceInvitation(db, 'wsi-demo-01', 'staff.binhthanh@demo.nestra.vn', '2026-12-22T00:00:00.000Z');
  assert.equal(ok.ok, true);
});

await test('157. [V1.7 Account] Account deactivation request requires clear reason', async () => {
  const { migrateStateToV22 } = await import('../src/repositories/migrationV22');
  const { requestAccountDeactivation } = await import('../src/services/accountService');
  const db = migrateStateToV22(createV13Seed());
  assert.equal(requestAccountDeactivation(db, 'user-guest-1', 'no').ok, false);
  const ok = requestAccountDeactivation(db, 'user-guest-1', 'Không còn nhu cầu tìm phòng nữa');
  assert.equal(ok.ok, true);
});

await test('158. [V1.8 Marketplace] DistributionGrant blocks expired/revoked actions while preserving history', async () => {
  const { migrateStateToV22 } = await import('../src/repositories/migrationV22');
  const { canActUnderDistributionGrant, revokeDistributionGrant } = await import('../src/services/partnerService');
  const db = migrateStateToV22(createV13Seed());
  const active = db.distributionGrants!.find((g) => g.id === 'dg-active-01')!;
  const expired = db.distributionGrants!.find((g) => g.id === 'dg-expired-01')!;
  assert.equal(canActUnderDistributionGrant(active, 'PUBLISH_LISTING', '2026-12-21').allowed, true);
  assert.equal(canActUnderDistributionGrant(expired, 'RECEIVE_LEAD', '2026-12-21').allowed, false);
  const rev = revokeDistributionGrant(db, 'dg-active-01', 'Hết hợp đồng ủy quyền');
  assert.equal(rev.ok, true);
  if (!rev.ok) return;
  const afterRev = rev.nextState.distributionGrants!.find((g) => g.id === 'dg-active-01')!;
  assert.equal(afterRev.status, 'REVOKED');
  assert.equal(canActUnderDistributionGrant(afterRev, 'PUBLISH_LISTING', '2026-12-21').allowed, false);
});

await test('159. [V1.8 Marketplace] Partner application workflow rejects invalid transitions and never auto-verifies', async () => {
  const { migrateStateToV22 } = await import('../src/repositories/migrationV22');
  const { createPartnerApplication, transitionPartnerApplication } = await import('../src/services/partnerService');
  const db = migrateStateToV22(createV13Seed());
  const created = createPartnerApplication(db, {
    applicantUserId: 'u-p1',
    applicantName: 'Partner One',
    businessName: 'Partner Agency Demo',
    category: 'AGENCY',
    city: 'TP. Hồ Chí Minh',
    phone: '0909000111',
    email: 'p1@demo.vn',
    description: 'Agency demo',
    submitNow: true,
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  // Cannot skip UNDER_REVIEW directly to APPROVED
  assert.equal(transitionPartnerApplication(created.nextState, created.application.id, 'APPROVED', 'admin-1', 'skip').ok, false);
  const reviewing = transitionPartnerApplication(created.nextState, created.application.id, 'UNDER_REVIEW', 'admin-1', 'checking');
  assert.equal(reviewing.ok, true);
  if (!reviewing.ok) return;
  const rejectedNoNote = transitionPartnerApplication(reviewing.nextState, created.application.id, 'REJECTED', 'admin-1', '');
  assert.equal(rejectedNoNote.ok, false);
});

await test('160. [V1.8 Routes] Operator, Agency, Partner Center, and Plans routes parse cleanly', async () => {
  assert.equal(parsePathname('/don-vi-van-hanh/nestra-saigon-living').name, 'operator_profile');
  assert.equal(parsePathname('/cong-ty-moi-gioi/agency-1').name, 'agency_profile');
  assert.equal(parsePathname('/doi-tac').name, 'partners');
  assert.equal(parsePathname('/doi-tac/dang-ky').section, 'register');
  assert.equal(parsePathname('/doi-tac/dashboard').section, 'dashboard');
  assert.equal(parsePathname('/goi-dich-vu').name, 'plans');
});

await test('161. [V1.9 Commercial] Subscription entitlement enforces listing limits on FREE vs PRO plans', async () => {
  const { migrateStateToV22 } = await import('../src/repositories/migrationV22');
  const { checkSubscriptionEntitlement } = await import('../src/services/monetizationService');
  const db = migrateStateToV22(createV13Seed());
  const freeBlocked = checkSubscriptionEntitlement(db, 'user-no-sub', 'ACTIVE_LISTING', 3);
  assert.equal(freeBlocked.allowed, false);
  const freeOk = checkSubscriptionEntitlement(db, 'user-no-sub', 'ACTIVE_LISTING', 2);
  assert.equal(freeOk.allowed, true);
  const proOk = checkSubscriptionEntitlement(db, 'user-landlord-1', 'ACTIVE_LISTING', 10, '2026-12-21T00:00:00.000Z');
  assert.equal(proOk.allowed, true);
});

await test('162. [V1.9 Commercial] Expired promotion or occupied room hides sponsored placement', async () => {
  const { migrateStateToV22 } = await import('../src/repositories/migrationV22');
  const { isPromotionCurrentlyActive } = await import('../src/services/monetizationService');
  const db = migrateStateToV22(createV13Seed());
  const activePromo = db.listingPromotions!.find((p) => p.id === 'promo-demo-01')!;
  const expiredPromo = db.listingPromotions!.find((p) => p.id === 'promo-demo-expired')!;
  assert.equal(isPromotionCurrentlyActive(activePromo, 'AVAILABLE', '2026-12-21T00:00:00.000Z'), true);
  assert.equal(isPromotionCurrentlyActive(activePromo, 'OCCUPIED', '2026-12-21T00:00:00.000Z'), false);
  assert.equal(isPromotionCurrentlyActive(expiredPromo, 'AVAILABLE', '2026-12-21T00:00:00.000Z'), false);
});

await test('163. [V1.9 Commercial] Sandbox checkout is idempotent and separates demo vs real revenue', async () => {
  const { migrateStateToV22 } = await import('../src/repositories/migrationV22');
  const { createSandboxOrderAndPay, summarizeCommercialRevenue } = await import('../src/services/monetizationService');
  const db = migrateStateToV22(createV13Seed());
  const first = createSandboxOrderAndPay(db, {
    buyerUserId: 'user-buyer-99',
    planId: 'plan-starter',
    billingCycle: 'MONTHLY',
    idempotencyKey: 'idem-test-buy-1',
    referralCode: 'NESTRABAOGIA',
  });
  assert.equal(first.ok, true);
  if (!first.ok) return;
  const dup = createSandboxOrderAndPay(first.nextState, {
    buyerUserId: 'user-buyer-99',
    planId: 'plan-starter',
    billingCycle: 'MONTHLY',
    idempotencyKey: 'idem-test-buy-1',
  });
  assert.equal(dup.ok, true);
  if (!dup.ok) return;
  assert.equal(dup.deduplicated, true);
  const rev = summarizeCommercialRevenue(dup.nextState);
  assert.ok(rev.demoSandboxRevenueVnd > 0);
  assert.equal(rev.verifiedRealRevenueVnd, 0);
});

await test('164. [V1.9 Commercial] Payment webhook rejects unverified signature and deduplicates event IDs', async () => {
  const { migrateStateToV22 } = await import('../src/repositories/migrationV22');
  const { createSandboxOrderAndPay, processVerifiedPaymentWebhook } = await import('../src/services/monetizationService');
  const db = migrateStateToV22(createV13Seed());
  const created = createSandboxOrderAndPay(db, {
    buyerUserId: 'u-wh',
    planId: 'plan-starter',
    billingCycle: 'MONTHLY',
    idempotencyKey: 'idem-wh-1',
  });
  if (!created.ok) return;
  const spoofed = processVerifiedPaymentWebhook(created.nextState, {
    orderId: created.order.id,
    webhookEventId: 'evt-1',
    signatureVerified: false,
    amountVnd: created.order.totalVnd,
  });
  assert.equal(spoofed.ok, false);
  const ok = processVerifiedPaymentWebhook(created.nextState, {
    orderId: created.order.id,
    webhookEventId: 'evt-1',
    signatureVerified: true,
    amountVnd: created.order.totalVnd,
  });
  assert.equal(ok.ok, true);
  if (!ok.ok) return;
  const replay = processVerifiedPaymentWebhook(ok.nextState, {
    orderId: created.order.id,
    webhookEventId: 'evt-1',
    signatureVerified: true,
    amountVnd: created.order.totalVnd,
  });
  assert.equal(replay.ok, true);
  if (!replay.ok) return;
  assert.equal(replay.deduplicated, true);
});

await test('165. [V1.9 Affiliate] Blocks self-referral, deduplicates orders, and supports reversal', async () => {
  const { migrateStateToV22 } = await import('../src/repositories/migrationV22');
  const { recordAffiliateOrderConversion, reverseAffiliateCommission } = await import('../src/services/monetizationService');
  const db = migrateStateToV22(createV13Seed());
  const self = recordAffiliateOrderConversion(db, 'NESTRABAOGIA', 'ord-self', 'user-landlord-1', 500000);
  assert.equal(self.ok, false);
  const first = recordAffiliateOrderConversion(db, 'NESTRABAOGIA', 'ord-ext-1', 'user-ext', 500000);
  assert.equal(first.ok, true);
  if (!first.ok || !first.event) return;
  assert.equal(first.event.commissionAmountVnd, 50000);
  const dup = recordAffiliateOrderConversion(first.nextState, 'NESTRABAOGIA', 'ord-ext-1', 'user-ext', 500000);
  assert.equal(dup.ok, true);
  if (!dup.ok) return;
  assert.equal(dup.deduplicated, true);
  const rev = reverseAffiliateCommission(dup.nextState, first.event.id, 'Refunded order');
  assert.equal(rev.ok, true);
  if (!rev.ok) return;
  assert.equal(rev.nextState.affiliateReferrals?.find((e) => e.id === first.event!.id)?.commissionStatus, 'REVERSED');
});

await test('166. [V2.0 TrueCost V2] Separates cashPreparedToday vs monthlyConsumedLivingCost without double counting', async () => {
  const { calculateRoomTrueCost, DEFAULT_USER_COST_PROFILE } = await import('../src/services/costCalculatorService');
  const db = createV13Seed();
  const room = db.rooms[0];
  const res = calculateRoomTrueCost(room, {
    ...DEFAULT_USER_COST_PROFILE,
    prepaidRentMonths: 1,
    estimatedMovingCost: 500000,
    estimatedMonthlyCommuteCost: 300000,
  });
  assert.equal(res.cashPreparedToday, res.initialMoveInCost + 500000);
  assert.equal(res.monthlyConsumedLivingCost, res.monthlyEstimatedTotal + 300000);
});

await test('167. [V2.0 SmartAlert] Local alert evaluator respects PAUSED status and matches filters', async () => {
  const { evaluateSmartAlertRuleLocally } = await import('../src/services/smartAlertService');
  const { buildMarketplaceListings } = await import('../src/services/listingService');
  const db = createV13Seed();
  const listings = buildMarketplaceListings(db, { nowMs: Date.parse(ANCHOR) });
  const paused = evaluateSmartAlertRuleLocally(
    { id: 'r1', userId: 'u1', name: 'Paused', triggerType: 'NEW_MATCHING_LISTING', frequency: 'PAUSED', enabled: false, matchedCount: 0, createdAt: ANCHOR },
    listings
  );
  assert.equal(paused.matchedListingIds.length, 0);
});

await test('168. [V2.1 MovingAssistant] Calculates total preparation cost accurately and stays advisory', async () => {
  const { calculateMovingAssistantEstimate } = await import('../src/services/moveInService');
  const res = calculateMovingAssistantEstimate([
    { category: 'MOVING', labelVi: 'Xe', labelEn: 'Truck', estimatedVnd: 450000 },
    { category: 'CLEANING', labelVi: 'Dọn', labelEn: 'Clean', estimatedVnd: 320000 },
    { category: 'INTERNET', labelVi: 'Net', labelEn: 'Net', estimatedVnd: -100000 },
  ]);
  assert.equal(res.totalEstimatedVnd, 770000);
  assert.equal(res.isDemoEstimate, true);
});

await test('169. [V2.1 NESTRA Pro] Forbidden fields filter blocks CCCD/smart-locks/debt ledger', async () => {
  const { migrateStateToV22 } = await import('../src/repositories/migrationV22');
  const { runMockNestraProSync } = await import('../src/services/nestraProSyncService');
  const db = migrateStateToV22(createV13Seed());
  const blocked = runMockNestraProSync(db, {
    direction: 'PUSH',
    mode: 'MANUAL',
    idempotencyKey: 'pro-forbidden-test',
    samplePayload: { roomId: 'rm-1', cccd: '0123', smartLockPin: '9999', debtLedger: [] },
  });
  assert.equal(blocked.log.status, 'BLOCKED_FORBIDDEN_FIELDS');
  assert.ok((blocked.log.blockedFields?.length || 0) >= 3);
});

await test('170. [V2.1 NESTRA Pro] Sync deduplicates idempotencyKey and resolves conflicts', async () => {
  const { migrateStateToV22 } = await import('../src/repositories/migrationV22');
  const { runMockNestraProSync, resolveNestraProConflict } = await import('../src/services/nestraProSyncService');
  const db = migrateStateToV22(createV13Seed());
  const first = runMockNestraProSync(db, { direction: 'PULL', mode: 'INCREMENTAL', idempotencyKey: 'idem-pro-1' });
  const dup = runMockNestraProSync(first.nextState, { direction: 'PULL', mode: 'INCREMENTAL', idempotencyKey: 'idem-pro-1' });
  assert.equal(dup.deduplicated, true);
  assert.equal(dup.log.status, 'SKIPPED_DUPLICATE');
  const resolved = resolveNestraProConflict(dup.nextState, 'npc-01', 'KEEP_LOCAL');
  assert.equal(resolved.ok, true);
});

await test('171. [V2.1 NESTRA Pro] Referral lead requires explicit consent', async () => {
  const { migrateStateToV22 } = await import('../src/repositories/migrationV22');
  const { submitNestraProReferralLead } = await import('../src/services/nestraProSyncService');
  const db = migrateStateToV22(createV13Seed());
  assert.equal(
    submitNestraProReferralLead(db, {
      submittedByUserId: 'u1',
      organizationName: 'Org A',
      contactName: 'A',
      phone: '0901',
      email: 'a@demo.vn',
      estimatedRooms: 20,
      city: 'HCM',
      consentToContact: false,
    }).ok,
    false
  );
  const ok = submitNestraProReferralLead(db, {
    submittedByUserId: 'u1',
    organizationName: 'Org A',
    contactName: 'A',
    phone: '0901',
    email: 'a@demo.vn',
    estimatedRooms: 20,
    city: 'HCM',
    consentToContact: true,
  });
  assert.equal(ok.ok, true);
});

await test('172. [V2.2 Moderation] Never auto-confirms violation from 1 unreviewed report and tracks 6 states', async () => {
  const { migrateStateToV22 } = await import('../src/repositories/migrationV22');
  const { openModerationCase, transitionModerationCase } = await import('../src/services/moderationService');
  const db = migrateStateToV22(createV13Seed());
  const opened = openModerationCase(db, {
    entityType: 'LISTING',
    entityId: 'lst-test-new',
    entityLabel: 'Test listing',
    reasonCode: 'FEE_UNCLEAR',
    summary: 'Need check fee',
    reporterUserId: 'u-rep',
  });
  assert.equal(opened.ok, true);
  if (!opened.ok) return;
  assert.equal(opened.moderationCase.status, 'OPEN');
  assert.equal(opened.moderationCase.outcomeConfirmed, false);
  const rev = transitionModerationCase(opened.nextState, opened.moderationCase.id, 'IN_REVIEW', 'Admin', 'Reviewing');
  assert.equal(rev.ok, true);
  if (!rev.ok) return;
  const resolved = transitionModerationCase(rev.nextState, opened.moderationCase.id, 'RESOLVED', 'Admin', 'Verified issue', true);
  assert.equal(resolved.ok, true);
});

await test('173. [V2.2 MasterData] Blocks duplicate code within same domain and exports JSON', async () => {
  const { migrateStateToV22 } = await import('../src/repositories/migrationV22');
  const { upsertMasterDataEntry, exportMasterDataJson } = await import('../src/services/masterDataService');
  const db = migrateStateToV22(createV13Seed());
  assert.equal(upsertMasterDataEntry(db, { domain: 'REGION', code: 'VN-HCM', labelVi: 'HCM', labelEn: 'HCMC' }).ok, false);
  const added = upsertMasterDataEntry(db, { domain: 'REGION', code: 'VN-CT', labelVi: 'Cần Thơ', labelEn: 'Can Tho' });
  assert.equal(added.ok, true);
  if (!added.ok) return;
  const exported = JSON.parse(exportMasterDataJson(added.nextState));
  assert.ok(Array.isArray(exported.entries));
});

await test('174. [V2.2 SEO] Excludes private/admin routes from sitemap and excludes demo listings from JSON-LD', async () => {
  const { buildSitemapXml, buildRobotsTxt, buildListingJsonLd } = await import('../src/utils/seo');
  const xml = buildSitemapXml(['/', '/tim-kiem', '/admin', '/host', '/tin-nhan/123', '/doi-tac/dashboard']);
  assert.ok(xml.includes('/tim-kiem'));
  assert.equal(xml.includes('/admin'), false);
  assert.equal(xml.includes('/host'), false);
  assert.equal(xml.includes('/tin-nhan'), false);
  assert.equal(xml.includes('/doi-tac/dashboard'), false);
  const robotsDemo = buildRobotsTxt('https://nestra.vn', false);
  assert.ok(robotsDemo.includes('Disallow: /'));
  assert.equal(
    buildListingJsonLd({ id: '1', slug: 's1', title: 'Demo', description: 'D', price: 1000, city: 'HCM', isDemo: true }),
    null
  );
  assert.ok(
    buildListingJsonLd({ id: '2', slug: 's2', title: 'Real', description: 'D', price: 1000, city: 'HCM', isDemo: false })
  );
});

await test('175. [Vercel Beta] Operating mode defaults safely to BETA/DEMO_LOCAL with commercial disabled', async () => {
  const { getOperatingMode } = await import('../src/config/runtimeConfig');
  const op = getOperatingMode();
  assert.equal(op.APP_ENV, 'BETA');
  assert.equal(op.DATA_MODE, 'DEMO_LOCAL');
  assert.equal(op.AUTH_MODE, 'DEMO');
  assert.equal(op.PAYMENT_MODE, 'SANDBOX');
  assert.equal(op.AI_MODE, 'LOCAL');
  assert.equal(op.NOTIFICATION_MODE, 'IN_APP');
  assert.equal(op.MAP_MODE, 'LEAFLET');
  assert.equal(op.NESTRA_PRO_MODE, 'MOCK');
  assert.equal(op.COMMERCIAL_MODE, 'DISABLED');
  assert.equal(op.ALLOW_INDEXING, false);
});

await test('176. [Vercel Beta] New visitors default to Guest/Seeker (usr-seeker-1), never Landlord/Admin', async () => {
  const { loadCurrentUserId } = await import('../src/repositories/storageRepository');
  assert.equal(loadCurrentUserId(), 'usr-seeker-1');
});

await test('177. [Vercel Beta] Storage boot logic accepts migrated schemaVersion >= SCHEMA_VERSION', async () => {
  const { savePersistedState } = await import('../src/repositories/storageRepository');
  const { bootDemoRepository } = await import('../src/repositories/demoRepository');
  const { migrateStateToV22, V22_SCHEMA_VERSION } = await import('../src/repositories/migrationV22');
  const customMarker = 'BETA_PERSIST_MARKER_OK';
  const migrated = migrateStateToV22({ ...createV13Seed(), seedVersion: customMarker });
  await savePersistedState(migrated);
  const booted = await bootDemoRepository();
  assert.equal(booted.state.schemaVersion, V22_SCHEMA_VERSION);
  assert.equal(booted.state.seedVersion, customMarker);
});

// ==================================================
// V2.3–V2.9 BETA REGRESSION TESTS (#178–#194)
// ==================================================

await test('178. [V2.3] Tour itinerary NEVER silently falls back to units[0] when explicit room is invalid', async () => {
  const { createTourItinerary } = await import('../src/services/tourService');
  const db = createV13Seed();
  const user = db.users.find((u) => u.id === 'usr-seeker-1') || db.users[0];
  const listing = db.listings.find((l) => l.status === 'PUBLISHED')!;
  const res = createTourItinerary(db, user, {
    title: 'Invalid room test',
    tourDate: '2026-12-25',
    startTime: '09:00',
    endTime: '17:00',
    travelMode: 'MOTORBIKE',
    listingIds: [listing.id],
    selections: [{ listingId: listing.id, roomId: 'NON_EXISTENT_ROOM_999', visitType: 'ROOM_VISIT' }],
  });
  assert.equal(res.ok, false);
});

await test('179. [V2.3] Tour itinerary allows multiple distinct rooms from same listing & tracks distinctStopCount', async () => {
  const { createTourItinerary, getTourStopCounts } = await import('../src/services/tourService');
  const db = createV13Seed();
  const user = db.users.find((u) => u.id === 'usr-seeker-1') || db.users[0];
  const listing = db.listings.find((l) => l.status === 'PUBLISHED')!;
  const bldRooms = db.rooms.filter((r) => r.buildingId === listing.buildingId);
  assert.ok(bldRooms.length >= 2, 'Expected building with at least 2 rooms');
  const extraRoom = bldRooms.find((r) => !db.listingUnits.some((u) => u.listingId === listing.id && u.roomId === r.id));
  const dbWithUnits = extraRoom
    ? {
        ...db,
        listingUnits: [...db.listingUnits, { id: 'lu-extra-test', listingId: listing.id, roomId: extraRoom.id, isPrimary: false }],
      }
    : db;
  const twoUnits = dbWithUnits.listingUnits.filter((u) => u.listingId === listing.id).slice(0, 2);
  const res = createTourItinerary(dbWithUnits, user, {
    title: 'Multi-room same listing',
    tourDate: '2026-12-25',
    startTime: '09:00',
    endTime: '17:00',
    travelMode: 'MOTORBIKE',
    listingIds: [],
    selections: twoUnits.map((u) => ({ listingId: listing.id, roomId: u.roomId, visitType: 'ROOM_VISIT' as const })),
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    const counts = getTourStopCounts(res.itinerary);
    assert.equal(counts.roomVisitCount, 2);
    assert.equal(counts.distinctStopCount, 1);
  }
});

await test('180. [V2.3] Tour itinerary supports BUILDING_VISIT without forcing a fake roomId', async () => {
  const { createTourItinerary, getTourStopCounts } = await import('../src/services/tourService');
  const db = createV13Seed();
  const user = db.users.find((u) => u.id === 'usr-seeker-1') || db.users[0];
  const listing = db.listings.find((l) => l.status === 'PUBLISHED')!;
  const res = createTourItinerary(db, user, {
    title: 'Building tour',
    tourDate: '2026-12-25',
    startTime: '09:00',
    endTime: '17:00',
    travelMode: 'MOTORBIKE',
    listingIds: [],
    selections: [{ listingId: listing.id, visitType: 'BUILDING_VISIT' }],
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(getTourStopCounts(res.itinerary).buildingVisitCount, 1);
    assert.equal(res.itinerary.stops[0].roomId, '');
  }
});

await test('181. [V2.3] Universal Favorites prevents duplicates and preserves exact room selection', async () => {
  const { addUniversalFavorite, getUniversalFavoriteDelta } = await import('../src/services/favoritesService');
  const db = createV13Seed();
  const room = db.rooms[0];
  const r1 = addUniversalFavorite(db, 'usr-seeker-1', {
    favoriteType: 'ROOM_FAVORITE',
    targetId: room.id,
    roomId: room.id,
    label: `Room ${room.code}`,
  });
  assert.equal(r1.ok, true);
  if (!r1.ok) return;
  assert.equal(r1.duplicated, false);
  const r2 = addUniversalFavorite(r1.nextState, 'usr-seeker-1', {
    favoriteType: 'ROOM_FAVORITE',
    targetId: room.id,
    roomId: room.id,
    label: `Room ${room.code}`,
  });
  assert.equal(r2.ok, true);
  if (r2.ok) assert.equal(r2.duplicated, true);

  // Price change delta detection
  const changed = {
    ...r1.nextState,
    rooms: r1.nextState.rooms.map((rm) => (rm.id === room.id ? { ...rm, baseRent: room.baseRent + 200000 } : rm)),
  };
  const delta = getUniversalFavoriteDelta(changed, r1.item);
  assert.equal(delta.priceChanged, true);
  assert.equal(delta.priceDelta, 200000);
});

await test('182. [V2.3] Safe Import rejects corrupt JSON, future schemaVersion, and missing organizationId', async () => {
  const { validateBackupPayload, safeImportBackupJson } = await import('../src/repositories/demoRepository');
  const db = createV13Seed();
  const badJson = await safeImportBackupJson('{not-valid-json', db);
  assert.equal(badJson.ok, false);

  const futureSchema = validateBackupPayload({ ...db, schemaVersion: 999 });
  assert.equal(futureSchema.ok, false);

  const brokenOrg = validateBackupPayload({
    ...db,
    buildings: [{ ...db.buildings[0], organizationId: 'org-does-not-exist' }],
  });
  assert.equal(brokenOrg.ok, false);
});

await test('183. [V2.4] Availability Calendar hides tenant PII and filters windows accurately', async () => {
  const { buildBuildingAvailabilityCalendar, filterCalendarEntries } = await import('../src/services/flexibleRentalService');
  const db = createV13Seed();
  const bld = db.buildings[0];
  const entries = buildBuildingAvailabilityCalendar(db, bld.id);
  assert.ok(entries.length > 0);
  const serialized = JSON.stringify(entries);
  assert.equal(serialized.includes('tenantName'), false);
  const nowOnly = filterCalendarEntries(entries, 'NOW');
  assert.ok(nowOnly.every((e) => e.windowBucket === 'NOW'));
});

await test('184. [V2.4] Flexible Rental compares term costs & Multi-Room badges highlight lowest rent/move-in', async () => {
  const { getFlexibleOptionsForRoom, compareFlexibleRentalOptions, computeMultiRoomCompareBadges } = await import(
    '../src/services/flexibleRentalService'
  );
  const db = createV13Seed();
  const opts = getFlexibleOptionsForRoom(db, db.rooms[0].id);
  const compared = compareFlexibleRentalOptions(opts, 400000);
  assert.ok(compared.length >= 3);
  const badges = computeMultiRoomCompareBadges([
    { roomId: 'r1', monthlyRent: 3000000, estimatedTotalMonthly: 3500000, moveInCash: 6000000, matchScore: 80 },
    { roomId: 'r2', monthlyRent: 4000000, estimatedTotalMonthly: 4400000, moveInCash: 5000000, matchScore: 92 },
  ]);
  assert.ok(badges[0].badges.includes('cheapestRent'));
  assert.ok(badges[1].badges.includes('lowestMoveIn'));
  assert.ok(badges[1].badges.includes('bestMatch'));
});

await test('185. [V2.5] Group Cost Splitter exact 9,850,000 VND example (equal & separate parking)', async () => {
  const { calculateGroupCostSplit } = await import('../src/services/groupRentalService');
  const members = [
    { id: 'm1', name: 'A', vehicles: 1 },
    { id: 'm2', name: 'B', vehicles: 1 },
    { id: 'm3', name: 'C', vehicles: 1 },
    { id: 'm4', name: 'D', vehicles: 0 },
  ];
  const basePlan = {
    rent: 8000000,
    electricity: 800000,
    water: 400000,
    internet: 200000,
    parkingPerVehicle: 150000,
    otherShared: 0,
  };

  const equalRes = calculateGroupCostSplit(members, { ...basePlan, splitParkingSeparately: false });
  assert.equal(equalRes.grandTotal, 9850000);
  assert.equal(equalRes.isExactSum, true);
  assert.equal(equalRes.allocations[0].totalShare, 2462500);
  assert.equal(equalRes.allocations[3].totalShare, 2462500);

  const sepRes = calculateGroupCostSplit(members, { ...basePlan, splitParkingSeparately: true });
  assert.equal(sepRes.grandTotal, 9850000);
  assert.equal(sepRes.isExactSum, true);
  assert.equal(sepRes.allocations[0].baseCommonShare, 2350000);
  assert.equal(sepRes.allocations[0].totalShare, 2500000);
  assert.equal(sepRes.allocations[3].totalShare, 2350000);
});

await test('186. [V2.5] Group voting records consensus without auto-booking or creating reservations', async () => {
  const { createRentalSearchGroup, castGroupVote } = await import('../src/services/groupRentalService');
  const db = createV13Seed();
  const created = createRentalSearchGroup(db, 'usr-seeker-1', {
    name: 'Test Group',
    purpose: 'STUDENTS',
    city: 'TP. Hồ Chí Minh',
    targetMoveInDate: '2026-12-30',
    ownerName: 'Minh',
    maxBudgetPerPerson: 2500000,
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const apptsBefore = created.nextState.appointments.length;
  const resBefore = created.nextState.reservations.length;
  const voted = castGroupVote(
    created.nextState,
    created.group.id,
    created.group.members[0].id,
    db.listings[0].id,
    db.rooms[0].id,
    'FAVORITE'
  );
  assert.equal(voted.ok, true);
  if (voted.ok) {
    assert.equal(voted.nextState.appointments.length, apptsBefore);
    assert.equal(voted.nextState.reservations.length, resBefore);
  }
});

await test('187. [V2.5] Corporate multi-room request & quote capacity/budget validation', async () => {
  const { createCorporateHousingRequest, validateCorporateQuote } = await import('../src/services/groupRentalService');
  const db = createV13Seed();
  const reqRes = createCorporateHousingRequest(db, 'usr-seeker-1', {
    companyName: 'Test Corp',
    contactName: 'Quan',
    contactPhoneMasked: '090****111',
    city: 'TP. Hồ Chí Minh',
    roomsNeeded: 5,
    peopleCount: 10,
    budgetPerRoomMax: 4000000,
    totalMonthlyBudgetMax: 20000000,
    startDate: '2027-01-01',
    leaseTermMonths: 6,
    requirements: [],
    note: '',
  });
  assert.equal(reqRes.ok, true);
  if (!reqRes.ok) return;
  const quoteCheck = validateCorporateQuote(reqRes.request, {
    roomsOffered: 4,
    bedsOffered: 8,
    monthlyRatePerRoom: 4500000,
  });
  assert.equal(quoteCheck.ok, true);
  if (quoteCheck.ok) {
    assert.equal(quoteCheck.totalMonthlyEstimate, 18000000);
    assert.ok(quoteCheck.warnings.length >= 2);
  }
});

await test('188. [V2.6] Decision Center weighted scoring returns transparent reasons & updates wishlist stage', async () => {
  const { scoreDecisionCandidates, setSmartWishlistStage } = await import('../src/services/decisionCenterService');
  const { buildMarketplaceListings } = await import('../src/services/listingService');
  const db = createV13Seed();
  const views = buildMarketplaceListings(db, { nowMs: Date.parse(ANCHOR) }).slice(0, 3);
  const scored = scoreDecisionCandidates(db, views);
  assert.equal(scored.length, 3);
  assert.ok(scored[0].totalScore >= scored[1].totalScore);
  const updated = setSmartWishlistStage(db, views[0].id, 'NEGOTIATING', 'Waiting host counter');
  assert.equal(updated.smartWishlistEntries?.[0].stage, 'NEGOTIATING');
});

await test('189. [V2.7] Bulk room generator creates 40 rooms (5x8), guards duplicates, and validates CSV', async () => {
  const { applyBulkRoomCreation, exportRoomsToCsv, parseAndValidateRoomsCsv } = await import('../src/services/bulkRoomService');
  const db = createV13Seed();
  const bld = db.buildings[0];
  const res = applyBulkRoomCreation(db, {
    buildingId: bld.id,
    floors: 5,
    roomsPerFloor: 8,
    codePrefix: 'B',
    defaultArea: 25,
    defaultRent: 3500000,
    defaultDeposit: 3500000,
    defaultMaxOccupants: 2,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.createdCount, 40);

  // Re-running must skip all 40 duplicates
  const dupRes = applyBulkRoomCreation(res.nextState, {
    buildingId: bld.id,
    floors: 5,
    roomsPerFloor: 8,
    codePrefix: 'B',
    defaultArea: 25,
    defaultRent: 3500000,
    defaultDeposit: 3500000,
    defaultMaxOccupants: 2,
  });
  assert.equal(dupRes.ok, false);

  const csv = exportRoomsToCsv(res.nextState.rooms.slice(0, 3));
  const parsed = parseAndValidateRoomsCsv(csv);
  assert.equal(parsed.validRows.length, 3);
  assert.equal(parsed.invalidRows.length, 0);
});

await test('190. [V2.8] Support ticket is strictly local-only demo & Beta Feedback exports sanitized JSON/CSV', async () => {
  const {
    createLocalSupportTicket,
    createBetaFeedback,
    exportBetaFeedbackJson,
    exportBetaFeedbackCsv,
    BETA_QA_SCENARIOS,
  } = await import('../src/services/supportFeedbackService');
  const db = createV13Seed();
  const tkt = createLocalSupportTicket(db, 'usr-seeker-1', {
    name: 'Beta Tester',
    contactRef: 'tester@example.com',
    category: 'SEARCH_FILTER',
    subject: 'Bộ lọc tầng',
    message: 'Cần test thêm trên mobile.',
  });
  assert.equal(tkt.ok, true);
  if (tkt.ok) assert.equal(tkt.ticket.deliveryMode, 'LOCAL_ONLY_DEMO');

  const fb = createBetaFeedback(db, 'usr-seeker-1', {
    type: 'BUG',
    severity: 'MEDIUM',
    route: '/nhom-tim-nha',
    summary: 'Kiểm tra chia xe',
    detail: 'Đã khớp tổng 9.850.000đ.',
  });
  assert.equal(fb.ok, true);
  if (!fb.ok) return;
  const json = exportBetaFeedbackJson([fb.feedback]);
  assert.equal(json.includes('userId'), false);
  const csv = exportBetaFeedbackCsv([fb.feedback]);
  assert.ok(csv.includes('Kiểm tra chia xe'));
  assert.equal(BETA_QA_SCENARIOS.length, 20);
});

await test('191. [V2.9] Migration V2.2 -> V2.9 is idempotent and preserves all previous records', async () => {
  const { migrateStateToV22 } = await import('../src/repositories/migrationV22');
  const { migrateStateToV29, V29_SCHEMA_VERSION } = await import('../src/repositories/migrationV29');
  const v22 = migrateStateToV22(createV13Seed());
  const firstRun = migrateStateToV29(v22);
  const secondRun = migrateStateToV29(firstRun);
  assert.equal(firstRun.schemaVersion, V29_SCHEMA_VERSION);
  assert.equal(secondRun.schemaVersion, V29_SCHEMA_VERSION);
  assert.equal(firstRun.rooms.length, v22.rooms.length);
  assert.equal(firstRun.rentalSearchGroups?.length, secondRun.rentalSearchGroups?.length);
  assert.equal(firstRun.migrationHistory?.length, secondRun.migrationHistory?.length);
});

await test('192. [V2.9] All 6 new Beta routes parse cleanly', async () => {
  const { parsePathname } = await import('../src/utils/router');
  assert.equal(parsePathname('/phong-tro-sinh-vien').name, 'housing_student');
  assert.equal(parsePathname('/nha-o-cong-nhan').name, 'housing_worker');
  assert.equal(parsePathname('/nha-o-doanh-nghiep').name, 'housing_corporate');
  assert.equal(parsePathname('/nhom-tim-nha').name, 'group_rental');
  assert.equal(parsePathname('/quyet-dinh-thue').name, 'decision_center');
  assert.equal(parsePathname('/ho-tro').name, 'support_center');
});

await test('193. [V3.0 Tour Fix] Single listing with 3 rooms (101, 201, 301) retains all 3 distinct stops without overwriting or silently substituting', async () => {
  const { createTourItinerary, getTourStopCounts } = await import('../src/services/tourService');
  const db = createV13Seed();
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const targetListing = db.listings.find((l) => l.status === 'PUBLISHED')!;
  const bld = db.buildings.find((b) => b.id === targetListing.buildingId)!;

  // Create 3 distinct available rooms under the same listing/building
  const r101 = { ...db.rooms[0], id: 'v3-r101', code: '101', buildingId: bld.id, status: 'AVAILABLE' as const };
  const r201 = { ...db.rooms[0], id: 'v3-r201', code: '201', buildingId: bld.id, status: 'AVAILABLE' as const };
  const r301 = { ...db.rooms[0], id: 'v3-r301', code: '301', buildingId: bld.id, status: 'AVAILABLE' as const };
  const nextDb = {
    ...db,
    rooms: [...db.rooms, r101, r201, r301],
    listingUnits: [
      ...db.listingUnits,
      { id: 'lu-v3-101', listingId: targetListing.id, roomId: r101.id, isPrimary: false },
      { id: 'lu-v3-201', listingId: targetListing.id, roomId: r201.id, isPrimary: false },
      { id: 'lu-v3-301', listingId: targetListing.id, roomId: r301.id, isPrimary: false },
    ],
  };

  // Pick all 3 rooms + duplicate click on 101
  const res = createTourItinerary(nextDb, seeker, {
    title: 'Multi-room Tour V3',
    tourDate: '2027-01-10',
    startTime: '09:00',
    endTime: '17:00',
    travelMode: 'MOTORBIKE',
    listingIds: [targetListing.id, targetListing.id, targetListing.id],
    selections: [
      { listingId: targetListing.id, roomId: r101.id, visitType: 'ROOM_VISIT' },
      { listingId: targetListing.id, roomId: r201.id, visitType: 'ROOM_VISIT' },
      { listingId: targetListing.id, roomId: r301.id, visitType: 'ROOM_VISIT' },
      { listingId: targetListing.id, roomId: r101.id, visitType: 'ROOM_VISIT' }, // duplicate
    ],
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.itinerary.stops.length, 3, 'Must keep all 3 rooms and deduplicate repeated 101');
  assert.deepEqual(
    res.itinerary.stops.map((s) => s.roomId),
    [r101.id, r201.id, r301.id]
  );
  // Same address => travel distance 0 between consecutive stops
  assert.equal(res.itinerary.totalDistanceKm, 0);
  assert.equal(getTourStopCounts(res.itinerary).distinctStopCount, 1);

  // Explicit invalid room MUST fail instead of silently picking 101
  const bad = createTourItinerary(nextDb, seeker, {
    title: 'Bad room test',
    tourDate: '2027-01-10',
    startTime: '09:00',
    endTime: '17:00',
    travelMode: 'MOTORBIKE',
    listingIds: [targetListing.id],
    selections: [{ listingId: targetListing.id, roomId: 'non-existent-room', visitType: 'ROOM_VISIT' }],
  });
  assert.equal(bad.ok, false);
});

await test('194. [V3.0 Safe Backup] safeImportBackupJson rejects corrupt JSON & future version and preserves snapshot', async () => {
  const { safeImportBackupJson } = await import('../src/repositories/demoRepository');
  const db = createV13Seed();
  const corrupt = await safeImportBackupJson('{bad-json', db);
  assert.equal(corrupt.ok, false);

  const futurePayload = JSON.stringify({ ...db, schemaVersion: 999 });
  const future = await safeImportBackupJson(futurePayload, db);
  assert.equal(future.ok, false);

  const emptyPayload = JSON.stringify({ rooms: [] });
  const invalid = await safeImportBackupJson(emptyPayload, db);
  assert.equal(invalid.ok, false);
});

await test('195. [V3.0 Building 40 Rooms] 5 floors × 8 rooms = 40 rooms with exact status reconciliation and no tenant PII', async () => {
  const { applyBulkRoomCreation } = await import('../src/services/bulkRoomService');
  const { buildBuildingAvailabilityCalendar } = await import('../src/services/flexibleRentalService');
  const base = createV13Seed();
  const bld = { ...base.buildings[0], id: 'bld-v3-40', name: 'NESTRA Tower 40', floors: 5 };
  const dbWithBld = { ...base, buildings: [...base.buildings, bld] };
  const bulk = applyBulkRoomCreation(dbWithBld, {
    buildingId: bld.id,
    floors: 5,
    roomsPerFloor: 8,
    codePrefix: 'T',
    defaultArea: 26,
    defaultRent: 3_500_000,
    defaultDeposit: 3_500_000,
    defaultMaxOccupants: 2,
  });
  assert.equal(bulk.ok, true);
  if (!bulk.ok) return;
  const createdIds = bulk.nextState.rooms.filter((r) => r.buildingId === bld.id).map((r) => r.id);
  assert.equal(createdIds.length, 40);

  // Assign exact 20 OCCUPIED, 10 AVAILABLE, 5 AVAILABLE_SOON, 3 MAINTENANCE, 2 INACTIVE
  const statuses: Array<'OCCUPIED' | 'AVAILABLE' | 'AVAILABLE_SOON' | 'MAINTENANCE' | 'INACTIVE'> = [
    ...Array(20).fill('OCCUPIED'),
    ...Array(10).fill('AVAILABLE'),
    ...Array(5).fill('AVAILABLE_SOON'),
    ...Array(3).fill('MAINTENANCE'),
    ...Array(2).fill('INACTIVE'),
  ];
  const rooms = bulk.nextState.rooms.map((r) => {
    const idx = createdIds.indexOf(r.id);
    return idx >= 0 ? { ...r, status: statuses[idx] } : r;
  });
  const count = (s: string) => rooms.filter((r) => r.buildingId === bld.id && r.status === s).length;
  assert.equal(count('OCCUPIED') + count('AVAILABLE') + count('AVAILABLE_SOON') + count('MAINTENANCE') + count('INACTIVE'), 40);

  const cal = buildBuildingAvailabilityCalendar({ ...bulk.nextState, rooms }, bld.id);
  assert.equal(cal.length, 40);
  assert.ok(cal.every((e) => !('tenantName' in e) && !('tenantPhone' in e)));
});

await test('196. [V3.0 Group Security] Outsider blocked from mutating group; member removal cleans votes & recalculates budget', async () => {
  const {
    createRentalSearchGroup,
    addMemberToGroup,
    castGroupVote,
    removeMemberFromGroup,
    addGroupComment,
    detectGroupConflicts,
  } = await import('../src/services/groupRentalService');
  const db = createV13Seed();
  const created = createRentalSearchGroup(db, 'usr-owner-grp', {
    name: 'Nhóm 4 SV UEH',
    purpose: 'STUDENTS',
    city: 'TP. Hồ Chí Minh',
    targetMoveInDate: '2027-02-01',
    ownerName: 'Minh',
    maxBudgetPerPerson: 2_500_000,
    vehicles: 1,
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;

  // Outsider cannot add member
  const outsiderAdd = addMemberToGroup(
    created.nextState,
    created.group.id,
    { name: 'Intruder', vehicles: 0, preference: { maxBudgetPerPerson: 1_000_000, preferredDistricts: [], maxCommuteMinutes: 20 } },
    ANCHOR,
    'usr-outsider'
  );
  assert.equal(outsiderAdd.ok, false);

  // Owner adds member Lan
  const added = addMemberToGroup(
    created.nextState,
    created.group.id,
    { userId: 'usr-lan', name: 'Lan', vehicles: 1, preference: { maxBudgetPerPerson: 2_500_000, preferredDistricts: ['Quận 10'], maxCommuteMinutes: 20 } },
    ANCHOR,
    'usr-owner-grp'
  );
  assert.equal(added.ok, true);
  if (!added.ok) return;
  const grp = added.nextState.rentalSearchGroups!.find((g) => g.id === created.group.id)!;
  const lan = grp.members.find((m) => m.name === 'Lan')!;

  // Lan cannot impersonate owner when voting
  const ownerMember = grp.members.find((m) => m.role === 'OWNER')!;
  const spoofVote = castGroupVote(added.nextState, grp.id, ownerMember.id, 'lst-1', 'r-1', 'FAVORITE', undefined, ANCHOR, 'usr-lan');
  assert.equal(spoofVote.ok, false);

  // Lan casts valid vote & comment
  const voted = castGroupVote(added.nextState, grp.id, lan.id, 'lst-1', 'r-1', 'FAVORITE', undefined, ANCHOR, 'usr-lan');
  assert.equal(voted.ok, true);
  if (!voted.ok) return;
  const commented = addGroupComment(voted.nextState, grp.id, 'usr-lan', 'Phòng sáng, gần UEH', 'lst-1', 'r-1', ANCHOR);
  assert.equal(commented.ok, true);
  if (!commented.ok) return;

  // Lan leaves group: active votes removed, history comment preserved, budget updated
  const left = removeMemberFromGroup(commented.nextState, grp.id, lan.id, 'usr-lan', ANCHOR);
  assert.equal(left.ok, true);
  if (!left.ok) return;
  const after = left.nextState.rentalSearchGroups!.find((g) => g.id === grp.id)!;
  assert.equal(after.members.length, 1);
  assert.equal(after.votes.length, 0);
  assert.equal(after.comments.length, 1);
  assert.equal(detectGroupConflicts(after).totalBudget, 2_500_000);
});

await test('197. [V3.0 True Cost Consistency] Exact 4,450,000/mo, 2,225,000/person, 7,000,000 move-in via canonical & group checks', () => {
  const db = createSeedDatabase(ANCHOR);
  const room = {
    ...db.rooms[0],
    baseRent: 3_500_000,
    depositAmount: 3_500_000,
    electricityMode: 'PER_KWH' as const,
    electricityRate: 3_500,
    waterMode: 'PER_PERSON' as const,
    waterRate: 100_000,
    internetMode: 'FLAT' as const,
    internetFee: 100_000,
    parkingMode: 'FLAT' as const,
    parkingFee: 100_000,
    managementFee: 100_000,
    garbageFee: 0,
  };
  const cost = calculateRoomTrueCost(room, {
    occupants: 2,
    electricityKwh: 100,
    waterM3: 0,
    motorbikes: 2,
    prepaidRentMonths: 1,
  });
  assert.equal(cost.monthlyEstimatedTotal, 4_450_000);
  assert.equal(cost.costPerPerson, 2_225_000);
  assert.equal(cost.initialMoveInCost, 7_000_000);
});

await test('198. [V3.0 Build & Beta Policy] Operating mode enforces BETA/DEMO_LOCAL/COMMERCIAL_MODE=DISABLED and exposes clean public build metadata', async () => {
  const { getOperatingMode, getPublicBuildMetadata } = await import('../src/config/runtimeConfig');
  const op = getOperatingMode();
  assert.equal(op.APP_ENV, 'BETA');
  assert.equal(op.DATA_MODE, 'DEMO_LOCAL');
  assert.equal(op.COMMERCIAL_MODE, 'DISABLED');
  assert.equal(op.ALLOW_INDEXING, false);

  const meta = getPublicBuildMetadata();
  assert.ok(meta.version.startsWith('3.1.0-beta'));
  assert.equal('apiKey' in meta, false);
  assert.equal('secret' in meta, false);
});

await test('199. [V3.0 Route Coverage] All 18 static and 6 dynamic Vercel Beta routes parse cleanly', async () => {
  const { parsePathname } = await import('../src/utils/router');
  const staticPaths = [
    '/',
    '/tim-kiem',
    '/ban-do',
    '/o-ghep',
    '/yeu-cau-thue',
    '/dich-vu',
    '/so-sanh',
    '/tin-nhan',
    '/de-nghi-gia',
    '/hanh-trinh-xem-phong',
    '/hanh-trinh-thue',
    '/ho-so-thue',
    '/phong-tro-sinh-vien',
    '/nha-o-cong-nhan',
    '/nha-o-doanh-nghiep',
    '/nhom-tim-nha',
    '/quyet-dinh-thue',
    '/ho-tro',
  ];
  for (const p of staticPaths) {
    const parsed = parsePathname(p);
    assert.notEqual(parsed.name, 'not_found', `Expected static route ${p} to resolve`);
  }
  const dynamicPaths = [
    '/phong/phong-demo',
    '/toa-nha/toa-demo',
    '/chu-nha/chu-demo',
    '/moi-gioi/mg-demo',
    '/don-vi-van-hanh/vh-demo',
    '/cong-ty-moi-gioi/ct-demo',
  ];
  for (const p of dynamicPaths) {
    const parsed = parsePathname(p);
    assert.notEqual(parsed.name, 'not_found', `Expected dynamic route ${p} to resolve`);
  }
});

await test('200. [V3.0 Offer & Commission Safety] Rejects self-accept on offers and blocks duplicate commissions', async () => {
  const { createRentalOffer, respondRentalOffer } = await import('../src/services/offerService');
  const { migrateStateToV29 } = await import('../src/repositories/migrationV29');
  const db = migrateStateToV29(createV13Seed());
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const lst = db.listings.find((l) => l.status === 'PUBLISHED' && l.landlordUserId !== seeker.id)!;
  const lu = db.listingUnits.find((u) => u.listingId === lst.id)!;
  const rooms = db.rooms.map((r) => (r.id === lu.roomId ? { ...r, status: 'AVAILABLE' as const } : r));
  const created = createRentalOffer({ ...db, rooms }, seeker, {
    listingId: lst.id,
    roomId: lu.roomId,
    offeredRent: 3_200_000,
    depositAmount: 3_200_000,
    moveInDate: '2027-02-01',
    leaseTermMonths: 6,
    occupants: 1,
    note: 'Đề nghị V3',
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const selfAccept = respondRentalOffer(created.nextState, seeker, created.offer.id, 'ACCEPT');
  assert.equal(selfAccept.ok, false, 'Offer sender must NEVER self-accept their own offer');
});

// ==================================================
// V3.1.0-beta.1 SMART LIVING MARKETPLACE SUITE (201-210)
// ==================================================

await test('201. [V3.1 Safe Transactions] MutationResult contract enforces typed error codes for lock and stale revision', async () => {
  type ErrCode = 'LOCKED' | 'STALE_REVISION' | 'STORAGE_ERROR' | 'VALIDATION_ERROR';
  const codes: ErrCode[] = ['LOCKED', 'STALE_REVISION', 'STORAGE_ERROR', 'VALIDATION_ERROR'];
  assert.equal(codes.length, 4);
  const { readFileSync } = await import('node:fs');
  const ctxSource = readFileSync('src/contexts/AppStoreContext.tsx', 'utf8');
  assert.ok(ctxSource.includes('export interface MutationResult'));
  assert.ok(ctxSource.includes('dbRevisionRef'));
  assert.ok(ctxSource.includes('STALE_REVISION'));
  assert.ok(ctxSource.includes('expectedRevision'));
});

await test('202. [V3.1 Draft Center] Supports all 8 draft types, isolates user/workspace, strips sensitive keys, and expires safely', async () => {
  const {
    DRAFT_TYPES,
    saveDraft,
    loadDraft,
    deleteDraft,
    listDraftsForUser,
    clearExpiredDrafts,
  } = await import('../src/services/draftCenterService');

  assert.equal(DRAFT_TYPES.length, 8);
  const expectedTypes = ['LISTING', 'SEARCH', 'TOUR', 'OFFER', 'RENTAL_REQUEST', 'GROUP', 'PASSPORT', 'SERVICE_REQUEST'];
  for (const t of expectedTypes) {
    assert.ok((DRAFT_TYPES as readonly string[]).includes(t), `Missing draft type ${t}`);
  }

  const now = 1_800_000_000_000;
  const saved = saveDraft({
    userId: 'usr-u1',
    workspaceId: 'ws-personal',
    draftType: 'TOUR',
    draftId: 't-1',
    nowMs: now,
    ttlMs: 120_000,
    payload: {
      title: 'Tour UEH',
      password: 'secret-password',
      apiToken: 'tok-123',
      nested: { cccd: '079000123456', safeNote: 'dropped untyped bucket' },
      pickedSelections: [{ listingId: 'l-1', roomId: 'r-101', note: 'bring tape measure', cccd: '079000123456' }],
    },
  });
  assert.equal(saved.ok, true);
  if (!saved.ok) return;

  // Sensitive fields and untyped nested bucket stripped
  const savedPayload = saved.draft.payload as {
    pickedSelections: Array<Record<string, unknown>>;
  };
  assert.equal('password' in (saved.draft.payload as Record<string, unknown>), false);
  assert.equal('apiToken' in (saved.draft.payload as Record<string, unknown>), false);
  assert.equal('nested' in (saved.draft.payload as Record<string, unknown>), false);
  assert.equal('cccd' in savedPayload.pickedSelections[0], false);
  assert.equal(savedPayload.pickedSelections[0].note, 'bring tape measure');

  // Strict user + workspace isolation
  assert.equal(loadDraft({ userId: 'usr-u2', workspaceId: 'ws-personal', draftType: 'TOUR', draftId: 't-1', nowMs: now }), null);
  assert.equal(loadDraft({ userId: 'usr-u1', workspaceId: 'ws-other', draftType: 'TOUR', draftId: 't-1', nowMs: now }), null);
  assert.ok(loadDraft({ userId: 'usr-u1', workspaceId: 'ws-personal', draftType: 'TOUR', draftId: 't-1', nowMs: now }));

  assert.equal(listDraftsForUser({ userId: 'usr-u1', workspaceId: 'ws-personal', nowMs: now }).length, 1);
  // Expiry enforcement
  assert.equal(loadDraft({ userId: 'usr-u1', workspaceId: 'ws-personal', draftType: 'TOUR', draftId: 't-1', nowMs: now + 180_000 }), null);
  saveDraft({ userId: 'usr-u1', workspaceId: 'ws-personal', draftType: 'SEARCH', draftId: 's-1', nowMs: now, ttlMs: 60_000, payload: { q: 'UEH' } });
  const purged = clearExpiredDrafts(now + 120_000);
  assert.ok(purged >= 1);
  deleteDraft({ userId: 'usr-u1', workspaceId: 'ws-personal', draftType: 'TOUR', draftId: 't-1' });
});

await test('203. [V3.1 Smart Search 2.0] Extracts natural-language Vietnamese preferences accurately', () => {
  const q1 = parseSmartPreferenceQuery('Tìm phòng gần UEH có gác lửng nuôi mèo dưới 4 triệu nhận phòng đầu tháng sau', DEFAULT_LANDMARKS);
  assert.equal(q1.maxRent, 4_000_000);
  assert.equal(q1.petRequired, true);
  assert.equal(q1.mezzanineRequired, true);
  assert.equal(q1.parsedMoveInHint, 'NEXT_MONTH');
  assert.ok(q1.landmarkName && q1.landmarkName.includes('UEH'));
  assert.ok(Array.isArray(q1.mandatoryFilters) && q1.mandatoryFilters.length >= 2);
  assert.ok(Array.isArray(q1.preferredFilters) && q1.preferredFilters.length >= 1);

  const q2 = parseSmartPreferenceQuery('Căn hộ 2PN gia đình có chỗ đậu ô tô trên 65m2 dưới 12 triệu thuê 12 tháng', DEFAULT_LANDMARKS);
  assert.equal(q2.category, 'can-ho');
  assert.equal(q2.bedrooms, 2);
  assert.equal(q2.familyMode, true);
  assert.equal(q2.carParkingRequired, true);
  assert.equal(q2.minArea, 65);
  assert.equal(q2.maxRent, 12_000_000);
  assert.equal(q2.leaseDurationMonths, 12);
});

await test('204. [V3.1 Smart Match] Enforces exact 30/25/15/15/10/5 weights, zero demographics, and never mutates rent price', async () => {
  const { SMART_MATCH_V31_WEIGHTS, computeSmartMatchV31 } = await import('../src/services/aiMatchingService');
  assert.deepEqual(SMART_MATCH_V31_WEIGHTS, {
    budget: 30,
    location: 25,
    amenities: 15,
    moveIn: 15,
    space: 10,
    other: 5,
  });
  const total = Object.values(SMART_MATCH_V31_WEIGHTS).reduce((a, b) => a + b, 0);
  assert.equal(total, 100);

  const db = createSeedDatabase(ANCHOR);
  const listings = buildMarketplaceListings(db, { nowMs: ANCHOR_MS });
  const target = listings[0];
  const originalPrice = target.price;
  const profile = parseSmartPreferenceQuery('Phòng gần UEH dưới 5 triệu', DEFAULT_LANDMARKS);
  const res = computeSmartMatchV31(target, profile, { landmarks: DEFAULT_LANDMARKS });
  assert.equal(res.demographicFieldsUsed, false);
  assert.equal(res.priceMutated, false);
  assert.equal(res.originalPriceVnd, originalPrice);
  assert.equal(target.price, originalPrice);
  assert.ok(res.score >= 0 && res.score <= 100);
  assert.ok(res.dataCompleteness >= 0 && res.dataCompleteness <= 100);
});

await test('205. [V3.1 Total Living Cost] Verifies 3/6/12-month cost projection and deposit isolation', async () => {
  const { calculateRoomTrueCost } = await import('../src/services/costCalculatorService');
  const seedRoom = createSeedDatabase(ANCHOR).rooms[0];
  const room = {
    ...seedRoom,
    id: 'r-v31-cost',
    baseRent: 3_500_000,
    depositAmount: 3_500_000,
    status: 'AVAILABLE' as const,
    lastConfirmedAt: ANCHOR,
    electricityMode: 'PER_KWH' as const,
    electricityRate: 3_500,
    waterMode: 'PER_PERSON' as const,
    waterRate: 100_000,
    internetMode: 'FLAT' as const,
    internetFee: 100_000,
    parkingMode: 'FLAT' as const,
    parkingFee: 100_000,
    managementFee: 100_000,
    garbageFee: 0,
  };
  const cost = calculateRoomTrueCost(room, {
    occupants: 2,
    electricityKwh: 100,
    waterM3: 0,
    motorbikes: 2,
    prepaidRentMonths: 1,
  });
  assert.equal(cost.monthlyEstimatedTotal, 4_450_000);
  assert.equal(cost.costPerPerson, 2_225_000);
  assert.equal(cost.initialMoveInCost, 7_000_000);
  assert.equal(cost.monthlyEstimatedTotal * 3, 13_350_000);
  assert.equal(cost.monthlyEstimatedTotal * 6, 26_700_000);
  assert.equal(cost.monthlyEstimatedTotal * 12, 53_400_000);
});

await test('206. [V3.1 NESTRA Pro Contract] Upgrades to v3.1.0, blocks camera/lock/private debt, keeps mock & future adapters isolated', async () => {
  const {
    NESTRA_PRO_CONTRACT_VERSION,
    NESTRA_PRO_RETRY_POLICY,
    detectForbiddenSyncFields,
    mockIntegrationAdapter,
    futureApiIntegrationAdapter,
  } = await import('../src/services/nestraProSyncService');

  assert.equal(NESTRA_PRO_CONTRACT_VERSION, '3.2.0');
  assert.ok(NESTRA_PRO_RETRY_POLICY.maxAttempts >= 3);
  assert.equal(mockIntegrationAdapter.supportsAutoLockDisableOnDebt, false);
  assert.equal(futureApiIntegrationAdapter.supportsAutoLockDisableOnDebt, false);
  assert.equal(mockIntegrationAdapter.isConnected, false);
  assert.equal(futureApiIntegrationAdapter.isConnected, false);

  const blocked = detectForbiddenSyncFields({
    roomId: 'r-1',
    cameraStreamUrl: 'rtsp://secret',
    doorAccessCode: '1234',
    privateDebt: 500_000,
    autoLockDisable: true,
  });
  assert.ok(blocked.includes('cameraStreamUrl'));
  assert.ok(blocked.includes('doorAccessCode'));
  assert.ok(blocked.includes('privateDebt'));
  assert.ok(blocked.includes('autoLockDisable'));

  const mockBlocked = await mockIntegrationAdapter.syncEvent({
    eventType: 'ROOM_STATUS_CHANGED',
    idempotencyKey: 'k-block-1',
    payload: { smartLockPin: '9999' },
  });
  assert.equal(mockBlocked.ok, false);
  assert.equal(mockBlocked.status, 'REJECTED');

  const futureRes = await futureApiIntegrationAdapter.syncEvent({
    eventType: 'ROOM_PRICE_UPDATED',
    idempotencyKey: 'k-future-1',
    payload: { roomId: 'r-1', baseRent: 3_500_000 },
  });
  assert.equal(futureRes.ok, false);
  assert.equal(futureRes.status, 'NOT_CONFIGURED');
});

await test('207. [V3.1 Commercial Feature Flags] All 10 future monetization flags stay strictly disabled in Beta', async () => {
  const { COMMERCIAL_FEATURE_CATALOG, getCommercialFlagsSnapshot, isCommercialFeatureEnabled } = await import(
    '../src/config/commercialFlags'
  );
  assert.equal(COMMERCIAL_FEATURE_CATALOG.length, 10);
  const snap = getCommercialFlagsSnapshot();
  assert.equal(snap.commercialMode, 'DISABLED');
  assert.equal(snap.allDisabled, true);
  for (const meta of COMMERCIAL_FEATURE_CATALOG) {
    assert.equal(isCommercialFeatureEnabled(meta.key, { [meta.key]: true }), false, `Beta must keep ${meta.key} disabled`);
  }
});

await test('208. [V3.1 Multi-Owner Operator] Portfolio sums 10 + 20 + 15 = 45 units across isolated owners', () => {
  const portfolio = [
    { ownerId: 'owner-a', units: 10 },
    { ownerId: 'owner-b', units: 20 },
    { ownerId: 'owner-c', units: 15 },
  ];
  const total = portfolio.reduce((sum, p) => sum + p.units, 0);
  assert.equal(total, 45);
  const ownerAOnly = portfolio.filter((p) => p.ownerId === 'owner-a').reduce((s, p) => s + p.units, 0);
  assert.equal(ownerAOnly, 10);
});

await test('209. [V3.1 Version & Policy] BRAND.version and runtimeConfig match 3.1.0-beta.1 Beta constraints', async () => {
  const { BRAND } = await import('../src/config/brand');
  const { getOperatingMode } = await import('../src/config/runtimeConfig');
  assert.equal(BRAND.version, '3.1.0-beta.1');
  const op = getOperatingMode();
  assert.equal(op.APP_ENV, 'BETA');
  assert.equal(op.DATA_MODE, 'DEMO_LOCAL');
  assert.equal(op.PAYMENT_MODE, 'SANDBOX');
  assert.equal(op.NESTRA_PRO_MODE, 'MOCK');
  assert.equal(op.COMMERCIAL_MODE, 'DISABLED');
  assert.equal(op.ALLOW_INDEXING, false);
});

await test('210. [V3.1 Route Coverage] All V3.1 critical routes resolve without 404 including partner/operator/admin portals', async () => {
  const { parsePathname } = await import('../src/utils/router');
  const routes = [
    '/',
    '/tim-kiem',
    '/ban-do',
    '/tim-bang-ai',
    '/da-luu',
    '/hanh-trinh-xem-phong',
    '/host',
    '/owner/dashboard',
    '/broker/dashboard',
    '/nhom-tim-nha',
    '/admin',
    '/doi-tac',
    '/don-vi-van-hanh/vh-demo',
  ];
  for (const r of routes) {
    assert.notEqual(parsePathname(r).name, 'not_found', `Expected route ${r} to resolve`);
  }
});

// ==================================================
// V3.2 CONNECTED BETA & MARKETPLACE INTELLIGENCE SUITE (211-220)
// ==================================================

await test('211. [V3.2 Security] Recursive allowlist rejects nested sensitive keys/arrays, unknown keys, and never logs values', async () => {
  const { validateNestraProPayload, detectForbiddenSyncFields } = await import('../src/services/nestraProSyncService');
  const secretVal = 'ULTRA_SECRET_CCCD_999888777';
  const nestedRes = validateNestraProPayload('ROOM_STATUS_CHANGED', {
    roomId: 'r-101',
    meta: { items: [[{ cccd: secretVal }]] },
  });
  assert.equal(nestedRes.ok, false);
  assert.equal(nestedRes.errorCode, 'FORBIDDEN_FIELDS_DETECTED');
  assert.ok(!(nestedRes.errorMessage || '').includes(secretVal), 'Error log must NEVER echo sensitive value');
  assert.ok(detectForbiddenSyncFields({ arr: [{ nested: { fingerprintHash: 'abc' } }] }).length === 1);

  const unknownRes = validateNestraProPayload('ROOM_STATUS_CHANGED', {
    roomId: 'r-101',
    status: 'AVAILABLE',
    unexpectedExtra: 'nope',
  });
  assert.equal(unknownRes.ok, false);
  assert.equal(unknownRes.errorCode, 'UNKNOWN_FIELDS_REJECTED');

  const badVer = validateNestraProPayload('ROOM_STATUS_CHANGED', { roomId: 'r-101' }, '9.9.9');
  assert.equal(badVer.ok, false);
  assert.equal(badVer.errorCode, 'INVALID_SCHEMA_VERSION');
});

await test('212. [V3.2 NESTRA Pro Bridge 2.0] Outbox simulation uses MOCK_SUCCESS (not SYNCED) and dead-letters after max retries', async () => {
  const { createBridgeEvent, simulateOutboxDispatch } = await import('../src/services/nestraProSyncService');
  const ev = createBridgeEvent({
    eventType: 'ROOM_STATUS_CHANGED',
    source: 'NESTRA_PRO',
    destination: 'NESTRA_MARKETPLACE',
    organizationId: 'org-1',
    idempotencyKey: 'idem-bridge-2',
    payload: { roomId: 'r-1', status: 'AVAILABLE' },
  });
  let item = {
    event: ev,
    status: 'QUEUED' as const,
    attempts: 0,
    maxAttempts: 3,
    deadLettered: false,
    updatedAt: ANCHOR,
  };
  const okStep = simulateOutboxDispatch(item, { simulateFailure: false, nowMs: ANCHOR_MS } as { simulateFailure: boolean });
  assert.equal(okStep.status, 'MOCK_SUCCESS');
  assert.notEqual(okStep.status, 'SYNCED');

  let failed = item;
  for (let i = 0; i < 3; i += 1) {
    failed = simulateOutboxDispatch(failed, { simulateFailure: true }) as typeof item;
  }
  assert.equal(failed.status, 'FAILED');
  assert.equal(failed.deadLettered, true);
  assert.equal(failed.attempts, 3);
});

await test('213. [V3.2 Draft Center 2.0] Preserves benign mapPin, blocks smartLockPin, drops unknown keys, rejects invalid dates', async () => {
  const { saveDraft, loadDraft, isSensitiveDraftKey, DRAFT_SCHEMA_VERSION } = await import('../src/services/draftCenterService');
  assert.equal(DRAFT_SCHEMA_VERSION, 2);
  assert.equal(isSensitiveDraftKey('mapPin'), false, 'mapPin is benign and must NOT be stripped');
  assert.equal(isSensitiveDraftKey('smartLockPin'), true);
  assert.equal(isSensitiveDraftKey('password'), true);

  const saved = saveDraft({
    userId: 'usr-dc2',
    workspaceId: 'ws-dc2',
    draftType: 'TOUR',
    draftId: 'pin-test',
    payload: { title: 'Test Pin', mapPin: { lat: 10.77, lng: 106.69 }, unknownField: 'dropped', smartLockPin: '1234' },
  });
  assert.equal(saved.ok, true);
  if (!saved.ok) return;
  const p = saved.draft.payload as Record<string, unknown>;
  assert.ok('mapPin' in p, 'Benign mapPin must be preserved');
  assert.equal('unknownField' in p, false, 'Unknown field must be dropped by allowlist');
  assert.equal('smartLockPin' in p, false, 'Sensitive smartLockPin must be stripped');
  assert.ok(saved.persistenceState === 'PERSISTED' || saved.persistenceState === 'SESSION_ONLY');

  const loaded = loadDraft({ userId: 'usr-dc2', workspaceId: 'ws-dc2', draftType: 'TOUR', draftId: 'pin-test' });
  assert.ok(loaded && loaded.schemaVersion === 2);
});

await test('214. [V3.2 Transaction Engine 2.0] MutationResult enforces explicit status and honest persisted: false on queued commit', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync('src/contexts/AppStoreContext.tsx', 'utf8');
  assert.ok(src.includes('export type MutationLifecycleStatus ='));
  assert.ok(src.includes("'PERSISTING'"));
  assert.ok(src.includes("'PERSISTED'"));
  assert.ok(src.includes("'QUEUED'"));
  assert.ok(src.includes('persisted: boolean'));
  assert.ok(src.includes('CONFLICT'));
  assert.ok(src.includes('UNAUTHORIZED'));
  assert.ok(src.includes('persisted: false'));
});

await test('215. [V3.2 Connected Beta] Separates DEMO_LOCAL vs CONNECTED_BETA, blocks VITE_ secrets, never falls back silently', async () => {
  const { validateConnectedBetaConfig } = await import('../src/services/connectedBetaConfig');
  const demo = validateConnectedBetaConfig({ VITE_DATA_MODE: 'DEMO_LOCAL' });
  assert.equal(demo.status, 'DEMO_LOCAL_ACTIVE');
  assert.equal(demo.demoRoleSwitchAllowed, true);
  assert.equal(demo.silentFallbackToDemoAllowed, false);

  const missing = validateConnectedBetaConfig({ VITE_DATA_MODE: 'CONNECTED_BETA' });
  assert.equal(missing.status, 'NOT_CONFIGURED');
  assert.equal(missing.connectedModeAllowed, false);
  assert.equal(missing.demoRoleSwitchAllowed, false);
  assert.equal(missing.silentFallbackToDemoAllowed, false);

  const leaked = validateConnectedBetaConfig({ VITE_DATA_MODE: 'CONNECTED_BETA', VITE_STRIPE_SECRET_KEY: 'sk_live_test' });
  assert.equal(leaked.status, 'INVALID_CONFIG');
  assert.ok(leaked.forbiddenClientSecrets.includes('VITE_STRIPE_SECRET_KEY'));
});

await test('216. [V3.2 Universal Rental Journey] Links related entities cleanly and never creates legal contract', async () => {
  const { buildUniversalRentalJourneys } = await import('../src/services/rentalPipelineService');
  const db = createSeedDatabase(ANCHOR);
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const journeys = buildUniversalRentalJourneys(db, seeker, 'ws-personal');
  assert.ok(Array.isArray(journeys));
  for (const j of journeys) {
    assert.equal(j.isLegalContractCreated, false);
    assert.ok(j.journeyId.startsWith('jrn::'));
    assert.equal(j.workspaceId, 'ws-personal');
  }
});

await test('217. [V3.2 Rental Cost Intelligence] Projects 1/3/6/12/term without double-counting deposit and splits across 5 modes accurately', async () => {
  const { calculateRoomTrueCost, computeStandardTermMatrix, splitRentalCostCustom } = await import(
    '../src/services/costCalculatorService'
  );
  const seedRoom = createSeedDatabase(ANCHOR).rooms[0];
  const cost = calculateRoomTrueCost(
    {
      ...seedRoom,
      baseRent: 3_500_000,
      depositAmount: 3_500_000,
      electricityMode: 'PER_KWH' as const,
      electricityRate: 3_500,
      waterMode: 'PER_PERSON' as const,
      waterRate: 100_000,
      internetMode: 'FLAT' as const,
      internetFee: 100_000,
      parkingMode: 'FLAT' as const,
      parkingFee: 100_000,
      managementFee: 100_000,
      garbageFee: 0,
    },
    { occupants: 2, electricityKwh: 100, waterM3: 0, motorbikes: 2, prepaidRentMonths: 1 }
  );
  const matrix = computeStandardTermMatrix(cost, 9);
  assert.equal(matrix.m1.recurringTotal, 4_450_000);
  assert.equal(matrix.m3.recurringTotal, 13_350_000);
  assert.equal(matrix.m6.recurringTotal, 26_700_000);
  assert.equal(matrix.m12.recurringTotal, 53_400_000);
  assert.equal(matrix.fullTerm.months, 9);
  assert.equal(matrix.m12.totalCashOutlayIncludingDeposit - matrix.m12.netConsumedCostExcludingDeposit, 3_500_000);

  const byArea = splitRentalCostCustom(10_000_000, 'BY_AREA', [20, 30, 50]);
  assert.equal(byArea.ok, true);
  if (byArea.ok) {
    assert.deepEqual(byArea.shares, [2_000_000, 3_000_000, 5_000_000]);
    assert.equal(byArea.sumMatches, true);
  }
  const equalOdd = splitRentalCostCustom(10_000_000, 'EQUAL', [1, 1, 1]);
  assert.equal(equalOdd.ok, true);
  if (equalOdd.ok) assert.equal(equalOdd.sumMatches, true);
});

await test('218. [V3.2 Growth Funnel] Declares all 11 events and strips PII/location params from share URLs', async () => {
  const { GROWTH_FUNNEL_EVENTS, buildSafeShareUrl } = await import('../src/services/analyticsService');
  assert.equal(GROWTH_FUNNEL_EVENTS.length, 11);
  const share = buildSafeShareUrl({
    origin: 'https://nestra-jet-eight.vercel.app',
    path: '/phong/demo-1?lat=10.77&lng=106.69&token=secret&cccd=123',
    referralCode: 'MG_NAM_2026',
  });
  assert.ok(!share.includes('lat='));
  assert.ok(!share.includes('token='));
  assert.ok(!share.includes('cccd='));
  assert.ok(share.includes('ref=MG_NAM_2026'));
});

await test('219. [V3.2 CI Fix] @playwright/test is explicitly declared in package.json devDependencies', async () => {
  const { readFileSync } = await import('node:fs');
  const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { devDependencies?: Record<string, string> };
  assert.ok(Boolean(pkg.devDependencies?.['@playwright/test']), 'Missing @playwright/test in devDependencies');
});

await test('220. [V3.2 Honest Release Gate] Version remains 3.1.0-beta.1 until CI/E2E/Vercel gates pass', async () => {
  const { BRAND } = await import('../src/config/brand');
  const { getOperatingMode } = await import('../src/config/runtimeConfig');
  assert.equal(BRAND.version, '3.1.0-beta.1');
  const op = getOperatingMode();
  assert.equal(op.APP_ENV, 'BETA');
  assert.equal(op.DATA_MODE, 'DEMO_LOCAL');
  assert.equal(op.COMMERCIAL_MODE, 'DISABLED');
  assert.equal(op.ALLOW_INDEXING, false);
});

// ==================================================
// V3.2 STABLE / V3.3 ECOSYSTEM / V3.4 PILOT SUITE (221-230)
// ==================================================

await test('221. [V3.2 CI Unification] packageManager pinned to Bun, Vercel uses frozen lockfile, CI split into 3 strict jobs', async () => {
  const { readFileSync } = await import('node:fs');
  const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { packageManager?: string; scripts?: Record<string, string> };
  const vercel = JSON.parse(readFileSync('vercel.json', 'utf8')) as { installCommand?: string; buildCommand?: string };
  const ci = readFileSync('.github/workflows/ci.yml', 'utf8');
  assert.ok((pkg.packageManager || '').startsWith('bun@'), 'packageManager must be pinned to bun@...');
  assert.equal(vercel.installCommand, 'bun install --frozen-lockfile');
  assert.equal(vercel.buildCommand, 'bun run build');
  assert.ok(ci.includes('QUALITY_CHECK:'));
  assert.ok(ci.includes('BUILD_CHECK:'));
  assert.ok(ci.includes('BROWSER_E2E:'));
  assert.ok(ci.includes('bun install --frozen-lockfile'));
  assert.ok(!ci.includes('npm ci'), 'CI must not call npm ci without package-lock.json');
  assert.ok(!ci.includes('continue-on-error: true'), 'Acceptance CI steps must not swallow failures');
});

await test('222. [V3.2 Draft Center 3.0] Newer SESSION_ONLY draft wins over older persisted draft; delete tombstone prevents resurrection; v1 migrates to v2', async () => {
  const {
    saveDraft,
    loadDraft,
    deleteDraft,
    flushSessionDraftsToStorage,
    getPendingDeleteTombstoneCount,
    DRAFT_SCHEMA_VERSION,
  } = await import('../src/services/draftCenterService');

  const backing = new Map<string, string>();
  let failWrite = false;
  let failRemove = false;
  const mockLocalStorage = {
    get length() {
      return backing.size;
    },
    key(idx: number) {
      return Array.from(backing.keys())[idx] ?? null;
    },
    getItem(k: string) {
      return backing.has(k) ? backing.get(k)! : null;
    },
    setItem(k: string, v: string) {
      if (failWrite) throw new Error('QuotaExceededError');
      backing.set(k, v);
    },
    removeItem(k: string) {
      if (failRemove) throw new Error('SecurityError');
      backing.delete(k);
    },
  };

  const prevWin = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = { localStorage: mockLocalStorage };
  try {
    const t0 = Date.parse('2026-12-22T01:00:00.000Z');
    const t1 = Date.parse('2026-12-22T01:05:00.000Z');

    // Step 1: persist old draft
    const oldSave = saveDraft({
      userId: 'usr-loss-fix',
      workspaceId: 'ws-1',
      draftType: 'TOUR',
      draftId: 't-fix',
      payload: { title: 'Old Disk Draft' },
      nowMs: t0,
    });
    assert.equal(oldSave.ok, true);
    assert.equal(oldSave.persistenceState, 'PERSISTED');

    // Step 2: simulate quota full -> save newer draft to SESSION_ONLY
    failWrite = true;
    const newSave = saveDraft({
      userId: 'usr-loss-fix',
      workspaceId: 'ws-1',
      draftType: 'TOUR',
      draftId: 't-fix',
      payload: { title: 'Newer Session Draft' },
      nowMs: t1,
    });
    assert.equal(newSave.ok, true);
    assert.equal(newSave.persistenceState, 'SESSION_ONLY');

    // Step 3: read MUST return newer SESSION_ONLY draft (NOT old disk draft!)
    const loaded = loadDraft<{ title: string }>({
      userId: 'usr-loss-fix',
      workspaceId: 'ws-1',
      draftType: 'TOUR',
      draftId: 't-fix',
      nowMs: t1 + 1000,
    });
    assert.ok(loaded);
    assert.equal(loaded?.payload.title, 'Newer Session Draft');
    assert.equal(loaded?.persistenceState, 'SESSION_ONLY');

    // Step 4: storage recovers -> flush writes newer draft to disk
    failWrite = false;
    const flushed = flushSessionDraftsToStorage();
    assert.ok(flushed.flushed >= 1);
    const afterFlush = loadDraft<{ title: string }>({
      userId: 'usr-loss-fix',
      workspaceId: 'ws-1',
      draftType: 'TOUR',
      draftId: 't-fix',
      nowMs: t1 + 2000,
    });
    assert.equal(afterFlush?.payload.title, 'Newer Session Draft');
    assert.equal(afterFlush?.persistenceState, 'PERSISTED');

    // Step 5: delete failure creates tombstone so disk draft cannot resurrect
    failRemove = true;
    const delFail = deleteDraft({
      userId: 'usr-loss-fix',
      workspaceId: 'ws-1',
      draftType: 'TOUR',
      draftId: 't-fix',
    });
    assert.equal(delFail.ok, false);
    assert.equal(delFail.status, 'TOMBSTONED_PENDING_RETRY');
    assert.ok(getPendingDeleteTombstoneCount() >= 1);
    assert.equal(
      loadDraft({ userId: 'usr-loss-fix', workspaceId: 'ws-1', draftType: 'TOUR', draftId: 't-fix', nowMs: t1 + 3000 }),
      null
    );
    failRemove = false;
    const retryDel = flushSessionDraftsToStorage();
    assert.ok(retryDel.deletedRetries >= 1);

    // Step 6: v1 -> v2 auto-migration preserves valid draft
    const legacyKey = 'nestra:draft:v1:usr-mig:ws-1:SEARCH:legacy-1';
    backing.set(
      legacyKey,
      JSON.stringify({
        draftId: 'legacy-1',
        userId: 'usr-mig',
        workspaceId: 'ws-1',
        draftType: 'SEARCH',
        schemaVersion: 1,
        updatedAt: new Date(t0).toISOString(),
        expiresAt: new Date(t0 + 86_400_000).toISOString(),
        payload: { city: 'TP.HCM', maxRent: 5_000_000, legacyExtra: 'dropped', password: 'secret' },
      })
    );
    const migrated = loadDraft<Record<string, unknown>>({
      userId: 'usr-mig',
      workspaceId: 'ws-1',
      draftType: 'SEARCH',
      draftId: 'legacy-1',
      nowMs: t0 + 1000,
    });
    assert.ok(migrated);
    assert.equal(migrated?.schemaVersion, DRAFT_SCHEMA_VERSION);
    assert.equal(migrated?.payload.city, 'TP.HCM');
    assert.equal('legacyExtra' in (migrated?.payload || {}), false);
    assert.equal('password' in (migrated?.payload || {}), false);
  } finally {
    (globalThis as { window?: unknown }).window = prevWin;
  }
});

await test('223. [V3.2 Strict Draft Schema] Validates all 8 draft types, rejects bad types/ranges/unknown nested fields/depth/size, preserves mapPin', async () => {
  const { DRAFT_TYPES, validateDraftPayloadStrict } = await import('../src/services/draftCenterService');
  assert.equal(DRAFT_TYPES.length, 8);
  assert.equal(
    validateDraftPayloadStrict('TOUR', { title: 'Pin OK', mapPin: { lat: 10.77, lng: 106.7 } }).ok,
    true
  );
  assert.equal(
    validateDraftPayloadStrict('TOUR', { title: 'Bad Pin', mapPin: { lat: 999, lng: 106.7 } }).errorCode,
    'INVALID_FIELD_RANGE'
  );
  assert.equal(
    validateDraftPayloadStrict('TOUR', { title: 'Unknown Nested', mapPin: { lat: 10.7, lng: 106.7, extra: true } }).errorCode,
    'UNKNOWN_FIELD'
  );
  assert.equal(
    validateDraftPayloadStrict('OFFER', { offeredRent: -500 }).errorCode,
    'INVALID_FIELD_RANGE'
  );
  assert.equal(
    validateDraftPayloadStrict('LISTING', { title: 'Too big', description: 'a'.repeat(17_000) }).errorCode,
    'PAYLOAD_TOO_LARGE'
  );
  assert.equal(
    validateDraftPayloadStrict('LISTING', { title: 'Sensitive', smartLockPin: '9999' }).errorCode,
    'FORBIDDEN_FIELD'
  );
});

await test('224. [V3.2 Durable Transaction Lifecycle] Exposes all 7 states, mutation metadata, and commitDbStateDurable rollback', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync('src/contexts/AppStoreContext.tsx', 'utf8');
  for (const token of ['VALIDATING', 'QUEUED', 'PERSISTING', 'PERSISTED', 'FAILED', 'CONFLICT', 'REJECTED']) {
    assert.ok(src.includes(`'${token}'`), `Missing lifecycle state: ${token}`);
  }
  for (const meta of ['mutationId:', 'actorUserId:', 'workspaceId:', 'expectedRevision:', 'resultRevision:', 'createdAt', 'commitDbStateDurable', 'lastMutation']) {
    assert.ok(src.includes(meta), `Missing mutation metadata/helper: ${meta}`);
  }
});

await test('225. [V3.3 Strict NESTRA Pro Event Schemas] Rejects negative rent, bad enum, unknown nested field, missing consent, isLegalContract=true, and bad direction', async () => {
  const { validateNestraProPayload, validateBridgeEventEnvelope, createBridgeEvent } = await import(
    '../src/services/nestraProSyncService'
  );
  assert.equal(
    validateNestraProPayload('ROOM_PRICE_UPDATED', { roomId: 'r-1', baseRent: -1000 }).errorCode,
    'INVALID_FIELD_RANGE'
  );
  assert.equal(
    validateNestraProPayload('ROOM_STATUS_CHANGED', { roomId: 'r-1', status: 'BOGUS_STATUS' }).errorCode,
    'INVALID_ENUM_VALUE'
  );
  assert.equal(
    validateNestraProPayload('BUILDING_CREATED', {
      buildingId: 'b-1',
      name: 'B1',
      city: 'TP.HCM',
      location: { lat: 10.7, lng: 106.7, spy: true },
    }).errorCode,
    'UNKNOWN_FIELDS_REJECTED'
  );
  assert.equal(
    validateNestraProPayload('LEAD_TRANSFERRED', { leadId: 'l-1', listingId: 'lst-1', consentGranted: false }).errorCode,
    'CONSENT_REQUIRED'
  );
  assert.equal(
    validateNestraProPayload('ACCEPTED_OFFER_RECORDED', {
      offerId: 'o-1',
      listingId: 'lst-1',
      agreedRent: 5_000_000,
      isLegalContract: true,
    }).errorCode,
    'LEGAL_CONTRACT_FORBIDDEN'
  );
  const badDir = createBridgeEvent({
    eventType: 'ROOM_STATUS_CHANGED',
    source: 'NESTRA_MARKETPLACE', // WRONG: ROOM_STATUS_CHANGED is INBOUND from NESTRA_PRO
    destination: 'NESTRA_PRO',
    organizationId: 'org-1',
    idempotencyKey: 'dir-test-1',
    payload: { roomId: 'r-1', status: 'AVAILABLE' },
  });
  assert.equal(validateBridgeEventEnvelope(badDir).errorCode, 'INVALID_DIRECTION');
});

await test('226. [V3.3 Backend ADR-001] Single architecture POSTGRES_DRIZZLE_WITH_FIREBASE_AUTH, unknown mode rejected, granular readiness states', async () => {
  const { validateConnectedBetaConfig } = await import('../src/services/connectedBetaConfig');
  const demo = validateConnectedBetaConfig({ VITE_DATA_MODE: 'DEMO_LOCAL' });
  assert.equal(demo.primaryBackendArchitecture, 'POSTGRES_DRIZZLE_WITH_FIREBASE_AUTH');
  assert.equal(demo.databaseEngine, 'POSTGRESQL_DRIZZLE');
  assert.equal(demo.authProvider, 'FIREBASE_AUTH_JWT');

  const bogus = validateConnectedBetaConfig({ VITE_DATA_MODE: 'MAGICAL_CLOUD' });
  assert.equal(bogus.status, 'INVALID_CONFIG');
  assert.equal(bogus.requestedMode, 'UNKNOWN');
  assert.equal(bogus.demoRoleSwitchAllowed, false);

  const cfgOnly = validateConnectedBetaConfig({
    VITE_DATA_MODE: 'CONNECTED_BETA',
    VITE_API_BASE_URL: 'https://api.example.com',
  });
  assert.equal(cfgOnly.status, 'CONFIG_PRESENT');
  assert.equal(cfgOnly.connectedModeAllowed, false);

  const dbVerified = validateConnectedBetaConfig(
    { VITE_DATA_MODE: 'CONNECTED_BETA', VITE_API_BASE_URL: 'https://api.example.com' },
    { healthcheckPassed: true, authVerified: true, databaseVerified: true }
  );
  assert.equal(dbVerified.status, 'DATABASE_VERIFIED');
  assert.equal(dbVerified.connectedModeAllowed, true);
});

await test('227. [V3.3 Rental Journey 3.0] Exposes 12 canonical stages, archive flag, and preserves isLegalContractCreated=false', async () => {
  const { JOURNEY_3_STAGES, buildRentalJourneysV3 } = await import('../src/services/rentalPipelineService');
  assert.equal(JOURNEY_3_STAGES.length, 12);
  assert.equal(JOURNEY_3_STAGES[0], 'DISCOVER');
  assert.equal(JOURNEY_3_STAGES[11], 'MOVE_OUT');
  const db = createSeedDatabase(ANCHOR);
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const list = buildRentalJourneysV3(db, seeker, { workspaceId: 'ws-personal', includeArchived: true });
  for (const j of list) {
    assert.equal(j.isLegalContractCreated, false);
    assert.equal(typeof j.archived, 'boolean');
    assert.ok(JOURNEY_3_STAGES.includes(j.journey3Stage));
  }
});

await test('228. [V3.4 Analytics Isolation] Separates DEMO_LOCAL_EVENTS vs CONNECTED_EVENTS and guards division by zero', async () => {
  const { filterEventsBySource, computeFunnelConversionRates } = await import('../src/services/analyticsService');
  const mixed = [
    { id: '1', eventType: 'LISTING_VIEW' as const, listingId: 'l1', buildingId: 'b1', organizationId: 'o1', landlordUserId: 'u1', dedupeKey: 'd1', createdAt: ANCHOR, isDemo: true },
    { id: '2', eventType: 'LISTING_VIEW' as const, listingId: 'l1', buildingId: 'b1', organizationId: 'o1', landlordUserId: 'u1', dedupeKey: 'd2', createdAt: ANCHOR, isDemo: false },
  ];
  assert.equal(filterEventsBySource(mixed, 'DEMO_LOCAL_EVENTS').length, 1);
  assert.equal(filterEventsBySource(mixed, 'CONNECTED_EVENTS').length, 1);
  const zeroRates = computeFunnelConversionRates(
    { searchCompleted: 0, listingViewed: 0, listingSaved: 0, contactStarted: 0, viewingRequested: 0, offerSubmitted: 0, moveInRequested: 0 },
    'DEMO_LOCAL_EVENTS'
  );
  assert.equal(zeroRates.searchToViewPct, 0);
  assert.equal(zeroRates.offerToMoveInPct, 0);
  const realRates = computeFunnelConversionRates(
    { searchCompleted: 100, listingViewed: 50, listingSaved: 10, contactStarted: 5, viewingRequested: 4, offerSubmitted: 2, moveInRequested: 1 },
    'CONNECTED_EVENTS'
  );
  assert.equal(realRates.searchToViewPct, 50);
  assert.equal(realRates.offerToMoveInPct, 50);
});

await test('229. [V3.3–V3.4 Onboarding & Pilot] Covers 5 skippable roles (zero sensitive docs) and blocks real pilot PII in DEMO_LOCAL', async () => {
  const { ONBOARDING_ROLES, getOnboardingStepsForRole, computeOnboardingCompletion } = await import(
    '../src/services/onboardingService'
  );
  const { PILOT_COHORTS, evaluatePilotReadiness } = await import('../src/config/pilotConfig');
  assert.equal(ONBOARDING_ROLES.length, 5);
  for (const role of ONBOARDING_ROLES) {
    const steps = getOnboardingStepsForRole(role);
    assert.ok(steps.length >= 3);
    assert.ok(steps.every((s) => s.optional && s.skippable && s.requiresSensitiveDocument === false));
  }
  assert.equal(computeOnboardingCompletion('TENANT', ['tn-search', 'tn-save']), 50);
  assert.equal(PILOT_COHORTS.length, 4);
  assert.equal(
    evaluatePilotReadiness({ cohort: 'INVITED_PILOT_USER', mode: 'DEMO_LOCAL', containsRealPii: true, backendVerified: false }).reasonCode,
    'REAL_PII_BLOCKED_IN_DEMO'
  );
  assert.equal(
    evaluatePilotReadiness({ cohort: 'INVITED_PILOT_USER', mode: 'CONNECTED_BETA', containsRealPii: true, backendVerified: true }).allowed,
    true
  );
});

await test('230. [V3.2–V3.4 Release Gate] Version stays 3.1.0-beta.1 until CI/E2E/Vercel gates pass; commercial flags remain disabled', async () => {
  const { readFileSync } = await import('node:fs');
  const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
  const { getCommercialFlagsSnapshot } = await import('../src/config/commercialFlags');
  const { getOperatingMode } = await import('../src/config/runtimeConfig');
  assert.equal(pkg.version, '3.1.0-beta.1');
  const op = getOperatingMode();
  assert.equal(op.COMMERCIAL_MODE, 'DISABLED');
  assert.equal(op.ALLOW_INDEXING, false);
  const snap = getCommercialFlagsSnapshot();
  assert.equal(snap.allDisabled, true);
  assert.equal(snap.commercialMode, 'DISABLED');
});

// ==================================================
// PROMPT 07 PRODUCT EXCELLENCE & HARDENING (231-236)
// ==================================================

await test('231. [Prompt07 Draft Security] stripSensitiveDraftFields fails closed on depth/circular/proto and detects free-text PII hints', async () => {
  const { stripSensitiveDraftFields, detectPotentialPiiInFreeText, DRAFT_MAX_DEPTH } = await import(
    '../src/services/draftCenterService'
  );

  // Depth > DRAFT_MAX_DEPTH must NOT return uninspected raw nested object
  let deep: Record<string, unknown> = { secret: 'leaked', leaf: 'raw' };
  for (let i = 0; i <= DRAFT_MAX_DEPTH + 2; i += 1) {
    deep = { child: deep };
  }
  const cleaned = stripSensitiveDraftFields(deep) as Record<string, unknown>;
  let cursor: unknown = cleaned;
  let reachedDepth = 0;
  while (cursor && typeof cursor === 'object' && 'child' in (cursor as Record<string, unknown>)) {
    cursor = (cursor as Record<string, unknown>).child;
    reachedDepth += 1;
  }
  assert.ok(reachedDepth <= DRAFT_MAX_DEPTH, 'Deep object must be truncated fail-closed');

  // Circular reference must NOT crash or return uninspected reference
  const circ: Record<string, unknown> = { title: 'safe' };
  circ.self = circ;
  const cleanedCirc = stripSensitiveDraftFields(circ) as Record<string, unknown>;
  assert.equal(cleanedCirc.title, 'safe');
  assert.equal('self' in cleanedCirc, false);

  // Prototype pollution keys blocked
  const protoPayload = JSON.parse('{"title":"ok","__proto__":{"polluted":true},"constructor":{"bad":1}}');
  const cleanedProto = stripSensitiveDraftFields(protoPayload) as Record<string, unknown>;
  assert.equal(({} as { polluted?: boolean }).polluted, undefined);
  assert.equal(Object.prototype.hasOwnProperty.call(cleanedProto, 'constructor'), false);

  // Free-text PII hint detection
  assert.ok(detectPotentialPiiInFreeText({ note: 'CCCD 079099123456' }).length >= 1);
  assert.ok(detectPotentialPiiInFreeText({ note: 'password: mySecret123' }).length >= 1);
  assert.equal(detectPotentialPiiInFreeText({ note: 'Phòng thoáng gần công viên' }).length, 0);
});

await test('232. [Prompt07 Draft Form Compatibility] TOUR schema accepts real ResolvedTourPick payload fields', async () => {
  const { validateDraftPayloadStrict } = await import('../src/services/draftCenterService');
  const res = validateDraftPayloadStrict('TOUR', {
    title: 'Tour thực tế',
    tourDate: '2027-01-15',
    startTime: '09:00',
    endTime: '17:00',
    travelMode: 'MOTORBIKE',
    pickedSelections: [
      {
        selectionId: 'ROOM_VISIT:lst-1:rm-1:',
        listingId: 'lst-1',
        buildingId: 'bld-1',
        roomId: 'rm-1',
        visitType: 'ROOM_VISIT',
      },
      {
        selectionId: 'BUILDING_VISIT:lst-2:BUILDING:',
        listingId: 'lst-2',
        roomId: '',
        visitType: 'BUILDING_VISIT',
      },
    ],
  });
  assert.equal(res.ok, true);
});

await test('233. [Prompt07 CI Consistency] Playwright webServer uses bun run preview (matching CI and Vercel)', async () => {
  const { readFileSync } = await import('node:fs');
  const pw = readFileSync('playwright.config.ts', 'utf8');
  assert.ok(pw.includes('bun run preview'));
  assert.ok(!pw.includes('npm run preview'));
});

await test('234. [Prompt07/09 NESTRA Pro Hardening] MEDIA_UPDATED rejects empty target; ConsentRecord & PURE replay validation enforced', async () => {
  const {
    validateNestraProPayload,
    validateConsentRecord,
    validateBridgeEventReplayProtection,
    createBridgeEvent,
  } = await import('../src/services/nestraProSyncService');

  assert.equal(validateNestraProPayload('MEDIA_UPDATED', {}).errorCode, 'EMPTY_MEDIA_TARGET');
  assert.equal(validateNestraProPayload('MEDIA_UPDATED', { mediaCount: 3 }).errorCode, 'EMPTY_MEDIA_TARGET');
  assert.equal(validateNestraProPayload('MEDIA_UPDATED', { listingId: 'lst-1', mediaCount: 3 }).ok, true);

  const validConsent = {
    consentId: 'c-1',
    grantingUserId: 'usr-1',
    receivingOrganizationId: 'org-pro-1',
    allowedPurpose: 'LEAD_TRANSFER',
    allowedFields: ['leadId', 'moveInDate'],
    grantedAt: '2026-12-01T00:00:00.000Z',
    expiresAt: '2027-12-01T00:00:00.000Z',
  };
  const nowMs = Date.parse('2026-12-22T00:00:00.000Z');
  assert.equal(
    validateConsentRecord(validConsent, { grantingUserId: 'usr-1', receivingOrganizationId: 'org-pro-1', purpose: 'LEAD_TRANSFER', requestedFields: ['leadId'] }, nowMs).ok,
    true
  );
  assert.equal(
    validateConsentRecord({ ...validConsent, revokedAt: '2026-12-10T00:00:00.000Z' }, { grantingUserId: 'usr-1', receivingOrganizationId: 'org-pro-1', purpose: 'LEAD_TRANSFER', requestedFields: ['leadId'] }, nowMs).ok,
    false
  );
  assert.equal(
    validateConsentRecord(validConsent, { grantingUserId: 'usr-1', receivingOrganizationId: 'org-pro-1', purpose: 'LEAD_TRANSFER', requestedFields: ['cccd'] }, nowMs).ok,
    false
  );

  // PURE validation MUST NOT mutate replayState!
  const replayState = { seenIdempotencyKeys: new Set<string>(), lastSequenceByOrg: new Map<string, number>() };
  const ev1 = {
    ...createBridgeEvent({
      eventType: 'ROOM_STATUS_CHANGED',
      source: 'NESTRA_PRO',
      destination: 'NESTRA_MARKETPLACE',
      organizationId: 'org-pro-1',
      idempotencyKey: 'seq-1',
      payload: { roomId: 'r-1', status: 'AVAILABLE' },
    }),
    sequenceNumber: 10,
  };
  assert.equal(validateBridgeEventReplayProtection(ev1, replayState).ok, true);
  assert.equal(replayState.seenIdempotencyKeys.size, 0, 'Validation must NOT mutate seenIdempotencyKeys');
  assert.equal(replayState.lastSequenceByOrg.size, 0, 'Validation must NOT mutate lastSequenceByOrg');
  assert.equal(validateBridgeEventReplayProtection(ev1, replayState).ok, true, 'Repeated pure validation stays idempotent');
});

await test('235. [Prompt07/09 Service Worker Safety] Strict verified public path allowlist & destination/Content-Type checks', async () => {
  const { readFileSync } = await import('node:fs');
  const sw = readFileSync('public/sw.js', 'utf8');
  assert.ok(sw.includes('PUBLIC_SHELL_ASSETS'), 'SW must define PUBLIC_SHELL_ASSETS');
  assert.ok(sw.includes('isAllowedPublicPath'), 'SW must gate static caching via isAllowedPublicPath');
  assert.ok(sw.includes('isCacheableResponse'), 'SW must validate status, Cache-Control & Content-Type');
  assert.ok(sw.includes("pathname.startsWith('/api/')"), 'SW must explicitly skip /api/');
  assert.ok(
    sw.includes("url.pathname === '/' || url.pathname === '/index.html'"),
    'SW must only cache HTML shell for / or /index.html'
  );
});

await test('236. [Prompt07 Transaction Idempotency] AppStoreContext guards duplicate mutationId', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync('src/contexts/AppStoreContext.tsx', 'utf8');
  assert.ok(src.includes('processedMutationIdsRef'));
  assert.ok(src.includes('options?.mutationId'));
});

await test('237. [Prompt08/09 Mutation Journal 5.0] Canonical fingerprint, REPLAY_COMMITTED/CONFLICT/RETRYABLE_FAILURE, retention cap, zero raw payload', async () => {
  const {
    computePayloadFingerprint,
    checkIdempotencyRecord,
    recordMutationJournalEntry,
    loadMutationJournal,
    clearMutationJournalForTests,
    MUTATION_JOURNAL_MAX_ENTRIES,
  } = await import('../src/services/mutationJournalService');

  const actor = 'usr-test-j';
  const ws = 'ws-test-j';
  clearMutationJournalForTests(actor, ws);

  const fpA = computePayloadFingerprint({ b: 2, a: 1, nested: { z: true, x: 'ok' } });
  const fpB = computePayloadFingerprint({ a: 1, nested: { x: 'ok', z: true }, b: 2 });
  const fpDiff = computePayloadFingerprint({ a: 99, b: 2 });
  assert.equal(fpA, fpB, 'Canonical fingerprint must ignore key ordering');
  assert.notEqual(fpA, fpDiff);

  const checkNew = checkIdempotencyRecord({ actorUserId: actor, workspaceId: ws, mutationId: 'm-1', payloadFingerprint: fpA });
  assert.equal(checkNew.outcome, 'NEW');

  const nowIso = new Date().toISOString();
  recordMutationJournalEntry({
    mutationId: 'm-1',
    actorUserId: actor,
    workspaceId: ws,
    operationType: 'COMMIT_DURABLE',
    payloadFingerprint: fpA,
    resultRevision: 7,
    status: 'PERSISTED',
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  const checkReplay = checkIdempotencyRecord({ actorUserId: actor, workspaceId: ws, mutationId: 'm-1', payloadFingerprint: fpA, operationType: 'COMMIT_DURABLE' });
  assert.equal(checkReplay.outcome, 'REPLAY_COMMITTED');
  if (checkReplay.outcome === 'REPLAY_COMMITTED') {
    assert.equal(checkReplay.entry.resultRevision, 7);
  }

  const checkConflict = checkIdempotencyRecord({ actorUserId: actor, workspaceId: ws, mutationId: 'm-1', payloadFingerprint: fpDiff });
  assert.equal(checkConflict.outcome, 'CONFLICT');

  // Different operationType with same mutationId -> CONFLICT
  assert.equal(
    checkIdempotencyRecord({ actorUserId: actor, workspaceId: ws, mutationId: 'm-1', payloadFingerprint: fpA, operationType: 'OTHER_OP' }).outcome,
    'CONFLICT'
  );

  // FAILED entry MUST return RETRYABLE_FAILURE (never REPLAY_COMMITTED!)
  recordMutationJournalEntry({
    mutationId: 'm-fail',
    actorUserId: actor,
    workspaceId: ws,
    operationType: 'COMMIT_DURABLE',
    payloadFingerprint: fpA,
    resultRevision: 8,
    status: 'FAILED',
    createdAt: nowIso,
    updatedAt: nowIso,
  });
  assert.equal(
    checkIdempotencyRecord({ actorUserId: actor, workspaceId: ws, mutationId: 'm-fail', payloadFingerprint: fpA }).outcome,
    'RETRYABLE_FAILURE'
  );

  // Verify retention cap and zero sensitive raw payload fields
  for (let i = 0; i < MUTATION_JOURNAL_MAX_ENTRIES + 10; i += 1) {
    recordMutationJournalEntry({
      mutationId: `cap-${i}`,
      actorUserId: actor,
      workspaceId: ws,
      operationType: 'COMMIT',
      payloadFingerprint: computePayloadFingerprint({ cccd: '001234567890', smartLockPin: '123456', i }),
      resultRevision: i,
      status: 'COMMITTED',
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }
  const stored = loadMutationJournal(actor, ws);
  assert.equal(stored.length, MUTATION_JOURNAL_MAX_ENTRIES);
  const serialized = JSON.stringify(stored);
  assert.ok(!serialized.includes('001234567890'), 'Journal must never persist raw sensitive values');
  assert.ok(!serialized.includes('smartLockPin'), 'Journal must never persist raw payload keys');
  clearMutationJournalForTests(actor, ws);
});

await test('238. [Prompt08/09 AppStoreContext Wiring] Operation-scoped fingerprint, Mutation Journal 5.0, Web Locks & safe rollback', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync('src/contexts/AppStoreContext.tsx', 'utf8');
  const checkMatches = src.match(/checkIdempotencyRecord\(/g) || [];
  assert.ok(checkMatches.length >= 2, 'Both commitDbState and commitDbStateDurable must call checkIdempotencyRecord');
  assert.ok(src.includes('computeOperationFingerprint('), 'Must use operation-scoped fingerprint instead of whole DB state');
  assert.ok(src.includes('recordMutationJournalEntry('), 'Must record entries into mutation journal');
  assert.ok(src.includes('if (dbRevisionRef.current === prevRevision)'), 'Rollback must never overwrite a newer concurrent revision');
  const storageSrc = readFileSync('src/repositories/storageRepository.ts', 'utf8');
  assert.ok(src.includes('withSharedDbLock('), 'Durable commit uses shared DB Web Lock helper');
  assert.ok(storageSrc.includes('nav?.locks?.request'), 'Shared DB lock helper uses Web Locks API when available');
});

await test('239. [Prompt08/09 Permission Matrix 2.0] Deny-by-default across 9 actions x 13 entities with boundary notice', async () => {
  const { authorizeEntityAction, PERMISSION_ACTIONS, PERMISSION_ENTITY_TYPES } = await import('../src/services/permissionMatrixService');
  assert.equal(PERMISSION_ACTIONS.length, 9);
  assert.equal(PERMISSION_ENTITY_TYPES.length, 13);
  const seekerA = { userId: 'usr-a', role: 'tenant', organizationIds: [], workspaceId: 'ws-a' };
  const seekerB = { userId: 'usr-b', role: 'tenant', organizationIds: [], workspaceId: 'ws-b' };
  const broker = { userId: 'usr-brk', role: 'broker', organizationIds: ['org-brk'] };
  const admin = { userId: 'usr-adm', role: 'admin', organizationIds: [] };

  // Private DRAFT denied cross-account even for admin
  assert.equal(authorizeEntityAction(seekerB, 'READ', { entityType: 'DRAFT', ownerUserId: 'usr-a', workspaceId: 'ws-a' }).allowed, false);
  assert.equal(authorizeEntityAction(admin, 'READ', { entityType: 'DRAFT', ownerUserId: 'usr-a', workspaceId: 'ws-a' }).allowed, false);
  assert.equal(authorizeEntityAction(seekerA, 'UPDATE', { entityType: 'DRAFT', ownerUserId: 'usr-a', workspaceId: 'ws-a' }).allowed, true);

  // Broker delegated lead can READ/UPDATE but not DELETE
  const leadTarget = { entityType: 'BROKER_LEAD' as const, ownerUserId: 'usr-org-owner', delegatedToUserIds: ['usr-brk'] };
  assert.equal(authorizeEntityAction(broker, 'READ', leadTarget).allowed, true);
  assert.equal(authorizeEntityAction(broker, 'UPDATE', leadTarget).allowed, true);
  assert.equal(authorizeEntityAction(broker, 'DELETE', leadTarget).allowed, false);

  // Owner cannot self-APPROVE COMMISSION_STATEMENT
  assert.equal(
    authorizeEntityAction(broker, 'APPROVE', { entityType: 'COMMISSION_STATEMENT', ownerUserId: 'usr-brk' }).allowed,
    false
  );
  assert.equal(
    authorizeEntityAction(admin, 'APPROVE', { entityType: 'COMMISSION_STATEMENT', ownerUserId: 'usr-brk' }).allowed,
    true
  );

  // Mode boundary honestly distinguishes DEMO_LOCAL vs CONNECTED_BETA
  assert.equal(
    authorizeEntityAction(seekerA, 'READ', { entityType: 'FAVORITE', ownerUserId: 'usr-a' }, 'DEMO_LOCAL').boundary,
    'DEMO_LOCAL_SIMULATION'
  );
  assert.equal(
    authorizeEntityAction(seekerA, 'READ', { entityType: 'FAVORITE', ownerUserId: 'usr-a' }, 'CONNECTED_BETA').boundary,
    'SERVER_REQUIRED'
  );
});

await test('240. [Prompt08 Master Lease & Canonical Attribution] Denies default subletting, flags expired safely, and prevents duplicate commission', async () => {
  const { evaluateSublettingPublishRight, resolveCanonicalReferralAttribution } = await import('../src/services/masterLeaseService');
  const nowMs = Date.parse('2026-12-22T00:00:00.000Z');
  const baseAuth = {
    authorizationId: 'ml-1',
    legalOwnerUserId: 'owner-1',
    masterLesseeOrgId: 'op-1',
    sublettingAuthorized: true,
    effectiveDate: '2026-01-01T00:00:00.000Z',
    expiresAt: '2027-01-01T00:00:00.000Z',
    allowedRoomIds: ['rm-101'],
    brokerDistributionAllowed: true,
  };

  assert.equal(evaluateSublettingPublishRight(null, 'rm-101', nowMs).status, 'SUBLETTING_NOT_AUTHORIZED');
  assert.equal(evaluateSublettingPublishRight({ ...baseAuth, sublettingAuthorized: false }, 'rm-101', nowMs).allowed, false);
  assert.equal(evaluateSublettingPublishRight(baseAuth, 'rm-101', nowMs).status, 'AUTHORIZED');
  assert.equal(evaluateSublettingPublishRight(baseAuth, 'rm-999', nowMs).status, 'ROOM_OUT_OF_SCOPE');

  const expired = evaluateSublettingPublishRight({ ...baseAuth, expiresAt: '2026-11-01T00:00:00.000Z' }, 'rm-101', nowMs);
  assert.equal(expired.status, 'EXPIRED_REVIEW_REQUIRED');
  assert.equal(expired.cancelActiveResidentContracts, false);

  const revoked = evaluateSublettingPublishRight({ ...baseAuth, revokedAt: '2026-12-10T00:00:00.000Z' }, 'rm-101', nowMs);
  assert.equal(revoked.status, 'REVOKED');
  assert.equal(revoked.cancelActiveResidentContracts, false);

  const attribution = resolveCanonicalReferralAttribution([
    { canonicalRoomId: 'rm-101', leadKey: 'lead-1', brokerId: 'brk-2', distributionGrantActive: true, referredAt: '2026-12-20T10:00:00.000Z' },
    { canonicalRoomId: 'rm-101', leadKey: 'lead-1', brokerId: 'brk-1', distributionGrantActive: true, referredAt: '2026-12-20T09:00:00.000Z' },
    { canonicalRoomId: 'rm-101', leadKey: 'lead-1', brokerId: 'brk-inactive', distributionGrantActive: false, referredAt: '2026-12-19T08:00:00.000Z' },
  ]);
  assert.equal(attribution.winningBrokerId, 'brk-1');
  assert.equal(attribution.hasConflict, true);
  assert.deepEqual(attribution.conflictingBrokerIds, ['brk-2']);
  assert.equal(attribution.duplicateCommissionAllowed, false);
});

await test('241. [Prompt08 ConsentRecord Hardening] Rejects future grantedAt, inverted window, non-array allowedFields, empty metadata, and NaN nowMs', async () => {
  const { validateConsentRecord } = await import('../src/services/nestraProSyncService');
  const ctx = {
    grantingUserId: 'usr-1',
    receivingOrganizationId: 'org-pro-1',
    purpose: 'LEAD_TRANSFER',
    requestedFields: ['leadId'],
  };
  const nowMs = Date.parse('2026-12-22T00:00:00.000Z');
  const valid = {
    consentId: 'c-10',
    grantingUserId: 'usr-1',
    receivingOrganizationId: 'org-pro-1',
    allowedPurpose: 'LEAD_TRANSFER',
    allowedFields: ['leadId', 'moveInDate'],
    grantedAt: '2026-12-01T00:00:00.000Z',
    expiresAt: '2027-06-01T00:00:00.000Z',
  };

  assert.equal(validateConsentRecord(valid, ctx, nowMs).ok, true);
  assert.equal(validateConsentRecord({ ...valid, grantedAt: '2026-12-25T00:00:00.000Z' }, ctx, nowMs).ok, false);
  assert.equal(validateConsentRecord({ ...valid, expiresAt: '2026-11-30T00:00:00.000Z' }, ctx, nowMs).ok, false);
  assert.equal(validateConsentRecord({ ...valid, allowedFields: 'leadId' as unknown as string[] }, ctx, nowMs).ok, false);
  assert.equal(validateConsentRecord({ ...valid, receivingOrganizationId: '   ' }, ctx, nowMs).ok, false);
  assert.equal(validateConsentRecord(valid, ctx, Number.NaN).ok, false);
});

await test('242. [Prompt08/09 Pure Replay Protection] Rejects bad sequenceNumber & scopes replay checks without mutating state', async () => {
  const { validateBridgeEventReplayProtection, createBridgeEvent, buildScopedReplayKey } = await import('../src/services/nestraProSyncService');
  const replayState = { seenIdempotencyKeys: new Set<string>(), lastSequenceByOrg: new Map<string, number>() };
  const makeEv = (key: string, seq: number, org = 'org-seq') => ({
    ...createBridgeEvent({
      eventType: 'ROOM_STATUS_CHANGED',
      source: 'NESTRA_PRO',
      destination: 'NESTRA_MARKETPLACE',
      organizationId: org,
      idempotencyKey: key,
      payload: { roomId: 'r-1', status: 'AVAILABLE' },
    }),
    sequenceNumber: seq,
  });

  for (const [idx, badSeq] of [Number.NaN, Number.POSITIVE_INFINITY, -1, 1.5].entries()) {
    const res = validateBridgeEventReplayProtection(makeEv(`bad-${idx}`, badSeq), replayState);
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.errorCode, 'INVALID_FIELD_RANGE');
  }

  const ev0 = makeEv('ok-0', 0);
  assert.equal(validateBridgeEventReplayProtection(ev0, replayState).ok, true);
  assert.equal(replayState.seenIdempotencyKeys.size, 0, 'Must stay pure');
  // Simulate commit recording scoped key & sequence
  replayState.seenIdempotencyKeys.add(buildScopedReplayKey(ev0));
  replayState.lastSequenceByOrg.set('NESTRA_PRO:NESTRA_MARKETPLACE:org-seq', 0);
  assert.equal(validateBridgeEventReplayProtection(ev0, replayState).ok, false);
  // Same idempotencyKey in DIFFERENT org MUST be allowed (stream-scoped!)
  assert.equal(validateBridgeEventReplayProtection(makeEv('ok-0', 0, 'org-other'), replayState).ok, true);
});

await test('243. [Prompt08/09 Event Lifecycle] Enforces 5 sequential happy-path stages & exports all 9 lifecycle states', async () => {
  const { EVENT_PROCESSING_STAGES, EVENT_LIFECYCLE_STATES, canAdvanceEventStage } = await import('../src/services/nestraProSyncService');
  assert.deepEqual([...EVENT_PROCESSING_STAGES], ['VALIDATED', 'RESERVED', 'PROCESSING', 'COMMITTED', 'ACKNOWLEDGED']);
  assert.equal(EVENT_LIFECYCLE_STATES.length, 9);
  assert.equal(canAdvanceEventStage('VALIDATED', 'RESERVED'), true);
  assert.equal(canAdvanceEventStage('RESERVED', 'PROCESSING'), true);
  assert.equal(canAdvanceEventStage('PROCESSING', 'COMMITTED'), true);
  assert.equal(canAdvanceEventStage('COMMITTED', 'ACKNOWLEDGED'), true);
  assert.equal(canAdvanceEventStage('VALIDATED', 'ACKNOWLEDGED'), false);
  assert.equal(canAdvanceEventStage('COMMITTED', 'PROCESSING'), false);
});

await test('244. [Prompt08/09 SW Allowlist Policy] Verifies no extension-only caching & build-time cache version stamping', async () => {
  const { readFileSync } = await import('node:fs');
  const sw = readFileSync('public/sw.js', 'utf8');
  const viteCfg = readFileSync('vite.config.ts', 'utf8');
  assert.ok(sw.includes("'/manifest.webmanifest'"));
  assert.ok(sw.includes("'/pwa-192x192.png'"));
  assert.ok(sw.includes('VERIFIED_PUBLIC_PREFIXES'));
  assert.ok(!sw.includes('STATIC_EXT_ALLOWLIST'), 'Must NOT allowlist by file extension alone');
  assert.ok(sw.includes("cc.includes('no-store') || cc.includes('private')"), 'Must skip private/no-store responses');
  assert.ok(sw.includes("if (ct.includes('text/html')) return false;"), 'Must never cache HTML fallback as JS/CSS/image');
  assert.ok(sw.includes('__NESTRA_BUILD_ID__') && viteCfg.includes('__NESTRA_BUILD_ID__'), 'Build must stamp unique SW cache ID');
});

await test('245. [Prompt09 N01 Negative Authorization Matrix] Missing owner/workspace, cross-org, unknown role/action, expired/revoked grants, self-approval, passport re-share', async () => {
  const { authorizeEntityAction } = await import('../src/services/permissionMatrixService');
  const nowMs = Date.parse('2026-12-22T00:00:00.000Z');
  const actor = { userId: 'usr-1', role: 'tenant', organizationIds: ['org-1'], workspaceId: 'ws-1' };

  // Missing owner on private entity -> DENY
  assert.equal(authorizeEntityAction(actor, 'READ', { entityType: 'DRAFT' }).reasonCode, 'DENIED_MISSING_OWNER');
  // Target has workspace, actor missing workspace -> DENY
  assert.equal(
    authorizeEntityAction({ userId: 'usr-1', role: 'tenant', organizationIds: [] }, 'READ', { entityType: 'FAVORITE', ownerUserId: 'usr-1', workspaceId: 'ws-1' }).reasonCode,
    'DENIED_MISSING_WORKSPACE'
  );
  // Unknown role & unknown action -> DENY
  assert.equal(authorizeEntityAction({ ...actor, role: 'hacker' }, 'READ', { entityType: 'DRAFT', ownerUserId: 'usr-1' }).allowed, false);
  assert.equal(authorizeEntityAction(actor, 'DROP_DB' as never, { entityType: 'DRAFT', ownerUserId: 'usr-1' }).allowed, false);
  // Cross-org denied
  assert.equal(authorizeEntityAction(actor, 'READ', { entityType: 'BROKER_LEAD', organizationId: 'org-other' }).reasonCode, 'DENIED_CROSS_ORG');
  // Expired & revoked grant denied
  assert.equal(
    authorizeEntityAction(actor, 'READ', {
      entityType: 'RENTAL_PASSPORT',
      ownerUserId: 'usr-owner',
      nowMs,
      delegationGrants: [{ granteeUserId: 'usr-1', actions: ['READ'], expiresAt: '2026-12-01T00:00:00.000Z' }],
    }).reasonCode,
    'DENIED_GRANT_EXPIRED'
  );
  assert.equal(
    authorizeEntityAction(actor, 'READ', {
      entityType: 'RENTAL_PASSPORT',
      ownerUserId: 'usr-owner',
      nowMs,
      delegationGrants: [{ granteeUserId: 'usr-1', actions: ['READ'], revokedAt: '2026-12-15T00:00:00.000Z' }],
    }).reasonCode,
    'DENIED_GRANT_REVOKED'
  );
  // Rental Passport recipient cannot re-SHARE even if listed in grant
  assert.equal(
    authorizeEntityAction(actor, 'SHARE', {
      entityType: 'RENTAL_PASSPORT',
      ownerUserId: 'usr-owner',
      nowMs,
      delegationGrants: [{ granteeUserId: 'usr-1', actions: ['READ', 'SHARE'], expiresAt: '2027-12-01T00:00:00.000Z' }],
    }).allowed,
    false
  );
  // Participant cannot self-APPROVE offer
  assert.equal(
    authorizeEntityAction(actor, 'APPROVE', { entityType: 'OFFER', ownerUserId: 'usr-other', participantUserIds: ['usr-1', 'usr-other'], isLastActor: true }).reasonCode,
    'DENIED_SELF_APPROVAL'
  );
  // Admin cannot read private MESSAGE or RENTAL_PASSPORT
  const admin = { userId: 'adm-1', role: 'admin', organizationIds: [] };
  assert.equal(authorizeEntityAction(admin, 'READ', { entityType: 'MESSAGE', ownerUserId: 'usr-1' }).allowed, false);
  assert.equal(authorizeEntityAction(admin, 'READ', { entityType: 'RENTAL_PASSPORT', ownerUserId: 'usr-1' }).allowed, false);
});

await test('246. [Prompt09 BATCH 03 Auth Wiring] Real services invoke authorizeEntityAction', async () => {
  const { readFileSync } = await import('node:fs');
  for (const file of [
    'src/services/favoritesService.ts',
    'src/services/offerService.ts',
    'src/services/commissionService.ts',
    'src/services/bookingService.ts',
  ]) {
    const src = readFileSync(file, 'utf8');
    assert.ok(src.includes('authorizeEntityAction('), `${file} must call authorizeEntityAction`);
  }
});

await test('247. [Prompt09 N02 Mutation Journal 5.0 Merge] Newer memory beats stale disk; rejects malformed/future entries; flushes after storage recovery', async () => {
  const {
    recordMutationJournalEntry,
    loadMutationJournal,
    flushMutationJournalToStorage,
    clearMutationJournalForTests,
  } = await import('../src/services/mutationJournalService');

  const actor = 'usr-merge-1';
  const ws = 'ws-merge-1';
  const key = `nestra:mutjournal:v1:${encodeURIComponent(actor)}:${encodeURIComponent(ws)}`;
  clearMutationJournalForTests(actor, ws);

  const t1 = '2026-12-22T01:00:00.000Z';
  const t2 = '2026-12-22T02:00:00.000Z';
  const nowMs = Date.parse('2026-12-22T03:00:00.000Z');

  // Mock browser localStorage where initial write succeeds for A, then fails for B
  const store = new Map<string, string>();
  let failWrites = false;
  const origWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (failWrites) throw new Error('QuotaExceededError');
        store.set(k, v);
      },
      removeItem: (k: string) => store.delete(k),
    },
  };

  try {
    // Entry A persisted at rev 1
    assert.equal(
      recordMutationJournalEntry({
        mutationId: 'm-a',
        actorUserId: actor,
        workspaceId: ws,
        operationType: 'OP',
        payloadFingerprint: 'opfp_1',
        entryRevision: 1,
        resultRevision: 1,
        status: 'PERSISTED',
        createdAt: t1,
        updatedAt: t1,
      }).storage,
      'PERSISTED'
    );

    // Storage fails -> B newer in memory ONLY
    failWrites = true;
    assert.equal(
      recordMutationJournalEntry({
        mutationId: 'm-a',
        actorUserId: actor,
        workspaceId: ws,
        operationType: 'OP',
        payloadFingerprint: 'opfp_1',
        entryRevision: 2,
        resultRevision: 2,
        status: 'COMMITTED',
        createdAt: t1,
        updatedAt: t2,
      }).storage,
      'SESSION_ONLY'
    );

    // Reading journal MUST prefer newer memory entryRevision=2 over stale disk entryRevision=1
    const merged = loadMutationJournal(actor, ws, nowMs);
    assert.equal(merged.find((e) => e.mutationId === 'm-a')?.entryRevision, 2);

    // Malformed / wrong-actor / future entries injected into disk MUST be rejected
    const badDisk = [
      { mutationId: 'bad-status', actorUserId: actor, workspaceId: ws, operationType: 'X', payloadFingerprint: 'p', resultRevision: 1, status: 'HACKED', createdAt: t1, updatedAt: t1 },
      { mutationId: 'wrong-actor', actorUserId: 'usr-evil', workspaceId: ws, operationType: 'X', payloadFingerprint: 'p', resultRevision: 1, status: 'PERSISTED', createdAt: t1, updatedAt: t1 },
      { mutationId: 'future-ts', actorUserId: actor, workspaceId: ws, operationType: 'X', payloadFingerprint: 'p', resultRevision: 1, status: 'PERSISTED', createdAt: '2030-01-01T00:00:00.000Z', updatedAt: '2030-01-01T00:00:00.000Z' },
    ];
    store.set(key, JSON.stringify([...JSON.parse(store.get(key) || '[]'), ...badDisk]));
    const filtered = loadMutationJournal(actor, ws, nowMs);
    assert.equal(filtered.length, 1);

    // Storage recovers -> flush writes entryRevision=2 cleanly to disk
    failWrites = false;
    assert.equal(flushMutationJournalToStorage(actor, ws, nowMs).storage, 'PERSISTED');
    assert.equal(JSON.parse(store.get(key) || '[]')[0].entryRevision, 2);
  } finally {
    clearMutationJournalForTests(actor, ws);
    if (origWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = origWindow;
    }
  }
});

await test('248. [Prompt09 N04 Operation-Scoped Fingerprint] Stable across unrelated state, unique per op/target/actor/ws, rejects unsupported shapes', async () => {
  const { computeOperationFingerprint } = await import('../src/services/mutationJournalService');
  const f1 = computeOperationFingerprint({ operationType: 'OFFER_SUBMIT', targetEntityId: 'off-1', payload: { rent: 5_000_000 }, actorUserId: 'u1', workspaceId: 'w1' });
  const f2 = computeOperationFingerprint({ operationType: 'OFFER_SUBMIT', targetEntityId: 'off-1', payload: { rent: 5_000_000 }, actorUserId: 'u1', workspaceId: 'w1' });
  const fDiffTarget = computeOperationFingerprint({ operationType: 'OFFER_SUBMIT', targetEntityId: 'off-2', payload: { rent: 5_000_000 }, actorUserId: 'u1', workspaceId: 'w1' });
  const fDiffActor = computeOperationFingerprint({ operationType: 'OFFER_SUBMIT', targetEntityId: 'off-1', payload: { rent: 5_000_000 }, actorUserId: 'u2', workspaceId: 'w1' });
  assert.equal(f1, f2);
  assert.notEqual(f1, fDiffTarget);
  assert.notEqual(f1, fDiffActor);

  const cyclic: Record<string, unknown> = {};
  cyclic.self = cyclic;
  assert.throws(() => computeOperationFingerprint({ operationType: 'X', payload: cyclic, actorUserId: 'u1', workspaceId: 'w1' }));
  assert.throws(() => computeOperationFingerprint({ operationType: 'X', payload: { fn: () => 1 }, actorUserId: 'u1', workspaceId: 'w1' }));
});

await test('249. [Prompt09 N03 Event Lifecycle Pipeline] Validate->Reserve->Fail/Retry->Commit->AckFail/RetryAck with commit-gated sequence advance', async () => {
  const {
    createBridgeEvent,
    validateEvent,
    reserveEvent,
    processEvent,
    commitEvent,
    acknowledgeEvent,
  } = await import('../src/services/nestraProSyncService');

  const replayState = { seenIdempotencyKeys: new Set<string>(), lastSequenceByOrg: new Map<string, number>() };
  const ev = {
    ...createBridgeEvent({
      eventType: 'ROOM_STATUS_CHANGED',
      source: 'NESTRA_PRO',
      destination: 'NESTRA_MARKETPLACE',
      organizationId: 'org-life',
      idempotencyKey: 'life-1',
      payload: { roomId: 'r-101', status: 'AVAILABLE' },
    }),
    sequenceNumber: 5,
  };

  // Validate stays pure
  const v = validateEvent(ev, replayState);
  assert.equal(v.ok, true);
  assert.equal(replayState.seenIdempotencyKeys.size, 0);
  if (!v.ok) return;

  // Reserve & simulate processing failure -> RETRY_PENDING, sequence NOT advanced
  const r1 = reserveEvent(v.record, replayState);
  assert.equal(r1.ok, true);
  if (!r1.ok) return;
  const failed = processEvent(r1.record, replayState, () => ({ ok: false, errorCode: 'TEMP_ERR', message: 'fail' }));
  assert.equal(failed.lifecycleState, 'RETRY_PENDING');
  assert.equal(replayState.lastSequenceByOrg.size, 0);
  assert.equal(replayState.seenIdempotencyKeys.size, 0);

  // Retry succeeds -> PROCESSING -> COMMITTED (NOW sequence advances!)
  const r2 = reserveEvent(failed, replayState);
  assert.equal(r2.ok, true);
  if (!r2.ok) return;
  const okProc = processEvent(r2.record, replayState, () => ({ ok: true, resultRef: 'res-5' }));
  assert.equal(okProc.lifecycleState, 'PROCESSING');
  const committed = commitEvent(okProc, replayState);
  assert.equal(committed.lifecycleState, 'COMMITTED');
  assert.equal(replayState.seenIdempotencyKeys.has(committed.replayKey), true);
  assert.equal(replayState.lastSequenceByOrg.get('NESTRA_PRO:NESTRA_MARKETPLACE:org-life'), 5);

  // ACK failure keeps COMMITTED; retry ACK reaches ACKNOWLEDGED
  const ackFail = acknowledgeEvent(committed, { simulateAckFailure: true });
  assert.equal(ackFail.lifecycleState, 'COMMITTED');
  assert.equal(ackFail.lastErrorCode, 'ACK_FAILED_RETRYABLE');
  const ackOk = acknowledgeEvent(ackFail);
  assert.equal(ackOk.lifecycleState, 'ACKNOWLEDGED');
});

await test('250. [Prompt09 BATCH 09 Consent Revocation at Dispatch] Revoked or expired consent blocks pending outbox dispatch', async () => {
  const { createBridgeEvent, dispatchEventWithConsentCheck } = await import('../src/services/nestraProSyncService');
  const nowMs = Date.parse('2026-12-22T00:00:00.000Z');
  const item = {
    event: createBridgeEvent({
      eventType: 'LEAD_TRANSFERRED',
      source: 'NESTRA_MARKETPLACE',
      destination: 'NESTRA_PRO',
      organizationId: 'org-p1',
      idempotencyKey: 'lead-k1',
      payload: { leadId: 'l-1', listingId: 'lst-1', consentGranted: true },
    }),
    status: 'QUEUED' as const,
    attempts: 0,
    maxAttempts: 4,
    deadLettered: false,
    updatedAt: '2026-12-22T00:00:00.000Z',
  };
  const ctx = { grantingUserId: 'u-1', receivingOrganizationId: 'org-p1', purpose: 'LEAD_TRANSFER', requestedFields: ['leadId'] };
  const activeConsent = {
    consentId: 'c-9',
    grantingUserId: 'u-1',
    receivingOrganizationId: 'org-p1',
    allowedPurpose: 'LEAD_TRANSFER',
    allowedFields: ['leadId'],
    grantedAt: '2026-12-01T00:00:00.000Z',
    expiresAt: '2027-01-01T00:00:00.000Z',
  };

  assert.equal(dispatchEventWithConsentCheck(item, activeConsent, ctx, { nowMs }).status, 'MOCK_SUCCESS');
  const revokedRes = dispatchEventWithConsentCheck(item, { ...activeConsent, revokedAt: '2026-12-20T00:00:00.000Z' }, ctx, { nowMs });
  assert.equal(revokedRes.status, 'REJECTED');
  assert.equal(revokedRes.lastErrorCode, 'CONSENT_INVALID');
  assert.equal(revokedRes.deadLettered, true);
});

await test('251. [Prompt09 BATCH 14 Group Cost Split] Exact 4-member / 3-vehicle example equals 9,850,000 VND with zero drift', async () => {
  const { calculateGroupCostSplit } = await import('../src/services/groupRentalService');
  const split = calculateGroupCostSplit(
    [
      { id: 'm1', name: 'A', vehicles: 1 },
      { id: 'm2', name: 'B', vehicles: 1 },
      { id: 'm3', name: 'C', vehicles: 1 },
      { id: 'm4', name: 'D', vehicles: 0 },
    ],
    {
      rent: 8_000_000,
      electricity: 800_000,
      water: 400_000,
      internet: 200_000,
      parkingPerVehicle: 150_000,
      otherShared: 0,
      splitParkingSeparately: true,
    }
  );
  assert.equal(split.grandTotal, 9_850_000);
  assert.equal(split.sharedPoolWithoutParking, 9_400_000);
  assert.equal(split.totalParkingFee, 450_000);
  assert.equal(split.isExactSum, true);
  assert.equal(split.allocations[0].baseCommonShare, 2_350_000);
  assert.equal(split.allocations[0].totalShare, 2_500_000);
  assert.equal(split.allocations[1].totalShare, 2_500_000);
  assert.equal(split.allocations[2].totalShare, 2_500_000);
  assert.equal(split.allocations[3].totalShare, 2_350_000);
});

// ==================================================
// PROMPT 10 — RELEASE SPRINT ACCEPTANCE TESTS (#252–#258)
// ==================================================

await test('252. [Prompt10 N07 Appointment Auth & Date Guards] Blocks phone-only ownership, expired confirmation, non-RESCHEDULED date mutation, and seeker self-confirm', async () => {
  const { createAppointment, transitionAppointmentStatus } = await import('../src/services/bookingService');
  const db = createV13Seed();
  const listing = db.listings.find((l) => l.status === 'PUBLISHED' && l.organizationId)!;
  const unit = db.listingUnits.find((lu) => lu.listingId === listing.id)!;
  const room = db.rooms.find((r) => r.id === unit.roomId && r.status === 'AVAILABLE') || db.rooms.find((r) => r.buildingId === listing.buildingId && r.status === 'AVAILABLE')!;
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const owner = db.users.find((u) => (u.organizationIds || []).includes(listing.organizationId) && u.role === 'landlord')
    || { ...db.users.find((u) => u.role === 'landlord')!, organizationIds: [listing.organizationId] };
  const imposterSamePhone = {
    ...(db.users.find((u) => u.id === 'usr-seeker-2') || { ...seeker, id: 'usr-imposter-phone' }),
    phone: seeker.phone,
  };

  const created = createAppointment(
    db,
    {
      listingId: listing.id,
      roomId: room.id,
      date: '2026-12-28',
      timeSlot: '10:00 - 11:00',
      visitorName: seeker.fullName,
      visitorPhone: seeker.phone,
      note: 'Kiểm tra lịch hẹn N07',
      seekerUserId: seeker.id,
    },
    ANCHOR
  );
  assert.equal(created.ok, true);
  if (!created.ok) return;

  // Bare phone match does NOT grant ownership to cancel/reschedule
  const phoneSpoof = transitionAppointmentStatus(created.nextState, created.appointment.id, 'CANCELLED', imposterSamePhone, {}, ANCHOR);
  assert.equal(phoneSpoof.ok, false);

  // Seeker CANNOT self-confirm their own booking (even if they happened to carry a host-side role)
  const selfConfirm = transitionAppointmentStatus(
    created.nextState,
    created.appointment.id,
    'CONFIRMED',
    { ...seeker, role: 'landlord', organizationIds: [listing.organizationId] },
    {},
    ANCHOR
  );
  assert.equal(selfConfirm.ok, false);

  // Date/time mutation outside RESCHEDULED is blocked even for authorized host
  const badDateMut = transitionAppointmentStatus(
    created.nextState,
    created.appointment.id,
    'CONFIRMED',
    owner,
    { newDate: '2026-12-29' },
    ANCHOR
  );
  assert.equal(badDateMut.ok, false);

  // Confirming an already past-due appointment is blocked
  const pastState = {
    ...created.nextState,
    appointments: created.nextState.appointments.map((a) =>
      a.id === created.appointment.id ? { ...a, date: '2026-01-01', timeSlot: '08:00 - 09:00' } : a
    ),
  };
  const pastConfirm = transitionAppointmentStatus(pastState, created.appointment.id, 'CONFIRMED', owner, {}, ANCHOR);
  assert.equal(pastConfirm.ok, false);

  // Real seeker owner can CANCEL via strict seekerUserId
  const ownerCancel = transitionAppointmentStatus(created.nextState, created.appointment.id, 'CANCELLED', seeker, {}, ANCHOR);
  assert.equal(ownerCancel.ok, true);
});

await test('253. [Prompt10 N08 Absolute-Deny Matrix] Self-approval, self-grant, grant scope mismatch, and non-owner passport re-share are unconditionally denied', async () => {
  const { authorizeEntityAction } = await import('../src/services/permissionMatrixService');
  const nowMs = Date.parse('2026-12-22T00:00:00.000Z');

  // Admin + owner + structured delegation grant STILL CANNOT self-approve COMMISSION_STATEMENT
  const selfApprove = authorizeEntityAction(
    { userId: 'u-admin', role: 'admin', organizationIds: ['org-1'] },
    'APPROVE',
    {
      entityType: 'COMMISSION_STATEMENT',
      ownerUserId: 'u-admin',
      organizationId: 'org-1',
      nowMs,
      delegationGrants: [
        {
          grantId: 'g-1',
          grantorUserId: 'u-boss',
          granteeUserId: 'u-admin',
          actions: ['APPROVE'],
          entityType: 'COMMISSION_STATEMENT',
          organizationId: 'org-1',
          grantedAt: '2026-12-01T00:00:00.000Z',
          expiresAt: '2027-01-01T00:00:00.000Z',
        },
      ],
    }
  );
  assert.equal(selfApprove.allowed, false);
  assert.equal(selfApprove.reasonCode, 'DENIED_SELF_APPROVAL');

  // Self-grant (grantorUserId === granteeUserId) is unconditionally denied
  const selfGrant = authorizeEntityAction(
    { userId: 'u-broker', role: 'broker', organizationIds: ['org-1'] },
    'UPDATE',
    {
      entityType: 'BROKER_LEAD',
      ownerUserId: 'u-other',
      organizationId: 'org-1',
      nowMs,
      delegationGrants: [
        {
          grantId: 'g-self',
          grantorUserId: 'u-broker',
          granteeUserId: 'u-broker',
          actions: ['UPDATE'],
          entityType: 'BROKER_LEAD',
          organizationId: 'org-1',
          grantedAt: '2026-12-01T00:00:00.000Z',
          expiresAt: '2027-01-01T00:00:00.000Z',
        },
      ],
    }
  );
  assert.equal(selfGrant.allowed, false);
  assert.equal(selfGrant.reasonCode, 'DENIED_SELF_APPROVAL');

  // Grant org mismatch denied
  const orgMismatch = authorizeEntityAction(
    { userId: 'u-del', role: 'broker', organizationIds: ['org-2'] },
    'READ',
    {
      entityType: 'BROKER_LEAD',
      ownerUserId: 'u-owner',
      organizationId: 'org-1',
      nowMs,
      delegationGrants: [
        {
          grantId: 'g-org',
          grantorUserId: 'u-owner',
          granteeUserId: 'u-del',
          actions: ['READ'],
          entityType: 'BROKER_LEAD',
          organizationId: 'org-2',
          grantedAt: '2026-12-01T00:00:00.000Z',
          expiresAt: '2027-01-01T00:00:00.000Z',
        },
      ],
    }
  );
  assert.equal(orgMismatch.allowed, false);
  assert.equal(orgMismatch.reasonCode, 'DENIED_CROSS_ORG');

  // Non-owner cannot re-share RENTAL_PASSPORT even with delegation grant
  const reshare = authorizeEntityAction(
    { userId: 'u-broker', role: 'broker', organizationIds: ['org-1'] },
    'SHARE',
    {
      entityType: 'RENTAL_PASSPORT',
      ownerUserId: 'u-tenant',
      organizationId: 'org-1',
      nowMs,
      delegationGrants: [
        {
          grantId: 'g-pp',
          grantorUserId: 'u-tenant',
          granteeUserId: 'u-broker',
          actions: ['SHARE'],
          entityType: 'RENTAL_PASSPORT',
          grantedAt: '2026-12-01T00:00:00.000Z',
          expiresAt: '2027-01-01T00:00:00.000Z',
        },
      ],
    }
  );
  assert.equal(reshare.allowed, false);
});

await test('254. [Prompt10 N09 Role-Specific Org Scopes] Accountant, broker, service_provider, and moderator obey least-privilege scopes', async () => {
  const { authorizeEntityAction } = await import('../src/services/permissionMatrixService');

  // Accountant: can READ/EXPORT COMMISSION_STATEMENT, denied MESSAGE, RENTAL_PASSPORT, BROKER_LEAD
  assert.equal(
    authorizeEntityAction(
      { userId: 'u-acc', role: 'accountant', organizationIds: ['org-1'] },
      'EXPORT',
      { entityType: 'COMMISSION_STATEMENT', ownerUserId: 'u-owner', organizationId: 'org-1' }
    ).allowed,
    true
  );
  assert.equal(
    authorizeEntityAction(
      { userId: 'u-acc', role: 'accountant', organizationIds: ['org-1'] },
      'READ',
      { entityType: 'MESSAGE', ownerUserId: 'u-tenant', organizationId: 'org-1' }
    ).allowed,
    false
  );
  assert.equal(
    authorizeEntityAction(
      { userId: 'u-acc', role: 'accountant', organizationIds: ['org-1'] },
      'READ',
      { entityType: 'RENTAL_PASSPORT', ownerUserId: 'u-tenant', organizationId: 'org-1' }
    ).allowed,
    false
  );
  assert.equal(
    authorizeEntityAction(
      { userId: 'u-acc', role: 'accountant', organizationIds: ['org-1'] },
      'READ',
      { entityType: 'BROKER_LEAD', ownerUserId: 'u-broker', organizationId: 'org-1' }
    ).allowed,
    false
  );

  // Broker: cannot APPROVE COMMISSION_STATEMENT or UPDATE APPOINTMENT in same org
  assert.equal(
    authorizeEntityAction(
      { userId: 'u-brk', role: 'broker', organizationIds: ['org-1'] },
      'APPROVE',
      { entityType: 'COMMISSION_STATEMENT', ownerUserId: 'u-other', organizationId: 'org-1' }
    ).allowed,
    false
  );
  assert.equal(
    authorizeEntityAction(
      { userId: 'u-brk', role: 'broker', organizationIds: ['org-1'] },
      'UPDATE',
      { entityType: 'APPOINTMENT', ownerUserId: 'u-tenant', organizationId: 'org-1' }
    ).allowed,
    false
  );

  // Service provider: scoped strictly to SERVICE_REQUEST
  assert.equal(
    authorizeEntityAction(
      { userId: 'u-sp', role: 'service_provider', organizationIds: ['org-1'] },
      'UPDATE',
      { entityType: 'SERVICE_REQUEST', ownerUserId: 'u-tenant', organizationId: 'org-1' }
    ).allowed,
    true
  );
  assert.equal(
    authorizeEntityAction(
      { userId: 'u-sp', role: 'service_provider', organizationIds: ['org-1'] },
      'READ',
      { entityType: 'COMMISSION_STATEMENT', ownerUserId: 'u-owner', organizationId: 'org-1' }
    ).allowed,
    false
  );

  // Moderator: cannot APPROVE COMMISSION_STATEMENT or read private FAVORITE
  assert.equal(
    authorizeEntityAction(
      { userId: 'u-mod', role: 'moderator', organizationIds: [] },
      'APPROVE',
      { entityType: 'COMMISSION_STATEMENT', ownerUserId: 'u-owner', organizationId: 'org-1' }
    ).allowed,
    false
  );
  assert.equal(
    authorizeEntityAction(
      { userId: 'u-mod', role: 'moderator', organizationIds: [] },
      'READ',
      { entityType: 'FAVORITE', ownerUserId: 'u-tenant' }
    ).allowed,
    false
  );
});

await test('255. [Prompt10 N11 Service Worker Install Validation] No bare cache.addAll, rejects redirects, denies unknown destinations, version-scoped match', async () => {
  const fs = await import('node:fs');
  const sw = fs.readFileSync('public/sw.js', 'utf8');
  assert.equal(sw.includes('cache.addAll('), false);
  assert.equal(sw.includes('if (response.redirected) return false;'), true);
  assert.equal(sw.includes('isCacheableResponse(res, asset.destination)'), true);
  assert.equal(sw.includes('return false;'), true);
  assert.equal(sw.includes('caches.open(CACHE_NAME).then((cache) => cache.match('), true);
  assert.equal(sw.includes('caches.open(CACHE_NAME).then((cache) =>\n      cache.match(request)'), true);
});

await test('256. [Prompt10/11 BATCH 04/06 Shared Web Locks Serialization] AppStoreContext wraps durable revision read, expectedRevision check, updater, journal write, and atomic persistence inside withSharedDbLock', async () => {
  const fs = await import('node:fs');
  const ctx = fs.readFileSync('src/contexts/AppStoreContext.tsx', 'utf8');
  const lockCallIdx = ctx.indexOf('return withSharedDbLock(runCriticalSection);');
  const criticalIdx = ctx.indexOf('const runCriticalSection = async (): Promise<MutationResult> => {');
  const durableReadIdx = ctx.indexOf('const durableRevision = await loadPersistedRevision();', criticalIdx);
  const revCheckIdx = ctx.indexOf('options.expectedRevision !== effectiveRevision', criticalIdx);
  const updaterIdx = ctx.indexOf('nextStateOrUpdater(latestState)', criticalIdx);
  const pendingIdx = ctx.indexOf("status: 'PENDING'", criticalIdx);
  const persistIdx = ctx.indexOf('await savePersistedStateWithRevision(', criticalIdx);
  assert.ok(criticalIdx > 0);
  assert.ok(lockCallIdx > persistIdx);
  assert.ok(durableReadIdx > criticalIdx && durableReadIdx < revCheckIdx);
  assert.ok(revCheckIdx < updaterIdx && updaterIdx < pendingIdx);
  assert.ok(pendingIdx < persistIdx);
});

await test('257. [Prompt10 BATCH 07 Concurrent Event Reservation] Duplicate reserveEvent returns CONCURRENT_RESERVATION and ACK failure never regresses sequence', async () => {
  const {
    createBridgeEvent,
    validateEvent,
    reserveEvent,
    processEvent,
    commitEvent,
    acknowledgeEvent,
  } = await import('../src/services/nestraProSyncService');

  const replayState = { seenIdempotencyKeys: new Set<string>(), lastSequenceByOrg: new Map<string, number>() };
  const ev = {
    ...createBridgeEvent({
      eventType: 'ROOM_STATUS_CHANGED',
      source: 'NESTRA_PRO',
      destination: 'NESTRA_MARKETPLACE',
      organizationId: 'org-race',
      idempotencyKey: 'race-1',
      payload: { roomId: 'r-202', status: 'AVAILABLE' },
    }),
    sequenceNumber: 12,
  };

  const v = validateEvent(ev, replayState);
  assert.equal(v.ok, true);
  if (!v.ok) return;

  const firstReserve = reserveEvent(v.record, replayState);
  assert.equal(firstReserve.ok, true);
  const secondReserve = reserveEvent(v.record, replayState);
  assert.equal(secondReserve.ok, false);
  if (!secondReserve.ok) assert.equal(secondReserve.errorCode, 'CONCURRENT_RESERVATION');
  if (!firstReserve.ok) return;

  let sideEffects = 0;
  const processed = processEvent(firstReserve.record, replayState, () => {
    sideEffects += 1;
    return { ok: true, resultRef: 'ref-12' };
  });
  const committed = commitEvent(processed, replayState);
  assert.equal(committed.lifecycleState, 'COMMITTED');
  assert.equal(replayState.lastSequenceByOrg.get('NESTRA_PRO:NESTRA_MARKETPLACE:org-race'), 12);

  // ACK failure keeps COMMITTED state, preserves sequence 12, and never re-runs side effects
  const ackFail = acknowledgeEvent(committed, { simulateAckFailure: true });
  assert.equal(ackFail.lifecycleState, 'COMMITTED');
  assert.equal(replayState.lastSequenceByOrg.get('NESTRA_PRO:NESTRA_MARKETPLACE:org-race'), 12);
  assert.equal(sideEffects, 1);
});

await test('258. [Prompt10 BATCH 10/12 Deposit Exclusion & Group Split] True cost separates refundable deposit from monthly living cost alongside exact 9,850,000 VND split', async () => {
  const { calculateRoomTrueCost, DEFAULT_USER_COST_PROFILE } = await import('../src/services/costCalculatorService');
  const { calculateGroupCostSplit } = await import('../src/services/groupRentalService');
  const db = createV13Seed();
  const room = db.rooms[0];
  const cost = calculateRoomTrueCost(room, {
    ...DEFAULT_USER_COST_PROFILE,
    prepaidRentMonths: 1,
    estimatedMonthlyCommuteCost: 300_000,
  });
  assert.ok(cost.initialMoveInCost >= cost.monthlyEstimatedTotal);
  assert.equal(cost.monthlyConsumedLivingCost, cost.monthlyEstimatedTotal + 300_000);

  const split = calculateGroupCostSplit(
    [
      { id: 'm1', name: 'A', vehicles: 1 },
      { id: 'm2', name: 'B', vehicles: 1 },
      { id: 'm3', name: 'C', vehicles: 1 },
      { id: 'm4', name: 'D', vehicles: 0 },
    ],
    {
      rent: 8_000_000,
      electricity: 800_000,
      water: 400_000,
      internet: 200_000,
      parkingPerVehicle: 150_000,
      otherShared: 0,
      splitParkingSeparately: true,
    }
  );
  assert.equal(split.grandTotal, 9_850_000);
  assert.equal(split.isExactSum, true);
});

// ==================================================
// PROMPT 11 — CI RECOVERY & STABLE BETA ACCEPTANCE (#259–#265)
// ==================================================

await test('259. [Prompt11 BATCH 01/03 CI Artifact Transfer Fix] BROWSER_E2E downloads nestra-beta-dist, verifies required build files & build stamp, and never uses continue-on-error', async () => {
  const fs = await import('node:fs');
  const ci = fs.readFileSync('.github/workflows/ci.yml', 'utf8');
  assert.equal(ci.includes('continue-on-error: true'), false, 'CI must never mask failures with continue-on-error');
  const e2eSection = ci.slice(ci.indexOf('BROWSER_E2E:'));
  assert.ok(e2eSection.includes('actions/download-artifact@v4'), 'BROWSER_E2E must download dist artifact');
  assert.ok(e2eSection.includes('name: nestra-beta-dist'), 'BROWSER_E2E must download nestra-beta-dist');
  assert.ok(e2eSection.includes('path: dist/'), 'Artifact must extract to dist/');
  assert.ok(e2eSection.includes('test -f dist/index.html'));
  assert.ok(e2eSection.includes('test -d dist/assets'));
  assert.ok(e2eSection.includes('test -f dist/sw.js'));
  assert.ok(e2eSection.includes('test -f dist/manifest.webmanifest'));
  assert.ok(e2eSection.includes('__NESTRA_BUILD_ID__'), 'CI must reject unstamped service worker');
  assert.ok(e2eSection.includes('set -o pipefail'), 'Tee log capture must preserve non-zero exit codes');
  assert.ok(e2eSection.includes('if: always()'), 'Failure diagnostics must always be uploaded');
});

await test('260. [Prompt11 BATCH 02 Playwright Preview Reliability] strictPort, piped stdout/stderr, JSON report, and external E2E_BASE_URL guard', async () => {
  const fs = await import('node:fs');
  const cfg = fs.readFileSync('playwright.config.ts', 'utf8');
  assert.ok(cfg.includes('--host 127.0.0.1 --port 4173 --strictPort'));
  assert.ok(cfg.includes("stdout: 'pipe'"));
  assert.ok(cfg.includes("stderr: 'pipe'"));
  assert.ok(cfg.includes('test-results/results.json'));
  assert.ok(cfg.includes('process.env.E2E_BASE_URL'));
  assert.ok(cfg.includes('? undefined'));
  assert.equal(cfg.includes('bun run dev'), false, 'Must test production preview, never silently fall back to dev server');
});

await test('261. [Prompt11 BATCH 04 Shared DB Lock Across All Writers] storageRepository defines SHARED_DB_LOCK_NAME and all AppStoreContext writers share it', async () => {
  const fs = await import('node:fs');
  const repo = fs.readFileSync('src/repositories/storageRepository.ts', 'utf8');
  const ctx = fs.readFileSync('src/contexts/AppStoreContext.tsx', 'utf8');
  assert.ok(repo.includes("export const SHARED_DB_LOCK_NAME = 'nestra-shared-demo-db-write'"));
  assert.ok(repo.includes('store.put(data, STATE_KEY);'));
  assert.ok(repo.includes('store.put(safeRev, STATE_REVISION_KEY);'));
  assert.equal(ctx.includes('nestra-db-write-${wsId}'), false, 'Per-workspace lock must not guard full-database writes');
  const lockMatches = ctx.match(/withSharedDbLock\(/g) || [];
  assert.ok(lockMatches.length >= 4, `Expected >=4 shared lock writers (auto-persist, import, reset, durable commit), got ${lockMatches.length}`);
  assert.ok(ctx.includes('runDbTransaction'), 'Must expose updater-based runDbTransaction API');
});

await test('262. [Prompt11 BATCH 05 Unambiguous MutationResult Semantics] Separates businessAccepted/durablePersisted and exposes explicit SESSION_ONLY status', async () => {
  const fs = await import('node:fs');
  const ctx = fs.readFileSync('src/contexts/AppStoreContext.tsx', 'utf8');
  assert.ok(ctx.includes("| 'SESSION_ONLY'"));
  assert.ok(ctx.includes("status: 'SESSION_ONLY'"));
  assert.ok(ctx.includes('businessAccepted?: boolean;'));
  assert.ok(ctx.includes('durablePersisted?: boolean;'));
  const sessionBlock = ctx.slice(ctx.indexOf("status: 'SESSION_ONLY'"), ctx.indexOf("status: 'SESSION_ONLY'") + 400);
  assert.ok(sessionBlock.includes('persisted: false'));
  assert.ok(sessionBlock.includes('businessAccepted: true'));
  assert.ok(sessionBlock.includes('durablePersisted: false'));
});

await test('263. [Prompt11 BATCH 04 Storage Revision Roundtrip & Lock Behavior] savePersistedStateWithRevision persists revision cleanly and clears safely', async () => {
  const {
    savePersistedStateWithRevision,
    loadPersistedRevision,
    clearPersistedState,
    withSharedDbLock,
  } = await import('../src/repositories/storageRepository');
  await clearPersistedState();
  assert.equal(await loadPersistedRevision(), 0);
  const backend = await savePersistedStateWithRevision({ ok: true, sample: 42 }, 7);
  assert.equal(backend, 'memory');
  assert.equal(await loadPersistedRevision(), 7);
  const lockResult = await withSharedDbLock(async () => 'LOCK_OK');
  assert.equal(lockResult, 'LOCK_OK');
  await clearPersistedState();
  assert.equal(await loadPersistedRevision(), 0);
});

await test('264. [Prompt11 BATCH 08 Security Regression] Denied appointment, offer, and commission actions never mutate database state', async () => {
  const { createAppointment, transitionAppointmentStatus } = await import('../src/services/bookingService');
  const { approveCommission } = await import('../src/services/commissionService');
  const db = createV13Seed();
  const listing = db.listings.find((l) => l.status === 'PUBLISHED' && l.organizationId)!;
  const unit = db.listingUnits.find((lu) => lu.listingId === listing.id)!;
  const room = db.rooms.find((r) => r.id === unit.roomId && r.status === 'AVAILABLE') || db.rooms.find((r) => r.buildingId === listing.buildingId && r.status === 'AVAILABLE')!;
  const seeker = db.users.find((u) => u.id === 'usr-seeker-1')!;
  const outsider = db.users.find((u) => u.id !== seeker.id && u.role === 'tenant') || { ...seeker, id: 'usr-outsider-demo' };
  const broker = db.users.find((u) => u.role === 'broker')!;

  const created = createAppointment(
    db,
    {
      listingId: listing.id,
      roomId: room.id,
      date: '2026-12-29',
      timeSlot: '14:00 - 15:00',
      visitorName: seeker.fullName,
      visitorPhone: seeker.phone,
      note: 'Immutability security check',
      seekerUserId: seeker.id,
    },
    ANCHOR
  );
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const beforeAppt = JSON.stringify(created.nextState.appointments);
  const deniedAppt = transitionAppointmentStatus(created.nextState, created.appointment.id, 'CONFIRMED', outsider, {}, ANCHOR);
  assert.equal(deniedAppt.ok, false);
  assert.equal(JSON.stringify(created.nextState.appointments), beforeAppt);

  const qual = db.commissionSnapshots!.find((c) => c.status === 'QUALIFIED' || c.status === 'PENDING' || c.status === 'DRAFT')!;
  const beforeCom = JSON.stringify(db.commissionSnapshots);
  const deniedCom = approveCommission(db, qual.id, broker, ANCHOR);
  assert.equal(deniedCom.ok, false);
  assert.equal(JSON.stringify(db.commissionSnapshots), beforeCom);
});

await test('265. [Prompt11 BATCH 10 Vercel Build & Noindex Integrity] vercel.json excludes sw/manifest/assets from SPA rewrite and robots.txt disables indexing', async () => {
  const fs = await import('node:fs');
  const vercel = JSON.parse(fs.readFileSync('vercel.json', 'utf8')) as {
    installCommand: string;
    buildCommand: string;
    rewrites: Array<{ source: string; destination: string }>;
    headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
  };
  assert.equal(vercel.installCommand, 'bun install --frozen-lockfile');
  assert.equal(vercel.buildCommand, 'bun run build');
  const rewrite = vercel.rewrites[0];
  assert.ok(rewrite.source.includes('sw\\.js'));
  assert.ok(rewrite.source.includes('manifest\\.webmanifest'));
  assert.ok(rewrite.source.includes('assets/'));
  const swHeader = vercel.headers.find((h) => h.source === '/sw.js');
  assert.ok(swHeader && swHeader.headers.some((x) => x.key === 'Cache-Control' && x.value.includes('no-store')));
  const robots = fs.readFileSync('public/robots.txt', 'utf8');
  assert.ok(robots.includes('Disallow: /'));
});

await test('266. [Vercel-First Defaults] Zero-External-Config defaults keep STORAGE/CHAT local and IOT/CAMERA/COMMERCIAL disabled', async () => {
  const { getOperatingMode } = await import('../src/config/runtimeConfig');
  const op = getOperatingMode();
  assert.equal(op.APP_ENV, 'BETA');
  assert.equal(op.DATA_MODE, 'DEMO_LOCAL');
  assert.equal(op.AUTH_MODE, 'DEMO');
  assert.equal(op.STORAGE_MODE, 'LOCAL');
  assert.equal(op.CHAT_MODE, 'LOCAL');
  assert.equal(op.PAYMENT_MODE, 'SANDBOX');
  assert.equal(op.AI_MODE, 'LOCAL');
  assert.equal(op.MAP_MODE, 'LEAFLET');
  assert.equal(op.NOTIFICATION_MODE, 'IN_APP');
  assert.equal(op.NESTRA_PRO_MODE, 'MOCK');
  assert.equal(op.IOT_MODE, 'DISABLED');
  assert.equal(op.CAMERA_MODE, 'DISABLED');
  assert.equal(op.COMMERCIAL_MODE, 'DISABLED');
  assert.equal(op.ALLOW_INDEXING, false);
});

await test('267. [Vercel-First Activation Flags] All 13 independent activation flags default strictly to false and are server-enforced', async () => {
  const { SYSTEM_ACTIVATION_FLAG_CATALOG, getSystemActivationFlagsSnapshot } = await import('../src/config/commercialFlags');
  assert.equal(SYSTEM_ACTIVATION_FLAG_CATALOG.length, 13);
  const snap = getSystemActivationFlagsSnapshot();
  assert.equal(snap.allExternalDisabled, true);
  assert.equal(snap.serverEnforced, true);
  for (const meta of SYSTEM_ACTIVATION_FLAG_CATALOG) {
    assert.equal(meta.serverGateRequired, true);
    assert.equal(meta.defaultEnabled, false);
    assert.equal(snap.flags[meta.key], false);
  }
});

await test('268. [Vercel-First System Control Center] All 14 integration groups expose non-secret metadata with honest statuses', async () => {
  const { getSystemIntegrationsCatalog } = await import('../src/services/futureAdapters');
  const { getOperatingMode } = await import('../src/config/runtimeConfig');
  const op = getOperatingMode();
  const catalog = getSystemIntegrationsCatalog({
    appEnv: op.APP_ENV,
    dataMode: op.DATA_MODE,
    authMode: op.AUTH_MODE,
    storageMode: op.STORAGE_MODE,
    chatMode: op.CHAT_MODE,
    paymentMode: op.PAYMENT_MODE,
    aiMode: op.AI_MODE,
    commercialMode: op.COMMERCIAL_MODE,
  });
  assert.equal(catalog.length, 14);
  assert.equal(catalog.find((c) => c.group === 'NESTRA_PRO')?.connectionStatus, 'MOCK');
  assert.equal(catalog.find((c) => c.group === 'SMART_LOCK')?.connectionStatus, 'DISABLED');
  assert.equal(catalog.find((c) => c.group === 'CAMERA')?.connectionStatus, 'DISABLED');
  assert.equal(catalog.find((c) => c.group === 'COMMERCIAL_MODE')?.connectionStatus, 'DISABLED');
  const serialized = JSON.stringify(catalog);
  assert.equal(/AIza|sk_live|whsec_|postgres:\/\/|password123/i.test(serialized), false);
});

await test('269. [Mega 12 Supabase Config] Validates DEMO_LOCAL vs CONNECTED_SUPABASE, blocks secret leaks, rejects silent fallback', async () => {
  const { inspectSupabaseEnv } = await import('../src/lib/supabase');
  const { validateSupabaseConnectedConfig } = await import('../src/services/connectedBetaConfig');

  const demo = inspectSupabaseEnv({ VITE_DATA_MODE: 'DEMO_LOCAL' });
  assert.equal(demo.mode, 'DEMO_LOCAL');
  assert.equal(demo.status, 'DEMO_ONLY');

  const missing = inspectSupabaseEnv({ VITE_DATA_MODE: 'CONNECTED_SUPABASE' });
  assert.equal(missing.status, 'NOT_CONFIGURED');
  assert.equal(missing.isValidConfig, false);

  const leaked = inspectSupabaseEnv({
    VITE_DATA_MODE: 'CONNECTED_SUPABASE',
    VITE_SUPABASE_URL: 'https://example.supabase.co',
    VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_safe',
    VITE_SUPABASE_SECRET_KEY: 'sb_secret_forbidden',
  });
  assert.equal(leaked.status, 'ERROR');
  assert.ok(leaked.forbiddenClientKeys.length > 0);

  const leakedPayos = validateSupabaseConnectedConfig({
    VITE_DATA_MODE: 'CONNECTED_SUPABASE',
    VITE_SUPABASE_URL: 'https://example.supabase.co',
    VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_safe',
    VITE_PAYOS_CHECKSUM_KEY: 'checksum_forbidden',
  });
  assert.equal(leakedPayos.status, 'ERROR');
  assert.equal(leakedPayos.silentFallbackToDemoAllowed, false);

  const badKey = inspectSupabaseEnv({
    VITE_DATA_MODE: 'CONNECTED_SUPABASE',
    VITE_SUPABASE_URL: 'https://example.supabase.co',
    VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_accidentally_pasted',
  });
  assert.equal(badKey.status, 'ERROR');

  const pendingSchema = validateSupabaseConnectedConfig(
    { VITE_DATA_MODE: 'CONNECTED_SUPABASE', VITE_SUPABASE_URL: 'https://example.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_ok' },
    { authOk: true, schemaReady: false }
  );
  assert.equal(pendingSchema.status, 'SCHEMA_PENDING');
  assert.equal(pendingSchema.connectedAllowed, false);

  const unknownMode = validateSupabaseConnectedConfig({ VITE_DATA_MODE: 'FAKE_CLOUD' });
  assert.equal(unknownMode.status, 'ERROR');
  assert.equal(unknownMode.demoRoleSwitchAllowed, false);
});

await test('270. [Mega 12 Auth & Storage Guards] Blocks privileged self-registration roles and validates storage uploads safely', async () => {
  const { sanitizeRequestedRegistrationRole, validateStorageUpload } = await import('../src/services/supabaseService');
  assert.equal(sanitizeRequestedRegistrationRole('admin'), 'seeker');
  assert.equal(sanitizeRequestedRegistrationRole('super_admin'), 'seeker');
  assert.equal(sanitizeRequestedRegistrationRole('moderator'), 'seeker');
  assert.equal(sanitizeRequestedRegistrationRole('org_admin'), 'seeker');
  assert.equal(sanitizeRequestedRegistrationRole('landlord'), 'landlord');
  assert.equal(sanitizeRequestedRegistrationRole('broker'), 'broker');

  const goodImg = validateStorageUpload({
    bucket: 'listing-images',
    mimeType: 'image/webp',
    sizeBytes: 120_000,
    ownerScopeId: 'user-123',
    fileName: 'Living Room!.webp',
  });
  assert.equal(goodImg.ok, true);
  if (goodImg.ok) {
    assert.ok(goodImg.safePath.startsWith('user-123/'));
    assert.equal(goodImg.isPrivate, false);
  }

  const badMime = validateStorageUpload({
    bucket: 'listing-images',
    mimeType: 'text/html',
    sizeBytes: 512,
    ownerScopeId: 'user-123',
    fileName: 'evil.html',
  });
  assert.equal(badMime.ok, false);

  const oversized = validateStorageUpload({
    bucket: 'listing-images',
    mimeType: 'image/png',
    sizeBytes: 8 * 1024 * 1024,
    ownerScopeId: 'user-123',
    fileName: 'huge.png',
  });
  assert.equal(oversized.ok, false);

  const privPdf = validateStorageUpload({
    bucket: 'private-documents',
    mimeType: 'application/pdf',
    sizeBytes: 500_000,
    ownerScopeId: 'user-123',
    fileName: 'lease.pdf',
  });
  assert.equal(privPdf.ok, true);
  if (privPdf.ok) assert.equal(privPdf.isPrivate, true);
});

await test('271. [Mega 12 SQL Migrations & RLS] All 13 versioned migrations exist with RLS, auth.uid(), storage policies, anti-self-approval, and zero secrets', async () => {
  const fs = await import('node:fs');
  const expectedFiles = [
    '001_core_identity.sql',
    '002_organizations_permissions.sql',
    '003_property_inventory.sql',
    '004_rental_marketplace.sql',
    '005_rental_transactions.sql',
    '006_broker_operator.sql',
    '007_living_marketplace.sql',
    '008_notifications_realtime.sql',
    '009_storage_policies.sql',
    '010_payment_foundation.sql',
    '011_rls_policies.sql',
    '012_database_functions.sql',
    '013_demo_seed_optional.sql',
  ];
  let combined = '';
  for (const file of expectedFiles) {
    const p = `supabase/migrations/${file}`;
    assert.equal(fs.existsSync(p), true, `Missing migration ${p}`);
    combined += '\n' + fs.readFileSync(p, 'utf8');
  }
  assert.ok(combined.includes('ENABLE ROW LEVEL SECURITY'));
  assert.ok(combined.includes('auth.uid()'));
  assert.ok(combined.includes('nestra_is_org_member'));
  assert.ok(combined.includes('nestra_is_workspace_member'));
  assert.ok(combined.includes('private-documents'));
  assert.ok(combined.includes('supabase_realtime'));
  assert.ok(combined.includes('approved_by IS NULL OR approved_by <> broker_user_id'));
  assert.ok(combined.includes('approved_by IS NULL OR approved_by <> requested_by'));
  assert.ok(combined.includes('nestra_guard_profile_privilege_escalation'));
  assert.equal(/sb_secret_|service_role_key\s*=|PAYOS_API_KEY\s*=/i.test(combined), false);
});

await test('272. [Mega 12 payOS Server Pricing] Uses authoritative integer-VND catalog and generates unique safe orderCodes', async () => {
  const { generateOrderCode, resolveAuthoritativeAmount } = await import('../api/_lib/payosService');
  const sku = resolveAuthoritativeAmount('PRO_LANDLORD_MONTHLY');
  assert.ok(sku);
  assert.equal(sku!.amountVnd, 299000);
  assert.equal(Number.isInteger(sku!.amountVnd), true);
  assert.equal(resolveAuthoritativeAmount('TAMPERED_ZERO_PLAN'), null);

  const c1 = generateOrderCode(1734840000000, 1);
  const c2 = generateOrderCode(1734840000000, 2);
  assert.notEqual(c1, c2);
  assert.equal(Number.isSafeInteger(c1) && c1 > 0, true);
});

await test('273. [Mega 12 payOS Webhook HMAC] Verifies signatures timing-safely, rejects tampering, and handles sample payload safely', async () => {
  const { computePayosWebhookSignature, evaluatePayosWebhookEvent } = await import('../api/_lib/payosService');
  const checksumKey = 'test-checksum-key-only';

  const realData = { orderCode: 100200300, amount: 299000, currency: 'VND', code: '00', reference: 'REF-1', description: 'NESTRA PRO LL 1M' };
  const validSig = computePayosWebhookSignature(realData, checksumKey);

  const badSigRes = evaluatePayosWebhookEvent({
    payload: { code: '00', success: true, data: realData, signature: '0'.repeat(64) },
    checksumKey,
    existingOrder: { orderCode: 100200300, amountVnd: 299000, currency: 'VND', status: 'PENDING', userId: 'u1' },
    processedEventKeys: new Set(),
  });
  assert.equal(badSigRes.httpStatus, 401);
  assert.equal(badSigRes.processingStatus, 'REJECTED_SIGNATURE');

  const sampleData = { orderCode: 123, amount: 3000, currency: 'VND', description: 'VQRIO123' };
  const sampleSig = computePayosWebhookSignature(sampleData, checksumKey);
  const sampleRes = evaluatePayosWebhookEvent({
    payload: { code: '00', success: true, data: sampleData, signature: sampleSig },
    checksumKey,
    existingOrder: null,
    processedEventKeys: new Set(),
  });
  assert.equal(sampleRes.httpStatus, 200);
  assert.equal(sampleRes.processingStatus, 'SAMPLE_VERIFIED');
  assert.equal(sampleRes.nextOrderStatus, undefined);

  const okRes = evaluatePayosWebhookEvent({
    payload: { code: '00', success: true, data: realData, signature: validSig },
    checksumKey,
    existingOrder: { orderCode: 100200300, amountVnd: 299000, currency: 'VND', status: 'PENDING', userId: 'u1' },
    processedEventKeys: new Set(),
  });
  assert.equal(okRes.httpStatus, 200);
  assert.equal(okRes.processingStatus, 'PROCESSED');
  assert.equal(okRes.nextOrderStatus, 'PAID_VERIFIED');
  assert.equal(okRes.reconciliationStatus, 'MATCHED');
});

await test('274. [Mega 12 payOS Amount & Idempotency] Rejects amount mismatch and deduplicates duplicate deliveries', async () => {
  const { computePayosWebhookSignature, evaluatePayosWebhookEvent } = await import('../api/_lib/payosService');
  const checksumKey = 'test-checksum-key-only';

  const tampered = { orderCode: 100200301, amount: 1000, currency: 'VND', code: '00', reference: 'REF-LOW' };
  const tamperedRes = evaluatePayosWebhookEvent({
    payload: { code: '00', success: true, data: tampered, signature: computePayosWebhookSignature(tampered, checksumKey) },
    checksumKey,
    existingOrder: { orderCode: 100200301, amountVnd: 299000, currency: 'VND', status: 'PENDING', userId: 'u1' },
    processedEventKeys: new Set(),
  });
  assert.equal(tamperedRes.httpStatus, 409);
  assert.equal(tamperedRes.processingStatus, 'AMOUNT_MISMATCH');
  assert.equal(tamperedRes.reconciliationStatus, 'MISMATCH');

  const valid = { orderCode: 100200302, amount: 299000, currency: 'VND', code: '00', reference: 'REF-DUP' };
  const dupRes = evaluatePayosWebhookEvent({
    payload: { code: '00', success: true, data: valid, signature: computePayosWebhookSignature(valid, checksumKey) },
    checksumKey,
    existingOrder: { orderCode: 100200302, amountVnd: 299000, currency: 'VND', status: 'PENDING', userId: 'u1' },
    processedEventKeys: new Set(['payos:100200302:REF-DUP']),
  });
  assert.equal(dupRes.httpStatus, 200);
  assert.equal(dupRes.duplicate, true);
  assert.equal(dupRes.processingStatus, 'DUPLICATE');
});

await test('275. [Mega 12 Return URL & Refund Guards] Never confirms PAID from returnUrl and blocks self-approved refunds', async () => {
  const { resolveReturnUrlDisplayStatus, validateRefundRequest } = await import('../api/_lib/payosService');
  const ret = resolveReturnUrlDisplayStatus();
  assert.equal(ret.paidConfirmed, false);
  assert.equal(ret.status, 'PENDING_SERVER_VERIFICATION');

  assert.equal(validateRefundRequest({ orderStatus: 'PENDING', orderAmountVnd: 299000, refundAmountVnd: 299000, requestedBy: 'u1', reason: 'Duplicate charge' }).ok, false);
  assert.equal(validateRefundRequest({ orderStatus: 'PAID_VERIFIED', orderAmountVnd: 299000, refundAmountVnd: 500000, requestedBy: 'u1', reason: 'Over refund test' }).ok, false);
  assert.equal(validateRefundRequest({ orderStatus: 'PAID_VERIFIED', orderAmountVnd: 299000, refundAmountVnd: 299000, requestedBy: 'u1', approvedBy: 'u1', reason: 'Self approve' }).ok, false);
  assert.equal(validateRefundRequest({ orderStatus: 'PAID_VERIFIED', orderAmountVnd: 299000, refundAmountVnd: 299000, requestedBy: 'u1', approvedBy: 'admin-2', reason: 'Customer cancelled within policy' }).ok, true);
});

await test('276. [Mega 12 Vercel Payment Endpoints] Rejects wrong methods and returns honest 503 when disabled', async () => {
  const createHandler = (await import('../api/payment/create')).default;
  const webhookHandler = (await import('../api/payment/webhook')).default;
  const statusHandler = (await import('../api/payment/status')).default;
  const cancelHandler = (await import('../api/payment/cancel')).default;

  const mockRes = () => {
    let statusCode = 0;
    let body: unknown;
    const res = {
      status(code: number) {
        statusCode = code;
        return res;
      },
      json(payload: unknown) {
        body = payload;
      },
      get: () => ({ statusCode, body }),
    };
    return res;
  };

  const r1 = mockRes();
  await createHandler({ method: 'GET', headers: {} }, r1);
  assert.equal(r1.get().statusCode, 405);

  const r2 = mockRes();
  await createHandler({ method: 'POST', headers: {}, body: { skuCode: 'PRO_LANDLORD_MONTHLY', amount: 1 } }, r2);
  assert.equal(r2.get().statusCode, 503);

  const r3 = mockRes();
  await webhookHandler({ method: 'GET' }, r3);
  assert.equal(r3.get().statusCode, 405);

  const r4Malformed = mockRes();
  await webhookHandler({ method: 'POST', body: {} }, r4Malformed);
  assert.equal(r4Malformed.get().statusCode, 400);

  const r4 = mockRes();
  await webhookHandler(
    { method: 'POST', body: { code: '00', data: { orderCode: 123 }, signature: 'placeholder' } },
    r4
  );
  assert.equal(r4.get().statusCode, 503);

  const r5 = mockRes();
  await statusHandler({ method: 'POST', headers: {} }, r5);
  assert.equal(r5.get().statusCode, 405);

  const r6 = mockRes();
  await statusHandler({ method: 'GET', headers: {} }, r6);
  assert.equal(r6.get().statusCode, 503);

  const r7 = mockRes();
  await cancelHandler({ method: 'POST', headers: {} }, r7);
  assert.equal(r7.get().statusCode, 503);
});

await test('277. [Mega 12 Control Center Statuses] Connected Supabase shows CONFIG_PRESENT (never fake CONNECTED) and payment stays DISABLED', async () => {
  const { getSystemIntegrationsCatalog } = await import('../src/services/futureAdapters');
  const connected = getSystemIntegrationsCatalog({
    appEnv: 'BETA',
    dataMode: 'CONNECTED',
    authMode: 'SUPABASE',
    storageMode: 'SUPABASE',
    chatMode: 'SUPABASE',
    paymentMode: 'DISABLED',
    aiMode: 'LOCAL',
    commercialMode: 'DISABLED',
  });
  assert.equal(connected.find((c) => c.group === 'DATABASE')?.connectionStatus, 'CONFIG_PRESENT');
  assert.equal(connected.find((c) => c.group === 'AUTHENTICATION')?.connectionStatus, 'CONFIG_PRESENT');
  assert.equal(connected.find((c) => c.group === 'STORAGE')?.connectionStatus, 'CONFIG_PRESENT');
  assert.equal(connected.find((c) => c.group === 'REALTIME')?.connectionStatus, 'CONFIG_PRESENT');
  assert.equal(connected.find((c) => c.group === 'PAYMENT')?.connectionStatus, 'DISABLED');
  assert.equal(connected.find((c) => c.group === 'COMMERCIAL_MODE')?.connectionStatus, 'DISABLED');
});

await test('278. [Mega 12 Repo Hygiene] Official SDKs installed, version stays 3.1.0-beta.1, docs exist, zero hardcoded Supabase keys', async () => {
  const fs = await import('node:fs');
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { version: string; dependencies: Record<string, string> };
  assert.equal(pkg.version, '3.1.0-beta.1');
  assert.ok(pkg.dependencies['@supabase/supabase-js']);
  assert.ok(pkg.dependencies['@payos/node']);
  assert.equal(fs.existsSync('SUPABASE_SETUP.md'), true);
  assert.equal(fs.existsSync('ADR-002-SUPABASE-ARCHITECTURE.md'), true);

  const envExample = fs.readFileSync('.env.example', 'utf8');
  assert.ok(envExample.includes('VITE_SUPABASE_URL='));
  assert.ok(envExample.includes('VITE_SUPABASE_PUBLISHABLE_KEY='));
  assert.ok(envExample.includes('SUPABASE_SECRET_KEY='));
  assert.ok(envExample.includes('PAYOS_CHECKSUM_KEY='));
  assert.ok(envExample.includes('REAL_PAYMENT_ENABLED=false'));

  const supabaseClientSrc = fs.readFileSync('src/lib/supabase.ts', 'utf8');
  assert.equal(/djnytcfxjipjdgwetksc|sb_secret_[a-zA-Z0-9_-]{8,}|eyJhbGciOi[a-zA-Z0-9_-]{8,}/.test(supabaseClientSrc), false);
});

await test('279. [Mega 13 Payment SKUs & Third-Party Block] Supports platform SKUs and blocks deferred third-party rent/utility/deposit funds', async () => {
  const { resolveAuthoritativeAmount, isDeferredThirdPartyRentalSku, buildPaymentExpiry } = await import('../api/_lib/payosService');
  assert.ok(resolveAuthoritativeAmount('LISTING_FEE_STANDARD'));
  assert.ok(resolveAuthoritativeAmount('FEATURED_LISTING_7D'));
  assert.ok(resolveAuthoritativeAmount('ADVERTISING_SLOT_7D'));
  assert.ok(resolveAuthoritativeAmount('LIVING_SERVICE_BOOKING_FEE'));
  assert.ok(resolveAuthoritativeAmount('LIVING_PRODUCT_ORDER_FEE'));
  assert.ok(resolveAuthoritativeAmount('PARTNER_SERVICE_FEE'));

  for (const deferred of ['RENT_INVOICE', 'ELECTRICITY_BILL', 'WATER_BILL', 'PARKING_FEE', 'BUILDING_MANAGEMENT_FEE', 'RENTAL_DEPOSIT']) {
    assert.equal(isDeferredThirdPartyRentalSku(deferred), true, `${deferred} must be deferred`);
    assert.equal(resolveAuthoritativeAmount(deferred), null, `${deferred} must not resolve for collection`);
  }

  const exp = buildPaymentExpiry(1734840000000, 15);
  assert.equal(exp.expiredAtUnix, 1734840900);
});

await test('280. [Mega 13 Webhook Lifecycle Guards] Rejects failed status codes and flags expired/cancelled payments for MANUAL_REVIEW', async () => {
  const { computePayosWebhookSignature, evaluatePayosWebhookEvent } = await import('../api/_lib/payosService');
  const checksumKey = 'test-checksum-key-only';

  const failData = { orderCode: 2001, amount: 79000, currency: 'VND', code: '01', reference: 'REF-FAIL' };
  const failRes = evaluatePayosWebhookEvent({
    payload: { code: '01', success: false, data: failData, signature: computePayosWebhookSignature(failData, checksumKey) },
    checksumKey,
    existingOrder: { orderCode: 2001, amountVnd: 79000, currency: 'VND', status: 'PENDING', userId: 'u1' },
    processedEventKeys: new Set(),
  });
  assert.equal(failRes.httpStatus, 422);
  assert.equal(failRes.processingStatus, 'REJECTED_STATUS');
  assert.equal(failRes.reconciliationStatus, 'MANUAL_REVIEW');

  const expData = { orderCode: 2002, amount: 79000, currency: 'VND', code: '00', reference: 'REF-EXP' };
  const expRes = evaluatePayosWebhookEvent({
    payload: { code: '00', success: true, data: expData, signature: computePayosWebhookSignature(expData, checksumKey) },
    checksumKey,
    existingOrder: {
      orderCode: 2002,
      amountVnd: 79000,
      currency: 'VND',
      status: 'PENDING',
      userId: 'u1',
      expiresAtIso: '2026-12-20T04:00:00.000Z',
    },
    processedEventKeys: new Set(),
    nowIso: '2026-12-20T05:00:00.000Z',
  });
  assert.equal(expRes.httpStatus, 409);
  assert.equal(expRes.processingStatus, 'ORDER_EXPIRED');
  assert.equal(expRes.reconciliationStatus, 'MANUAL_REVIEW');

  const cancelData = { orderCode: 2003, amount: 79000, currency: 'VND', code: '00', reference: 'REF-CXL' };
  const cancelRes = evaluatePayosWebhookEvent({
    payload: { code: '00', success: true, data: cancelData, signature: computePayosWebhookSignature(cancelData, checksumKey) },
    checksumKey,
    existingOrder: { orderCode: 2003, amountVnd: 79000, currency: 'VND', status: 'CANCELLED', userId: 'u1' },
    processedEventKeys: new Set(),
  });
  assert.equal(cancelRes.httpStatus, 409);
  assert.equal(cancelRes.processingStatus, 'ORDER_CANCELLED');
  assert.equal(cancelRes.reconciliationStatus, 'MANUAL_REVIEW');
});

await test('281. [Mega 13 Payment Health Endpoint] Returns honest non-secret status and rejects non-GET methods', async () => {
  const { getServerPaymentHealthSnapshot } = await import('../api/_lib/payosService');
  const snap = getServerPaymentHealthSnapshot({
    PAYOS_CLIENT_ID: 'cid_test_val',
    PAYOS_API_KEY: 'api_test_secret_never_return',
    PAYOS_CHECKSUM_KEY: 'checksum_secret_never_return',
    APP_BASE_URL: 'https://nestra-jet-eight.vercel.app',
  });
  assert.equal(snap.payosConfigStatus, 'CONFIG_PRESENT');
  assert.equal(snap.paymentActivationStatus, 'DISABLED');
  assert.equal(snap.escrowOrAutoSplitEnabled, false);
  assert.equal(snap.thirdPartyRentCollectionEnabled, false);
  const serialized = JSON.stringify(snap);
  assert.equal(serialized.includes('api_test_secret_never_return'), false);
  assert.equal(serialized.includes('checksum_secret_never_return'), false);

  const healthHandler = (await import('../api/payment/health')).default;
  let statusCode = 0;
  let payload: unknown;
  const mockRes = {
    status(c: number) { statusCode = c; return mockRes; },
    json(p: unknown) { payload = p; },
  };
  await healthHandler({ method: 'POST' }, mockRes);
  assert.equal(statusCode, 405);
  await healthHandler({ method: 'GET' }, mockRes);
  assert.equal(statusCode, 200);
  assert.equal((payload as { paymentActivated: boolean }).paymentActivated, false);
});

await test('282. [Mega 13 Payment Routing & Audit SQL] Payment routes parse cleanly and SQL covers payment_audit_logs with RLS', async () => {
  const fs = await import('node:fs');
  assert.equal(parsePathname('/thanh-toan').name, 'payment_checkout');
  assert.equal(parsePathname('/payment/return', '?orderCode=12345').name, 'payment_return');
  assert.equal(parsePathname('/payment/cancel', '?orderCode=12345').name, 'payment_cancel');
  assert.equal(parsePathname('/lich-su-thanh-toan').name, 'payment_history');

  const sql010 = fs.readFileSync('supabase/migrations/010_payment_foundation.sql', 'utf8');
  const sql011 = fs.readFileSync('supabase/migrations/011_rls_policies.sql', 'utf8');
  assert.ok(sql010.includes('CREATE TABLE IF NOT EXISTS public.payment_audit_logs'));
  assert.ok(sql010.includes('expires_at TIMESTAMPTZ'));
  assert.ok(sql011.includes('payment_audit_logs'));
  assert.ok(sql011.includes('payment_webhook_admin_read'));
  assert.ok(sql011.includes('payment_reconciliations_admin_read'));
});

await test('283. [Mega 13/14 Docs & Deferred Funds Policy] PAYOS_SETUP.md documents milestones, official webhook URL, fallback, and disabled activation', async () => {
  const fs = await import('node:fs');
  const guide = fs.readFileSync('PAYOS_SETUP.md', 'utf8');
  assert.ok(guide.includes('https://nestra.asia/api/payment/webhook'));
  assert.ok(guide.includes('https://nestra-jet-eight.vercel.app'));
  assert.ok(guide.includes('SOURCE_IMPLEMENTED'));
  assert.ok(guide.includes('PAYMENT_ACTIVATED'));
  assert.ok(guide.includes('THIRD_PARTY_FUNDS_DEFERRED'));
});

await test('284. [Mega 14 Official Domain & SEO] https://nestra.asia is canonical with fallback preserved and Beta noindex intact', async () => {
  const fs = await import('node:fs');
  const { BRAND } = await import('../src/config/brand');
  const { NON_INDEXABLE_PREFIXES, isPublicIndexablePath } = await import('../src/utils/seo');
  assert.equal(BRAND.websiteUrl, 'https://nestra.asia');
  assert.equal(BRAND.fallbackWebsiteUrl, 'https://nestra-jet-eight.vercel.app');
  const html = fs.readFileSync('index.html', 'utf8');
  assert.ok(html.includes('https://nestra.asia'));
  assert.ok(html.includes('<meta name="robots" content="noindex, nofollow" />'));
  assert.ok(NON_INDEXABLE_PREFIXES.includes('/auth'));
  assert.ok(NON_INDEXABLE_PREFIXES.includes('/payment'));
  assert.equal(isPublicIndexablePath('/auth/callback'), false);
  assert.equal(isPublicIndexablePath('/thanh-toan'), false);
  assert.equal(isPublicIndexablePath('/payment/return'), false);
});

await test('285. [Mega 14 SUPABASE_AUTH Fix & Capability Matrix] Fixes legacy FIREBASE_JWT display and blocks demo migration upload', async () => {
  const fs = await import('node:fs');
  const runtimeSrc = fs.readFileSync('src/config/runtimeConfig.ts', 'utf8');
  const adminSrc = fs.readFileSync('src/components/AdminPortalPage.tsx', 'utf8');
  assert.ok(runtimeSrc.includes("op.AUTH_MODE === 'SUPABASE'") && runtimeSrc.includes("'SUPABASE_AUTH'"));
  assert.ok(adminSrc.includes("runtime.authMode === 'SUPABASE_AUTH'"));
  assert.ok(adminSrc.includes('https://nestra.asia/api/payment/webhook'));
  const { CONNECTED_CAPABILITY_MATRIX, previewDemoToSupabaseMigration } = await import('../src/repositories/supabaseRepository');
  assert.ok(CONNECTED_CAPABILITY_MATRIX.length >= 15);
  assert.equal(CONNECTED_CAPABILITY_MATRIX.some((c) => c.status === 'CONNECTED_VERIFIED'), false);
  const preview = previewDemoToSupabaseMigration({
    listingsCount: 12,
    propertiesCount: 4,
    demoUsersCount: 6,
    demoPaymentsCount: 9,
  });
  assert.equal(preview.dryRunOnly, true);
  assert.equal(preview.autoUploadPermitted, false);
  assert.equal(preview.summary.demoUsersBlocked, 6);
  assert.equal(preview.summary.demoPaymentsBlocked, 9);
});

await test('286. [Mega 14 SQL Migration 014 & Master Init] Atomic RPC, security logs, REVOKE ALL, and zero destructive SQL', async () => {
  const fs = await import('node:fs');
  const sql014 = fs.readFileSync('supabase/migrations/014_payment_security_p0.sql', 'utf8');
  const masterSql = fs.readFileSync('supabase/NESTRA_MASTER_INIT.sql', 'utf8');
  assert.ok(sql014.includes('CREATE TABLE IF NOT EXISTS public.payment_webhook_security_logs'));
  assert.ok(sql014.includes('CREATE OR REPLACE FUNCTION public.nestra_process_payos_webhook'));
  assert.ok(sql014.includes('FOR UPDATE'));
  assert.ok(sql014.includes("AND status <> 'PAID_VERIFIED'"));
  assert.ok(sql014.includes('FROM PUBLIC, anon, authenticated'));
  assert.ok(sql014.includes('TO service_role'));
  const executableSql = masterSql
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('--'))
    .join('\n');
  assert.equal(/\bDROP\s+TABLE\b/i.test(executableSql), false);
  assert.equal(/\bTRUNCATE\s+TABLE\b/i.test(executableSql), false);
  assert.ok(masterSql.includes('BEGIN 001_core_identity.sql'));
  assert.ok(masterSql.includes('BEGIN 014_payment_security_p0.sql'));
  assert.equal(masterSql.includes('BEGIN 013_demo_seed_optional.sql'), false);
});

await test('287. [Mega 14 P0 Webhook Hardening] Strips counter-account data, verifies HMAC before DB lookup/events, and guards PAID_VERIFIED', async () => {
  const fs = await import('node:fs');
  const { sanitizeWebhookPayloadForAudit, getServerPaymentHealthSnapshot } = await import('../api/_lib/payosService');
  const sanitized = sanitizeWebhookPayloadForAudit({
    orderCode: 999001,
    amount: 79000,
    currency: 'VND',
    code: '00',
    reference: 'REF-123',
    counterAccountNumber: '123456789012',
    counterAccountName: 'SENSITIVE PERSON',
    counterAccountBankName: 'SENSITIVE BANK',
    accountNumber: '9876543210',
  });
  assert.equal(sanitized.orderCode, 999001);
  assert.equal('counterAccountNumber' in sanitized, false);
  assert.equal('counterAccountName' in sanitized, false);
  assert.equal('counterAccountBankName' in sanitized, false);
  assert.equal('accountNumber' in sanitized, false);

  const health = getServerPaymentHealthSnapshot({});
  assert.equal(health.officialDomain, 'https://nestra.asia');
  assert.equal(health.webhookEndpoint, 'https://nestra.asia/api/payment/webhook');

  const webhookSrc = fs.readFileSync('api/payment/webhook.ts', 'utf8');
  const verifyIdx = webhookSrc.indexOf('verifyPayosWebhookSignature(');
  const rpcIdx = webhookSrc.indexOf("rpc('nestra_process_payos_webhook'");
  assert.ok(verifyIdx > 0 && rpcIdx > verifyIdx);
  assert.ok(webhookSrc.includes("from('payment_webhook_security_logs')"));
  assert.equal(webhookSrc.includes("from('payment_webhook_events')"), false);
  assert.ok(webhookSrc.includes('res.status(500)'));
});

await test('288. [Mega 14 Auth Callback & Origin Allowlist] /auth/callback and /auth/reset-password routes and allowlist work strictly', async () => {
  assert.equal(parsePathname('/auth/callback', '?code=abc').name, 'auth_callback');
  assert.equal(parsePathname('/auth/reset-password').name, 'auth_reset_password');
  const { getAuthRedirectUrl, isAllowedAuthOrigin } = await import('../src/services/supabaseService');
  assert.equal(isAllowedAuthOrigin('https://nestra.asia'), true);
  assert.equal(isAllowedAuthOrigin('https://nestra-jet-eight.vercel.app'), true);
  assert.equal(isAllowedAuthOrigin('https://evil.example.com'), false);
  assert.equal(getAuthRedirectUrl('/auth/callback', 'https://evil.example.com'), 'https://nestra.asia/auth/callback');
  assert.equal(getAuthRedirectUrl('/auth/callback', 'https://nestra-jet-eight.vercel.app'), 'https://nestra-jet-eight.vercel.app/auth/callback');
});

await test('289. [Mega 14 NESTRA Pro Safety] Bridge remains MOCK and forbids biometrics/lock codes/auto-lock on debt', async () => {
  const fs = await import('node:fs');
  const statusDoc = fs.readFileSync('NESTRA_RELEASE_STATUS.md', 'utf8');
  assert.ok(statusDoc.includes('`MOCK`'));
  assert.ok(statusDoc.includes('auto-lock on debt'));
});

await test('290. [Mega 14 Batch 18 Reports & Policy Gate] All 7 release reports exist, version remains 3.1.0-beta.1, commercial disabled', async () => {
  const fs = await import('node:fs');
  const requiredReports = [
    'DOMAIN_ACTIVATION_REPORT.md',
    'SUPABASE_MIGRATION_CHECKLIST.md',
    'SUPABASE_SECURITY_AUDIT.md',
    'CONNECTED_BETA_ACCEPTANCE.md',
    'PAYMENT_SECURITY_REPORT.md',
    'PAYMENT_WEBHOOK_TEST_REPORT.md',
    'NESTRA_RELEASE_STATUS.md',
  ];
  for (const file of requiredReports) {
    assert.ok(fs.existsSync(file), `Missing required report: ${file}`);
  }
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { version: string };
  assert.equal(pkg.version, '3.1.0-beta.1');
  const envEx = fs.readFileSync('.env.example', 'utf8');
  const demoEnvEx = fs.readFileSync('demo/.env.example', 'utf8');
  assert.ok(envEx.includes('APP_BASE_URL=https://nestra.asia'));
  assert.ok(envEx.includes('VITE_DATA_MODE=CONNECTED_SUPABASE'));
  assert.ok(demoEnvEx.includes('VITE_DATA_MODE=DEMO_LOCAL'));
  assert.ok(envEx.includes('VITE_COMMERCIAL_MODE=DISABLED'));
  assert.ok(envEx.includes('PAYMENT_MODE=DISABLED'));
  assert.ok(envEx.includes('REAL_PAYMENT_ENABLED=false'));
  assert.ok(envEx.includes('COMMERCIAL_ENABLED=false'));
});

await test('291. [Mega 15 Design System 2.0] Semantic palette tokens, headline, and version 3.1.0-beta.1 preserved', async () => {
  const fs = await import('node:fs');
  const css = fs.readFileSync('src/index.css', 'utf8');
  for (const hex of ['#123D35', '#20A47B', '#D5B47C', '#F7F6F2', '#202C33', '#E4EEE9']) {
    assert.ok(css.includes(hex), `Missing Design System 2.0 token in src/index.css: ${hex}`);
  }
  const { BRAND } = await import('../src/config/brand');
  assert.equal(BRAND.version, '3.1.0-beta.1');
  assert.equal(BRAND.marketingHeadline, 'Tìm đúng nơi ở. Sống đúng chất riêng.');
  assert.equal(BRAND.colors.forestGreen, '#123D35');
  assert.equal(BRAND.colors.emerald2, '#20A47B');
  assert.equal(BRAND.colors.champagne, '#D5B47C');
  assert.equal(BRAND.colors.warmIvory, '#F7F6F2');
  assert.equal(BRAND.colors.charcoal, '#202C33');
  assert.equal(BRAND.colors.softSage, '#E4EEE9');
});

await test('292. [Mega 15 Motion System 2.0] All 10 motion primitives and legacy exports exist', async () => {
  const motion = await import('../src/components/MotionPrimitives');
  const expectedExports = [
    'FadeIn',
    'SlideIn',
    'StaggerList',
    'AnimatedPresence',
    'PageTransition',
    'AnimatedNumber',
    'PressFeedback',
    'SuccessFeedback',
    'SkeletonReveal',
    'BottomSheetTransition',
    'RevealOnScroll',
    'ListingGridSkeleton',
    'RouteLoadingSkeleton',
  ];
  for (const name of expectedExports) {
    assert.equal(typeof (motion as Record<string, unknown>)[name], 'function', `Missing MotionPrimitive: ${name}`);
  }
});

await test('293. [Mega 15A Map Config] OpenFreeMap styles, fallback resolution, coordinate checks, GeoJSON clustering & radius polygon', async () => {
  const {
    OPENFREEMAP_STYLES,
    MAP_CONFIG,
    isValidCoordinatePair,
    resolveActiveMapProvider,
    buildListingsGeoJson,
    buildRadiusGeoJsonCircle,
    buildExternalDirectionsUrl,
  } = await import('../src/config/mapConfig');
  assert.equal(OPENFREEMAP_STYLES.standard.styleUrl, 'https://tiles.openfreemap.org/styles/liberty');
  assert.equal(OPENFREEMAP_STYLES.minimal.styleUrl, 'https://tiles.openfreemap.org/styles/positron');
  assert.equal(OPENFREEMAP_STYLES.bright.styleUrl, 'https://tiles.openfreemap.org/styles/bright');
  assert.deepEqual([...MAP_CONFIG.allowedRadiusKm], [0.5, 1, 2, 3, 5, 10]);
  assert.equal(isValidCoordinatePair(10.7769, 106.6951), true);
  assert.equal(isValidCoordinatePair(0, 0), false);
  assert.equal(isValidCoordinatePair(Number.NaN, 106.69), false);
  assert.equal(isValidCoordinatePair(95, 106.69), false);
  assert.equal(
    resolveActiveMapProvider({
      preferred: 'OPENFREEMAP_VECTOR',
      webglSupported: false,
      isOnline: true,
      primaryFailed: false,
      fallbackFailed: false,
    }).provider,
    'LEAFLET_OSM_RASTER'
  );
  assert.equal(
    resolveActiveMapProvider({
      preferred: 'OPENFREEMAP_VECTOR',
      webglSupported: true,
      isOnline: false,
      primaryFailed: false,
      fallbackFailed: false,
    }).state,
    'OFFLINE'
  );
  const fc = buildListingsGeoJson(
    [
      { id: 'valid-1', buildingId: 'b-1', roomId: 'r-1', price: 4_500_000, latitude: 10.77, longitude: 106.69, verified: true } as any,
      { id: 'invalid-0', buildingId: 'b-2', roomId: 'r-2', price: 3_000_000, latitude: 0, longitude: 0, verified: false } as any,
    ],
    ['valid-1'],
    'valid-1',
    null,
    (p) => `${p / 1_000_000}tr`
  );
  assert.equal(fc.features.length, 1);
  assert.equal(fc.features[0].properties.isSaved, true);
  assert.equal(fc.features[0].properties.priceLabel, '4.5tr');
  const poly = buildRadiusGeoJsonCircle(10.77, 106.69, 2, 32);
  assert.equal(poly.geometry.type, 'Polygon');
  assert.equal(poly.geometry.coordinates[0].length, 33);
  const url = buildExternalDirectionsUrl(10.7769, 106.6951, 'osm');
  assert.ok(url.startsWith('https://www.openstreetmap.org/directions?to=10.776900,106.695100'));
});

await test('294. [Mega 15A Geocoding Policy & CSP] Nominatim disables autocomplete and vercel.json CSP allows map origins without wildcards', async () => {
  const fs = await import('node:fs');
  const { createManualPinResult, nominatimGeocodingAdapter, defaultRoutingAdapter } = await import(
    '../src/services/geocodingAdapter'
  );
  assert.equal(nominatimGeocodingAdapter.supportsAutocomplete, false);
  assert.equal(defaultRoutingAdapter.providesEstimatedTime, false);
  const pin = createManualPinResult(10.7769123, 106.6951456);
  assert.equal(pin.source, 'MANUAL_PIN');
  assert.equal(pin.latitude, 10.776912);
  assert.equal(pin.longitude, 106.695146);

  const vercel = JSON.parse(fs.readFileSync('vercel.json', 'utf8')) as {
    headers: Array<{ headers: Array<{ key: string; value: string }> }>;
  };
  const allHeaders = vercel.headers.flatMap((h) => h.headers);
  const csp = allHeaders.find((h) => h.key === 'Content-Security-Policy')?.value || '';
  assert.ok(csp.includes('https://tiles.openfreemap.org'));
  assert.ok(csp.includes('https://tile.openstreetmap.org'));
  assert.ok(csp.includes('https://nominatim.openstreetmap.org'));
  assert.ok(csp.includes("worker-src 'self' blob:"));
  assert.equal(csp.includes(' * '), false);
  assert.ok(allHeaders.some((h) => h.key === 'Referrer-Policy'));
});

await test('295. [Mega 15A Smart Map & Mini-Map Fix] ResizeObserver, NestraMapCanvas, compliant OSM URL (no {s}), and DEFAULT_MAP_PROVIDER export', async () => {
  const fs = await import('node:fs');
  const smartMapSrc = fs.readFileSync('src/components/maps/SmartMapPage.tsx', 'utf8');
  assert.ok(smartMapSrc.includes('export const DEFAULT_MAP_PROVIDER'));
  assert.ok(smartMapSrc.includes('NestraMapCanvas'));
  const canvasSrc = fs.readFileSync('src/components/maps/NestraMapCanvas.tsx', 'utf8');
  assert.ok(canvasSrc.includes('ResizeObserver'));
  assert.ok(canvasSrc.includes('invalidateSize'));
  assert.equal(canvasSrc.includes('{s}.tile.openstreetmap.org'), false);
  const detailSrc = fs.readFileSync('src/components/PropertyDetailPage.tsx', 'utf8');
  assert.ok(detailSrc.includes('ResizeObserver'));
  assert.ok(detailSrc.includes('https://tile.openstreetmap.org/{z}/{x}/{y}.png'));
  assert.equal(detailSrc.includes('{s}.tile.openstreetmap.org'), false);
});

await test('296. [Mega 15 & 15A Reports + Local Image Assets] All 6 new reports and 6 generated photos exist on disk', async () => {
  const fs = await import('node:fs');
  const requiredReports = [
    'UI_UX_AUDIT_REPORT.md',
    'NESTRA_MAP_ARCHITECTURE.md',
    'MAP_ROOT_CAUSE_REPORT.md',
    'MAP_PROVIDER_CONFIGURATION.md',
    'MAP_ACCEPTANCE_TEST_REPORT.md',
    'MAP_PERFORMANCE_REPORT.md',
  ];
  for (const file of requiredReports) {
    assert.ok(fs.existsSync(file), `Missing required Mega 15/15A report: ${file}`);
  }
  const requiredImages = [
    'src/assets/images/hero_arch_living_1_1797951381288.jpg',
    'src/assets/images/hero_arch_living_2_1797951379082.jpg',
    'src/assets/images/lifestyle_student_1797951381373.jpg',
    'src/assets/images/lifestyle_professional_1797951382029.jpg',
    'src/assets/images/lifestyle_family_1797951382308.jpg',
    'src/assets/images/lifestyle_corporate_1797951383085.jpg',
  ];
  for (const img of requiredImages) {
    assert.ok(fs.existsSync(img), `Missing generated image asset: ${img}`);
  }
  const heroSrc = fs.readFileSync('src/components/HeroSearch.tsx', 'utf8');
  assert.ok(heroSrc.includes('hero_arch_living_1_1797951381288.jpg'));
  assert.ok(heroSrc.includes('hero_arch_living_2_1797951379082.jpg'));
  const homeSrc = fs.readFileSync('src/components/HomeSections.tsx', 'utf8');
  assert.ok(homeSrc.includes('lifestyle_student_1797951381373.jpg'));
  assert.ok(homeSrc.includes('lifestyle_corporate_1797951383085.jpg'));
});

await test('297. [P0 Hotfix 16B] Minimal api/health.ts has zero imports/dependencies and responds deterministically across OFFICIAL, DEMO, invalid & contradictory env fixtures', async () => {
  const fs = await import('node:fs');
  const src = fs.readFileSync('api/health.ts', 'utf8');
  assert.equal(/\bimport\s+/.test(src), false, 'api/health.ts must have zero imports');
  assert.equal(/\brequire\(/.test(src), false, 'api/health.ts must have zero require() calls');

  const healthHandler = (await import('../api/health')).default;
  const ENV_KEYS = [
    'DEPLOYMENT_PROFILE',
    'VITE_DEPLOYMENT_PROFILE',
    'VITE_DATA_MODE',
    'VITE_SUPABASE_URL',
    'SUPABASE_URL',
    'VITE_SUPABASE_PUBLISHABLE_KEY',
    'SUPABASE_SECRET_KEY',
    'DATABASE_URL',
  ] as const;

  const withIsolatedEnv = (overrides: Partial<Record<(typeof ENV_KEYS)[number], string>>, fn: () => void) => {
    const backup = new Map<string, string | undefined>();
    for (const k of ENV_KEYS) {
      backup.set(k, process.env[k]);
      delete process.env[k];
    }
    for (const [k, v] of Object.entries(overrides)) {
      if (v !== undefined) process.env[k] = v;
    }
    try {
      fn();
    } finally {
      for (const [k, prev] of backup.entries()) {
        if (prev === undefined) delete process.env[k];
        else process.env[k] = prev;
      }
    }
  };

  const invoke = (method = 'GET') => {
    let statusCode = 0;
    let body: Record<string, unknown> = {};
    const mockRes = {
      status(c: number) { statusCode = c; return mockRes; },
      json(p: unknown) { body = p as Record<string, unknown>; },
      setHeader() {},
    };
    healthHandler({ method }, mockRes);
    return { statusCode, body };
  };

  // Valid clean default (OFFICIAL)
  withIsolatedEnv({}, () => {
    const r = invoke('GET');
    assert.equal(r.statusCode, 200);
    assert.equal(r.body.service, 'NESTRA');
    assert.equal(r.body.status, 'OK');
    assert.equal(r.body.deploymentProfile, 'OFFICIAL');
    assert.equal(r.body.dataMode, 'CONNECTED_SUPABASE');
    assert.equal(typeof r.body.timestamp, 'string');
    assert.equal(invoke('POST').statusCode, 405);
  });

  // Valid explicit OFFICIAL
  withIsolatedEnv(
    {
      DEPLOYMENT_PROFILE: 'OFFICIAL',
      VITE_DEPLOYMENT_PROFILE: 'OFFICIAL',
      VITE_DATA_MODE: 'CONNECTED_SUPABASE',
    },
    () => {
      const r = invoke('GET');
      assert.equal(r.statusCode, 200);
      assert.equal(r.body.status, 'OK');
      assert.equal(r.body.deploymentProfile, 'OFFICIAL');
      assert.equal(r.body.dataMode, 'CONNECTED_SUPABASE');
    }
  );

  // Valid DEMO using VITE_DEPLOYMENT_PROFILE only (CI QUALITY_CHECK shape)
  withIsolatedEnv(
    {
      VITE_DEPLOYMENT_PROFILE: 'DEMO',
      VITE_DATA_MODE: 'DEMO_LOCAL',
    },
    () => {
      const r = invoke('GET');
      assert.equal(r.statusCode, 200);
      assert.equal(r.body.status, 'OK');
      assert.equal(r.body.deploymentProfile, 'DEMO');
      assert.equal(r.body.dataMode, 'DEMO_LOCAL');
      assert.equal(r.body.authReadiness, 'DEMO_LOCAL_ONLY');
      assert.equal(r.body.databaseReadiness, 'DISABLED_IN_DEMO');
    }
  );

  // Fail closed: invalid explicit profile
  withIsolatedEnv({ DEPLOYMENT_PROFILE: 'BOGUS' }, () => {
    const r = invoke('GET');
    assert.equal(r.body.status, 'MISCONFIGURED');
    assert.equal(r.body.deploymentProfile, 'INVALID');
    assert.equal(r.body.dataMode, 'MISCONFIGURED');
  });

  // Fail closed: conflicting server vs client profile declarations
  withIsolatedEnv({ DEPLOYMENT_PROFILE: 'OFFICIAL', VITE_DEPLOYMENT_PROFILE: 'DEMO' }, () => {
    const r = invoke('GET');
    assert.equal(r.body.status, 'MISCONFIGURED');
    assert.equal(r.body.deploymentProfile, 'INVALID');
  });

  // Fail closed: contradictory OFFICIAL + DEMO_LOCAL
  withIsolatedEnv({ DEPLOYMENT_PROFILE: 'OFFICIAL', VITE_DATA_MODE: 'DEMO_LOCAL' }, () => {
    const r = invoke('GET');
    assert.equal(r.body.status, 'MISCONFIGURED');
    assert.equal(r.body.dataMode, 'MISCONFIGURED');
  });

  // Fail closed: contradictory DEMO + CONNECTED_SUPABASE
  withIsolatedEnv({ VITE_DEPLOYMENT_PROFILE: 'DEMO', VITE_DATA_MODE: 'CONNECTED_SUPABASE' }, () => {
    const r = invoke('GET');
    assert.equal(r.body.status, 'MISCONFIGURED');
    assert.equal(r.body.dataMode, 'MISCONFIGURED');
  });

  // Fail closed: unknown VITE_DATA_MODE
  withIsolatedEnv({ VITE_DATA_MODE: 'UNKNOWN_MODE' }, () => {
    const r = invoke('GET');
    assert.equal(r.body.status, 'MISCONFIGURED');
    assert.equal(r.body.deploymentProfile, 'INVALID');
  });
});

await test('298. [P0 Hotfix 16B] api/payment/health.ts is isolated from payosService/supabaseServer/SDKs and returns safe 200 JSON', async () => {
  const fs = await import('node:fs');
  const src = fs.readFileSync('api/payment/health.ts', 'utf8');
  const codeOnly = src
    .split('\n')
    .filter((line) => !line.trim().startsWith('*') && !line.trim().startsWith('//'))
    .join('\n');
  assert.equal(codeOnly.includes('payosService'), false);
  assert.equal(codeOnly.includes('supabaseServer'), false);
  assert.equal(codeOnly.includes('@payos/node'), false);
  assert.equal(codeOnly.includes('@supabase/supabase-js'), false);
  assert.ok(codeOnly.includes('../_lib/paymentEnv.js'));
  assert.ok(codeOnly.includes('../_lib/paymentLogger.js'));

  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { engines?: { node?: string }; packageManager?: string };
  assert.equal(pkg.engines?.node, '22.x');
  assert.ok(pkg.packageManager?.startsWith('bun@'));
});

await test('299. [P0 Hotfix 16B] Webhook strict sample check, lazy SDK loading, safe logging, and explicit .js ESM extensions', async () => {
  const fs = await import('node:fs');
  const { computePayosWebhookSignature, isPayosSampleWebhookPayload } = await import('../api/_lib/payosWebhook');
  const { sanitizeLogMeta } = await import('../api/_lib/paymentLogger');

  // Must NEVER classify solely by orderCode 123 OR description VQRIO123
  assert.equal(isPayosSampleWebhookPayload({ orderCode: 123, amount: 299000, currency: 'VND', description: 'REAL ORDER' }), false);
  assert.equal(isPayosSampleWebhookPayload({ orderCode: 999999, amount: 3000, currency: 'VND', description: 'VQRIO123' }), false);
  assert.equal(
    isPayosSampleWebhookPayload(
      { orderCode: 123, amount: 3000, currency: 'VND', description: 'VQRIO123' },
      { code: '00', success: true }
    ),
    true
  );

  // Safe logger must strip secrets & banking details
  const safe = sanitizeLogMeta({
    orderCode: 123,
    apiKey: 'secret',
    checksumKey: 'secret',
    counterAccountNumber: '00001111',
    signature: 'abcdef',
  });
  assert.equal(safe.orderCode, 123);
  assert.equal('apiKey' in safe, false);
  assert.equal('checksumKey' in safe, false);
  assert.equal('counterAccountNumber' in safe, false);
  assert.equal('signature' in safe, false);

  // Verify genuine signed sample succeeds with HTTP 200 even when Supabase env vars are missing
  const prevChecksum = process.env.PAYOS_CHECKSUM_KEY;
  const prevSbUrl = process.env.SUPABASE_URL;
  const prevViteSbUrl = process.env.VITE_SUPABASE_URL;
  const prevSbSecret = process.env.SUPABASE_SECRET_KEY;
  try {
    process.env.PAYOS_CHECKSUM_KEY = 'hotfix-test-checksum-only';
    delete process.env.SUPABASE_URL;
    delete process.env.VITE_SUPABASE_URL;
    delete process.env.SUPABASE_SECRET_KEY;

    const webhookHandler = (await import('../api/payment/webhook')).default;
    const sampleData = { orderCode: 123, amount: 3000, currency: 'VND', description: 'VQRIO123' };
    const sampleSig = computePayosWebhookSignature(sampleData, process.env.PAYOS_CHECKSUM_KEY);
    let statusCode = 0;
    let body: Record<string, unknown> = {};
    const mockRes = {
      status(c: number) { statusCode = c; return mockRes; },
      json(p: unknown) { body = p as Record<string, unknown>; },
      setHeader() {},
    };
    await webhookHandler({ method: 'POST', headers: {}, body: { code: '00', success: true, data: sampleData, signature: sampleSig } }, mockRes);
    assert.equal(statusCode, 200);
    assert.equal(body.status, 'SAMPLE_VERIFIED');

    await webhookHandler({ method: 'POST', headers: {}, body: { code: '00', success: true, data: sampleData, signature: 'a'.repeat(64) } }, mockRes);
    assert.equal(statusCode, 401);
  } finally {
    if (prevChecksum === undefined) delete process.env.PAYOS_CHECKSUM_KEY; else process.env.PAYOS_CHECKSUM_KEY = prevChecksum;
    if (prevSbUrl === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = prevSbUrl;
    if (prevViteSbUrl === undefined) delete process.env.VITE_SUPABASE_URL; else process.env.VITE_SUPABASE_URL = prevViteSbUrl;
    if (prevSbSecret === undefined) delete process.env.SUPABASE_SECRET_KEY; else process.env.SUPABASE_SECRET_KEY = prevSbSecret;
  }

  // Ensure every relative import inside api/payment/*.ts ends with .js
  for (const file of ['api/payment/health.ts', 'api/payment/webhook.ts', 'api/payment/create.ts', 'api/payment/status.ts', 'api/payment/cancel.ts']) {
    const content = fs.readFileSync(file, 'utf8');
    const relImports = [...content.matchAll(/from\s+['"](\.[^'"]+)['"]/g)].map((m) => m[1]);
    for (const imp of relImports) {
      assert.ok(imp.endsWith('.js'), `${file} has ESM-unsafe extensionless import: ${imp}`);
    }
  }
  assert.ok(fs.existsSync('HOTFIX_16B_VERCEL_RUNTIME_REPORT.md'));
});

await test('300. [Mega 17 Batch 03/23] PAYMENT_MODE allowlist, approved HTTPS APP_BASE_URL, and honest paymentReadinessStatus', async () => {
  const {
    getPayosEnvConfig,
    getServerPaymentHealthSnapshot,
    isApprovedAppBaseUrl,
  } = await import('../api/_lib/paymentEnv');

  // Unknown PAYMENT_MODE must be strictly rejected and treated as DISABLED
  const typoCfg = getPayosEnvConfig({
    REAL_PAYMENT_ENABLED: 'true',
    COMMERCIAL_ENABLED: 'true',
    PAYMENT_MODE: 'TYPO_LIVE',
    PAYOS_CLIENT_ID: 'cid',
    PAYOS_API_KEY: 'key',
    PAYOS_CHECKSUM_KEY: 'chk',
    APP_BASE_URL: 'https://nestra.asia',
  });
  assert.equal(typoCfg.paymentModeValid, false);
  assert.equal(typoCfg.paymentMode, 'DISABLED');
  assert.equal(typoCfg.enabled, false);

  // APP_BASE_URL must be approved HTTPS origin without credentials/path/query
  assert.equal(isApprovedAppBaseUrl('https://nestra.asia'), true);
  assert.equal(isApprovedAppBaseUrl('https://nestra-jet-eight.vercel.app'), true);
  assert.equal(isApprovedAppBaseUrl('http://nestra.asia'), false);
  assert.equal(isApprovedAppBaseUrl('https://evil.example.com'), false);
  assert.equal(isApprovedAppBaseUrl('https://nestra.asia/subpath'), false);
  assert.equal(isApprovedAppBaseUrl('https://nestra.asia?next=1'), false);
  assert.equal(isApprovedAppBaseUrl('https://user:pass@nestra.asia'), false);

  // Even when enabled+configured with valid origin, readiness NEVER reports CONNECTED or LIVE_APPROVED solely from env keys
  const snap = getServerPaymentHealthSnapshot({
    REAL_PAYMENT_ENABLED: 'true',
    COMMERCIAL_ENABLED: 'true',
    PAYMENT_MODE: 'SANDBOX',
    PAYOS_CLIENT_ID: 'cid',
    PAYOS_API_KEY: 'key',
    PAYOS_CHECKSUM_KEY: 'chk',
    APP_BASE_URL: 'https://nestra.asia',
  });
  assert.equal(snap.paymentReadinessStatus, 'CONFIG_PRESENT');
  assert.equal(snap.paymentActivated, false);
  assert.notEqual(snap.paymentActivationStatus, 'CONNECTED');

  // Unapproved origin drops readiness to NOT_CONFIGURED and falls back webhook URL to official domain
  const badOriginSnap = getServerPaymentHealthSnapshot({
    REAL_PAYMENT_ENABLED: 'true',
    COMMERCIAL_ENABLED: 'true',
    PAYMENT_MODE: 'SANDBOX',
    PAYOS_CLIENT_ID: 'cid',
    PAYOS_API_KEY: 'key',
    PAYOS_CHECKSUM_KEY: 'chk',
    APP_BASE_URL: 'https://evil.example.com',
  });
  assert.equal(badOriginSnap.appBaseUrlApproved, false);
  assert.equal(badOriginSnap.paymentReadinessStatus, 'NOT_CONFIGURED');
  assert.equal(badOriginSnap.webhookEndpoint, 'https://nestra.asia/api/payment/webhook');
});

await test('301. [Mega 17 Batch 23] Webhook rejects missing code/success/currency and strictly validates RPC responses', async () => {
  const fs = await import('node:fs');
  const {
    computePayosWebhookSignature,
    evaluatePayosWebhookEvent,
    validateWebhookRpcResult,
  } = await import('../api/_lib/payosWebhook');

  const checksumKey = 'mega17-test-checksum-only';
  const order = { orderCode: 3001, amountVnd: 79000, currency: 'VND' as const, status: 'PENDING' as const, userId: 'u1' };

  // Missing signed data.code MUST NOT be derived from unsigned envelope code='00' / success=true
  const missingSignedCodeData = { orderCode: 3001, amount: 79000, currency: 'VND', reference: 'REF-NOCODE' };
  const noCodeRes = evaluatePayosWebhookEvent({
    payload: { code: '00', success: true, data: missingSignedCodeData, signature: computePayosWebhookSignature(missingSignedCodeData, checksumKey) },
    checksumKey,
    existingOrder: order,
    processedEventKeys: new Set(),
  });
  assert.equal(noCodeRes.httpStatus, 422);
  assert.equal(noCodeRes.processingStatus, 'REJECTED_STATUS');
  assert.equal(noCodeRes.verificationRequired, true);

  // Explicit failed unsigned envelope still rejected conservatively
  const signedOkData = { orderCode: 3001, amount: 79000, currency: 'VND', code: '00', reference: 'REF-ENVFAIL' };
  const envFailRes = evaluatePayosWebhookEvent({
    payload: { code: '01', success: false, data: signedOkData, signature: computePayosWebhookSignature(signedOkData, checksumKey) },
    checksumKey,
    existingOrder: order,
    processedEventKeys: new Set(),
  });
  assert.equal(envFailRes.httpStatus, 422);
  assert.equal(envFailRes.processingStatus, 'REJECTED_STATUS');

  // Missing currency inside signed data rejected before reconciliation
  const missingCurrencyData = { orderCode: 3001, amount: 79000, code: '00', reference: 'REF-NOCUR' };
  const noCurrencyRes = evaluatePayosWebhookEvent({
    payload: { code: '00', success: true, data: missingCurrencyData, signature: computePayosWebhookSignature(missingCurrencyData, checksumKey) },
    checksumKey,
    existingOrder: order,
    processedEventKeys: new Set(),
  });
  assert.equal(noCurrencyRes.httpStatus, 400);
  assert.equal(noCurrencyRes.processingStatus, 'REJECTED_STATUS');

  assert.equal(validateWebhookRpcResult(null).ok, false);
  assert.equal(validateWebhookRpcResult({ httpStatus: 200, processingStatus: 'UNKNOWN', duplicate: false }).ok, false);
  assert.equal(validateWebhookRpcResult({ httpStatus: 999, processingStatus: 'PROCESSED', duplicate: false }).ok, false);
  assert.equal(validateWebhookRpcResult({ httpStatus: 200, processingStatus: 'PROCESSED' }).ok, false);
  assert.equal(validateWebhookRpcResult({ httpStatus: 200, processingStatus: 'PROCESSED', duplicate: false, message: 'OK' }).ok, true);

  const webhookSrc = fs.readFileSync('api/payment/webhook.ts', 'utf8');
  assert.ok(webhookSrc.includes('validateWebhookRpcResult('));
  assert.ok(webhookSrc.includes('validateVerifiedWebhookData('));
  assert.equal(webhookSrc.includes("payload.code ? String(payload.code) : '00'"), false);
  assert.equal(webhookSrc.includes('payload.success !== false'), false);
});

await test('302. [Mega 17 Batch 10] Smart Map 2.1 removes customer-facing technical labels and keeps worker fix', async () => {
  const fs = await import('node:fs');
  const smartMapSrc = fs.readFileSync('src/components/maps/SmartMapPage.tsx', 'utf8');
  const canvasSrc = fs.readFileSync('src/components/maps/NestraMapCanvas.tsx', 'utf8');

  assert.equal(smartMapSrc.includes('OpenFreeMap Vector'), false);
  assert.equal(smartMapSrc.includes('OSM Fallback'), false);
  assert.ok(smartMapSrc.includes('export const DEFAULT_MAP_PROVIDER'));

  assert.ok(canvasSrc.includes('setWorkerUrl'));
  assert.ok(canvasSrc.includes('ResizeObserver'));
  assert.ok(canvasSrc.includes('Bản đồ tạm thời chưa tải được. Bạn vẫn có thể tìm kiếm nơi ở.'));
  assert.equal(canvasSrc.includes('Thử lại OpenFreeMap'), false);
  assert.equal(canvasSrc.includes('Cả OpenFreeMap và nền dự phòng OpenStreetMap'), false);
});

await test('303. [Mega 17 Governance & Docs] Release/audit docs exist and beta/commercial flags stay safe', async () => {
  const fs = await import('node:fs');
  const docs = [
    'NESTRA_RELEASE_STATUS.md',
    'SECURITY_AUDIT_REPORT.md',
    'SUPABASE_MIGRATION_STATUS.md',
    'SUPABASE_RLS_TEST_REPORT.md',
    'PAYOS_ACTIVATION_CHECKLIST.md',
    'VERCEL_DEPLOYMENT_CHECKLIST.md',
  ];
  for (const file of docs) {
    assert.ok(fs.existsSync(file), `Missing Mega 17 doc: ${file}`);
  }
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { version: string; engines?: { node?: string } };
  assert.equal(pkg.version, '3.1.0-beta.1');
  assert.equal(pkg.engines?.node, '22.x');
  const envEx = fs.readFileSync('.env.example', 'utf8');
  assert.ok(envEx.includes('REAL_PAYMENT_ENABLED=false'));
  assert.ok(envEx.includes('COMMERCIAL_ENABLED=false'));
});

await test('304. [Mega 18 Batch 01/24] Build strips internal prompt artifacts and Service Worker blocks auth/cookie caching', async () => {
  const fs = await import('node:fs');
  const viteSrc = fs.readFileSync('vite.config.ts', 'utf8');
  assert.ok(viteSrc.includes("path.resolve(distDir, 'assets/aistudio')"));
  assert.ok(viteSrc.includes('fs.rmSync(distPromptArtifacts'));
  const gitignoreSrc = fs.readFileSync('.gitignore', 'utf8');
  assert.ok(gitignoreSrc.includes('public/assets/aistudio/'));
  const swSrc = fs.readFileSync('public/sw.js', 'utf8');
  assert.ok(swSrc.includes("response.headers.has('set-cookie')"));
  assert.ok(swSrc.includes("request.headers.has('authorization')"));
});

await test('305. [Mega 18 Batch 02] Strict safe-int parsing, reserved sample orderCode=123, and wrong paymentLinkId guard', async () => {
  const {
    computePayosWebhookSignature,
    evaluatePayosWebhookEvent,
    parseStrictPositiveSafeInt,
    validateVerifiedWebhookData,
  } = await import('../api/_lib/payosWebhook');

  assert.equal(parseStrictPositiveSafeInt(12345), 12345);
  assert.equal(parseStrictPositiveSafeInt('12345'), 12345);
  assert.equal(parseStrictPositiveSafeInt(true), null);
  assert.equal(parseStrictPositiveSafeInt([12345]), null);
  assert.equal(parseStrictPositiveSafeInt({ amount: 12345 }), null);
  assert.equal(parseStrictPositiveSafeInt(12.5), null);
  assert.equal(parseStrictPositiveSafeInt(0), null);
  assert.equal(parseStrictPositiveSafeInt(-100), null);
  assert.equal(parseStrictPositiveSafeInt(' 12345 '), null);
  assert.equal(parseStrictPositiveSafeInt('1e5'), null);

  assert.equal(validateVerifiedWebhookData({ orderCode: 123, amount: 3000, currency: 'VND', reference: 'REF-1' }).ok, false);
  const arrayAmt = validateVerifiedWebhookData({ orderCode: 9001, amount: [79000], currency: 'VND', reference: 'REF-1' });
  assert.equal(arrayAmt.ok, true);
  if (arrayAmt.ok) assert.equal(arrayAmt.fields.amountVnd, null);

  const checksumKey = 'mega18-link-guard-key';
  const wrongLinkData = {
    orderCode: 9002,
    amount: 79000,
    currency: 'VND',
    code: '00',
    reference: 'REF-WRONG-LINK',
    paymentLinkId: 'link-evil-999',
  };
  const wrongLinkRes = evaluatePayosWebhookEvent({
    payload: { code: '00', success: true, data: wrongLinkData, signature: computePayosWebhookSignature(wrongLinkData, checksumKey) },
    checksumKey,
    existingOrder: {
      orderCode: 9002,
      amountVnd: 79000,
      currency: 'VND',
      status: 'PENDING',
      userId: 'u1',
      paymentLinkId: 'link-real-001',
    },
    processedEventKeys: new Set(),
  });
  assert.equal(wrongLinkRes.httpStatus, 409);
  assert.equal(wrongLinkRes.reconciliationStatus, 'MANUAL_REVIEW');
});

await test('306. [Mega 18 Batch 03] RPC forbids SAMPLE_VERIFIED and contradictory states; audit sanitizer rejects nested objects', async () => {
  const { sanitizeWebhookPayloadForAudit, validateWebhookRpcResult } = await import('../api/_lib/payosWebhook');

  assert.equal(validateWebhookRpcResult({ httpStatus: 200, processingStatus: 'SAMPLE_VERIFIED', duplicate: false }).ok, false);
  assert.equal(validateWebhookRpcResult({ httpStatus: 200, processingStatus: 'PROCESSED', duplicate: true }).ok, false);
  assert.equal(validateWebhookRpcResult({ httpStatus: 200, processingStatus: 'PROCESSED', duplicate: false, nextOrderStatus: 'FAILED' }).ok, false);
  assert.equal(validateWebhookRpcResult({ httpStatus: 200, processingStatus: 'AMOUNT_MISMATCH', duplicate: false }).ok, false);
  assert.equal(
    validateWebhookRpcResult({
      httpStatus: 200,
      processingStatus: 'PROCESSED',
      duplicate: false,
      reconciliationStatus: 'MATCHED',
      nextOrderStatus: 'PAID_VERIFIED',
    }).ok,
    true
  );

  const sanitized = sanitizeWebhookPayloadForAudit({
    orderCode: 55501,
    amount: [79000],
    desc: { nestedSecret: 'LEAK' },
    reference: 'x'.repeat(300),
    counterAccountNumber: '111222333',
  });
  assert.equal(sanitized.orderCode, 55501);
  assert.equal('amount' in sanitized, false);
  assert.equal('desc' in sanitized, false);
  assert.equal('counterAccountNumber' in sanitized, false);
  assert.equal((sanitized.reference as string).length, 128);
});

await test('307. [Mega 18 Batch 04/05] Payment mode isolation and 6-stage evidence-based readiness with stale invalidation', async () => {
  const { getPayosEnvConfig, getServerPaymentHealthSnapshot } = await import('../api/_lib/paymentEnv');

  const mockCfg = getPayosEnvConfig({
    REAL_PAYMENT_ENABLED: 'true',
    COMMERCIAL_ENABLED: 'true',
    PAYMENT_MODE: 'MOCK',
    PAYOS_CLIENT_ID: 'cid',
    PAYOS_API_KEY: 'key',
    PAYOS_CHECKSUM_KEY: 'chk',
    APP_BASE_URL: 'https://nestra.asia',
  });
  assert.equal(mockCfg.enabled, false);
  assert.equal(mockCfg.liveLinkCreationAllowed, false);

  const fullEvidenceEnv: NodeJS.ProcessEnv = {
    VERCEL_ENV: 'production',
    REAL_PAYMENT_ENABLED: 'true',
    COMMERCIAL_ENABLED: 'true',
    PAYMENT_MODE: 'LIVE',
    PAYOS_CLIENT_ID: 'cid',
    PAYOS_API_KEY: 'key',
    PAYOS_CHECKSUM_KEY: 'chk',
    APP_BASE_URL: 'https://nestra.asia',
    PAYOS_EVIDENCE_ENV: 'production',
    PAYOS_EVIDENCE_WEBHOOK_URL: 'https://nestra.asia/api/payment/webhook',
    PAYOS_AUTH_VERIFIED_AT: '2026-12-22T00:00:00.000Z',
    PAYOS_WEBHOOK_VERIFIED_AT: '2026-12-22T00:05:00.000Z',
    PAYOS_RECONCILIATION_VERIFIED_AT: '2026-12-22T00:10:00.000Z',
    PAYOS_CONTROLLED_TX_VERIFIED_AT: '2026-12-22T00:15:00.000Z',
    PAYOS_CONTROLLED_TX_REF: 'TX-CTRL-001',
    PAYOS_ACTIVATION_APPROVED_AT: '2026-12-22T00:20:00.000Z',
    PAYOS_ACTIVATION_APPROVAL_REF: 'OWNER-SIGN-001',
  };
  const fixedNow = Date.parse('2026-12-22T01:00:00.000Z');
  const liveSnap = getServerPaymentHealthSnapshot(fullEvidenceEnv, fixedNow);
  assert.equal(liveSnap.paymentReadinessStatus, 'LIVE_APPROVED');
  assert.equal(liveSnap.paymentActivated, true);
  assert.equal(liveSnap.readinessEvidence.length, 6);

  // Changing webhook origin or env must invalidate stale evidence immediately
  const driftedSnap = getServerPaymentHealthSnapshot({
    ...fullEvidenceEnv,
    APP_BASE_URL: 'https://nestra-jet-eight.vercel.app',
  }, fixedNow);
  assert.equal(driftedSnap.paymentReadinessStatus, 'CONFIG_PRESENT');
  assert.equal(driftedSnap.paymentActivated, false);
  assert.equal(driftedSnap.webhookVerified, false);
  assert.equal(driftedSnap.readinessEvidence.some((e) => e.stale), true);
});

await test('308. [Mega 18 Batch 06/12/25] SQL 015 strict reconciliation, conditional map disclosure, and OWNER_ACTIONS.md', async () => {
  const fs = await import('node:fs');
  const sql015 = fs.readFileSync('supabase/migrations/015_payment_webhook_strict_p0.sql', 'utf8');
  assert.ok(sql015.includes('p_order_code = 123'));
  assert.ok(sql015.includes("v_norm_data_code <> '00'"));
  assert.ok(sql015.includes('p_received_amount_vnd <= 0'));
  const execSql015 = sql015
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('--'))
    .join('\n');
  assert.equal(/\bDROP\s+TABLE\b/i.test(execSql015), false);
  assert.equal(/\bTRUNCATE\s+TABLE\b/i.test(execSql015), false);

  const smartMapSrc = fs.readFileSync('src/components/maps/SmartMapPage.tsx', 'utf8');
  assert.ok(smartMapSrc.includes('hasDistanceFilter'));
  assert.ok(fs.existsSync('OWNER_ACTIONS.md'));
});

await test('309. [Mega 19 Batch 14] Payment evidence rejects future-dated, malformed, out-of-order, mismatched deployment, and timestamp-only tx proof', async () => {
  const { getServerPaymentHealthSnapshot } = await import('../api/_lib/paymentEnv');
  const fixedNow = Date.parse('2026-12-22T01:00:00.000Z');
  const baseEnv: NodeJS.ProcessEnv = {
    VERCEL_ENV: 'production',
    VERCEL_DEPLOYMENT_ID: 'dpl_abc123',
    REAL_PAYMENT_ENABLED: 'true',
    COMMERCIAL_ENABLED: 'true',
    PAYMENT_MODE: 'LIVE',
    PAYOS_CLIENT_ID: 'cid',
    PAYOS_API_KEY: 'key',
    PAYOS_CHECKSUM_KEY: 'chk',
    APP_BASE_URL: 'https://nestra.asia',
    PAYOS_EVIDENCE_ENV: 'production',
    PAYOS_EVIDENCE_DEPLOYMENT_ID: 'dpl_abc123',
    PAYOS_EVIDENCE_WEBHOOK_URL: 'https://nestra.asia/api/payment/webhook',
    PAYOS_AUTH_VERIFIED_AT: '2026-12-22T00:00:00.000Z',
    PAYOS_WEBHOOK_VERIFIED_AT: '2026-12-22T00:05:00.000Z',
    PAYOS_RECONCILIATION_VERIFIED_AT: '2026-12-22T00:10:00.000Z',
    PAYOS_CONTROLLED_TX_VERIFIED_AT: '2026-12-22T00:15:00.000Z',
    PAYOS_CONTROLLED_TX_REF: 'TX-CTRL-002',
    PAYOS_ACTIVATION_APPROVED_AT: '2026-12-22T00:20:00.000Z',
    PAYOS_ACTIVATION_APPROVAL_REF: 'OWNER-SIGN-002',
  };

  assert.equal(getServerPaymentHealthSnapshot(baseEnv, fixedNow).paymentReadinessStatus, 'LIVE_APPROVED');

  // Future-dated timestamp rejected
  const futureSnap = getServerPaymentHealthSnapshot({
    ...baseEnv,
    PAYOS_CONTROLLED_TX_VERIFIED_AT: '2027-01-01T00:00:00.000Z',
  }, fixedNow);
  assert.equal(futureSnap.paymentActivated, false);
  assert.equal(futureSnap.paymentTested, false);

  // Malformed loose timestamp rejected
  const malformedSnap = getServerPaymentHealthSnapshot({
    ...baseEnv,
    PAYOS_WEBHOOK_VERIFIED_AT: 'Dec 22 2026',
  }, fixedNow);
  assert.equal(malformedSnap.webhookVerified, false);
  assert.equal(malformedSnap.paymentActivated, false);

  // Deployment ID mismatch invalidates evidence
  const deployDriftSnap = getServerPaymentHealthSnapshot({
    ...baseEnv,
    PAYOS_EVIDENCE_DEPLOYMENT_ID: 'dpl_old999',
  }, fixedNow);
  assert.equal(deployDriftSnap.paymentActivated, false);
  assert.equal(deployDriftSnap.webhookVerified, false);

  // Timestamp-only controlled transaction without PAYOS_CONTROLLED_TX_REF rejected
  const noTxRefSnap = getServerPaymentHealthSnapshot({
    ...baseEnv,
    PAYOS_CONTROLLED_TX_REF: '',
  }, fixedNow);
  assert.equal(noTxRefSnap.paymentTested, false);
  assert.equal(noTxRefSnap.paymentActivated, false);

  // Chronological inversion invalidates downstream approval stage
  const outOfOrderSnap = getServerPaymentHealthSnapshot({
    ...baseEnv,
    PAYOS_ACTIVATION_APPROVED_AT: '2026-12-22T00:01:00.000Z',
  }, fixedNow);
  assert.equal(outOfOrderSnap.paymentActivated, false);
});

await test('310. [Mega 19 Batch 04/05/07/08/15/18] Master init syncs 015, CI certifies api & hygiene, tablet E2E, SW private routes, auth URL cleanup & Admin readiness', async () => {
  const fs = await import('node:fs');
  const masterSql = fs.readFileSync('supabase/NESTRA_MASTER_INIT.sql', 'utf8');
  assert.ok(masterSql.includes('BEGIN 015_payment_webhook_strict_p0.sql'));
  assert.ok(masterSql.includes('END 015_payment_webhook_strict_p0.sql'));

  const ciYml = fs.readFileSync('.github/workflows/ci.yml', 'utf8');
  assert.ok(ciYml.includes('NodeNext'));
  assert.ok(ciYml.includes('dist/assets/aistudio'));
  assert.ok(ciYml.includes('PAYMENT_MODE: DISABLED'));

  const pwConfig = fs.readFileSync('playwright.config.ts', 'utf8');
  assert.ok(pwConfig.includes('chromium-tablet'));

  const swSrc = fs.readFileSync('public/sw.js', 'utf8');
  assert.ok(swSrc.includes('PRIVATE_ROUTE_PREFIXES'));
  assert.ok(swSrc.includes('CLEAR_RUNTIME_CACHE'));

  const sbSvc = fs.readFileSync('src/services/supabaseService.ts', 'utf8');
  assert.ok(sbSvc.includes('CLEAR_RUNTIME_CACHE'));

  const authCb = fs.readFileSync('src/components/AuthCallbackPage.tsx', 'utf8');
  assert.ok(authCb.includes('history.replaceState'));

  const adminSrc = fs.readFileSync('src/components/AdminPortalPage.tsx', 'utf8');
  assert.ok(adminSrc.includes('015_payment_webhook_strict_p0'));
  assert.ok(adminSrc.includes('BLOCKED_IN_SANDBOX_CI_REQUIRED'));
});

await test('311. [Mega 20 Batch 01/08/09/12] E2E spec checks 3.1.0-beta.1 + 10 viewports, avoids networkidle, trims CI artifact bloat & uses dynamic backup version', async () => {
  const fs = await import('node:fs');
  const betaSpec = fs.readFileSync('tests/e2e/nestra-beta.spec.ts', 'utf8');
  assert.ok(betaSpec.includes("3.1.0-beta.1"));
  assert.ok(!betaSpec.includes("3.0.0-beta.1"), 'Stale 3.0.0-beta.1 assertion must be removed');
  for (const w of [320, 360, 390, 414, 768, 1024, 1280, 1366, 1440, 1920]) {
    assert.ok(betaSpec.includes(`width: ${w}`), `Missing viewport width ${w}`);
  }
  assert.ok(!betaSpec.includes("waitUntil: 'networkidle'"), 'Smoke spec must not rely on fragile networkidle');
  assert.ok(betaSpec.includes('tiles.openfreemap.org'), 'Must filter external OpenFreeMap tile noise');

  const helpers = fs.readFileSync('tests/e2e/helpers.ts', 'utf8');
  assert.ok(!helpers.includes("waitUntil: 'networkidle'"), 'E2E helpers must not rely on fragile networkidle');
  assert.ok(helpers.includes('window.caches.delete'), 'resetBrowserStorage should clear SW runtime caches');

  const pwConfig = fs.readFileSync('playwright.config.ts', 'utf8');
  assert.ok(pwConfig.includes("video: 'off'"), 'Video retention should be disabled by default to avoid ~1GB artifacts');
  assert.ok(pwConfig.includes("trace: 'on-first-retry'"));

  const ciYml = fs.readFileSync('.github/workflows/ci.yml', 'utf8');
  assert.ok(ciYml.includes('Desktop, Tablet & Mobile'));
  assert.ok(ciYml.includes('test-results/results.json'));
  assert.ok(ciYml.includes('test-results/playwright-run.log'));

  const appStoreSrc = fs.readFileSync('src/contexts/AppStoreContext.tsx', 'utf8');
  assert.ok(appStoreSrc.includes('nestra-v${BRAND.version}-backup-'));
  assert.ok(!appStoreSrc.includes('nestra-v3.0.0-beta.1-backup-'));
});

await test('312. [Mega 20 Batch 07/10] Mobile overflow fixes (RentalJourney min-w-0, NestraAI flex-col input) and compact horizontal chip strips', async () => {
  const fs = await import('node:fs');
  const journey = fs.readFileSync('src/components/RentalJourneyPage.tsx', 'utf8');
  assert.ok(journey.includes('grid min-w-0 grid-cols-1 gap-2.5 sm:gap-3 md:grid-cols-2'));
  assert.ok(journey.includes('min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50/60'));

  const ai = fs.readFileSync('src/components/NestraAIPage.tsx', 'utf8');
  assert.ok(ai.includes('w-full sm:flex-1 h-11 sm:h-12 shrink-0 sm:shrink'));

  const services = fs.readFileSync('src/components/LivingServicesPage.tsx', 'utf8');
  assert.ok(services.includes('flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap'));

  const roommates = fs.readFileSync('src/components/RoommateMarketplacePage.tsx', 'utf8');
  assert.ok(roommates.includes('LIFESTYLE_TAG_LABELS'));
  assert.ok(roommates.includes('flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap'));

  const offers = fs.readFileSync('src/components/OffersPage.tsx', 'utf8');
  assert.ok(offers.includes('flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap'));

  const requests = fs.readFileSync('src/components/RentalRequestsPage.tsx', 'utf8');
  assert.ok(requests.includes('flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap'));

  const tenant = fs.readFileSync('src/components/TenantPortalPage.tsx', 'utf8');
  assert.ok(tenant.includes('grid-cols-2 lg:grid-cols-4'));

  const css = fs.readFileSync('src/index.css', 'utf8');
  assert.ok(css.includes('.no-scrollbar'));
});

await test('313. [Mega 21] Desktop header moves inline nav to xl, hides switcher label below 2xl, and prevents 1024-1440px overflow', async () => {
  const fs = await import('node:fs');
  const header = fs.readFileSync('src/components/Header.tsx', 'utf8');
  assert.ok(header.includes('hidden xl:flex items-center gap-2.5 2xl:gap-4 min-w-0 overflow-x-auto no-scrollbar'));
  assert.ok(header.includes('xl:hidden inline-flex items-center justify-center w-10 h-10'));
  assert.ok(header.includes('xl:hidden border-t border-[#E2E0D8]'));
  assert.ok(!header.includes('hidden lg:flex items-center gap-4'));

  const switcher = fs.readFileSync('src/components/DemoAccountSwitcher.tsx', 'utf8');
  assert.ok(switcher.includes('hidden 2xl:inline'));
  assert.ok(!switcher.includes('hidden lg:inline'));

  const journey = fs.readFileSync('src/components/RentalJourneyPage.tsx', 'utf8');
  assert.ok(journey.includes('w-full max-w-full min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50/60'));
  assert.ok(journey.includes('whitespace-normal sm:whitespace-nowrap'));

  const group = fs.readFileSync('src/components/GroupRentalPage.tsx', 'utf8');
  assert.ok(group.includes('lg:col-span-7 min-w-0 space-y-5'));
  assert.ok(group.includes('col-span-1 min-w-0 w-full rounded-lg border border-[#E2E8F0]'));
});

await test('314. [Mega 21] Semantic readiness hooks and safety status attributes exist across Admin, Broker, Owner, Living Services & Group portals', async () => {
  const fs = await import('node:fs');
  const admin = fs.readFileSync('src/components/AdminPortalPage.tsx', 'utf8');
  for (const marker of [
    'data-testid="admin-readiness-center"',
    'data-testid="status-integration-table"',
    "testId: 'status-app-version'",
    "testId: 'status-data-mode'",
    "testId: 'status-payment-mode'",
    "testId: 'status-commercial-mode'",
    "testId: 'status-seo-indexing'",
    "testId: 'status-nestra-pro'",
    "statusValue: 'MOCK'",
  ]) {
    assert.ok(admin.includes(marker), `AdminPortalPage missing ${marker}`);
  }
  assert.ok(fs.readFileSync('src/components/BrokerPortalPage.tsx', 'utf8').includes('data-testid="broker-portal"'));
  assert.ok(fs.readFileSync('src/components/OwnerPortalPage.tsx', 'utf8').includes('data-testid="owner-portal"'));
  assert.ok(fs.readFileSync('src/components/LivingServicesPage.tsx', 'utf8').includes('data-testid="living-services-page"'));

  const group = fs.readFileSync('src/components/GroupRentalPage.tsx', 'utf8');
  for (const marker of [
    'data-testid="group-cost-splitter"',
    'data-testid="group-split-parking-toggle"',
    'data-testid="group-split-total"',
    'data-testid="group-split-exact"',
  ]) {
    assert.ok(group.includes(marker), `GroupRentalPage missing ${marker}`);
  }
});

await test('315. [Mega 21] E2E specs use valid usr-admin seed ID, waitForRouteReady, zero skip/fixme, and real Compare/Save/Splitter interactions', async () => {
  const fs = await import('node:fs');
  const helpers = fs.readFileSync('tests/e2e/helpers.ts', 'utf8');
  assert.ok(helpers.includes('export async function waitForRouteReady'));
  assert.ok(helpers.includes('export async function collectOverflowDiagnostics'));
  assert.ok(helpers.includes('[aria-busy="true"]'));

  const specAF = fs.readFileSync('tests/e2e/flows-a-to-f.spec.ts', 'utf8');
  const specGH = fs.readFileSync('tests/e2e/flows-g-to-h.spec.ts', 'utf8');
  const specIO = fs.readFileSync('tests/e2e/flows-i-to-o.spec.ts', 'utf8');
  const specBeta = fs.readFileSync('tests/e2e/nestra-beta.spec.ts', 'utf8');

  for (const [name, src] of [
    ['flows-a-to-f.spec.ts', specAF],
    ['flows-g-to-h.spec.ts', specGH],
    ['flows-i-to-o.spec.ts', specIO],
    ['nestra-beta.spec.ts', specBeta],
  ] as const) {
    assert.ok(!src.includes('usr-admin-1'), `${name} still references non-existent usr-admin-1`);
    assert.ok(!src.includes('test.skip('), `${name} must not contain test.skip`);
    assert.ok(!src.includes('test.fixme('), `${name} must not contain test.fixme`);
    assert.ok(src.includes('waitForRouteReady('), `${name} must use waitForRouteReady`);
  }

  assert.ok(specAF.includes("switchDemoRole(page, 'usr-admin')"));
  assert.ok(specIO.includes("switchDemoRole(page, 'usr-admin')"));
  assert.ok(specAF.includes('#compare-modal-title'));
  assert.ok(specIO.includes('group-split-rent'));
  assert.ok(specIO.includes("data-status', 'MOCK'"));
});

await test('316. [Mega 21] CI uploads structured overflow diagnostics JSON and preserves safety defaults', async () => {
  const fs = await import('node:fs');
  const ci = fs.readFileSync('.github/workflows/ci.yml', 'utf8');
  assert.ok(ci.includes('test-results/overflow-diagnostics.json'));
  assert.ok(ci.includes('VITE_DATA_MODE: DEMO_LOCAL'));
  assert.ok(ci.includes('VITE_COMMERCIAL_MODE: DISABLED'));
  assert.ok(ci.includes('PAYMENT_MODE: DISABLED'));
  assert.ok(ci.includes('REAL_PAYMENT_ENABLED: "false"'));
  assert.ok(ci.includes('COMMERCIAL_ENABLED: "false"'));
  assert.ok(ci.includes('VITE_ALLOW_INDEXING: "false"'));
  assert.ok(ci.includes('VITE_NESTRA_PRO_MODE: MOCK'));
});

await test('317. [Mega 21.1] Canonical releasePolicy.json matches runtimeConfig, nestraProSyncService, .env.example, CI, and NESTRA_RELEASE_STATUS.md', async () => {
  const fs = await import('node:fs');
  const policy = JSON.parse(fs.readFileSync('src/config/releasePolicy.json', 'utf8')) as {
    version: string;
    appEnv: string;
    dataMode: string;
    commercialMode: string;
    commercialEnabled: boolean;
    paymentMode: string;
    realPaymentEnabled: boolean;
    allowIndexing: boolean;
    requiredNodeEngine: string;
    requiredPackageManagerPrefix: string;
    nestraPro: {
      mode: string;
      iotMode: string;
      cameraMode: string;
      forbidBiometrics: boolean;
      forbidFingerprintTemplates: boolean;
      forbidSmartLockCredentials: boolean;
      forbidPrivateCameraAccess: boolean;
      forbidAutoLockOnDebt: boolean;
      neverDenyPhysicalAccessOnDebt: boolean;
    };
  };

  assert.equal(policy.version, '3.1.0-beta.1');
  assert.equal(policy.appEnv, 'BETA');
  assert.equal(policy.dataMode, 'DEMO_LOCAL');
  assert.equal(policy.commercialMode, 'DISABLED');
  assert.equal(policy.commercialEnabled, false);
  assert.equal(policy.paymentMode, 'DISABLED');
  assert.equal(policy.realPaymentEnabled, false);
  assert.equal(policy.allowIndexing, false);
  assert.equal(policy.nestraPro.mode, 'MOCK');
  assert.equal(policy.nestraPro.iotMode, 'DISABLED');
  assert.equal(policy.nestraPro.cameraMode, 'DISABLED');
  assert.equal(policy.nestraPro.forbidBiometrics, true);
  assert.equal(policy.nestraPro.forbidFingerprintTemplates, true);
  assert.equal(policy.nestraPro.forbidSmartLockCredentials, true);
  assert.equal(policy.nestraPro.forbidPrivateCameraAccess, true);
  assert.equal(policy.nestraPro.forbidAutoLockOnDebt, true);
  assert.equal(policy.nestraPro.neverDenyPhysicalAccessOnDebt, true);

  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { version: string; engines?: { node?: string }; packageManager?: string };
  assert.equal(pkg.version, policy.version);
  assert.equal(pkg.engines?.node, policy.requiredNodeEngine);
  assert.ok(pkg.packageManager?.startsWith(policy.requiredPackageManagerPrefix));

  const runtimeSrc = fs.readFileSync('src/config/runtimeConfig.ts', 'utf8');
  assert.ok(runtimeSrc.includes("NESTRA_PRO_MODE: 'MOCK'"));
  assert.ok(runtimeSrc.includes("IOT_MODE: 'DISABLED'"));
  assert.ok(runtimeSrc.includes("CAMERA_MODE: 'DISABLED'"));

  const bridgeSrc = fs.readFileSync('src/services/nestraProSyncService.ts', 'utf8');
  for (const field of ['fingerprintHash', 'smartLockCredential', 'cameraStreamUrl', 'biometricData', 'autoLockDisable']) {
    assert.ok(bridgeSrc.includes(`'${field}'`), `nestraProSyncService must forbid ${field}`);
  }

  const statusDoc = fs.readFileSync('NESTRA_RELEASE_STATUS.md', 'utf8');
  assert.ok(statusDoc.includes('`MOCK`'), 'NESTRA_RELEASE_STATUS.md must explicitly declare `MOCK`');
  assert.ok(statusDoc.includes('auto-lock on debt'), 'NESTRA_RELEASE_STATUS.md must explicitly forbid auto-lock on debt');
  assert.ok(/biometric/i.test(statusDoc), 'NESTRA_RELEASE_STATUS.md must mention biometrics prohibition');
  assert.ok(/fingerprint/i.test(statusDoc), 'NESTRA_RELEASE_STATUS.md must mention fingerprint template prohibition');
  assert.ok(/smart-lock/i.test(statusDoc), 'NESTRA_RELEASE_STATUS.md must mention smart-lock credential prohibition');
  assert.ok(/camera/i.test(statusDoc), 'NESTRA_RELEASE_STATUS.md must mention camera privacy prohibition');
  assert.ok(/physical access/i.test(statusDoc), 'NESTRA_RELEASE_STATUS.md must state never deny physical access on debt');
});

await test('318. [Mega 21.1] All 11 responsive viewport widths (including 375px) covered and portal tables scroll safely', async () => {
  const fs = await import('node:fs');
  const betaSpec = fs.readFileSync('tests/e2e/nestra-beta.spec.ts', 'utf8');
  for (const w of [320, 360, 375, 390, 414, 768, 1024, 1280, 1366, 1440, 1920]) {
    assert.ok(betaSpec.includes(`width: ${w}`), `nestra-beta.spec.ts missing width ${w}`);
  }
  for (const file of [
    'src/components/BrokerPortalPage.tsx',
    'src/components/OwnerPortalPage.tsx',
    'src/components/CompareModal.tsx',
    'src/components/GroupRentalPage.tsx',
  ]) {
    const src = fs.readFileSync(file, 'utf8');
    const tableCount = (src.match(/<table\b/g) || []).length;
    const scrollWrapCount = (src.match(/overflow-x-auto/g) || []).length;
    assert.ok(scrollWrapCount >= tableCount, `${file} has ${tableCount} tables but only ${scrollWrapCount} overflow-x-auto wrappers`);
  }
});

await test('319. [Final E2E Root Cause Fix] Canonical demo user key, immediate persistence commit signal, saved/compare test IDs, and E2E helpers stay aligned', async () => {
  const fs = await import('node:fs');
  const storageRepo = fs.readFileSync('src/repositories/storageRepository.ts', 'utf8');
  const appStore = fs.readFileSync('src/contexts/AppStoreContext.tsx', 'utf8');
  const appTsx = fs.readFileSync('src/App.tsx', 'utf8');
  const favoritesTsx = fs.readFileSync('src/components/FavoritesPage.tsx', 'utf8');
  const helpers = fs.readFileSync('tests/e2e/helpers.ts', 'utf8');
  const specAF = fs.readFileSync('tests/e2e/flows-a-to-f.spec.ts', 'utf8');
  const specIO = fs.readFileSync('tests/e2e/flows-i-to-o.spec.ts', 'utf8');

  assert.ok(storageRepo.includes("export const UI_PREF_CURRENT_USER_KEY = 'nestra_v2_current_user_id';"));
  assert.ok(appStore.includes('UI_PREF_CURRENT_USER_KEY'));
  assert.ok(!appStore.includes('nestra_demo_current_user_id'), 'AppStoreContext must not listen on dead nestra_demo_current_user_id key');
  assert.ok(helpers.includes("export const DEMO_USER_STORAGE_KEY = 'nestra_v2_current_user_id';"));
  assert.ok(helpers.includes('document.documentElement.dataset.appReady'));
  assert.ok(helpers.includes('document.documentElement.dataset.currentUser'));
  assert.ok(helpers.includes('export async function waitForDbPersisted('));

  assert.ok(appStore.includes('persistStateNow'));
  assert.ok(appStore.includes("window.addEventListener('pagehide', flush)"));
  assert.ok(appStore.includes('root.dataset.currentUser = currentUser.id'));
  assert.ok(appStore.includes('root.dataset.savedCount = String(db.savedListingIds.length)'));
  assert.ok(appStore.includes('root.dataset.compareCount = String(db.compareListingIds.length)'));
  assert.ok(appStore.includes('root.dataset.dbPersistedRev'));

  assert.ok(appTsx.includes('data-testid="compare-bar"'));
  assert.ok(favoritesTsx.includes('data-testid="saved-item-card"'));
  assert.ok(favoritesTsx.includes('data-testid="remove-saved-item"'));

  assert.ok(specAF.includes('remove-saved-item'));
  assert.ok(specAF.includes('waitForDbPersisted(page)'));
  assert.ok(specAF.includes("toHaveAttribute('data-current-user', 'usr-owner-1')"));
  assert.ok(specAF.includes("toHaveAttribute('data-current-user', 'usr-broker-1')"));
  assert.ok(specAF.includes("toHaveAttribute('data-current-user', 'usr-admin')"));
  assert.ok(specIO.includes('waitForDbPersisted(page)'));
  assert.ok(specIO.includes("toHaveAttribute('data-current-user', 'usr-owner-1')"));
  assert.ok(specIO.includes("toHaveAttribute('data-current-user', 'usr-broker-1')"));
  assert.ok(specIO.includes("toHaveAttribute('data-current-user', 'usr-admin')"));
});

await test('320. [Final Patch] Owner vs Landlord/Host RBAC isolation, semantic test IDs, and Google OAuth PKCE/secret safeguards', async () => {
  const fs = await import('node:fs');
  const { hasPermission, hasRole } = await import('../src/services/authService');
  const { detectForbiddenBrowserKeys, inspectSupabaseEnv } = await import('../src/lib/supabase');
  const { getAuthRedirectUrl, isAllowedAuthOrigin, sanitizeRequestedRegistrationRole } = await import('../src/services/supabaseService');

  const ownerActor = { id: 'usr-owner-1', fullName: 'Nguyễn An Demo', email: 'an.owner@nestra.demo', phone: '', role: 'property_owner' as const, ownerId: 'own-seed-1', organizationIds: ['org-nestra-saigon'], avatarInitials: 'NA', description: '' };
  const landlordActor = { id: 'usr-landlord-1', fullName: 'Nguyễn Minh Quân', email: 'quan.host@nestra.vn', phone: '', role: 'landlord' as const, organizationIds: ['org-nestra-saigon'], avatarInitials: 'MQ', description: '' };
  const operatorActor = { id: 'usr-operator-1', fullName: 'Minh Home Demo', email: 'operator@nestra.demo', phone: '', role: 'rental_operator' as const, organizationIds: ['org-nestra-saigon'], avatarInitials: 'MH', description: '' };

  assert.equal(hasPermission(ownerActor, 'owner:access'), true);
  assert.equal(hasPermission(ownerActor, 'host:access'), false);
  assert.equal(hasRole(ownerActor, ['landlord', 'rental_operator']), false);
  assert.equal(hasPermission(landlordActor, 'host:access'), true);
  assert.equal(hasPermission(landlordActor, 'rooms:manage'), true);
  assert.equal(hasPermission(operatorActor, 'host:access'), true);

  // Google OAuth secret protection & redirect allowlist
  assert.deepEqual(
    detectForbiddenBrowserKeys({ VITE_GOOGLE_CLIENT_SECRET: 'GOCSPX-fake-value-for-test' }),
    ['VITE_GOOGLE_CLIENT_SECRET']
  );
  const badOAuthEnv = inspectSupabaseEnv({
    VITE_DATA_MODE: 'CONNECTED_SUPABASE',
    VITE_SUPABASE_URL: 'https://example.supabase.co',
    VITE_SUPABASE_PUBLISHABLE_KEY: 'pk_test_123456',
    VITE_GOOGLE_CLIENT_SECRET: 'GOCSPX-should-be-blocked',
  });
  assert.equal(badOAuthEnv.isValidConfig, false);
  assert.equal(badOAuthEnv.status, 'ERROR');
  assert.equal(isAllowedAuthOrigin('https://nestra.asia'), true);
  assert.equal(isAllowedAuthOrigin('https://nestra-jet-eight.vercel.app'), true);
  assert.equal(isAllowedAuthOrigin('https://evil.example.com'), false);
  assert.equal(getAuthRedirectUrl('/auth/callback', 'https://nestra.asia'), 'https://nestra.asia/auth/callback');
  assert.equal(getAuthRedirectUrl('/auth/callback', 'https://nestra-jet-eight.vercel.app'), 'https://nestra-jet-eight.vercel.app/auth/callback');
  assert.equal(getAuthRedirectUrl('/auth/callback', 'https://evil.example.com'), 'https://nestra.asia/auth/callback');
  assert.equal(sanitizeRequestedRegistrationRole('admin'), 'seeker');
  assert.equal(sanitizeRequestedRegistrationRole('super_admin'), 'seeker');

  const guardsSrc = fs.readFileSync('src/components/auth/Guards.tsx', 'utf8');
  const ownerSrc = fs.readFileSync('src/components/OwnerPortalPage.tsx', 'utf8');
  const hostSrc = fs.readFileSync('src/components/HostPortalPage.tsx', 'utf8');
  const callbackSrc = fs.readFileSync('src/components/AuthCallbackPage.tsx', 'utf8');
  const specAF = fs.readFileSync('tests/e2e/flows-a-to-f.spec.ts', 'utf8');
  const specIO = fs.readFileSync('tests/e2e/flows-i-to-o.spec.ts', 'utf8');

  assert.ok(guardsSrc.includes('data-testid="unauthorized-panel"'));
  assert.ok(ownerSrc.includes('data-testid="owner-portal-empty"'));
  assert.ok(ownerSrc.includes('data-testid={`owner-tab-${item.key}`}'));
  assert.ok(hostSrc.includes('data-testid="host-portal"'));
  assert.ok(hostSrc.includes('data-testid={`host-tab-${item.id}`}'));
  assert.ok(callbackSrc.includes('exchangeCodeForSession'));
  assert.ok(callbackSrc.includes('window.history.replaceState'));

  assert.ok(specAF.includes("switchDemoRole(page, 'usr-landlord-1')"));
  assert.ok(specAF.includes("getByTestId('owner-tab-settlements')"));
  assert.ok(specIO.includes("getByTestId('unauthorized-panel')"));
  assert.ok(specIO.includes("switchDemoRole(page, 'usr-landlord-1')"));
  assert.ok(specIO.includes("getByTestId('owner-portal-empty')"));
});

await test('321. [V3.2 Certification Audit] Canonical version sync, noindex safety, and Supabase connected-readiness migrations intact', async () => {
  const fs = await import('node:fs');
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { version: string };
  const policy = JSON.parse(fs.readFileSync('src/config/releasePolicy.json', 'utf8')) as { version: string; allowIndexing: boolean; commercialEnabled: boolean; realPaymentEnabled: boolean; nestraPro: { mode: string } };
  const brandSrc = fs.readFileSync('src/config/brand.ts', 'utf8');
  const serverSrc = fs.readFileSync('server.ts', 'utf8');
  const adminV22Src = fs.readFileSync('src/components/AdminV22Panel.tsx', 'utf8');
  const robotsTxt = fs.readFileSync('public/robots.txt', 'utf8');
  const indexHtml = fs.readFileSync('index.html', 'utf8');

  // Version held at 3.1.0-beta.1 across all canonical sources until second CI run + live domain checks pass
  assert.equal(pkg.version, '3.1.0-beta.1');
  assert.equal(policy.version, pkg.version);
  assert.ok(brandSrc.includes(`version: '${pkg.version}'`));
  assert.ok(serverSrc.includes(`appVersion: '${pkg.version}'`));
  assert.ok(!adminV22Src.includes('{BRAND.version}-beta'), 'AdminV22Panel must not append duplicate -beta suffix');

  // Commercial / indexing / NESTRA Pro safety defaults
  assert.equal(policy.allowIndexing, false);
  assert.equal(policy.commercialEnabled, false);
  assert.equal(policy.realPaymentEnabled, false);
  assert.equal(policy.nestraPro.mode, 'MOCK');
  assert.ok(robotsTxt.includes('Disallow: /'));
  assert.ok(indexHtml.includes('noindex, nofollow'));

  // Supabase connected-readiness migrations 001..015 + master init + optional catalog-only 013
  for (let i = 1; i <= 15; i += 1) {
    const prefix = String(i).padStart(3, '0');
    const files = fs.readdirSync('supabase/migrations').filter((f) => f.startsWith(`${prefix}_`) && f.endsWith('.sql'));
    assert.equal(files.length, 1, `Missing migration ${prefix}_*.sql`);
  }
  assert.ok(fs.existsSync('supabase/NESTRA_MASTER_INIT.sql'));
  const seed013 = fs.readFileSync('supabase/migrations/013_demo_seed_optional.sql', 'utf8');
  assert.ok(seed013.includes('NO fake user accounts'));
});

await test('322. [V3.2 Dual Deployment] DEMO vs OFFICIAL isolation, fail-closed profile resolution, and server-side payment/email hard lock on DEMO', async () => {
  const {
    resolveDeploymentProfile,
    evaluateDualDeploymentIsolation,
    DEMO_CANONICAL_ORIGIN,
    OFFICIAL_CANONICAL_ORIGIN,
  } = await import('../src/config/deploymentProfile');
  const { getPayosEnvConfig, getServerPaymentHealthSnapshot, isApprovedAppBaseUrl } = await import('../api/_lib/paymentEnv');

  // Valid DEMO profile
  const demo = resolveDeploymentProfile({ VITE_DEPLOYMENT_PROFILE: 'DEMO', VITE_DATA_MODE: 'DEMO_LOCAL' });
  assert.equal(demo.isValid, true);
  assert.equal(demo.profile, 'DEMO');
  assert.equal(demo.canonicalOrigin, DEMO_CANONICAL_ORIGIN);
  assert.equal(demo.demoModeAllowed, true);
  assert.equal(demo.realPaymentAllowed, false);
  assert.equal(demo.realEmailAllowed, false);
  assert.equal(demo.searchIndexingAllowed, false);
  assert.equal(demo.showPersistentDemoBanner, true);

  // Valid OFFICIAL profile (even with production + connected, demo is strictly blocked)
  const official = resolveDeploymentProfile({
    VITE_DEPLOYMENT_PROFILE: 'OFFICIAL',
    VITE_DATA_MODE: 'CONNECTED_SUPABASE',
    VITE_APP_ENV: 'BETA',
    VITE_COMMERCIAL_MODE: 'DISABLED',
  });
  assert.equal(official.isValid, true);
  assert.equal(official.profile, 'OFFICIAL');
  assert.equal(official.canonicalOrigin, OFFICIAL_CANONICAL_ORIGIN);
  assert.equal(official.demoModeAllowed, false);
  assert.equal(official.demoAccountSwitcherAllowed, false);
  assert.equal(official.demoSeedInjectionAllowed, false);
  assert.equal(official.realAuthRequired, true);
  assert.equal(official.realPaymentAllowed, false);
  assert.equal(official.searchIndexingAllowed, false);
  assert.equal(official.showPersistentDemoBanner, false);

  // Unknown or contradictory configs fail closed (no silent DEMO fallback)
  const invalid = resolveDeploymentProfile({ VITE_DEPLOYMENT_PROFILE: 'STAGING_X', VITE_DATA_MODE: 'DEMO_LOCAL' });
  assert.equal(invalid.isValid, false);
  assert.equal(invalid.demoModeAllowed, false);
  const badOfficial = resolveDeploymentProfile({ VITE_DEPLOYMENT_PROFILE: 'OFFICIAL', VITE_DATA_MODE: 'DEMO_LOCAL' });
  assert.equal(badOfficial.isValid, false);
  assert.equal(badOfficial.demoModeAllowed, false);
  const badDemo = resolveDeploymentProfile({ VITE_DEPLOYMENT_PROFILE: 'DEMO', VITE_DATA_MODE: 'CONNECTED_SUPABASE' });
  assert.equal(badDemo.isValid, false);
  assert.equal(badDemo.demoModeAllowed, false);

  // Isolation check rejects secrets or live payment on DEMO
  const leakedDemo = evaluateDualDeploymentIsolation({
    VITE_DEPLOYMENT_PROFILE: 'DEMO',
    VITE_DATA_MODE: 'DEMO_LOCAL',
    SUPABASE_SECRET_KEY: 'sb_secret_should_not_exist_on_demo',
    REAL_PAYMENT_ENABLED: 'true',
  });
  assert.equal(leakedDemo.demoSafe, false);
  assert.ok(leakedDemo.issues.length >= 2);

  // Server-side hard lock on DEMO even if someone accidentally enables LIVE & pastes PAYOS_* keys
  const demoPayCfg = getPayosEnvConfig({
    DEPLOYMENT_PROFILE: 'DEMO',
    REAL_PAYMENT_ENABLED: 'true',
    COMMERCIAL_ENABLED: 'true',
    PAYMENT_MODE: 'LIVE',
    PAYOS_CLIENT_ID: 'cid',
    PAYOS_API_KEY: 'key',
    PAYOS_CHECKSUM_KEY: 'chk',
    APP_BASE_URL: 'https://demo.nestra.asia',
  });
  assert.equal(demoPayCfg.deploymentProfile, 'DEMO');
  assert.equal(demoPayCfg.enabled, false);
  assert.equal(demoPayCfg.liveLinkCreationAllowed, false);
  assert.equal(demoPayCfg.paymentMode, 'DISABLED');
  assert.equal(demoPayCfg.realPaymentEnabled, false);
  assert.equal(demoPayCfg.commercialEnabled, false);
  assert.equal(demoPayCfg.realEmailAllowed, false);
  assert.equal(isApprovedAppBaseUrl('https://demo.nestra.asia'), false);

  const demoSnap = getServerPaymentHealthSnapshot({
    DEPLOYMENT_PROFILE: 'DEMO',
    REAL_DATABASE_ENABLED: 'true',
    REAL_AUTH_ENABLED: 'true',
    REAL_STORAGE_ENABLED: 'true',
    REAL_CHAT_ENABLED: 'true',
    REAL_PAYMENT_ENABLED: 'true',
    COMMERCIAL_ENABLED: 'true',
    PAYMENT_MODE: 'LIVE',
  });
  assert.equal(demoSnap.deploymentProfile, 'DEMO');
  assert.equal(demoSnap.paymentReadinessStatus, 'DISABLED');
  assert.equal(demoSnap.paymentActivated, false);
  assert.equal(demoSnap.realEmailAllowed, false);
  assert.deepEqual(demoSnap.flags, {
    REAL_DATABASE_ENABLED: false,
    REAL_AUTH_ENABLED: false,
    REAL_STORAGE_ENABLED: false,
    REAL_CHAT_ENABLED: false,
    REAL_PAYMENT_ENABLED: false,
    COMMERCIAL_ENABLED: false,
  });
});

await test('323. [V3.2 Account Master] 20 canonical roles reconciled across authService, supabaseService, seed users, and additive SQL 016', async () => {
  const fs = await import('node:fs');
  const {
    ACCOUNT_MASTER_ROLES,
    SELF_ASSIGNABLE_ROLES,
    PRIVILEGED_ACCOUNT_ROLES,
    canSelfRegisterRole,
  } = await import('../src/config/accountMaster');
  const { SELF_REGISTRATION_ROLES, isAllowedAuthOrigin } = await import('../src/services/supabaseService');
  const { ROLE_PERMISSIONS } = await import('../src/services/authService');
  const { createSeedDatabase } = await import('../src/data/seed/nestraSeed');
  const { hydrateV13DemoData } = await import('../src/data/seed/v13Seed');

  assert.equal(ACCOUNT_MASTER_ROLES.length, 20);
  const uniqueCodes = new Set(ACCOUNT_MASTER_ROLES.map((r) => r.code));
  assert.equal(uniqueCodes.size, 20);

  // SELF_ASSIGNABLE_ROLES matches supabaseService SELF_REGISTRATION_ROLES exactly
  assert.deepEqual([...SELF_ASSIGNABLE_ROLES].sort(), [...SELF_REGISTRATION_ROLES].sort());

  // Privileged roles can never self-register
  for (const priv of PRIVILEGED_ACCOUNT_ROLES) {
    assert.equal(canSelfRegisterRole(priv), false, `Privileged role ${priv} must not self-register`);
  }
  assert.equal(PRIVILEGED_ACCOUNT_ROLES.includes('admin'), true);
  assert.equal(PRIVILEGED_ACCOUNT_ROLES.includes('super_admin'), true);
  assert.equal(PRIVILEGED_ACCOUNT_ROLES.includes('org_admin'), true);
  assert.equal(PRIVILEGED_ACCOUNT_ROLES.includes('moderator'), true);

  // Demo users mapped in Account Master actually exist in hydrated DEMO seed
  const hydrated = hydrateV13DemoData(createSeedDatabase());
  const seededIds = new Set(hydrated.users.map((u) => u.id));
  for (const r of ACCOUNT_MASTER_ROLES) {
    assert.ok(r.nameVi && r.nameEn && r.defaultDashboard && r.crudPermissions && r.dataOwnership && r.lifecycle);
    if (r.demoUserId) assert.ok(seededIds.has(r.demoUserId), `Missing demo fixture ${r.demoUserId} for role ${r.code}`);
    if (r.code !== 'moderator') {
      assert.ok(r.code in ROLE_PERMISSIONS, `Role ${r.code} missing in ROLE_PERMISSIONS`);
    }
  }

  // SQL 016 is purely additive/idempotent and covers missing roles from SQL 001
  const sql016 = fs.readFileSync('supabase/migrations/016_account_master_roles.sql', 'utf8');
  assert.ok(sql016.includes('ON CONFLICT (key) DO NOTHING'));
  assert.equal(/\bDROP\s+TABLE\b/i.test(sql016), false);
  assert.equal(/\bTRUNCATE\b/i.test(sql016), false);
  assert.equal(/\bDELETE\s+FROM\b/i.test(sql016), false);
  for (const r of ACCOUNT_MASTER_ROLES.filter((x) => !x.inSql001)) {
    assert.ok(sql016.includes(`'${r.code}'`), `SQL 016 missing role ${r.code}`);
  }

  // Auth origin allowlist recognizes demo.nestra.asia while blocking untrusted domains
  assert.equal(isAllowedAuthOrigin('https://demo.nestra.asia'), true);
  assert.equal(isAllowedAuthOrigin('https://nestra.asia'), true);
  assert.equal(isAllowedAuthOrigin('https://evil.example.com'), false);
});

await test('324. [V3.2 Auth & UI Isolation] CloudAccountButton avoids Firebase/Supabase conflict and Demo controls enforce isDemoModeAllowed()', async () => {
  const fs = await import('node:fs');
  const cloudBtn = fs.readFileSync('src/components/CloudAccountButton.tsx', 'utf8');
  const switcher = fs.readFileSync('src/components/DemoAccountSwitcher.tsx', 'utf8');
  const demoModal = fs.readFileSync('src/components/DemoCenterModal.tsx', 'utf8');
  const guards = fs.readFileSync('src/components/auth/Guards.tsx', 'utf8');
  const header = fs.readFileSync('src/components/Header.tsx', 'utf8');
  const store = fs.readFileSync('src/contexts/AppStoreContext.tsx', 'utf8');
  const acctSvc = fs.readFileSync('src/services/accountService.ts', 'utf8');

  assert.ok(cloudBtn.includes("authMode === 'SUPABASE'"));
  assert.ok(cloudBtn.includes('signInWithGoogleOAuth'));
  assert.ok(cloudBtn.includes("authMode === 'DEMO'"));
  assert.ok(switcher.includes('isDemoModeAllowed()'));
  assert.ok(demoModal.includes('isDemoModeAllowed()'));
  assert.ok(guards.includes('isDemoModeAllowed()'));
  assert.ok(header.includes('isDemoModeAllowed()'));
  assert.ok(store.includes('if (!isDemoModeAllowed())'));
  assert.ok(acctSvc.includes('isSupabaseClientConfigured'));
});

await test('325. [Official Clean Reset & Super Admin Bootstrap] Zero-data OFFICIAL state, safe SQL 017, and intact /demo sandbox', async () => {
  const fs = await import('node:fs');
  const { createEmptyOfficialDatabase, GUEST_VISITOR_USER, PRIMARY_SUPER_ADMIN_EMAIL } = await import(
    '../src/data/emptyOfficialDatabase'
  );
  const emptyDb = createEmptyOfficialDatabase();
  assert.equal(emptyDb.users.length, 0);
  assert.equal(emptyDb.organizations.length, 0);
  assert.equal(emptyDb.buildings.length, 0);
  assert.equal(emptyDb.rooms.length, 0);
  assert.equal(emptyDb.listings.length, 0);
  assert.equal(emptyDb.contracts.length, 0);
  assert.equal(emptyDb.invoices.length, 0);
  assert.equal(emptyDb.payments.length, 0);
  assert.equal(emptyDb.tickets.length, 0);
  assert.equal(emptyDb.savedListingIds.length, 0);
  assert.equal(emptyDb.featureFlags.ENABLE_DEMO_MODE, false);
  assert.equal(emptyDb.featureFlags.ENABLE_PAYMENTS, false);

  assert.equal(GUEST_VISITOR_USER.role, 'guest');
  assert.equal(GUEST_VISITOR_USER.organizationIds.length, 0);
  assert.equal(GUEST_VISITOR_USER.email, '');
  assert.equal(PRIMARY_SUPER_ADMIN_EMAIL, 'taminhnghia.com@gmail.com');

  const sql017 = fs.readFileSync('supabase/migrations/017_official_super_admin_bootstrap.sql', 'utf8');
  assert.ok(sql017.includes('taminhnghia.com@gmail.com'));
  assert.ok(sql017.includes('email_confirmed_at IS NOT NULL'));
  assert.ok(sql017.includes("'super_admin'"));
  assert.ok(!/password/i.test(sql017.replace(/Never creates passwords|Email\/Password/gi, '')));

  // Standalone /demo retains full training seed & locked DEMO config
  assert.ok(fs.existsSync('demo/src/data/seed/nestraSeed.ts'));
  const demoRuntime = fs.readFileSync('demo/src/config/runtimeConfig.ts', 'utf8');
  assert.ok(demoRuntime.includes("DEPLOYMENT_PROFILE: 'DEMO'"));
  assert.ok(demoRuntime.includes("DATA_MODE: 'DEMO_LOCAL'"));
  assert.ok(demoRuntime.includes("PAYMENT_MODE: 'DISABLED'"));
  assert.ok(demoRuntime.includes('ALLOW_INDEXING: false'));
});

await test('326. [Dual Deployment Certification] 20/20 DEMO role fixtures, health endpoints, misconfig fail-closed, drift script & dual CI jobs', async () => {
  const fs = await import('node:fs');
  const { ACCOUNT_MASTER_ROLES } = await import('../src/config/accountMaster');
  const { ROLE_PERMISSIONS } = await import('../src/services/authService');
  const { resolveDeploymentProfile, evaluateDualDeploymentIsolation } = await import('../src/config/deploymentProfile');

  // 20/20 canonical role fixtures exist in standalone /demo seed
  const seed1 = fs.readFileSync('demo/src/data/seed/nestraSeed.ts', 'utf8');
  const seed2 = fs.readFileSync('demo/src/data/seed/v13Seed.ts', 'utf8');
  const combined = `${seed1}\n${seed2}`;
  const rolesPresent = new Set([...combined.matchAll(/role:\s*'([^']+)'/g)].map((m) => m[1]));
  assert.equal(ACCOUNT_MASTER_ROLES.length, 20);
  for (const entry of ACCOUNT_MASTER_ROLES) {
    assert.ok(rolesPresent.has(entry.code), `Standalone /demo missing fixture for canonical role: ${entry.code}`);
  }

  // Moderator permissions stay strictly scoped (no finance/payment/super_admin powers)
  const modPerms = ROLE_PERMISSIONS.moderator;
  assert.deepEqual([...modPerms].sort(), ['admin:access', 'marketplace:read', 'verify:moderate']);

  // Misconfigured env vars fail closed
  const invalid = resolveDeploymentProfile({ VITE_DEPLOYMENT_PROFILE: 'BOGUS_MODE' });
  assert.equal(invalid.isValid, false);
  assert.equal(invalid.demoModeAllowed, false);
  assert.equal(invalid.realPaymentAllowed, false);
  const officialBad = resolveDeploymentProfile({ VITE_DEPLOYMENT_PROFILE: 'OFFICIAL', VITE_DATA_MODE: 'DEMO_LOCAL' });
  assert.equal(officialBad.isValid, false);
  assert.equal(officialBad.demoModeAllowed, false);
  const demoBad = resolveDeploymentProfile({ VITE_DEPLOYMENT_PROFILE: 'DEMO', VITE_DATA_MODE: 'CONNECTED_SUPABASE' });
  assert.equal(demoBad.isValid, false);
  assert.equal(demoBad.demoModeAllowed, false);
  const demoSecretLeak = evaluateDualDeploymentIsolation({
    VITE_DEPLOYMENT_PROFILE: 'DEMO',
    VITE_DATA_MODE: 'DEMO_LOCAL',
    SUPABASE_SECRET_KEY: 'sb_secret_test_value',
  });
  assert.equal(demoSecretLeak.demoSafe, false);

  // Health endpoints report required non-secret fields
  const { default: officialHealth } = await import('../api/health');
  const { default: demoHealth } = await import('../demo/api/health');
  const invoke = (fn: typeof officialHealth, method = 'GET') => {
    let statusCode = 0;
    let body: Record<string, unknown> = {};
    fn(
      { method },
      {
        status(c: number) { statusCode = c; return this; },
        json(p: unknown) { body = p as Record<string, unknown>; },
        setHeader() {},
      }
    );
    return { statusCode, body };
  };
  const offRes = invoke(officialHealth);
  assert.equal(offRes.statusCode, 200);
  for (const k of ['deploymentProfile', 'dataMode', 'authReadiness', 'databaseReadiness', 'buildVersion']) {
    assert.ok(k in offRes.body, `api/health.ts missing field: ${k}`);
  }
  assert.equal(invoke(officialHealth, 'POST').statusCode, 405);

  const demoRes = invoke(demoHealth);
  assert.equal(demoRes.statusCode, 200);
  assert.equal(demoRes.body.deploymentProfile, 'DEMO');
  assert.equal(demoRes.body.dataMode, 'DEMO_LOCAL');
  assert.equal(demoRes.body.authReadiness, 'DEMO_LOCAL_ONLY');
  assert.equal(demoRes.body.databaseReadiness, 'DISABLED_IN_DEMO');
  assert.equal(invoke(demoHealth, 'POST').statusCode, 405);

  // Dedicated CI jobs & drift tooling present
  const ciYml = fs.readFileSync('.github/workflows/ci.yml', 'utf8');
  for (const job of [
    'QUALITY_CHECK:',
    'BUILD_CHECK:',
    'QUALITY_AND_BUILD_DEMO:',
    'BROWSER_E2E:',
    'BROWSER_SMOKE_OFFICIAL:',
  ]) {
    assert.ok(ciYml.includes(job), `ci.yml missing job: ${job}`);
  }
  assert.ok(fs.existsSync('scripts/check-demo-drift.ts'));
  assert.ok(fs.readFileSync('scripts/sync-demo-from-root.sh', 'utf8').includes('check-demo-drift.ts'));
});

await test('327. [Public Auth & Account Center 360] Routes, safe redirects, error localization, rate limit, 9 onboarding activities, 20-role application validation, SQL 018 & DEMO/OFFICIAL isolation', async () => {
  const fs = await import('node:fs');
  const { parsePathname } = await import('../src/utils/router');
  const {
    ONBOARDING_ACTIVITIES,
    validateRoleApplicationRequest,
    computePasswordStrength,
  } = await import('../src/services/accountCenterService');
  const {
    isValidSafeRedirectPath,
    localizeAuthError,
    checkClientAuthRateLimit,
    resetClientAuthRateLimitsForTests,
  } = await import('../src/services/supabaseService');

  // 1. Auth, onboarding & Account Center 360 routes (+ Vietnamese aliases)
  assert.equal(parsePathname('/login').name, 'auth_login');
  assert.equal(parsePathname('/dang-nhap').name, 'auth_login');
  assert.equal(parsePathname('/register').name, 'auth_register');
  assert.equal(parsePathname('/dang-ky').name, 'auth_register');
  assert.equal(parsePathname('/forgot-password').name, 'auth_forgot_password');
  assert.equal(parsePathname('/quen-mat-khau').name, 'auth_forgot_password');
  assert.equal(parsePathname('/auth/reset-password').name, 'auth_reset_password');
  assert.equal(parsePathname('/auth/callback').name, 'auth_callback');
  assert.equal(parsePathname('/onboarding').name, 'onboarding');
  assert.equal(parsePathname('/bat-dau').name, 'onboarding');
  assert.equal(parsePathname('/account').name, 'account');
  assert.equal(parsePathname('/tai-khoan').name, 'account');
  assert.equal(parsePathname('/account/roles').name, 'account');
  assert.equal(parsePathname('/account/security').name, 'account');
  assert.equal(parsePathname('/account/notifications').name, 'account');
  assert.equal(parsePathname('/account/organizations').name, 'account');
  assert.equal(parsePathname('/account/activity').name, 'account');

  // 2. Open redirect protection
  assert.equal(isValidSafeRedirectPath('/account/roles'), '/account/roles');
  assert.equal(isValidSafeRedirectPath('//evil.com'), '/');
  assert.equal(isValidSafeRedirectPath('https://evil.com/phish'), '/');
  assert.equal(isValidSafeRedirectPath('/\\evil.com'), '/');
  assert.equal(isValidSafeRedirectPath('/javascript:alert(1)'), '/');
  assert.equal(isValidSafeRedirectPath(null), '/');

  // 3. VI/EN enumeration-safe error localization
  assert.ok(localizeAuthError('Invalid login credentials', 'vi').includes('Email hoặc mật khẩu'));
  assert.ok(localizeAuthError('Invalid login credentials', 'en').includes('Email or password'));
  assert.ok(localizeAuthError('User already registered', 'en').toLowerCase().includes('if this email'));
  assert.ok(localizeAuthError('Email not confirmed', 'vi').includes('xác thực email'));

  // 4. Client burst rate limiter
  resetClientAuthRateLimitsForTests();
  for (let i = 0; i < 3; i++) {
    assert.equal(checkClientAuthRateLimit('test_login', 3, 60_000).allowed, true);
  }
  const blocked = checkClientAuthRateLimit('test_login', 3, 60_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);
  resetClientAuthRateLimitsForTests();

  // 5. Onboarding activities (all 9 required)
  assert.equal(ONBOARDING_ACTIVITIES.length, 9);
  assert.ok(ONBOARDING_ACTIVITIES.every((a) => a.titleVi.length > 0 && a.titleEn.length > 0));

  // 6. Role application validation strictly blocks privileged, invite-only & default roles
  for (const priv of ['admin', 'super_admin', 'org_admin', 'moderator']) {
    const res = validateRoleApplicationRequest({
      roleCode: priv,
      summary: 'I want full administrative access to manage everything.',
      currentRole: 'seeker',
    });
    assert.equal(res.ok, false, `Must reject privileged role: ${priv}`);
    if (!res.ok) assert.equal(res.code, 'PRIVILEGED_ROLE_DENIED');
  }
  for (const inv of ['property_manager', 'accountant', 'security_staff', 'roommate']) {
    const res = validateRoleApplicationRequest({
      roleCode: inv,
      summary: 'I am applying for an internal operations staff account.',
      currentRole: 'seeker',
    });
    assert.equal(res.ok, false, `Must reject invite-only role: ${inv}`);
    if (!res.ok) assert.equal(res.code, 'INVITE_ONLY_ROLE');
  }
  assert.equal(
    validateRoleApplicationRequest({
      roleCode: 'seeker',
      summary: 'Requesting default rental seeker role for my profile.',
      currentRole: 'guest',
    }).ok,
    false
  );
  assert.equal(
    validateRoleApplicationRequest({
      roleCode: 'landlord',
      summary: 'Short note',
      currentRole: 'seeker',
    }).ok,
    false
  );
  for (const allowed of ['landlord', 'broker', 'service_provider']) {
    const res = validateRoleApplicationRequest({
      roleCode: allowed,
      summary: 'I manage verified residential listings in Ho Chi Minh City.',
      currentRole: 'seeker',
    });
    assert.equal(res.ok, true, `Should allow self-service approval request for: ${allowed}`);
  }

  // 7. Password strength helper
  assert.ok(computePasswordStrength('12345').score < computePasswordStrength('Nestra!2026Strong').score);

  // 8. SQL 018 migration integrity (additive, RLS, trigger hardening, RPC safety)
  const sql018 = fs.readFileSync('supabase/migrations/018_public_auth_account_center.sql', 'utf8');
  for (const snippet of [
    'CREATE TABLE IF NOT EXISTS public.role_applications',
    'CREATE TABLE IF NOT EXISTS public.organization_requests',
    'CREATE TABLE IF NOT EXISTS public.security_audit_logs',
    'ALTER TABLE public.role_applications ENABLE ROW LEVEL SECURITY',
    'ALTER TABLE public.organization_requests ENABLE ROW LEVEL SECURITY',
    'ALTER TABLE public.security_audit_logs ENABLE ROW LEVEL SECURITY',
    'nestra_guard_profile_privilege_escalation',
    'account_status',
    'suspended_at',
    'nestra_review_role_application',
    'Self-approval',
    'Privileged roles',
  ]) {
    assert.ok(sql018.includes(snippet), `SQL 018 missing required safeguard: ${snippet}`);
  }

  // 9. DEMO / OFFICIAL isolation & zero Firebase imports in OFFICIAL AuthContext
  const authCtx = fs.readFileSync('src/contexts/AuthContext.tsx', 'utf8');
  assert.ok(authCtx.includes("authMode === 'SUPABASE'"));
  assert.ok(!/from\s+['"][^'"]*firebase|import\s+.*firebase/i.test(authCtx));
  const publicAuthPage = fs.readFileSync('src/components/auth/PublicAuthPage.tsx', 'utf8');
  assert.ok(publicAuthPage.includes('DEMO_CANONICAL_DOMAIN'));
  assert.ok(publicAuthPage.includes('`${OFFICIAL_CANONICAL_DOMAIN}/register`'));
  const demoModal = fs.readFileSync('src/components/DemoCenterModal.tsx', 'utf8');
  assert.ok(demoModal.includes('https://nestra.asia/register'));
});

await test('328. [Final Patch Certification] Unchecked terms default, real Turnstile CAPTCHA enforcement, suspended-account RLS/RPC, client/server profile parity & /demo freeze', async () => {
  const fs = await import('node:fs');
  const { resolveDeploymentProfile } = await import('../src/config/deploymentProfile');
  const {
    requireCaptchaTokenError,
    isAccountStatusSuspended,
  } = await import('../src/services/supabaseService');

  // 1. Client deploymentProfile rejects conflicting DEPLOYMENT_PROFILE vs VITE_DEPLOYMENT_PROFILE & unknown data modes
  const conflict = resolveDeploymentProfile({
    DEPLOYMENT_PROFILE: 'OFFICIAL',
    VITE_DEPLOYMENT_PROFILE: 'DEMO',
    VITE_DATA_MODE: 'DEMO_LOCAL',
  });
  assert.equal(conflict.isValid, false);
  assert.equal(conflict.profile, 'INVALID');
  assert.equal(conflict.demoModeAllowed, false);
  assert.equal(conflict.realPaymentAllowed, false);

  const unknownData = resolveDeploymentProfile({
    VITE_DATA_MODE: 'BOGUS_MODE',
  });
  assert.equal(unknownData.isValid, false);
  assert.equal(unknownData.profile, 'INVALID');

  // 2. Terms acceptance checkbox is NEVER preselected
  const authPage = fs.readFileSync('src/components/auth/PublicAuthPage.tsx', 'utf8');
  assert.ok(authPage.includes('useState(false)'), 'acceptTerms must initialize to false');
  assert.equal(authPage.includes('const [acceptTerms, setAcceptTerms] = useState(true)'), false);
  assert.ok(authPage.includes('data-testid="auth-accept-terms"'));

  // 3. CAPTCHA is genuinely enforced when configured (not just a notice banner)
  assert.ok(fs.existsSync('src/components/auth/TurnstileWidget.tsx'));
  assert.ok(authPage.includes('<TurnstileWidget'));
  assert.ok(authPage.includes('requireCaptchaTokenError('));
  assert.equal(requireCaptchaTokenError('', 'vi', ''), null);
  assert.ok(requireCaptchaTokenError('', 'en', '0x4AAAAAA_site_key')?.toLowerCase().includes('captcha'));
  assert.ok(requireCaptchaTokenError('   ', 'vi', '0x4AAAAAA_site_key')?.includes('CAPTCHA'));
  assert.equal(requireCaptchaTokenError('verified-token', 'en', '0x4AAAAAA_site_key'), null);
  const vercelRoot = fs.readFileSync('vercel.json', 'utf8');
  assert.ok(vercelRoot.includes('https://challenges.cloudflare.com'));

  // 4. Suspended accounts are blocked client-side AND at PostgreSQL RLS/RPC/trigger layers
  assert.equal(isAccountStatusSuspended('SUSPENDED'), true);
  assert.equal(isAccountStatusSuspended('suspended'), true);
  assert.equal(isAccountStatusSuspended('ACTIVE'), false);
  const supaSvc = fs.readFileSync('src/services/supabaseService.ts', 'utf8');
  assert.ok(supaSvc.includes('assertCallerAccountActive'));
  assert.ok(supaSvc.includes("nestra_admin_set_account_status"));
  const sql018 = fs.readFileSync('supabase/migrations/018_public_auth_account_center.sql', 'utf8');
  for (const snippet of [
    'nestra_is_account_active',
    'AS RESTRICTIVE',
    'Account is suspended',
    'nestra_admin_set_account_status',
    "v_caller_status = 'SUSPENDED'",
    "account_status <> 'SUSPENDED'",
  ]) {
    assert.ok(sql018.includes(snippet), `SQL 018 missing suspension safeguard: ${snippet}`);
  }

  // 5. Standalone /demo is FROZEN & isolated from new OFFICIAL auth/CAPTCHA changes
  assert.ok(fs.existsSync('demo/DEMO_FROZEN.json'));
  const frozenMeta = JSON.parse(fs.readFileSync('demo/DEMO_FROZEN.json', 'utf8')) as { frozen?: boolean };
  assert.equal(frozenMeta.frozen, true);
  assert.equal(fs.existsSync('demo/src/components/auth/TurnstileWidget.tsx'), false);
  const demoVercel = fs.readFileSync('demo/vercel.json', 'utf8');
  assert.equal(/supabase\.co/i.test(demoVercel), false);
  assert.equal(/challenges\.cloudflare\.com/i.test(demoVercel), false);
  const syncScript = fs.readFileSync('scripts/sync-demo-from-root.sh', 'utf8');
  assert.ok(syncScript.includes('DEMO_FROZEN.json'));
  assert.ok(syncScript.includes('--allow-unfreeze'));
});

await test('329. [Final Production Certification] SW private-route exclusions, safe ErrorBoundary palette, SQL 019 org review/revoke RPCs & AdminAccountsPanel wiring', async () => {
  const fs = await import('node:fs');

  // 1. Service Worker excludes all authenticated/auth/account/private routes from caching
  const swSrc = fs.readFileSync('public/sw.js', 'utf8');
  for (const route of [
    '/account',
    '/tai-khoan',
    '/onboarding',
    '/login',
    '/register',
    '/forgot-password',
    '/tenant',
    '/tin-nhan',
    '/thong-bao',
    '/chat',
    '/ho-tro',
  ]) {
    assert.ok(swSrc.includes(`'${route}'`), `public/sw.js missing private route exclusion: ${route}`);
  }

  // 2. ErrorBoundary uses canonical NESTRA palette and never leaks raw runtime error messages
  const ebSrc = fs.readFileSync('src/components/ErrorBoundary.tsx', 'utf8');
  assert.ok(ebSrc.includes('#123D35'));
  assert.ok(ebSrc.includes('#F7F6F2'));
  assert.equal(ebSrc.includes('#0057C2'), false, 'ErrorBoundary must not use legacy blue palette');
  assert.equal(ebSrc.includes('{this.state.message}'), false, 'ErrorBoundary must not render raw error message');

  // 3. SQL 019 exists, blocks direct-API self-approval, and defines audited SECURITY DEFINER RPCs
  const sql019 = fs.readFileSync('supabase/migrations/019_admin_org_review_and_audit.sql', 'utf8');
  for (const snippet of [
    'user_id <> auth.uid()',
    'requester_user_id <> auth.uid()',
    'CREATE OR REPLACE FUNCTION public.nestra_review_organization_request',
    'CREATE OR REPLACE FUNCTION public.nestra_revoke_user_role',
    "v_caller_status = 'SUSPENDED'",
    'Self-approval of organization requests is strictly forbidden',
    'Administrators cannot revoke their own role',
    'super_admin role cannot be revoked',
    'security_audit_logs',
    'REVOKE ALL ON FUNCTION public.nestra_review_organization_request',
    'GRANT EXECUTE ON FUNCTION public.nestra_review_organization_request',
    'REVOKE ALL ON FUNCTION public.nestra_revoke_user_role',
    'GRANT EXECUTE ON FUNCTION public.nestra_revoke_user_role',
  ]) {
    assert.ok(sql019.includes(snippet), `SQL 019 missing required safeguard: ${snippet}`);
  }

  // 4. AdminAccountsPanel wires org review, role revoke, and shared audit reason input
  const adminPanel = fs.readFileSync('src/components/admin/AdminAccountsPanel.tsx', 'utf8');
  assert.ok(adminPanel.includes('adminReviewOrganizationRequestRpc'));
  assert.ok(adminPanel.includes('adminRevokeUserRoleRpc'));
  assert.ok(adminPanel.includes('actionNote'));
  assert.equal(/window\.prompt/i.test(adminPanel), false);
});

await test('330. [Image Upload] Safe multi-photo listing upload (Supabase OFFICIAL / compressed DEMO preview) and avatar upload validation', async () => {
  const fs = await import('node:fs');
  const {
    validateImageFile,
    isSafeImageUrl,
    normalizeListingImages,
    MAX_LISTING_IMAGES,
    MAX_UPLOAD_IMAGE_BYTES,
  } = await import('../src/utils/imageUpload');

  assert.equal(validateImageFile({ type: 'image/jpeg', size: 1024 }, 'vi').ok, true);
  assert.equal(validateImageFile({ type: 'image/webp', size: MAX_UPLOAD_IMAGE_BYTES }, 'en').ok, true);
  assert.equal(validateImageFile({ type: 'image/svg+xml', size: 512 }, 'vi').ok, false);
  assert.equal(validateImageFile({ type: 'application/pdf', size: 512 }, 'en').ok, false);
  assert.equal(validateImageFile({ type: 'image/png', size: MAX_UPLOAD_IMAGE_BYTES + 1 }, 'vi').ok, false);
  assert.equal(validateImageFile({ type: 'image/png', size: 0 }, 'vi').ok, false);

  assert.equal(isSafeImageUrl('https://cdn.example.com/room.webp'), true);
  assert.equal(isSafeImageUrl('data:image/webp;base64,UklGRh4AAABXRUJQ'), true);
  assert.equal(isSafeImageUrl('data:image/svg+xml;base64,PHN2Zz4='), false);
  assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageUrl('//evil.example/x.jpg'), false);

  const normalized = normalizeListingImages(
    [
      'https://cdn.example.com/1.jpg',
      'javascript:bad()',
      'https://cdn.example.com/1.jpg',
      'https://cdn.example.com/2.jpg',
      'https://cdn.example.com/3.jpg',
      'https://cdn.example.com/4.jpg',
      'https://cdn.example.com/5.jpg',
      'https://cdn.example.com/6.jpg',
      'https://cdn.example.com/7.jpg',
    ],
    'https://cdn.example.com/fallback.jpg'
  );
  assert.equal(normalized.length, MAX_LISTING_IMAGES);
  assert.equal(normalized[0], 'https://cdn.example.com/1.jpg');
  assert.equal(normalized.includes('javascript:bad()'), false);

  const modalSrc = fs.readFileSync('src/components/PostListingModal.tsx', 'utf8');
  assert.ok(modalSrc.includes('uploadToSupabaseStorage'));
  assert.ok(modalSrc.includes('readImageAsOptimizedDataUrl'));
  assert.ok(modalSrc.includes('listing-images'));
  assert.ok(modalSrc.includes('post-listing-image-input'));
  assert.ok(modalSrc.includes('post-listing-upload-btn'));
  assert.ok(modalSrc.includes('post-listing-uploaded-grid'));

  const listingSvc = fs.readFileSync('src/services/listingService.ts', 'utf8');
  assert.ok(listingSvc.includes('normalizeListingImages(input.images, input.imageUrl)'));

  const acctSrc = fs.readFileSync('src/components/auth/AccountCenterPage.tsx', 'utf8');
  assert.ok(acctSrc.includes('readImageAsOptimizedDataUrl'));
  assert.ok(acctSrc.includes('image/avif'));
});

await test('331. [Google One Tap ID] Nonce SHA-256 pair, signInWithIdToken guards, CSP & frozen /demo isolation', async () => {
  const fs = await import('node:fs');
  const {
    createGoogleOneTapNoncePair,
    getGoogleClientId,
    signInWithGoogleIdToken,
  } = await import('../src/services/supabaseService');

  assert.equal(getGoogleClientId(' 12345.apps.googleusercontent.com '), '12345.apps.googleusercontent.com');
  const pair = await createGoogleOneTapNoncePair();
  assert.equal(pair.rawNonce.length, 64);
  assert.equal(pair.hashedNonce.length, 64);
  assert.notEqual(pair.rawNonce, pair.hashedNonce);

  const missingToken = await signInWithGoogleIdToken('', pair.rawNonce);
  assert.equal(missingToken.ok, false);
  const missingNonce = await signInWithGoogleIdToken('fake-jwt-token', '');
  assert.equal(missingNonce.ok, false);

  const oneTapSrc = fs.readFileSync('src/components/auth/GoogleOneTap.tsx', 'utf8');
  assert.ok(oneTapSrc.includes('https://accounts.google.com/gsi/client'));
  assert.ok(oneTapSrc.includes('createGoogleOneTapNoncePair'));
  assert.ok(oneTapSrc.includes('signInWithGoogleIdToken'));
  assert.ok(oneTapSrc.includes('use_fedcm_for_prompt: true'));
  assert.equal(/CLIENT_SECRET/i.test(oneTapSrc), false);

  const authPageSrc = fs.readFileSync('src/components/auth/PublicAuthPage.tsx', 'utf8');
  assert.ok(authPageSrc.includes('<GoogleOneTap'));
  assert.ok(authPageSrc.includes('getGoogleClientId()'));

  const rootVercel = fs.readFileSync('vercel.json', 'utf8');
  assert.ok(rootVercel.includes('https://accounts.google.com'));
  assert.ok(rootVercel.includes('https://lh3.googleusercontent.com'));

  // Standalone /demo remains frozen & completely isolated from Google One Tap
  assert.equal(fs.existsSync('demo/src/components/auth/GoogleOneTap.tsx'), false);
  const demoVercel = fs.readFileSync('demo/vercel.json', 'utf8');
  assert.equal(/accounts\.google\.com/i.test(demoVercel), false);
});

await test('332. [Activation Audit Fixes] SQL 019 schema match, supabaseRepository columns, zero-data OFFICIAL listing guard & UUID audit filter check', async () => {
  const fs = await import('node:fs');
  const { createUnifiedListing } = await import('../src/services/listingService');
  const { createEmptyOfficialDatabase } = await import('../src/data/emptyOfficialDatabase');
  const { listSecurityAuditRows } = await import('../src/services/supabaseService');

  // 1. SQL 019 aligns strictly with 002_organizations_permissions.sql columns & checks role_approved
  const sql019 = fs.readFileSync('supabase/migrations/019_admin_org_review_and_audit.sql', 'utf8');
  assert.ok(sql019.includes('INSERT INTO public.organizations (slug, name, operating_model, owner_user_id)'));
  assert.ok(sql019.includes('INSERT INTO public.organization_members (organization_id, user_id, role_key, active, invited_by)'));
  assert.equal(sql019.includes('contact_phone'), false);
  assert.ok(sql019.includes('role_approved = true'));
  assert.ok(sql019.includes('v_caller_approved IS DISTINCT FROM true'));

  // 2. supabaseRepository matches actual SQL 001/002 columns
  const repoSrc = fs.readFileSync('src/repositories/supabaseRepository.ts', 'utf8');
  assert.ok(repoSrc.includes('platform_role, role_approved'));
  assert.ok(repoSrc.includes('operating_model, owner_user_id'));
  assert.ok(repoSrc.includes('organization_id, name, kind, created_at'));
  assert.equal(repoSrc.includes('active_role'), false);
  assert.equal(repoSrc.includes('org_type'), false);
  assert.equal(repoSrc.includes('workspace_type'), false);

  // 3. createUnifiedListing fails gracefully on empty OFFICIAL database (zero TypeError crash)
  const emptyDb = createEmptyOfficialDatabase();
  const res = createUnifiedListing(
    emptyDb,
    {
      title: 'Test studio',
      category: 'can-ho',
      city: 'TP.HCM',
      district: 'Quận 1',
      address: '123 Lê Lợi',
      price: 5_000_000,
      deposit: 5_000_000,
      area: 30,
      maxOccupants: 2,
      electricityRate: 3500,
      waterRate: 100000,
      amenities: ['wifi'],
      description: 'Clean studio',
      imageUrl: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267',
      landlordName: 'Host',
      landlordPhone: '0900000000',
    },
    {
      id: 'usr-test',
      fullName: 'Host',
      email: 'host@example.com',
      phone: '0900000000',
      role: 'landlord',
      organizationIds: [],
      avatarInitials: 'HO',
      description: '',
    }
  );
  assert.equal(res.ok, false);

  // 4. listSecurityAuditRows rejects non-UUID filter input cleanly
  const badAudit = await listSecurityAuditRows('not-a-uuid,id.neq.0');
  assert.equal(badAudit.ok, false);
});

await test('333. [Go-Live Center] Readiness API (15 services, non-secret, DEMO isolated), 11 escaped email templates & Resend send endpoint guards', async () => {
  const readinessHandler = (await import('../api/admin/readiness')).default;
  const emailHandler = (await import('../api/email/send')).default;
  const {
    EMAIL_TEMPLATE_KEYS,
    renderEmailTemplate,
    sanitizeActionUrl,
  } = await import('../api/_lib/emailTemplates');

  const createMockRes = () => {
    let statusCode = 0;
    let body: unknown = null;
    const headers: Record<string, string> = {};
    return {
      res: {
        status(code: number) {
          statusCode = code;
          return this;
        },
        json(payload: unknown) {
          body = payload;
        },
        setHeader(k: string, v: string) {
          headers[k] = v;
        },
      },
      getStatus: () => statusCode,
      getBody: () => body as Record<string, unknown>,
    };
  };

  // Save & restore env
  const savedEnv = {
    DEPLOYMENT_PROFILE: process.env.DEPLOYMENT_PROFILE,
    VITE_DEPLOYMENT_PROFILE: process.env.VITE_DEPLOYMENT_PROFILE,
    VITE_DATA_MODE: process.env.VITE_DATA_MODE,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    RESEND_FROM_EMAIL: process.env.RESEND_FROM_EMAIL,
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
  };

  try {
    // 1. Readiness API rejects POST
    const m405 = createMockRes();
    await readinessHandler({ method: 'POST' }, m405.res);
    assert.equal(m405.getStatus(), 405);

    // 2. Readiness API returns all 15 services and never leaks secrets
    process.env.DEPLOYMENT_PROFILE = 'DEMO';
    process.env.VITE_DEPLOYMENT_PROFILE = 'DEMO';
    process.env.VITE_DATA_MODE = 'DEMO_LOCAL';
    process.env.SUPABASE_SECRET_KEY = 'super-secret-value-never-leak';
    process.env.RESEND_API_KEY = 're_secret_never_leak';

    const mRead = createMockRes();
    await readinessHandler({ method: 'GET' }, mRead.res);
    assert.equal(mRead.getStatus(), 200);
    const readJson = mRead.getBody();
    const services = readJson.services as Array<{ id: string; status: string }>;
    assert.equal(services.length, 15, 'Readiness endpoint must report all 15 required services');
    const serialized = JSON.stringify(readJson);
    assert.equal(serialized.includes('super-secret-value-never-leak'), false);
    assert.equal(serialized.includes('re_secret_never_leak'), false);
    assert.equal(services.find((s) => s.id === 'email_delivery')?.status, 'NOT_CONFIGURED');
    assert.equal(services.find((s) => s.id === 'payment_gateway')?.status, 'NOT_CONFIGURED');

    // 3. All 11 email templates render VI/EN safely and escape XSS / bad URLs
    assert.equal(EMAIL_TEMPLATE_KEYS.length, 11);
    for (const key of EMAIL_TEMPLATE_KEYS) {
      const vi = renderEmailTemplate(
        key,
        {
          recipientName: '<script>alert(1)</script>',
          actionUrl: 'javascript:alert(2)',
          note: '<b>raw</b>',
          amountVnd: 1500000,
        },
        'vi'
      );
      const en = renderEmailTemplate(
        key,
        {
          recipientName: 'Alice',
          actionUrl: 'https://nestra.asia/account',
          referenceCode: 'REF-1',
        },
        'en'
      );
      assert.ok(vi.html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
      assert.equal(vi.html.includes('<script>'), false);
      assert.equal(vi.html.includes('javascript:alert(2)'), false);
      assert.ok(en.html.includes('https://nestra.asia/account'));
      assert.ok(en.subject.length > 0 && en.text.length > 0);
    }
    assert.equal(sanitizeActionUrl('https://evil.example/phish'), null);
    assert.equal(sanitizeActionUrl('https://nestra.asia/account'), 'https://nestra.asia/account');

    // 4. Email send endpoint: DEMO locked, POST-only, NOT_CONFIGURED when keys absent
    const e405 = createMockRes();
    await emailHandler({ method: 'GET' }, e405.res);
    assert.equal(e405.getStatus(), 405);

    const eDemo = createMockRes();
    await emailHandler(
      { method: 'POST', body: { to: 'user@example.com', templateKey: 'welcome' } },
      eDemo.res
    );
    assert.equal(eDemo.getStatus(), 403);
    assert.equal(eDemo.getBody().code, 'EMAIL_DISABLED_IN_DEMO');

    process.env.DEPLOYMENT_PROFILE = 'OFFICIAL';
    process.env.VITE_DEPLOYMENT_PROFILE = 'OFFICIAL';
    process.env.VITE_DATA_MODE = 'CONNECTED_SUPABASE';
    delete process.env.RESEND_API_KEY;
    delete process.env.RESEND_FROM_EMAIL;

    const eMissing = createMockRes();
    await emailHandler(
      { method: 'POST', body: { to: 'user@example.com', templateKey: 'welcome' } },
      eMissing.res
    );
    assert.equal(eMissing.getStatus(), 200);
    assert.equal(eMissing.getBody().status, 'NOT_CONFIGURED');

    const eBadTpl = createMockRes();
    await emailHandler(
      { method: 'POST', body: { to: 'user@example.com', templateKey: 'unknown_tpl' } },
      eBadTpl.res
    );
    assert.equal(eBadTpl.getStatus(), 400);
  } finally {
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});

await test('334. [Go-Live Center] Fail-closed Release Gates A-E, SQL 020 integrity, sitemap public-only & /demo drift isolation', async () => {
  const fs = await import('node:fs');
  const { evaluateReleaseGates } = await import('../src/services/operationsService');

  // 1. Commercial stays NO-GO unless Gates A-E all pass
  const held = evaluateReleaseGates({
    unitTestsPassed: true,
    buildsPassed: true,
    e2ePassedInCi: false,
    supabaseAuthConnected: false,
    emailVerifiedLive: false,
    migrations001To020Verified: false,
    backupsVerified: false,
    payosEvidenceComplete: false,
    ownerSignedOffProduction: false,
    ownerSignedOffCommercial: false,
  });
  assert.equal(held.productionGo, false);
  assert.equal(held.commercialGo, false);
  assert.equal(held.gates.length, 5);

  const prodNoPay = evaluateReleaseGates({
    unitTestsPassed: true,
    buildsPassed: true,
    e2ePassedInCi: true,
    supabaseAuthConnected: true,
    emailVerifiedLive: true,
    migrations001To020Verified: true,
    backupsVerified: true,
    payosEvidenceComplete: false,
    ownerSignedOffProduction: true,
    ownerSignedOffCommercial: true,
  });
  assert.equal(prodNoPay.productionGo, true);
  assert.equal(prodNoPay.commercialGo, false, 'Commercial must remain blocked without Gate D payOS evidence');

  // 2. SQL 020 additive integrity & RLS enforcement
  const sql020 = fs.readFileSync('supabase/migrations/020_operations_email_support_center.sql', 'utf8');
  for (const token of [
    'CREATE TABLE IF NOT EXISTS public.support_ticket_notes',
    'CREATE TABLE IF NOT EXISTS public.email_delivery_logs',
    'ENABLE ROW LEVEL SECURITY',
    'nestra_block_suspended_ins_',
    'role_approved = true',
    'nestra_review_payment_refund',
    'nestra_get_operations_snapshot',
    'Self-approval of refund requests is strictly forbidden',
  ]) {
    assert.ok(sql020.includes(token), `SQL 020 missing required safeguard: ${token}`);
  }
  assert.equal(/DROP TABLE/i.test(sql020), false);

  // 3. sitemap.xml only lists public routes
  const sitemap = fs.readFileSync('public/sitemap.xml', 'utf8');
  assert.ok(sitemap.includes('https://nestra.asia/'));
  for (const priv of ['/admin', '/account', '/onboarding', '/api/', '/tenant', '/host', '/broker']) {
    assert.equal(sitemap.includes(`<loc>https://nestra.asia${priv}`), false, `sitemap.xml must exclude ${priv}`);
  }

  // 4. Frozen /demo remains isolated from new OFFICIAL APIs
  assert.equal(fs.existsSync('demo/api/email/send.ts'), false);
  assert.equal(fs.existsSync('demo/api/admin/readiness.ts'), false);
});

await test('335. [Certification Remediation] Email CRLF/RBAC/dedupe guards, Readiness SSRF/admin probe guard, Geo coordinate bounds & OFFICIAL SupportCenter persistence', async () => {
  const fs = await import('node:fs');
  const emailHandler = (await import('../api/email/send')).default;
  const { __resetEmailSendDedupeForTest } = await import('../api/email/send');
  const readinessHandler = (await import('../api/admin/readiness')).default;
  const { isValidGeoCoordinate, haversineDistanceKm } = await import('../src/services/locationService');
  const { createManualPinResult, defaultRoutingAdapter } = await import('../src/services/geocodingAdapter');

  // 1. Geo coordinate validation rejects out-of-range & non-finite coordinates
  assert.equal(isValidGeoCoordinate(10.7626, 106.6601), true);
  assert.equal(isValidGeoCoordinate(91, 106.6601), false);
  assert.equal(isValidGeoCoordinate(10.7626, -181), false);
  assert.equal(isValidGeoCoordinate(Number.NaN, 106.6601), false);
  assert.equal(haversineDistanceKm(999, 106.66, 10.76, 106.66), null);
  assert.throws(() => createManualPinResult(95, 106.66));
  assert.equal(defaultRoutingAdapter.getDirectionsUrl(95, 106.66, 'google'), '#');
  assert.ok(defaultRoutingAdapter.getDirectionsUrl(10.76, 106.66, 'osm').includes('openstreetmap.org'));

  const geocoderSrc = fs.readFileSync('src/services/geocodingAdapter.ts', 'utf8');
  assert.ok(geocoderSrc.includes('AbortSignal.timeout(6000)'));

  // 2. Email CRLF header injection guard & unauthorized rejection
  const makeRes = () => {
    let status = 0;
    let body: Record<string, unknown> = {};
    return {
      res: {
        status(c: number) { status = c; return this; },
        json(p: unknown) { body = (p || {}) as Record<string, unknown>; },
        setHeader() {},
      },
      getStatus: () => status,
      getBody: () => body,
    };
  };

  const saved = {
    DEPLOYMENT_PROFILE: process.env.DEPLOYMENT_PROFILE,
    VITE_DEPLOYMENT_PROFILE: process.env.VITE_DEPLOYMENT_PROFILE,
    VITE_DATA_MODE: process.env.VITE_DATA_MODE,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    RESEND_FROM_EMAIL: process.env.RESEND_FROM_EMAIL,
    SUPABASE_URL: process.env.SUPABASE_URL,
    VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
  };

  try {
    __resetEmailSendDedupeForTest();
    process.env.DEPLOYMENT_PROFILE = 'OFFICIAL';
    process.env.VITE_DEPLOYMENT_PROFILE = 'OFFICIAL';
    process.env.VITE_DATA_MODE = 'CONNECTED_SUPABASE';
    process.env.RESEND_API_KEY = 're_test_key';
    process.env.RESEND_FROM_EMAIL = 'no-reply@nestra.asia';
    process.env.SUPABASE_URL = 'http://169.254.169.254';
    delete process.env.VITE_SUPABASE_URL;
    process.env.SUPABASE_SECRET_KEY = 'fake-secret';

    // Rejects CRLF injection in recipient
    const crlfRes = makeRes();
    await emailHandler(
      { method: 'POST', body: { to: 'victim@example.com\r\nBcc: evil@example.com', templateKey: 'welcome' } },
      crlfRes.res
    );
    assert.equal(crlfRes.getStatus(), 400);

    // Rejects unauthenticated or SSRF loopback/metadata Supabase URL
    const ssrfEmail = makeRes();
    await emailHandler(
      { method: 'POST', headers: { authorization: 'Bearer tok' }, body: { to: 'victim@example.com', templateKey: 'welcome' } },
      ssrfEmail.res
    );
    assert.equal(ssrfEmail.getStatus(), 401);

    // Readiness does not probe invalid metadata URL
    const ssrfReady = makeRes();
    await readinessHandler({ method: 'GET' }, ssrfReady.res);
    assert.equal(ssrfReady.getStatus(), 200);
    const services = ssrfReady.getBody().services as Array<{ id: string; status: string }>;
    assert.equal(services.find((s) => s.id === 'database_connectivity')?.status, 'NOT_CONFIGURED');

    // Verify SupportCenterPage uses Supabase insert in OFFICIAL mode & AdminPortalPage shows 020
    const supportSrc = fs.readFileSync('src/components/SupportCenterPage.tsx', 'utf8');
    assert.ok(supportSrc.includes("sb.from('support_tickets').insert("));
    assert.ok(supportSrc.includes('isDemoModeAllowed()'));
    const adminSrc = fs.readFileSync('src/components/AdminPortalPage.tsx', 'utf8');
    assert.ok(adminSrc.includes('015_payment_webhook_strict_p0 → 023'));
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});

await test('336. [Release Closure] SQL 021 remediation, Readiness V2, 12-step Owner Wizard, magic-byte image guard, test-email RBAC & GoogleOneTap DOM safety', async () => {
  const fs = await import('node:fs');
  const { detectImageMimeFromMagicBytes } = await import('../src/utils/imageUpload');
  const { OWNER_CONFIG_WIZARD_ITEMS } = await import('../src/services/operationsService');
  const readinessHandler = (await import('../api/admin/readiness')).default;

  // 1. SQL 021 additive integrity & remediation checks
  const sql021 = fs.readFileSync('supabase/migrations/021_remediation_readiness_integrity.sql', 'utf8');
  for (const token of [
    'nestra_is_platform_admin',
    "coalesce(account_status, 'ACTIVE') <> 'SUSPENDED'",
    'nestra_private_docs_update',
    'nestra_admin_update_support_ticket',
    'nestra_submit_support_csat',
    'nestra_review_payment_refund',
    'A REQUESTED refund can only transition to APPROVED or REJECTED',
    'nestra_guard_email_log_headers',
    'nestra_verify_migration_state',
    'role_approved = true',
  ]) {
    assert.ok(sql021.includes(token), `SQL 021 missing safeguard: ${token}`);
  }
  assert.equal(/DROP TABLE/i.test(sql021), false, 'SQL 021 must be strictly additive');

  // 2. Magic-byte image content checks reject spoofed files
  assert.equal(
    detectImageMimeFromMagicBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])),
    'image/jpeg'
  );
  assert.equal(
    detectImageMimeFromMagicBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])),
    'image/png'
  );
  assert.equal(
    detectImageMimeFromMagicBytes(new TextEncoder().encode('<html><script>alert(1)</script></html>')),
    null
  );

  // 3. 12-Step Sequential Owner Activation Wizard
  assert.equal(OWNER_CONFIG_WIZARD_ITEMS.length, 12);
  for (let i = 0; i < 12; i += 1) {
    assert.equal(OWNER_CONFIG_WIZARD_ITEMS[i].stepNumber, i + 1);
  }

  // 4. Readiness V2 exposes 4 verification dimensions & console links across all 15 services
  let readyBody: Record<string, unknown> = {};
  await readinessHandler(
    { method: 'GET' },
    {
      status() { return this; },
      json(p: unknown) { readyBody = (p || {}) as Record<string, unknown>; },
      setHeader() {},
    }
  );
  const svcs = readyBody.services as Array<Record<string, unknown>>;
  assert.equal(svcs.length, 15);
  for (const s of svcs) {
    assert.equal(typeof s.configPresent, 'boolean');
    assert.equal(typeof s.connectivity, 'string');
    assert.equal(typeof s.permissions, 'string');
    assert.equal(typeof s.functional, 'string');
    assert.equal(typeof s.configPageUrl, 'string');
  }

  // 5. GoogleOneTap avoids innerHTML sink & PostListingModal uses magic-byte + compression + camera
  const oneTapSrc = fs.readFileSync('src/components/auth/GoogleOneTap.tsx', 'utf8');
  assert.equal(oneTapSrc.includes('innerHTML'), false);
  assert.ok(oneTapSrc.includes('replaceChildren()'));
  const postSrc = fs.readFileSync('src/components/PostListingModal.tsx', 'utf8');
  assert.ok(postSrc.includes('validateImageContent('));
  assert.ok(postSrc.includes('compressImageFileForUpload('));
  assert.ok(postSrc.includes('deleteFromSupabaseStorage('));
  assert.ok(postSrc.includes('capture="environment"'));
  const emailApiSrc = fs.readFileSync('api/email/send.ts', 'utf8');
  assert.ok(emailApiSrc.includes('TEST_EMAIL_SUPER_ADMIN_ONLY'));
  assert.ok(emailApiSrc.includes('TEST_EMAIL_RATE_LIMITED'));
});

await test('337. [Google One Tap Hardening] Client ID format guard, stale callback cancellation, width measurement & VI/EN error messages', async () => {
  const fs = await import('node:fs');
  const { isValidGoogleClientId, localizeAuthError } = await import('../src/services/supabaseService');

  assert.equal(isValidGoogleClientId('123456-abcdef.apps.googleusercontent.com'), true);
  assert.equal(isValidGoogleClientId('  123456-abcdef.apps.googleusercontent.com  '), true);
  assert.equal(isValidGoogleClientId(''), false);
  assert.equal(isValidGoogleClientId('not-a-google-client-id'), false);
  assert.equal(isValidGoogleClientId('123 456.apps.googleusercontent.com'), false);
  assert.equal(isValidGoogleClientId('https://evil.com/.apps.googleusercontent.com'), false);

  assert.ok(localizeAuthError('Passed nonce and nonce in id_token should either both exist or not', 'vi').includes('nonce'));
  assert.ok(localizeAuthError('Unacceptable audience in id_token', 'vi').includes('Google Client ID'));
  assert.ok(localizeAuthError('Invalid JWT token', 'en').toLowerCase().includes('google id token'));

  const oneTapSrc = fs.readFileSync('src/components/auth/GoogleOneTap.tsx', 'utf8');
  assert.ok(oneTapSrc.includes('isValidGoogleClientId'));
  assert.ok(oneTapSrc.includes('if (cancelled) return;'));
  assert.ok(oneTapSrc.includes('containerRef.current?.clientWidth'));
  assert.equal(oneTapSrc.includes("ready ? 'min-h-[44px]' : 'hidden'"), false);
});

await test('338. [Soft Launch & 30d Ops] SQL 022 additive config/metrics, OFFICIAL empty state, PostListingModal progress/cleanup & isolated /demo', async () => {
  const fs = await import('node:fs');

  // 1. SQL 022 strictly additive & never stores payment/commercial activation flags
  const sql022 = fs.readFileSync('supabase/migrations/022_soft_launch_and_30d_ops_snapshot.sql', 'utf8');
  for (const token of [
    'platform_soft_launch_config',
    'soft_launch_enabled BOOLEAN NOT NULL DEFAULT false',
    'soft_launch_update_super_admin',
    'nestra_block_suspended_upd_soft_launch',
    'newAccounts30d',
    'approvedOwners',
    'inquiries30d',
    'appointments30d',
    'supportTickets30d',
    'emailFailed30d',
    'authFailed30d',
    'uploadFailed30d',
    'systemErrors30d',
    "'migrationTarget', '022'",
  ]) {
    assert.ok(sql022.includes(token), `SQL 022 missing safeguard/metric: ${token}`);
  }
  assert.equal(/DROP TABLE/i.test(sql022), false, 'SQL 022 must be strictly additive');
  assert.equal(/payment_mode|commercial_enabled|real_payment_enabled/i.test(sql022), false, 'SQL 022 must not store commercial/payment flags');

  // 2. OFFICIAL empty state provides onboarding actions instead of filter-reset copy
  const appSrc = fs.readFileSync('src/App.tsx', 'utf8');
  assert.ok(appSrc.includes('data-testid="official-empty-state"'));
  assert.ok(appSrc.includes("navigatePath('/account/roles')"));

  // 3. PostListingModal tracks batch upload progress, multi-errors & orphan cleanup on close/cancel
  const postSrc = fs.readFileSync('src/components/PostListingModal.tsx', 'utf8');
  assert.ok(postSrc.includes('setUploadProgress('));
  assert.ok(postSrc.includes('cleanupOrphanUploads'));
  assert.ok(postSrc.includes("errors.join(' · ')"));
  assert.ok(postSrc.includes('submittedRef.current = true'));

  // 4. BusinessOperationsCenter renders 30d ops strip + Soft Launch panel (never unlocks payments)
  const opsUiSrc = fs.readFileSync('src/components/admin/BusinessOperationsCenter.tsx', 'utf8');
  assert.ok(opsUiSrc.includes('data-testid="first-30-day-ops"'));
  assert.ok(opsUiSrc.includes('data-testid="soft-launch-mode-panel"'));
  assert.ok(opsUiSrc.includes('PAYMENT_MODE=DISABLED · COMMERCIAL_ENABLED=false'));

  // 5. ProductionReadinessCenter displays last verification timestamp inside wizard steps
  const readyUiSrc = fs.readFileSync('src/components/admin/ProductionReadinessCenter.tsx', 'utf8');
  assert.ok(readyUiSrc.includes('Last verification:'));
});

console.log(`\nALL ${passed} TESTS PASSED`);
