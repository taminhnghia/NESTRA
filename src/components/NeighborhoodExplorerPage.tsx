import { useMemo, useState } from 'react';
import { MapPin, Building2, Landmark, ArrowLeftRight } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import { formatCurrencyLocalized } from '../i18n/content';
import { toSlug } from '../utils/slug';

function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Math.round((sorted[mid - 1] + sorted[mid]) / 2)
    : sorted[mid];
}

export function NeighborhoodExplorerPage({
  areaSlug,
  onNavigate,
}: {
  areaSlug?: string;
  onNavigate?: (path: string) => void;
}) {
  const { marketplaceListings, landmarks } = useAppStore();
  const { lang, tr } = useLanguage();

  const districts = useMemo(() => {
    const map = new Map<string, { slug: string; district: string; city: string; prices: number[]; types: Record<string, number> }>();
    for (const l of marketplaceListings) {
      const slug = toSlug(l.district);
      const entry = map.get(slug) || { slug, district: l.district, city: l.city, prices: [], types: {} };
      entry.prices.push(l.price);
      const t = l.propertyType || l.category;
      entry.types[t] = (entry.types[t] || 0) + 1;
      map.set(slug, entry);
    }
    return Array.from(map.values()).sort((a, b) => b.prices.length - a.prices.length);
  }, [marketplaceListings]);

  const activeArea = useMemo(
    () => districts.find((d) => d.slug === areaSlug) || districts[0],
    [districts, areaSlug]
  );

  const [compareSlug, setCompareSlug] = useState(districts[1]?.slug || '');
  const compareArea = districts.find((d) => d.slug === compareSlug);

  const nearbyLandmarks = useMemo(() => {
    if (!activeArea) return [];
    return landmarks.filter(
      (lm) =>
        lm.city === activeArea.city ||
        (lm.district && toSlug(lm.district) === activeArea.slug)
    );
  }, [landmarks, activeArea]);

  if (!activeArea) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-slate-500">
        {tr('Chưa đủ dữ liệu khu vực để hiển thị.', 'No area data available.')}
      </div>
    );
  }

  const median = computeMedian(activeArea.prices);
  const minP = Math.min(...activeArea.prices);
  const maxP = Math.max(...activeArea.prices);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <span className="text-[11px] font-bold uppercase tracking-wider text-brand-primary">
          NESTRA Neighborhood • V1.5
        </span>
        <h1 className="mt-1 flex items-center gap-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
          <MapPin className="h-7 w-7 text-brand-primary" />
          {activeArea.district}, {activeArea.city}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {tr(
            'Số liệu được tính trực tiếp từ tin đăng đang hiển thị. Không sử dụng điểm an ninh, ngập lụt hay ô nhiễm giả lập.',
            'Stats computed strictly from active listings. No fabricated safety, flood, or pollution scores.'
          )}
        </p>
      </div>

      {/* Area stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">{tr('Giá trung vị niêm yết', 'Median listed rent')}</p>
          <p className="mt-1 text-2xl font-extrabold text-brand-primary">{formatCurrencyLocalized(median, lang)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">{tr('Khoảng giá thực tế', 'Price range')}</p>
          <p className="mt-1 text-lg font-extrabold text-slate-900">
            {formatCurrencyLocalized(minP, lang)} – {formatCurrencyLocalized(maxP, lang)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">{tr('Tổng số tin đang mở', 'Active listings')}</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{activeArea.prices.length}</p>
        </div>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
            <Building2 className="h-4 w-4 text-brand-primary" /> {tr('Phân bố loại hình', 'Property type mix')}
          </h2>
          <div className="mt-3 space-y-2 text-xs">
            {Object.entries(activeArea.types).map(([k, count]) => (
              <div key={k} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                <span className="font-semibold text-slate-700">{k}</span>
                <span className="font-extrabold text-slate-900">{count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
            <Landmark className="h-4 w-4 text-brand-primary" /> {tr('Địa điểm lân cận', 'Nearby landmarks')}
          </h2>
          <div className="mt-3 space-y-2 text-xs">
            {nearbyLandmarks.slice(0, 6).map((lm) => (
              <div key={lm.id} className="rounded-lg bg-slate-50 px-3 py-2">
                <p className="font-bold text-slate-800">{lm.name}</p>
                <p className="text-slate-500">{lm.category} • {lm.address}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Compare Two Areas */}
      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
            <ArrowLeftRight className="h-4 w-4 text-brand-primary" /> {tr('So sánh với khu vực khác', 'Compare with another area')}
          </h2>
          <select
            value={compareSlug}
            onChange={(e) => setCompareSlug(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold"
          >
            {districts.filter((d) => d.slug !== activeArea.slug).map((d) => (
              <option key={d.slug} value={d.slug}>{d.district}, {d.city}</option>
            ))}
          </select>
        </div>
        {compareArea && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 text-xs">
            <div className="rounded-xl bg-brand-primary-light p-4">
              <p className="font-extrabold text-brand-primary">{activeArea.district}</p>
              <p className="mt-1">{tr('Trung vị:', 'Median:')} <strong>{formatCurrencyLocalized(median, lang)}</strong></p>
              <p>{tr('Số tin:', 'Listings:')} <strong>{activeArea.prices.length}</strong></p>
            </div>
            <div className="rounded-xl bg-slate-100 p-4">
              <p className="font-extrabold text-slate-900">{compareArea.district}</p>
              <p className="mt-1">{tr('Trung vị:', 'Median:')} <strong>{formatCurrencyLocalized(computeMedian(compareArea.prices), lang)}</strong></p>
              <p>{tr('Số tin:', 'Listings:')} <strong>{compareArea.prices.length}</strong></p>
            </div>
          </div>
        )}
        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate(`/tim-kiem?q=${encodeURIComponent(activeArea.district)}`)}
            className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white"
          >
            {tr('Xem tất cả phòng tại khu vực này', 'Browse listings in this area')}
          </button>
        )}
      </div>
    </div>
  );
}
