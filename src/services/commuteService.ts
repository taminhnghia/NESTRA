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
