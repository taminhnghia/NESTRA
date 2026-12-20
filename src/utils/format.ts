import type { AmenityKey, RentalCategory, PriceRangeKey } from '../types/rental';

export const CATEGORY_LABELS: Record<RentalCategory, string> = {
  all: 'Tất cả',
  'phong-tro': 'Phòng trọ',
  'nha-nguyen-can': 'Nhà nguyên căn',
  'can-ho': 'Căn hộ',
  'o-ghep': 'Ở ghép / KTX',
};

export const AMENITY_LABELS: Record<AmenityKey, string> = {
  'dieu-hoa': 'Điều hòa',
  'gac-lung': 'Gác lửng',
  'gio-tu-do': 'Giờ giấc tự do',
  'khong-chung-chu': 'Không chung chủ',
  'may-giat': 'Máy giặt',
  'cho-de-xe': 'Chỗ để xe',
  'thang-may': 'Thang máy',
  'full-noi-that': 'Full nội thất',
  'ban-cong': 'Ban công riêng',
  wifi: 'Wifi tốc độ cao',
};

export const PRICE_RANGE_OPTIONS: { value: PriceRangeKey; label: string }[] = [
  { value: 'all', label: 'Mọi mức giá' },
  { value: 'under-2', label: 'Dưới 2 triệu' },
  { value: '2-3.5', label: '2 – 3,5 triệu' },
  { value: '3.5-5', label: '3,5 – 5 triệu' },
  { value: '5-8', label: '5 – 8 triệu' },
  { value: 'over-8', label: 'Trên 8 triệu' },
];

export function formatVND(amount: number): string {
  return new Intl.NumberFormat('vi-VN').format(amount) + ' đ';
}

export function formatPricePerMonth(amount: number): string {
  return formatVND(amount) + '/tháng';
}

export function formatShortPrice(amount: number): string {
  if (amount >= 1_000_000) {
    const millions = amount / 1_000_000;
    const formatted = Number.isInteger(millions)
      ? millions.toString()
      : millions.toFixed(1).replace('.', ',');
    return `${formatted} triệu`;
  }
  return formatVND(amount);
}

export function maskPhoneNumber(phone: string): string {
  const digits = phone.replace(/\s+/g, '');
  if (digits.length < 7) return phone;
  return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ***`;
}

export function matchesPriceRange(price: number, range: PriceRangeKey): boolean {
  switch (range) {
    case 'under-2':
      return price < 2_000_000;
    case '2-3.5':
      return price >= 2_000_000 && price <= 3_500_000;
    case '3.5-5':
      return price > 3_500_000 && price <= 5_000_000;
    case '5-8':
      return price > 5_000_000 && price <= 8_000_000;
    case 'over-8':
      return price > 8_000_000;
    case 'all':
    default:
      return true;
  }
}

export function safeLoadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function safeSaveJSON<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private mode errors
  }
}
