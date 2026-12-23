const SESSION_KEY = 'nestra_nearby_location_v14';

export interface StoredNearbyLocation {
  // Stored in sessionStorage only — NEVER leaked into shareable URLs!
  latitude: number;
  longitude: number;
  radiusKm: number;
  roundedLabel: string;
  updatedAt: string;
}

export function saveNearbyLocationSession(latitude: number, longitude: number, radiusKm = 5): StoredNearbyLocation {
  const payload: StoredNearbyLocation = {
    latitude,
    longitude,
    radiusKm,
    // Rounded display label safe for UI badges (~1.1km precision)
    roundedLabel: `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`,
    updatedAt: new Date().toISOString(),
  };
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors in restricted contexts
  }
  return payload;
}

export function loadNearbyLocationSession(): StoredNearbyLocation | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredNearbyLocation;
    if (
      typeof parsed?.latitude === 'number' &&
      typeof parsed?.longitude === 'number' &&
      Number.isFinite(parsed.latitude) &&
      Number.isFinite(parsed.longitude)
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearNearbyLocationSession(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

/**
 * Strips any accidental raw GPS query parameters before generating a shareable URL.
 */
export function stripSensitiveLocationParams(search: string): string {
  const p = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  p.delete('lat');
  p.delete('lng');
  p.delete('latitude');
  p.delete('longitude');
  p.delete('gps');
  return p.toString();
}
