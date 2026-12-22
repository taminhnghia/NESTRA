import type { MarketplaceListingView, Room, UserCostProfile } from '../types/domain';
import type { RentalListing } from '../types/rental';
import { formatVND } from '../utils/format';

export type FeeCalculationMode =
  | 'METERED'
  | 'PER_PERSON'
  | 'PER_ROOM'
  | 'PER_VEHICLE'
  | 'FIXED'
  | 'INCLUDED'
  | 'UNKNOWN';

export interface TrueCostInput {
  occupants: number;
  motorbikes: number;
  vehicles?: number;
  electricityKwh: number;
  waterM3: number;
  hasAC?: boolean;
  hasEV?: boolean;
  leaseTermMonths?: number;
  prepaidRentMonths?: number; // Default 1 (first month rent)
  brokerFee?: number; // Optional one-time broker fee
  otherMandatoryMoveInFees?: number; // Access card, contract admin fee, etc.
  // V2.0 True Cost V2 optional fields
  estimatedMovingCost?: number; // One-time moving/cleaning setup estimate
  estimatedMonthlyCommuteCost?: number; // Recurring monthly commute estimate
}

export const DEFAULT_USER_COST_PROFILE: UserCostProfile = {
  occupants: 1,
  motorbikes: 1,
  vehicles: 1,
  electricityKwh: 90,
  waterM3: 3,
  hasAC: true,
  hasEV: false,
  leaseTermMonths: 12,
};

export interface CostLineItem {
  key: string;
  label: string;
  group: 'rent' | 'monthly_fee' | 'move_in';
  mode: FeeCalculationMode;
  amount: number | null; // null = unknown ("Chưa rõ") — NEVER treated as 0 for completeness!
  status: 'confirmed' | 'estimated' | 'unknown';
  note: string;
}

export interface TrueCostResult {
  // Unified 3-group output (§7)
  listedRent: number;
  monthlyLines: CostLineItem[];
  moveInLines: CostLineItem[];
  lines: CostLineItem[]; // Backward-compatible flat monthly list (rent + recurring fees)
  baseRent: number;
  monthlyEstimatedTotal: number;
  costPerPerson: number;
  initialMoveInCost: number; // Deposit + prepaid rent + optional one-time fees (NO double counting)
  refundableDeposit: number;
  prepaidRent: number;
  brokerFee: number;
  otherMoveInFees: number;
  unknownCount: number;
  unknownFeeLabels: string[];
  hasIncompleteInfo: boolean;
  hasEstimatedItems: boolean;
  sixMonthTotal: number;
  twelveMonthTotal: number;
  // V2.0 True Cost V2 clear separation (no double counting)
  estimatedMovingCost: number;
  estimatedMonthlyCommuteCost: number;
  cashPreparedToday: number; // Deposit + prepaid + broker + other move-in + moving setup
  monthlyConsumedLivingCost: number; // Recurring monthly operating total + monthly commute (excludes refundable deposit)
}

export function describeRoomFees(room: Room) {
  const electricityFee =
    room.electricityMode === 'INCLUDED'
      ? 'Đã bao gồm'
      : room.electricityMode === 'STATE_RATE'
      ? 'Giá nhà nước'
      : room.electricityMode === 'UNKNOWN'
      ? 'Thỏa thuận'
      : `${formatVND(room.electricityRate)}/kWh`;

  const waterFee =
    room.waterMode === 'INCLUDED'
      ? 'Đã bao gồm'
      : room.waterMode === 'STATE_RATE'
      ? 'Giá nhà nước'
      : room.waterMode === 'PER_PERSON'
      ? `${formatVND(room.waterRate)}/người`
      : room.waterMode === 'PER_M3'
      ? `${formatVND(room.waterRate)}/m³`
      : room.waterMode === 'FLAT'
      ? `${formatVND(room.waterRate)}/phòng`
      : 'Thỏa thuận';

  const internetFee =
    room.internetMode === 'INCLUDED'
      ? 'Miễn phí'
      : room.internetMode === 'SELF_SETUP'
      ? 'Tự lắp đặt'
      : room.internetMode === 'FLAT'
      ? `${formatVND(room.internetFee)}/phòng`
      : 'Thỏa thuận';

  const parkingFee =
    room.parkingMode === 'INCLUDED'
      ? 'Miễn phí'
      : room.parkingMode === 'FLAT'
      ? `${formatVND(room.parkingFee)}/xe`
      : 'Thỏa thuận';

  return { electricityFee, waterFee, internetFee, parkingFee };
}

