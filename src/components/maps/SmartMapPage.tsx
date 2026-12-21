import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  LocateFixed,
  Maximize2,
  Minimize2,
  MapPin,
  Search,
  SlidersHorizontal,
  X,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react';
import type { Landmark, MapBounds, MarketplaceListingView, SearchFilter, UserCostProfile } from '../../types/domain';
import { executeMarketplaceSearch } from '../../services/searchService';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  formatDistanceLocalized,
  formatShortPriceLocalized,
  getLocalizedDistrict,
  getLocalizedLandmarkName,
  getLocalizedListingTitle,
} from '../../i18n/content';
import {
  clearNearbyLocationSession,
  loadNearbyLocationSession,
  saveNearbyLocationSession,
} from '../../utils/locationSession';
import { ListingCard } from '../ListingCard';

export interface MapProviderConfig {
  id: 'osm-leaflet' | 'mapbox' | 'google-maps';
  name: string;
  tileUrl: string;
  attribution: string;
}

export const DEFAULT_MAP_PROVIDER: MapProviderConfig = {
  id: 'osm-leaflet',
  name: 'OpenStreetMap (Leaflet)',
  tileUrl: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
};

interface SmartMapPageProps {
  listings: MarketplaceListingView[];
  landmarks: Landmark[];
  costProfile: UserCostProfile;
  savedIds: string[];
  compareIds: string[];
  initialFilter: SearchFilter;
  synonyms: Record<string, string[]>;
  onFilterChange: (next: SearchFilter) => void;
  onToggleSave: (id: string) => void;
  onToggleCompare: (id: string) => void;
  onSelectListing: (listing: MarketplaceListingView) => void;
  onBookListing: (listing: MarketplaceListingView) => void;
  onBackToList: () => void;
}

interface MarkerCluster {
  key: string;
  lat: number;
  lng: number;
  items: MarketplaceListingView[];
}

function clusterListingsByGrid(items: MarketplaceListingView[], zoom: number): MarkerCluster[] {
  if (zoom >= 14) {
    return items.map((item) => ({
      key: item.id,
      lat: item.latitude!,
      lng: item.longitude!,
      items: [item],
    }));
  }
  const step = zoom >= 12 ? 0.015 : zoom >= 10 ? 0.05 : 0.25;
  const map = new Map<string, MarkerCluster>();
  for (const item of items) {
    const gLat = Math.round(item.latitude! / step);
    const gLng = Math.round(item.longitude! / step);
    const key = `${gLat}:${gLng}`;
    const existing = map.get(key);
    if (existing) {
      existing.items.push(item);
      existing.lat = existing.items.reduce((s, i) => s + i.latitude!, 0) / existing.items.length;
      existing.lng = existing.items.reduce((s, i) => s + i.longitude!, 0) / existing.items.length;
    } else {
      map.set(key, { key, lat: item.latitude!, lng: item.longitude!, items: [item] });
    }
  }
  return Array.from(map.values());
}

