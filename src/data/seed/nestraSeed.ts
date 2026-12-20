import { BRAND } from '../../config/brand';
import type { AmenityKey, RentalCategory } from '../../types/rental';
import type { RoomStatus } from '../../types/saas';
import type {
  Appointment,
  AuditLog,
  Bed,
  Contract,
  DemoUser,
  DepositLedgerEntry,
  Floor,
  Invoice,
  InvoiceItem,
  Listing,
  ListingUnit,
  MaintenanceTicket,
  Meter,
  MeterReading,
  NotificationItem,
  Occupancy,
  Organization,
  Payment,
  PaymentAllocation,
  PropertyBuilding,
  Room,
  RoomStatusHistory,
  TenantProfile,
  UnifiedDatabaseState,
  VerificationRecord,
  ViewingSlot,
} from '../../types/domain';
import { toSlug } from '../../utils/slug';
import { DEFAULT_LANDMARKS } from '../../services/locationService';
import { DEFAULT_RENTAL_COLLECTIONS } from '../../services/collectionService';
import {
  DEFAULT_AVAILABILITY_POLICY,
  DEFAULT_BOOKING_POLICY,
  DEFAULT_COST_DEFAULTS,
  DEFAULT_HOMEPAGE_CONFIG,
  DEFAULT_SEO_CONFIG,
} from '../../services/homepageConfigService';
import { DEFAULT_SEARCH_SYNONYMS } from '../../services/searchService';

export const SCHEMA_VERSION = 2;
export const SEED_VERSION = '1.2.0-seed-1';

const IMG_LOFT = '/src/assets/images/room_loft_studio_1797769436380.jpg';
const IMG_MINI = '/src/assets/images/room_mini_apartment_1797769438862.jpg';
const IMG_BALCONY = '/src/assets/images/room_balcony_studio_1797769437711.jpg';
const IMG_TOWNHOUSE = '/src/assets/images/room_townhouse_living_1797769437012.jpg';
const IMG_DORM = '/src/assets/images/room_shared_dorm_1797769438642.jpg';
const IMG_HERO = '/src/assets/images/hero_modern_apartment_1797769437559.jpg';

const VIETNAMESE_TENANT_NAMES = [
  'Trần Gia Huy',
  'Đặng Phương Linh',
  'Phạm Hoàng Long',
  'Nguyễn Thị Mai Anh',
  'Lê Tuấn Kiệt',
  'Vũ Minh Đức',
  'Huỳnh Ngọc Trâm',
  'Bùi Quang Khải',
  'Ngô Thanh Thảo',
  'Đỗ Hải Nam',
  'Trương Mỹ Duyên',
  'Phan Trọng Nhân',
  'Lý Gia Bảo',
  'Cao Khánh Vy',
  'Đinh Nhật Minh',
  'Dương Thảo Nguyên',
  'Hồ Anh Khoa',
  'Nguyễn Bảo Châu',
  'Tạ Đức Anh',
  'Mai Phương Thảo',
  'Lâm Quốc Thịnh',
  'Chu Ngọc Ánh',
  'Kiều Minh Tuấn',
  'Tô Lan Hương',
  'Võ Hoàng Phúc',
  'Phùng Gia Nghi',
  'Nguyễn Văn Đạt',
  'Trần Khánh Linh',
];

function hoursAgoIso(baseMs: number, hours: number): string {
  return new Date(baseMs - hours * 3_600_000).toISOString();
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().split('T')[0];
}

