import { useMemo } from 'react';
import {
  ArrowRight,
  Building2,
  Map as MapIcon,
  GraduationCap,
  TrainFront,
  Factory,
  Play,
  ShieldCheck,
  TrendingUp,
  BookOpen,
  PawPrint,
  Wrench,
  FileText,
  Briefcase,
} from 'lucide-react';
import { LIVING_SERVICE_CATEGORIES } from '../types/v14';
import type {
  HomepageSectionConfig,
  Landmark,
  MarketplaceListingView,
  RentalCollection,
  SearchFilter,
  UserCostProfile,
} from '../types/domain';
import { CITIES, RENTAL_GUIDES } from '../data/mockListings';
import { resolveCollectionListings } from '../services/collectionService';
import { computeListingReviewSummary } from '../services/reviewService';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import { getCategoryLabel, getCityLabel } from '../i18n/labels';
import {
  formatCurrencyLocalized,
  getLocalizedCollection,
  getLocalizedDistrict,
  getLocalizedFaqs,
  getLocalizedGuide,
  getLocalizedLandmarkName,
  getLocalizedSectionCopy,
} from '../i18n/content';
import { ListingCard } from './ListingCard';
import { RevealOnScroll } from './MotionPrimitives';

interface HomeSectionsProps {
  sections: HomepageSectionConfig[];
  listings: MarketplaceListingView[];
  landmarks: Landmark[];
  collections: RentalCollection[];
  costProfile: UserCostProfile;
  savedIds: string[];
  compareIds: string[];
  onApplyFilter: (filter: SearchFilter) => void;
  onOpenMap: () => void;
  onOpenCollection: (slug: string) => void;
  onOpenArea: (city: string) => void;
  onOpenUniversity: (landmark: Landmark) => void;
  onOpenHost: () => void;
  onOpenGuide: () => void;
  onOpenRentalRequests?: () => void;
  onOpenRoommates?: () => void;
  onOpenLivingServices?: () => void;
  onSelectListing: (listing: MarketplaceListingView) => void;
  onBookListing: (listing: MarketplaceListingView) => void;
  onToggleSave: (id: string) => void;
  onToggleCompare: (id: string) => void;
}

