import { useMemo, useState } from 'react';
import {
  Search,
  MapPin,
  Sparkles,
  Map as MapIcon,
  LocateFixed,
  Calendar,
  Users,
  Home,
  Building2,
  DoorOpen,
  FilePlus2,
  PlusCircle,
  Calculator,
} from 'lucide-react';
import { CITIES, HERO_IMAGE } from '../data/mockListings';
import { CATEGORY_LABELS } from '../utils/format';
import { BRAND } from '../config/brand';
import type { RentalCategory } from '../types/rental';
import type { BudgetFilterMode, Landmark, SearchFilter } from '../types/domain';
import { searchLandmarks } from '../services/locationService';
import { useLanguage } from '../contexts/LanguageContext';
import { getCityLabel } from '../i18n/labels';
import { getLocalizedLandmarkName } from '../i18n/content';

interface HeroSearchProps {
  filter: SearchFilter;
  landmarks: Landmark[];
  recentSearches?: string[];
  onApplySearch: (next: SearchFilter) => void;
  onOpenAI: () => void;
  onOpenMap: () => void;
  onQuickCitySelect: (cityName: string) => void;
  onLocateNearby?: () => void;
  onOpenPostModal?: () => void;
  onOpenRentalRequests?: () => void;
  onOpenRoommates?: () => void;
  onOpenLivingServices?: () => void;
  onOpenCostCalc?: () => void;
  onQuickBookFirst?: () => void;
}

const CATEGORIES: RentalCategory[] = ['all', 'phong-tro', 'can-ho', 'nha-nguyen-can', 'o-ghep'];

const QUICK_SUGGESTIONS: { label: string; filter: SearchFilter }[] = [
  { label: 'Phòng gần UEH', filter: { landmarkId: 'lm-ueh-b', radiusKm: 4, keyword: 'UEH' } },
  { label: 'Studio có ban công', filter: { categoryIds: ['can-ho'], balcony: true } },
  { label: 'Phòng dưới 3 triệu', filter: { minRent: 0, maxRent: 3_000_000 } },
  { label: 'Nhận phòng ngay', filter: { availableOnly: true } },
  { label: 'Phòng cho nuôi thú cưng', filter: { petAllowed: true } },
  { label: 'Phòng có máy lạnh', filter: { airConditioner: true } },
  { label: 'Phòng gần Metro', filter: { landmarkId: 'lm-metro-vanthanh', radiusKm: 3.5 } },
];

