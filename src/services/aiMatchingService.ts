import type { AmenityKey, RentalCategory } from '../types/rental';
import type { Landmark, MarketplaceListingView, VerifiedReview } from '../types/domain';
import { calculateListingTrueCost, DEFAULT_USER_COST_PROFILE, type TrueCostResult } from './costCalculatorService';
import { haversineDistanceKm, searchLandmarks } from './locationService';
import { normalizeSearchText } from './searchService';

export interface SmartPreferenceProfile {
  rawQuery: string;
  city?: string;
  category?: Exclude<RentalCategory, 'all'>;
  landmarkId?: string;
  landmarkName?: string;
  maxRent?: number; // VND
  maxTotalMonthlyCost?: number; // VND
  occupants?: number;
  depositLimit?: number;
  moveInDate?: string;
  requiredAmenities: AmenityKey[];
  optionalAmenities: AmenityKey[];
  petRequired?: boolean;
  windowRequired?: boolean;
  parkingRequired?: boolean;
  cookingRequired?: boolean;
  evRequired?: boolean;
  freeHoursPreferred?: boolean;
  noLandlordPreferred?: boolean;
}

export interface AIMatchingWeights {
  budget: number; // 25%
  location: number; // 20%
  amenities: number; // 15%
  verification: number; // 15%
  livingConditions: number; // 10%
  neighborhood: number; // 10%
  verifiedReviews: number; // 5%
}

export const DEFAULT_AI_WEIGHTS: AIMatchingWeights = {
  budget: 25,
  location: 20,
  amenities: 15,
  verification: 15,
  livingConditions: 10,
  neighborhood: 10,
  verifiedReviews: 5,
};

export interface AIRecommendation {
  listing: MarketplaceListingView;
  matchScore: number; // 0..100
  dataCompleteness: number; // 0..100 confidence reflecting how many weighted fields actually had data
  hardConstraintPassed: boolean;
  hardConstraintViolations: string[];
  matchedReasons: string[];
  mismatchedReasons: string[];
  itemsToConfirm: string[];
  cost: TrueCostResult;
  distanceKm: number | null;
}

export interface AIProvider {
  readonly name: string;
  readonly isConfigured: boolean;
  parsePrompt(query: string, landmarks: Landmark[]): Promise<SmartPreferenceProfile>;
}

/**
 * Rule-based local Vietnamese NLP parser (never leaks any API key to frontend).
 */
