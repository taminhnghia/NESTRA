import { useEffect, useRef, useState } from 'react';
import {
  buildListingsGeoJson,
  buildRadiusGeoJsonCircle,
  detectWebGLSupport,
  MAP_CONFIG,
  OPENFREEMAP_STYLES,
  resolveActiveMapProvider,
  type MapEngineState,
  type MapProviderId,
  type MapStyleKey,
} from '../../config/mapConfig';
import type { Landmark, MapBounds, MarketplaceListingView } from '../../types/domain';
import { formatShortPriceLocalized, getLocalizedLandmarkName } from '../../i18n/content';
import { AlertTriangle, RefreshCw, WifiOff } from 'lucide-react';

export interface NestraMapCanvasProps {
  listings: MarketplaceListingView[];
  savedIds: string[];
  selectedId: string | null;
  hoveredId: string | null;
  activeLandmark?: Landmark;
  centerLat?: number;
  centerLng?: number;
  radiusKm?: number;
  styleKey: MapStyleKey;
  enable3DBuildings: boolean;
  lang: 'vi' | 'en';
  onSelectListingId: (id: string) => void;
  onBoundsChange: (bounds: MapBounds, zoom: number) => void;
  onStateChange?: (info: { provider: MapProviderId; state: MapEngineState }) => void;
  focusTarget?: { lat: number; lng: number; zoom?: number; seq: number } | null;
}

const SOURCE_ID = 'nestra-listings';
const RADIUS_SOURCE_ID = 'nestra-radius';
const LAYER_3D_ID = 'nestra-3d-buildings';

