import type { MarketplaceListingView } from '../types/domain';

export type MapProviderId = 'OPENFREEMAP_VECTOR' | 'LEAFLET_OSM_RASTER' | 'MAP_UNAVAILABLE';

export type MapEngineState =
  | 'INITIALIZING'
  | 'LOADING_STYLE'
  | 'READY'
  | 'DEGRADED'
  | 'PROVIDER_ERROR'
  | 'WEBGL_UNAVAILABLE'
  | 'OFFLINE'
  | 'RETRYING';

export type MapStyleKey = 'standard' | 'minimal' | 'bright';

export interface MapStyleOption {
  key: MapStyleKey;
  labelVi: string;
  labelEn: string;
  styleUrl: string;
  supports3DBuildings: boolean;
}

export const OPENFREEMAP_STYLES: Readonly<Record<MapStyleKey, MapStyleOption>> = Object.freeze({
  standard: {
    key: 'standard',
    labelVi: 'Tiêu chuẩn',
    labelEn: 'Standard',
    styleUrl: 'https://tiles.openfreemap.org/styles/liberty',
    supports3DBuildings: true,
  },
  minimal: {
    key: 'minimal',
    labelVi: 'Tối giản',
    labelEn: 'Minimal',
    styleUrl: 'https://tiles.openfreemap.org/styles/positron',
    supports3DBuildings: false,
  },
  bright: {
    key: 'bright',
    labelVi: 'Sáng rõ',
    labelEn: 'Bright',
    styleUrl: 'https://tiles.openfreemap.org/styles/bright',
    supports3DBuildings: false,
  },
});

export const MAP_CONFIG = Object.freeze({
  defaultProvider: (() => {
    const raw = (import.meta.env?.VITE_MAP_PROVIDER || 'OPENFREEMAP').trim().toUpperCase();
    if (raw === 'LEAFLET' || raw === 'LEAFLET_OSM_RASTER') return 'LEAFLET_OSM_RASTER' as MapProviderId;
    return 'OPENFREEMAP_VECTOR' as MapProviderId;
  })(),
  defaultCenter: { lat: 10.7769, lng: 106.6951 }, // Ho Chi Minh City
  defaultZoom: 12.2,
  minZoom: 5,
  maxZoom: 19,
  fallbackOsmTileUrl: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  osmAttribution:
    '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
  openFreeMapAttribution:
    '<a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> · © <a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a> · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
  retry: {
    maxRetries: 2,
    timeoutMs: 9000,
    fallbackTileErrorThreshold: 4,
  },
  cluster: {
    radiusPx: 56,
    maxZoom: 14,
  },
  allowedRadiusKm: [0.5, 1, 2, 3, 5, 10] as const,
  features: {
    enable3DBuildingsToggle: true,
    enableStyleSwitcher: true,
    enableGeoJsonClustering: true,
    enableExternalDirections: true,
  },
});

export function isValidCoordinatePair(lat: unknown, lng: unknown): lat is number {
  if (typeof lat !== 'number' || typeof lng !== 'number') return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  if (lat === 0 && lng === 0) return false;
  return true;
}

export function hasValidCoords(listing: { latitude?: number; longitude?: number }): boolean {
  return (
    isValidCoordinatePair(listing.latitude, listing.longitude) &&
    typeof listing.longitude === 'number' &&
    Math.abs(listing.latitude!) <= 90 &&
    Math.abs(listing.longitude!) <= 180
  );
}

/**
 * Checks whether the current browser supports WebGL for MapLibre GL JS.
 * Safely returns false in SSR/headless environments without WebGL.
 */
export function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

