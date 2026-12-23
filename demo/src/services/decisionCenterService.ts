import type {
  DecisionWeightProfile,
  MarketplaceListingView,
  SmartWishlistStage,
  UnifiedDatabaseState,
} from '../types/domain';

export const DEFAULT_DECISION_WEIGHTS: DecisionWeightProfile = {
  monthlyCost: 25,
  moveInCost: 15,
  commuteMinutes: 20,
  totalPeriodCost: 15,
  amenityFit: 10,
  groupVoteFit: 10,
  offerAdvantage: 5,
};

export const SMART_WISHLIST_STAGE_META: Array<{
  key: SmartWishlistStage;
  vi: string;
  en: string;
}> = [
  { key: 'INTERESTED', vi: 'Quan tâm', en: 'Interested' },
  { key: 'NEED_CONTACT', vi: 'Cần liên hệ', en: 'Need contact' },
  { key: 'CONTACTED', vi: 'Đã liên hệ', en: 'Contacted' },
  { key: 'SCHEDULED', vi: 'Đã hẹn xem', en: 'Viewing scheduled' },
  { key: 'VIEWED', vi: 'Đã đi xem', en: 'Viewed' },
  { key: 'NEGOTIATING', vi: 'Đang thương lượng', en: 'Negotiating' },
  { key: 'FINAL_CHOICE', vi: 'Lựa chọn cuối', en: 'Final choice' },
  { key: 'UNSUITABLE', vi: 'Không phù hợp', en: 'Unsuitable' },
];

export interface DecisionScoredOption {
  listing: MarketplaceListingView;
  totalScore: number; // 0..100
  estimatedMonthlyTotal: number;
  estimatedMoveInCash: number;
  totalSixMonths: number;
  totalTwelveMonths: number;
  missingRequiredAmenities: string[];
  positiveVoteCount: number;
  latestOfferRent?: number;
  reasonsVi: string[];
  reasonsEn: string[];
  breakdown: Record<keyof DecisionWeightProfile, number>;
}

