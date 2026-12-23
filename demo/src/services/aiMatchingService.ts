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
  // Smart Search 2.0 (V3.1.0-beta.1)
  bedrooms?: number;
  minArea?: number;
  leaseDurationMonths?: number;
  parsedMoveInHint?: 'IMMEDIATE' | 'NEXT_MONTH' | 'THIS_MONTH' | 'FLEXIBLE';
  furnishedRequired?: boolean;
  mezzanineRequired?: boolean;
  familyMode?: boolean;
  carParkingRequired?: boolean;
  mandatoryFilters?: string[];
  preferredFilters?: string[];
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
  } else if (/(can tho|cantho|ninh kieu)/.test(norm)) {
    profile.city = 'Cần Thơ';
  } else if (/(hai phong|haiphong|ngo quyen|le chan)/.test(norm)) {
    profile.city = 'Hải Phòng';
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

  // Budget (detect "tổng chi phí" vs base rent, supports "3.5 triệu", "3tr5", "4000k", "3,5tr")
  const isTotalBudget = /(tong chi phi|tong cong|tat ca chi phi|tron goi|bao gom dien nuoc|thuc chi)/.test(norm);
  const shorthandTr = norm.match(/(?:duoi|toi da|<=|khoang|tam)?\s*(\d+)\s*tr\s*(\d)\b/);
  const priceMatch = norm.match(/(?:duoi|toi da|<=|khoang|tam)?\s*(\d+(?:[.,]\d+)?)\s*(trieu|tr|m|k|nghin)\b/);
  if (shorthandTr) {
    const val = Number(`${shorthandTr[1]}.${shorthandTr[2]}`);
    if (Number.isFinite(val) && val > 0) {
      const vnd = Math.round(val * 1_000_000);
      if (isTotalBudget) profile.maxTotalMonthlyCost = vnd;
      else profile.maxRent = vnd;
    }
  } else if (priceMatch) {
    const val = Number(priceMatch[1].replace(',', '.'));
    const unit = priceMatch[2];
    if (Number.isFinite(val) && val > 0) {
      const vnd = unit === 'k' || unit === 'nghin' ? Math.round(val * 1_000) : Math.round(val * 1_000_000);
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

  // Smart Search 2.0 (V3.1.0-beta.1) extended Vietnamese natural-language extraction
  const bedroomMatch = norm.match(/(\d+)\s*(?:pn|phong ngu|br|bedroom)/);
  if (bedroomMatch) {
    const n = Number(bedroomMatch[1]);
    if (Number.isFinite(n) && n >= 1 && n <= 10) profile.bedrooms = n;
  }

  const areaMatch = norm.match(/(?:tren|tu|>=|toi thieu)?\s*(\d{2,3})\s*(?:m2|met vuong|m\^2)/);
  if (areaMatch) {
    const a = Number(areaMatch[1]);
    if (Number.isFinite(a) && a >= 10 && a <= 500) profile.minArea = a;
  }

  const leaseMatch = norm.match(/(\d+)\s*thang/);
  if (leaseMatch && /(thue|hop dong|o)/.test(norm)) {
    const m = Number(leaseMatch[1]);
    if (Number.isFinite(m) && m >= 1 && m <= 60) profile.leaseDurationMonths = m;
  }

  if (/(o ngay|nhan phong ngay|don vao ngay|available now)/.test(norm)) {
    profile.parsedMoveInHint = 'IMMEDIATE';
  } else if (/(dau thang sau|thang sau|thang toi|next month)/.test(norm)) {
    profile.parsedMoveInHint = 'NEXT_MONTH';
  } else if (/(trong thang nay|thang nay|this month)/.test(norm)) {
    profile.parsedMoveInHint = 'THIS_MONTH';
  }

  if (/(full noi that|day du noi that|co noi that|furnished)/.test(norm)) {
    profile.furnishedRequired = true;
  }
  if (/(gac lung|co gac|gac cao)/.test(norm)) {
    profile.mezzanineRequired = true;
  }
  if (/(gia dinh|vo chong|co con nho|family)/.test(norm)) {
    profile.familyMode = true;
  }
  if (/(o to|oto|dau xe hoi|bai xe o to|cho dau xe o to|car)/.test(norm)) {
    profile.carParkingRequired = true;
  }

  const mandatory: string[] = [];
  const preferred: string[] = [];
  if (profile.city) mandatory.push(`Khu vực: ${profile.city}`);
  if (profile.category) mandatory.push(`Loại hình: ${profile.category}`);
  if (profile.maxRent) mandatory.push(`Giá thuê tối đa: ${profile.maxRent.toLocaleString('vi-VN')} đ`);
  if (profile.maxTotalMonthlyCost) mandatory.push(`Tổng chi phí tối đa: ${profile.maxTotalMonthlyCost.toLocaleString('vi-VN')} đ`);
  if (profile.bedrooms) mandatory.push(`${profile.bedrooms} phòng ngủ`);
  if (profile.petRequired) mandatory.push('Cho phép thú cưng');
  if (profile.carParkingRequired) mandatory.push('Chỗ đậu ô tô');
  if (profile.evRequired) mandatory.push('Sạc xe điện');
  if (profile.mezzanineRequired) mandatory.push('Có gác lửng');
  if (profile.furnishedRequired) mandatory.push('Đầy đủ nội thất');

  if (profile.landmarkName) preferred.push(`Gần ${profile.landmarkName}`);
  if (profile.parsedMoveInHint === 'NEXT_MONTH') preferred.push('Nhận phòng đầu tháng sau');
  if (profile.parsedMoveInHint === 'IMMEDIATE') preferred.push('Nhận phòng ngay');
  if (profile.freeHoursPreferred) preferred.push('Giờ giấc tự do');
  if (profile.noLandlordPreferred) preferred.push('Không chung chủ');
  if (profile.windowRequired) preferred.push('Có cửa sổ thoáng');
  if (profile.familyMode) preferred.push('Phù hợp gia đình');

  profile.mandatoryFilters = mandatory;
  profile.preferredFilters = preferred;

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

// ==================================================
// NESTRA SMART MATCH V1.4.0 — 100-pt Transparent Rule Engine (§8)
// Strictly excludes sensitive personal/demographic attributes.
// ==================================================
export interface SmartMatchV14Weights {
  budget: number; // default 30
  location: number; // default 25
  amenities: number; // default 20
  moveIn: number; // default 10
  space: number; // default 10
  freshness: number; // default 5
}

export const SMART_MATCH_V14_WEIGHTS: SmartMatchV14Weights = {
  budget: 30,
  location: 25,
  amenities: 20,
  moveIn: 10,
  space: 10,
  freshness: 5,
};

export interface SmartMatchV14Breakdown {
  listingId: string;
  score: number; // 0..100
  hardPassed: boolean;
  hardFailures: string[];
  topReasons: string[]; // up to 3 transparent matched reasons
  gaps: string[];
  missingData: string[];
  budgetDeltaVnd: number | null; // negative = under budget, positive = over budget
  distanceKm: number | null;
}

export function computeSmartMatchV14(
  listing: MarketplaceListingView,
  profile: SmartPreferenceProfile,
  options: { landmarks?: Landmark[]; weights?: SmartMatchV14Weights } = {}
): SmartMatchV14Breakdown {
  const w = options.weights || SMART_MATCH_V14_WEIGHTS;
  const totalW = Math.max(1, w.budget + w.location + w.amenities + w.moveIn + w.space + w.freshness);
  const landmarks = options.landmarks || [];
  const lm = profile.landmarkId ? landmarks.find((l) => l.id === profile.landmarkId) : undefined;
  const distanceKm = lm ? haversineDistanceKm(lm.latitude, lm.longitude, listing.latitude, listing.longitude) : null;

  const occ = profile.occupants || 1;
  const cost = calculateListingTrueCost(listing, {
    ...DEFAULT_USER_COST_PROFILE,
    occupants: occ,
    motorbikes: occ >= 2 ? 2 : 1,
    vehicles: occ >= 2 ? 2 : 1,
    electricityKwh: occ >= 2 ? 120 : 90,
    waterM3: occ * 3,
    hasEV: profile.evRequired,
  });

  const hardFailures: string[] = [];
  const reasons: string[] = [];
  const gaps: string[] = [];
  const missingData: string[] = [];

  if (listing.roomStatus !== 'AVAILABLE' && listing.roomStatus !== 'AVAILABLE_SOON') {
    hardFailures.push('Phòng hiện không còn trống');
  }
  if (profile.city && normalizeSearchText(listing.city) !== normalizeSearchText(profile.city)) {
    hardFailures.push(`Khác thành phố (${listing.city})`);
  }
  if (profile.occupants && listing.maxOccupants < profile.occupants) {
    hardFailures.push(`Sức chứa tối đa ${listing.maxOccupants} người`);
  }
  if (profile.petRequired && !listing.room.petAllowed) {
    hardFailures.push('Không cho phép thú cưng');
  }
  if (profile.evRequired && !listing.room.evCharging) {
    hardFailures.push('Chưa có sạc xe điện');
  }

  let raw = 0;

  // 1. Budget (30)
  let budgetDeltaVnd: number | null = null;
  const targetBudget = profile.maxTotalMonthlyCost ?? profile.maxRent;
  const comparableCost = profile.maxTotalMonthlyCost ? cost.monthlyEstimatedTotal : listing.price;
  if (targetBudget && targetBudget > 0) {
    if (profile.maxTotalMonthlyCost && cost.hasIncompleteInfo) {
      missingData.push(`Thiếu đơn giá: ${cost.unknownFeeLabels.join(', ')}`);
      raw += w.budget * 0.4;
    } else {
      budgetDeltaVnd = comparableCost - targetBudget;
      if (budgetDeltaVnd <= 0) {
        raw += w.budget;
        reasons.push(`Dưới ngân sách ${Math.abs(budgetDeltaVnd).toLocaleString('vi-VN')} đ`);
      } else {
        const penaltyRatio = Math.min(1, budgetDeltaVnd / targetBudget);
        raw += w.budget * Math.max(0, 1 - penaltyRatio * 1.4);
        gaps.push(`Vượt ngân sách ${budgetDeltaVnd.toLocaleString('vi-VN')} đ`);
      }
    }
  } else {
    raw += w.budget * 0.7;
  }

  // 2. Location / Commute (25)
  if (distanceKm !== null) {
    const locRatio = distanceKm <= 1.5 ? 1 : distanceKm <= 3 ? 0.85 : distanceKm <= 5 ? 0.65 : distanceKm <= 8 ? 0.4 : 0.15;
    raw += w.location * locRatio;
    if (distanceKm <= 3) reasons.push(`Cách ${profile.landmarkName || 'điểm đến'} ~${distanceKm.toFixed(1)} km`);
    else gaps.push(`Xa điểm đến (~${distanceKm.toFixed(1)} km)`);
  } else if (profile.city && normalizeSearchText(listing.city) === normalizeSearchText(profile.city)) {
    raw += w.location * 0.75;
    reasons.push(`Đúng khu vực ${listing.city}`);
  } else {
    missingData.push('Chưa có mốc khoảng cách ưu tiên');
    raw += w.location * 0.5;
  }

  // 3. Amenities & rules (20)
  const reqAms = [...profile.requiredAmenities, ...profile.optionalAmenities];
  if (reqAms.length > 0) {
    const hit = reqAms.filter((a) => listing.amenities.includes(a)).length;
    raw += w.amenities * (hit / reqAms.length);
    if (hit === reqAms.length) reasons.push(`Đủ ${hit}/${reqAms.length} tiện ích yêu cầu`);
    else gaps.push(`Chỉ đạt ${hit}/${reqAms.length} tiện ích mong muốn`);
  } else {
    raw += w.amenities * Math.min(1, listing.amenities.length / 6);
  }

  // 4. Move-in readiness (10)
  if (listing.roomStatus === 'AVAILABLE') {
    raw += w.moveIn;
    reasons.push('Có thể nhận phòng ngay');
  } else if (listing.roomStatus === 'AVAILABLE_SOON') {
    raw += w.moveIn * 0.65;
  } else {
    gaps.push('Chưa sẵn sàng chuyển vào ngay');
  }

  // 5. Space (10)
  if (listing.area >= 25) {
    raw += w.space;
  } else if (listing.area >= 18) {
    raw += w.space * 0.75;
  } else {
    raw += w.space * 0.45;
  }

  // 6. Data completeness & freshness (5)
  let freshScore = 0;
  if (!cost.hasIncompleteInfo) freshScore += 0.4;
  else missingData.push('Chưa đầy đủ biểu phí sinh hoạt');
  if (listing.verified) {
    freshScore += 0.35;
    reasons.push('Đã xác thực thông tin NESTRA');
  }
  if (!listing.isAgeing && listing.hoursSinceConfirmed <= 72) freshScore += 0.25;
  raw += w.freshness * freshScore;

  return {
    listingId: listing.id,
    score: Math.round((raw / totalW) * 100),
    hardPassed: hardFailures.length === 0,
    hardFailures,
    topReasons: reasons.slice(0, 3),
    gaps,
    missingData,
    budgetDeltaVnd,
    distanceKm,
  };
}

// ==================================================
// NESTRA SMART MATCH V3.1.0-beta.1 — Exact 30/25/15/15/10/5 Rule Engine
// Strictly excludes sensitive personal/demographic fields and never mutates rent price.
// ==================================================
export interface SmartMatchV31Weights {
  budget: number; // 30
  location: number; // 25
  amenities: number; // 15
  moveIn: number; // 15
  space: number; // 10
  other: number; // 5 (freshness & data completeness)
}

export const SMART_MATCH_V31_WEIGHTS: SmartMatchV31Weights = Object.freeze({
  budget: 30,
  location: 25,
  amenities: 15,
  moveIn: 15,
  space: 10,
  other: 5,
});

export interface SmartMatchV31Result {
  listingId: string;
  originalPriceVnd: number;
  score: number; // 0..100
  dataCompleteness: number; // 0..100
  hardPassed: boolean;
  hardFailures: string[];
  reasons: string[];
  gaps: string[];
  missingData: string[];
  weightsUsed: SmartMatchV31Weights;
  demographicFieldsUsed: false;
  priceMutated: false;
}

export function computeSmartMatchV31(
  listing: MarketplaceListingView,
  profile: SmartPreferenceProfile,
  options: { landmarks?: Landmark[]; weights?: SmartMatchV31Weights } = {}
): SmartMatchV31Result {
  const w = options.weights || SMART_MATCH_V31_WEIGHTS;
  const totalW = Math.max(1, w.budget + w.location + w.amenities + w.moveIn + w.space + w.other);
  const landmarks = options.landmarks || [];
  const lm = profile.landmarkId ? landmarks.find((l) => l.id === profile.landmarkId) : undefined;
  const distanceKm = lm ? haversineDistanceKm(lm.latitude, lm.longitude, listing.latitude, listing.longitude) : null;

  const occ = profile.occupants || 1;
  const cost = calculateListingTrueCost(listing, {
    ...DEFAULT_USER_COST_PROFILE,
    occupants: occ,
    motorbikes: occ >= 2 ? 2 : 1,
    vehicles: occ >= 2 ? 2 : 1,
    electricityKwh: occ >= 2 ? 120 : 90,
    waterM3: occ * 3,
    hasEV: profile.evRequired,
  });

  const hardFailures: string[] = [];
  const reasons: string[] = [];
  const gaps: string[] = [];
  const missingData: string[] = [];

  if (listing.roomStatus !== 'AVAILABLE' && listing.roomStatus !== 'AVAILABLE_SOON') {
    hardFailures.push('Phòng hiện không còn trống');
  }
  if (profile.city && normalizeSearchText(listing.city) !== normalizeSearchText(profile.city)) {
    hardFailures.push(`Khác thành phố (${listing.city})`);
  }
  if (profile.occupants && listing.maxOccupants < profile.occupants) {
    hardFailures.push(`Tối đa ${listing.maxOccupants} người`);
  }
  if (profile.petRequired && !listing.room.petAllowed) {
    hardFailures.push('Không cho phép thú cưng');
  }
  if (profile.evRequired && !listing.room.evCharging) {
    hardFailures.push('Chưa hỗ trợ sạc xe điện');
  }

  let earned = 0;
  let knownWeight = 0;

  // 1. Budget (30)
  knownWeight += w.budget;
  const targetBudget = profile.maxTotalMonthlyCost ?? profile.maxRent;
  const comparableCost = profile.maxTotalMonthlyCost ? cost.monthlyEstimatedTotal : listing.price;
  if (targetBudget && targetBudget > 0) {
    if (profile.maxTotalMonthlyCost && cost.hasIncompleteInfo) {
      missingData.push(`Thiếu biểu phí: ${cost.unknownFeeLabels.join(', ')}`);
      earned += w.budget * 0.4;
    } else if (comparableCost <= targetBudget) {
      earned += w.budget;
      reasons.push(`Trong ngân sách (tiết kiệm ${(targetBudget - comparableCost).toLocaleString('vi-VN')} đ)`);
    } else {
      const overRatio = Math.min(1, (comparableCost - targetBudget) / targetBudget);
      earned += w.budget * Math.max(0, 1 - overRatio * 1.4);
      gaps.push(`Vượt ngân sách ${(comparableCost - targetBudget).toLocaleString('vi-VN')} đ`);
    }
  } else {
    earned += w.budget * 0.7;
  }

  // 2. Location (25)
  if (distanceKm !== null) {
    knownWeight += w.location;
    const locRatio = distanceKm <= 1.5 ? 1 : distanceKm <= 3 ? 0.85 : distanceKm <= 5 ? 0.65 : distanceKm <= 8 ? 0.4 : 0.15;
    earned += w.location * locRatio;
    if (distanceKm <= 3) reasons.push(`Cách ${profile.landmarkName || 'điểm đến'} ~${distanceKm.toFixed(1)} km`);
    else gaps.push(`Cách điểm đến ~${distanceKm.toFixed(1)} km`);
  } else if (profile.city && normalizeSearchText(listing.city) === normalizeSearchText(profile.city)) {
    knownWeight += w.location * 0.6;
    earned += w.location * 0.55;
    reasons.push(`Đúng khu vực ${listing.city}`);
  } else {
    missingData.push('Chưa xác định mốc khoảng cách');
  }

  // 3. Amenities (15)
  const reqAms = [...profile.requiredAmenities, ...profile.optionalAmenities];
  knownWeight += w.amenities;
  if (reqAms.length > 0) {
    const hit = reqAms.filter((a) => listing.amenities.includes(a)).length;
    earned += w.amenities * (hit / reqAms.length);
    if (hit === reqAms.length) reasons.push(`Đủ ${hit}/${reqAms.length} tiện ích yêu cầu`);
    else gaps.push(`Đạt ${hit}/${reqAms.length} tiện ích yêu cầu`);
  } else {
    earned += w.amenities * Math.min(1, listing.amenities.length / 6);
  }

  // 4. Move-in readiness (15)
  knownWeight += w.moveIn;
  if (listing.roomStatus === 'AVAILABLE') {
    earned += w.moveIn;
    reasons.push('Sẵn sàng nhận phòng ngay');
  } else if (listing.roomStatus === 'AVAILABLE_SOON') {
    earned += w.moveIn * (profile.parsedMoveInHint === 'NEXT_MONTH' ? 0.95 : 0.7);
    reasons.push('Sắp trống, phù hợp kế hoạch chuyển vào');
  } else {
    gaps.push('Chưa sẵn sàng nhận phòng');
  }

  // 5. Space & Suitability (10)
  knownWeight += w.space;
  const targetArea = profile.minArea || (profile.familyMode ? 35 : 22);
  if (listing.area >= targetArea) {
    earned += w.space;
    reasons.push(`Diện tích ${listing.area} m² đáp ứng tốt`);
  } else if (listing.area >= Math.max(15, targetArea * 0.75)) {
    earned += w.space * 0.7;
  } else {
    earned += w.space * 0.4;
    gaps.push(`Diện tích ${listing.area} m² nhỏ hơn kỳ vọng`);
  }

  // 6. Other: Freshness & Verification completeness (5)
  knownWeight += w.other;
  let otherScore = 0;
  if (!cost.hasIncompleteInfo) otherScore += 0.4;
  else missingData.push('Chưa đủ biểu phí sinh hoạt');
  if (listing.verified) {
    otherScore += 0.35;
    reasons.push('Đã xác thực thông tin');
  }
  if (!listing.isAgeing && listing.hoursSinceConfirmed <= 72) otherScore += 0.25;
  earned += w.other * otherScore;

  return {
    listingId: listing.id,
    originalPriceVnd: listing.price,
    score: Math.round((earned / totalW) * 100),
    dataCompleteness: Math.round((knownWeight / totalW) * 100),
    hardPassed: hardFailures.length === 0,
    hardFailures,
    reasons: reasons.slice(0, 4),
    gaps,
    missingData,
    weightsUsed: w,
    demographicFieldsUsed: false,
    priceMutated: false,
  };
}
