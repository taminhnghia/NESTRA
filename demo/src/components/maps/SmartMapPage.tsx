import { useCallback, useMemo, useState } from 'react';
import {
  Box,
  ExternalLink,
  Heart,
  Layers,
  List,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Minimize2,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { Landmark, MapBounds, MarketplaceListingView, SearchFilter, UserCostProfile } from '../../types/domain';
import {
  buildExternalDirectionsUrl,
  hasValidCoords,
  MAP_CONFIG,
  OPENFREEMAP_STYLES,
  type MapEngineState,
  type MapProviderId,
  type MapStyleKey,
} from '../../config/mapConfig';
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
import { NestraMapCanvas } from './NestraMapCanvas';

export interface MapProviderConfig {
  id: 'openfreemap-vector' | 'osm-leaflet';
  name: string;
  tileUrl: string;
  attribution: string;
}

export const DEFAULT_MAP_PROVIDER: MapProviderConfig = {
  id: 'openfreemap-vector',
  name: 'OpenFreeMap (MapLibre GL JS)',
  tileUrl: OPENFREEMAP_STYLES.standard.styleUrl,
  attribution: MAP_CONFIG.openFreeMapAttribution,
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
  const [previousFilter, setPreviousFilter] = useState<SearchFilter | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [mobileMode, setMobileMode] = useState<'map' | 'list'>('map');
  const [styleKey, setStyleKey] = useState<MapStyleKey>('standard');
  const [enable3D, setEnable3D] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [mapStatus, setMapStatus] = useState<{ provider: MapProviderId; state: MapEngineState }>({
    provider: MAP_CONFIG.defaultProvider,
    state: 'INITIALIZING',
  });
  const [focusTarget, setFocusTarget] = useState<{ lat: number; lng: number; zoom?: number; seq: number } | null>(null);

  const searchResult = useMemo(
    () => executeMarketplaceSearch(listings, { ...filter, pageSize: 100 }, { costProfile, landmarks, synonyms }),
    [listings, filter, costProfile, landmarks, synonyms]
  );

  const mappableItems = useMemo(
    () => searchResult.completeItems.filter((i) => hasValidCoords(i.listing)),
    [searchResult.completeItems]
  );
  const missingCoordCount = searchResult.completeItems.length - mappableItems.length;

  const activeLandmark = useMemo(
    () => (filter.landmarkId ? landmarks.find((l) => l.id === filter.landmarkId) : undefined),
    [filter.landmarkId, landmarks]
  );

  const updateFilter = useCallback(
    (patch: Partial<SearchFilter>) => {
      setFilter((prev) => {
        const next = { ...prev, ...patch };
        onFilterChange(next);
        return next;
      });
    },
    [onFilterChange]
  );

  const handleBoundsChange = useCallback((bounds: MapBounds) => {
    setPendingBounds(bounds);
  }, []);

  const handleSelectListingId = useCallback(
    (id: string) => {
      setSelectedId(id);
      const found = searchResult.completeItems.find((i) => i.listing.id === id);
      if (found && hasValidCoords(found.listing)) {
        setFocusTarget((prev) => ({
          lat: found.listing.latitude!,
          lng: found.listing.longitude!,
          zoom: 15,
          seq: (prev?.seq || 0) + 1,
        }));
      }
    },
    [searchResult.completeItems]
  );

  const handleGeolocate = () => {
    setGeoMessage(null);
    if (!navigator.geolocation) {
      setGeoMessage(
        tr(
          'Trình duyệt không hỗ trợ định vị. Bạn có thể chọn trường đại học hoặc khu vực thủ công.',
          'Your browser does not support geolocation. Please select a landmark manually.'
        )
      );
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const radius = filter.radiusKm || 3;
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
        setFocusTarget((prev) => ({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          zoom: 13.5,
          seq: (prev?.seq || 0) + 1,
        }));
        setGeoMessage(
          tr(
            `Đã định vị gần vùng ~${stored.roundedLabel} (chỉ lưu trong phiên trình duyệt).`,
            `Centered near ~${stored.roundedLabel} (session-only approximate location).`
          )
        );
      },
      () => {
        setGeoMessage(
          tr(
            'Bạn đã từ chối quyền định vị. Vui lòng chọn mốc vị trí hoặc kéo bản đồ.',
            'Location permission denied. Choose a landmark or pan the map manually.'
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

  const hasDistanceFilter = Boolean(filter.landmarkId || filter.radiusKm || filter.latitude !== undefined);
  const mapOverlayNotice =
    mapStatus.state === 'PROVIDER_ERROR' || mapStatus.state === 'OFFLINE'
      ? tr('Bạn vẫn có thể tìm kiếm nơi ở.', 'You can still search homes.')
      : hasDistanceFilter
      ? tr('Vị trí gần đúng · Khoảng cách đường chim bay', 'Approximate location · Straight-line distance')
      : tr('Vị trí gần đúng trên bản đồ', 'Approximate location on map');

  return (
    <div className={`bg-[#F7F6F2] flex flex-col ${fullscreen ? 'fixed inset-0 z-50' : 'min-h-[calc(100vh-4rem)]'}`}>
      {/* Top sticky filter & map controls toolbar */}
      <div className="bg-white border-b border-[#E4EEE9] px-2.5 py-2 sm:px-4 sm:py-3 space-y-1.5 sm:space-y-2.5 shrink-0">
        <div className="max-w-[1440px] mx-auto flex flex-col lg:flex-row lg:flex-wrap lg:items-center gap-1.5 sm:gap-2 justify-between">
          <div className="flex flex-nowrap overflow-x-auto no-scrollbar lg:flex-wrap items-center gap-1.5 sm:gap-2 flex-1 min-w-0">
            <button
              type="button"
              onClick={onBackToList}
              className="shrink-0 h-8 sm:h-9 px-2.5 sm:px-3 rounded-lg border border-[#D8E1DC] text-xs font-semibold text-[#123D35] hover:bg-[#E4EEE9]/60 cursor-pointer whitespace-nowrap"
            >
              ← {tr('Danh sách', 'List')}
            </button>
            <div className="relative flex-1 min-w-[160px] max-w-xs shrink-0 sm:shrink">
              <Search className="w-3.5 h-3.5 text-[#5A6B70] absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={filter.keyword || ''}
                onChange={(e) => updateFilter({ keyword: e.target.value || undefined })}
                placeholder={tr('Tìm quận, đường, tòa nhà...', 'Search district, street, building...')}
                className="w-full h-8 sm:h-9 pl-8 pr-2.5 sm:pr-3 rounded-lg bg-[#F7F6F2] border border-[#D8E1DC] text-xs text-[#202C33] focus:outline-none focus:border-[#20A47B]"
              />
            </div>

            <select
              value={filter.landmarkId || ''}
              onChange={(e) => {
                const lm = landmarks.find((l) => l.id === e.target.value);
                updateFilter({
                  landmarkId: e.target.value || undefined,
                  latitude: undefined,
                  longitude: undefined,
                  radiusKm: e.target.value ? filter.radiusKm || 3 : undefined,
                  bounds: undefined,
                });
                if (lm && typeof lm.latitude === 'number' && typeof lm.longitude === 'number') {
                  setFocusTarget((prev) => ({
                    lat: lm.latitude!,
                    lng: lm.longitude!,
                    zoom: 13.5,
                    seq: (prev?.seq || 0) + 1,
                  }));
                }
              }}
              aria-label={tr('Chọn trường đại học hoặc mốc vị trí', 'Select landmark')}
              className="shrink-0 h-8 sm:h-9 px-2 sm:px-2.5 rounded-lg bg-[#F7F6F2] border border-[#D8E1DC] text-xs text-[#202C33] max-w-[145px] sm:max-w-[200px] cursor-pointer"
            >
              <option value="">{tr('Mọi địa điểm mốc', 'All landmarks')}</option>
              {landmarks.map((lm) => (
                <option key={lm.id} value={lm.id}>
                  {getLocalizedLandmarkName(lm, lang)}
                </option>
              ))}
            </select>

            {(filter.landmarkId || filter.latitude) && (
              <select
                value={filter.radiusKm || 3}
                onChange={(e) => updateFilter({ radiusKm: Number(e.target.value) })}
                aria-label={tr('Bán kính đường chim bay', 'Straight-line radius')}
                className="shrink-0 h-8 sm:h-9 px-2 sm:px-2.5 rounded-lg bg-[#E4EEE9] border border-[#20A47B]/30 text-xs font-semibold text-[#123D35] cursor-pointer"
              >
                {MAP_CONFIG.allowedRadiusKm.map((km) => (
                  <option key={km} value={km}>
                    {km < 1 ? `${km * 1000} m` : `${km} km`}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setShowFilters((p) => !p)}
              className="shrink-0 h-8 sm:h-9 px-2.5 sm:px-3 rounded-lg border border-[#D8E1DC] text-xs font-semibold text-[#123D35] hover:bg-[#E4EEE9]/60 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {tr('Bộ lọc', 'Filters')}
            </button>
          </div>

          <div className="flex items-center justify-between lg:justify-end gap-1.5 sm:gap-2 text-xs">
            {/* Mobile Map/List toggle */}
            <div className="inline-flex lg:hidden rounded-lg bg-[#F7F6F2] p-0.5 border border-[#D8E1DC]">
              <button
                type="button"
                onClick={() => setMobileMode('map')}
                className={`h-7 sm:h-8 px-2.5 rounded-md font-semibold inline-flex items-center gap-1 cursor-pointer ${
                  mobileMode === 'map' ? 'bg-white text-[#123D35] shadow-xs' : 'text-[#5A6B70]'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                {tr('Bản đồ', 'Map')}
              </button>
              <button
                type="button"
                onClick={() => setMobileMode('list')}
                className={`h-7 sm:h-8 px-2.5 rounded-md font-semibold inline-flex items-center gap-1 cursor-pointer ${
                  mobileMode === 'list' ? 'bg-white text-[#123D35] shadow-xs' : 'text-[#5A6B70]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                {tr('Danh sách', 'List')}
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleGeolocate}
                className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-lg bg-[#E4EEE9] text-[#123D35] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-[#123D35] hover:text-white transition-colors whitespace-nowrap"
              >
                <LocateFixed className="w-3.5 h-3.5" />
                {tr('Gần tôi', 'Near me')}
              </button>

              <button
                type="button"
                onClick={() => setFullscreen((p) => !p)}
                aria-label={fullscreen ? tr('Thu gọn bản đồ', 'Exit fullscreen') : tr('Mở toàn màn hình', 'Fullscreen')}
                className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg border border-[#D8E1DC] text-[#123D35] flex items-center justify-center hover:bg-[#E4EEE9]/60 cursor-pointer"
              >
                {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>

        {showFilters && (
          <div className="max-w-[1440px] mx-auto pt-2 border-t border-[#E4EEE9] flex flex-wrap items-center gap-3 text-xs text-[#202C33]">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(filter.verifiedOnly)}
                onChange={(e) => updateFilter({ verifiedOnly: e.target.checked || undefined })}
                className="accent-[#123D35]"
              />
              {tr('Chỉ tin xác thực', 'Verified only')}
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(filter.availableOnly)}
                onChange={(e) => updateFilter({ availableOnly: e.target.checked || undefined })}
                className="accent-[#123D35]"
              />
              {tr('Còn trống ngay', 'Available now')}
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(filter.petAllowed)}
                onChange={(e) => updateFilter({ petAllowed: e.target.checked || undefined })}
                className="accent-[#123D35]"
              />
              {tr('Cho nuôi thú cưng', 'Pet-friendly')}
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span>{tr('Giá tối đa (triệu):', 'Max rent (M):')}</span>
              <input
                type="number"
                min={0}
                step={0.5}
                value={filter.maxRent ? filter.maxRent / 1_000_000 : ''}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  updateFilter({ minRent: 0, maxRent: v > 0 ? Math.round(v * 1_000_000) : undefined });
                }}
                placeholder="5"
                className="w-20 h-7 px-2 rounded border border-[#D8E1DC] tabular-nums bg-white"
              />
            </label>
            {previousFilter && (
              <button
                type="button"
                onClick={() => {
                  setFilter(previousFilter);
                  onFilterChange(previousFilter);
                  setPreviousFilter(null);
                }}
                className="text-[#123D35] font-semibold hover:underline cursor-pointer"
              >
                {tr('Quay lại tìm kiếm trước', 'Previous search')}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                clearNearbyLocationSession();
                setRoundedLocationLabel(null);
                setPendingBounds(null);
                setFilter({});
                onFilterChange({});
              }}
              className="text-[#9A6700] font-semibold hover:underline cursor-pointer"
            >
              {tr('Đặt lại bản đồ', 'Reset map')}
            </button>
          </div>
        )}

        {(geoMessage || (roundedLocationLabel && filter.latitude !== undefined)) && (
          <div className="max-w-[1440px] mx-auto text-[11px] text-[#123D35] bg-[#E4EEE9] px-3 py-1.5 rounded-lg flex items-center justify-between gap-2">
            <span>
              {geoMessage ||
                tr(
                  `Đang lọc quanh vùng ~${roundedLocationLabel} (${filter.radiusKm || 3} km · đường chim bay).`,
                  `Filtering near ~${roundedLocationLabel} (${filter.radiusKm || 3} km straight-line radius).`
                )}
            </span>
            <button
              type="button"
              onClick={() => {
                setGeoMessage(null);
                clearNearbyLocationSession();
                setRoundedLocationLabel(null);
                updateFilter({ latitude: undefined, longitude: undefined, radiusKm: undefined });
              }}
              className="cursor-pointer shrink-0"
              aria-label={tr('Đóng', 'Close')}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Main Split Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row relative overflow-hidden">
        {/* Property List Panel */}
        <aside
          className={`${
            mobileMode === 'list' ? 'flex' : 'hidden'
          } lg:flex lg:w-[430px] xl:w-[470px] flex-col border-r border-[#E4EEE9] bg-[#F7F6F2] overflow-y-auto max-h-[calc(100vh-8.5rem)] p-4 space-y-3`}
        >
          <div className="flex items-center justify-between text-xs text-[#5A6B70]">
            <span>
              <strong className="text-[#123D35] tabular-nums">{searchResult.completeItems.length}</strong>{' '}
              {tr('nơi ở phù hợp', 'matching homes')} ·{' '}
              <span className="tabular-nums">{mappableItems.length}</span> {tr('hiển thị ghim', 'mapped')}
            </span>
            <span className="text-[11px]">{tr('Đường chim bay', 'Straight-line')}</span>
          </div>
          {missingCoordCount > 0 && (
            <div className="text-[11px] text-[#7A5410] bg-[#FAF3E6] border border-[#D5B47C]/50 px-3 py-2 rounded-xl">
              {tr(
                `${missingCoordCount} phòng chưa có tọa độ hợp lệ nên chỉ hiển thị trong danh sách.`,
                `${missingCoordCount} listing(s) lack valid coordinates and appear in list view only.`
              )}
            </div>
          )}
          <div className="space-y-3">
            {searchResult.completeItems.map(({ listing, distanceKm }) => (
              <div
                key={listing.id}
                onClick={() => handleSelectListingId(listing.id)}
                className={selectedId === listing.id ? 'ring-2 ring-[#20A47B] rounded-2xl' : ''}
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
              <div className="bg-white border border-[#E4EEE9] rounded-2xl p-8 text-center text-sm text-[#5A6B70]">
                {tr(
                  'Không tìm thấy phòng phù hợp trong khu vực này. Hãy thu nhỏ bản đồ hoặc mở rộng bán kính.',
                  'No matching homes found in this area. Try zooming out or widening the radius.'
                )}
              </div>
            )}
          </div>
        </aside>

        {/* Map Canvas Panel */}
        <div
          className={`${
            mobileMode === 'map' ? 'block' : 'hidden'
          } lg:block flex-1 relative min-h-[460px] lg:min-h-[calc(100vh-8.5rem)]`}
        >
          <NestraMapCanvas
            listings={mappableItems.map((i) => i.listing)}
            savedIds={savedIds}
            selectedId={selectedId}
            hoveredId={hoveredId}
            activeLandmark={activeLandmark}
            centerLat={filter.latitude}
            centerLng={filter.longitude}
            radiusKm={filter.radiusKm}
            styleKey={styleKey}
            enable3DBuildings={enable3D}
            lang={lang}
            onSelectListingId={handleSelectListingId}
            onBoundsChange={handleBoundsChange}
            onStateChange={setMapStatus}
            focusTarget={focusTarget}
          />

          {/* Top-left floating style switcher */}
          <div className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3 z-[400] flex flex-col gap-1.5 max-w-[calc(100%-20px)] sm:max-w-[320px]">
            <div className="bg-white/95 backdrop-blur-sm border border-[#E4EEE9] rounded-xl p-0.5 sm:p-1 shadow-sm inline-flex items-center gap-0.5 sm:gap-1 text-[10px] sm:text-[11px] overflow-x-auto no-scrollbar">
              <Layers className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#123D35] ml-1.5 mr-0.5 shrink-0" />
              {(['standard', 'minimal', 'bright'] as MapStyleKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStyleKey(key)}
                  className={`px-2 py-1 rounded-lg font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    styleKey === key ? 'bg-[#123D35] text-white' : 'text-[#202C33] hover:bg-[#E4EEE9]'
                  }`}
                >
                  {lang === 'en' ? OPENFREEMAP_STYLES[key].labelEn : OPENFREEMAP_STYLES[key].labelVi}
                </button>
              ))}
              {mapStatus.provider === 'OPENFREEMAP_VECTOR' && styleKey === 'standard' && (
                <button
                  type="button"
                  onClick={() => setEnable3D((v) => !v)}
                  className={`px-2 py-1 rounded-lg font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                    enable3D ? 'bg-[#20A47B] text-white' : 'text-[#123D35] hover:bg-[#E4EEE9]'
                  }`}
                  title={tr('Hiển thị khối nhà 3D (khi dữ liệu hỗ trợ)', 'Toggle 3D buildings where data permits')}
                >
                  <Box className="w-3 h-3" />
                  3D
                </button>
              )}
            </div>
            <div className="hidden sm:block bg-white/90 border border-[#E4EEE9] rounded-lg px-2.5 py-1 text-[11px] text-[#5A6B70] w-fit">
              {mapOverlayNotice}
            </div>
          </div>

          {/* Mobile compact bottom-left map notice (avoids colliding with style switcher) */}
          <div className="sm:hidden absolute bottom-3 left-2.5 z-[390] bg-white/90 backdrop-blur-xs border border-[#E4EEE9] rounded-md px-2 py-0.5 text-[10px] text-[#5A6B70] max-w-[calc(100%-64px)] truncate pointer-events-none">
            {mapOverlayNotice}
          </div>

          {/* Search this area button */}
          {pendingBounds && (
            <button
              type="button"
              onClick={() => {
                setPreviousFilter(filter);
                updateFilter({
                  bounds: pendingBounds,
                  landmarkId: undefined,
                  latitude: undefined,
                  longitude: undefined,
                });
                setPendingBounds(null);
              }}
              className="absolute top-3 right-3 z-[400] h-9 px-3.5 rounded-full bg-[#123D35] hover:bg-[#20A47B] text-white text-xs font-semibold shadow-md inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {tr('Tìm trong khu vực này', 'Search this area')}
            </button>
          )}

          {/* Selected Property Floating Preview Card */}
          {selectedEntry && (
            <div className="absolute bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:w-[360px] z-[420] bg-white border border-[#E4EEE9] rounded-2xl shadow-xl p-3 flex gap-3 items-start nestra-scale-in">
              <img
                src={selectedEntry.listing.images[0]}
                alt={getLocalizedListingTitle(selectedEntry.listing.id, selectedEntry.listing.title, lang)}
                referrerPolicy="no-referrer"
                className="w-24 h-24 rounded-xl object-cover shrink-0 bg-[#E4EEE9]"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-bold text-[#123D35] tabular-nums">
                    {formatShortPriceLocalized(selectedEntry.listing.price, lang)}/{tr('th', 'mo')}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onToggleSave(selectedEntry.listing.id)}
                      aria-label={tr('Lưu tin', 'Save listing')}
                      className="p-1 text-[#5A6B70] hover:text-[#123D35] cursor-pointer"
                    >
                      <Heart
                        className={`w-4 h-4 ${
                          savedIds.includes(selectedEntry.listing.id) ? 'fill-[#D5B47C] text-[#123D35]' : ''
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedId(null)}
                      aria-label={tr('Đóng xem nhanh', 'Close')}
                      className="p-1 text-[#5A6B70] hover:text-[#123D35] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <p className="text-xs font-semibold text-[#202C33] line-clamp-2">
                  {getLocalizedListingTitle(selectedEntry.listing.id, selectedEntry.listing.title, lang)}
                </p>
                <div className="text-[11px] text-[#5A6B70] flex items-center gap-1 truncate">
                  <MapPin className="w-3 h-3 text-[#20A47B] shrink-0" />
                  <span>{getLocalizedDistrict(selectedEntry.listing.district, lang)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{selectedEntry.listing.area} m²</span>
                  {selectedEntry.distanceKm !== null && (
                    <span className="text-[#123D35]">· {formatDistanceLocalized(selectedEntry.distanceKm, lang)}</span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => onSelectListing(selectedEntry.listing)}
                    className="h-7 px-3 rounded-lg bg-[#123D35] hover:bg-[#194F45] text-white text-[11px] font-semibold cursor-pointer"
                  >
                    {tr('Xem chi tiết', 'Details')}
                  </button>
                  <button
                    type="button"
                    onClick={() => onBookListing(selectedEntry.listing)}
                    className="h-7 px-2.5 rounded-lg bg-[#E4EEE9] text-[#123D35] text-[11px] font-semibold cursor-pointer"
                  >
                    {tr('Đặt lịch', 'Book visit')}
                  </button>
                  {hasValidCoords(selectedEntry.listing) && (
                    <a
                      href={buildExternalDirectionsUrl(
                        selectedEntry.listing.latitude!,
                        selectedEntry.listing.longitude!
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="h-7 px-2 rounded-lg border border-[#D8E1DC] text-[#202C33] text-[11px] font-medium inline-flex items-center gap-1 hover:bg-[#F7F6F2]"
                    >
                      <ExternalLink className="w-3 h-3" />
                      {tr('Chỉ đường', 'Directions')}
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
