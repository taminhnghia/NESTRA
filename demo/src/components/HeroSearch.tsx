import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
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
  X,
  Wind,
  PawPrint,
  Sun,
  Clock,
} from 'lucide-react';
import { CITIES } from '../data/mockListings';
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

const HERO_ARCHITECTURAL_SLIDES = [
  {
    src: '/src/assets/images/hero_arch_living_1_1797951381288.jpg',
    altVi: 'Không gian sống kiến trúc hiện đại tràn ngập ánh sáng tự nhiên trên NESTRA',
    altEn: 'Bright modern architectural living space on NESTRA',
  },
  {
    src: '/src/assets/images/hero_arch_living_2_1797951379082.jpg',
    altVi: 'Căn hộ studio ấm cúng với nội thất gỗ và ban công xanh trên NESTRA',
    altEn: 'Warm studio apartment with natural wood finishes and balcony greenery on NESTRA',
  },
] as const;

const QUICK_SUGGESTIONS: { label: string; filter: SearchFilter }[] = [
  { label: 'Phòng gần UEH', filter: { landmarkId: 'lm-ueh-b', radiusKm: 4, keyword: 'UEH' } },
  { label: 'Studio có ban công', filter: { categoryIds: ['can-ho'], balcony: true } },
  { label: 'Phòng dưới 3 triệu', filter: { minRent: 0, maxRent: 3_000_000 } },
  { label: 'Nhận phòng ngay', filter: { availableOnly: true } },
  { label: 'Phòng cho nuôi thú cưng', filter: { petAllowed: true } },
  { label: 'Phòng có máy lạnh', filter: { airConditioner: true } },
  { label: 'Phòng gần Metro', filter: { landmarkId: 'lm-metro-vanthanh', radiusKm: 3.5 } },
];

