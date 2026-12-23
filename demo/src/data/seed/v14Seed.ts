import type { AmenityKey, RentalCategory } from '../../types/rental';
import type {
  Appointment,
  Listing,
  ListingUnit,
  LivingServiceCategoryKey,
  LivingServiceProvider,
  PropertyBuilding,
  PropertyTypeKey,
  RentalRequest,
  Room,
  RoommateProfile,
  UnifiedDatabaseState,
  VerificationEvidenceRecord,
} from '../../types/domain';
import { LIVING_SERVICE_CATEGORIES, PROPERTY_TYPES } from '../../types/v14';
import { toSlug } from '../../utils/slug';

/**
 * Deterministic PRNG (Mulberry32) so Demo data is 100% reproducible on every refresh.
 * NEVER uses Math.random().
 */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface CityBlueprint {
  city: string;
  districts: { name: string; ward: string; street: string; lat: number; lng: number }[];
  nearby: string[];
}

const CITY_BLUEPRINTS: CityBlueprint[] = [
  {
    city: 'TP. Hồ Chí Minh',
    districts: [
      { name: 'Quận 10', ward: 'Phường 12', street: 'Sư Vạn Hạnh', lat: 10.7702, lng: 106.6675 },
      { name: 'Quận Bình Thạnh', ward: 'Phường 25', street: 'Điện Biên Phủ', lat: 10.8012, lng: 106.7125 },
      { name: 'TP. Thủ Đức', ward: 'Phường Linh Chiểu', street: 'Võ Văn Ngân', lat: 10.8505, lng: 106.7582 },
      { name: 'Quận 7', ward: 'Phường Tân Phong', street: 'Nguyễn Hữu Thọ', lat: 10.7351, lng: 106.7011 },
      { name: 'Quận Gò Vấp', ward: 'Phường 4', street: 'Nguyễn Văn Bảo', lat: 10.8229, lng: 106.6884 },
      { name: 'Quận Tân Bình', ward: 'Phường 15', street: 'Trường Chinh', lat: 10.8112, lng: 106.6311 },
    ],
    nearby: ['UEH', 'HUTECH', 'Ga Metro Văn Thánh', 'Bệnh viện 115', 'Chợ truyền thống'],
  },
  {
    city: 'Hà Nội',
    districts: [
      { name: 'Quận Cầu Giấy', ward: 'Dịch Vọng Hậu', street: 'Xuân Thủy', lat: 21.0368, lng: 105.7838 },
      { name: 'Quận Đống Đa', ward: 'Láng Thượng', street: 'Chùa Láng', lat: 21.0235, lng: 105.8042 },
      { name: 'Quận Hai Bà Trưng', ward: 'Bách Khoa', street: 'Tạ Quang Bửu', lat: 21.0046, lng: 105.8435 },
      { name: 'Quận Nam Từ Liêm', ward: 'Mỹ Đình 2', street: 'Nguyễn Hoàng', lat: 21.0315, lng: 105.7689 },
    ],
    nearby: ['ĐHQG Hà Nội', 'Cụm văn phòng Duy Tân', 'Ga Metro Cầu Giấy', 'Bến xe Mỹ Đình'],
  },
  {
    city: 'Đà Nẵng',
    districts: [
      { name: 'Quận Sơn Trà', ward: 'Phước Mỹ', street: 'Võ Nguyên Giáp', lat: 16.0598, lng: 108.2412 },
      { name: 'Quận Hải Châu', ward: 'Thạch Thang', street: 'Quang Trung', lat: 16.0742, lng: 108.2201 },
      { name: 'Quận Ngũ Hành Sơn', ward: 'Mỹ An', street: 'Ngũ Hành Sơn', lat: 16.0485, lng: 108.2409 },
    ],
    nearby: ['Biển Mỹ Khê', 'Cầu Rồng', 'ĐH Kinh tế Đà Nẵng', 'Siêu thị Lotte Mart'],
  },
  {
    city: 'Cần Thơ',
    districts: [
      { name: 'Quận Ninh Kiều', ward: 'Xuân Khánh', street: 'Đường 3/2', lat: 10.0312, lng: 105.7712 },
      { name: 'Quận Ninh Kiều', ward: 'An Khánh', street: 'Nguyễn Văn Cừ', lat: 10.0258, lng: 105.7582 },
      { name: 'Quận Cái Răng', ward: 'Hưng Phú', street: 'Võ Nguyên Giáp', lat: 10.0112, lng: 105.7895 },
    ],
    nearby: ['ĐH Cần Thơ', 'Bến Ninh Kiều', 'BV Đa khoa Trung ương', 'Vincom Xuân Khánh'],
  },
  {
    city: 'Hải Phòng',
    districts: [
      { name: 'Quận Lê Chân', ward: 'Kênh Dương', street: 'Lạch Tray', lat: 20.8371, lng: 106.6952 },
      { name: 'Quận Ngô Quyền', ward: 'Lạc Viên', street: 'Lê Hồng Phong', lat: 20.8548, lng: 106.7012 },
      { name: 'Quận Hải An', ward: 'Đằng Lâm', street: 'Văn Cao', lat: 20.8398, lng: 106.7115 },
    ],
    nearby: ['ĐH Hàng hải', 'Aeon Mall Hải Phòng', 'KCN Đình Vũ', 'Ga Hải Phòng'],
  },
];