export function scoreDecisionCandidates(
  state: UnifiedDatabaseState,
  candidates: MarketplaceListingView[],
  weights: DecisionWeightProfile = DEFAULT_DECISION_WEIGHTS,
  options?: {
    requiredAmenities?: string[];
    commuteMinutesByListing?: Record<string, number>;
    groupId?: string;
  }
): DecisionScoredOption[] {
  if (candidates.length === 0) return [];

  const totalWeight =
    Math.max(1, Object.values(weights).reduce((s, w) => s + Math.max(0, w), 0));

  const monthlyTotals = candidates.map((l) => {
    const utilities =
      (l.room.electricityMode === 'PER_KWH' ? l.room.electricityRate * 100 : 0) +
      (l.room.waterMode === 'FLAT' || l.room.waterMode === 'PER_PERSON' ? l.room.waterRate : 0) +
      (l.room.internetMode === 'FLAT' ? l.room.internetFee : 0) +
      (l.room.parkingMode === 'FLAT' ? l.room.parkingFee : 0) +
      l.garbageFee +
      l.managementFee;
    return l.price + Math.max(0, Math.round(utilities));
  });
  const moveInTotals = candidates.map((l) => l.deposit + l.price);
  const minMonthly = Math.min(...monthlyTotals);
  const maxMonthly = Math.max(...monthlyTotals);
  const minMoveIn = Math.min(...moveInTotals);
  const maxMoveIn = Math.max(...moveInTotals);

  const group = options?.groupId
    ? (state.rentalSearchGroups || []).find((g) => g.id === options.groupId)
    : undefined;

  const requiredAmenities = options?.requiredAmenities || [];

  const results: DecisionScoredOption[] = candidates.map((listing, idx) => {
    const estimatedMonthlyTotal = monthlyTotals[idx];
    const estimatedMoveInCash = moveInTotals[idx];
    const totalSixMonths = estimatedMonthlyTotal * 6;
    const totalTwelveMonths = estimatedMonthlyTotal * 12;

    const norm = (val: number, min: number, max: number) =>
      max === min ? 100 : Math.round(((max - val) / (max - min)) * 100);

    const monthlyCostScore = norm(estimatedMonthlyTotal, minMonthly, maxMonthly);
    const moveInCostScore = norm(estimatedMoveInCash, minMoveIn, maxMoveIn);
    const totalPeriodCostScore = norm(totalTwelveMonths, minMonthly * 12, maxMonthly * 12);

    const commuteMin = options?.commuteMinutesByListing?.[listing.id];
    const commuteScore =
      typeof commuteMin === 'number' ? Math.max(0, Math.min(100, Math.round(100 - commuteMin * 2))) : 65;

    const missingRequiredAmenities = requiredAmenities.filter(
      (a) => !listing.amenities.includes(a as typeof listing.amenities[number])
    );
    const amenityFitScore =
      requiredAmenities.length === 0
        ? 85
        : Math.round(
            ((requiredAmenities.length - missingRequiredAmenities.length) / requiredAmenities.length) * 100
          );

    const votes = group
      ? group.votes.filter((v) => v.listingId === listing.id)
      : [];
    const positiveVoteCount = votes.filter((v) => v.choice === 'FAVORITE').length;
    const negativeVoteCount = votes.filter((v) => v.choice === 'UNSUITABLE').length;
    const groupVoteScore =
      votes.length === 0
        ? 50
        : Math.max(0, Math.min(100, 60 + positiveVoteCount * 20 - negativeVoteCount * 25));

    const offers = (state.rentalOffers || []).filter((o) => o.listingId === listing.id);
    const latestOffer = offers.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    const offerAdvantageScore =
      latestOffer && latestOffer.offeredRent < listing.price
        ? Math.min(100, 60 + Math.round(((listing.price - latestOffer.offeredRent) / listing.price) * 200))
        : 50;

    const breakdown: Record<keyof DecisionWeightProfile, number> = {
      monthlyCost: monthlyCostScore,
      moveInCost: moveInCostScore,
      commuteMinutes: commuteScore,
      totalPeriodCost: totalPeriodCostScore,
      amenityFit: amenityFitScore,
      groupVoteFit: groupVoteScore,
      offerAdvantage: offerAdvantageScore,
    };

    const weightedSum =
      breakdown.monthlyCost * Math.max(0, weights.monthlyCost) +
      breakdown.moveInCost * Math.max(0, weights.moveInCost) +
      breakdown.commuteMinutes * Math.max(0, weights.commuteMinutes) +
      breakdown.totalPeriodCost * Math.max(0, weights.totalPeriodCost) +
      breakdown.amenityFit * Math.max(0, weights.amenityFit) +
      breakdown.groupVoteFit * Math.max(0, weights.groupVoteFit) +
      breakdown.offerAdvantage * Math.max(0, weights.offerAdvantage);

    const totalScore = Math.round(weightedSum / totalWeight);

    const reasonsVi: string[] = [];
    const reasonsEn: string[] = [];
    if (estimatedMonthlyTotal === minMonthly) {
      reasonsVi.push('Tổng chi phí tháng ước tính thấp nhất trong nhóm');
      reasonsEn.push('Lowest estimated monthly total among candidates');
    }
    if (estimatedMoveInCash === minMoveIn) {
      reasonsVi.push('Tiền cần có khi nhận phòng thấp nhất');
      reasonsEn.push('Lowest upfront move-in cash required');
    }
    if (missingRequiredAmenities.length > 0) {
      reasonsVi.push(`Thiếu ${missingRequiredAmenities.length} tiện nghi ưu tiên`);
      reasonsEn.push(`Missing ${missingRequiredAmenities.length} preferred amenities`);
    }
    if (positiveVoteCount > 0) {
      reasonsVi.push(`Có ${positiveVoteCount} phiếu yêu thích từ nhóm`);
      reasonsEn.push(`${positiveVoteCount} favorite vote(s) from group`);
    }
    if (latestOffer && latestOffer.offeredRent < listing.price) {
      reasonsVi.push('Có đề nghị giá thấp hơn giá niêm yết');
      reasonsEn.push('Has active offer below listed rent');
    }

    return {
      listing,
      totalScore,
      estimatedMonthlyTotal,
      estimatedMoveInCash,
      totalSixMonths,
      totalTwelveMonths,
      missingRequiredAmenities,
      positiveVoteCount,
      latestOfferRent: latestOffer?.offeredRent,
      reasonsVi,
      reasonsEn,
      breakdown,
    };
  });

  return results.sort((a, b) => b.totalScore - a.totalScore);
}

export function setSmartWishlistStage(
  state: UnifiedDatabaseState,
  listingId: string,
  stage: SmartWishlistStage,
  note?: string,
  roomId?: string,
  nowIso: string = new Date().toISOString()
): UnifiedDatabaseState {
  const existing = state.smartWishlistEntries || [];
  const next = existing.filter((e) => e.listingId !== listingId);
  next.unshift({ listingId, roomId, stage, note: note?.trim(), updatedAt: nowIso });
  return { ...state, smartWishlistEntries: next, updatedAt: nowIso };
}