export function createSeedDatabase(anchorIso?: string): UnifiedDatabaseState {
  const nowMs = anchorIso ? new Date(anchorIso).getTime() : Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const todayStr = nowIso.split('T')[0];

  const organizations: Organization[] = [
    {
      id: 'org-nestra-saigon',
      name: 'NESTRA Saigon Living',
      slug: 'nestra-saigon-living',
      city: 'TP. Hồ Chí Minh',
      contactEmail: 'saigon@nestra.vn',
      contactPhone: '0908 412 689',
      ownerUserId: 'usr-landlord-1',
      createdAt: '2026-01-10T08:00:00.000Z',
    },
    {
      id: 'org-nestra-hanoi',
      name: 'NESTRA Capital Homes',
      slug: 'nestra-capital-homes',
      city: 'Hà Nội',
      contactEmail: 'hanoi@nestra.vn',
      contactPhone: '0983 204 517',
      ownerUserId: 'usr-landlord-2',
      createdAt: '2026-01-15T08:00:00.000Z',
    },
    {
      id: 'org-nestra-central',
      name: 'NESTRA Central Coast',
      slug: 'nestra-central-coast',
      city: 'Đà Nẵng',
      contactEmail: 'central@nestra.vn',
      contactPhone: '0914 776 238',
      ownerUserId: 'usr-landlord-3',
      createdAt: '2026-02-01T08:00:00.000Z',
    },
  ];

  const users: DemoUser[] = [
    {
      id: 'usr-guest',
      fullName: 'Khách tham quan',
      email: 'guest@nestra.vn',
      phone: '',
      role: 'guest',
      organizationIds: [],
      avatarInitials: 'K',
      description: 'Xem tin đăng công khai và tìm phòng không cần đăng nhập.',
    },
    {
      id: 'usr-seeker-1',
      fullName: 'Nguyễn Minh Khoa',
      email: 'khoa.seeker@nestra.vn',
      phone: '0901 234 567',
      role: 'seeker',
      organizationIds: [],
      avatarInitials: 'MK',
      description: 'Người tìm phòng: lưu tin, so sánh và quản lý lịch xem.',
    },
    {
      id: 'usr-tenant-1',
      fullName: 'Trần Gia Huy',
      email: 'huy.tenant@nestra.vn',
      phone: '0900 778 899',
      role: 'tenant',
      organizationIds: ['org-nestra-saigon'],
      avatarInitials: 'GH',
      description: 'Cư dân đang thuê phòng P.302 tại NESTRA House D2.',
    },
    {
      id: 'usr-tenant-2',
      fullName: 'Đặng Phương Linh',
      email: 'linh.tenant@nestra.vn',
      phone: '0900 991 122',
      role: 'tenant',
      organizationIds: ['org-nestra-central'],
      avatarInitials: 'PL',
      description: 'Cư dân đang thuê phòng S.202 tại NESTRA Studio Mỹ Khê.',
    },
    {
      id: 'usr-tenant-empty',
      fullName: 'Lê Thảo My',
      email: 'my.newtenant@nestra.vn',
      phone: '0909 555 444',
      role: 'tenant',
      organizationIds: [],
      avatarInitials: 'TM',
      description: 'Tài khoản người thuê mới (chưa gắn hợp đồng — minh họa nhập mã mời).',
    },
    {
      id: 'usr-landlord-1',
      fullName: 'Nguyễn Minh Quân',
      email: 'quan.host@nestra.vn',
      phone: '0908 412 689',
      role: 'landlord',
      organizationIds: ['org-nestra-saigon'],
      avatarInitials: 'MQ',
      description: 'Chủ sở hữu hệ thống NESTRA Saigon Living (TP. HCM).',
    },
    {
      id: 'usr-landlord-2',
      fullName: 'Phạm Đức Thành',
      email: 'thanh.host@nestra.vn',
      phone: '0983 204 517',
      role: 'landlord',
      organizationIds: ['org-nestra-hanoi'],
      avatarInitials: 'ĐT',
      description: 'Chủ sở hữu hệ thống NESTRA Capital Homes (Hà Nội).',
    },
    {
      id: 'usr-landlord-3',
      fullName: 'Lê Hoàng Nam',
      email: 'nam.host@nestra.vn',
      phone: '0914 776 238',
      role: 'landlord',
      organizationIds: ['org-nestra-central'],
      avatarInitials: 'HN',
      description: 'Chủ sở hữu hệ thống NESTRA Central Coast (Đà Nẵng & Huế).',
    },
    {
      id: 'usr-pm-1',
      fullName: 'Võ Thị Ngọc Hân',
      email: 'han.pm@nestra.vn',
      phone: '0976 318 442',
      role: 'property_manager',
      organizationIds: ['org-nestra-saigon'],
      avatarInitials: 'NH',
      description: 'Quản lý tòa nhà phụ trách vận hành, lịch xem và xác nhận phòng trống.',
    },
    {
      id: 'usr-acct-1',
      fullName: 'Hoàng Anh Tú',
      email: 'tu.accountant@nestra.vn',
      phone: '0933 221 100',
      role: 'accountant',
      organizationIds: ['org-nestra-saigon'],
      avatarInitials: 'AT',
      description: 'Kế toán phụ trách hóa đơn, sổ thu chi và tiền cọc.',
    },
    {
      id: 'usr-maint-1',
      fullName: 'Đỗ Văn Hùng',
      email: 'hung.tech@nestra.vn',
      phone: '0918 334 990',
      role: 'maintenance_staff',
      organizationIds: ['org-nestra-saigon'],
      avatarInitials: 'VH',
      description: 'Kỹ thuật viên bảo trì điện nước, điều hòa.',
    },
    {
      id: 'usr-admin',
      fullName: 'Trần Minh Admin',
      email: 'admin@nestra.vn',
      phone: '1900 6868',
      role: 'admin',
      organizationIds: ['org-nestra-saigon', 'org-nestra-hanoi', 'org-nestra-central'],
      avatarInitials: 'AD',
      description: 'Quản trị vận hành & kiểm duyệt NESTRA Verify.',
    },
    {
      id: 'usr-super',
      fullName: 'Super Admin NESTRA',
      email: 'super@nestra.vn',
      phone: '1900 6868',
      role: 'super_admin',
      organizationIds: ['org-nestra-saigon', 'org-nestra-hanoi', 'org-nestra-central'],
      avatarInitials: 'SA',
      description: 'Toàn quyền cấu hình thương hiệu, feature flags, dữ liệu & audit.',
    },
  ];

  const buildings: PropertyBuilding[] = [
    {
      id: 'bld-d2',
      organizationId: 'org-nestra-saigon',
      landlordUserId: 'usr-landlord-1',
      name: 'NESTRA House D2',
      slug: 'nestra-house-d2',
      city: 'TP. Hồ Chí Minh',
      district: 'Quận Bình Thạnh',
      ward: 'Phường 25',
      address: '148/12 Nguyễn Gia Trí (D2), Phường 25, Quận Bình Thạnh',
      floors: 4,
      coverImage: IMG_LOFT,
      nearbyPlaces: ['ĐH Hutech (400m)', 'ĐH Ngoại Thương CS2 (700m)', 'Landmark 81 (1,2km)', 'Chợ Văn Thánh (500m)'],
      createdAt: '2026-01-12T08:00:00.000Z',
      latitude: 10.8037,
      longitude: 106.7158,
      coordinatesVerified: false,
      coordinatesSource: 'DEMO_APPROXIMATE',
    },
    {
      id: 'bld-q10',
      organizationId: 'org-nestra-saigon',
      landlordUserId: 'usr-landlord-1',
      name: 'NESTRA Residences Tô Hiến Thành',
      slug: 'nestra-residences-to-hien-thanh',
      city: 'TP. Hồ Chí Minh',
      district: 'Quận 10',
      ward: 'Phường 14',
      address: '266/18 Tô Hiến Thành, Phường 14, Quận 10',
      floors: 4,
      coverImage: IMG_MINI,
      nearbyPlaces: ['ĐH Bách Khoa TP. HCM (600m)', 'Big C Miền Đông (450m)', 'Bệnh viện 115 (1km)'],
      createdAt: '2026-01-20T08:00:00.000Z',
      latitude: 10.7745,
      longitude: 106.6632,
      coordinatesVerified: false,
      coordinatesSource: 'DEMO_APPROXIMATE',
    },
    {
      id: 'bld-thuduc',
      organizationId: 'org-nestra-saigon',
      landlordUserId: 'usr-landlord-1',
      name: 'NESTRA Campus Linh Chiểu',
      slug: 'nestra-campus-linh-chieu',
      city: 'TP. Hồ Chí Minh',
      district: 'TP. Thủ Đức',
      ward: 'Phường Linh Chiểu',
      address: '54 Hoàng Diệu 2, Phường Linh Chiểu, TP. Thủ Đức',
      floors: 3,
      coverImage: IMG_DORM,
      nearbyPlaces: ['ĐH Sư Phạm Kỹ Thuật (450m)', 'ĐH Ngân Hàng (700m)', 'Vincom Thủ Đức (800m)'],
      createdAt: '2026-02-05T08:00:00.000Z',
      latitude: 10.8511,
      longitude: 106.7689,
      coordinatesVerified: false,
      coordinatesSource: 'DEMO_APPROXIMATE',
    },
    {
      id: 'bld-caugiay',
      organizationId: 'org-nestra-hanoi',
      landlordUserId: 'usr-landlord-2',
      name: 'NESTRA Townhomes Duy Tân',
      slug: 'nestra-townhomes-duy-tan',
      city: 'Hà Nội',
      district: 'Quận Cầu Giấy',
      ward: 'Phường Dịch Vọng',
      address: 'Ngõ 86 Duy Tân, Phường Dịch Vọng Hậu, Quận Cầu Giấy',
      floors: 3,
      coverImage: IMG_TOWNHOUSE,
      nearbyPlaces: ['ĐH Quốc Gia Hà Nội (900m)', 'Công viên Cầu Giấy (600m)', 'Phố Duy Tân (200m)'],
      createdAt: '2026-02-10T08:00:00.000Z',
      latitude: 21.0315,
      longitude: 105.7829,
      coordinatesVerified: false,
      coordinatesSource: 'DEMO_APPROXIMATE',
    },
    {
      id: 'bld-dongda',
      organizationId: 'org-nestra-hanoi',
      landlordUserId: 'usr-landlord-2',
      name: 'NESTRA Suites Láng Hạ',
      slug: 'nestra-suites-lang-ha',
      city: 'Hà Nội',
      district: 'Quận Đống Đa',
      ward: 'Phường Láng Hạ',
      address: '38 Nguyên Hồng, Phường Láng Hạ, Quận Đống Đa',
      floors: 4,
      coverImage: IMG_HERO,
      nearbyPlaces: ['Hồ Thành Công (350m)', 'ĐH Ngoại Thương (1,2km)', 'Vincom Nguyễn Chí Thanh (900m)'],
      createdAt: '2026-02-14T08:00:00.000Z',
      latitude: 21.0189,
      longitude: 105.8114,
      coordinatesVerified: false,
      coordinatesSource: 'DEMO_APPROXIMATE',
    },
    {
      id: 'bld-mykhe',
      organizationId: 'org-nestra-central',
      landlordUserId: 'usr-landlord-3',
      name: 'NESTRA Studio Mỹ Khê',
      slug: 'nestra-studio-my-khe',
      city: 'Đà Nẵng',
      district: 'Quận Sơn Trà',
      ward: 'Phường Phước Mỹ',
      address: '42 Dương Đình Nghệ, Phường Phước Mỹ, Quận Sơn Trà',
      floors: 3,
      coverImage: IMG_BALCONY,
      nearbyPlaces: ['Biển Mỹ Khê (650m)', 'Cầu Rồng (1,4km)', 'Vincom Plaza Ngô Quyền (900m)'],
      createdAt: '2026-02-18T08:00:00.000Z',
      latitude: 16.0642,
      longitude: 108.2412,
      coordinatesVerified: false,
      coordinatesSource: 'DEMO_APPROXIMATE',
    },
    {
      id: 'bld-hue',
      organizationId: 'org-nestra-central',
      landlordUserId: 'usr-landlord-3',
      name: 'NESTRA An Cựu & Phú Hội',
      slug: 'nestra-an-cuu-hue',
      city: 'Thừa Thiên Huế',
      district: 'Phường An Cựu',
      ward: 'Phường An Cựu',
      address: '112 Hùng Vương (kiệt rộng), Phường An Cựu, TP. Huế',
      floors: 2,
      coverImage: IMG_TOWNHOUSE,
      nearbyPlaces: ['ĐH Kinh Tế Huế (500m)', 'Big C Huế (800m)', 'Cầu Trường Tiền (1,5km)'],
      createdAt: '2026-02-22T08:00:00.000Z',
      latitude: 16.4539,
      longitude: 107.5964,
      coordinatesVerified: false,
      coordinatesSource: 'DEMO_APPROXIMATE',
    },
  ];

  const floors: Floor[] = [];
  const rooms: Room[] = [];
  const beds: Bed[] = [];
  const meters: Meter[] = [];

  // Building room plans summing to 54 rooms deterministically
  const buildingPlans: {
    buildingId: string;
    prefix: string;
    codes: string[];
    category: Exclude<RentalCategory, 'all'>;
    baseRent: number;
    area: number;
    maxOcc: number;
    elecRate: number;
    elecMode: Room['electricityMode'];
    waterRate: number;
    waterMode: Room['waterMode'];
    internetFee: number;
    internetMode: Room['internetMode'];
    parkingFee: number;
    parkingMode: Room['parkingMode'];
    garbageFee: number;
    amenities: AmenityKey[];
  }[] = [
    {
      buildingId: 'bld-d2',
      prefix: 'P',
      codes: ['P.101', 'P.102', 'P.103', 'P.201', 'P.202', 'P.203', 'P.301', 'P.302', 'P.303', 'P.401'],
      category: 'phong-tro',
      baseRent: 3400000,
      area: 28,
      maxOcc: 3,
      elecRate: 3500,
      elecMode: 'PER_KWH',
      waterRate: 100000,
      waterMode: 'PER_PERSON',
      internetFee: 0,
      internetMode: 'INCLUDED',
      parkingFee: 0,
      parkingMode: 'INCLUDED',
      garbageFee: 30000,
      amenities: ['gac-lung', 'dieu-hoa', 'gio-tu-do', 'khong-chung-chu', 'may-giat', 'cho-de-xe', 'wifi'],
    },
    {
      buildingId: 'bld-q10',
      prefix: 'A',
      codes: ['A.101', 'A.102', 'A.201', 'A.202', 'A.301', 'A.302', 'A.401', 'A.402'],
      category: 'can-ho',
      baseRent: 5200000,
      area: 34,
      maxOcc: 2,
      elecRate: 3800,
      elecMode: 'PER_KWH',
      waterRate: 100000,
      waterMode: 'PER_PERSON',
      internetFee: 100000,
      internetMode: 'FLAT',
      parkingFee: 120000,
      parkingMode: 'FLAT',
      garbageFee: 35000,
      amenities: ['full-noi-that', 'ban-cong', 'thang-may', 'dieu-hoa', 'may-giat', 'gio-tu-do', 'khong-chung-chu', 'wifi'],
    },
    {
      buildingId: 'bld-thuduc',
      prefix: 'K',
      codes: ['K.101', 'K.102', 'K.103', 'K.201', 'K.202', 'K.203', 'K.301', 'K.302'],
      category: 'o-ghep',
      baseRent: 1650000,
      area: 32,
      maxOcc: 4,
      elecRate: 0,
      elecMode: 'INCLUDED',
      waterRate: 0,
      waterMode: 'INCLUDED',
      internetFee: 0,
      internetMode: 'INCLUDED',
      parkingFee: 0,
      parkingMode: 'INCLUDED',
      garbageFee: 0,
      amenities: ['dieu-hoa', 'may-giat', 'wifi', 'cho-de-xe', 'gio-tu-do', 'full-noi-that'],
    },
    {
      buildingId: 'bld-caugiay',
      prefix: 'N',
      codes: ['N.01', 'N.02', 'N.03', 'N.04', 'N.05', 'N.06'],
      category: 'nha-nguyen-can',
      baseRent: 9500000,
      area: 85,
      maxOcc: 6,
      elecRate: 2500,
      elecMode: 'STATE_RATE',
      waterRate: 12000,
      waterMode: 'STATE_RATE',
      internetFee: 0,
      internetMode: 'SELF_SETUP',
      parkingFee: 0,
      parkingMode: 'INCLUDED',
      garbageFee: 0,
      amenities: ['dieu-hoa', 'khong-chung-chu', 'gio-tu-do', 'cho-de-xe', 'ban-cong', 'may-giat'],
    },
    {
      buildingId: 'bld-dongda',
      prefix: 'L',
      codes: ['L.101', 'L.102', 'L.201', 'L.202', 'L.301', 'L.302', 'L.401', 'L.402'],
      category: 'can-ho',
      baseRent: 7800000,
      area: 48,
      maxOcc: 3,
      elecRate: 3800,
      elecMode: 'PER_KWH',
      waterRate: 100000,
      waterMode: 'PER_PERSON',
      internetFee: 0,
      internetMode: 'INCLUDED',
      parkingFee: 0,
      parkingMode: 'INCLUDED',
      garbageFee: 40000,
      amenities: ['full-noi-that', 'ban-cong', 'thang-may', 'dieu-hoa', 'may-giat', 'gio-tu-do', 'khong-chung-chu', 'wifi'],
    },
    {
      buildingId: 'bld-mykhe',
      prefix: 'S',
      codes: ['S.101', 'S.102', 'S.201', 'S.202', 'S.301', 'S.302', 'S.303', 'S.304'],
      category: 'can-ho',
      baseRent: 4600000,
      area: 36,
      maxOcc: 2,
      elecRate: 3500,
      elecMode: 'PER_KWH',
      waterRate: 80000,
      waterMode: 'PER_PERSON',
      internetFee: 0,
      internetMode: 'INCLUDED',
      parkingFee: 0,
      parkingMode: 'INCLUDED',
      garbageFee: 25000,
      amenities: ['ban-cong', 'full-noi-that', 'dieu-hoa', 'thang-may', 'may-giat', 'gio-tu-do', 'cho-de-xe', 'wifi'],
    },
    {
      buildingId: 'bld-hue',
      prefix: 'H',
      codes: ['H.101', 'H.102', 'H.103', 'H.201', 'H.202', 'H.203'],
      category: 'phong-tro',
      baseRent: 2300000,
      area: 24,
      maxOcc: 2,
      elecRate: 3200,
      elecMode: 'PER_KWH',
      waterRate: 50000,
      waterMode: 'PER_PERSON',
      internetFee: 0,
      internetMode: 'INCLUDED',
      parkingFee: 0,
      parkingMode: 'INCLUDED',
      garbageFee: 20000,
      amenities: ['gac-lung', 'gio-tu-do', 'khong-chung-chu', 'wifi', 'cho-de-xe', 'dieu-hoa'],
    },
  ];

  // Track which rooms get occupied / specific demo states
  const specialStatusByCode: Record<string, RoomStatus> = {
    'P.101': 'AVAILABLE',
    'P.102': 'OCCUPIED',
    'P.103': 'AVAILABLE', // ageing >72h test case
    'P.201': 'OCCUPIED',
    'P.202': 'AVAILABLE_SOON',
    'P.203': 'RESERVED',
    'P.301': 'MAINTENANCE',
    'P.302': 'OCCUPIED', // Trần Gia Huy (usr-tenant-1)
    'P.303': 'OCCUPIED',
    'P.401': 'AVAILABLE', // stale >7d test case
    'A.101': 'AVAILABLE',
    'A.102': 'OCCUPIED',
    'A.201': 'OCCUPIED',
    'A.202': 'OCCUPIED',
    'A.301': 'AVAILABLE_SOON',
    'A.302': 'OCCUPIED',
    'A.401': 'MAINTENANCE',
    'A.402': 'OCCUPIED',
    'K.101': 'AVAILABLE',
    'K.102': 'OCCUPIED',
    'K.103': 'OCCUPIED',
    'K.201': 'OCCUPIED',
    'K.202': 'OCCUPIED',
    'K.203': 'AVAILABLE',
    'K.301': 'OCCUPIED',
    'K.302': 'OCCUPIED',
    'N.01': 'AVAILABLE',
    'N.02': 'OCCUPIED',
    'N.03': 'OCCUPIED',
    'N.04': 'OCCUPIED',
    'N.05': 'MAINTENANCE',
    'N.06': 'AVAILABLE',
    'L.101': 'AVAILABLE',
    'L.102': 'OCCUPIED',
    'L.201': 'OCCUPIED',
    'L.202': 'OCCUPIED',
    'L.301': 'AVAILABLE_SOON',
    'L.302': 'OCCUPIED',
    'L.401': 'OCCUPIED',
    'L.402': 'AVAILABLE',
    'S.101': 'AVAILABLE',
    'S.102': 'OCCUPIED',
    'S.201': 'AVAILABLE',
    'S.202': 'OCCUPIED', // Đặng Phương Linh (usr-tenant-2)
    'S.301': 'OCCUPIED',
    'S.302': 'OCCUPIED',
    'S.303': 'AVAILABLE',
    'S.304': 'RESERVED',
    'H.101': 'AVAILABLE',
    'H.102': 'OCCUPIED',
    'H.103': 'OCCUPIED',
    'H.201': 'AVAILABLE',
    'H.202': 'OCCUPIED',
    'H.203': 'AVAILABLE',
  };

  let roomSeq = 1;
  for (const plan of buildingPlans) {
    const bld = buildings.find((b) => b.id === plan.buildingId)!;
    const seenFloors = new Set<number>();

    plan.codes.forEach((code, idx) => {
      const floorNum = plan.prefix === 'N' ? 1 : Number(code.split('.')[1]?.[0] || 1);
      const floorId = `fl-${bld.id}-${floorNum}`;
      if (!seenFloors.has(floorNum)) {
        seenFloors.add(floorNum);
        floors.push({
          id: floorId,
          buildingId: bld.id,
          number: floorNum,
          label: `Tầng ${floorNum}`,
        });
      }

      const status = specialStatusByCode[code] || 'AVAILABLE';
      const rentDelta = idx % 3 === 1 ? 100000 : idx % 3 === 2 ? 200000 : 0;
      const roomRent =
        code === 'P.302'
          ? 4600000
          : code === 'S.202'
          ? 4800000
          : code === 'H.201'
          ? 6800000
          : code === 'S.303'
          ? 2100000
          : plan.baseRent + (code === 'P.101' || code === 'A.101' || code === 'S.101' || code === 'N.01' || code === 'K.101' || code === 'L.101' || code === 'H.101' ? 0 : rentDelta);

      const confirmedHoursAgo =
        code === 'P.401' ? 216 : code === 'P.103' ? 96 : code === 'H.203' ? 84 : (idx % 5) * 8 + 2;

      const prevElec = 800 + roomSeq * 37;
      const usageElec = status === 'OCCUPIED' || status === 'AVAILABLE_SOON' ? 60 + (roomSeq % 6) * 15 : 0;
      const prevWater = 30 + roomSeq * 3;
      const usageWater = status === 'OCCUPIED' || status === 'AVAILABLE_SOON' ? 4 + (roomSeq % 3) : 0;

      const roomId = `rm-${code.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      rooms.push({
        id: roomId,
        organizationId: bld.organizationId,
        buildingId: bld.id,
        floorId,
        floor: floorNum,
        code,
        category: code === 'H.201' ? 'nha-nguyen-can' : code === 'S.303' ? 'phong-tro' : plan.category,
        area: code === 'H.201' ? 72 : code === 'S.303' ? 22 : code === 'P.302' ? 34 : plan.area + (idx % 2 === 1 ? 2 : 0),
        maxOccupants: code === 'H.201' ? 5 : plan.maxOcc,
        baseRent: roomRent,
        depositAmount: plan.category === 'nha-nguyen-can' && code === 'N.01' ? roomRent * 2 : roomRent,
        status,
        lastConfirmedAt: hoursAgoIso(nowMs, confirmedHoursAgo),
        electricityRate: plan.elecRate,
        electricityMode: plan.elecMode,
        waterRate: plan.waterRate,
        waterMode: plan.waterMode,
        internetFee: plan.internetFee,
        internetMode: plan.internetMode,
        parkingFee: plan.parkingFee,
        parkingMode: plan.parkingMode,
        garbageFee: plan.garbageFee,
        managementFee: plan.category === 'can-ho' ? 50000 : 0,
        amenities: plan.amenities,
        prevElectricityReading: prevElec,
        currElectricityReading: prevElec + usageElec,
        prevWaterReading: prevWater,
        currWaterReading: prevWater + usageWater,
        updatedAt: hoursAgoIso(nowMs, confirmedHoursAgo),
        bedrooms: plan.category === 'nha-nguyen-can' ? 2 : 1,
        bathrooms: plan.category === 'nha-nguyen-can' ? 2 : 1,
        petAllowed: plan.category === 'nha-nguyen-can' || code === 'A.101' || code === 'S.101',
        cookingAllowed: plan.category !== 'o-ghep',
        privateBathroom: plan.category !== 'o-ghep',
        hasWindow: code !== 'P.401',
        evCharging: code === 'A.101' || code === 'N.01' || code === 'P.101',
        minimumRentalTermMonths: plan.category === 'nha-nguyen-can' ? 12 : 6,
        houseRules: [
          'Giữ yên tĩnh sau 22:30.',
          'Không hút thuốc trong phòng kín.',
          'Thông báo khách ở lại qua đêm cho quản lý tòa nhà.',
        ],
        depositPolicy:
          plan.category === 'nha-nguyen-can' && code === 'N.01'
            ? 'Đặt cọc 2 tháng tiền thuê, hoàn trả trong 7 ngày sau thanh lý & đối soát điện nước.'
            : 'Đặt cọc 1 tháng tiền thuê, hoàn trả đầy đủ khi kết thúc hợp đồng đúng hạn.',
      });

      // Add beds for shared dorm rooms
      if (plan.category === 'o-ghep') {
        for (let b = 1; b <= 4; b++) {
          beds.push({
            id: `bed-${roomId}-${b}`,
            roomId,
            code: `${code}-G${b}`,
            status: status === 'OCCUPIED' && b <= 3 ? 'OCCUPIED' : 'AVAILABLE',
          });
        }
      }

      meters.push(
        {
          id: `mtr-e-${roomId}`,
          roomId,
          type: 'ELECTRICITY',
          serialNumber: `EVN-${1000 + roomSeq}`,
          installedAt: '2025-10-01',
          active: true,
        },
        {
          id: `mtr-w-${roomId}`,
          roomId,
          type: 'WATER',
          serialNumber: `WTR-${2000 + roomSeq}`,
          installedAt: '2025-10-01',
          active: true,
        }
      );

      roomSeq += 1;
    });
  }

  // Create TenantProfiles, Occupancies, Contracts, DepositLedger, Invoices, Payments, Allocations
  const tenantProfiles: TenantProfile[] = [];
  const occupancies: Occupancy[] = [];
  const contracts: Contract[] = [];
  const depositLedger: DepositLedgerEntry[] = [];
  const invoices: Invoice[] = [];
  const payments: Payment[] = [];
  const paymentAllocations: PaymentAllocation[] = [];
  const meterReadings: MeterReading[] = [];

  const contractEligibleRooms = rooms.filter(
    (r) => r.status === 'OCCUPIED' || r.status === 'AVAILABLE_SOON'
  );

  // Put P.302 first for Trần Gia Huy (usr-tenant-1), S.202 second for Đặng Phương Linh (usr-tenant-2)
  const orderedContractRooms = [
    ...contractEligibleRooms.filter((r) => r.code === 'P.302'),
    ...contractEligibleRooms.filter((r) => r.code === 'S.202'),
    ...contractEligibleRooms.filter((r) => r.code !== 'P.302' && r.code !== 'S.202'),
  ];

  orderedContractRooms.forEach((room, idx) => {
    const bld = buildings.find((b) => b.id === room.buildingId)!;
    const tName = VIETNAMESE_TENANT_NAMES[idx % VIETNAMESE_TENANT_NAMES.length];
    const tUserId =
      room.code === 'P.302'
        ? 'usr-tenant-1'
        : room.code === 'S.202'
        ? 'usr-tenant-2'
        : undefined;
    const tPhone =
      room.code === 'P.302'
        ? '0900 778 899'
        : room.code === 'S.202'
        ? '0900 991 122'
        : `090${(idx % 8) + 1} ${String(100 + idx * 17).padStart(3, '0')} ${String(200 + idx * 29).slice(0, 3)}`;
    const tenantId = `ten-${idx + 1}`;
    const contractId = `ctr-${idx + 1}`;

    tenantProfiles.push({
      id: tenantId,
      userId: tUserId,
      fullName: tName,
      phone: tPhone,
      email: `${toSlug(tName)}.${idx + 1}@example.vn`,
      idNumberMasked: `07909****${String(100 + idx).slice(-3)}`,
      createdAt: '2026-01-15T08:00:00.000Z',
    });

    const isExpiringSoon = room.status === 'AVAILABLE_SOON' || room.code === 'P.201';
    const startDate = isExpiringSoon ? '2026-01-01' : idx % 2 === 0 ? '2026-06-01' : '2026-04-01';
    const endDate = isExpiringSoon ? '2026-12-31' : idx % 2 === 0 ? '2027-05-31' : '2027-03-31';

    occupancies.push({
      id: `occ-${idx + 1}`,
      organizationId: room.organizationId,
      roomId: room.id,
      tenantProfileId: tenantId,
      contractId,
      moveInDate: startDate,
      status: 'ACTIVE',
      createdAt: `${startDate}T08:00:00.000Z`,
    });

    contracts.push({
      id: contractId,
      organizationId: room.organizationId,
      buildingId: bld.id,
      roomId: room.id,
      tenantProfileId: tenantId,
      roomCode: room.code,
      buildingName: bld.name,
      tenantName: tName,
      tenantPhone: tPhone,
      monthlyRent: room.baseRent,
      depositRequired: room.depositAmount,
      depositHeld: room.depositAmount,
      startDate,
      endDate,
      status: isExpiringSoon ? 'EXPIRING_SOON' : 'ACTIVE',
      inviteCode: `NESTRA-${room.code.replace(/[^A-Z0-9]/g, '')}-${100 + idx}`,
      signedMode: 'DEMO_DRAFT',
      createdAt: `${startDate}T08:00:00.000Z`,
      updatedAt: nowIso,
    });

    depositLedger.push({
      id: `dep-${idx + 1}`,
      organizationId: room.organizationId,
      contractId,
      roomId: room.id,
      tenantProfileId: tenantId,
      type: 'COLLECTED',
      amount: room.depositAmount,
      note: `Tiền cọc hợp đồng phòng ${room.code} (ký quỹ hoàn trả, không tính doanh thu)`,
      createdAt: `${startDate}T08:30:00.000Z`,
    });

    // Multi-period invoices for active contracts (10/2026, 11/2026, 12/2026)
    const periods = idx < 10 ? ['10/2026', '11/2026', '12/2026'] : ['12/2026'];
    periods.forEach((period) => {
      const [mm, yyyy] = period.split('/');
      const elecUsage = Math.max(40, room.currElectricityReading - room.prevElectricityReading + (mm === '10' ? -12 : mm === '11' ? -5 : 0));
      const elecAmt = room.electricityMode === 'INCLUDED' ? 0 : elecUsage * (room.electricityRate || 3500);
      const waterAmt = room.waterMode === 'INCLUDED' ? 0 : room.waterMode === 'STATE_RATE' ? 60000 : room.waterRate;
      const netAmt = room.internetMode === 'FLAT' ? room.internetFee : 0;
      const otherAmt = room.garbageFee + room.managementFee;
      const totalAmt = room.baseRent + elecAmt + waterAmt + netAmt + otherAmt;

      const invId = `inv-${contractId}-${mm}${yyyy}`;
      const items: InvoiceItem[] = [
        { id: `${invId}-rent`, label: 'Tiền thuê phòng', category: 'RENT', quantity: 1, unitPrice: room.baseRent, amount: room.baseRent },
        { id: `${invId}-elec`, label: `Tiền điện (${elecUsage} kWh)`, category: 'ELECTRICITY', quantity: elecUsage, unitPrice: room.electricityRate, amount: elecAmt },
        { id: `${invId}-water`, label: 'Tiền nước', category: 'WATER', quantity: 1, unitPrice: waterAmt, amount: waterAmt },
        { id: `${invId}-net`, label: 'Internet / Wifi', category: 'INTERNET', quantity: 1, unitPrice: netAmt, amount: netAmt },
        ...(otherAmt > 0
          ? [{ id: `${invId}-srv`, label: 'Phí rác & quản lý', category: 'SERVICE' as const, quantity: 1, unitPrice: otherAmt, amount: otherAmt }]
          : []),
      ];

      // Determine payment scenario deterministically
      let paidAmount = 0;
      let status: Invoice['status'] = 'ISSUED';
      if (period !== '12/2026') {
        paidAmount = totalAmt;
        status = 'PAID';
      } else if (room.code === 'P.302') {
        paidAmount = 0;
        status = 'ISSUED';
      } else if (room.code === 'P.201') {
        paidAmount = 2000000;
        status = 'PARTIALLY_PAID';
      } else if (room.code === 'P.202') {
        paidAmount = 0;
        status = 'OVERDUE';
      } else if (idx % 3 === 1) {
        paidAmount = Math.round(totalAmt * 0.5);
        status = 'PARTIALLY_PAID';
      } else if (idx % 3 === 2 || room.code === 'S.202' || room.code === 'P.102') {
        paidAmount = totalAmt;
        status = 'PAID';
      }

      const issuedAt = `${yyyy}-${mm}-01T08:00:00.000Z`;
      const dueDate = room.code === 'P.202' && period === '12/2026' ? '2026-12-10' : `${yyyy}-${mm}-25`;

      invoices.push({
        id: invId,
        organizationId: room.organizationId,
        contractId,
        roomId: room.id,
        tenantProfileId: tenantId,
        period,
        roomCode: room.code,
        buildingName: bld.name,
        tenantName: tName,
        items,
        rentAmount: room.baseRent,
        electricityAmount: elecAmt,
        waterAmount: waterAmt,
        internetAmount: netAmt,
        otherFee: otherAmt,
        totalAmount: totalAmt,
        paidAmount,
        overpaidAmount: 0,
        dueDate,
        status,
        issuedAt,
        isFrozen: true,
      });

      if (paidAmount > 0) {
        const payId = `pay-${invId}-1`;
        const paidAt = `${yyyy}-${mm}-08T10:30:00.000Z`;
        payments.push({
          id: payId,
          organizationId: room.organizationId,
          invoiceId: invId,
          contractId,
          roomId: room.id,
          payerName: tName,
          amount: paidAmount,
          method: idx % 2 === 0 ? 'BANK_TRANSFER' : 'QR_DEMO',
          status: 'COMPLETED',
          referenceCode: `TXN-${mm}${yyyy}-${String(idx + 1).padStart(3, '0')}`,
          idempotencyKey: `idem-seed-${invId}-1`,
          note: paidAmount >= totalAmt ? 'Thanh toán đủ kỳ hóa đơn (Demo)' : 'Thanh toán đợt 1 (Demo)',
          recordedByUserId: 'usr-acct-1',
          createdAt: paidAt,
        });
        paymentAllocations.push({
          id: `alloc-${payId}`,
          paymentId: payId,
          invoiceId: invId,
          amount: paidAmount,
          createdAt: paidAt,
        });
      }
    });

    // Historical meter readings (11/2026 & 12/2026)
    meterReadings.push(
      {
        id: `mr-${room.id}-e-12`,
        organizationId: room.organizationId,
        roomId: room.id,
        meterType: 'ELECTRICITY',
        period: '12/2026',
        previousValue: room.prevElectricityReading,
        currentValue: room.currElectricityReading,
        usage: Math.max(0, room.currElectricityReading - room.prevElectricityReading),
        isMeterReplacement: false,
        recordedByUserId: 'usr-pm-1',
        recordedAt: hoursAgoIso(nowMs, 48),
      },
      {
        id: `mr-${room.id}-w-12`,
        organizationId: room.organizationId,
        roomId: room.id,
        meterType: 'WATER',
        period: '12/2026',
        previousValue: room.prevWaterReading,
        currentValue: room.currWaterReading,
        usage: Math.max(0, room.currWaterReading - room.prevWaterReading),
        isMeterReplacement: false,
        recordedByUserId: 'usr-pm-1',
        recordedAt: hoursAgoIso(nowMs, 48),
      }
    );
  });

  // Marketplace Listings strictly linked to real Rooms via ListingUnit
  const listingSpecs: {
    id: string;
    roomCode: string;
    title: string;
    images: string[];
    verified: boolean;
    hasVideoReview: boolean;
    videoDuration?: string;
    videoChapters?: Listing['videoChapters'];
    description: string;
    landlordRole: string;
    responseRate: string;
    postedHoursAgo: number;
  }[] = [
    {
      id: 'tm-101',
      roomCode: 'P.101',
      title: 'Phòng trọ có gác lửng gỗ cao thoáng, cửa sổ lớn đường D2',
      images: [IMG_LOFT, IMG_MINI],
      verified: true,
      hasVideoReview: true,
      videoDuration: '02:18',
      videoChapters: [
        { time: '00:00', label: 'Lối vào & khu để xe', description: 'Hẻm xe hơi rộng rãi, cổng vân tay 2 lớp an ninh và khu để xe tầng trệt miễn phí cho 2 xe máy.' },
        { time: '00:45', label: 'Không gian bếp & tầng trệt', description: 'Kệ bếp mặt đá, chậu rửa inox 304, tủ lạnh mini và sofa tiếp khách đón ánh sáng tự nhiên.' },
        { time: '01:32', label: 'Gác lửng & phòng vệ sinh', description: 'Gác lửng gỗ cao 1,9m đứng thoải mái, nệm 1m6 đã trang bị sẵn, điều hòa inverter tiết kiệm điện.' },
      ],
      description: 'Phòng mới bàn giao tại khu trung tâm Bình Thạnh, thiết kế gác lửng gỗ ấm cúng, trần cao thoáng mát không bí bách. Cửa sổ kính lớn lấy nắng sáng suốt ngày. Giờ giấc tự do ra vào bằng khóa vân tay, không chung chủ.',
      landlordRole: 'Chủ nhà chính chủ',
      responseRate: 'Phản hồi trong 15 phút',
      postedHoursAgo: 2,
    },
    {
      id: 'tm-102',
      roomCode: 'A.101',
      title: 'Căn hộ mini full nội thất ban công xanh mát, gần ĐH Bách Khoa',
      images: [IMG_MINI, IMG_BALCONY],
      verified: true,
      hasVideoReview: true,
      videoDuration: '02:45',
      videoChapters: [
        { time: '00:00', label: 'Sảnh thang máy & hành lang', description: 'Thang máy thẻ từ sạch sẽ, camera 24/7 tại mọi tầng và đội ngũ vệ sinh khu chung mỗi ngày.' },
        { time: '00:55', label: 'Phòng ngủ & góc làm việc', description: 'Bàn làm việc đặt ngay cạnh cửa sổ sáng, giường gỗ sồi 1m8 kèm tủ quần áo kịch trần.' },
        { time: '01:50', label: 'Ban công cây xanh', description: 'Ban công thoáng nhìn ra khu dân cư yên tĩnh, có sẵn vòi nước và khu phơi đồ gọn gàng.' },
      ],
      description: 'Căn hộ mini thiết kế phong cách Bắc Âu tối giản, trang bị đầy đủ giường nệm, tủ quần áo, bàn làm việc, bếp từ và máy lạnh. Khu vực dân trí cao, yên tĩnh.',
      landlordRole: 'Chủ tòa nhà',
      responseRate: 'Phản hồi trong 10 phút',
      postedHoursAgo: 5,
    },
    {
      id: 'tm-103',
      roomCode: 'S.101',
      title: 'Studio ban công view thoáng gần biển Mỹ Khê, bếp riêng đầy đủ',
      images: [IMG_BALCONY, IMG_HERO],
      verified: true,
      hasVideoReview: true,
      videoDuration: '01:54',
      videoChapters: [
        { time: '00:00', label: 'Tổng quan không gian studio', description: 'Thiết kế mở nối liền khu bếp, bàn ăn gỗ 2 người và khu giường ngủ yên tĩnh.' },
        { time: '00:50', label: 'Ban công đón gió biển', description: 'Cửa kính lùa hai cánh mở rộng ra ban công có sẵn bàn trà và cây xanh.' },
        { time: '01:20', label: 'Tiện ích tòa nhà', description: 'Sân thượng giặt phơi có mái che, bãi xe rộng rãi và wifi cáp quang riêng từng tầng.' },
      ],
      description: 'Căn studio tràn ngập ánh sáng tự nhiên tại Sơn Trà, chỉ 5 phút đi bộ ra bãi biển Mỹ Khê. Nội thất gỗ ấm áp, khu bếp riêng có máy hút mùi.',
      landlordRole: 'Chủ nhà chính chủ',
      responseRate: 'Phản hồi trong 20 phút',
      postedHoursAgo: 8,
    },
    {
      id: 'tm-104',
      roomCode: 'N.01',
      title: 'Nhà nguyên căn 2 tầng 3 phòng ngủ thoáng sáng, hẻm ô tô đỗ cửa',
      images: [IMG_TOWNHOUSE, IMG_HERO],
      verified: true,
      hasVideoReview: false,
      description: 'Nhà nguyên căn mới sơn sửa sạch sẽ, tầng 1 gồm phòng khách rộng, bếp và sân để xe. Tầng 2 có 3 phòng ngủ sáng thoáng và 2 nhà vệ sinh. Điện nước tính trực tiếp theo hóa đơn nhà nước.',
      landlordRole: 'Chủ nhà chính chủ',
      responseRate: 'Phản hồi trong 30 phút',
      postedHoursAgo: 12,
    },
    {
      id: 'tm-105',
      roomCode: 'K.101',
      title: 'Ký túc xá cao cấp giường gỗ có rèm riêng, bao điện nước gần ĐH',
      images: [IMG_DORM, IMG_LOFT],
      verified: true,
      hasVideoReview: false,
      description: 'Mô hình ở ghép / KTX sạch sẽ chỉ 4 bạn/phòng, mỗi giường gỗ đều có rèm che riêng tư, đèn đọc sách, ổ cắm cá nhân và hộc tủ có khóa.',
      landlordRole: 'Quản lý hệ thống',
      responseRate: 'Phản hồi trong 10 phút',
      postedHoursAgo: 18,
    },
    {
      id: 'tm-106',
      roomCode: 'H.101',
      title: 'Phòng trọ mới xây có gác lửng, khu an ninh trung tâm An Cựu',
      images: [IMG_LOFT, IMG_TOWNHOUSE],
      verified: true,
      hasVideoReview: false,
      description: 'Dãy trọ mới xây yên tĩnh, sạch sẽ, không ngập lụt mùa mưa. Gác lửng đúc kiên cố lát gỗ, kệ bếp nấu ăn riêng, nhà vệ sinh có máy nước nóng trực tiếp.',
      landlordRole: 'Chủ nhà chính chủ',
      responseRate: 'Phản hồi trong 25 phút',
      postedHoursAgo: 22,
    },
    {
      id: 'tm-107',
      roomCode: 'L.101',
      title: 'Căn hộ 1 phòng ngủ sáng thoáng, ban công lớn gần Phố Cổ & Hồ Tây',
      images: [IMG_HERO, IMG_MINI],
      verified: true,
      hasVideoReview: false,
      description: 'Căn hộ cao tầng đón trọn ánh nắng buổi chiều, phòng khách liền ban công dài trồng cây xanh thoáng mắt. Đầy đủ sofa, bàn ăn, máy giặt sấy riêng.',
      landlordRole: 'Chủ căn hộ',
      responseRate: 'Phản hồi trong 15 phút',
      postedHoursAgo: 26,
    },
    {
      id: 'tm-108',
      roomCode: 'S.303',
      title: 'Phòng trọ sinh viên giá tốt, giờ giấc tự do gần ĐH Kinh Tế Đà Nẵng',
      images: [IMG_DORM, IMG_BALCONY],
      verified: false,
      hasVideoReview: false,
      description: 'Phòng sạch sẽ, thoáng gió tại khu Mỹ An sầm uất, sát chợ và nhiều quán ăn sinh viên giá rẻ. Không chung chủ, ra vào cổng khóa từ an toàn.',
      landlordRole: 'Chủ nhà',
      responseRate: 'Phản hồi trong 45 phút',
      postedHoursAgo: 35,
    },
    {
      id: 'tm-109',
      roomCode: 'H.201',
      title: 'Nhà nguyên căn hiện đại 1 trệt 2 lầu gần chợ Phú Hội, tiện gia đình',
      images: [IMG_TOWNHOUSE, IMG_MINI],
      verified: true,
      hasVideoReview: false,
      description: 'Nhà phố thiết kế hiện đại, sạch đẹp ngay trung tâm Phú Hội. Mặt tiền kính lớn sáng sủa, có sẵn sofa, bàn ăn, tủ lạnh, bếp và điều hòa.',
      landlordRole: 'Chủ nhà chính chủ',
      responseRate: 'Phản hồi trong 20 phút',
      postedHoursAgo: 48,
    },
    {
      id: 'tm-110',
      roomCode: 'P.103',
      title: 'Phòng trọ tầng trệt thoáng mát có bếp riêng gần Hàng Xanh (Cần xác nhận)',
      images: [IMG_LOFT, IMG_BALCONY],
      verified: false,
      hasVideoReview: false,
      description: 'Phòng tầng trệt thuận tiện dắt xe, đã hơn 72 giờ chưa xác nhận lại trạng thái còn trống nên xếp hạng tự động hạ nhẹ cho đến khi chủ nhà xác nhận.',
      landlordRole: 'Quản lý tòa nhà',
      responseRate: 'Phản hồi trong 30 phút',
      postedHoursAgo: 96,
    },
    {
      id: 'tm-111',
      roomCode: 'P.401',
      title: 'Phòng gác lửng tầng 4 yên tĩnh view Landmark 81 (Quá hạn 7 ngày)',
      images: [IMG_MINI, IMG_LOFT],
      verified: false,
      hasVideoReview: false,
      description: 'Tin đăng minh họa cơ chế tự động ẩn sau 7 ngày không xác nhận còn trống. Chủ nhà có thể xác nhận lại trong trang NESTRA Host.',
      landlordRole: 'Chủ nhà chính chủ',
      responseRate: 'Chưa xác nhận gần đây',
      postedHoursAgo: 216,
    },
  ];

  const listings: Listing[] = [];
  const listingUnits: ListingUnit[] = [];
  const verifications: VerificationRecord[] = [];

  for (const spec of listingSpecs) {
    const room = rooms.find((r) => r.code === spec.roomCode)!;
    const bld = buildings.find((b) => b.id === room.buildingId)!;
    const owner = users.find((u) => u.id === bld.landlordUserId)!;
    listings.push({
      id: spec.id,
      slug: `${toSlug(spec.title)}-${spec.id}`,
      organizationId: room.organizationId,
      buildingId: bld.id,
      landlordUserId: owner.id,
      title: spec.title,
      category: room.category,
      images: spec.images,
      hasVideoReview: spec.hasVideoReview,
      videoDuration: spec.videoDuration,
      videoChapters: spec.videoChapters,
      description: spec.description,
      landlordName: owner.fullName,
      landlordPhone: owner.phone,
      landlordRole: spec.landlordRole,
      landlordResponseRate: spec.responseRate,
      postedAt: hoursAgoIso(nowMs, spec.postedHoursAgo),
      verified: spec.verified,
      status: 'PUBLISHED',
    });

    listingUnits.push({
      id: `lu-${spec.id}`,
      listingId: spec.id,
      roomId: room.id,
      isPrimary: true,
    });

    verifications.push({
      id: `ver-${spec.id}`,
      listingId: spec.id,
      roomId: room.id,
      status: spec.verified ? 'VERIFIED' : 'PENDING',
      verifiedByUserId: spec.verified ? 'usr-admin' : undefined,
      verifiedAt: spec.verified ? hoursAgoIso(nowMs, 24) : undefined,
      note: spec.verified ? 'Đã kiểm tra thực tế và đối chiếu giấy tờ chính chủ (Demo).' : 'Chờ đội ngũ NESTRA Verify xác minh.',
    });
  }

  // Viewing slots for upcoming 3 days
  const slotDates = [addDays(todayStr, 1), addDays(todayStr, 2), addDays(todayStr, 3)];
  const defaultTimes = ['09:00 – 10:30', '13:30 – 15:00', '16:00 – 17:30', '18:30 – 20:00'];
  const viewingSlots: ViewingSlot[] = [];
  ['bld-d2', 'bld-q10', 'bld-mykhe'].forEach((bldId) => {
    const bld = buildings.find((b) => b.id === bldId)!;
    slotDates.forEach((date) => {
      defaultTimes.forEach((timeSlot) => {
        viewingSlots.push({
          id: `slot-${bldId}-${date}-${timeSlot.slice(0, 2)}`,
          organizationId: bld.organizationId,
          buildingId: bld.id,
          date,
          timeSlot,
          capacity: 2,
          bookedCount: 0,
        });
      });
    });
  });

  const roomP101 = rooms.find((r) => r.code === 'P.101')!;
  const roomS101 = rooms.find((r) => r.code === 'S.101')!;
  const roomA101 = rooms.find((r) => r.code === 'A.101')!;

  const appointments: Appointment[] = [
    {
      id: 'apt-seed-1',
      organizationId: roomP101.organizationId,
      listingId: 'tm-101',
      roomId: roomP101.id,
      buildingId: roomP101.buildingId,
      listingTitle: 'Phòng trọ có gác lửng gỗ cao thoáng, cửa sổ lớn đường D2',
      seekerUserId: 'usr-seeker-1',
      visitorName: 'Nguyễn Minh Khoa',
      visitorPhone: '0901 234 567',
      date: slotDates[0],
      timeSlot: '09:00 – 10:30',
      note: 'Đi xem cùng bạn, dự kiến chuyển vào đầu tháng sau.',
      status: 'CONFIRMED',
      hostNote: 'Sẵn sàng đón tiếp tại cổng vân tay.',
      createdAt: hoursAgoIso(nowMs, 10),
      updatedAt: hoursAgoIso(nowMs, 6),
    },
    {
      id: 'apt-seed-2',
      organizationId: roomA101.organizationId,
      listingId: 'tm-102',
      roomId: roomA101.id,
      buildingId: roomA101.buildingId,
      listingTitle: 'Căn hộ mini full nội thất ban công xanh mát, gần ĐH Bách Khoa',
      seekerUserId: 'usr-seeker-1',
      visitorName: 'Nguyễn Minh Khoa',
      visitorPhone: '0901 234 567',
      date: slotDates[1],
      timeSlot: '16:00 – 17:30',
      note: 'Muốn hỏi thêm về phí gửi 2 xe máy.',
      status: 'PENDING',
      createdAt: hoursAgoIso(nowMs, 4),
      updatedAt: hoursAgoIso(nowMs, 4),
    },
    {
      id: 'apt-seed-3',
      organizationId: roomS101.organizationId,
      listingId: 'tm-103',
      roomId: roomS101.id,
      buildingId: roomS101.buildingId,
      listingTitle: 'Studio ban công view thoáng gần biển Mỹ Khê, bếp riêng đầy đủ',
      visitorName: 'Hoàng Minh Thư',
      visitorPhone: '0935 889 102',
      date: slotDates[0],
      timeSlot: '13:30 – 15:00',
      note: 'Thuê dài hạn 12 tháng.',
      status: 'PENDING',
      createdAt: hoursAgoIso(nowMs, 3),
      updatedAt: hoursAgoIso(nowMs, 3),
    },
  ];

  // Reflect seeded booked counts in viewingSlots
  for (const apt of appointments) {
    const slot = viewingSlots.find(
      (s) => s.buildingId === apt.buildingId && s.date === apt.date && s.timeSlot === apt.timeSlot
    );
    if (slot) slot.bookedCount += 1;
  }

  const roomP301 = rooms.find((r) => r.code === 'P.301')!;
  const roomP302 = rooms.find((r) => r.code === 'P.302')!;
  const roomP102 = rooms.find((r) => r.code === 'P.102')!;
  const ctrP302 = contracts.find((c) => c.roomId === roomP302.id)!;
  const ctrP102 = contracts.find((c) => c.roomId === roomP102.id)!;

  const tickets: MaintenanceTicket[] = [
    {
      id: 'tkt-1',
      organizationId: roomP301.organizationId,
      roomId: roomP301.id,
      roomCode: 'P.301',
      buildingName: 'NESTRA House D2',
      reporterUserId: 'usr-pm-1',
      reporterName: 'Võ Thị Ngọc Hân',
      title: 'Vệ sinh điều hòa & kiểm tra đường ống thoát nước',
      category: 'Điều hòa',
      priority: 'Cao',
      description: 'Cần bảo dưỡng trước khi đón khách thuê mới vào tháng sau.',
      estimatedCost: 350000,
      status: 'IN_PROGRESS',
      createdAt: hoursAgoIso(nowMs, 72),
      updatedAt: hoursAgoIso(nowMs, 24),
    },
    {
      id: 'tkt-2',
      organizationId: roomP302.organizationId,
      roomId: roomP302.id,
      roomCode: 'P.302',
      buildingName: 'NESTRA House D2',
      contractId: ctrP302.id,
      reporterUserId: 'usr-tenant-1',
      reporterName: 'Trần Gia Huy',
      title: 'Bóng đèn ban công chập chờn',
      category: 'Điện',
      priority: 'Trung bình',
      description: 'Đèn ngoài ban công nhấp nháy vào buổi tối, nhờ kỹ thuật thay bóng mới.',
      estimatedCost: 120000,
      status: 'OPEN',
      createdAt: hoursAgoIso(nowMs, 18),
      updatedAt: hoursAgoIso(nowMs, 18),
    },
    {
      id: 'tkt-3',
      organizationId: roomP102.organizationId,
      roomId: roomP102.id,
      roomCode: 'P.102',
      buildingName: 'NESTRA House D2',
      contractId: ctrP102.id,
      reporterName: 'Phạm Hoàng Long',
      title: 'Vòi sen nhà vệ sinh hơi yếu',
      category: 'Nước',
      priority: 'Thấp',
      description: 'Đã thay đầu lọc sen, áp lực nước trở lại bình thường.',
      estimatedCost: 85000,
      actualCost: 80000,
      status: 'RESOLVED',
      createdAt: hoursAgoIso(nowMs, 120),
      updatedAt: hoursAgoIso(nowMs, 96),
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: 'ntf-1',
      recipientUserId: 'usr-seeker-1',
      organizationId: roomP101.organizationId,
      title: 'Lịch xem phòng đã được xác nhận',
      message: `Chủ nhà xác nhận lịch xem P.101 ngày ${slotDates[0]} (${defaultTimes[0]}).`,
      type: 'BOOKING',
      linkPath: '/lich-xem',
      read: false,
      createdAt: hoursAgoIso(nowMs, 6),
    },
    {
      id: 'ntf-2',
      recipientUserId: 'usr-tenant-1',
      organizationId: roomP302.organizationId,
      title: 'Hóa đơn kỳ 12/2026 đã phát hành',
      message: 'Hóa đơn phòng P.302 kỳ 12/2026 đã sẵn sàng. Vui lòng kiểm tra trước ngày 25/12.',
      type: 'INVOICE',
      linkPath: '/tenant',
      read: false,
      createdAt: hoursAgoIso(nowMs, 20),
    },
    {
      id: 'ntf-3',
      recipientUserId: 'usr-landlord-1',
      organizationId: 'org-nestra-saigon',
      title: '2 phòng trống cần xác nhận lại',
      message: 'Phòng P.103 (>72h) và P.401 (>7 ngày) cần xác nhận còn trống để giữ thứ hạng tìm kiếm.',
      type: 'SYSTEM',
      linkPath: '/host',
      read: false,
      createdAt: hoursAgoIso(nowMs, 5),
    },
    {
      id: 'ntf-4',
      recipientUserId: 'usr-landlord-1',
      organizationId: 'org-nestra-saigon',
      title: 'Yêu cầu bảo trì mới từ P.302',
      message: 'Trần Gia Huy báo bóng đèn ban công chập chờn.',
      type: 'MAINTENANCE',
      linkPath: '/host',
      read: false,
      createdAt: hoursAgoIso(nowMs, 18),
    },
    {
      id: 'ntf-5',
      recipientUserId: '*',
      title: 'Chào mừng đến với NESTRA V1.1',
      message: 'Hệ thống đang chạy ở Chế độ Demo với cơ sở dữ liệu thống nhất lưu cục bộ (IndexedDB).',
      type: 'SYSTEM',
      linkPath: '/huong-dan',
      read: true,
      createdAt: hoursAgoIso(nowMs, 48),
    },
  ];

  const roomStatusHistory: RoomStatusHistory[] = [
    {
      id: 'rsh-1',
      roomId: roomP101.id,
      organizationId: roomP101.organizationId,
      fromStatus: 'AVAILABLE',
      toStatus: 'AVAILABLE',
      reason: 'Xác nhận còn trống định kỳ',
      changedByUserId: 'usr-pm-1',
      changedAt: hoursAgoIso(nowMs, 2),
    },
    {
      id: 'rsh-2',
      roomId: roomP301.id,
      organizationId: roomP301.organizationId,
      fromStatus: 'AVAILABLE',
      toStatus: 'MAINTENANCE',
      reason: 'Bảo dưỡng điều hòa & đường ống trước khi cho thuê mới',
      changedByUserId: 'usr-pm-1',
      changedAt: hoursAgoIso(nowMs, 72),
    },
  ];

  const auditLogs: AuditLog[] = [
    {
      id: 'aud-1',
      actorUserId: 'usr-super',
      actorName: 'Super Admin NESTRA',
      action: 'SEED_INITIALIZED',
      entityType: 'SYSTEM',
      entityId: SEED_VERSION,
      summary: `Khởi tạo dữ liệu hạt giống NESTRA V1.1 (${organizations.length} tổ chức, ${buildings.length} tòa nhà, ${rooms.length} phòng, ${contracts.length} hợp đồng).`,
      createdAt: nowIso,
    },
  ];

  return {
    schemaVersion: SCHEMA_VERSION,
    seedVersion: SEED_VERSION,
    updatedAt: nowIso,
    organizations,
    users,
    buildings,
    floors,
    rooms,
    beds,
    listings,
    listingUnits,
    tenantProfiles,
    occupancies,
    contracts,
    viewingSlots,
    appointments,
    reservations: [],
    invoices,
    payments,
    paymentAllocations,
    depositLedger,
    meters,
    meterReadings,
    tickets,
    notifications,
    verifications,
    roomStatusHistory,
    auditLogs,
    alerts: [],
    savedListingIds: ['tm-101', 'tm-103'],
    compareListingIds: [],
    featureFlags: {
      ENABLE_AI: true,
      ENABLE_MAPS: true,
      ENABLE_PAYMENTS: true,
      ENABLE_VIDEO: true,
      ENABLE_ROOMMATE: true,
      ENABLE_SERVICES: true,
      ENABLE_DEMO_MODE: true,
    },
    brandSettings: {
      name: BRAND.name,
      taglineVi: BRAND.taglineVi,
      taglineEn: BRAND.taglineEn,
      supportEmail: BRAND.supportEmail,
      hotline: BRAND.hotline,
    },
    landmarks: DEFAULT_LANDMARKS,
    rentalCollections: DEFAULT_RENTAL_COLLECTIONS,
    userCollections: [],
    tourPlans: [],
    reviews: [],
    qaItems: [],
    listingReports: [],
    homepageConfig: DEFAULT_HOMEPAGE_CONFIG,
    searchSynonyms: DEFAULT_SEARCH_SYNONYMS,
    bookingPolicy: DEFAULT_BOOKING_POLICY,
    availabilityPolicy: DEFAULT_AVAILABILITY_POLICY,
    costDefaults: DEFAULT_COST_DEFAULTS,
    seoConfig: DEFAULT_SEO_CONFIG,
    recentSearches: [],
  };
}
