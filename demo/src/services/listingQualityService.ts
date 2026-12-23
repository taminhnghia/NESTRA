import type {
  Listing,
  ListingQualityCategoryScore,
  ListingQualityReport,
  Room,
  UnifiedDatabaseState,
} from '../types/domain';
import { calculateRoomTrueCost } from './costCalculatorService';

/**
 * Computes a transparent 100-point Listing Quality Score across 8 weighted categories:
 * 15 + 15 + 20 + 10 + 10 + 10 + 10 + 10 = 100.
 *
 * Explicitly NOT an identity or trust verification badge (`isIdentityVerification: false`).
 */
export function evaluateListingQuality(
  listing: Listing,
  room: Room,
  building?: UnifiedDatabaseState['buildings'][number],
  nowMs: number = Date.now()
): ListingQualityReport {
  const categories: ListingQualityCategoryScore[] = [];

  // 1. Basic Info (15 pts)
  let basic = 0;
  const basicMissVi: string[] = [];
  const basicMissEn: string[] = [];
  if (listing.title.trim().length >= 12) basic += 5;
  else { basicMissVi.push('Tiêu đề quá ngắn (<12 ký tự)'); basicMissEn.push('Title too short (<12 chars)'); }
  if (room.area > 0) basic += 5;
  else { basicMissVi.push('Thiếu diện tích phòng'); basicMissEn.push('Missing room area'); }
  if (room.baseRent > 0 && room.maxOccupants > 0) basic += 5;
  else { basicMissVi.push('Thiếu giá thuê hoặc sức chứa'); basicMissEn.push('Missing rent or capacity'); }
  categories.push({
    key: 'basic_info',
    labelVi: 'Thông tin cơ bản',
    labelEn: 'Basic info',
    score: basic,
    maxScore: 15,
    missingItemsVi: basicMissVi,
    missingItemsEn: basicMissEn,
  });

  // 2. Location (15 pts)
  let loc = 0;
  const locMissVi: string[] = [];
  const locMissEn: string[] = [];
  if (building?.address && building.district && building.city) loc += 10;
  else { locMissVi.push('Thiếu địa chỉ / quận / thành phố'); locMissEn.push('Missing full address'); }
  if (typeof building?.latitude === 'number' && typeof building?.longitude === 'number') loc += 5;
  else { locMissVi.push('Chưa gắn tọa độ bản đồ'); locMissEn.push('Missing map coordinates'); }
  categories.push({
    key: 'location',
    labelVi: 'Vị trí & bản đồ',
    labelEn: 'Location & map',
    score: loc,
    maxScore: 15,
    missingItemsVi: locMissVi,
    missingItemsEn: locMissEn,
  });

  // 3. Cost Transparency (20 pts)
  const cost = calculateRoomTrueCost(room, { occupants: 1, motorbikes: 1, electricityKwh: 80, waterM3: 3, hasAC: room.amenities.includes('dieu-hoa') });
  let transp = 20;
  const transpMissVi: string[] = [];
  const transpMissEn: string[] = [];
  if (room.electricityMode === 'UNKNOWN') { transp -= 5; transpMissVi.push('Chưa rõ đơn giá điện'); transpMissEn.push('Unknown electricity rate'); }
  if (room.waterMode === 'UNKNOWN') { transp -= 5; transpMissVi.push('Chưa rõ đơn giá nước'); transpMissEn.push('Unknown water rate'); }
  if (room.internetMode === 'UNKNOWN') { transp -= 4; transpMissVi.push('Chưa rõ phí Internet'); transpMissEn.push('Unknown internet fee'); }
  if (room.parkingMode === 'UNKNOWN') { transp -= 3; transpMissVi.push('Chưa rõ phí gửi xe'); transpMissEn.push('Unknown parking fee'); }
  if (cost.unknownFeeLabels.length > 0 && room.depositAmount <= 0) {
    transp -= 3; transpMissVi.push('Chưa rõ tiền đặt cọc'); transpMissEn.push('Missing deposit info');
  }
  categories.push({
    key: 'transparency_cost',
    labelVi: 'Minh bạch chi phí',
    labelEn: 'Cost transparency',
    score: Math.max(0, transp),
    maxScore: 20,
    missingItemsVi: transpMissVi,
    missingItemsEn: transpMissEn,
  });

  // 4. Photos & Media (10 pts)
  let media = 0;
  const mediaMissVi: string[] = [];
  const mediaMissEn: string[] = [];
  if (listing.images.length >= 4) media += 7;
  else if (listing.images.length >= 2) { media += 4; mediaMissVi.push('Nên bổ sung ≥4 ảnh rõ nét'); mediaMissEn.push('Add at least 4 clear photos'); }
  else { mediaMissVi.push('Thiếu ảnh phòng thực tế'); mediaMissEn.push('Missing real room photos'); }
  if (listing.hasVideoReview) media += 3;
  else { mediaMissVi.push('Chưa có video review ngắn'); mediaMissEn.push('No walkthrough video'); }
  categories.push({
    key: 'photos_media',
    labelVi: 'Ảnh & Video',
    labelEn: 'Photos & video',
    score: media,
    maxScore: 10,
    missingItemsVi: mediaMissVi,
    missingItemsEn: mediaMissEn,
  });

  // 5. Room Amenities (10 pts)
  const amenCount = room.amenities.length;
  const amenScore = amenCount >= 5 ? 10 : amenCount >= 3 ? 7 : amenCount >= 1 ? 4 : 0;
  categories.push({
    key: 'room_amenities',
    labelVi: 'Tiện nghi phòng',
    labelEn: 'Amenities',
    score: amenScore,
    maxScore: 10,
    missingItemsVi: amenCount >= 5 ? [] : ['Bổ sung danh sách tiện nghi (≥5 mục)'],
    missingItemsEn: amenCount >= 5 ? [] : ['List at least 5 amenities'],
  });

  // 6. Policies (10 pts)
  let pol = 0;
  const polMissVi: string[] = [];
  const polMissEn: string[] = [];
  if (room.minimumRentalTermMonths && room.minimumRentalTermMonths > 0) pol += 4;
  else { polMissVi.push('Chưa nêu thời hạn thuê tối thiểu'); polMissEn.push('Missing min lease term'); }
  if (typeof room.petAllowed === 'boolean') pol += 3;
  else { polMissVi.push('Chưa rõ chính sách thú cưng'); polMissEn.push('Pet policy not specified'); }
  if (typeof room.cookingAllowed === 'boolean' || (room.houseRules && room.houseRules.length > 0)) pol += 3;
  else { polMissVi.push('Chưa có nội quy nấu ăn / sinh hoạt'); polMissEn.push('Missing house rules'); }
  categories.push({
    key: 'policies',
    labelVi: 'Chính sách & nội quy',
    labelEn: 'Policies & rules',
    score: pol,
    maxScore: 10,
    missingItemsVi: polMissVi,
    missingItemsEn: polMissEn,
  });

  // 7. Availability Freshness (10 pts)
  const hours = Math.max(0, (nowMs - new Date(room.lastConfirmedAt).getTime()) / 3_600_000);
  const fresh = hours <= 72 ? 10 : hours <= 168 ? 6 : 2;
  categories.push({
    key: 'availability_freshness',
    labelVi: 'Độ mới tình trạng phòng',
    labelEn: 'Freshness',
    score: fresh,
    maxScore: 10,
    missingItemsVi: hours <= 72 ? [] : ['Cần xác nhận lại phòng còn trống (<72h)'],
    missingItemsEn: hours <= 72 ? [] : ['Reconfirm room availability (<72h)'],
  });

  // 8. Description Clarity (10 pts)
  const descLen = listing.description.trim().length;
  const descScore = descLen >= 100 ? 10 : descLen >= 40 ? 6 : 2;
  categories.push({
    key: 'description_clarity',
    labelVi: 'Mô tả rõ ràng',
    labelEn: 'Description clarity',
    score: descScore,
    maxScore: 10,
    missingItemsVi: descLen >= 100 ? [] : ['Nên viết mô tả chi tiết ≥100 ký tự'],
    missingItemsEn: descLen >= 100 ? [] : ['Write at least 100 chars description'],
  });

  const totalScore = categories.reduce((sum, c) => sum + c.score, 0);
  const grade =
    totalScore >= 85 ? 'EXCELLENT' : totalScore >= 70 ? 'GOOD' : totalScore >= 50 ? 'FAIR' : 'NEEDS_WORK';

  return {
    listingId: listing.id,
    roomId: room.id,
    totalScore,
    grade,
    categories,
    isIdentityVerification: false,
    evaluatedAt: new Date(nowMs).toISOString(),
  };
}
