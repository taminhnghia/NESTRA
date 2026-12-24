import { isValidGeoCoordinate } from './locationService';

/**
 * Independent Geocoding & Routing Adapter (No API key required).
 * - OpenFreeMap does NOT include geocoding; manual pin selection works completely offline/local.
 * - Optional Nominatim usage strictly follows rate-limiting (1 req / 1.5s), caching, and NO autocomplete.
 * - Zero fabricated travel times or road distances.
 */

export interface GeocodingResult {
  latitude: number;
  longitude: number;
  displayLabel: string;
  source: 'MANUAL_PIN' | 'NOMINATIM_CACHE' | 'NOMINATIM_LIVE';
}

export interface GeocodingProvider {
  id: string;
  supportsAutocomplete: false;
  geocode(query: string): Promise<GeocodingResult | null>;
}

const MIN_INTERVAL_MS = 1500;
const geocodeCache = new Map<string, GeocodingResult | null>();
let lastRequestAt = 0;

export function createManualPinResult(lat: number, lng: number, label?: string): GeocodingResult {
  if (!isValidGeoCoordinate(lat, lng)) {
    throw new RangeError('Invalid latitude/longitude coordinates.');
  }
  return {
    latitude: Number(lat.toFixed(6)),
    longitude: Number(lng.toFixed(6)),
    displayLabel: label || `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
    source: 'MANUAL_PIN',
  };
}

export const nominatimGeocodingAdapter: GeocodingProvider = {
  id: 'nominatim-rate-limited',
  supportsAutocomplete: false,
  async geocode(rawQuery: string): Promise<GeocodingResult | null> {
    const query = rawQuery.trim();
    if (!query || query.length < 4) return null;

    const cacheKey = query.toLowerCase();
    if (geocodeCache.has(cacheKey)) {
      const hit = geocodeCache.get(cacheKey) || null;
      return hit ? { ...hit, source: 'NOMINATIM_CACHE' } : null;
    }

    const now = Date.now();
    if (now - lastRequestAt < MIN_INTERVAL_MS) {
      return null;
    }
    lastRequestAt = now;

    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=vn&q=${encodeURIComponent(query)}`;
      const res = await fetch(url, {
        headers: {
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) return null;
      const rows = (await res.json()) as Array<{ lat?: string; lon?: string; display_name?: string }>;
      const first = rows?.[0];
      if (!first?.lat || !first?.lon) {
        geocodeCache.set(cacheKey, null);
        return null;
      }
      const lat = Number(first.lat);
      const lng = Number(first.lon);
      if (!isValidGeoCoordinate(lat, lng)) return null;
      const result: GeocodingResult = {
        latitude: lat,
        longitude: lng,
        displayLabel: first.display_name || query,
        source: 'NOMINATIM_LIVE',
      };
      geocodeCache.set(cacheKey, result);
      return result;
    } catch {
      return null;
    }
  },
};

export interface RoutingProviderAdapter {
  id: 'EXTERNAL_LINK_ONLY';
  providesEstimatedTime: false;
  getDirectionsUrl(lat: number, lng: number, provider?: 'google' | 'osm'): string;
}

export const defaultRoutingAdapter: RoutingProviderAdapter = {
  id: 'EXTERNAL_LINK_ONLY',
  providesEstimatedTime: false,
  getDirectionsUrl(lat: number, lng: number, provider: 'google' | 'osm' = 'google'): string {
    if (!isValidGeoCoordinate(lat, lng)) return '#';
    return provider === 'osm'
      ? `https://www.openstreetmap.org/directions?to=${lat.toFixed(6)},${lng.toFixed(6)}`
      : `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(6)},${lng.toFixed(6)}`;
  },
};
