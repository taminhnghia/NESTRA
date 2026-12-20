import type { AmenityKey, RentalCategory, RentalListing } from '../types/rental';
import { AMENITY_LABELS } from './format';

export interface ParsedSearchQuery {
  rawQuery: string;
  city?: string;
  category?: Exclude<RentalCategory, 'all'>;
  maxPrice?: number;
  minArea?: number;
  occupants?: number;
  destination?: string;
  requiredAmenities: AmenityKey[];
}

export interface RankingWeights {
  budget: number; // default 25
  location: number; // default 20
  amenities: number; // default 15
  verification: number; // default 15
  living: number; // default 10
  neighborhood: number; // default 10
  reviews: number; // default 5
}

export const DEFAULT_WEIGHTS: RankingWeights = {
  budget: 25,
  location: 20,
  amenities: 15,
  verification: 15,
  living: 10,
  neighborhood: 10,
  reviews: 5,
};

export interface RankedMatch {
  listing: RentalListing;
  matchScore: number; // 0-100
  trustScore: number; // separate from matchScore
  reasons: string[];
  caveats: string[];
}

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

export function parseVietnameseQuery(query: string): ParsedSearchQuery {
  const norm = normalizeText(query);
  const result: ParsedSearchQuery = {
    rawQuery: query,
    requiredAmenities: [],
  };

  // Price extraction (e.g., "dưới 4 triệu", "5tr", "3.5 triệu", "khong qua 6 trieu")
  const priceMatch = norm.match(/(?:duoi|khong qua|toi da|<=|tam|khoang)?\s*(\d+(?:[.,]\d+)?)\s*(?:trieu|tr\b)/);
  if (priceMatch) {
    const val = parseFloat(priceMatch[1].replace(',', '.'));
    if (Number.isFinite(val) && val > 0 && val <= 100) {
      result.maxPrice = Math.round(val * 1_000_000);
    }
  }

  // Area extraction
  const areaMatch = norm.match(/(\d{2,3})\s*(?:m2|m²|met vuong)/);
  if (areaMatch) {
    result.minArea = parseInt(areaMatch[1], 10);
  }

  // Occupants extraction
  const occMatch = norm.match(/(\d+)\s*nguoi/);
  if (occMatch) {
    result.occupants = parseInt(occMatch[1], 10);
  }

  // Category detection
  if (norm.includes('nha nguyen can') || norm.includes('nguyen can') || norm.includes('nha pho')) {
    result.category = 'nha-nguyen-can';
  } else if (norm.includes('can ho') || norm.includes('studio') || norm.includes('mini')) {
    result.category = 'can-ho';
  } else if (norm.includes('o ghep') || norm.includes('ky tuc xa') || norm.includes('ktx')) {
    result.category = 'o-ghep';
  } else if (norm.includes('phong tro') || norm.includes('tro')) {
    result.category = 'phong-tro';
  }

  // City / destination detection
  if (norm.includes('binh thanh') || norm.includes('hutech') || norm.includes('quan 10') || norm.includes('bach khoa') || norm.includes('thu duc') || norm.includes('ueh') || norm.includes('hcm') || norm.includes('sai gon') || norm.includes('tp.hcm')) {
    result.city = 'TP. Hồ Chí Minh';
  } else if (norm.includes('ha noi') || norm.includes('cau giay') || norm.includes('dong da') || norm.includes('ngoai thuong')) {
    result.city = 'Hà Nội';
  } else if (norm.includes('da nang') || norm.includes('son tra') || norm.includes('my khe') || norm.includes('my an') || norm.includes('ngu hanh son')) {
    result.city = 'Đà Nẵng';
  } else if (norm.includes('hue') || norm.includes('an cuu') || norm.includes('phu hoi')) {
    result.city = 'Thừa Thiên Huế';
  }

  const destinations = ['hutech', 'bach khoa', 'ueh', 'ngoai thuong', 'my khe', 'quoc gia', 'binh thanh', 'quan 10', 'thu duc', 'cau giay', 'dong da', 'son tra', 'an cuu', 'phu hoi', 'phu my'];
  for (const dest of destinations) {
    if (norm.includes(dest)) {
      result.destination = dest;
      break;
    }
  }

  // Amenity extraction
  if (norm.includes('may lanh') || norm.includes('dieu hoa')) result.requiredAmenities.push('dieu-hoa');
  if (norm.includes('gac lung') || norm.includes('co gac')) result.requiredAmenities.push('gac-lung');
  if (norm.includes('ban cong')) result.requiredAmenities.push('ban-cong');
  if (norm.includes('thang may')) result.requiredAmenities.push('thang-may');
  if (norm.includes('may giat')) result.requiredAmenities.push('may-giat');
  if (norm.includes('gio tu do') || norm.includes('gio giac tu do')) result.requiredAmenities.push('gio-tu-do');
  if (norm.includes('khong chung chu')) result.requiredAmenities.push('khong-chung-chu');
  if (norm.includes('full noi that') || norm.includes('day du noi that')) result.requiredAmenities.push('full-noi-that');
  if (norm.includes('wifi')) result.requiredAmenities.push('wifi');
  if (norm.includes('de xe') || norm.includes('cho de xe')) result.requiredAmenities.push('cho-de-xe');

  return result;
}