export function NestraMapCanvas({
  listings,
  savedIds,
  selectedId,
  hoveredId,
  activeLandmark,
  centerLat,
  centerLng,
  radiusKm,
  styleKey,
  enable3DBuildings,
  lang,
  onSelectListingId,
  onBoundsChange,
  onStateChange,
  focusTarget,
}: NestraMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const maplibreRef = useRef<import('maplibre-gl').Map | null>(null);
  const leafletRef = useRef<import('leaflet').Map | null>(null);
  const leafletLayerRef = useRef<import('leaflet').LayerGroup | null>(null);
  const leafletCircleRef = useRef<import('leaflet').Circle | null>(null);
  const retryCountRef = useRef(0);

  const [provider, setProvider] = useState<MapProviderId>(() =>
    detectWebGLSupport() ? MAP_CONFIG.defaultProvider : 'LEAFLET_OSM_RASTER'
  );
  const [engineState, setEngineState] = useState<MapEngineState>('INITIALIZING');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [styleReadySeq, setStyleReadySeq] = useState(0);
  const [attemptKey, setAttemptKey] = useState(0);

  const onSelectRef = useRef(onSelectListingId);
  onSelectRef.current = onSelectListingId;
  const onBoundsRef = useRef(onBoundsChange);
  onBoundsRef.current = onBoundsChange;

  const emitState = (nextProvider: MapProviderId, nextState: MapEngineState) => {
    setProvider(nextProvider);
    setEngineState(nextState);
    onStateChange?.({ provider: nextProvider, state: nextState });
  };

  // Monitor online/offline transitions
  useEffect(() => {
    const handleOffline = () => emitState('MAP_UNAVAILABLE', 'OFFLINE');
    const handleOnline = () => {
      retryCountRef.current = 0;
      setAttemptKey((k) => k + 1);
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  // Initialize Primary MapLibre GL JS (OpenFreeMap) OR Fallback Leaflet (OSM Raster)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let cancelled = false;
    let resizeObserver: ResizeObserver | null = null;
    let styleTimeoutId: number | null = null;

    const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
    const webgl = detectWebGLSupport();
    const initial = resolveActiveMapProvider({
      preferred: provider === 'LEAFLET_OSM_RASTER' ? 'LEAFLET_OSM_RASTER' : MAP_CONFIG.defaultProvider,
      webglSupported: webgl,
      isOnline,
      primaryFailed: false,
      fallbackFailed: false,
    });

    if (initial.provider === 'MAP_UNAVAILABLE') {
      emitState('MAP_UNAVAILABLE', initial.state);
      setErrorMessage(
        initial.state === 'OFFLINE'
          ? 'Thiết bị đang ngoại tuyến. Bạn vẫn có thể duyệt danh sách phòng đã tải.'
          : 'Không thể khởi tạo nền bản đồ trực tuyến.'
      );
      return;
    }

    const initLat = focusTarget?.lat ?? centerLat ?? activeLandmark?.latitude ?? MAP_CONFIG.defaultCenter.lat;
    const initLng = focusTarget?.lng ?? centerLng ?? activeLandmark?.longitude ?? MAP_CONFIG.defaultCenter.lng;
    const initZoom = focusTarget?.zoom ?? MAP_CONFIG.defaultZoom;

    const cleanupEngines = () => {
      if (styleTimeoutId !== null) window.clearTimeout(styleTimeoutId);
      resizeObserver?.disconnect();
      if (maplibreRef.current) {
        maplibreRef.current.remove();
        maplibreRef.current = null;
      }
      if (leafletRef.current) {
        leafletRef.current.remove();
        leafletRef.current = null;
        leafletLayerRef.current = null;
        leafletCircleRef.current = null;
      }
    };

    const bootMapLibre = async () => {
      emitState('OPENFREEMAP_VECTOR', 'LOADING_STYLE');
      setErrorMessage(null);
      try {
        const [maplibregl, workerUrlMod] = await Promise.all([
          import('maplibre-gl'),
          import('maplibre-gl/dist/maplibre-gl-worker.mjs?url'),
          import('maplibre-gl/dist/maplibre-gl.css'),
        ]);
        if (cancelled || !containerRef.current) return;

        // Explicitly register the bundled module worker URL so Vite dev (.vite/deps) and prod never 404
        const workerUrl = workerUrlMod.default;
        if (workerUrl && typeof maplibregl.setWorkerUrl === 'function') {
          maplibregl.setWorkerUrl(workerUrl);
        }

        const styleDef = OPENFREEMAP_STYLES[styleKey] || OPENFREEMAP_STYLES.standard;
        const map = new maplibregl.Map({
          container: containerRef.current,
          style: styleDef.styleUrl,
          center: [initLng, initLat],
          zoom: initZoom,
          minZoom: MAP_CONFIG.minZoom,
          maxZoom: MAP_CONFIG.maxZoom,
          attributionControl: { compact: true },
        });
        maplibreRef.current = map;

        map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'bottom-right');

        styleTimeoutId = window.setTimeout(() => {
          if (cancelled || !maplibreRef.current) return;
          if (!map.isStyleLoaded()) {
            triggerPrimaryFallback('Hết thời gian tải nền bản đồ vector OpenFreeMap.');
          }
        }, MAP_CONFIG.retry.timeoutMs);

        map.on('load', () => {
          if (cancelled) return;
          if (styleTimeoutId !== null) window.clearTimeout(styleTimeoutId);
          retryCountRef.current = 0;
          emitState('OPENFREEMAP_VECTOR', 'READY');
          setStyleReadySeq((s) => s + 1);
          map.resize();
        });

        map.on('moveend', () => {
          if (cancelled) return;
          const b = map.getBounds();
          onBoundsRef.current(
            {
              north: b.getNorth(),
              south: b.getSouth(),
              east: b.getEast(),
              west: b.getWest(),
            },
            map.getZoom()
          );
        });

        let styleErrorHandled = false;
        map.on('error', () => {
          if (cancelled || styleErrorHandled) return;
          // Ignore minor glyph/sprite warnings if map style already loaded cleanly
          if (map.isStyleLoaded()) return;
          styleErrorHandled = true;
          triggerPrimaryFallback('Không thể tải style OpenFreeMap vector.');
        });

        resizeObserver = new ResizeObserver(() => {
          if (!cancelled && maplibreRef.current) {
            maplibreRef.current.resize();
          }
        });
        resizeObserver.observe(containerRef.current);
      } catch {
        if (!cancelled) {
          triggerPrimaryFallback('Không thể khởi tạo MapLibre GL JS trên trình duyệt này.');
        }
      }
    };

    const triggerPrimaryFallback = (reason: string) => {
      if (styleTimeoutId !== null) window.clearTimeout(styleTimeoutId);
      if (retryCountRef.current < MAP_CONFIG.retry.maxRetries) {
        retryCountRef.current += 1;
        emitState('OPENFREEMAP_VECTOR', 'RETRYING');
        window.setTimeout(() => {
          if (!cancelled) setAttemptKey((k) => k + 1);
        }, 600);
        return;
      }
      setErrorMessage(
        lang === 'en'
          ? `OpenFreeMap unavailable (${reason}). Switched to OpenStreetMap fallback.`
          : `Nền vector tạm gián đoạn (${reason}). Đã chuyển sang nền dự phòng OpenStreetMap.`
      );
      emitState('LEAFLET_OSM_RASTER', 'DEGRADED');
    };

    const bootLeafletFallback = async () => {
      emitState('LEAFLET_OSM_RASTER', 'LOADING_STYLE');
      try {
        const [L] = await Promise.all([
          import('leaflet'),
          import('leaflet/dist/leaflet.css'),
        ]);
        if (cancelled || !containerRef.current) return;

        const map = L.map(containerRef.current, {
          center: [initLat, initLng],
          zoom: Math.round(initZoom),
          zoomControl: true,
        });

        // Compliant direct OSM tile URL without legacy {s} shard warning
        const tiles = L.tileLayer(MAP_CONFIG.fallbackOsmTileUrl, {
          attribution: MAP_CONFIG.osmAttribution,
          maxZoom: MAP_CONFIG.maxZoom,
          crossOrigin: true,
        });

        let errCount = 0;
        let loadedAny = false;
        tiles.on('tileload', () => {
          if (cancelled) return;
          loadedAny = true;
          errCount = 0;
          emitState('LEAFLET_OSM_RASTER', 'READY');
        });
        tiles.on('tileerror', () => {
          if (cancelled) return;
          errCount += 1;
          if (!loadedAny && errCount >= MAP_CONFIG.retry.fallbackTileErrorThreshold) {
            emitState('MAP_UNAVAILABLE', 'PROVIDER_ERROR');
            setErrorMessage(
              lang === 'en'
                ? 'Both OpenFreeMap and OpenStreetMap tile providers are unreachable. List search remains fully available.'
                : 'Cả OpenFreeMap và nền dự phòng OpenStreetMap đều chưa tải được. Bạn vẫn có thể tìm và xem phòng ở danh sách bên cạnh.'
            );
          }
        });
        tiles.addTo(map);

        leafletLayerRef.current = L.layerGroup().addTo(map);
        leafletRef.current = map;

        // Fix P0 root cause: guarantee invalidateSize after flex layout & every container resize
        window.requestAnimationFrame(() => map.invalidateSize());
        window.setTimeout(() => {
          if (!cancelled && leafletRef.current) leafletRef.current.invalidateSize();
        }, 250);

        resizeObserver = new ResizeObserver(() => {
          if (!cancelled && leafletRef.current) leafletRef.current.invalidateSize();
        });
        resizeObserver.observe(containerRef.current);

        map.on('moveend zoomend', () => {
          if (cancelled) return;
          const b = map.getBounds();
          onBoundsRef.current(
            {
              north: b.getNorth(),
              south: b.getSouth(),
              east: b.getEast(),
              west: b.getWest(),
            },
            map.getZoom()
          );
        });
        setStyleReadySeq((s) => s + 1);
      } catch {
        if (!cancelled) {
          emitState('MAP_UNAVAILABLE', 'PROVIDER_ERROR');
          setErrorMessage('Không thể khởi tạo bản đồ dự phòng. Vui lòng dùng chế độ danh sách.');
        }
      }
    };

    if (initial.provider === 'OPENFREEMAP_VECTOR') {
      void bootMapLibre();
    } else {
      void bootLeafletFallback();
    }

    return () => {
      cancelled = true;
      cleanupEngines();
    };
  }, [provider, attemptKey]);

  // Switch OpenFreeMap style cleanly
  useEffect(() => {
    const map = maplibreRef.current;
    if (!map || provider !== 'OPENFREEMAP_VECTOR') return;
    const styleDef = OPENFREEMAP_STYLES[styleKey];
    if (!styleDef) return;
    if (!map.isStyleLoaded()) return;
    map.setStyle(styleDef.styleUrl);
    map.once('style.load', () => {
      setStyleReadySeq((s) => s + 1);
    });
  }, [styleKey, provider]);

  // Synchronize GeoJSON source, clustering, 3D buildings, and radius circle in MapLibre
  useEffect(() => {
    const map = maplibreRef.current;
    if (!map || provider !== 'OPENFREEMAP_VECTOR' || styleReadySeq === 0) return;

    const geoJson = buildListingsGeoJson(listings, savedIds, selectedId, hoveredId, (price) =>
      formatShortPriceLocalized(price, lang)
    );

    const existingSource = map.getSource(SOURCE_ID) as import('maplibre-gl').GeoJSONSource | undefined;
    if (existingSource) {
      existingSource.setData(geoJson);
    } else if (map.isStyleLoaded()) {
      map.addSource(SOURCE_ID, {
        type: 'geojson',
        data: geoJson,
        cluster: MAP_CONFIG.features.enableGeoJsonClustering,
        clusterRadius: MAP_CONFIG.cluster.radiusPx,
        clusterMaxZoom: MAP_CONFIG.cluster.maxZoom,
        clusterProperties: {
          minPrice: ['min', ['get', 'priceVnd']],
        },
      });

      // Cluster circles
      map.addLayer({
        id: 'nestra-clusters',
        type: 'circle',
        source: SOURCE_ID,
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': '#123D35',
          'circle-stroke-color': '#E4EEE9',
          'circle-stroke-width': 2.5,
          'circle-radius': ['step', ['get', 'point_count'], 20, 10, 24, 30, 29],
        },
      });

      map.addLayer({
        id: 'nestra-cluster-count',
        type: 'symbol',
        source: SOURCE_ID,
        filter: ['has', 'point_count'],
        layout: {
          'text-field': ['to-string', ['get', 'point_count']],
          'text-size': 12,
          'text-allow-overlap': true,
        },
        paint: {
          'text-color': '#FFFFFF',
        },
      });

      // Individual listing points (GPU vector layer — fast for 10,000+ listings)
      map.addLayer({
        id: 'nestra-points-bg',
        type: 'circle',
        source: SOURCE_ID,
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-radius': [
            'case',
            ['get', 'isSelected'], 16,
            ['get', 'isHovered'], 14,
            11,
          ],
          'circle-color': [
            'case',
            ['get', 'isSelected'], '#123D35',
            ['get', 'isSaved'], '#D5B47C',
            ['get', 'isAgeing'], '#D97706',
            '#20A47B',
          ],
          'circle-stroke-color': '#FFFFFF',
          'circle-stroke-width': 2.5,
        },
      });

      map.addLayer({
        id: 'nestra-points-label',
        type: 'symbol',
        source: SOURCE_ID,
        filter: ['!', ['has', 'point_count']],
        layout: {
          'text-field': ['get', 'priceLabel'],
          'text-size': 11,
          'text-offset': [0, 1.85],
          'text-anchor': 'top',
          'text-optional': true,
        },
        paint: {
          'text-color': '#123D35',
          'text-halo-color': '#FFFFFF',
          'text-halo-width': 1.8,
        },
      });

      map.on('click', 'nestra-clusters', async (e) => {
        const feature = e.features?.[0];
        if (!feature || feature.geometry.type !== 'Point') return;
        const clusterId = feature.properties?.cluster_id as number | undefined;
        const src = map.getSource(SOURCE_ID) as import('maplibre-gl').GeoJSONSource | undefined;
        if (!src || clusterId === undefined) return;
        try {
          const nextZoom = await src.getClusterExpansionZoom(clusterId);
          map.easeTo({
            center: feature.geometry.coordinates as [number, number],
            zoom: nextZoom,
            duration: 360,
          });
        } catch {
          map.easeTo({
            center: feature.geometry.coordinates as [number, number],
            zoom: Math.min(16, map.getZoom() + 2),
          });
        }
      });

      map.on('click', 'nestra-points-bg', (e) => {
        const id = e.features?.[0]?.properties?.listingId as string | undefined;
        if (id) onSelectRef.current(id);
      });

      map.on('mouseenter', 'nestra-clusters', () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', 'nestra-clusters', () => {
        map.getCanvas().style.cursor = '';
      });
      map.on('mouseenter', 'nestra-points-bg', () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', 'nestra-points-bg', () => {
        map.getCanvas().style.cursor = '';
      });
    }

    // Radius circle overlay
    const refLat = centerLat ?? activeLandmark?.latitude;
    const refLng = centerLng ?? activeLandmark?.longitude;
    const radiusFeature: GeoJSON.FeatureCollection =
      refLat !== undefined && refLng !== undefined && radiusKm && radiusKm > 0
        ? { type: 'FeatureCollection', features: [buildRadiusGeoJsonCircle(refLat, refLng, radiusKm)] }
        : { type: 'FeatureCollection', features: [] };
    const existingRadius = map.getSource(RADIUS_SOURCE_ID) as import('maplibre-gl').GeoJSONSource | undefined;
    if (existingRadius) {
      existingRadius.setData(radiusFeature);
    } else if (map.isStyleLoaded()) {
      map.addSource(RADIUS_SOURCE_ID, { type: 'geojson', data: radiusFeature });
      map.addLayer({
        id: 'nestra-radius-fill',
        type: 'fill',
        source: RADIUS_SOURCE_ID,
        paint: { 'fill-color': '#20A47B', 'fill-opacity': 0.08 },
      });
      map.addLayer({
        id: 'nestra-radius-line',
        type: 'line',
        source: RADIUS_SOURCE_ID,
        paint: { 'line-color': '#123D35', 'line-width': 1.5, 'line-dasharray': [2, 2] },
      });
    }

    // Optional 3D building extrusion layer (enabled only when style supports OpenMapTiles building source)
    const styleDef = OPENFREEMAP_STYLES[styleKey];
    const has3DLayer = Boolean(map.getLayer(LAYER_3D_ID));
    const supportsVectorSource = Boolean(map.getSource('openmaptiles'));
    if (enable3DBuildings && styleDef?.supports3DBuildings && supportsVectorSource && !has3DLayer) {
      try {
        map.addLayer({
          id: LAYER_3D_ID,
          type: 'fill-extrusion',
          source: 'openmaptiles',
          'source-layer': 'building',
          minzoom: 14,
          paint: {
            'fill-extrusion-color': '#D9E2DE',
            'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 12],
            'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
            'fill-extrusion-opacity': 0.58,
          },
        });
      } catch {
        // Ignore if current style schema lacks building extrusion properties
      }
    } else if ((!enable3DBuildings || !styleDef?.supports3DBuildings) && has3DLayer) {
      map.removeLayer(LAYER_3D_ID);
    }
  }, [listings, savedIds, selectedId, hoveredId, centerLat, centerLng, radiusKm, activeLandmark, styleKey, enable3DBuildings, lang, provider, styleReadySeq]);

  // Synchronize Leaflet fallback markers & radius
  useEffect(() => {
    const map = leafletRef.current;
    const layer = leafletLayerRef.current;
    if (!map || !layer || provider !== 'LEAFLET_OSM_RASTER') return;

    import('leaflet').then((L) => {
      if (!leafletRef.current || !leafletLayerRef.current) return;
      layer.clearLayers();
      if (leafletCircleRef.current) {
        map.removeLayer(leafletCircleRef.current);
        leafletCircleRef.current = null;
      }

      const refLat = centerLat ?? activeLandmark?.latitude;
      const refLng = centerLng ?? activeLandmark?.longitude;
      if (refLat !== undefined && refLng !== undefined && radiusKm && radiusKm > 0) {
        leafletCircleRef.current = L.circle([refLat, refLng], {
          radius: radiusKm * 1000,
          color: '#123D35',
          fillColor: '#20A47B',
          fillOpacity: 0.08,
          weight: 1.5,
        }).addTo(map);
      }

      if (activeLandmark?.latitude && activeLandmark?.longitude) {
        const label = getLocalizedLandmarkName(activeLandmark, lang).slice(0, 24);
        const lmIcon = L.divIcon({
          className: 'nestra-price-marker',
          html: `<div style="background:#123D35;color:#fff;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap;">${label}</div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 12],
        });
        L.marker([activeLandmark.latitude, activeLandmark.longitude], { icon: lmIcon }).addTo(layer);
      }

      const savedSet = new Set(savedIds);
      for (const item of listings) {
        if (typeof item.latitude !== 'number' || typeof item.longitude !== 'number') continue;
        const isActive = item.id === selectedId || item.id === hoveredId;
        const bg = isActive ? '#123D35' : savedSet.has(item.id) ? '#D5B47C' : '#FFFFFF';
        const fg = isActive ? '#FFFFFF' : '#123D35';
        const border = isActive ? '#20A47B' : '#123D35';
        const icon = L.divIcon({
          className: 'nestra-price-marker',
          html: `<div style="background:${bg};color:${fg};border:1.5px solid ${border};padding:4px 9px;border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 3px 10px rgba(18,61,53,0.16);">${formatShortPriceLocalized(item.price, lang)}</div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 12],
        });
        L.marker([item.latitude, item.longitude], { icon, zIndexOffset: isActive ? 500 : 0 })
          .on('click', () => onSelectRef.current(item.id))
          .addTo(layer);
      }
    });
  }, [listings, savedIds, selectedId, hoveredId, centerLat, centerLng, radiusKm, activeLandmark, lang, provider, styleReadySeq]);

  // Smooth fly/pan to focused target without triggering search loops
  useEffect(() => {
    if (!focusTarget) return;
    if (provider === 'OPENFREEMAP_VECTOR' && maplibreRef.current) {
      maplibreRef.current.flyTo({
        center: [focusTarget.lng, focusTarget.lat],
        zoom: focusTarget.zoom ?? 14,
        duration: 500,
      });
    } else if (provider === 'LEAFLET_OSM_RASTER' && leafletRef.current) {
      leafletRef.current.setView([focusTarget.lat, focusTarget.lng], focusTarget.zoom ?? 14, { animate: true });
    }
  }, [focusTarget, provider]);

  const handleManualRetry = () => {
    retryCountRef.current = 0;
    setErrorMessage(null);
    setProvider(MAP_CONFIG.defaultProvider);
    setAttemptKey((k) => k + 1);
  };

  return (
    <div className="relative w-full h-full min-h-[460px] bg-[#E4EEE9]/55">
      <div ref={containerRef} className="w-full h-full min-h-[460px]" />

      {/* Explicit Loading Style Overlay */}
      {(engineState === 'INITIALIZING' || engineState === 'LOADING_STYLE' || engineState === 'RETRYING') && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[410] rounded-full bg-white/95 border border-[#E4EEE9] px-3.5 py-1.5 text-xs font-medium text-[#123D35] shadow-sm flex items-center gap-2">
          <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#20A47B]" />
          <span>
            {engineState === 'RETRYING'
              ? lang === 'en' ? 'Retrying vector map...' : 'Đang thử tải lại bản đồ vector...'
              : lang === 'en' ? 'Loading street map...' : 'Đang tải bản đồ đường phố...'}
          </span>
        </div>
      )}

      {/* Degraded Fallback Notice or Full Error Recovery */}
      {errorMessage && (engineState === 'DEGRADED' || engineState === 'PROVIDER_ERROR' || engineState === 'OFFLINE') && (
        <div className="absolute inset-x-4 bottom-20 sm:bottom-6 sm:left-4 sm:right-auto sm:max-w-md z-[440] rounded-2xl bg-white border border-amber-200 shadow-lg p-3.5 flex items-start gap-2.5 text-xs text-[#202C33]">
          {engineState === 'OFFLINE' ? (
            <WifiOff className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          )}
          <div className="space-y-1.5 flex-1">
            <p className="leading-relaxed">{errorMessage}</p>
            <button
              type="button"
              onClick={handleManualRetry}
              className="inline-flex items-center gap-1 font-semibold text-[#123D35] hover:text-[#20A47B] cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              {lang === 'en' ? 'Retry OpenFreeMap' : 'Thử lại OpenFreeMap'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