export function parseSmartPreferenceQuery(
  rawQuery: string,
  landmarks: Landmark[] = []
): SmartPreferenceProfile {
  const norm = normalizeSearchText(rawQuery);
  const profile: SmartPreferenceProfile = {
    rawQuery,
    requiredAmenities: [],
    optionalAmenities: [],
  };

  // City detection
  if (/(\bhcm\b|tphcm|ho chi minh|sai gon|saigon|thu duc|binh thanh|quan 10|quan 7|go vap)/.test(norm)) {
    profile.city = 'TP. Hồ Chí Minh';
  } else if (/(ha noi|hanoi|cau giay|dong da|duy tan|lang ha)/.test(norm)) {
    profile.city = 'Hà Nội';
  } else if (/(da nang|danang|my khe|son tra)/.test(norm)) {
    profile.city = 'Đà Nẵng';
  } else if (/(\bhue\b|an cuu|phu hoi)/.test(norm)) {
    profile.city = 'Thừa Thiên Huế';
  }

  // Category detection
  if (/(can ho|studio|ccmn|chung cu mini)/.test(norm)) profile.category = 'can-ho';
  else if (/(nha nguyen can|nguyen can|nha pho)/.test(norm)) profile.category = 'nha-nguyen-can';
  else if (/(o ghep|ktx|ky tuc xa|sleepbox)/.test(norm)) profile.category = 'o-ghep';
  else if (/(phong tro|nha tro)/.test(norm)) profile.category = 'phong-tro';

  // Landmark matching
  for (const lm of landmarks) {
    const candidates = [lm.name, ...lm.alternativeNames].map(normalizeSearchText);
    if (candidates.some((c) => c.length >= 3 && norm.includes(c))) {
      profile.landmarkId = lm.id;
      profile.landmarkName = lm.name;
      if (!profile.city) profile.city = lm.city;
      break;
    }
  }
  if (!profile.landmarkId && /\bueh\b|dh kinh te/.test(norm)) {
    const found = searchLandmarks(landmarks, 'UEH')[0];
    if (found) {
      profile.landmarkId = found.id;
      profile.landmarkName = found.name;
      if (!profile.city) profile.city = found.city;
    }
  }

  // Occupants
  const occMatch = norm.match(/(\d+)\s*(?:nguoi|ban|thanh vien)/) || norm.match(/(hai|ba|bon)\s*nguoi/);
  if (occMatch) {
    const wordMap: Record<string, number> = { hai: 2, ba: 3, bon: 4 };
    profile.occupants = wordMap[occMatch[1]] || Number(occMatch[1]) || 1;
  }

  // Budget (detect whether user asked for "tổng chi phí" vs base rent)
  const isTotalBudget = /(tong chi phi|tong cong|tat ca chi phi|tron goi|bao gom dien nuoc)/.test(norm);
  const priceMatch = norm.match(/(?:duoi|toi da|<=|khoang|tam)\s*(\d+(?:[.,]\d+)?)\s*(trieu|tr|m)\b/);
  if (priceMatch) {
    const val = Number(priceMatch[1].replace(',', '.'));
    if (Number.isFinite(val) && val > 0) {
      const vnd = Math.round(val * 1_000_000);
      if (isTotalBudget) profile.maxTotalMonthlyCost = vnd;
      else profile.maxRent = vnd;
    }
  }

  // Hard amenities & living requirements
  if (/(may lanh|dieu hoa)/.test(norm)) profile.requiredAmenities.push('dieu-hoa');
  if (/(gac lung|gac)/.test(norm)) profile.requiredAmenities.push('gac-lung');
  if (/(ban cong)/.test(norm)) profile.requiredAmenities.push('ban-cong');
  if (/(thang may)/.test(norm)) profile.requiredAmenities.push('thang-may');
  if (/(full noi that|day du noi that)/.test(norm)) profile.requiredAmenities.push('full-noi-that');
  if (/(may giat)/.test(norm)) profile.requiredAmenities.push('may-giat');
  if (/(wifi|internet)/.test(norm)) profile.optionalAmenities.push('wifi');

  if (/(gio tu do|gio giac tu do)/.test(norm)) profile.freeHoursPreferred = true;
  if (/(khong chung chu)/.test(norm)) profile.noLandlordPreferred = true;
  if (/(thu cung|nuoi meo|nuoi cho|pet)/.test(norm)) profile.petRequired = true;
  if (/(cua so)/.test(norm)) profile.windowRequired = true;
  if (/(gui xe|de xe|cho de xe)/.test(norm)) profile.parkingRequired = true;
  if (/(nau an|bep rieng)/.test(norm)) profile.cookingRequired = true;
  if (/(xe dien|sac xe dien)/.test(norm)) profile.evRequired = true;

  return profile;
}

