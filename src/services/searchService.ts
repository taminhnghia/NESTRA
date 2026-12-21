import type { AutoSearchAlert, AmenityKey, RentalCategory } from '../types/rental';
import type {
  Landmark,
  MapBounds,
  MarketplaceListingView,
  SearchFilter,
  SearchSortOption,
  UserCostProfile,
} from '../types/domain';
import { calculateListingTrueCost, DEFAULT_USER_COST_PROFILE, type TrueCostResult } from './costCalculatorService';
import { haversineDistanceKm } from './locationService';
import { estimateStraightLineCommute } from './commuteService';

/**
 * Default Vietnamese synonym & alias map (extendable from Admin Search Synonyms).
 */
export const DEFAULT_SEARCH_SYNONYMS: Record<string, string[]> = {
  tphcm: ['tp. ho chi minh', 'ho chi minh', 'tp hcm', 'hcm', 'sai gon', 'saigon', 'sg'],
  hcm: ['tp. ho chi minh', 'ho chi minh', 'sai gon', 'saigon'],
  'sai gon': ['tp. ho chi minh', 'ho chi minh', 'hcm', 'tphcm'],
  saigon: ['tp. ho chi minh', 'ho chi minh', 'hcm', 'tphcm'],
  'ha noi': ['hanoi', 'hn'],
  hn: ['ha noi', 'hanoi'],
  'da nang': ['danang', 'dn'],
  'can tho': ['cantho', 'ninh kieu', 'ct'],
  'hai phong': ['haiphong', 'hp', 'ngo quyen', 'le chan'],
  hue: ['thua thien hue', 'tp hue'],
  'go vap': ['quan go vap'],
  'binh thanh': ['quan binh thanh', 'd2', 'hang xanh'],
  'thu duc': ['tp thu duc', 'linh chieu', 'linh trung', 'quan 2', 'quan 9'],
  'phong tro': ['nha tro', 'tro', 'phong tro co gac', 'phong tro cao cap'],
  'can ho': ['studio', 'chung cu mini', 'can ho mini', 'can ho dich vu', 'duplex', 'penthouse'],
  'o ghep': ['ktx', 'ky tuc xa', 'sleepbox', 'share phong', 'co living', 'giuong tang'],
  'dh kinh te': ['ueh', 'dai hoc kinh te'],
  ueh: ['dh kinh te', 'dai hoc kinh te', 'nguyen tri phuong'],
  hutech: ['dh hutech', 'dien bien phu', 'd2'],
  'bach khoa': ['hcmut', 'dh bach khoa', 'to hien thanh', 'ly thuong kiet'],
  metro: ['ga metro', 'tuyen metro', 'van thanh', 'thu duc'],
};

const normCache = new Map<string, string>();

export function normalizeSearchText(text: string): string {
  const cached = normCache.get(text);
  if (cached !== undefined) return cached;
  const value = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (normCache.size > 2000) normCache.clear();
  normCache.set(text, value);
  return value;
}

/**
 * Expands a normalized keyword using synonyms/aliases for accurate matching.
 */
export function expandSearchTerms(
  rawKeyword: string,
  synonyms: Record<string, string[]> = DEFAULT_SEARCH_SYNONYMS
): string[] {
  const base = normalizeSearchText(rawKeyword);
  if (!base) return [];
  const terms = new Set<string>([base]);

  for (const [key, aliases] of Object.entries(synonyms)) {
    const nKey = normalizeSearchText(key);
    if (base.includes(nKey)) {
      aliases.forEach((a) => terms.add(normalizeSearchText(a)));
    }
    for (const a of aliases) {
      const nAlias = normalizeSearchText(a);
      if (base === nAlias || base.includes(nAlias)) {
        terms.add(nKey);
      }
    }
  }
  return Array.from(terms).filter(Boolean);
}

/**
 * FIX 05 — Idempotent conversion from legacy AutoSearchAlert (maxPrice in millions VND)
 * into independent SearchFilter VND fields without losing lower-priced rooms!
 * Never double-converts if already >= 100,000 VND.
 */
export function normalizeLegacyPriceToVnd(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  // Values < 1000 are unambiguously legacy millions VND (e.g., 5 => 5,000,000; 3.5 => 3,500,000)
  if (value < 1000) {
    return Math.round(value * 1_000_000);
  }
  return Math.round(value);
}