export function HeroSearch({
  filter,
  landmarks,
  recentSearches = [],
  onApplySearch,
  onOpenAI,
  onOpenMap,
  onQuickCitySelect,
  onLocateNearby,
  onOpenPostModal,
  onOpenRentalRequests,
  onOpenRoommates,
  onOpenLivingServices,
  onOpenCostCalc,
  onQuickBookFirst,
}: HeroSearchProps) {
  const { lang, t } = useLanguage();
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const suggestions = useMemo<{ label: string; filter: SearchFilter }[]>(
    () =>
      lang === 'en'
        ? [
            { label: 'Near UEH', filter: { landmarkId: 'lm-ueh-b', radiusKm: 4, keyword: 'UEH' } },
            { label: 'Studio with balcony', filter: { categoryIds: ['can-ho'], balcony: true } },
            { label: 'Under 3M VND', filter: { minRent: 0, maxRent: 3_000_000 } },
            { label: 'Move in now', filter: { availableOnly: true } },
            { label: 'Pet-friendly', filter: { petAllowed: true } },
            { label: 'Air-conditioned', filter: { airConditioner: true } },
            { label: 'Near Metro', filter: { landmarkId: 'lm-metro-vanthanh', radiusKm: 3.5 } },
          ]
        : QUICK_SUGGESTIONS,
    [lang]
  );
  const [keyword, setKeyword] = useState(filter.keyword || '');
  const [category, setCategory] = useState<RentalCategory>(filter.categoryIds?.[0] || 'all');
  const [maxBudgetMillion, setMaxBudgetMillion] = useState(
    filter.maxRent ? String(filter.maxRent / 1_000_000) : filter.maxTotalMonthlyCost ? String(filter.maxTotalMonthlyCost / 1_000_000) : ''
  );
  const [budgetMode, setBudgetMode] = useState<BudgetFilterMode>(filter.budgetMode || 'rent');
  const [moveInDate, setMoveInDate] = useState(filter.moveInDate || '');
  const [occupants, setOccupants] = useState(filter.occupants || 1);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const autocompleteLandmarks = useMemo(() => {
    if (!keyword.trim()) return [];
    return searchLandmarks(landmarks, keyword).slice(0, 5);
  }, [landmarks, keyword]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowSuggestions(false);
    const maxVnd = Number(maxBudgetMillion) > 0 ? Math.round(Number(maxBudgetMillion) * 1_000_000) : undefined;
    const next: SearchFilter = {
      keyword: keyword.trim() || undefined,
      categoryIds: category !== 'all' ? [category] : undefined,
      budgetMode,
      minRent: budgetMode === 'rent' ? 0 : undefined,
      maxRent: budgetMode === 'rent' ? maxVnd : undefined,
      maxTotalMonthlyCost: budgetMode === 'total_monthly' ? maxVnd : undefined,
      maxCostPerPerson: budgetMode === 'per_person' ? maxVnd : undefined,
      moveInDate: moveInDate || undefined,
      occupants: occupants > 1 ? occupants : undefined,
    };
    onApplySearch(next);
  };

  return (
    <section className="relative w-full overflow-hidden bg-[#102A43]">
      {!heroImgFailed ? (
        <img
          src={HERO_IMAGE}
          alt={lang === 'en' ? 'Modern bright living space on NESTRA' : 'Không gian sống hiện đại nhiều ánh sáng trên NESTRA'}
          referrerPolicy="no-referrer"
          decoding="async"
          fetchPriority="high"
          onError={() => setHeroImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 ease-out"
        />
      ) : (
        <div className="absolute inset-0 bg-[#102A43]" />
      )}

      <div
        className="absolute inset-0 bg-gradient-to-b from-[#102A43]/80 via-[#102A43]/70 to-[#102A43]/88"
        aria-hidden="true"
      />

      <div className="relative max-w-[1200px] mx-auto px-4 sm:px-6 pt-12 pb-14 md:pt-18 md:pb-20">
        <div className="max-w-3xl mx-auto text-center mb-8">
          <h1
            className="font-display font-bold text-white tracking-tight text-balance leading-[1.12]"
            style={{ fontSize: 'clamp(2.1rem, 4.4vw, 3.5rem)' }}
          >
            {lang === 'en' ? t.heroHeadline : BRAND.marketingHeadline}
          </h1>
          <p className="mt-3.5 text-base md:text-lg text-white/90 font-normal max-w-2xl mx-auto leading-relaxed">
            {lang === 'en' ? t.heroSubheadline : BRAND.marketingSubheadline}
          </p>
        </div>

        {/* Integrated Search Card */}
        <form
          onSubmit={handleSubmit}
          className="max-w-5xl mx-auto bg-white rounded-2xl shadow-2xl shadow-[#102A43]/30 p-4 sm:p-5 space-y-3"
        >
          {/* Category Tabs */}
          <div className="flex items-center justify-between gap-3 flex-wrap pb-3 border-b border-[#E2E8F0]">
            <div role="tablist" aria-label={lang === 'en' ? 'Property types' : 'Loại hình'} className="flex items-center gap-1 overflow-x-auto">
              {CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setCategory(cat)}
                    className={`px-3.5 py-1.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#E5F8F2] text-[#007F64] font-semibold'
                        : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#F5F7FA]'
                    }`}
                  >
                    {t.categories[cat] || CATEGORY_LABELS[cat]}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={onOpenAI}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#E5F8F2] text-[#007F64] font-semibold hover:bg-[#00A982] hover:text-white transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {t.heroAI}
              </button>
              <button
                type="button"
                onClick={onOpenMap}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F5F7FA] text-[#102A43] font-semibold hover:bg-[#E2E8F0] transition-colors cursor-pointer"
              >
                <MapIcon className="w-3.5 h-3.5" />
                {t.heroMap}
              </button>
              {onLocateNearby && (
                <button
                  type="button"
                  onClick={onLocateNearby}
                  className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F5F7FA] text-[#102A43] font-semibold hover:bg-[#E2E8F0] transition-colors cursor-pointer"
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  {t.heroNearMe}
                </button>
              )}
            </div>
          </div>

          {/* Search Inputs Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
            {/* Keyword + Autocomplete */}
            <div className="lg:col-span-4 relative">
              <MapPin className="w-4 h-4 text-[#00A982] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={keyword}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => window.setTimeout(() => setShowSuggestions(false), 180)}
                onChange={(e) => {
                  setKeyword(e.target.value);
                  setShowSuggestions(true);
                }}
                placeholder={t.heroPlaceholder}
                aria-label={t.heroPlaceholder}
                className="w-full h-11 pl-9 pr-3 bg-[#F5F7FA] border border-[#E2E8F0] rounded-xl text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:bg-white focus:border-[#00A982] focus:ring-2 focus:ring-[#00A982]/15"
              />
              {showSuggestions && (autocompleteLandmarks.length > 0 || recentSearches.length > 0) && (
                <div className="absolute left-0 right-0 top-12 z-30 bg-white border border-[#E2E8F0] rounded-xl shadow-xl py-1.5 text-left text-sm">
                  {autocompleteLandmarks.map((lm) => (
                    <button
                      key={lm.id}
                      type="button"
                      onMouseDown={() => {
                        setKeyword(lm.name);
                        setShowSuggestions(false);
                        onApplySearch({ landmarkId: lm.id, radiusKm: 4, keyword: lm.alternativeNames[0] || lm.name });
                      }}
                      className="w-full px-3 py-2 hover:bg-[#E5F8F2] text-left flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="truncate font-medium text-[#0F172A]">{getLocalizedLandmarkName(lm, lang)}</span>
                      <span className="text-[11px] text-[#64748B] shrink-0">{getCityLabel(lm.city, lang, true)}</span>
                    </button>
                  ))}
                  {autocompleteLandmarks.length === 0 && recentSearches.length > 0 && (
                    <>
                      <div className="px-3 py-1 text-[11px] font-semibold text-[#64748B]">{t.heroRecent}</div>
                      {recentSearches.slice(0, 4).map((term) => (
                        <button
                          key={term}
                          type="button"
                          onMouseDown={() => {
                            setKeyword(term);
                            setShowSuggestions(false);
                            onApplySearch({ keyword: term });
                          }}
                          className="w-full px-3 py-1.5 hover:bg-[#F5F7FA] text-left text-[#334155] cursor-pointer"
                        >
                          {term}
                        </button>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Budget + mode */}
            <div className="lg:col-span-3 flex gap-1.5">
              <select
                value={budgetMode}
                onChange={(e) => setBudgetMode(e.target.value as BudgetFilterMode)}
                aria-label={lang === 'en' ? 'Budget mode' : 'Chế độ ngân sách'}
                className="w-[105px] shrink-0 h-11 px-2 bg-[#F5F7FA] border border-[#E2E8F0] rounded-xl text-xs font-medium text-[#0F172A] cursor-pointer"
              >
                <option value="rent">{t.heroBudgetRent}</option>
                <option value="total_monthly">{t.heroBudgetTotal}</option>
                <option value="per_person">{t.heroBudgetPerson}</option>
              </select>
              <input
                type="number"
                min={0}
                step={0.5}
                value={maxBudgetMillion}
                onChange={(e) => setMaxBudgetMillion(e.target.value)}
                placeholder={t.heroBudgetPlaceholder}
                aria-label={t.heroBudgetPlaceholder}
                className="w-full h-11 px-3 bg-[#F5F7FA] border border-[#E2E8F0] rounded-xl text-sm text-[#0F172A] tabular-nums focus:outline-none focus:bg-white focus:border-[#00A982]"
              />
            </div>

            {/* Move-in date */}
            <div className="lg:col-span-2 relative">
              <Calendar className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                value={moveInDate}
                onChange={(e) => setMoveInDate(e.target.value)}
                aria-label={lang === 'en' ? 'Expected move-in date' : 'Ngày dự kiến nhận phòng'}
                className="w-full h-11 pl-9 pr-2 bg-[#F5F7FA] border border-[#E2E8F0] rounded-xl text-xs text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#00A982]"
              />
            </div>

            {/* Occupants */}
            <div className="lg:col-span-1 relative">
              <Users className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={occupants}
                onChange={(e) => setOccupants(Number(e.target.value))}
                aria-label={lang === 'en' ? 'Number of occupants' : 'Số người ở'}
                className="w-full h-11 pl-7 pr-2 bg-[#F5F7FA] border border-[#E2E8F0] rounded-xl text-xs font-medium text-[#0F172A] cursor-pointer"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>

            {/* Search button */}
            <div className="lg:col-span-2">
              <button
                type="submit"
                className="w-full h-11 bg-[#00A982] hover:bg-[#007F64] text-white font-semibold text-sm rounded-xl transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Search className="w-4 h-4" />
                {t.heroSearchBtn}
              </button>
            </div>
          </div>
        </form>

        {/* Quick suggestions */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
          {suggestions.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => onApplySearch(s.filter)}
              className="px-3 py-1.5 rounded-full bg-white/12 hover:bg-white/22 text-white border border-white/20 transition-colors cursor-pointer whitespace-nowrap"
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Quick Actions Bar (V1.4 §04) */}
        <div className="mt-6 max-w-5xl mx-auto grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {[
            {
              label: lang === 'en' ? 'Find Room' : 'Tìm phòng',
              icon: DoorOpen,
              action: () => onApplySearch({ categoryIds: ['phong-tro'] }),
            },
            {
              label: lang === 'en' ? 'Apartments' : 'Tìm căn hộ',
              icon: Building2,
              action: () => onApplySearch({ categoryIds: ['can-ho'] }),
            },
            {
              label: lang === 'en' ? 'Whole House' : 'Nhà nguyên căn',
              icon: Home,
              action: () => onApplySearch({ categoryIds: ['nha-nguyen-can'] }),
            },
            {
              label: lang === 'en' ? 'Roommates' : 'Tìm ở ghép',
              icon: Users,
              action: () => (onOpenRoommates ? onOpenRoommates() : onApplySearch({ categoryIds: ['o-ghep'] })),
            },
            {
              label: lang === 'en' ? 'Post Request' : 'Đăng nhu cầu',
              icon: FilePlus2,
              action: () => (onOpenRentalRequests ? onOpenRentalRequests() : onOpenAI()),
            },
            {
              label: lang === 'en' ? 'Post Listing' : 'Đăng tin thuê',
              icon: PlusCircle,
              action: () => (onOpenPostModal ? onOpenPostModal() : onOpenMap()),
            },
            {
              label: lang === 'en' ? 'Book Viewing' : 'Đặt lịch xem',
              icon: Calendar,
              action: () => (onQuickBookFirst ? onQuickBookFirst() : onOpenMap()),
            },
            {
              label: lang === 'en' ? 'True Cost Calc' : 'Tính chi phí',
              icon: Calculator,
              action: () => (onOpenCostCalc ? onOpenCostCalc() : onOpenLivingServices?.()),
            },
          ].map((qa) => {
            const Icon = qa.icon;
            return (
              <button
                key={qa.label}
                type="button"
                onClick={qa.action}
                className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[11px] font-medium transition-colors cursor-pointer"
              >
                <Icon className="w-4 h-4 text-[#00E0AB]" />
                <span className="leading-tight text-center">{qa.label}</span>
              </button>
            );
          })}
        </div>

        {/* City quick links */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-white/80">
          <span>{t.heroPopularAreas}</span>
          {CITIES.map((c, idx) => (
            <span key={c.name} className="inline-flex items-center gap-3">
              <button
                type="button"
                onClick={() => onQuickCitySelect(c.name)}
                className="hover:text-white underline underline-offset-4 decoration-white/35 cursor-pointer whitespace-nowrap"
              >
                {getCityLabel(c.name, lang, true)}
              </button>
              {idx < CITIES.length - 1 && <span aria-hidden="true" className="text-white/35">·</span>}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