export function evaluateAIMatchingV2(
  listings: MarketplaceListingView[],
  profile: SmartPreferenceProfile,
  options: {
    weights?: AIMatchingWeights;
    landmarks?: Landmark[];
    reviews?: VerifiedReview[];
    includeNearMatches?: boolean;
  } = {}
): {
  exactMatches: AIRecommendation[];
  nearMatches: AIRecommendation[];
  excludedUnavailableCount: number;
} {
  const weights = options.weights || DEFAULT_AI_WEIGHTS;
  const landmarks = options.landmarks || [];
  const reviews = options.reviews || [];
  const targetLm = profile.landmarkId ? landmarks.find((l) => l.id === profile.landmarkId) : undefined;

  const exactMatches: AIRecommendation[] = [];
  const nearMatches: AIRecommendation[] = [];
  let excludedUnavailableCount = 0;

  for (const listing of listings) {
    const room = listing.room;

    // Always exclude unavailable rooms from AI recommendations!
    if (
      listing.roomStatus === 'OCCUPIED' ||
      listing.roomStatus === 'MAINTENANCE' ||
      listing.roomStatus === 'INACTIVE' ||
      listing.isStaleHidden
    ) {
      excludedUnavailableCount += 1;
      continue;
    }

    const occ = profile.occupants || DEFAULT_USER_COST_PROFILE.occupants;
    const cost = calculateListingTrueCost(listing, {
      ...DEFAULT_USER_COST_PROFILE,
      occupants: occ,
      motorbikes: occ >= 2 ? 2 : 1,
      vehicles: occ >= 2 ? 2 : 1,
      electricityKwh: occ >= 2 ? 120 : 90,
      waterM3: occ * 3,
      hasEV: profile.evRequired,
    });

    const distanceKm = targetLm
      ? haversineDistanceKm(targetLm.latitude, targetLm.longitude, listing.latitude, listing.longitude)
      : null;

    const hardViolations: string[] = [];
    const matchedReasons: string[] = [];
    const mismatchedReasons: string[] = [];
    const itemsToConfirm: string[] = [];

    if (cost.hasIncompleteInfo) {
      itemsToConfirm.push(`Cần xác nhận phí: ${cost.unknownFeeLabels.join(', ')}`);
    }

    // Hard constraints
    if (profile.city && normalizeSearchText(listing.city) !== normalizeSearchText(profile.city)) {
      hardViolations.push(`Khác thành phố (phòng tại ${listing.city})`);
    }
    if (profile.category && listing.category !== profile.category) {
      hardViolations.push(`Khác loại hình yêu cầu`);
    }
    if (profile.occupants && listing.maxOccupants < profile.occupants) {
      hardViolations.push(`Tối đa chỉ ${listing.maxOccupants} người`);
    }
    if (profile.maxRent && listing.price > profile.maxRent) {
      hardViolations.push(`Giá thuê vượt ngân sách (${(listing.price / 1_000_000).toFixed(1)} tr)`);
    }
    if (profile.maxTotalMonthlyCost) {
      if (cost.hasIncompleteInfo) {
        itemsToConfirm.push('Chưa đủ thông tin phí để xác nhận nằm trong tổng ngân sách');
      } else if (cost.monthlyEstimatedTotal > profile.maxTotalMonthlyCost) {
        hardViolations.push(`Tổng chi phí dự kiến vượt ${(profile.maxTotalMonthlyCost / 1_000_000).toFixed(1)} tr`);
      }
    }
    for (const am of profile.requiredAmenities) {
      if (!listing.amenities.includes(am)) {
        hardViolations.push(`Thiếu tiện ích bắt buộc: ${am}`);
      }
    }
    if (profile.petRequired && !room.petAllowed) {
      hardViolations.push('Chưa hỗ trợ nuôi thú cưng');
    }
    if (profile.windowRequired && room.hasWindow === false) {
      hardViolations.push('Chưa xác nhận có cửa sổ');
    } else if (profile.windowRequired && room.hasWindow === undefined) {
      itemsToConfirm.push('Cần hỏi chủ nhà về cửa sổ đón sáng');
    }
    if (profile.evRequired && !room.evCharging) {
      hardViolations.push('Chưa hỗ trợ sạc xe điện');
    }

    // Compute weighted score ONLY over dimensions that actually have known data!
    let earnedWeight = 0;
    let totalActiveWeight = 0;
    const totalPossibleWeight =
      weights.budget +
      weights.location +
      weights.amenities +
      weights.verification +
      weights.livingConditions +
      weights.neighborhood +
      weights.verifiedReviews;

    // 1. Budget (25%)
    totalActiveWeight += weights.budget;
    if (profile.maxTotalMonthlyCost) {
      if (!cost.hasIncompleteInfo && cost.monthlyEstimatedTotal <= profile.maxTotalMonthlyCost) {
        earnedWeight += weights.budget;
        matchedReasons.push('Tổng chi phí nằm trong ngân sách');
      } else if (!cost.hasIncompleteInfo) {
        const ratio = Math.max(0, 1 - (cost.monthlyEstimatedTotal - profile.maxTotalMonthlyCost) / profile.maxTotalMonthlyCost);
        earnedWeight += weights.budget * ratio * 0.6;
        mismatchedReasons.push('Tổng chi phí cao hơn mục tiêu');
      }
    } else if (profile.maxRent) {
      if (listing.price <= profile.maxRent) {
        earnedWeight += weights.budget;
        matchedReasons.push('Giá thuê nằm trong ngân sách');
      } else {
        const ratio = Math.max(0, 1 - (listing.price - profile.maxRent) / profile.maxRent);
        earnedWeight += weights.budget * ratio * 0.6;
        mismatchedReasons.push('Giá thuê vượt nhẹ ngân sách');
      }
    } else {
      earnedWeight += weights.budget * 0.75;
    }

    // 2. Location (20%) — do NOT score missing coordinates as known!
    if (distanceKm !== null) {
      totalActiveWeight += weights.location;
      const locScore = distanceKm <= 1.5 ? 1 : distanceKm <= 3 ? 0.85 : distanceKm <= 5 ? 0.65 : distanceKm <= 8 ? 0.4 : 0.2;
      earnedWeight += weights.location * locScore;
      if (distanceKm <= 3) matchedReasons.push(`Cách ${profile.landmarkName || 'điểm đến'} ~${distanceKm.toFixed(1)} km (đường chim bay)`);
      else mismatchedReasons.push(`Cách điểm đến ~${distanceKm.toFixed(1)} km`);
    } else if (profile.city && normalizeSearchText(listing.city) === normalizeSearchText(profile.city)) {
      totalActiveWeight += weights.location * 0.5;
      earnedWeight += weights.location * 0.45;
      matchedReasons.push(`Đúng khu vực ${listing.city}`);
    }

    // 3. Amenities (15%)
    const requestedAms = [...profile.requiredAmenities, ...profile.optionalAmenities];
    if (requestedAms.length > 0) {
      totalActiveWeight += weights.amenities;
      const hit = requestedAms.filter((a) => listing.amenities.includes(a)).length;
      earnedWeight += weights.amenities * (hit / requestedAms.length);
      if (hit === requestedAms.length) matchedReasons.push('Đủ tiện nghi bạn yêu cầu');
      else mismatchedReasons.push(`Đạt ${hit}/${requestedAms.length} tiện nghi mong muốn`);
    } else {
      totalActiveWeight += weights.amenities;
      earnedWeight += weights.amenities * Math.min(1, listing.amenities.length / 6);
    }

    // 4. Verification (15%)
    totalActiveWeight += weights.verification;
    if (listing.verified) {
      earnedWeight += weights.verification;
      matchedReasons.push('Đã xác thực NESTRA Verify');
    } else {
      itemsToConfirm.push('Tin chưa có nhãn NESTRA Verify');
    }

    // 5. Living conditions (10%)
    totalActiveWeight += weights.livingConditions;
    let livScore = 0.5;
    if (profile.freeHoursPreferred && listing.amenities.includes('gio-tu-do')) livScore += 0.25;
    if (profile.noLandlordPreferred && listing.amenities.includes('khong-chung-chu')) livScore += 0.25;
    if (profile.petRequired && room.petAllowed) {
      livScore = 1;
      matchedReasons.push('Cho phép nuôi thú cưng');
    }
    earnedWeight += weights.livingConditions * Math.min(1, livScore);

    // 6. Neighborhood (10%)
    if (listing.nearbyPlaces.length > 0) {
      totalActiveWeight += weights.neighborhood;
      earnedWeight += weights.neighborhood * Math.min(1, listing.nearbyPlaces.length / 3);
    }

    // 7. Verified reviews (5%) — ONLY scored if real verified reviews exist!
    const listingReviews = reviews.filter((r) => r.listingId === listing.id && r.status !== 'HIDDEN');
    if (listingReviews.length > 0) {
      totalActiveWeight += weights.verifiedReviews;
      const avg = listingReviews.reduce((s, r) => s + r.ratings.overall, 0) / listingReviews.length;
      earnedWeight += weights.verifiedReviews * (avg / 5);
      matchedReasons.push(`Đánh giá xác thực ${avg.toFixed(1)}/5 (${listingReviews.length})`);
    }

    const matchScore = totalActiveWeight > 0 ? Math.round((earnedWeight / totalActiveWeight) * 100) : 0;
    const dataCompleteness = totalPossibleWeight > 0 ? Math.round((totalActiveWeight / totalPossibleWeight) * 100) : 0;

    const rec: AIRecommendation = {
      listing,
      matchScore,
      dataCompleteness,
      hardConstraintPassed: hardViolations.length === 0,
      hardConstraintViolations: hardViolations,
      matchedReasons,
      mismatchedReasons,
      itemsToConfirm,
      cost,
      distanceKm,
    };

    if (hardViolations.length === 0) exactMatches.push(rec);
    else if (options.includeNearMatches !== false) nearMatches.push(rec);
  }

  exactMatches.sort((a, b) => b.matchScore - a.matchScore);
  nearMatches.sort((a, b) => b.matchScore - a.matchScore);

  return { exactMatches, nearMatches, excludedUnavailableCount };
}