/**
 * Canonical V1.4.0 True Cost Engine — SINGLE SOURCE OF TRUTH across cards,
 * detail pages, comparison modal, smart search, and AI assistant.
 *
 * Strictly separates:
 * 1. Listed rent (`listedRent` / `baseRent`)
 * 2. Recurring monthly operating total (`monthlyEstimatedTotal`, `costPerPerson`)
 * 3. One-time move-in upfront total (`initialMoveInCost` = refundable deposit + prepaid rent + optional one-time fees)
 *
 * Security deposit is NEVER added to monthly operating costs.
 * Prepaid rent is NEVER double-counted.
 * Unknown fees remain `amount: null` and are NEVER silently treated as free.
 */
export function calculateRoomTrueCost(
  room: Room,
  input: TrueCostInput | UserCostProfile
): TrueCostResult {
  const safeOccupants = Math.max(1, Math.floor(input.occupants || 1));
  const bikeCount = 'vehicles' in input && input.vehicles !== undefined ? input.vehicles : input.motorbikes;
  const safeBikes = Math.max(0, Math.floor(bikeCount || 0));
  const baseKwh = Math.max(0, input.electricityKwh || 0);
  const hasAcFlag = input.hasAC !== false;
  const safeKwh = hasAcFlag ? baseKwh : Math.max(0, Math.round(baseKwh * 0.65));
  const safeWaterM3 = Math.max(0, input.waterM3 || safeOccupants * 3);
  const prepaidMonths =
    'prepaidRentMonths' in input && typeof input.prepaidRentMonths === 'number'
      ? Math.max(0, input.prepaidRentMonths)
      : 1;
  const brokerFee = 'brokerFee' in input && typeof input.brokerFee === 'number' ? Math.max(0, Math.round(input.brokerFee)) : 0;
  const otherMoveInFees =
    'otherMandatoryMoveInFees' in input && typeof input.otherMandatoryMoveInFees === 'number'
      ? Math.max(0, Math.round(input.otherMandatoryMoveInFees))
      : 0;
  const estimatedMovingCost =
    'estimatedMovingCost' in input && typeof input.estimatedMovingCost === 'number'
      ? Math.max(0, Math.round(input.estimatedMovingCost))
      : 0;
  const estimatedMonthlyCommuteCost =
    'estimatedMonthlyCommuteCost' in input && typeof input.estimatedMonthlyCommuteCost === 'number'
      ? Math.max(0, Math.round(input.estimatedMonthlyCommuteCost))
      : 0;

  const lines: CostLineItem[] = [];
  const unknownFeeLabels: string[] = [];

  // 1. Base listed rent
  lines.push({
    key: 'rent',
    label: 'Tiền thuê cơ bản',
    group: 'rent',
    mode: 'FIXED',
    amount: room.baseRent,
    status: 'confirmed',
    note: 'Cố định mỗi tháng',
  });

  // 2. Electricity
  if (room.electricityMode === 'INCLUDED') {
    lines.push({
      key: 'elec',
      label: 'Tiền điện',
      group: 'monthly_fee',
      mode: 'INCLUDED',
      amount: 0,
      status: 'confirmed',
      note: 'Đã bao gồm trong giá thuê',
    });
  } else if (room.electricityMode === 'STATE_RATE') {
    const rate = room.electricityRate || 2500;
    lines.push({
      key: 'elec',
      label: `Tiền điện (~${safeKwh} kWh)`,
      group: 'monthly_fee',
      mode: 'METERED',
      amount: Math.round(safeKwh * rate),
      status: 'estimated',
      note: `Ước tính biểu giá nhà nước (~${formatVND(rate)}/kWh)`,
    });
  } else if (room.electricityMode === 'PER_KWH' && room.electricityRate > 0) {
    lines.push({
      key: 'elec',
      label: `Tiền điện (~${safeKwh} kWh)`,
      group: 'monthly_fee',
      mode: 'METERED',
      amount: Math.round(safeKwh * room.electricityRate),
      status: 'estimated',
      note: `${formatVND(room.electricityRate)}/kWh${input.hasEV ? ' (chưa gồm phụ phí sạc xe điện nếu có)' : ''}`,
    });
  } else {
    unknownFeeLabels.push('Tiền điện');
    lines.push({
      key: 'elec',
      label: 'Tiền điện',
      group: 'monthly_fee',
      mode: 'UNKNOWN',
      amount: null,
      status: 'unknown',
      note: 'Chưa rõ đơn giá — cần hỏi chủ nhà',
    });
  }

  // 3. Water
  if (room.waterMode === 'INCLUDED') {
    lines.push({
      key: 'water',
      label: 'Tiền nước',
      group: 'monthly_fee',
      mode: 'INCLUDED',
      amount: 0,
      status: 'confirmed',
      note: 'Đã bao gồm trong giá thuê',
    });
  } else if (room.waterMode === 'PER_PERSON' && room.waterRate > 0) {
    lines.push({
      key: 'water',
      label: `Tiền nước (${safeOccupants} người)`,
      group: 'monthly_fee',
      mode: 'PER_PERSON',
      amount: Math.round(safeOccupants * room.waterRate),
      status: 'confirmed',
      note: `${formatVND(room.waterRate)}/người`,
    });
  } else if (room.waterMode === 'PER_M3' && room.waterRate > 0) {
    lines.push({
      key: 'water',
      label: `Tiền nước (~${safeWaterM3} m³)`,
      group: 'monthly_fee',
      mode: 'METERED',
      amount: Math.round(safeWaterM3 * room.waterRate),
      status: 'estimated',
      note: `${formatVND(room.waterRate)}/m³`,
    });
  } else if (room.waterMode === 'STATE_RATE') {
    lines.push({
      key: 'water',
      label: `Tiền nước (~${safeWaterM3} m³)`,
      group: 'monthly_fee',
      mode: 'METERED',
      amount: Math.round(safeWaterM3 * 12000),
      status: 'estimated',
      note: 'Ước tính biểu giá sinh hoạt ~12.000 đ/m³',
    });
  } else if (room.waterMode === 'FLAT' && room.waterRate > 0) {
    lines.push({
      key: 'water',
      label: 'Tiền nước',
      group: 'monthly_fee',
      mode: 'PER_ROOM',
      amount: room.waterRate,
      status: 'confirmed',
      note: 'Khoán theo phòng',
    });
  } else {
    unknownFeeLabels.push('Tiền nước');
    lines.push({
      key: 'water',
      label: 'Tiền nước',
      group: 'monthly_fee',
      mode: 'UNKNOWN',
      amount: null,
      status: 'unknown',
      note: 'Chưa rõ đơn giá nước',
    });
  }

  // 4. Internet
  if (room.internetMode === 'INCLUDED') {
    lines.push({
      key: 'internet',
      label: 'Internet / Wifi',
      group: 'monthly_fee',
      mode: 'INCLUDED',
      amount: 0,
      status: 'confirmed',
      note: 'Miễn phí',
    });
  } else if (room.internetMode === 'FLAT' && room.internetFee > 0) {
    lines.push({
      key: 'internet',
      label: 'Internet / Wifi',
      group: 'monthly_fee',
      mode: 'PER_ROOM',
      amount: room.internetFee,
      status: 'confirmed',
      note: 'Cố định/phòng',
    });
  } else {
    unknownFeeLabels.push('Internet / Wifi');
    lines.push({
      key: 'internet',
      label: 'Internet / Wifi',
      group: 'monthly_fee',
      mode: 'UNKNOWN',
      amount: null,
      status: 'unknown',
      note: 'Người thuê tự đăng ký hoặc thỏa thuận',
    });
  }

  // 5. Parking
  if (room.parkingMode === 'INCLUDED') {
    lines.push({
      key: 'parking',
      label: `Giữ xe (${safeBikes} xe)`,
      group: 'monthly_fee',
      mode: 'INCLUDED',
      amount: 0,
      status: 'confirmed',
      note: 'Miễn phí',
    });
  } else if (room.parkingMode === 'FLAT' && room.parkingFee > 0) {
    lines.push({
      key: 'parking',
      label: `Giữ xe (${safeBikes} xe)`,
      group: 'monthly_fee',
      mode: 'PER_VEHICLE',
      amount: Math.round(safeBikes * room.parkingFee),
      status: 'confirmed',
      note: `${formatVND(room.parkingFee)}/xe`,
    });
  } else if (safeBikes > 0) {
    unknownFeeLabels.push('Phí gửi xe');
    lines.push({
      key: 'parking',
      label: `Giữ xe (${safeBikes} xe)`,
      group: 'monthly_fee',
      mode: 'UNKNOWN',
      amount: null,
      status: 'unknown',
      note: 'Chưa rõ phí gửi xe',
    });
  } else {
    lines.push({
      key: 'parking',
      label: 'Giữ xe (0 xe)',
      group: 'monthly_fee',
      mode: 'INCLUDED',
      amount: 0,
      status: 'confirmed',
      note: 'Không phát sinh',
    });
  }

  if (input.hasEV && !room.evCharging) {
    unknownFeeLabels.push('Phí sạc xe điện');
    lines.push({
      key: 'ev',
      label: 'Sạc xe điện',
      group: 'monthly_fee',
      mode: 'UNKNOWN',
      amount: null,
      status: 'unknown',
      note: 'Chưa xác nhận hỗ trợ sạc xe điện',
    });
  }

  // 6. Garbage / cleaning & Service / management fee
  if (room.garbageFee > 0) {
    lines.push({
      key: 'garbage',
      label: 'Rác & vệ sinh',
      group: 'monthly_fee',
      mode: 'FIXED',
      amount: room.garbageFee,
      status: 'confirmed',
      note: 'Hàng tháng',
    });
  }
  if (room.managementFee > 0) {
    lines.push({
      key: 'mgmt',
      label: 'Phí dịch vụ / quản lý',
      group: 'monthly_fee',
      mode: 'FIXED',
      amount: room.managementFee,
      status: 'confirmed',
      note: 'Hàng tháng',
    });
  }

  const monthlyEstimatedTotal = lines.reduce((sum, l) => sum + (l.amount ?? 0), 0);
  const costPerPerson = Math.round(monthlyEstimatedTotal / safeOccupants);

  // Move-in group (separate from recurring monthly operating total)
  const refundableDeposit = Math.max(0, room.depositAmount);
  const prepaidRent = Math.round(room.baseRent * prepaidMonths);
  const moveInLines: CostLineItem[] = [
    {
      key: 'deposit',
      label: 'Tiền đặt cọc (hoàn lại khi trả phòng)',
      group: 'move_in',
      mode: 'FIXED',
      amount: refundableDeposit,
      status: 'confirmed',
      note: 'Không tính vào chi phí vận hành hàng tháng',
    },
    {
      key: 'prepaid-rent',
      label: prepaidMonths === 1 ? 'Tiền thuê tháng đầu trả trước' : `Tiền thuê trả trước (${prepaidMonths} tháng)`,
      group: 'move_in',
      mode: 'FIXED',
      amount: prepaidRent,
      status: 'confirmed',
      note: 'Không cộng trùng với tiền cọc',
    },
  ];
  if (brokerFee > 0) {
    moveInLines.push({
      key: 'broker-fee',
      label: 'Phí môi giới (một lần)',
      group: 'move_in',
      mode: 'FIXED',
      amount: brokerFee,
      status: 'confirmed',
      note: 'Chi phí phát sinh khi nhận phòng',
    });
  }
  if (otherMoveInFees > 0) {
    moveInLines.push({
      key: 'other-move-in',
      label: 'Phí bắt buộc khác khi nhận phòng',
      group: 'move_in',
      mode: 'FIXED',
      amount: otherMoveInFees,
      status: 'confirmed',
      note: 'Thẻ từ, chìa khóa, vệ sinh ban đầu...',
    });
  }

  const initialMoveInCost = refundableDeposit + prepaidRent + brokerFee + otherMoveInFees;
  const cashPreparedToday = initialMoveInCost + estimatedMovingCost;
  const monthlyConsumedLivingCost = monthlyEstimatedTotal + estimatedMonthlyCommuteCost;
  const hasEstimatedItems = lines.some((l) => l.status === 'estimated');

  return {
    listedRent: room.baseRent,
    monthlyLines: lines.filter((l) => l.group === 'monthly_fee'),
    moveInLines,
    lines,
    baseRent: room.baseRent,
    monthlyEstimatedTotal,
    costPerPerson,
    initialMoveInCost,
    refundableDeposit,
    prepaidRent,
    brokerFee,
    otherMoveInFees,
    unknownCount: unknownFeeLabels.length,
    unknownFeeLabels,
    hasIncompleteInfo: unknownFeeLabels.length > 0,
    hasEstimatedItems,
    sixMonthTotal: monthlyEstimatedTotal * 6,
    twelveMonthTotal: monthlyEstimatedTotal * 12,
    estimatedMovingCost,
    estimatedMonthlyCommuteCost,
    cashPreparedToday,
    monthlyConsumedLivingCost,
  };
}