export function HomeSections({
  sections,
  listings,
  landmarks,
  collections,
  costProfile,
  savedIds,
  compareIds,
  onApplyFilter,
  onOpenMap,
  onOpenCollection,
  onOpenArea,
  onOpenUniversity,
  onOpenHost,
  onOpenGuide,
  onOpenRentalRequests,
  onOpenRoommates,
  onOpenLivingServices,
  onSelectListing,
  onBookListing,
  onToggleSave,
  onToggleCompare,
}: HomeSectionsProps) {
  const { db, searchSynonyms } = useAppStore();
  const { lang } = useLanguage();
  const faqs = useMemo(() => getLocalizedFaqs(lang), [lang]);

  const cityPriceInsights = useMemo(() => {
    const groups = new Map<string, number[]>();
    for (const l of listings) {
      const arr = groups.get(l.city) || [];
      arr.push(l.price);
      groups.set(l.city, arr);
    }
    return Array.from(groups.entries()).map(([city, prices]) => ({
      city,
      count: prices.length,
      avg: Math.round(prices.reduce((s, p) => s + p, 0) / prices.length),
      min: Math.min(...prices),
      max: Math.max(...prices),
    }));
  }, [listings]);

  const renderCard = (l: MarketplaceListingView) => {
    const rev = computeListingReviewSummary(db, l.id);
    return (
      <ListingCard
        key={l.id}
        listing={l}
        isSaved={savedIds.includes(l.id)}
        isCompared={compareIds.includes(l.id)}
        costProfile={costProfile}
        reviewAverage={rev?.averageOverall}
        reviewCount={rev?.count}
        onToggleSave={onToggleSave}
        onToggleCompare={onToggleCompare}
        onSelect={(item) => onSelectListing(item as MarketplaceListingView)}
        onBook={(item) => onBookListing(item as MarketplaceListingView)}
      />
    );
  };

  return (
    <div className="space-y-12 py-10">
      {sections
        .filter((s) => s.enabled)
        .sort((a, b) => a.order - b.order)
        .map((section, idx) => {
          const copy = getLocalizedSectionCopy(section, lang);
          const content = (() => {
            switch (section.key) {
              case 'categories':
                return (
                <section key={section.id} className="space-y-4">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#102A43]">
                      {copy.title}
                    </h2>
                    <p className="text-sm text-[#64748B]">{copy.description}</p>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                    {(['phong-tro', 'can-ho', 'nha-nguyen-can', 'o-ghep'] as const).map((cat) => {
                      const count = listings.filter((l) => l.category === cat).length;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => onApplyFilter({ categoryIds: [cat] })}
                          className="p-4 rounded-2xl bg-white border border-[#E2E8F0] hover:border-[#00A982] hover:shadow-md transition-all text-left cursor-pointer group"
                        >
                          <div className="w-10 h-10 rounded-xl bg-[#E5F8F2] text-[#007F64] flex items-center justify-center mb-3">
                            <Building2 className="w-5 h-5" />
                          </div>
                          <div className="font-bold text-[#102A43] group-hover:text-[#007F64]">
                            {getCategoryLabel(cat, lang)}
                          </div>
                          <div className="text-xs text-[#64748B] tabular-nums mt-0.5">
                            {lang === 'en'
                              ? `${count} active ${count === 1 ? 'listing' : 'listings'}`
                              : `${count} phòng đang mở`}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );

            case 'recently_confirmed': {
              const items = listings
                .filter((l) => !l.isAgeing && l.roomStatus === 'AVAILABLE')
                .sort((a, b) => a.hoursSinceConfirmed - b.hoursSinceConfirmed)
                .slice(0, section.limit);
              if (items.length === 0) return null;
              return (
                <section key={section.id} className="space-y-4">
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#102A43]">
                        {copy.title}
                      </h2>
                      <p className="text-sm text-[#64748B]">{copy.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onApplyFilter({ recentlyConfirmed: true, availableOnly: true })}
                      className="text-xs font-semibold text-[#007F64] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      {lang === 'en' ? 'View all' : 'Xem tất cả'} <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {items.map(renderCard)}
                  </div>
                </section>
              );
            }

            case 'verified': {
              const items = listings.filter((l) => l.verified).slice(0, section.limit);
              if (items.length === 0) return null;
              return (
                <section key={section.id} className="space-y-4">
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#102A43] flex items-center gap-2">
                        <ShieldCheck className="w-6 h-6 text-[#00A982]" />
                        {copy.title}
                      </h2>
                      <p className="text-sm text-[#64748B]">{copy.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onApplyFilter({ verifiedOnly: true })}
                      className="text-xs font-semibold text-[#007F64] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      {lang === 'en' ? 'Filter verified' : 'Lọc đã xác thực'}{' '}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {items.map(renderCard)}
                  </div>
                </section>
              );
            }

            case 'map_discovery':
              return (
                <section
                  key={section.id}
                  className="bg-[#102A43] text-white rounded-3xl p-6 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
                >
                  <div className="space-y-2 max-w-2xl">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E5F8F2]">
                      <MapIcon className="w-4 h-4 text-[#00A982]" />
                      {lang === 'en' ? 'NESTRA Smart Maps' : 'Bản đồ thông minh NESTRA'}
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold">{copy.title}</h2>
                    <p className="text-sm text-white/80 leading-relaxed">{copy.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenMap}
                    className="h-12 px-6 rounded-xl bg-[#00A982] hover:bg-[#007F64] text-white font-semibold text-sm inline-flex items-center gap-2 shrink-0 cursor-pointer transition-colors"
                  >
                    {lang === 'en' ? 'Open Smart Map' : 'Mở bản đồ thông minh'}{' '}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </section>
              );

            case 'featured_cities':
              return (
                <section key={section.id} className="space-y-4">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#102A43]">
                      {copy.title}
                    </h2>
                    <p className="text-sm text-[#64748B]">{copy.description}</p>
                  </div>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {CITIES.slice(0, section.limit).map((city) => {
                      const count = listings.filter((l) => l.city === city.name).length;
                      const cityDisplay = getCityLabel(city.name, lang, true);
                      return (
                        <button
                          key={city.name}
                          type="button"
                          onClick={() => onOpenArea(city.name)}
                          className="relative aspect-[4/3] rounded-2xl overflow-hidden group text-left cursor-pointer"
                        >
                          <img
                            src={city.coverImage}
                            alt={cityDisplay}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#102A43]/85 via-[#102A43]/25 to-transparent p-4 flex flex-col justify-end text-white">
                            <div className="font-display text-lg font-bold">{cityDisplay}</div>
                            <div className="text-xs text-white/80 tabular-nums">
                              {lang === 'en'
                                ? `${count} active ${count === 1 ? 'listing' : 'listings'}`
                                : `${count} phòng đang mở`}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );

            case 'collections': {
              const activeCols = collections
                .filter((c) => c.active)
                .map((col) => ({
                  col,
                  count: resolveCollectionListings(col, listings, {
                    landmarks,
                    costProfile,
                    synonyms: searchSynonyms,
                  }).length,
                }))
                .filter((x) => x.count > 0)
                .slice(0, section.limit);
              if (activeCols.length === 0) return null;
              return (
                <section key={section.id} className="space-y-4">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#102A43]">
                      {copy.title}
                    </h2>
                    <p className="text-sm text-[#64748B]">{copy.description}</p>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {activeCols.map(({ col, count }) => {
                      const colCopy = getLocalizedCollection(col, lang);
                      return (
                        <button
                          key={col.id}
                          type="button"
                          onClick={() => onOpenCollection(col.slug)}
                          className="bg-white border border-[#E2E8F0] hover:border-[#00A982] rounded-2xl overflow-hidden text-left group cursor-pointer transition-all"
                        >
                          <div className="aspect-[16/10] bg-[#EDF2F7] overflow-hidden">
                            <img
                              src={col.image}
                              alt={colCopy.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                          </div>
                          <div className="p-3.5">
                            <div className="font-bold text-sm text-[#102A43] group-hover:text-[#007F64] line-clamp-1">
                              {colCopy.title}
                            </div>
                            <div className="text-xs text-[#64748B] tabular-nums mt-0.5">
                              {lang === 'en'
                                ? `${count} matching ${count === 1 ? 'unit' : 'units'}`
                                : `${count} phòng phù hợp`}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            }

            case 'near_universities': {
              const unis = landmarks.filter((l) => l.category === 'UNIVERSITY').slice(0, section.limit);
              if (unis.length === 0) return null;
              return (
                <section key={section.id} className="space-y-4">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#102A43] flex items-center gap-2">
                      <GraduationCap className="w-6 h-6 text-[#00A982]" />
                      {copy.title}
                    </h2>
                    <p className="text-sm text-[#64748B]">{copy.description}</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {unis.map((lm) => (
                      <button
                        key={lm.id}
                        type="button"
                        onClick={() => onOpenUniversity(lm)}
                        className="p-3.5 rounded-xl bg-white border border-[#E2E8F0] hover:border-[#00A982] text-left cursor-pointer transition-colors"
                      >
                        <div className="text-sm font-semibold text-[#102A43] line-clamp-1">
                          {getLocalizedLandmarkName(lm, lang)}
                        </div>
                        <div className="text-[11px] text-[#64748B] mt-0.5">
                          {lm.district ? `${getLocalizedDistrict(lm.district, lang)}, ` : ''}
                          {getCityLabel(lm.city, lang, true)}
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              );
            }

            case 'near_industrial': {
              const list = landmarks.filter((l) => l.category === 'INDUSTRIAL_PARK').slice(0, section.limit);
              if (list.length === 0) return null;
              return (
                <section key={section.id} className="space-y-3">
                  <h2 className="font-display text-xl font-bold text-[#102A43] flex items-center gap-2">
                    <Factory className="w-5 h-5 text-[#00A982]" />
                    {copy.title}
                  </h2>
                  <div className="flex flex-wrap gap-2.5">
                    {list.map((lm) => (
                      <button
                        key={lm.id}
                        type="button"
                        onClick={() => onOpenUniversity(lm)}
                        className="px-4 py-2 rounded-xl bg-white border border-[#E2E8F0] hover:border-[#00A982] text-xs font-semibold text-[#102A43] cursor-pointer"
                      >
                        {getLocalizedLandmarkName(lm, lang)}
                      </button>
                    ))}
                  </div>
                </section>
              );
            }

            case 'near_metro': {
              const list = landmarks.filter((l) => l.category === 'METRO').slice(0, section.limit);
              if (list.length === 0) return null;
              return (
                <section key={section.id} className="space-y-3">
                  <h2 className="font-display text-xl font-bold text-[#102A43] flex items-center gap-2">
                    <TrainFront className="w-5 h-5 text-[#00A982]" />
                    {copy.title}
                  </h2>
                  <div className="flex flex-wrap gap-2.5">
                    {list.map((lm) => (
                      <button
                        key={lm.id}
                        type="button"
                        onClick={() => onOpenUniversity(lm)}
                        className="px-4 py-2 rounded-xl bg-[#E5F8F2] border border-[#00A982]/30 hover:bg-[#00A982] hover:text-white text-xs font-semibold text-[#007F64] transition-colors cursor-pointer"
                      >
                        {getLocalizedLandmarkName(lm, lang)}
                      </button>
                    ))}
                  </div>
                </section>
              );
            }

            case 'video_discovery': {
              const items = listings.filter((l) => l.hasVideoReview).slice(0, section.limit);
              if (items.length === 0) return null;
              return (
                <section key={section.id} className="space-y-4">
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#102A43] flex items-center gap-2">
                        <Play className="w-5 h-5 text-[#FF6846] fill-[#FF6846]" />
                        {copy.title}
                      </h2>
                      <p className="text-sm text-[#64748B]">{copy.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onApplyFilter({ videoOnly: true })}
                      className="text-xs font-semibold text-[#007F64] hover:underline cursor-pointer"
                    >
                      {lang === 'en' ? 'View all videos' : 'Xem tất cả video'}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {items.map(renderCard)}
                  </div>
                </section>
              );
            }

            case 'roommates': {
              const items = listings.filter((l) => l.category === 'o-ghep').slice(0, section.limit);
              if (items.length === 0) return null;
              return (
                <section key={section.id} className="space-y-4">
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#102A43]">
                        {copy.title}
                      </h2>
                      <p className="text-sm text-[#64748B]">{copy.description}</p>
                    </div>
                    {onOpenRoommates && (
                      <button
                        type="button"
                        onClick={onOpenRoommates}
                        className="text-xs font-semibold text-[#007F64] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        {lang === 'en' ? 'Find roommates' : 'Xem hồ sơ ở ghép'} <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {items.map(renderCard)}
                  </div>
                </section>
              );
            }

            case 'pet_friendly': {
              const items = listings.filter((l) => Boolean(l.room.petAllowed)).slice(0, section.limit);
              if (items.length === 0) return null;
              return (
                <section key={section.id} className="space-y-4">
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#102A43] flex items-center gap-2">
                        <PawPrint className="w-5 h-5 text-[#00A982]" />
                        {copy.title}
                      </h2>
                      <p className="text-sm text-[#64748B]">{copy.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onApplyFilter({ petAllowed: true })}
                      className="text-xs font-semibold text-[#007F64] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      {lang === 'en' ? 'View all' : 'Xem tất cả'} <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {items.map(renderCard)}
                  </div>
                </section>
              );
            }

            case 'furnished_apartments': {
              const items = listings
                .filter((l) => l.category === 'can-ho' && (l.amenities.includes('full-noi-that') || l.room.isFurnished))
                .slice(0, section.limit);
              if (items.length === 0) return null;
              return (
                <section key={section.id} className="space-y-4">
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#102A43]">
                        {copy.title}
                      </h2>
                      <p className="text-sm text-[#64748B]">{copy.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onApplyFilter({ categoryIds: ['can-ho'], requiredAmenities: ['full-noi-that'] })}
                      className="text-xs font-semibold text-[#007F64] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      {lang === 'en' ? 'View all' : 'Xem tất cả'} <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {items.map(renderCard)}
                  </div>
                </section>
              );
            }

            case 'budget_friendly': {
              const items = [...listings].sort((a, b) => a.price - b.price).slice(0, section.limit);
              if (items.length === 0) return null;
              return (
                <section key={section.id} className="space-y-4">
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#102A43]">
                        {copy.title}
                      </h2>
                      <p className="text-sm text-[#64748B]">{copy.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onApplyFilter({ sortBy: 'price-asc' })}
                      className="text-xs font-semibold text-[#007F64] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      {lang === 'en' ? 'Sort lowest' : 'Giá thấp nhất'} <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {items.map(renderCard)}
                  </div>
                </section>
              );
            }

            case 'near_workplaces': {
              const list = landmarks
                .filter((l) => l.category === 'OFFICE' || l.category === 'INDUSTRIAL_PARK')
                .slice(0, section.limit);
              if (list.length === 0) return null;
              return (
                <section key={section.id} className="space-y-3">
                  <h2 className="font-display text-xl font-bold text-[#102A43] flex items-center gap-2">
                    <Briefcase className="w-5 h-5 text-[#00A982]" />
                    {copy.title}
                  </h2>
                  <div className="flex flex-wrap gap-2.5">
                    {list.map((lm) => (
                      <button
                        key={lm.id}
                        type="button"
                        onClick={() => onOpenUniversity(lm)}
                        className="px-4 py-2 rounded-xl bg-white border border-[#E2E8F0] hover:border-[#00A982] text-xs font-semibold text-[#102A43] cursor-pointer"
                      >
                        {getLocalizedLandmarkName(lm, lang)}
                      </button>
                    ))}
                  </div>
                </section>
              );
            }

            case 'rental_requests': {
              const reqs = (db.rentalRequests || []).filter((r) => r.status === 'OPEN').slice(0, section.limit);
              if (reqs.length === 0) return null;
              return (
                <section key={section.id} className="space-y-4">
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#102A43] flex items-center gap-2">
                        <FileText className="w-5 h-5 text-[#00A982]" />
                        {copy.title}
                      </h2>
                      <p className="text-sm text-[#64748B]">{copy.description}</p>
                    </div>
                    {onOpenRentalRequests && (
                      <button
                        type="button"
                        onClick={onOpenRentalRequests}
                        className="text-xs font-semibold text-[#007F64] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        {lang === 'en' ? 'View requests' : 'Xem tất cả nhu cầu'} <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {reqs.map((req) => (
                      <button
                        key={req.id}
                        type="button"
                        onClick={() => onOpenRentalRequests?.()}
                        className="bg-white border border-[#E2E8F0] hover:border-[#00A982] rounded-2xl p-4 text-left space-y-1.5 cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#007F64]">{getCityLabel(req.city, lang, true)}</span>
                          <span className="text-[#64748B] tabular-nums">{req.occupants} {lang === 'en' ? 'people' : 'người'}</span>
                        </div>
                        <div className="font-bold text-sm text-[#102A43] tabular-nums">
                          {formatCurrencyLocalized(req.budgetMin, lang)} – {formatCurrencyLocalized(req.budgetMax, lang)}
                        </div>
                        <p className="text-xs text-[#64748B] line-clamp-2">{req.note || (req.district ? req.district : getCityLabel(req.city, lang))}</p>
                      </button>
                    ))}
                  </div>
                </section>
              );
            }

            case 'living_services': {
              const cats = LIVING_SERVICE_CATEGORIES.slice(0, section.limit);
              return (
                <section key={section.id} className="space-y-4">
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#102A43] flex items-center gap-2">
                        <Wrench className="w-5 h-5 text-[#00A982]" />
                        {copy.title}
                      </h2>
                      <p className="text-sm text-[#64748B]">{copy.description}</p>
                    </div>
                    {onOpenLivingServices && (
                      <button
                        type="button"
                        onClick={onOpenLivingServices}
                        className="text-xs font-semibold text-[#007F64] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        {lang === 'en' ? 'Browse services' : 'Xem tất cả dịch vụ'} <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    {cats.map((c) => {
                      const count = (db.livingServiceProviders || []).filter((p) => p.category === c.key).length;
                      return (
                        <button
                          key={c.key}
                          type="button"
                          onClick={() => onOpenLivingServices?.()}
                          className="bg-white border border-[#E2E8F0] hover:border-[#00A982] rounded-xl p-3.5 text-left cursor-pointer"
                        >
                          <div className="text-sm font-semibold text-[#102A43] line-clamp-1">
                            {lang === 'en' ? c.en : c.vi}
                          </div>
                          <div className="text-[11px] text-[#64748B] mt-1 tabular-nums">
                            {lang === 'en' ? `${count} demo partners` : `${count} đối tác mẫu`}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            }

            case 'price_insights':
              if (cityPriceInsights.length === 0) return null;
              return (
                <section key={section.id} className="space-y-4">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#102A43] flex items-center gap-2">
                      <TrendingUp className="w-5 h-5 text-[#00A982]" />
                      {copy.title}
                    </h2>
                    <p className="text-sm text-[#64748B]">{copy.description}</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {cityPriceInsights.map((row) => (
                      <div
                        key={row.city}
                        className="bg-white border border-[#E2E8F0] rounded-2xl p-4 space-y-1.5"
                      >
                        <div className="font-bold text-[#102A43]">
                          {getCityLabel(row.city, lang)}
                        </div>
                        <div className="text-lg font-extrabold text-[#007F64] tabular-nums">
                          {formatCurrencyLocalized(row.avg, lang)}
                        </div>
                        <div className="text-[11px] text-[#64748B] tabular-nums">
                          {lang === 'en'
                            ? `Avg. of ${row.count} units (${formatCurrencyLocalized(row.min, lang)} – ${formatCurrencyLocalized(row.max, lang)})`
                            : `Trung bình từ ${row.count} phòng (${formatCurrencyLocalized(row.min, lang)} – ${formatCurrencyLocalized(row.max, lang)})`}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              );

            case 'host_promo':
              return (
                <section
                  key={section.id}
                  className="bg-[#E5F8F2] border border-[#00A982]/25 rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-5"
                >
                  <div className="space-y-1.5 max-w-2xl">
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#102A43]">
                      {copy.title}
                    </h2>
                    <p className="text-sm text-[#334155]">{copy.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenHost}
                    className="h-11 px-6 rounded-xl bg-[#102A43] hover:bg-[#007F64] text-white font-semibold text-sm shrink-0 cursor-pointer transition-colors"
                  >
                    {lang === 'en' ? 'Open Host Portal' : 'Mở cổng chủ nhà'}
                  </button>
                </section>
              );

            case 'guides':
              return (
                <section key={section.id} className="space-y-4">
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#102A43] flex items-center gap-2">
                        <BookOpen className="w-5 h-5 text-[#00A982]" />
                        {copy.title}
                      </h2>
                      <p className="text-sm text-[#64748B]">{copy.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenGuide}
                      className="text-xs font-semibold text-[#007F64] hover:underline cursor-pointer"
                    >
                      {lang === 'en' ? 'View guides' : 'Xem cẩm nang'}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {RENTAL_GUIDES.slice(0, section.limit).map((rawGuide) => {
                      const g = getLocalizedGuide(rawGuide, lang);
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={onOpenGuide}
                          className="bg-white border border-[#E2E8F0] hover:border-[#00A982] rounded-2xl p-5 text-left space-y-2 cursor-pointer"
                        >
                          <div className="text-[11px] font-semibold text-[#007F64]">
                            {g.category} · {g.readTime}
                          </div>
                          <div className="font-bold text-[#102A43] line-clamp-2">{g.title}</div>
                          <p className="text-xs text-[#64748B] line-clamp-2">{g.excerpt}</p>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );

            case 'faq':
              return (
                <section key={section.id} className="space-y-4">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#102A43]">
                    {copy.title}
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {faqs.map((f) => (
                      <details
                        key={f.q}
                        className="bg-white border border-[#E2E8F0] rounded-2xl p-4 group"
                      >
                        <summary className="font-semibold text-sm text-[#102A43] cursor-pointer list-none flex items-center justify-between gap-2">
                          <span>{f.q}</span>
                          <span className="text-[#00A982] text-lg leading-none transition-transform duration-200 group-open:rotate-45">+</span>
                        </summary>
                        <p className="mt-2.5 text-xs text-[#475569] leading-relaxed nestra-scale-in">{f.a}</p>
                      </details>
                    ))}
                  </div>
                </section>
              );

              default:
                return null;
            }
          })();
          if (!content) return null;
          return (
            <RevealOnScroll key={section.id} delayMs={Math.min(idx * 35, 140)}>
              {content}
            </RevealOnScroll>
          );
        })}
    </div>
  );
}