export function resolveActiveMapProvider(input: {
  preferred?: MapProviderId;
  webglSupported: boolean;
  isOnline: boolean;
  primaryFailed: boolean;
  fallbackFailed: boolean;
}): { provider: MapProviderId; state: MapEngineState } {
  if (!input.isOnline) {
    return { provider: 'MAP_UNAVAILABLE', state: 'OFFLINE' };
  }
  if (input.primaryFailed && input.fallbackFailed) {
    return { provider: 'MAP_UNAVAILABLE', state: 'PROVIDER_ERROR' };
  }
  const preferred = input.preferred || MAP_CONFIG.defaultProvider;
  if (preferred === 'OPENFREEMAP_VECTOR') {
    if (!input.webglSupported) {
      if (input.fallbackFailed) return { provider: 'MAP_UNAVAILABLE', state: 'WEBGL_UNAVAILABLE' };
      return { provider: 'LEAFLET_OSM_RASTER', state: 'DEGRADED' };
    }
    if (input.primaryFailed) {
      return { provider: 'LEAFLET_OSM_RASTER', state: 'DEGRADED' };
    }
    return { provider: 'OPENFREEMAP_VECTOR', state: 'LOADING_STYLE' };
  }
  if (input.fallbackFailed) return { provider: 'MAP_UNAVAILABLE', state: 'PROVIDER_ERROR' };
  return { provider: 'LEAFLET_OSM_RASTER', state: 'LOADING_STYLE' };
}

export interface ListingFeatureProperties {
  listingId: string;
  propertyId: string;
  roomId: string;
  priceVnd: number;
  priceLabel: string;
  verified: boolean;
  isSaved: boolean;
  isSelected: boolean;
  isHovered: boolean;
  isAgeing: boolean;
  roomStatus: string;
}

export function buildListingsGeoJson(
  items: MarketplaceListingView[],
  savedIds: string[],
  selectedId: string | null,
  hoveredId: string | null,
  formatPrice: (priceVnd: number) => string
): GeoJSON.FeatureCollection<GeoJSON.Point, ListingFeatureProperties> {
  const savedSet = new Set(savedIds);
  const features: GeoJSON.Feature<GeoJSON.Point, ListingFeatureProperties>[] = [];
  for (const item of items) {
    if (!hasValidCoords(item)) continue;
    features.push({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [item.longitude!, item.latitude!],
      },
      properties: {
        listingId: item.id,
        propertyId: item.buildingId || item.id,
        roomId: item.roomId || item.id,
        priceVnd: item.price,
        priceLabel: formatPrice(item.price),
        verified: Boolean(item.verified),
        isSaved: savedSet.has(item.id),
        isSelected: item.id === selectedId,
        isHovered: item.id === hoveredId,
        isAgeing: Boolean(item.isAgeing),
        roomStatus: item.roomStatus || 'AVAILABLE',
      },
    });
  }
  return { type: 'FeatureCollection', features };
}

/**
 * Generates an accurate geodesic polygon circle approximation for radius visualization.
 * Clearly labeled in UI as straight-line (air) radius — NOT driving route.
 */
export function buildRadiusGeoJsonCircle(
  lat: number,
  lng: number,
  radiusKm: number,
  steps: number = 64
): GeoJSON.Feature<GeoJSON.Polygon> {
  const coords: [number, number][] = [];
  const earthRadiusKm = 6371;
  const radLat = (lat * Math.PI) / 180;
  const radLng = (lng * Math.PI) / 180;
  const angularDist = radiusKm / earthRadiusKm;

  for (let i = 0; i <= steps; i++) {
    const bearing = (i / steps) * 2 * Math.PI;
    const pLat = Math.asin(
      Math.sin(radLat) * Math.cos(angularDist) +
        Math.cos(radLat) * Math.sin(angularDist) * Math.cos(bearing)
    );
    const pLng =
      radLng +
      Math.atan2(
        Math.sin(bearing) * Math.sin(angularDist) * Math.cos(radLat),
        Math.cos(angularDist) - Math.sin(radLat) * Math.sin(pLat)
      );
    coords.push([(pLng * 180) / Math.PI, (pLat * 180) / Math.PI]);
  }

  return {
    type: 'Feature',
    properties: { radiusKm },
    geometry: {
      type: 'Polygon',
      coordinates: [coords],
    },
  };
}

/**
 * External directions link — NEVER fabricates road travel time or driving distance.
 */
export function buildExternalDirectionsUrl(
  lat: number,
  lng: number,
  provider: 'osm' | 'google' = 'google'
): string {
  if (provider === 'osm') {
    return `https://www.openstreetmap.org/directions?to=${lat.toFixed(6)},${lng.toFixed(6)}`;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(6)},${lng.toFixed(6)}`;
}
