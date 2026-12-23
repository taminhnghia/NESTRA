import type { RouteEstimate, RoutingProvider, TravelMode } from '../types/v14';
import { haversineDistanceKm } from './locationService';

/**
 * Average conservative city speeds (km/h) for straight-line demo estimates.
 * Road detour factor approximates real urban grid travel without claiming
 * live traffic or turn-by-turn routing.
 */
const MODE_AVG_SPEED_KMH: Record<TravelMode, number> = {
  WALK: 4.5,
  BICYCLE: 13,
  MOTORBIKE: 24,
  CAR: 20,
  TRANSIT: 16,
};

const ROAD_DETOUR_FACTOR = 1.28;

export const TRAVEL_MODE_LABELS: Record<TravelMode, { vi: string; en: string }> = {
  WALK: { vi: 'Đi bộ', en: 'Walk' },
  BICYCLE: { vi: 'Xe đạp', en: 'Bicycle' },
  MOTORBIKE: { vi: 'Xe máy', en: 'Motorbike' },
  CAR: { vi: 'Ô tô', en: 'Car' },
  TRANSIT: { vi: 'Phương tiện công cộng', en: 'Public transit' },
};

export function estimateStraightLineCommute(
  fromLat?: number,
  fromLng?: number,
  toLat?: number,
  toLng?: number,
  mode: TravelMode = 'MOTORBIKE'
): RouteEstimate | null {
  const straightKm = haversineDistanceKm(fromLat, fromLng, toLat, toLng);
  if (straightKm === null) return null;
  const approxRoadKm = Math.round(straightKm * ROAD_DETOUR_FACTOR * 100) / 100;
  const speed = MODE_AVG_SPEED_KMH[mode] || 20;
  const rawMinutes = (approxRoadKm / speed) * 60;
  const overhead = mode === 'TRANSIT' ? 6 : mode === 'CAR' ? 3 : 1;
  const durationMinutes = Math.max(1, Math.round(rawMinutes + overhead));

  return {
    distanceKm: straightKm,
    durationMinutes,
    mode,
    isStraightLineEstimate: true,
    providerName: 'NESTRA Straight-Line Estimator (Demo)',
    disclaimerVi: 'Ước tính từ khoảng cách đường chim bay, chưa phản ánh kẹt xe hoặc đường một chiều thực tế.',
    disclaimerEn: 'Estimated from straight-line distance; does not reflect live traffic or turn-by-turn roads.',
  };
}

export const defaultRoutingProvider: RoutingProvider = {
  name: 'NESTRA Straight-Line Estimator (Demo)',
  isRealtimeRouting: false,
  async estimateRoute(fromLat, fromLng, toLat, toLng, mode) {
    return estimateStraightLineCommute(fromLat, fromLng, toLat, toLng, mode);
  },
};

/**
 * Round coordinates to 3 decimals (~110m precision) so exact GPS is never persisted or shared in URLs.
 */
export function roundApproxCoord(value: number): number {
  return Math.round(value * 1000) / 1000;
}

const MONTHLY_COMMUTE_COST_PER_KM_PER_DAY: Record<TravelMode, number> = {
  WALK: 0,
  BICYCLE: 0,
  MOTORBIKE: 2800, // fuel/wear heuristic per round-trip km/day * ~24 workdays
  CAR: 14500,
  TRANSIT: 1800,
};

export function evaluateMultiPointCommuteMatches(
  listings: import('../types/domain').MarketplaceListingView[],
  savedPlaces: import('../types/v15').CommuteSavedPlace[],
  costCalculator: (listing: import('../types/domain').MarketplaceListingView) => number
): import('../types/v15').CommuteListingMatch[] {
  const activePlaces = savedPlaces.slice(0, 3);
  if (activePlaces.length === 0) return [];

  const matches: import('../types/v15').CommuteListingMatch[] = [];
  for (const listing of listings) {
    if (typeof listing.latitude !== 'number' || typeof listing.longitude !== 'number') continue;

    const perPlaceEstimates = activePlaces.map((place) => {
      const est = estimateStraightLineCommute(
        listing.latitude,
        listing.longitude,
        place.approxLat,
        place.approxLng,
        place.travelMode
      );
      const distanceKm = est?.distanceKm ?? 0;
      const durationMinutes = est?.durationMinutes ?? 99;
      return {
        placeId: place.id,
        label: place.label,
        ownerTag: place.ownerTag,
        distanceKm: Number(distanceKm.toFixed(1)),
        durationMinutes,
        withinLimit: durationMinutes <= place.maxMinutes,
      };
    });

    const maxMinutesAcrossPlaces = Math.max(...perPlaceEstimates.map((e) => e.durationMinutes));
    const avgMinutesAcrossPlaces = Math.round(
      perPlaceEstimates.reduce((s, e) => s + e.durationMinutes, 0) / perPlaceEstimates.length
    );

    const estimatedMonthlyCommuteCost = Math.round(
      activePlaces.reduce((sum, place, idx) => {
        const km = perPlaceEstimates[idx].distanceKm;
        const unit = MONTHLY_COMMUTE_COST_PER_KM_PER_DAY[place.travelMode] || 0;
        const raw = km * 2 * unit;
        return sum + (place.travelMode === 'TRANSIT' ? Math.max(200_000, Math.round(raw / 50_000) * 50_000) : Math.round(raw / 10_000) * 10_000);
      }, 0)
    );

    const estimatedMonthlyRentAndFees = costCalculator(listing);
    const hasBoth =
      perPlaceEstimates.some((p) => p.ownerTag === 'PRIMARY') &&
      perPlaceEstimates.some((p) => p.ownerTag === 'PARTNER');
    const spread =
      perPlaceEstimates.length >= 2
        ? Math.max(...perPlaceEstimates.map((p) => p.durationMinutes)) -
          Math.min(...perPlaceEstimates.map((p) => p.durationMinutes))
        : 0;

    matches.push({
      listingId: listing.id,
      title: listing.title,
      district: listing.district,
      city: listing.city,
      baseRent: listing.price,
      estimatedMonthlyRentAndFees,
      estimatedMonthlyCommuteCost,
      combinedMonthlyCost: estimatedMonthlyRentAndFees + estimatedMonthlyCommuteCost,
      maxMinutesAcrossPlaces,
      avgMinutesAcrossPlaces,
      perPlaceEstimates,
      isBalancedForPair: hasBoth ? spread <= 12 : perPlaceEstimates.every((p) => p.withinLimit),
      isStraightLineEstimate: true,
    });
  }

  return matches.sort((a, b) => a.combinedMonthlyCost - b.combinedMonthlyCost);
}