export function rankListings(
  listings: RentalListing[],
  parsed: ParsedSearchQuery,
  weights: RankingWeights = DEFAULT_WEIGHTS
): RankedMatch[] {
  const weightSum =
    weights.budget +
    weights.location +
    weights.amenities +
    weights.verification +
    weights.living +
    weights.neighborhood +
    weights.reviews;

  const safeDivisor = weightSum > 0 ? weightSum : 100;

  return listings
    .map((listing) => {
      const reasons: string[] = [];
      const caveats: string[] = [];

      // 1. Budget score (0..1)
      let budgetScore = 0.7;
      if (parsed.maxPrice) {
        if (listing.price <= parsed.maxPrice) {
          budgetScore = 1;
          reasons.push(`Giá thuê trong ngân sách (${(listing.price / 1_000_000).toFixed(1)} triệu/tháng)`);
        } else {
          const overRatio = (listing.price - parsed.maxPrice) / parsed.maxPrice;
          budgetScore = Math.max(0.1, 1 - overRatio * 1.6);
          caveats.push(`Cao hơn ngân sách ${((listing.price - parsed.maxPrice) / 1_000_000).toFixed(1)} triệu`);
        }
      }

      // 2. Location / destination score (0..1)
      let locationScore = 0.6;
      const locHaystack = normalizeText(`${listing.city} ${listing.district} ${listing.ward} ${listing.address} ${listing.nearbyPlaces.join(' ')}`);
      if (parsed.destination && locHaystack.includes(parsed.destination)) {
        locationScore = 1;
        reasons.push(`Gần khu vực "${parsed.destination.toUpperCase()}" bạn tìm`);
      } else if (parsed.city && listing.city === parsed.city) {
        locationScore = 0.82;
        reasons.push(`Thuộc ${listing.city}`);
      } else if (parsed.city && listing.city !== parsed.city) {
        locationScore = 0.15;
        caveats.push(`Khác thành phố (${listing.city})`);
      }

      // 3. Amenities score (0..1)
      let amenitiesScore = 0.75;
      if (parsed.requiredAmenities.length > 0) {
        const matched = parsed.requiredAmenities.filter((a) => listing.amenities.includes(a));
        amenitiesScore = matched.length / parsed.requiredAmenities.length;
        if (matched.length > 0) {
          reasons.push(`Có đủ: ${matched.map((a) => AMENITY_LABELS[a]).join(', ')}`);
        }
        const missing = parsed.requiredAmenities.filter((a) => !listing.amenities.includes(a));
        if (missing.length > 0) {
          caveats.push(`Thiếu: ${missing.map((a) => AMENITY_LABELS[a]).join(', ')}`);
        }
      } else if (listing.amenities.length >= 6) {
        amenitiesScore = 0.9;
      }

      // 4. Verification score (0..1)
      const verificationScore = listing.verified ? (listing.hasVideoReview ? 1 : 0.85) : 0.4;
      if (listing.verified) {
        reasons.push(listing.hasVideoReview ? 'Đã xác thực kèm Video Review' : 'Đã xác thực NESTRA Verify');
      } else {
        caveats.push('Tin chưa hoàn tất xác thực thực tế');
      }

      // 5. Living conditions (area & occupants & category)
      let livingScore = 0.75;
      if (parsed.category && listing.category !== parsed.category) {
        livingScore -= 0.4;
        caveats.push('Khác loại hình ưu tiên');
      }
      if (parsed.occupants && listing.maxOccupants < parsed.occupants) {
        livingScore -= 0.45;
        caveats.push(`Ở tối đa ${listing.maxOccupants} người (ít hơn nhu cầu)`);
      } else if (parsed.occupants && listing.maxOccupants >= parsed.occupants) {
        livingScore += 0.2;
      }
      if (parsed.minArea && listing.area < parsed.minArea) {
        livingScore -= 0.25;
        caveats.push(`Diện tích nhỏ hơn ${parsed.minArea} m²`);
      }
      livingScore = Math.max(0.1, Math.min(1, livingScore));

      // 6. Neighborhood & nearby conveniences
      const neighborhoodScore = Math.min(1, 0.55 + listing.nearbyPlaces.length * 0.12);

      // 7. Reviews / trust baseline (transparent heuristic — not fake user ratings)
      const reviewsScore = listing.verified ? 0.85 : 0.55;

      const rawWeighted =
        budgetScore * weights.budget +
        locationScore * weights.location +
        amenitiesScore * weights.amenities +
        verificationScore * weights.verification +
        livingScore * weights.living +
        neighborhoodScore * weights.neighborhood +
        reviewsScore * weights.reviews;

      const matchScore = Math.round((rawWeighted / safeDivisor) * 100);
      const trustScore = Math.min(
        100,
        (listing.verified ? 55 : 25) +
          (listing.hasVideoReview ? 25 : 0) +
          (listing.electricityFee !== 'Thỏa thuận' ? 10 : 0) +
          (listing.waterFee !== 'Thỏa thuận' ? 10 : 0)
      );

      return {
        listing,
        matchScore,
        trustScore,
        reasons: reasons.slice(0, 3),
        caveats: caveats.slice(0, 2),
      };
    })
    .sort((a, b) => b.matchScore - a.matchScore);
}
