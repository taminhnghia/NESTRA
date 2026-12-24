import type { Landmark, LandmarkCategory } from '../types/domain';

const EARTH_RADIUS_KM = 6371;

/**
 * Validates geographic coordinates (rejects NaN, Infinity, and out-of-range lat/lon).
 */
export function isValidGeoCoordinate(lat?: number, lon?: number): boolean {
  return (
    typeof lat === 'number' &&
    typeof lon === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

/**
 * Pure Haversine straight-line distance in km.
 * Returns null if any coordinate is missing, non-finite, or out of range (never invents fake distance!).
 */
export function haversineDistanceKm(
  lat1?: number,
  lon1?: number,
  lat2?: number,
  lon2?: number
): number | null {
  if (
    typeof lat1 !== 'number' ||
    typeof lon1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lon2 !== 'number' ||
    !isValidGeoCoordinate(lat1, lon1) ||
    !isValidGeoCoordinate(lat2, lon2)
  ) {
    return null;
  }
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 100) / 100;
}

export function formatStraightLineDistance(distanceKm: number | null): string | null {
  if (distanceKm === null || !Number.isFinite(distanceKm)) return null;
  if (distanceKm < 1) return `~${Math.round(distanceKm * 1000)}m (đường chim bay)`;
  return `~${distanceKm.toFixed(1).replace('.', ',')} km (đường chim bay)`;
}

/**
 * Default Vietnam landmark dataset.
 * IMPORTANT: Coordinates are approximate demo references marked `DEMO_APPROXIMATE` / `isDemo: true`.
 */
export const DEFAULT_LANDMARKS: Landmark[] = [
  {
    id: 'lm-ueh-b',
    name: 'Đại học Kinh tế TP. HCM (UEH) — Cơ sở B',
    alternativeNames: ['UEH', 'dh kinh te', 'dai hoc kinh te', 'ueh co so b', '279 nguyen tri phuong'],
    category: 'UNIVERSITY',
    city: 'TP. Hồ Chí Minh',
    district: 'Quận 10',
    address: '279 Nguyễn Tri Phương, Phường 5, Quận 10',
    campusLabel: 'Cơ sở B',
    latitude: 10.7611,
    longitude: 106.6688,
    source: 'DEMO_APPROXIMATE',
    isDemo: true,
  },
  {
    id: 'lm-ueh-n',
    name: 'Đại học Kinh tế TP. HCM (UEH) — Cơ sở N',
    alternativeNames: ['UEH Nguyen Van Linh', 'ueh co so n', 'ueh nam sai gon'],
    category: 'UNIVERSITY',
    city: 'TP. Hồ Chí Minh',
    district: 'Huyện Bình Chánh',
    address: 'Khu chức năng 15, Nguyễn Văn Linh, Bình Chánh',
    campusLabel: 'Cơ sở N',
    latitude: 10.7069,
    longitude: 106.6383,
    source: 'DEMO_APPROXIMATE',
    isDemo: true,
  },
  {
    id: 'lm-hutech-d2',
    name: 'Đại học HUTECH — Cơ sở Điện Biên Phủ',
    alternativeNames: ['HUTECH', 'dh hutech', 'hang xanh', 'dien bien phu'],
    category: 'UNIVERSITY',
    city: 'TP. Hồ Chí Minh',
    district: 'Quận Bình Thạnh',
    address: '475A Điện Biên Phủ, Phường 25, Quận Bình Thạnh',
    campusLabel: 'Sai Gon Campus',
    latitude: 10.8018,
    longitude: 106.7145,
    source: 'DEMO_APPROXIMATE',
    isDemo: true,
  },
  {
    id: 'lm-vanlang-3',
    name: 'Đại học Văn Lang — Cơ sở 3',
    alternativeNames: ['Van Lang', 'VLU', 'dh van lang'],
    category: 'UNIVERSITY',
    city: 'TP. Hồ Chí Minh',
    district: 'Quận Bình Thạnh',
    address: '69/68 Đặng Thùy Trâm, Phường 13, Quận Bình Thạnh',
    campusLabel: 'Cơ sở 3',
    latitude: 10.8275,
    longitude: 106.6997,
    source: 'DEMO_APPROXIMATE',
    isDemo: true,
  },
  {
    id: 'lm-bachkhoa-q10',
    name: 'Đại học Bách khoa TP. HCM (HCMUT)',
    alternativeNames: ['Bach khoa', 'HCMUT', 'dh bach khoa', 'ly thuong kiet'],
    category: 'UNIVERSITY',
    city: 'TP. Hồ Chí Minh',
    district: 'Quận 10',
    address: '268 Lý Thường Kiệt, Phường 14, Quận 10',
    campusLabel: 'Cơ sở Lý Thường Kiệt',
    latitude: 10.7721,
    longitude: 106.6579,
    source: 'DEMO_APPROXIMATE',
    isDemo: true,
  },
  {
    id: 'lm-tdtu',
    name: 'Đại học Tôn Đức Thắng (TDTU)',
    alternativeNames: ['TDTU', 'ton duc thang', 'dh ton duc thang'],
    category: 'UNIVERSITY',
    city: 'TP. Hồ Chí Minh',
    district: 'Quận 7',
    address: '19 Nguyễn Hữu Thọ, Phường Tân Phong, Quận 7',
    latitude: 10.7326,
    longitude: 106.6992,
    source: 'DEMO_APPROXIMATE',
    isDemo: true,
  },
  {
    id: 'lm-iuh',
    name: 'Đại học Công nghiệp TP. HCM (IUH)',
    alternativeNames: ['IUH', 'dh cong nghiep', 'go vap'],
    category: 'UNIVERSITY',
    city: 'TP. Hồ Chí Minh',
    district: 'Quận Gò Vấp',
    address: '12 Nguyễn Văn Bảo, Phường 4, Quận Gò Vấp',
    latitude: 10.8221,
    longitude: 106.6869,
    source: 'DEMO_APPROXIMATE',
    isDemo: true,
  },
  {
    id: 'lm-uel',
    name: 'Đại học Kinh tế - Luật (UEL)',
    alternativeNames: ['UEL', 'kinh te luat', 'lang dai hoc thu duc'],
    category: 'UNIVERSITY',
    city: 'TP. Hồ Chí Minh',
    district: 'TP. Thủ Đức',
    address: '669 Quốc lộ 1, Phường Linh Xuân, TP. Thủ Đức',
    latitude: 10.8701,
    longitude: 106.7782,
    source: 'DEMO_APPROXIMATE',
    isDemo: true,
  },
  {
    id: 'lm-fpt-hcm',
    name: 'Đại học FPT TP. HCM',
    alternativeNames: ['FPT', 'FPTU', 'dh fpt', 'khu cong nghe cao'],
    category: 'UNIVERSITY',
    city: 'TP. Hồ Chí Minh',
    district: 'TP. Thủ Đức',
    address: 'Lô E2a-7, Đường D1, Khu Công nghệ cao, TP. Thủ Đức',
    latitude: 10.8412,
    longitude: 106.8099,
    source: 'DEMO_APPROXIMATE',
    isDemo: true,
  },
  {
    id: 'lm-metro-vanthanh',
    name: 'Ga Metro Văn Thánh (Tuyến số 1)',
    alternativeNames: ['Metro', 'ga metro', 'metro van thanh', 'tuyen metro so 1'],
    category: 'METRO',
    city: 'TP. Hồ Chí Minh',
    district: 'Quận Bình Thạnh',
    address: 'Công viên Văn Thánh, Điện Biên Phủ, Bình Thạnh',
    latitude: 10.7959,
    longitude: 106.7163,
    source: 'DEMO_APPROXIMATE',
    isDemo: true,
  },
  {
    id: 'lm-metro-thuduc',
    name: 'Ga Metro Thủ Đức (Tuyến số 1)',
    alternativeNames: ['Metro Thu Duc', 'ga thu duc', 'xa lo ha noi'],
    category: 'METRO',
    city: 'TP. Hồ Chí Minh',
    district: 'TP. Thủ Đức',
    address: 'Xa lộ Hà Nội, TP. Thủ Đức',
    latitude: 10.8462,
    longitude: 106.7717,
    source: 'DEMO_APPROXIMATE',
    isDemo: true,
  },
  {
    id: 'lm-kcn-tanbinh',
    name: 'Khu Công nghiệp Tân Bình',
    alternativeNames: ['KCN Tan Binh', 'khu cong nghiep', 'tan binh'],
    category: 'INDUSTRIAL_PARK',
    city: 'TP. Hồ Chí Minh',
    district: 'Quận Tân Phú',
    address: '906 Trường Chinh, Phường 15, Quận Tân Bình',
    latitude: 10.8124,
    longitude: 106.6256,
    source: 'DEMO_APPROXIMATE',
    isDemo: true,
  },
  {
    id: 'lm-kcn-cnc',
    name: 'Khu Công nghệ cao TP. HCM (SHTP)',
    alternativeNames: ['SHTP', 'khu cong nghe cao', 'KCNC'],
    category: 'INDUSTRIAL_PARK',
    city: 'TP. Hồ Chí Minh',
    district: 'TP. Thủ Đức',
    address: 'Xa lộ Hà Nội, TP. Thủ Đức',
    latitude: 10.8461,
    longitude: 106.7942,
    source: 'DEMO_APPROXIMATE',
    isDemo: true,
  },
  {
    id: 'lm-bv-115',
    name: 'Bệnh viện Nhân dân 115',
    alternativeNames: ['BV 115', 'benh vien 115'],
    category: 'HOSPITAL',
    city: 'TP. Hồ Chí Minh',
    district: 'Quận 10',
    address: '527 Sư Vạn Hạnh, Phường 12, Quận 10',
    latitude: 10.7729,
    longitude: 106.6657,
    source: 'DEMO_APPROXIMATE',
    isDemo: true,
  },
  {
    id: 'lm-vnu-hn',
    name: 'Đại học Quốc gia Hà Nội (Xuân Thủy)',
    alternativeNames: ['VNU', 'DHQGHN', 'cau giay', 'xuan thuy'],
    category: 'UNIVERSITY',
    city: 'Hà Nội',
    district: 'Quận Cầu Giấy',
    address: '144 Xuân Thủy, Phường Dịch Vọng Hậu, Cầu Giấy',
    latitude: 21.0378,
    longitude: 105.7824,
    source: 'DEMO_APPROXIMATE',
    isDemo: true,
  },
  {
    id: 'lm-duytan-office',
    name: 'Cụm văn phòng Phố Duy Tân',
    alternativeNames: ['duy tan', 'van phong cau giay', 'cau giay'],
    category: 'OFFICE',
    city: 'Hà Nội',
    district: 'Quận Cầu Giấy',
    address: 'Phố Duy Tân, Dịch Vọng Hậu, Cầu Giấy',
    latitude: 21.0309,
    longitude: 105.7834,
    source: 'DEMO_APPROXIMATE',
    isDemo: true,
  },
  {
    id: 'lm-mykhe-dn',
    name: 'Bãi biển Mỹ Khê & Sơn Trà',
    alternativeNames: ['my khe', 'bien my khe', 'son tra'],
    category: 'OFFICE',
    city: 'Đà Nẵng',
    district: 'Quận Sơn Trà',
    address: 'Võ Nguyên Giáp, Phước Mỹ, Sơn Trà',
    latitude: 16.0592,
    longitude: 108.2456,
    source: 'DEMO_APPROXIMATE',
    isDemo: true,
  },
  {
    id: 'lm-due-hue',
    name: 'Đại học Kinh tế Huế (HCE)',
    alternativeNames: ['dh kinh te hue', 'hce', 'an cuu'],
    category: 'UNIVERSITY',
    city: 'Thừa Thiên Huế',
    district: 'Phường An Cựu',
    address: '99 Hồ Đắc Di, An Cựu, TP. Huế',
    latitude: 16.4472,
    longitude: 107.6012,
    source: 'DEMO_APPROXIMATE',
    isDemo: true,
  },
  {
    id: 'lm-ctu-cantho',
    name: 'Đại học Cần Thơ (Khu II)',
    alternativeNames: ['can tho', 'ctu', 'dh can tho', 'ninh kieu'],
    category: 'UNIVERSITY',
    city: 'Cần Thơ',
    district: 'Quận Ninh Kiều',
    address: 'Đường 3/2, Phường Xuân Khánh, Ninh Kiều, Cần Thơ',
    latitude: 10.0299,
    longitude: 105.7706,
    source: 'DEMO_APPROXIMATE',
    isDemo: true,
  },
  {
    id: 'lm-hp-vimaru',
    name: 'Đại học Hàng hải Việt Nam (VMU)',
    alternativeNames: ['hai phong', 'vmu', 'dh hang hai', 'lach tray'],
    category: 'UNIVERSITY',
    city: 'Hải Phòng',
    district: 'Quận Lê Chân',
    address: '484 Lạch Tray, Kênh Dương, Lê Chân, Hải Phòng',
    latitude: 20.8369,
    longitude: 106.6947,
    source: 'DEMO_APPROXIMATE',
    isDemo: true,
  },
];

function stripAccents(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

export function searchLandmarks(
  landmarks: Landmark[],
  query: string,
  category?: LandmarkCategory
): Landmark[] {
  const q = stripAccents(query);
  return landmarks.filter((lm) => {
    if (category && lm.category !== category) return false;
    if (!q) return true;
    const hay = stripAccents(
      [lm.name, lm.city, lm.district || '', lm.address, lm.campusLabel || '', lm.alternativeNames.join(' ')].join(' ')
    );
    return hay.includes(q);
  });
}

export function getLandmarksByCategory(landmarks: Landmark[], category: LandmarkCategory): Landmark[] {
  return landmarks.filter((lm) => lm.category === category);
}