const DEMO_IMAGES = [
  'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=900&q=75',
  'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=900&q=75',
  'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=900&q=75',
  'https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=900&q=75',
  'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=900&q=75',
  'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=900&q=75',
];

const AMENITY_POOL: AmenityKey[] = [
  'dieu-hoa',
  'gac-lung',
  'gio-tu-do',
  'khong-chung-chu',
  'may-giat',
  'cho-de-xe',
  'thang-may',
  'full-noi-that',
  'ban-cong',
  'wifi',
];

const DEMO_LANDLORD_NAMES = Array.from({ length: 30 }, (_, i) => {
  const family = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Đặng', 'Bùi'];
  const middle = ['Minh', 'Quốc', 'Thanh', 'Thị', 'Ngọc', 'Văn', 'Gia', 'Hữu', 'Khánh', 'Phương'];
  const first = ['An', 'Bình', 'Chi', 'Dũng', 'Hà', 'Khoa', 'Lan', 'Nam', 'Phúc', 'Vy'];
  return `${family[i % family.length]} ${middle[(i * 3) % middle.length]} ${first[(i * 7) % first.length]} (Demo #${i + 1})`;
});

const DEMO_BROKER_NAMES = Array.from({ length: 10 }, (_, i) => `Môi giới NESTRA Demo ${i + 1}`);

function pickAmenities(rng: () => number, count: number): AmenityKey[] {
  const set = new Set<AmenityKey>();
  let guard = 0;
  while (set.size < count && guard < 30) {
    set.add(AMENITY_POOL[Math.floor(rng() * AMENITY_POOL.length)]);
    guard++;
  }
  return Array.from(set);
}

/**
 * Lazy-loaded deterministic V1.4.0 Demo Seed Hydrator.
 * Non-destructive: NEVER deletes or overwrites existing user data or V1.1–V1.3 records.
 * Targets (§20):
 * - 120+ listings
 * - 300+ rooms/units
 * - 30 demo landlords
 * - 10 demo brokers
 * - 30 rental requests
 * - 20 roommate profiles
 * - 20 service providers
 * - 40 viewing appointments
 */