export default function SmartMapPage({
  listings,
  landmarks,
  costProfile,
  savedIds,
  compareIds,
  initialFilter,
  synonyms,
  onFilterChange,
  onToggleSave,
  onToggleCompare,
  onSelectListing,
  onBookListing,
  onBackToList,
}: SmartMapPageProps) {
  const { lang, tr } = useLanguage();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const circleRef = useRef<L.Circle | null>(null);

  const [filter, setFilter] = useState<SearchFilter>(() => {
    if (initialFilter.radiusKm && (initialFilter.latitude === undefined || initialFilter.longitude === undefined)) {
      const saved = loadNearbyLocationSession();
      if (saved) {
        return {
          ...initialFilter,
          latitude: saved.latitude,
          longitude: saved.longitude,
          radiusKm: initialFilter.radiusKm || saved.radiusKm,
          sortBy: initialFilter.sortBy || 'distance-asc',
        };
      }
    }
    return initialFilter;
  });
  const [roundedLocationLabel, setRoundedLocationLabel] = useState<string | null>(() => {
    const saved = loadNearbyLocationSession();
    return saved?.roundedLabel || null;
  });
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pendingBounds, setPendingBounds] = useState<MapBounds | null>(null);
  const [zoom, setZoom] = useState(12);
  const [fullscreen, setFullscreen] = useState(false);
  const [tileError, setTileError] = useState(false);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const searchResult = useMemo(
    () => executeMarketplaceSearch(listings, { ...filter, pageSize: 100 }, { costProfile, landmarks, synonyms }),
    [listings, filter, costProfile, landmarks, synonyms]
  );

  const mappableItems = useMemo(
    () => searchResult.completeItems.filter((i) => typeof i.listing.latitude === 'number' && typeof i.listing.longitude === 'number'),
    [searchResult.completeItems]
  );
  const missingCoordCount = searchResult.completeItems.length - mappableItems.length;

  const activeLandmark = useMemo(
    () => (filter.landmarkId ? landmarks.find((l) => l.id === filter.landmarkId) : undefined),
    [filter.landmarkId, landmarks]
  );

  const updateFilter = (patch: Partial<SearchFilter>) => {
    const next = { ...filter, ...patch };
    setFilter(next);
    onFilterChange(next);
  };

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const defaultLat = activeLandmark?.latitude ?? 10.7769;
    const defaultLng = activeLandmark?.longitude ?? 106.6951;

    const map = L.map(mapContainerRef.current, {
      center: [defaultLat, defaultLng],
      zoom: 12,
      zoomControl: true,
    });

    const tiles = L.tileLayer(DEFAULT_MAP_PROVIDER.tileUrl, {
      attribution: DEFAULT_MAP_PROVIDER.attribution,
      maxZoom: 19,
    });

    let errCount = 0;
    tiles.on('tileerror', () => {
      errCount += 1;
      if (errCount >= 3) setTileError(true);
    });
    tiles.on('load', () => {
      setTileError(false);
      errCount = 0;
    });
    tiles.addTo(map);

    markerLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    map.on('moveend zoomend', () => {
      setZoom(map.getZoom());
      const b = map.getBounds();
      setPendingBounds({
        north: b.getNorth(),
        south: b.getSouth(),
        east: b.getEast(),
        west: b.getWest(),
      });
    });

    return () => {
      map.remove();
      mapRef.current = null;
      markerLayerRef.current = null;
      circleRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (activeLandmark?.latitude && activeLandmark?.longitude) {
      map.setView([activeLandmark.latitude, activeLandmark.longitude], 13, { animate: true });
    } else if (filter.latitude && filter.longitude) {
      map.setView([filter.latitude, filter.longitude], 13, { animate: true });
    }
  }, [activeLandmark, filter.latitude, filter.longitude]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    window.setTimeout(() => map.invalidateSize(), 120);
  }, [fullscreen]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = markerLayerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();

    if (circleRef.current) {
      map.removeLayer(circleRef.current);
      circleRef.current = null;
    }

    const refLat = filter.latitude ?? activeLandmark?.latitude;
    const refLng = filter.longitude ?? activeLandmark?.longitude;
    if (refLat !== undefined && refLng !== undefined && filter.radiusKm && filter.radiusKm > 0) {
      circleRef.current = L.circle([refLat, refLng], {
        radius: filter.radiusKm * 1000,
        color: '#00A982',
        fillColor: '#00A982',
        fillOpacity: 0.08,
        weight: 2,
      }).addTo(map);
    }

    if (activeLandmark?.latitude && activeLandmark?.longitude) {
      const landmarkLabel = getLocalizedLandmarkName(activeLandmark, lang).slice(0, 24);
      const lmIcon = L.divIcon({
        className: 'nestra-price-marker',
        html: `<div style="background:#102A43;color:#fff;padding:4px 8px;border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap;border:2px solid #00A982;box-shadow:0 3px 10px rgba(0,0,0,0.22);">📍 ${landmarkLabel}</div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 14],
      });
      L.marker([activeLandmark.latitude, activeLandmark.longitude], { icon: lmIcon }).addTo(layer);
    }

    const clusters = clusterListingsByGrid(
      mappableItems.map((i) => i.listing),
      zoom
    );

    for (const c of clusters) {
      if (c.items.length > 1) {
        const minP = Math.min(...c.items.map((x) => x.price));
        const clusterText =
          lang === 'en'
            ? `${c.items.length} units · from ${formatShortPriceLocalized(minP, 'en')}`
            : `${c.items.length} phòng · từ ${formatShortPriceLocalized(minP, 'vi')}`;
        const clusterIcon = L.divIcon({
          className: 'nestra-price-marker',
          html: `<div class="nestra-price-pill" style="background:#102A43;color:#fff;border-color:#00A982;">${clusterText}</div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 12],
        });
        const m = L.marker([c.lat, c.lng], { icon: clusterIcon });
        m.on('click', () => {
          map.setView([c.lat, c.lng], Math.min(16, map.getZoom() + 2), { animate: true });
        });
        m.addTo(layer);
      } else {
        const item = c.items[0];
        const isActive = item.id === selectedId || item.id === hoveredId;
        const statusCls = item.isAgeing ? 'is-ageing' : isActive ? 'is-active' : item.verified ? 'is-verified' : '';
        const icon = L.divIcon({
          className: 'nestra-price-marker',
          html: `<div class="nestra-price-pill ${statusCls}">${formatShortPriceLocalized(item.price, lang)}</div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 12],
        });
        const marker = L.marker([c.lat, c.lng], { icon, zIndexOffset: isActive ? 500 : 0 });
        marker.on('click', () => {
          setSelectedId(item.id);
        });
        marker.addTo(layer);
      }
    }
  }, [mappableItems, zoom, hoveredId, selectedId, filter.latitude, filter.longitude, filter.radiusKm, activeLandmark, lang]);

  const handleGeolocate = () => {
    setGeoMessage(null);
    if (!navigator.geolocation) {
      setGeoMessage(
        tr(
          'Trình duyệt không hỗ trợ định vị. Bạn có thể chọn trường đại học hoặc khu vực thủ công.',
          'Your browser does not support geolocation. Please choose a university or area manually.'
        )
      );
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const radius = filter.radiusKm || 5;
        const stored = saveNearbyLocationSession(pos.coords.latitude, pos.coords.longitude, radius);
        setRoundedLocationLabel(stored.roundedLabel);
        updateFilter({
          landmarkId: undefined,
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          radiusKm: radius,
          sortBy: 'distance-asc',
          bounds: undefined,
        });
        setGeoMessage(
          tr(
            `Đã định vị gần vùng ~${stored.roundedLabel} (chỉ lưu trong phiên trình duyệt, không đưa tọa độ GPS chính xác lên URL).`,
            `Centered near ~${stored.roundedLabel} (session-only; exact GPS is never exposed in shareable URLs).`
          )
        );
      },
      () => {
        setGeoMessage(
          tr(
            'Bạn đã từ chối quyền định vị. Vui lòng chọn trường đại học hoặc kéo bản đồ để tìm.',
            'Location permission denied. Please choose a landmark or pan the map to search.'
          )
        );
      },
      { timeout: 8000 }
    );
  };

  const selectedEntry = useMemo(
    () => searchResult.completeItems.find((i) => i.listing.id === selectedId) || null,
    [searchResult.completeItems, selectedId]
  );

  return (
    <div className={`bg-[#F5F7FA] flex flex-col ${fullscreen ? 'fixed inset-0 z-50' : 'min-h-[calc(100vh-4rem)]'}`}>
      {/* Compact top filter bar */}
      <div className="bg-white border-b border-[#E2E8F0] px-4 py-3 space-y-2.5 shrink-0">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center gap-2.5 justify-between">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
            <button
              type="button"
              onClick={onBackToList}
              className="h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#102A43] hover:bg-[#F5F7FA] cursor-pointer"
            >
              ← {tr('Danh sách', 'List view')}
            </button>
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={filter.keyword || ''}
                onChange={(e) => updateFilter({ keyword: e.target.value || undefined })}
                placeholder={tr('Tìm quận, đường, tên tòa nhà...', 'Search district, street, building...')}
                className="w-full h-9 pl-8 pr-3 rounded-lg bg-[#F5F7FA] border border-[#E2E8F0] text-xs text-[#0F172A] focus:outline-none focus:border-[#00A982]"
              />
            </div>

            <select
              value={filter.landmarkId || ''}
              onChange={(e) =>
                updateFilter({
                  landmarkId: e.target.value || undefined,
                  latitude: undefined,
                  longitude: undefined,
                  radiusKm: e.target.value ? filter.radiusKm || 4 : undefined,
                  bounds: undefined,
                })
              }
              aria-label={tr('Chọn trường đại học hoặc mốc vị trí', 'Select a university or landmark')}
              className="h-9 px-2.5 rounded-lg bg-[#F5F7FA] border border-[#E2E8F0] text-xs text-[#0F172A] max-w-[220px] cursor-pointer"
            >
              <option value="">{tr('Tất cả địa điểm mốc', 'All landmarks')}</option>
              {landmarks.map((lm) => (
                <option key={lm.id} value={lm.id}>
                  {getLocalizedLandmarkName(lm, lang)}
                </option>
              ))}
            </select>

            {(filter.landmarkId || filter.latitude) && (
              <select
                value={filter.radiusKm || 4}
                onChange={(e) => updateFilter({ radiusKm: Number(e.target.value) })}
                aria-label={tr('Bán kính tìm kiếm', 'Search radius')}
                className="h-9 px-2.5 rounded-lg bg-[#E5F8F2] border border-[#00A982]/30 text-xs font-semibold text-[#007F64] cursor-pointer"
              >
                <option value={1}>{tr('Bán kính 1 km', 'Radius 1 km')}</option>
                <option value={2}>{tr('Bán kính 2 km', 'Radius 2 km')}</option>
                <option value={4}>{tr('Bán kính 4 km', 'Radius 4 km')}</option>
                <option value={6}>{tr('Bán kính 6 km', 'Radius 6 km')}</option>
                <option value={10}>{tr('Bán kính 10 km', 'Radius 10 km')}</option>
              </select>
            )}

            <button
              type="button"
              onClick={() => setShowFilters((p) => !p)}
              className="h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#102A43] hover:bg-[#F5F7FA] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {tr('Bộ lọc', 'Filters')}
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={handleGeolocate}
              className="h-9 px-3 rounded-lg bg-[#E5F8F2] text-[#007F64] font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#00A982] hover:text-white transition-colors"
            >
              <LocateFixed className="w-3.5 h-3.5" />
              {tr('Gần tôi', 'Near me')}
            </button>
            <button
              type="button"
              onClick={() => setFullscreen((p) => !p)}
              aria-label={fullscreen ? tr('Thu gọn bản đồ', 'Exit fullscreen') : tr('Mở toàn màn hình bản đồ', 'Fullscreen map')}
              className="h-9 w-9 rounded-lg border border-[#E2E8F0] text-[#102A43] flex items-center justify-center hover:bg-[#F5F7FA] cursor-pointer"
            >
              {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {showFilters && (
          <div className="max-w-[1440px] mx-auto pt-2 border-t border-[#E2E8F0] flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(filter.verifiedOnly)}
                onChange={(e) => updateFilter({ verifiedOnly: e.target.checked || undefined })}
                className="accent-[#00A982]"
              />
              {tr('Chỉ tin xác thực', 'Verified only')}
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(filter.availableOnly)}
                onChange={(e) => updateFilter({ availableOnly: e.target.checked || undefined })}
                className="accent-[#00A982]"
              />
              {tr('Còn trống ngay', 'Available now')}
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(filter.petAllowed)}
                onChange={(e) => updateFilter({ petAllowed: e.target.checked || undefined })}
                className="accent-[#00A982]"
              />
              {tr('Cho nuôi thú cưng', 'Pet-friendly')}
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span>{tr('Giá tối đa (triệu):', 'Max rent (M VND):')}</span>
              <input
                type="number"
                min={0}
                step={0.5}
                value={filter.maxRent ? filter.maxRent / 1_000_000 : ''}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  updateFilter({ minRent: 0, maxRent: v > 0 ? Math.round(v * 1_000_000) : undefined });
                }}
                placeholder={tr('VD: 5', 'e.g. 5')}
                className="w-20 h-7 px-2 rounded border border-[#E2E8F0] tabular-nums"
              />
            </label>
            {(filter.bounds || filter.landmarkId || filter.latitude || filter.maxRent || filter.verifiedOnly || filter.availableOnly || filter.petAllowed) && (
              <button
                type="button"
                onClick={() => {
                  clearNearbyLocationSession();
                  setRoundedLocationLabel(null);
                  setFilter({});
                  onFilterChange({});
                }}
                className="text-[#FF6846] font-semibold hover:underline cursor-pointer"
              >
                {tr('Xóa bộ lọc', 'Clear filters')}
              </button>
            )}
          </div>
        )}

        {roundedLocationLabel && filter.latitude !== undefined && !geoMessage && (
          <div className="max-w-[1440px] mx-auto text-[11px] text-[#007F64] bg-[#E5F8F2] px-3 py-1.5 rounded-lg flex items-center justify-between gap-2">
            <span>
              {tr(
                `Đang lọc quanh vị trí phiên (~${roundedLocationLabel}, bán kính ${filter.radiusKm || 5} km) · Ước tính đường chim bay.`,
                `Filtering near session area (~${roundedLocationLabel}, ${filter.radiusKm || 5} km radius) · Straight-line estimate.`
              )}
            </span>
            <button
              type="button"
              onClick={() => {
                clearNearbyLocationSession();
                setRoundedLocationLabel(null);
                updateFilter({ latitude: undefined, longitude: undefined, radiusKm: undefined });
              }}
              className="text-[#007F64] hover:underline cursor-pointer shrink-0"
            >
              {tr('Tắt vị trí', 'Clear location')}
            </button>
          </div>
        )}

        {geoMessage && (
          <div className="max-w-[1440px] mx-auto text-[11px] text-[#007F64] bg-[#E5F8F2] px-3 py-1.5 rounded-lg flex items-center justify-between">
            <span>{geoMessage}</span>
            <button type="button" onClick={() => setGeoMessage(null)} className="cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Main split view */}
      <div className="flex-1 flex flex-col lg:flex-row relative overflow-hidden">
        {/* Desktop Left List */}
        <aside className="hidden lg:flex lg:w-[440px] xl:w-[480px] flex-col border-r border-[#E2E8F0] bg-[#F5F7FA] overflow-y-auto max-h-[calc(100vh-8.5rem)] p-4 space-y-3">
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>
              <strong className="text-[#102A43] tabular-nums">{searchResult.completeItems.length}</strong>{' '}
              {tr('phòng phù hợp', 'matching homes')} ·{' '}
              <span className="tabular-nums">{mappableItems.length}</span>{' '}
              {tr('có tọa độ mẫu', 'mapped')}
            </span>
            <span className="text-[11px]">{tr('Khoảng cách: đường chim bay', 'Distance: straight line')}</span>
          </div>
          {missingCoordCount > 0 && (
            <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 px-3 py-2 rounded-lg">
              {tr(
                `${missingCoordCount} phòng chưa có tọa độ nên không hiển thị ghim trên bản đồ.`,
                `${missingCoordCount} listing(s) lack coordinates and are hidden from map pins.`
              )}
            </div>
          )}
          <div className="space-y-3">
            {searchResult.completeItems.map(({ listing, distanceKm }) => (
              <div
                key={listing.id}
                className={selectedId === listing.id ? 'ring-2 ring-[#00A982] rounded-2xl' : ''}
              >
                <ListingCard
                  listing={listing}
                  isSaved={savedIds.includes(listing.id)}
                  isCompared={compareIds.includes(listing.id)}
                  costProfile={costProfile}
                  distanceKm={distanceKm}
                  onToggleSave={onToggleSave}
                  onToggleCompare={onToggleCompare}
                  onSelect={(l) => onSelectListing(l as MarketplaceListingView)}
                  onBook={(l) => onBookListing(l as MarketplaceListingView)}
                  onHover={setHoveredId}
                />
              </div>
            ))}
            {searchResult.completeItems.length === 0 && (
              <div className="bg-white border border-[#E2E8F0] rounded-xl p-8 text-center text-sm text-[#64748B]">
                {tr(
                  'Không tìm thấy phòng phù hợp trong khu vực đang chọn. Hãy thu nhỏ bản đồ hoặc mở rộng bán kính.',
                  'No matching homes found in this area. Try zooming out or widening the search radius.'
                )}
              </div>
            )}
          </div>
        </aside>

        {/* Map Canvas */}
        <div className="flex-1 relative min-h-[460px] lg:min-h-[calc(100vh-8.5rem)]">
          <div ref={mapContainerRef} className="w-full h-full min-h-[460px] z-0" />

          {/* Demo GIS honesty badge */}
          <div className="absolute top-3 left-3 z-[400] bg-white/95 backdrop-blur border border-[#E2E8F0] rounded-lg px-2.5 py-1.5 text-[11px] text-[#334155] shadow-sm max-w-[290px]">
            {tr(
              'Tọa độ bản đồ ở chế độ mẫu gần đúng · Khoảng cách tính theo đường chim bay.',
              'Map pins use approximate demo coordinates · Straight-line distance estimates.'
            )}
          </div>

          {/* Search in current bounds CTA */}
          {pendingBounds && (
            <button
              type="button"
              onClick={() => {
                updateFilter({ bounds: pendingBounds, landmarkId: undefined, latitude: undefined, longitude: undefined });
                setPendingBounds(null);
              }}
              className="absolute top-3 right-3 z-[400] h-9 px-3.5 rounded-full bg-[#102A43] hover:bg-[#007F64] text-white text-xs font-semibold shadow-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {tr('Tìm trong khu vực này', 'Search this area')}
            </button>
          )}

          {/* Tile Error Fallback */}
          {tileError && (
            <div className="absolute inset-x-4 bottom-24 z-[450] bg-white border border-amber-300 rounded-xl p-3 shadow-lg flex items-start gap-2.5 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong>{tr('Không tải được nền bản đồ trực tuyến.', 'Unable to load online map tiles.')}</strong>{' '}
                {tr(
                  'Bạn vẫn có thể duyệt danh sách phòng đầy đủ và xem khoảng cách gần đúng ở chế độ Danh sách.',
                  'You can still browse all listings and approximate distances in List view.'
                )}
              </div>
            </div>
          )}

          {/* Selected Pin Floating Preview */}
          {selectedEntry && (
            <div className="absolute bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:w-[340px] z-[420] bg-white border border-[#E2E8F0] rounded-2xl shadow-2xl p-3 flex gap-3 items-start">
              <img
                src={selectedEntry.listing.images[0]}
                alt={getLocalizedListingTitle(selectedEntry.listing.id, selectedEntry.listing.title, lang)}
                className="w-24 h-24 rounded-xl object-cover shrink-0 bg-[#F5F7FA]"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-extrabold text-[#102A43] tabular-nums">
                    {formatShortPriceLocalized(selectedEntry.listing.price, lang)}/{tr('th', 'mo')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    aria-label={tr('Đóng xem nhanh', 'Close preview')}
                    className="text-[#64748B] hover:text-[#102A43] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs font-semibold text-[#0F172A] line-clamp-2">
                  {getLocalizedListingTitle(selectedEntry.listing.id, selectedEntry.listing.title, lang)}
                </p>
                <div className="text-[11px] text-[#64748B] flex items-center gap-1 truncate">
                  <MapPin className="w-3 h-3 text-[#00A982] shrink-0" />
                  <span>{getLocalizedDistrict(selectedEntry.listing.district, lang)}</span>
                  {selectedEntry.distanceKm !== null && (
                    <span className="text-[#007F64]">· {formatDistanceLocalized(selectedEntry.distanceKm, lang)}</span>
                  )}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onSelectListing(selectedEntry.listing)}
                    className="h-7 px-3 rounded-lg bg-[#00A982] text-white text-[11px] font-semibold cursor-pointer"
                  >
                    {tr('Xem chi tiết', 'View details')}
                  </button>
                  <button
                    type="button"
                    onClick={() => onBookListing(selectedEntry.listing)}
                    className="h-7 px-2.5 rounded-lg bg-[#E5F8F2] text-[#007F64] text-[11px] font-semibold cursor-pointer"
                  >
                    {tr('Đặt lịch', 'Book visit')}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Mobile Bottom Preview List */}
        <div className="lg:hidden bg-white border-t border-[#E2E8F0] p-3 overflow-x-auto flex gap-3 pb-safe">
          {searchResult.completeItems.slice(0, 8).map(({ listing, distanceKm }) => (
            <button
              key={listing.id}
              type="button"
              onClick={() => onSelectListing(listing)}
              className="w-[240px] shrink-0 text-left bg-[#F5F7FA] border border-[#E2E8F0] rounded-xl p-2 flex gap-2.5 cursor-pointer"
            >
              <img
                src={listing.images[0]}
                alt={getLocalizedListingTitle(listing.id, listing.title, lang)}
                className="w-16 h-16 rounded-lg object-cover shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[#102A43] tabular-nums">
                  {formatShortPriceLocalized(listing.price, lang)}/{tr('th', 'mo')}
                </div>
                <div className="text-[11px] font-semibold text-[#0F172A] line-clamp-2">
                  {getLocalizedListingTitle(listing.id, listing.title, lang)}
                </div>
                <div className="text-[10px] text-[#64748B] truncate">
                  {distanceKm !== null
                    ? formatDistanceLocalized(distanceKm, lang)
                    : getLocalizedDistrict(listing.district, lang)}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