export function convertLegacyAlertToSearchFilter(alert: AutoSearchAlert): SearchFilter {
  const maxRentVnd = normalizeLegacyPriceToVnd(alert.maxPrice);
  const filter: SearchFilter = {
    minRent: 0, // Always include lower-priced rooms (1.5M, 2M, 3M...)!
    maxRent: maxRentVnd > 0 ? maxRentVnd : undefined,
    provinceId: alert.city || undefined,
    legacyDistrict: alert.district || undefined,
    categoryIds: alert.category && alert.category !== 'all' ? [alert.category] : undefined,
    minArea: alert.minArea > 0 ? alert.minArea : undefined,
    moveInDate: alert.moveInDate || undefined,
  };
  return filter;
}

export interface SearchResultItem {
  listing: MarketplaceListingView;
  cost: TrueCostResult;
  distanceKm: number | null;
  costStatus: 'complete' | 'incomplete';
  budgetStatus: 'in_budget' | 'over_budget' | 'needs_confirmation';
}

export interface SearchExecutionOutput {
  items: SearchResultItem[];
  completeItems: SearchResultItem[];
  needsConfirmationItems: SearchResultItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export function executeMarketplaceSearch(
  listings: MarketplaceListingView[],
  filter: SearchFilter,
  options: {
    costProfile?: UserCostProfile;
    landmarks?: Landmark[];
    synonyms?: Record<string, string[]>;
  } = {}
): SearchExecutionOutput {
  const costProfile = options.costProfile || {
    ...DEFAULT_USER_COST_PROFILE,
    occupants: filter.occupants || DEFAULT_USER_COST_PROFILE.occupants,
    vehicles: filter.vehicles ?? DEFAULT_USER_COST_PROFILE.motorbikes,
    motorbikes: filter.vehicles ?? DEFAULT_USER_COST_PROFILE.motorbikes,
  };
  const landmarks = options.landmarks || [];
  const synonyms = options.synonyms || DEFAULT_SEARCH_SYNONYMS;

  // Reference point for distance: explicit lat/lng or landmark
  let refLat = filter.latitude;
  let refLng = filter.longitude;
  if ((refLat === undefined || refLng === undefined) && filter.landmarkId) {
    const lm = landmarks.find((l) => l.id === filter.landmarkId);
    if (lm && typeof lm.latitude === 'number' && typeof lm.longitude === 'number') {
      refLat = lm.latitude;
      refLng = lm.longitude;
    }
  }

  const expandedTerms = filter.keyword ? expandSearchTerms(filter.keyword, synonyms) : [];

  const matched: SearchResultItem[] = [];
  const needsConfirmation: SearchResultItem[] = [];

  for (const listing of listings) {
    const room = listing.room;

    // 1. Category & granular propertyType filter
    if (filter.categoryIds && filter.categoryIds.length > 0) {
      if (!filter.categoryIds.includes(listing.category)) continue;
    }
    if (filter.propertyTypes && filter.propertyTypes.length > 0) {
      const pt = listing.propertyType || room.propertyType || listing.category;
      if (!filter.propertyTypes.includes(pt as typeof filter.propertyTypes[number])) continue;
    }

    // 2. Location filters
    if (filter.provinceId) {
      const targetProv = normalizeSearchText(filter.provinceId);
      const listingCity = normalizeSearchText(listing.city);
      const expandedProv = expandSearchTerms(filter.provinceId, synonyms);
      if (!listingCity.includes(targetProv) && !expandedProv.some((t) => listingCity.includes(t))) {
        continue;
      }
    }
    if (filter.legacyDistrict) {
      if (!normalizeSearchText(listing.district).includes(normalizeSearchText(filter.legacyDistrict))) {
        continue;
      }
    }
    if (filter.wardId) {
      if (!normalizeSearchText(listing.ward).includes(normalizeSearchText(filter.wardId))) {
        continue;
      }
    }
    if (filter.street) {
      if (!normalizeSearchText(listing.address).includes(normalizeSearchText(filter.street))) {
        continue;
      }
    }

    // 3. Keyword + alias + accent-insensitive search
    if (expandedTerms.length > 0) {
      const haystack = normalizeSearchText(
        [
          listing.title,
          listing.address,
          listing.district,
          listing.ward,
          listing.city,
          listing.buildingName,
          listing.nearbyPlaces.join(' '),
          listing.description,
          listing.category.replace(/-/g, ' '),
        ].join(' ')
      );
      const anyTermMatched = expandedTerms.some((term) => haystack.includes(term));
      if (!anyTermMatched) continue;
    }

    // 4. Geo bounds (Map view)
    if (filter.bounds) {
      if (typeof listing.latitude !== 'number' || typeof listing.longitude !== 'number') {
        continue;
      }
      const b: MapBounds = filter.bounds;
      if (
        listing.latitude > b.north ||
        listing.latitude < b.south ||
        listing.longitude > b.east ||
        listing.longitude < b.west
      ) {
        continue;
      }
    }

    // 5. Distance & Commute (Haversine straight-line estimate — never fake when coordinates missing!)
    const distanceKm = haversineDistanceKm(refLat, refLng, listing.latitude, listing.longitude);
    if (filter.radiusKm && filter.radiusKm > 0 && refLat !== undefined && refLng !== undefined) {
      if (distanceKm === null || distanceKm > filter.radiusKm) continue;
    }
    if (filter.maxCommuteMinutes && filter.maxCommuteMinutes > 0 && refLat !== undefined && refLng !== undefined) {
      const est = estimateStraightLineCommute(refLat, refLng, listing.latitude, listing.longitude, filter.commuteMode || 'MOTORBIKE');
      if (!est || est.durationMinutes > filter.maxCommuteMinutes) continue;
    }

    // 6. Availability & Verification flags
    if (filter.verifiedOnly && !listing.verified) continue;
    if (filter.videoOnly && !listing.hasVideoReview) continue;
    if (filter.availableOnly && listing.roomStatus !== 'AVAILABLE') continue;
    if (filter.recentlyConfirmed && (listing.isAgeing || listing.hoursSinceConfirmed > 72)) continue;

    // 7. Area / Capacity / Deposit / Term
    if (filter.minArea !== undefined && filter.minArea > 0 && listing.area < filter.minArea) continue;
    if (filter.maxArea !== undefined && filter.maxArea > 0 && listing.area > filter.maxArea) continue;
    if (filter.occupants !== undefined && filter.occupants > listing.maxOccupants) continue;
    if (filter.bedrooms !== undefined && (room.bedrooms ?? 1) < filter.bedrooms) continue;
    if (filter.bathrooms !== undefined && (room.bathrooms ?? 1) < filter.bathrooms) continue;
    if (filter.maximumDeposit !== undefined && listing.deposit > filter.maximumDeposit) continue;
    if (filter.zeroDeposit && listing.deposit > 0) continue;
    if (filter.lowDepositOnly && listing.deposit > listing.price) continue;
    if (
      filter.minimumRentalTerm !== undefined &&
      room.minimumRentalTermMonths !== undefined &&
      room.minimumRentalTermMonths > filter.minimumRentalTerm
    ) {
      continue;
    }

    // 8. Living attributes & Amenities
    if (filter.petAllowed && !room.petAllowed) continue;
    if (filter.cookingAllowed && !room.cookingAllowed) continue;
    if (filter.privateBathroom && room.privateBathroom === false) continue;
    if (filter.window && !room.hasWindow) continue;
    if (filter.evCharging && !room.evCharging) continue;
    if (filter.freeHours && !listing.amenities.includes('gio-tu-do')) continue;
    if (filter.noLandlordLivingTogether && !listing.amenities.includes('khong-chung-chu')) continue;
    if (filter.balcony && !listing.amenities.includes('ban-cong')) continue;
    if (filter.parking && !listing.amenities.includes('cho-de-xe')) continue;
    if (filter.elevator && !listing.amenities.includes('thang-may')) continue;
    if (filter.furnished && !listing.amenities.includes('full-noi-that') && !room.isFurnished) continue;
    if (filter.airConditioner && !listing.amenities.includes('dieu-hoa')) continue;
    if (filter.hasMezzanine && !listing.amenities.includes('gac-lung') && !room.hasMezzanine) continue;
    if (filter.hasPrivateKitchen && !room.hasPrivateKitchen) continue;
    if (filter.hasNaturalLight && !room.hasNaturalLight && !room.hasWindow) continue;

    if (
      filter.requiredAmenities &&
      filter.requiredAmenities.length > 0 &&
      !filter.requiredAmenities.every((a) => listing.amenities.includes(a))
    ) {
      continue;
    }
    if (
      filter.excludedAmenities &&
      filter.excludedAmenities.length > 0 &&
      filter.excludedAmenities.some((a) => listing.amenities.includes(a))
    ) {
      continue;
    }

    // 9. Independent Rent Range (FIX 05 — exact boundaries, minRent=0 supported!)
    const minRent = filter.minRent ?? 0;
    if (listing.price < minRent) continue;
    if (filter.maxRent !== undefined && filter.maxRent > 0 && listing.price > filter.maxRent) continue;

    // 10. True Cost Filter (reusing single costCalculatorService formula)
    const cost = calculateListingTrueCost(listing, costProfile);
    const hasIncomplete = cost.unknownCount > 0;
    const isTotalCostFiltered =
      filter.minTotalMonthlyCost !== undefined ||
      filter.maxTotalMonthlyCost !== undefined ||
      filter.maxCostPerPerson !== undefined ||
      filter.maxMoveInCost !== undefined;

    if (filter.onlyCompleteCostInfo && hasIncomplete) {
      continue;
    }

    if (isTotalCostFiltered) {
      if (hasIncomplete) {
        // Unknown fees are NEVER treated as 0 and NOT claimed to be within budget!
        needsConfirmation.push({
          listing,
          cost,
          distanceKm,
          costStatus: 'incomplete',
          budgetStatus: 'needs_confirmation',
        });
        continue;
      }
      if (
        filter.minTotalMonthlyCost !== undefined &&
        cost.monthlyEstimatedTotal < filter.minTotalMonthlyCost
      ) {
        continue;
      }
      if (
        filter.maxTotalMonthlyCost !== undefined &&
        filter.maxTotalMonthlyCost > 0 &&
        cost.monthlyEstimatedTotal > filter.maxTotalMonthlyCost
      ) {
        continue;
      }
      if (
        filter.maxCostPerPerson !== undefined &&
        filter.maxCostPerPerson > 0 &&
        cost.costPerPerson > filter.maxCostPerPerson
      ) {
        continue;
      }
      if (
        filter.maxMoveInCost !== undefined &&
        filter.maxMoveInCost > 0 &&
        cost.initialMoveInCost > filter.maxMoveInCost
      ) {
        continue;
      }
    }

    matched.push({
      listing,
      cost,
      distanceKm,
      costStatus: hasIncomplete ? 'incomplete' : 'complete',
      budgetStatus: 'in_budget',
    });
  }

  const sortBy: SearchSortOption = filter.sortBy || 'newest';
  const sorter = (a: SearchResultItem, b: SearchResultItem) => {
    switch (sortBy) {
      case 'price-asc':
        return a.listing.price - b.listing.price;
      case 'price-desc':
        return b.listing.price - a.listing.price;
      case 'total-cost-asc':
        return a.cost.monthlyEstimatedTotal - b.cost.monthlyEstimatedTotal;
      case 'area-desc':
        return b.listing.area - a.listing.area;
      case 'distance-asc': {
        if (a.distanceKm === null && b.distanceKm === null) return 0;
        if (a.distanceKm === null) return 1;
        if (b.distanceKm === null) return -1;
        return a.distanceKm - b.distanceKm;
      }
      case 'confirmed':
        return a.listing.hoursSinceConfirmed - b.listing.hoursSinceConfirmed;
      case 'relevance':
      case 'newest':
      default: {
        if (a.listing.isAgeing !== b.listing.isAgeing) return a.listing.isAgeing ? 1 : -1;
        if (a.listing.verified !== b.listing.verified) return a.listing.verified ? -1 : 1;
        return a.listing.postedHoursAgo - b.listing.postedHoursAgo;
      }
    }
  };

  matched.sort(sorter);
  needsConfirmation.sort(sorter);

  const pageSize = Math.max(1, filter.pageSize || 24);
  const page = Math.max(1, filter.page || 1);
  const totalCount = matched.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const start = (page - 1) * pageSize;

  return {
    items: matched.slice(start, start + pageSize),
    completeItems: matched,
    needsConfirmationItems: needsConfirmation,
    totalCount,
    page: Math.min(page, totalPages),
    pageSize,
    totalPages,
  };
}

/**
 * URL State Synchronization round-trip helpers
 */
export function serializeSearchFilterToParams(filter: SearchFilter): string {
  const p = new URLSearchParams();
  if (filter.keyword) p.set('q', filter.keyword);
  if (filter.categoryIds?.length) p.set('cat', filter.categoryIds.join(','));
  if (filter.provinceId) p.set('city', filter.provinceId);
  if (filter.legacyDistrict) p.set('district', filter.legacyDistrict);
  if (filter.landmarkId) p.set('landmark', filter.landmarkId);
  if (filter.radiusKm) p.set('radius', String(filter.radiusKm));
  if (filter.budgetMode && filter.budgetMode !== 'rent') p.set('bmode', filter.budgetMode);
  if (filter.minRent !== undefined && filter.minRent > 0) p.set('minRent', String(filter.minRent));
  if (filter.maxRent !== undefined && filter.maxRent > 0) p.set('maxRent', String(filter.maxRent));
  if (filter.maxTotalMonthlyCost !== undefined && filter.maxTotalMonthlyCost > 0) {
    p.set('maxTotal', String(filter.maxTotalMonthlyCost));
  }
  if (filter.maxCostPerPerson !== undefined && filter.maxCostPerPerson > 0) {
    p.set('maxPerPerson', String(filter.maxCostPerPerson));
  }
  if (filter.onlyCompleteCostInfo) p.set('completeCost', '1');
  if (filter.minArea && filter.minArea > 0) p.set('minArea', String(filter.minArea));
  if (filter.maxArea && filter.maxArea > 0) p.set('maxArea', String(filter.maxArea));
  if (filter.occupants && filter.occupants > 1) p.set('occ', String(filter.occupants));
  if (filter.requiredAmenities?.length) p.set('am', filter.requiredAmenities.join(','));
  if (filter.verifiedOnly) p.set('verified', '1');
  if (filter.videoOnly) p.set('video', '1');
  if (filter.petAllowed) p.set('pet', '1');
  if (filter.balcony) p.set('balcony', '1');
  if (filter.evCharging) p.set('ev', '1');
  if (filter.propertyTypes?.length) p.set('pt', filter.propertyTypes.join(','));
  if (filter.hasMezzanine) p.set('mez', '1');
  if (filter.hasPrivateKitchen) p.set('kitchen', '1');
  if (filter.hasNaturalLight) p.set('light', '1');
  if (filter.maxMoveInCost && filter.maxMoveInCost > 0) p.set('maxMoveIn', String(filter.maxMoveInCost));
  if (filter.maxCommuteMinutes && filter.maxCommuteMinutes > 0) p.set('maxMin', String(filter.maxCommuteMinutes));
  if (filter.commuteMode) p.set('mode', filter.commuteMode);
  if (filter.sortBy && filter.sortBy !== 'newest') p.set('sort', filter.sortBy);
  // Privacy rule (§3.2): NEVER serialize raw latitude/longitude into shareable URLs!
  return p.toString();
}

export function parseSearchFilterFromParams(searchStr: string): SearchFilter {
  const clean = searchStr.startsWith('?') ? searchStr.slice(1) : searchStr;
  const p = new URLSearchParams(clean);
  const f: SearchFilter = {};

  const num = (key: string) => {
    const v = p.get(key);
    if (!v) return undefined;
    const n = Number(v);
    return Number.isFinite(n) ? n : undefined;
  };

  if (p.get('q')) f.keyword = p.get('q')!;
  if (p.get('cat')) f.categoryIds = p.get('cat')!.split(',').filter(Boolean) as Exclude<RentalCategory, 'all'>[];
  if (p.get('city')) f.provinceId = p.get('city')!;
  if (p.get('district')) f.legacyDistrict = p.get('district')!;
  if (p.get('landmark')) f.landmarkId = p.get('landmark')!;
  f.radiusKm = num('radius');
  const bmode = p.get('bmode');
  if (bmode === 'rent' || bmode === 'total_monthly' || bmode === 'per_person') f.budgetMode = bmode;
  f.minRent = num('minRent');
  f.maxRent = num('maxRent');
  f.maxTotalMonthlyCost = num('maxTotal');
  f.maxCostPerPerson = num('maxPerPerson');
  if (p.get('completeCost') === '1') f.onlyCompleteCostInfo = true;
  f.minArea = num('minArea');
  f.maxArea = num('maxArea');
  f.occupants = num('occ');
  if (p.get('am')) f.requiredAmenities = p.get('am')!.split(',').filter(Boolean) as AmenityKey[];
  if (p.get('verified') === '1') f.verifiedOnly = true;
  if (p.get('video') === '1') f.videoOnly = true;
  if (p.get('pet') === '1') f.petAllowed = true;
  if (p.get('balcony') === '1') f.balcony = true;
  if (p.get('ev') === '1') f.evCharging = true;
  if (p.get('pt')) f.propertyTypes = p.get('pt')!.split(',').filter(Boolean) as import('../types/v14').PropertyTypeKey[];
  if (p.get('mez') === '1') f.hasMezzanine = true;
  if (p.get('kitchen') === '1') f.hasPrivateKitchen = true;
  if (p.get('light') === '1') f.hasNaturalLight = true;
  f.maxMoveInCost = num('maxMoveIn');
  f.maxCommuteMinutes = num('maxMin');
  const cm = p.get('mode');
  if (cm === 'WALK' || cm === 'BICYCLE' || cm === 'MOTORBIKE' || cm === 'CAR' || cm === 'TRANSIT') f.commuteMode = cm;
  const sort = p.get('sort') as SearchSortOption | null;
  if (sort) f.sortBy = sort;

  return f;
}
