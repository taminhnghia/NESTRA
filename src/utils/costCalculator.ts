import type { RentalListing } from '../types/rental';

export interface TrueCostInput {
  occupants: number;
  motorbikes: number;
  electricityKwh: number;
  waterM3: number;
}

export interface CostLineItem {
  label: string;
  amount: number | null; // null = unspecified ("Chưa rõ")
  status: 'confirmed' | 'estimated' | 'unknown';
  note: string;
}

export interface TrueCostResult {
  lines: CostLineItem[];
  monthlyEstimatedTotal: number;
  costPerPerson: number;
  initialMoveInCost: number;
  unknownCount: number;
  sixMonthTotal: number;
  twelveMonthTotal: number;
}

function parseLeadingNumber(text: string): number | null {
  const cleaned = text.replace(/\./g, '').replace(',', '.');
  const match = cleaned.match(/\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : null;
}

export function calculateTrueCost(
  listing: RentalListing,
  input: TrueCostInput
): TrueCostResult {
  const lines: CostLineItem[] = [];
  let unknownCount = 0;

  // Base rent (always confirmed)
  lines.push({
    label: 'Tiền thuê cơ bản',
    amount: listing.price,
    status: 'confirmed',
    note: 'Cố định mỗi tháng',
  });

  // Electricity
  const elecLower = listing.electricityFee.toLowerCase();
  if (elecLower.includes('bao gồm') || elecLower.includes('miễn phí')) {
    lines.push({
      label: 'Tiền điện',
      amount: 0,
      status: 'confirmed',
      note: 'Đã bao gồm trong giá thuê',
    });
  } else if (elecLower.includes('nhà nước')) {
    const est = input.electricityKwh * 2500;
    lines.push({
      label: `Tiền điện (~${input.electricityKwh} kWh)`,
      amount: est,
      status: 'estimated',
      note: 'Ước tính giá nhà nước ~2.500 đ/kWh',
    });
  } else {
    const unit = parseLeadingNumber(listing.electricityFee);
    if (unit && unit >= 1000) {
      lines.push({
        label: `Tiền điện (~${input.electricityKwh} kWh)`,
        amount: Math.round(unit * input.electricityKwh),
        status: 'estimated',
        note: listing.electricityFee,
      });
    } else {
      unknownCount += 1;
      lines.push({
        label: 'Tiền điện',
        amount: null,
        status: 'unknown',
        note: 'Chưa rõ đơn giá — cần hỏi chủ nhà',
      });
    }
  }

  // Water
  const waterLower = listing.waterFee.toLowerCase();
  if (waterLower.includes('bao gồm') || waterLower.includes('miễn phí')) {
    lines.push({
      label: 'Tiền nước',
      amount: 0,
      status: 'confirmed',
      note: 'Đã bao gồm trong giá thuê',
    });
  } else if (waterLower.includes('người')) {
    const unit = parseLeadingNumber(listing.waterFee);
    if (unit) {
      lines.push({
        label: `Tiền nước (${input.occupants} người)`,
        amount: Math.round(unit * input.occupants),
        status: 'confirmed',
        note: listing.waterFee,
      });
    } else {
      unknownCount += 1;
      lines.push({ label: 'Tiền nước', amount: null, status: 'unknown', note: 'Cần xác nhận lại' });
    }
  } else if (waterLower.includes('nhà nước')) {
    lines.push({
      label: `Tiền nước (~${input.waterM3} m³)`,
      amount: Math.round(input.waterM3 * 12000),
      status: 'estimated',
      note: 'Ước tính theo biểu giá sinh hoạt ~12.000 đ/m³',
    });
  } else {
    const unit = parseLeadingNumber(listing.waterFee);
    if (unit) {
      lines.push({
        label: `Tiền nước`,
        amount: Math.round(unit),
        status: 'estimated',
        note: listing.waterFee,
      });
    } else {
      unknownCount += 1;
      lines.push({ label: 'Tiền nước', amount: null, status: 'unknown', note: 'Chưa rõ đơn giá' });
    }
  }

  // Internet
  const netLower = listing.internetFee.toLowerCase();
  if (netLower.includes('miễn phí') || netLower.includes('bao gồm')) {
    lines.push({ label: 'Internet / Wifi', amount: 0, status: 'confirmed', note: 'Miễn phí' });
  } else if (netLower.includes('tự lắp')) {
    unknownCount += 1;
    lines.push({ label: 'Internet / Wifi', amount: null, status: 'unknown', note: 'Người thuê tự đăng ký gói mạng' });
  } else {
    const unit = parseLeadingNumber(listing.internetFee);
    lines.push({
      label: 'Internet / Wifi',
      amount: unit ?? null,
      status: unit ? 'confirmed' : 'unknown',
      note: unit ? listing.internetFee : 'Chưa rõ phí mạng',
    });
    if (!unit) unknownCount += 1;
  }

  // Parking
  const parkLower = listing.parkingFee.toLowerCase();
  if (parkLower.includes('miễn phí') || parkLower.includes('sân riêng')) {
    lines.push({ label: `Giữ xe (${input.motorbikes} xe)`, amount: 0, status: 'confirmed', note: listing.parkingFee });
  } else if (parkLower.includes('thỏa thuận')) {
    unknownCount += 1;
    lines.push({ label: `Giữ xe (${input.motorbikes} xe)`, amount: null, status: 'unknown', note: 'Chưa rõ phí gửi xe' });
  } else {
    const unit = parseLeadingNumber(listing.parkingFee);
    if (unit) {
      lines.push({
        label: `Giữ xe (${input.motorbikes} xe)`,
        amount: Math.round(unit * input.motorbikes),
        status: 'confirmed',
        note: listing.parkingFee,
      });
    } else {
      unknownCount += 1;
      lines.push({ label: `Giữ xe`, amount: null, status: 'unknown', note: 'Chưa rõ phí gửi xe' });
    }
  }

  const monthlyEstimatedTotal = lines.reduce(
    (sum, item) => sum + (item.amount !== null ? item.amount : 0),
    0
  );
  const safeOccupants = Math.max(1, input.occupants);
  const costPerPerson = Math.round(monthlyEstimatedTotal / safeOccupants);

  // Security deposit + first month rent (never double-counted)
  const initialMoveInCost = listing.deposit + listing.price;

  return {
    lines,
    monthlyEstimatedTotal,
    costPerPerson,
    initialMoveInCost,
    unknownCount,
    sixMonthTotal: monthlyEstimatedTotal * 6,
    twelveMonthTotal: monthlyEstimatedTotal * 12,
  };
}
