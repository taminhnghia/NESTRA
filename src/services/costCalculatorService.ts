import type { MarketplaceListingView, Room, UserCostProfile } from '../types/domain';
import { formatVND } from '../utils/format';

export interface TrueCostInput {
  occupants: number;
  motorbikes: number;
  electricityKwh: number;
  waterM3: number;
  hasAC?: boolean;
  hasEV?: boolean;
  leaseTermMonths?: number;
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
  amount: number | null; // null = unknown ("Chưa rõ") — never treated as 0 for completeness!
  status: 'confirmed' | 'estimated' | 'unknown';
  note: string;
}

export interface TrueCostResult {
  lines: CostLineItem[];
  baseRent: number;
  monthlyEstimatedTotal: number;
  costPerPerson: number;
  initialMoveInCost: number; // Deposit + first month rent (never double-counted)
  refundableDeposit: number;
  unknownCount: number;
  unknownFeeLabels: string[];
  hasIncompleteInfo: boolean;
  sixMonthTotal: number;
  twelveMonthTotal: number;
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

export function calculateRoomTrueCost(
  room: Room,
  input: TrueCostInput | UserCostProfile
): TrueCostResult {
  const safeOccupants = Math.max(1, Math.floor(input.occupants || 1));
  const bikeCount = 'vehicles' in input && input.vehicles !== undefined ? input.vehicles : input.motorbikes;
  const safeBikes = Math.max(0, Math.floor(bikeCount || 0));
  const baseKwh = Math.max(0, input.electricityKwh || 0);
  const safeKwh = input.hasAC ? baseKwh : Math.max(0, Math.round(baseKwh * 0.65));
  const safeWaterM3 = Math.max(0, input.waterM3 || safeOccupants * 3);

  const lines: CostLineItem[] = [];
  const unknownFeeLabels: string[] = [];

  // Base rent
  lines.push({
    key: 'rent',
    label: 'Tiền thuê cơ bản',
    amount: room.baseRent,
    status: 'confirmed',
    note: 'Cố định mỗi tháng',
  });

  // Electricity
  if (room.electricityMode === 'INCLUDED') {
    lines.push({ key: 'elec', label: 'Tiền điện', amount: 0, status: 'confirmed', note: 'Đã bao gồm trong giá thuê' });
  } else if (room.electricityMode === 'STATE_RATE') {
    lines.push({
      key: 'elec',
      label: `Tiền điện (~${safeKwh} kWh)`,
      amount: Math.round(safeKwh * (room.electricityRate || 2500)),
      status: 'estimated',
      note: 'Ước tính biểu giá nhà nước (~2.500 đ/kWh)',
    });
  } else if (room.electricityMode === 'PER_KWH' && room.electricityRate > 0) {
    lines.push({
      key: 'elec',
      label: `Tiền điện (~${safeKwh} kWh)`,
      amount: Math.round(safeKwh * room.electricityRate),
      status: 'estimated',
      note: `${formatVND(room.electricityRate)}/kWh${input.hasEV ? ' (chưa gồm phụ phí sạc xe điện nếu có)' : ''}`,
    });
  } else {
    unknownFeeLabels.push('Tiền điện');
    lines.push({ key: 'elec', label: 'Tiền điện', amount: null, status: 'unknown', note: 'Chưa rõ đơn giá — cần hỏi chủ nhà' });
  }

  // Water
  if (room.waterMode === 'INCLUDED') {
    lines.push({ key: 'water', label: 'Tiền nước', amount: 0, status: 'confirmed', note: 'Đã bao gồm trong giá thuê' });
  } else if (room.waterMode === 'PER_PERSON' && room.waterRate > 0) {
    lines.push({
      key: 'water',
      label: `Tiền nước (${safeOccupants} người)`,
      amount: Math.round(safeOccupants * room.waterRate),
      status: 'confirmed',
      note: `${formatVND(room.waterRate)}/người`,
    });
  } else if (room.waterMode === 'PER_M3' && room.waterRate > 0) {
    lines.push({
      key: 'water',
      label: `Tiền nước (~${safeWaterM3} m³)`,
      amount: Math.round(safeWaterM3 * room.waterRate),
      status: 'estimated',
      note: `${formatVND(room.waterRate)}/m³`,
    });
  } else if (room.waterMode === 'STATE_RATE') {
    lines.push({
      key: 'water',
      label: `Tiền nước (~${safeWaterM3} m³)`,
      amount: Math.round(safeWaterM3 * 12000),
      status: 'estimated',
      note: 'Ước tính biểu giá sinh hoạt ~12.000 đ/m³',
    });
  } else if (room.waterMode === 'FLAT' && room.waterRate > 0) {
    lines.push({ key: 'water', label: 'Tiền nước', amount: room.waterRate, status: 'confirmed', note: 'Khoán theo phòng' });
  } else {
    unknownFeeLabels.push('Tiền nước');
    lines.push({ key: 'water', label: 'Tiền nước', amount: null, status: 'unknown', note: 'Chưa rõ đơn giá nước' });
  }

  // Internet
  if (room.internetMode === 'INCLUDED') {
    lines.push({ key: 'internet', label: 'Internet / Wifi', amount: 0, status: 'confirmed', note: 'Miễn phí' });
  } else if (room.internetMode === 'FLAT' && room.internetFee > 0) {
    lines.push({ key: 'internet', label: 'Internet / Wifi', amount: room.internetFee, status: 'confirmed', note: 'Cố định/phòng' });
  } else {
    unknownFeeLabels.push('Internet / Wifi');
    lines.push({ key: 'internet', label: 'Internet / Wifi', amount: null, status: 'unknown', note: 'Người thuê tự đăng ký hoặc thỏa thuận' });
  }

  // Parking
  if (room.parkingMode === 'INCLUDED') {
    lines.push({ key: 'parking', label: `Giữ xe (${safeBikes} xe)`, amount: 0, status: 'confirmed', note: 'Miễn phí' });
  } else if (room.parkingMode === 'FLAT' && room.parkingFee > 0) {
    lines.push({
      key: 'parking',
      label: `Giữ xe (${safeBikes} xe)`,
      amount: Math.round(safeBikes * room.parkingFee),
      status: 'confirmed',
      note: `${formatVND(room.parkingFee)}/xe`,
    });
  } else if (safeBikes > 0) {
    unknownFeeLabels.push('Phí gửi xe');
    lines.push({ key: 'parking', label: `Giữ xe (${safeBikes} xe)`, amount: null, status: 'unknown', note: 'Chưa rõ phí gửi xe' });
  } else {
    lines.push({ key: 'parking', label: 'Giữ xe (0 xe)', amount: 0, status: 'confirmed', note: 'Không phát sinh' });
  }

  if (input.hasEV && !room.evCharging) {
    unknownFeeLabels.push('Phí sạc xe điện');
    lines.push({ key: 'ev', label: 'Sạc xe điện', amount: null, status: 'unknown', note: 'Chưa xác nhận hỗ trợ sạc xe điện' });
  }

  // Garbage / cleaning fee
  if (room.garbageFee > 0) {
    lines.push({ key: 'garbage', label: 'Rác & vệ sinh', amount: room.garbageFee, status: 'confirmed', note: 'Hàng tháng' });
  }

  // Management fee
  if (room.managementFee > 0) {
    lines.push({ key: 'mgmt', label: 'Phí quản lý', amount: room.managementFee, status: 'confirmed', note: 'Hàng tháng' });
  }

  const monthlyEstimatedTotal = lines.reduce((sum, l) => sum + (l.amount ?? 0), 0);
  const costPerPerson = Math.round(monthlyEstimatedTotal / safeOccupants);
  const refundableDeposit = room.depositAmount;
  const initialMoveInCost = refundableDeposit + room.baseRent;

  return {
    lines,
    baseRent: room.baseRent,
    monthlyEstimatedTotal,
    costPerPerson,
    initialMoveInCost,
    refundableDeposit,
    unknownCount: unknownFeeLabels.length,
    unknownFeeLabels,
    hasIncompleteInfo: unknownFeeLabels.length > 0,
    sixMonthTotal: monthlyEstimatedTotal * 6,
    twelveMonthTotal: monthlyEstimatedTotal * 12,
  };
}

export function calculateListingTrueCost(
  listing: MarketplaceListingView,
  input: TrueCostInput | UserCostProfile
): TrueCostResult {
  return calculateRoomTrueCost(listing.room, input);
}
