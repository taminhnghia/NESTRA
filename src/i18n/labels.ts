import type { AmenityKey, RentalCategory } from '../types/rental';
import type { AppLang } from './translations';

export const CATEGORY_LABELS_I18N: Record<AppLang, Record<RentalCategory, string>> = {
  vi: {
    all: 'Tất cả',
    'phong-tro': 'Phòng trọ',
    'nha-nguyen-can': 'Nhà nguyên căn',
    'can-ho': 'Căn hộ / Studio',
    'o-ghep': 'Ở ghép',
  },
  en: {
    all: 'All',
    'phong-tro': 'Rooms',
    'nha-nguyen-can': 'Houses',
    'can-ho': 'Apartments / Studio',
    'o-ghep': 'Shared / Roommates',
  },
};

export const AMENITY_LABELS_I18N: Record<AppLang, Record<AmenityKey, string>> = {
  vi: {
    'dieu-hoa': 'Điều hòa',
    'gac-lung': 'Gác lửng',
    'gio-tu-do': 'Giờ giấc tự do',
    'khong-chung-chu': 'Không chung chủ',
    'may-giat': 'Máy giặt',
    'cho-de-xe': 'Chỗ để xe',
    'thang-may': 'Thang máy',
    'full-noi-that': 'Đầy đủ nội thất',
    'ban-cong': 'Ban công riêng',
    wifi: 'Wi-Fi tốc độ cao',
  },
  en: {
    'dieu-hoa': 'Air Conditioning',
    'gac-lung': 'Mezzanine',
    'gio-tu-do': 'Flexible Hours',
    'khong-chung-chu': 'Private Entrance',
    'may-giat': 'Washing Machine',
    'cho-de-xe': 'Parking',
    'thang-may': 'Elevator',
    'full-noi-that': 'Fully Furnished',
    'ban-cong': 'Private Balcony',
    wifi: 'High-Speed Wi-Fi',
  },
};

const CITY_MAP_EN: Record<string, string> = {
  'TP. Hồ Chí Minh': 'Ho Chi Minh City',
  'TP. HCM': 'HCMC',
  'Hà Nội': 'Hanoi',
  'Đà Nẵng': 'Da Nang',
  'Thừa Thiên Huế': 'Thua Thien Hue',
  'Huế': 'Hue',
};

const ROOM_STATUS_I18N: Record<AppLang, Record<string, string>> = {
  vi: {
    AVAILABLE: 'Còn trống',
    AVAILABLE_SOON: 'Sắp trống',
    RESERVED: 'Đang giữ cọc',
    OCCUPIED: 'Đang thuê',
    MAINTENANCE: 'Đang bảo trì',
    EXPIRING_SOON: 'Sắp hết hạn',
    ACTIVE: 'Đang hiệu lực',
    PENDING: 'Chờ duyệt',
    CONFIRMED: 'Đã xác nhận',
    COMPLETED: 'Hoàn thành',
    CANCELLED: 'Đã hủy',
  },
  en: {
    AVAILABLE: 'Available',
    AVAILABLE_SOON: 'Available soon',
    RESERVED: 'Reserved',
    OCCUPIED: 'Occupied',
    MAINTENANCE: 'Maintenance',
    EXPIRING_SOON: 'Expiring soon',
    ACTIVE: 'Active',
    PENDING: 'Pending',
    CONFIRMED: 'Confirmed',
    COMPLETED: 'Completed',
    CANCELLED: 'Cancelled',
  },
};

export function getCategoryLabel(category: RentalCategory, lang: AppLang): string {
  return CATEGORY_LABELS_I18N[lang][category] || category;
}

export function getAmenityLabel(key: AmenityKey, lang: AppLang): string {
  return AMENITY_LABELS_I18N[lang][key] || key;
}

export function getCityLabel(city: string, lang: AppLang, compact = false): string {
  if (lang === 'en') {
    if (compact && city === 'TP. Hồ Chí Minh') return 'HCMC';
    if (compact && city === 'Thừa Thiên Huế') return 'Hue';
    return CITY_MAP_EN[city] || city;
  }
  if (compact && city === 'TP. Hồ Chí Minh') return 'TP. HCM';
  if (compact && city === 'Thừa Thiên Huế') return 'Huế';
  return city;
}

export function getRoomStatusLabel(status: string, lang: AppLang): string {
  return ROOM_STATUS_I18N[lang][status] || status;
}

export function formatPostedLabel(label: string, lang: AppLang): string {
  if (lang === 'vi' || !label) return label;
  const normalized = label.trim();
  const rules: Array<[RegExp, string | ((...args: string[]) => string)]> = [
    [/^Hôm nay$/i, 'Today'],
    [/^Vừa đăng$/i, 'Just posted'],
    [/^Vừa xác nhận$/i, 'Just confirmed'],
    [/^Đăng\s+(\d+)\s+phút trước$/i, (_, n) => `Posted ${n}m ago`],
    [/^Đăng\s+(\d+)\s+giờ trước$/i, (_, n) => `Posted ${n}h ago`],
    [/^Đăng\s+(\d+)\s+ngày trước$/i, (_, n) => `Posted ${n}d ago`],
    [/^Xác nhận\s+(\d+)\s+phút trước$/i, (_, n) => `Confirmed ${n}m ago`],
    [/^Xác nhận\s+(\d+)\s+giờ trước$/i, (_, n) => `Confirmed ${n}h ago`],
    [/^Xác nhận\s+(\d+)\s+ngày trước$/i, (_, n) => `Confirmed ${n}d ago`],
    [/^(\d+)\s+giờ trước$/i, (_, n) => `${n}h ago`],
    [/^(\d+)\s+ngày trước$/i, (_, n) => `${n}d ago`],
    [/^(\d+)\s+phút trước$/i, (_, n) => `${n}m ago`],
    [/^Cần xác nhận lại$/i, 'Needs reconfirmation'],
  ];
  for (const [pattern, replacement] of rules) {
    if (pattern.test(normalized)) {
      return typeof replacement === 'function'
        ? normalized.replace(pattern, replacement)
        : normalized.replace(pattern, replacement);
    }
  }
  return normalized;
}