export function hydrateV14DemoData(
  base: UnifiedDatabaseState,
  nowIso: string = new Date().toISOString()
): UnifiedDatabaseState {
  // Idempotent guard — only skip when V1.4 seed markers already exist
  const hasV14Listings = base.listings.some((l) => l.id.startsWith('v14-lst-'));
  const hasV14Requests = (base.rentalRequests?.length || 0) >= 30;
  const hasV14Roommates = (base.roommateProfiles?.length || 0) >= 20;
  const hasV14Services = (base.livingServiceProviders?.length || 0) >= 20;
  if (hasV14Listings && hasV14Requests && hasV14Roommates && hasV14Services) {
    return base;
  }

  const rng = mulberry32(20261221);
  const primaryOrg = base.organizations[0]?.id || 'org-nestra-saigon';
  const nowMs = new Date(nowIso).getTime();

  const newBuildings: PropertyBuilding[] = [];
  const newRooms: Room[] = [];
  const newListings: Listing[] = [];
  const newListingUnits: ListingUnit[] = [];
  const newVerificationEvidence: VerificationEvidenceRecord[] = [];

  if (!hasV14Listings) {
    const targetListings = 120;
    for (let i = 0; i < targetListings; i++) {
      const cityBp = CITY_BLUEPRINTS[i % CITY_BLUEPRINTS.length];
      const dist = cityBp.districts[Math.floor(i / CITY_BLUEPRINTS.length) % cityBp.districts.length];
      const typeMeta = PROPERTY_TYPES[i % PROPERTY_TYPES.length];
      const category: Exclude<RentalCategory, 'all'> = typeMeta.legacyCategory;
      const landlordIdx = i % DEMO_LANDLORD_NAMES.length;
      const landlordName = DEMO_LANDLORD_NAMES[landlordIdx];
      const bldId = `v14-bld-${i + 1}`;
      const streetNo = 12 + ((i * 17) % 280);
      const lat = Math.round((dist.lat + (rng() - 0.5) * 0.025) * 10000) / 10000;
      const lng = Math.round((dist.lng + (rng() - 0.5) * 0.025) * 10000) / 10000;
      const buildingName = `NESTRA Demo ${dist.name.replace(/Quận |TP\. /g, '')} #${i + 1}`;

      newBuildings.push({
        id: bldId,
        organizationId: primaryOrg,
        landlordUserId: `usr-landlord-${(landlordIdx % 2) + 1}`,
        name: buildingName,
        slug: toSlug(`${buildingName}-${i + 1}`),
        city: cityBp.city,
        district: dist.name,
        ward: dist.ward,
        address: `${streetNo} ${dist.street}`,
        floors: typeMeta.defaultLeaseMode === 'WHOLE_PROPERTY' ? 2 : 3 + (i % 4),
        coverImage: DEMO_IMAGES[i % DEMO_IMAGES.length],
        nearbyPlaces: cityBp.nearby,
        createdAt: new Date(nowMs - ((i % 45) + 1) * 86_400_000).toISOString(),
        latitude: lat,
        longitude: lng,
        coordinatesVerified: i % 3 === 0,
        coordinatesSource: i % 3 === 0 ? 'VERIFIED' : 'DEMO_APPROXIMATE',
      });

      const basePriceMap: Record<Exclude<RentalCategory, 'all'>, number> = {
        'o-ghep': 1_600_000 + (i % 5) * 350_000,
        'phong-tro': 2_400_000 + (i % 7) * 450_000,
        'can-ho': 4_500_000 + (i % 8) * 900_000,
        'nha-nguyen-can': 8_500_000 + (i % 6) * 1_800_000,
      };
      const baseRent = Math.round(basePriceMap[category] / 100_000) * 100_000;
      const area =
        category === 'o-ghep'
          ? 14 + (i % 8)
          : category === 'phong-tro'
          ? 18 + (i % 14)
          : category === 'can-ho'
          ? 28 + (i % 26)
          : 55 + (i % 50);

      const amenities = pickAmenities(rng, 4 + (i % 4));
      if (typeMeta.key === 'phong-tro-co-gac' && !amenities.includes('gac-lung')) amenities.push('gac-lung');
      if (typeMeta.key === 'studio' || typeMeta.key === 'can-ho-dich-vu') {
        if (!amenities.includes('full-noi-that')) amenities.push('full-noi-that');
      }

      const roomsPerBuilding = i < 65 ? 3 : 2; // 65*3 + 55*2 = 305 rooms total!
      const listingId = `v14-lst-${i + 1}`;
      const isVerified = i % 2 === 0;
      const postedAgoHours = 4 + ((i * 7) % 120);
      const postedAt = new Date(nowMs - postedAgoHours * 3_600_000).toISOString();
      const confirmedAgoHours = i % 9 === 0 ? 96 : 2 + ((i * 3) % 48);
      const confirmedAt = new Date(nowMs - confirmedAgoHours * 3_600_000).toISOString();

      for (let r = 0; r < roomsPerBuilding; r++) {
        const roomId = `v14-rm-${i + 1}-${r + 1}`;
        const roomRent = baseRent + r * 200_000;
        const status: Room['status'] = r === 0 ? (i % 15 === 0 ? 'AVAILABLE_SOON' : 'AVAILABLE') : r % 3 === 0 ? 'OCCUPIED' : 'AVAILABLE';
        const roomObj: Room = {
          id: roomId,
          organizationId: primaryOrg,
          buildingId: bldId,
          floorId: `fl-${bldId}-${r + 1}`,
          floor: r + 1,
          code: `${r + 1}0${(i % 9) + 1}`,
          category,
          propertyType: typeMeta.key as PropertyTypeKey,
          leaseMode: typeMeta.defaultLeaseMode,
          area: area + r * 2,
          maxOccupants: category === 'o-ghep' ? 2 : category === 'nha-nguyen-can' ? 5 : 2 + (i % 2),
          baseRent: roomRent,
          depositAmount: i % 10 === 0 ? 0 : roomRent,
          status,
          lastConfirmedAt: confirmedAt,
          electricityRate: i % 8 === 0 ? 0 : 3500,
          electricityMode: i % 8 === 0 ? 'STATE_RATE' : 'PER_KWH',
          waterRate: i % 6 === 0 ? 18000 : 100000,
          waterMode: i % 6 === 0 ? 'PER_M3' : 'PER_PERSON',
          internetFee: i % 4 === 0 ? 0 : 100000,
          internetMode: i % 4 === 0 ? 'INCLUDED' : 'FLAT',
          parkingFee: i % 5 === 0 ? 0 : 100000,
          parkingMode: i % 5 === 0 ? 'INCLUDED' : 'FLAT',
          garbageFee: 30000,
          managementFee: category === 'can-ho' ? 150000 : 70000,
          amenities,
          prevElectricityReading: 1200 + i * 10,
          currElectricityReading: 1285 + i * 10,
          prevWaterReading: 120 + i,
          currWaterReading: 126 + i,
          updatedAt: postedAt,
          bedrooms: category === 'nha-nguyen-can' ? 2 + (i % 2) : 1,
          bathrooms: category === 'nha-nguyen-can' ? 2 : 1,
          petAllowed: i % 3 === 0,
          cookingAllowed: true,
          privateBathroom: typeMeta.defaultLeaseMode !== 'PER_BED',
          hasWindow: i % 5 !== 0,
          evCharging: i % 4 === 0,
          hasMezzanine: amenities.includes('gac-lung'),
          hasPrivateKitchen: typeMeta.supportsPrivateKitchen && i % 2 === 0,
          hasNaturalLight: i % 4 !== 0,
          hasElevator: amenities.includes('thang-may'),
          hasBalcony: amenities.includes('ban-cong'),
          isFurnished: amenities.includes('full-noi-that'),
          totalBeds: typeMeta.supportsBeds ? 4 : undefined,
          occupiedBeds: typeMeta.supportsBeds ? r % 2 : undefined,
          minimumRentalTermMonths: category === 'nha-nguyen-can' ? 12 : 6,
          depositPolicy: 'Hoàn cọc 100% khi báo trước 30 ngày và bàn giao nguyên trạng.',
        };
        newRooms.push(roomObj);

        if (r === 0 || (r === 1 && roomsPerBuilding >= 2 && i % 3 === 0)) {
          newListingUnits.push({
            id: `v14-lu-${i + 1}-${r + 1}`,
            listingId,
            roomId,
            isPrimary: r === 0,
          });
        }
      }

      const title = `${typeMeta.labelVi} ${dist.name} — ${area}m² gần ${cityBp.nearby[0]}`;
      newListings.push({
        id: listingId,
        slug: toSlug(`${typeMeta.labelVi}-${dist.name}-${cityBp.city}-${i + 1}`),
        organizationId: primaryOrg,
        buildingId: bldId,
        landlordUserId: `usr-landlord-${(landlordIdx % 2) + 1}`,
        title,
        category,
        images: [DEMO_IMAGES[i % DEMO_IMAGES.length], DEMO_IMAGES[(i + 2) % DEMO_IMAGES.length]],
        hasVideoReview: i % 4 === 0,
        videoDuration: i % 4 === 0 ? '01:25' : undefined,
        description: `[Dữ liệu mẫu V1.4] ${typeMeta.labelVi} sạch sẽ tại ${streetNo} ${dist.street}, ${dist.ward}, ${dist.name}, ${cityBp.city}. Gần ${cityBp.nearby.slice(0, 2).join(', ')}. Minh bạch chi phí điện nước và nội quy trước khi xem phòng.`,
        landlordName,
        landlordPhone: `0900 000 ${String(100 + landlordIdx).padStart(3, '0')}`,
        landlordRole: i % 4 === 0 ? DEMO_BROKER_NAMES[i % DEMO_BROKER_NAMES.length] : 'Chủ nhà (Demo)',
        landlordResponseRate: `${85 + (i % 15)}% phản hồi`,
        postedAt,
        verified: isVerified,
        status: 'PUBLISHED',
        isUserPosted: false,
      });

      if (isVerified) {
        newVerificationEvidence.push({
          id: `v14-ver-${i + 1}`,
          entityType: 'LISTING',
          entityId: listingId,
          type: i % 4 === 0 ? 'ACTUAL_PHOTOS' : 'LISTING_PRICE',
          status: 'VERIFIED',
          source: 'DEMO_SEED',
          verifiedByActorName: 'NESTRA Moderation (Demo)',
          verifiedAt: confirmedAt,
          expiresAt: new Date(nowMs + 30 * 86_400_000).toISOString(),
          note: 'Dữ liệu xác thực mẫu cho môi trường Demo V1.4.',
        });
      }
    }
  }

  // 30 deterministic Rental Requests
  const existingRequests = base.rentalRequests || [];
  const nextRequests: RentalRequest[] = [...existingRequests];
  if (!hasV14Requests) {
    for (let i = existingRequests.length; i < 30; i++) {
      const cityBp = CITY_BLUEPRINTS[i % CITY_BLUEPRINTS.length];
      const dist = cityBp.districts[i % cityBp.districts.length];
      const typeMeta = PROPERTY_TYPES[i % PROPERTY_TYPES.length];
      const budgetMax = (3 + (i % 6)) * 1_000_000;
      const budgetMin = Math.max(1_500_000, budgetMax - 1_200_000);
      nextRequests.push({
        id: `v14-req-${i + 1}`,
        authorUserId: `usr-demo-seeker-${i + 1}`,
        authorDisplayName: `Người tìm thuê Demo #${i + 1}`,
        phoneMasked: `090***${String(100 + i).slice(-3)}`,
        allowPhoneReveal: false,
        city: cityBp.city,
        district: dist.name,
        preferredPropertyTypes: [typeMeta.key],
        budgetMin,
        budgetMax,
        budgetMode: i % 2 === 0 ? 'total_monthly' : 'rent',
        occupants: 1 + (i % 3),
        moveInDate: new Date(nowMs + (3 + (i % 25)) * 86_400_000).toISOString().slice(0, 10),
        leaseTermMonths: i % 3 === 0 ? 12 : 6,
        requiredAmenities: pickAmenities(rng, 2),
        note: `[Nhu cầu mẫu V1.4] Tìm ${typeMeta.labelVi.toLowerCase()} khu vực ${dist.name}, ${cityBp.city}. Ưu tiên minh bạch điện nước và giờ giấc thoải mái.`,
        status: i % 5 === 0 ? 'HAS_PROPOSALS' : 'OPEN',
        proposals: [],
        createdAt: new Date(nowMs - (i + 1) * 7_200_000).toISOString(),
        updatedAt: new Date(nowMs - (i + 1) * 7_200_000).toISOString(),
        expiresAt: new Date(nowMs + 25 * 86_400_000).toISOString(),
        isDemo: true,
      });
    }
  }

  // 20 deterministic Roommate Profiles
  const existingRoommates = base.roommateProfiles || [];
  const nextRoommates: RoommateProfile[] = [...existingRoommates];
  if (!hasV14Roommates) {
    const schedules = ['EARLY_BIRD', 'NIGHT_OWL', 'FLEXIBLE'] as const;
    const cleanliness = ['VERY_TIDY', 'MODERATE', 'RELAXED'] as const;
    const noise = ['QUIET', 'MODERATE', 'LIVELY'] as const;
    const workModes = ['OFFICE', 'HYBRID', 'REMOTE', 'STUDENT'] as const;
    for (let i = existingRoommates.length; i < 20; i++) {
      const cityBp = CITY_BLUEPRINTS[i % CITY_BLUEPRINTS.length];
      const dist = cityBp.districts[i % cityBp.districts.length];
      nextRoommates.push({
        id: `v14-rmp-${i + 1}`,
        userId: `usr-demo-rm-${i + 1}`,
        displayName: `Bạn ở ghép Demo #${i + 1}`,
        type: i % 2 === 0 ? 'HAS_ROOM' : 'SEEKING_CO_RENTER',
        city: cityBp.city,
        district: dist.name,
        budgetPerPerson: (1_800_000 + (i % 5) * 450_000),
        moveInDate: new Date(nowMs + (5 + i) * 86_400_000).toISOString().slice(0, 10),
        occupationLabel: workModes[i % workModes.length] === 'STUDENT' ? 'Sinh viên năm cuối (Demo)' : 'Nhân viên văn phòng (Demo)',
        bio: `[Hồ sơ mẫu V1.4] Mong tìm bạn cùng phòng gọn gàng, tôn trọng không gian riêng tại ${dist.name}, ${cityBp.city}.`,
        roomCountShare: i % 2 === 0 ? 2 : 3,
        lifestyle: {
          schedule: schedules[i % schedules.length],
          cleanliness: cleanliness[i % cleanliness.length],
          noise: noise[i % noise.length],
          smoking: 'NO',
          pets: i % 3 === 0 ? 'OK_WITH_PETS' : 'NO',
          guests: 'OCCASIONAL',
          cooking: 'SOMETIMES',
          workMode: workModes[i % workModes.length],
        },
        hideContactUntilAccepted: true,
        savedByUserIds: [],
        blockedByUserIds: [],
        reportedCount: 0,
        active: true,
        createdAt: new Date(nowMs - (i + 1) * 14_400_000).toISOString(),
        isDemo: true,
      });
    }
  }

  // 20 deterministic Living Service Providers covering all 12 categories
  const existingProviders = base.livingServiceProviders || [];
  const nextProviders: LivingServiceProvider[] = [...existingProviders];
  if (!hasV14Services) {
    for (let i = existingProviders.length; i < 20; i++) {
      const catMeta = LIVING_SERVICE_CATEGORIES[i % LIVING_SERVICE_CATEGORIES.length];
      const cityBp = CITY_BLUEPRINTS[i % CITY_BLUEPRINTS.length];
      nextProviders.push({
        id: `v14-svc-${i + 1}`,
        name: `${catMeta.vi} — Đối tác Demo #${i + 1}`,
        category: catMeta.key as LivingServiceCategoryKey,
        cities: [cityBp.city],
        districts: cityBp.districts.slice(0, 3).map((d) => d.name),
        referencePriceMin: 120_000 + (i % 4) * 80_000,
        referencePriceMax: 380_000 + (i % 5) * 150_000,
        priceUnitVi: catMeta.key === 'moving' ? 'chuyến' : 'lần / gói',
        priceUnitEn: catMeta.key === 'moving' ? 'trip' : 'visit / pkg',
        phoneMasked: `1900***${String(10 + i).slice(-2)}`,
        verified: i % 2 === 0,
        responseTimeLabelVi: `Phản hồi ~${15 + (i % 4) * 10} phút (mẫu)`,
        responseTimeLabelEn: `Replies in ~${15 + (i % 4) * 10} min (demo)`,
        descriptionVi: `[Nhà cung cấp mẫu] ${catMeta.descVi} khu vực ${cityBp.city}. Đặt yêu cầu trực tiếp để nhận báo giá tham khảo.`,
        descriptionEn: `[Demo provider] ${catMeta.descEn} in ${cityBp.city}. Submit a request to receive a reference quote.`,
        isDemo: true,
      });
    }
  }

  // Ensure at least 40 viewing appointments across the demo DB
  const combinedListings = hasV14Listings ? base.listings : [...base.listings, ...newListings];
  const combinedRooms = hasV14Listings ? base.rooms : [...base.rooms, ...newRooms];
  const combinedUnits = hasV14Listings ? base.listingUnits : [...base.listingUnits, ...newListingUnits];
  const nextAppointments: Appointment[] = [...base.appointments];
  const slots = ['09:00 – 10:30', '10:30 – 12:00', '14:00 – 15:30', '16:00 – 17:30', '18:00 – 19:30'];
  let aptIdx = 0;
  while (nextAppointments.length < 40 && aptIdx < combinedListings.length) {
    const lst = combinedListings[combinedListings.length - 1 - aptIdx];
    const lu = combinedUnits.find((u) => u.listingId === lst.id);
    const rm = lu ? combinedRooms.find((r) => r.id === lu.roomId) : undefined;
    aptIdx += 1;
    if (!lst || !rm) continue;
    const futureDate = new Date(nowMs + ((aptIdx % 14) + 1) * 86_400_000).toISOString().slice(0, 10);
    nextAppointments.push({
      id: `v14-apt-${aptIdx}`,
      organizationId: lst.organizationId,
      listingId: lst.id,
      roomId: rm.id,
      buildingId: lst.buildingId,
      listingTitle: lst.title,
      visitorName: `Khách xem Demo #${aptIdx}`,
      visitorPhone: `0900 111 ${String(100 + aptIdx).slice(-3)}`,
      date: futureDate,
      timeSlot: slots[aptIdx % slots.length],
      note: 'Lịch hẹn mẫu V1.4.0',
      status: aptIdx % 4 === 0 ? 'CONFIRMED' : aptIdx % 7 === 0 ? 'COMPLETED' : 'PENDING',
      viewingType: aptIdx % 5 === 0 ? 'VIDEO' : 'IN_PERSON',
      createdAt: new Date(nowMs - aptIdx * 3_600_000).toISOString(),
      updatedAt: new Date(nowMs - aptIdx * 3_600_000).toISOString(),
    });
  }

  return {
    ...base,
    buildings: hasV14Listings ? base.buildings : [...base.buildings, ...newBuildings],
    rooms: combinedRooms,
    listings: combinedListings,
    listingUnits: combinedUnits,
    appointments: nextAppointments,
    rentalRequests: nextRequests,
    roommateProfiles: nextRoommates,
    livingServiceProviders: nextProviders,
    livingServiceRequests: base.livingServiceRequests || [],
    verificationEvidence: [...(base.verificationEvidence || []), ...newVerificationEvidence],
    seedVersion: '1.4.0',
  };
}