type SuggestionItem =
  | { kind: 'landmark'; id: string; label: string; sub: string; landmark: Landmark }
  | { kind: 'recent'; id: string; label: string; term: string };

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
  const [activeSlide, setActiveSlide] = useState(0);
  const [failedSlides, setFailedSlides] = useState<Record<number, boolean>>({});
  const [keyword, setKeyword] = useState(filter.keyword || '');
  const [category, setCategory] = useState<RentalCategory>(filter.categoryIds?.[0] || 'all');
  const [maxBudgetMillion, setMaxBudgetMillion] = useState(
    filter.maxRent
      ? String(filter.maxRent / 1_000_000)
      : filter.maxTotalMonthlyCost
        ? String(filter.maxTotalMonthlyCost / 1_000_000)
        : filter.maxCostPerPerson
          ? String(filter.maxCostPerPerson / 1_000_000)
          : ''
  );
  const [budgetMode, setBudgetMode] = useState<BudgetFilterMode>(filter.budgetMode || 'rent');
  const [moveInDate, setMoveInDate] = useState(filter.moveInDate || '');
  const [occupants, setOccupants] = useState(filter.occupants || 1);
  const [balcony, setBalcony] = useState(Boolean(filter.balcony));
  const [airConditioner, setAirConditioner] = useState(Boolean(filter.airConditioner));
  const [petAllowed, setPetAllowed] = useState(Boolean(filter.petAllowed));
  const [availableOnly, setAvailableOnly] = useState(Boolean(filter.availableOnly));
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);

  // Subtle architectural crossfade (respects prefers-reduced-motion; zero autoplay video)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % HERO_ARCHITECTURAL_SLIDES.length);
    }, 7500);
    return () => window.clearInterval(id);
  }, []);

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

  const autocompleteLandmarks = useMemo(() => {
    if (!keyword.trim()) return [];
    return searchLandmarks(landmarks, keyword).slice(0, 5);
  }, [landmarks, keyword]);

  const dropdownItems = useMemo<SuggestionItem[]>(() => {
    if (autocompleteLandmarks.length > 0) {
      return autocompleteLandmarks.map((lm) => ({
        kind: 'landmark',
        id: lm.id,
        label: getLocalizedLandmarkName(lm, lang),
        sub: getCityLabel(lm.city, lang, true),
        landmark: lm,
      }));
    }
    if (recentSearches.length > 0) {
      return recentSearches.slice(0, 4).map((term) => ({
        kind: 'recent',
        id: `recent-${term}`,
        label: term,
        term,
      }));
    }
    return [];
  }, [autocompleteLandmarks, recentSearches, lang]);

  const buildFilter = (overrideKeyword?: string): SearchFilter => {
    const trimmedKeyword = (overrideKeyword ?? keyword).trim();
    const maxVnd = Number(maxBudgetMillion) > 0 ? Math.round(Number(maxBudgetMillion) * 1_000_000) : undefined;
    return {
      keyword: trimmedKeyword || undefined,
      categoryIds: category !== 'all' ? [category] : undefined,
      budgetMode,
      minRent: budgetMode === 'rent' ? 0 : undefined,
      maxRent: budgetMode === 'rent' ? maxVnd : undefined,
      maxTotalMonthlyCost: budgetMode === 'total_monthly' ? maxVnd : undefined,
      maxCostPerPerson: budgetMode === 'per_person' ? maxVnd : undefined,
      moveInDate: moveInDate || undefined,
      occupants: occupants > 1 ? occupants : undefined,
      balcony: balcony || undefined,
      airConditioner: airConditioner || undefined,
      petAllowed: petAllowed || undefined,
      availableOnly: availableOnly || undefined,
    };
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowSuggestions(false);
    setHighlightedIdx(-1);
    onApplySearch(buildFilter());
  };

  const selectDropdownItem = (item: SuggestionItem) => {
    setShowSuggestions(false);
    setHighlightedIdx(-1);
    if (item.kind === 'landmark') {
      const lm = item.landmark;
      setKeyword(lm.name);
      onApplySearch({
        ...buildFilter(lm.alternativeNames[0] || lm.name),
        landmarkId: lm.id,
        radiusKm: 4,
      });
    } else {
      setKeyword(item.term);
      onApplySearch(buildFilter(item.term));
    }
  };

  const handleInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || dropdownItems.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev + 1) % dropdownItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev <= 0 ? dropdownItems.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && highlightedIdx >= 0 && highlightedIdx < dropdownItems.length) {
      e.preventDefault();
      selectDropdownItem(dropdownItems[highlightedIdx]);
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
      setHighlightedIdx(-1);
    }
  };

  // Removable active criteria chips
  const activeChips = useMemo(() => {
    const chips: { key: string; label: string; onClear: () => void }[] = [];
    if (category !== 'all') {
      chips.push({
        key: 'category',
        label: t.categories[category] || CATEGORY_LABELS[category],
        onClear: () => setCategory('all'),
      });
    }
    if (Number(maxBudgetMillion) > 0) {
      const modeText =
        budgetMode === 'total_monthly'
          ? lang === 'en' ? 'total' : 'tổng chi'
          : budgetMode === 'per_person'
            ? lang === 'en' ? '/person' : '/người'
            : lang === 'en' ? 'rent' : 'tiền thuê';
      chips.push({
        key: 'budget',
        label: `≤ ${maxBudgetMillion}M (${modeText})`,
        onClear: () => setMaxBudgetMillion(''),
      });
    }
    if (moveInDate) {
      chips.push({
        key: 'date',
        label: `${lang === 'en' ? 'From' : 'Nhận từ'} ${moveInDate}`,
        onClear: () => setMoveInDate(''),
      });
    }
    if (occupants > 1) {
      chips.push({
        key: 'occ',
        label: `${occupants} ${lang === 'en' ? 'people' : 'người'}`,
        onClear: () => setOccupants(1),
      });
    }
    if (balcony) {
      chips.push({ key: 'balcony', label: lang === 'en' ? 'Balcony' : 'Ban công', onClear: () => setBalcony(false) });
    }
    if (airConditioner) {
      chips.push({ key: 'ac', label: lang === 'en' ? 'A/C' : 'Máy lạnh', onClear: () => setAirConditioner(false) });
    }
    if (petAllowed) {
      chips.push({ key: 'pet', label: lang === 'en' ? 'Pets OK' : 'Nuôi thú cưng', onClear: () => setPetAllowed(false) });
    }
    if (availableOnly) {
      chips.push({ key: 'avail', label: lang === 'en' ? 'Available now' : 'Nhận ngay', onClear: () => setAvailableOnly(false) });
    }
    return chips;
  }, [category, maxBudgetMillion, budgetMode, moveInDate, occupants, balcony, airConditioner, petAllowed, availableOnly, lang, t]);

  return (
    <section className="relative w-full overflow-hidden bg-[#123D35]">
      {/* Architectural editorial background with smooth opacity crossfade (2 images only, zero autoplay video) */}
      <div className="absolute inset-0 bg-[#123D35]" aria-hidden="true">
        {HERO_ARCHITECTURAL_SLIDES.map((slide, idx) => {
          if (failedSlides[idx]) return null;
          const isCurrent = idx === activeSlide;
          return (
            <img
              key={slide.src}
              src={slide.src}
              alt={lang === 'en' ? slide.altEn : slide.altVi}
              referrerPolicy="no-referrer"
              decoding="async"
              fetchPriority={idx === 0 ? 'high' : 'low'}
              onError={() => setFailedSlides((prev) => ({ ...prev, [idx]: true }))}
              className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-[1600ms] ease-out ${
                isCurrent ? 'opacity-100' : 'opacity-0'
              }`}
            />
          );
        })}
      </div>

      {/* Editorial Forest Green scrim for crisp WCAG AA headline contrast */}
      <div
        className="absolute inset-0 bg-gradient-to-b from-[#0B2A24]/82 via-[#123D35]/72 to-[#0B2A24]/90"
        aria-hidden="true"
      />

      <div className="relative max-w-[1200px] mx-auto px-4 sm:px-6 pt-12 pb-14 md:pt-20 md:pb-22">
        <div className="max-w-3xl mx-auto text-center mb-9 nestra-slide-up">
          <h1
            className="font-display font-bold text-white tracking-tight text-balance leading-[1.12]"
            style={{ fontSize: 'clamp(2.15rem, 4.5vw, 3.6rem)' }}
          >
            {lang === 'en' ? 'Find the right home. Live your way.' : BRAND.marketingHeadline}
          </h1>
          <p className="mt-4 text-base md:text-lg text-[#F7F6F2]/90 font-normal max-w-2xl mx-auto leading-relaxed">
            {lang === 'en' ? t.heroSubheadline : BRAND.marketingSubheadline}
          </p>
        </div>

        {/* Integrated Smart Search Card */}
        <form
          onSubmit={handleSubmit}
          className="max-w-5xl mx-auto bg-white/98 backdrop-blur-md rounded-2xl border border-[#E2E0D8]/80 shadow-2xl shadow-[#0B2A24]/35 p-4 sm:p-5 space-y-3.5"
        >
          {/* Category Tabs & Utility Shortcuts */}
          <div className="flex items-center justify-between gap-3 flex-wrap pb-3 border-b border-[#E2E0D8]">
            <div
              role="tablist"
              aria-label={lang === 'en' ? 'Property types' : 'Loại hình'}
              className="flex items-center gap-1 overflow-x-auto"
            >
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
                        ? 'bg-[#E4EEE9] text-[#123D35] font-semibold'
                        : 'text-[#58666E] hover:text-[#202C33] hover:bg-[#F7F6F2]'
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E4EEE9] text-[#123D35] font-semibold hover:bg-[#20A47B] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {t.heroAI}
              </button>
              <button
                type="button"
                onClick={onOpenMap}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F7F6F2] text-[#123D35] border border-[#E2E0D8] font-semibold hover:bg-[#E4EEE9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <MapIcon className="w-3.5 h-3.5" />
                {t.heroMap}
              </button>
              {onLocateNearby && (
                <button
                  type="button"
                  onClick={onLocateNearby}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F7F6F2] text-[#123D35] border border-[#E2E0D8] font-semibold hover:bg-[#E4EEE9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  {t.heroNearMe}
                </button>
              )}
            </div>
          </div>

          {/* Search Inputs Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
            {/* Keyword + Keyboard-navigable Autocomplete */}
            <div className="lg:col-span-4 relative">
              <MapPin className="w-4 h-4 text-[#20A47B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                role="combobox"
                aria-expanded={showSuggestions && dropdownItems.length > 0}
                aria-autocomplete="list"
                value={keyword}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => window.setTimeout(() => { setShowSuggestions(false); setHighlightedIdx(-1); }, 180)}
                onKeyDown={handleInputKeyDown}
                onChange={(e) => {
                  setKeyword(e.target.value);
                  setShowSuggestions(true);
                  setHighlightedIdx(-1);
                }}
                placeholder={t.heroPlaceholder}
                aria-label={t.heroPlaceholder}
                className="w-full h-11 pl-9 pr-8 bg-[#F7F6F2] border border-[#E2E0D8] rounded-xl text-sm text-[#202C33] placeholder:text-[#58666E] focus:outline-none focus:bg-white focus:border-[#20A47B] focus:ring-2 focus:ring-[#20A47B]/18"
              />
              {keyword && (
                <button
                  type="button"
                  onClick={() => setKeyword('')}
                  aria-label={lang === 'en' ? 'Clear search text' : 'Xóa từ khóa'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#58666E] hover:text-[#123D35] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              {showSuggestions && dropdownItems.length > 0 && (
                <div
                  role="listbox"
                  className="absolute left-0 right-0 top-12 z-30 bg-white border border-[#E2E0D8] rounded-xl shadow-xl py-1.5 text-left text-sm nestra-scale-in"
                >
                  {autocompleteLandmarks.length === 0 && recentSearches.length > 0 && (
                    <div className="px-3 py-1 text-[11px] font-semibold text-[#58666E]">{t.heroRecent}</div>
                  )}
                  {dropdownItems.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={idx === highlightedIdx}
                      onMouseDown={() => selectDropdownItem(item)}
                      onMouseEnter={() => setHighlightedIdx(idx)}
                      className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        idx === highlightedIdx ? 'bg-[#E4EEE9] text-[#123D35]' : 'hover:bg-[#F7F6F2] text-[#202C33]'
                      }`}
                    >
                      <span className="truncate font-medium">{item.label}</span>
                      {item.kind === 'landmark' && (
                        <span className="text-[11px] text-[#58666E] shrink-0">{item.sub}</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Budget + mode */}
            <div className="lg:col-span-3 flex gap-1.5">
              <select
                value={budgetMode}
                onChange={(e) => setBudgetMode(e.target.value as BudgetFilterMode)}
                aria-label={lang === 'en' ? 'Budget mode' : 'Chế độ ngân sách'}
                className="w-[106px] shrink-0 h-11 px-2 bg-[#F7F6F2] border border-[#E2E0D8] rounded-xl text-xs font-medium text-[#202C33] cursor-pointer focus:outline-none focus:border-[#20A47B]"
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
                className="w-full h-11 px-3 bg-[#F7F6F2] border border-[#E2E0D8] rounded-xl text-sm text-[#202C33] tabular-nums focus:outline-none focus:bg-white focus:border-[#20A47B]"
              />
            </div>

            {/* Move-in date */}
            <div className="lg:col-span-2 relative">
              <Calendar className="w-4 h-4 text-[#58666E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                value={moveInDate}
                onChange={(e) => setMoveInDate(e.target.value)}
                aria-label={lang === 'en' ? 'Expected move-in date' : 'Ngày dự kiến nhận phòng'}
                className="w-full h-11 pl-9 pr-2 bg-[#F7F6F2] border border-[#E2E0D8] rounded-xl text-xs text-[#202C33] focus:outline-none focus:bg-white focus:border-[#20A47B]"
              />
            </div>

            {/* Occupants */}
            <div className="lg:col-span-1 relative">
              <Users className="w-3.5 h-3.5 text-[#58666E] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={occupants}
                onChange={(e) => setOccupants(Number(e.target.value))}
                aria-label={lang === 'en' ? 'Number of occupants' : 'Số người ở'}
                className="w-full h-11 pl-7 pr-2 bg-[#F7F6F2] border border-[#E2E0D8] rounded-xl text-xs font-medium text-[#202C33] cursor-pointer focus:outline-none focus:border-[#20A47B]"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>

            {/* Primary Search button */}
            <div className="lg:col-span-2">
              <button
                type="submit"
                className="w-full h-11 bg-[#123D35] hover:bg-[#167F5E] active:scale-[0.98] text-white font-semibold text-sm rounded-xl transition-all flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Search className="w-4 h-4" />
                {t.heroSearchBtn}
              </button>
            </div>
          </div>

          {/* Quick Amenity Toggles & Active Removable Criteria Chips */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { key: 'balcony', active: balcony, toggle: () => setBalcony((v) => !v), icon: Sun, label: lang === 'en' ? 'Balcony' : 'Ban công' },
                { key: 'ac', active: airConditioner, toggle: () => setAirConditioner((v) => !v), icon: Wind, label: lang === 'en' ? 'A/C' : 'Máy lạnh' },
                { key: 'pet', active: petAllowed, toggle: () => setPetAllowed((v) => !v), icon: PawPrint, label: lang === 'en' ? 'Pet OK' : 'Thú cưng' },
                { key: 'avail', active: availableOnly, toggle: () => setAvailableOnly((v) => !v), icon: Clock, label: lang === 'en' ? 'Ready now' : 'Nhận ngay' },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    aria-pressed={item.active}
                    onClick={item.toggle}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                      item.active
                        ? 'bg-[#E4EEE9] border-[#20A47B]/60 text-[#123D35] font-semibold'
                        : 'bg-white border-[#E2E0D8] text-[#58666E] hover:border-[#20A47B]/40 hover:text-[#202C33]'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    {item.label}
                  </button>
                );
              })}
            </div>

            {activeChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5" aria-label={lang === 'en' ? 'Active filters' : 'Tiêu chí đang chọn'}>
                {activeChips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={chip.onClear}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F7F6F2] border border-[#E2E0D8] text-[#123D35] font-medium hover:bg-[#ECE9E0] cursor-pointer whitespace-nowrap"
                  >
                    <span>{chip.label}</span>
                    <X className="w-3 h-3 text-[#58666E]" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </form>

        {/* Popular search links */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-xs text-white/90">
          {suggestions.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => onApplySearch(s.filter)}
              className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/20 transition-colors cursor-pointer whitespace-nowrap"
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Quick Actions Bar */}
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
                className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-white/10 hover:bg-white/18 border border-white/15 text-white text-[11px] font-medium transition-colors cursor-pointer"
              >
                <Icon className="w-4 h-4 text-[#D5B47C]" />
                <span className="leading-tight text-center">{qa.label}</span>
              </button>
            );
          })}
        </div>

        {/* City quick links + discrete hero slide switcher */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-white/85">
          <span>{t.heroPopularAreas}</span>
          {CITIES.map((c, idx) => (
            <span key={c.name} className="inline-flex items-center gap-3">
              <button
                type="button"
                onClick={() => onQuickCitySelect(c.name)}
                className="hover:text-[#D5B47C] underline underline-offset-4 decoration-white/35 cursor-pointer whitespace-nowrap"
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