export function calculateListingTrueCost(
  listing: MarketplaceListingView,
  input: TrueCostInput | UserCostProfile
): TrueCostResult {
  return calculateRoomTrueCost(listing.room, input);
}

/**
 * Adapter that converts legacy string-fee RentalListing objects into a Room
 * shape so ALL screens strictly share the single canonical formula above.
 */
function parseLeadingFeeNumber(text: string): number | null {
  const cleaned = (text || '').replace(/\./g, '').replace(',', '.');
  const match = cleaned.match(/\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : null;
}

export function adaptLegacyListingToRoom(listing: RentalListing): Room {
  const elecLower = (listing.electricityFee || '').toLowerCase();
  const elecUnit = parseLeadingFeeNumber(listing.electricityFee);
  const electricityMode: Room['electricityMode'] =
    elecLower.includes('bao gồm') || elecLower.includes('miễn phí')
      ? 'INCLUDED'
      : elecLower.includes('nhà nước')
      ? 'STATE_RATE'
      : elecUnit && elecUnit >= 1000
      ? 'PER_KWH'
      : 'UNKNOWN';

  const waterLower = (listing.waterFee || '').toLowerCase();
  const waterUnit = parseLeadingFeeNumber(listing.waterFee);
  const waterMode: Room['waterMode'] =
    waterLower.includes('bao gồm') || waterLower.includes('miễn phí')
      ? 'INCLUDED'
      : waterLower.includes('người') && waterUnit
      ? 'PER_PERSON'
      : waterLower.includes('nhà nước')
      ? 'STATE_RATE'
      : waterLower.includes('m3') || waterLower.includes('m³')
      ? waterUnit
        ? 'PER_M3'
        : 'UNKNOWN'
      : waterUnit
      ? 'FLAT'
      : 'UNKNOWN';

  const netLower = (listing.internetFee || '').toLowerCase();
  const netUnit = parseLeadingFeeNumber(listing.internetFee);
  const internetMode: Room['internetMode'] =
    netLower.includes('miễn phí') || netLower.includes('bao gồm')
      ? 'INCLUDED'
      : netLower.includes('tự lắp')
      ? 'SELF_SETUP'
      : netUnit
      ? 'FLAT'
      : 'UNKNOWN';

  const parkLower = (listing.parkingFee || '').toLowerCase();
  const parkUnit = parseLeadingFeeNumber(listing.parkingFee);
  const parkingMode: Room['parkingMode'] =
    parkLower.includes('miễn phí') || parkLower.includes('sân riêng')
      ? 'INCLUDED'
      : parkLower.includes('thỏa thuận')
      ? 'UNKNOWN'
      : parkUnit
      ? 'FLAT'
      : 'UNKNOWN';

  return {
    id: `legacy-rm-${listing.id}`,
    organizationId: 'legacy',
    buildingId: `legacy-bld-${listing.id}`,
    floorId: 'legacy-fl-1',
    floor: 1,
    code: 'LEGACY',
    category: listing.category,
    area: listing.area,
    maxOccupants: listing.maxOccupants,
    baseRent: listing.price,
    depositAmount: listing.deposit,
    status: 'AVAILABLE',
    lastConfirmedAt: new Date().toISOString(),
    electricityRate: electricityMode === 'PER_KWH' ? elecUnit || 0 : electricityMode === 'STATE_RATE' ? 2500 : 0,
    electricityMode,
    waterRate: waterMode === 'PER_PERSON' || waterMode === 'PER_M3' || waterMode === 'FLAT' ? waterUnit || 0 : 0,
    waterMode,
    internetFee: internetMode === 'FLAT' ? netUnit || 0 : 0,
    internetMode,
    parkingFee: parkingMode === 'FLAT' ? parkUnit || 0 : 0,
    parkingMode,
    garbageFee: 0,
    managementFee: 0,
    amenities: listing.amenities,
    prevElectricityReading: 0,
    currElectricityReading: 0,
    prevWaterReading: 0,
    currWaterReading: 0,
    updatedAt: new Date().toISOString(),
  };
}

// ==================================================
// RENTAL COST INTELLIGENCE (V3.2 — BATCH 10)
// Projections across 1 / 3 / 6 / 12 / full lease term + 5 splitting modes.
// Refundable deposit is NEVER counted as recurring consumption or counted twice.
// ==================================================
export type CostSplitMode = 'EQUAL' | 'BY_AREA' | 'BY_PEOPLE' | 'BY_ROOM' | 'CUSTOM_RATIO';

export interface TermProjection {
  months: number;
  recurringTotal: number; // strictly excludes refundable deposit
  oneTimeNonRefundable: number;
  refundableDeposit: number;
  totalCashOutlayIncludingDeposit: number;
  netConsumedCostExcludingDeposit: number;
}

export function computeRentalTermProjection(cost: TrueCostResult, months: number): TermProjection {
  const safeMonths = Math.max(1, Math.round(months));
  const recurringPerMonth = Math.max(0, cost.monthlyConsumedLivingCost || cost.monthlyEstimatedTotal);
  const recurringTotal = recurringPerMonth * safeMonths;
  const oneTimeNonRefundable = Math.max(0, cost.brokerFee + cost.otherMoveInFees + cost.estimatedMovingCost);
  const refundableDeposit = Math.max(0, cost.refundableDeposit);
  const netConsumedCostExcludingDeposit = recurringTotal + oneTimeNonRefundable;
  const totalCashOutlayIncludingDeposit = netConsumedCostExcludingDeposit + refundableDeposit;

  return {
    months: safeMonths,
    recurringTotal,
    oneTimeNonRefundable,
    refundableDeposit,
    totalCashOutlayIncludingDeposit,
    netConsumedCostExcludingDeposit,
  };
}

export function computeStandardTermMatrix(
  cost: TrueCostResult,
  leaseTermMonths = 12
): { m1: TermProjection; m3: TermProjection; m6: TermProjection; m12: TermProjection; fullTerm: TermProjection } {
  return {
    m1: computeRentalTermProjection(cost, 1),
    m3: computeRentalTermProjection(cost, 3),
    m6: computeRentalTermProjection(cost, 6),
    m12: computeRentalTermProjection(cost, 12),
    fullTerm: computeRentalTermProjection(cost, Math.max(1, leaseTermMonths)),
  };
}

export function splitRentalCostCustom(
  totalAmountVnd: number,
  mode: CostSplitMode,
  weights: number[]
): { ok: true; shares: number[]; sumMatches: boolean } | { ok: false; error: string } {
  if (!Array.isArray(weights) || weights.length === 0) {
    return { ok: false, error: 'Danh sách thành viên/phòng chia chi phí không hợp lệ.' };
  }
  const safeTotal = Math.max(0, Math.round(totalAmountVnd));
  if (mode === 'EQUAL' || mode === 'BY_ROOM') {
    const base = Math.floor(safeTotal / weights.length);
    const remainder = safeTotal - base * weights.length;
    const shares = weights.map((_, i) => base + (i === 0 ? remainder : 0));
    return { ok: true, shares, sumMatches: shares.reduce((a, b) => a + b, 0) === safeTotal };
  }
  const positiveWeights = weights.map((w) => (Number.isFinite(w) && w > 0 ? w : 0));
  const weightSum = positiveWeights.reduce((a, b) => a + b, 0);
  if (weightSum <= 0) {
    return { ok: false, error: 'Tổng trọng số chia chi phí phải lớn hơn 0.' };
  }
  const rawShares = positiveWeights.map((w) => Math.floor((safeTotal * w) / weightSum));
  const remainder = safeTotal - rawShares.reduce((a, b) => a + b, 0);
  rawShares[0] += remainder;
  return { ok: true, shares: rawShares, sumMatches: rawShares.reduce((a, b) => a + b, 0) === safeTotal };
}
