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

  const lifestyleCards = useMemo(
    () => [
      {
        key: 'student',
        image: '/src/assets/images/lifestyle_student_1797951381373.jpg',
        title: lang === 'en' ? 'Student Living' : 'Sinh viên & Học tập',
        subtitle:
          lang === 'en'
            ? 'Affordable rooms near campuses and transit.'
            : 'Phòng trọ minh bạch chi phí gần các cụm đại học.',
        filter: { categoryIds: ['phong-tro'] } as SearchFilter,
      },
      {
        key: 'professional',
        image: '/src/assets/images/lifestyle_professional_1797951382029.jpg',
        title: lang === 'en' ? 'Young Professionals' : 'Người đi làm trẻ',
        subtitle:
          lang === 'en'
            ? 'Compact studios ready for focused work and rest.'
            : 'Studio tiện nghi, yên tĩnh, thuận tiện đi làm.',
        filter: { categoryIds: ['can-ho'] } as SearchFilter,
      },
      {
        key: 'family',
        image: '/src/assets/images/lifestyle_family_1797951382308.jpg',
        title: lang === 'en' ? 'Family Homes' : 'Gia đình & Dài hạn',
        subtitle:
          lang === 'en'
            ? 'Spacious houses with natural light and storage.'
            : 'Nhà nguyên căn thoáng sáng, an tâm ở lâu dài.',
        filter: { categoryIds: ['nha-nguyen-can'] } as SearchFilter,
      },
      {
        key: 'corporate',
        image: '/src/assets/images/lifestyle_corporate_1797951383085.jpg',
        title: lang === 'en' ? 'Shared & Teams' : 'Ở ghép & Nhóm bạn',
        subtitle:
          lang === 'en'
            ? 'Split rent clearly with verified shared living.'
            : 'Chia sẻ chi phí rõ ràng trong không gian chung.',
        filter: { categoryIds: ['o-ghep'] } as SearchFilter,
      },
    ],
    [lang]
  );

  return (
    <div className="space-y-14 py-12">
      {/* Editorial Lifestyle Showcase (4 architectural photographs) */}
      <RevealOnScroll>
        <section className="space-y-5">
          <div className="flex items-end justify-between gap-4 flex-wrap">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#123D35]">
                {lang === 'en' ? 'Explore by Lifestyle' : 'Khám phá theo phong cách sống'}
              </h2>
              <p className="text-sm text-[#58666E] mt-1">
                {lang === 'en'
                  ? 'Choose spaces designed around how you study, work, and live.'
                  : 'Chọn không gian phù hợp với nhịp học tập, làm việc và sinh hoạt mỗi ngày.'}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {lifestyleCards.map((card) => (
              <button
                key={card.key}
                type="button"
                onClick={() => onApplyFilter(card.filter)}
                className="group relative aspect-[4/3] rounded-2xl overflow-hidden text-left bg-[#123D35] border border-[#E2E0D8] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20A47B]"
              >
                <img
                  src={card.image}
                  alt={card.title}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B2A24]/90 via-[#0B2A24]/30 to-transparent p-4 flex flex-col justify-end">
                  <div className="font-display text-base font-bold text-white flex items-center justify-between gap-2">
                    <span>{card.title}</span>
                    <ArrowRight className="w-4 h-4 text-[#D5B47C] transition-transform duration-200 group-hover:translate-x-1 shrink-0" />
                  </div>
                  <p className="text-xs text-white/85 mt-1 line-clamp-2">{card.subtitle}</p>
                </div>
              </button>
            ))}
          </div>
        </section>
      </RevealOnScroll>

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
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#123D35]">
                      {copy.title}
                    </h2>
                    <p className="text-sm text-[#58666E]">{copy.description}</p>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                    {(['phong-tro', 'can-ho', 'nha-nguyen-can', 'o-ghep'] as const).map((cat) => {
                      const count = listings.filter((l) => l.category === cat).length;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => onApplyFilter({ categoryIds: [cat] })}
                          className="p-4 rounded-2xl bg-white border border-[#E2E0D8] hover:border-[#20A47B] hover:shadow-md transition-all text-left cursor-pointer group"
                        >
                          <div className="w-10 h-10 rounded-xl bg-[#E4EEE9] text-[#123D35] flex items-center justify-center mb-3">
                            <Building2 className="w-5 h-5" />
                          </div>
                          <div className="font-bold text-[#123D35] group-hover:text-[#167F5E]">
                            {getCategoryLabel(cat, lang)}
                          </div>
                          <div className="text-xs text-[#58666E] tabular-nums mt-0.5">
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
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#123D35]">
                        {copy.title}
                      </h2>
                      <p className="text-sm text-[#58666E]">{copy.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onApplyFilter({ recentlyConfirmed: true, availableOnly: true })}
                      className="text-xs font-semibold text-[#167F5E] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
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
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#123D35] flex items-center gap-2">
                        <ShieldCheck className="w-6 h-6 text-[#20A47B]" />
                        {copy.title}
                      </h2>
                      <p className="text-sm text-[#58666E]">{copy.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onApplyFilter({ verifiedOnly: true })}
                      className="text-xs font-semibold text-[#167F5E] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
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
                  className="bg-[#123D35] text-white rounded-3xl p-6 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
                >
                  <div className="space-y-2 max-w-2xl">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E4EEE9]">
                      <MapIcon className="w-4 h-4 text-[#20A47B]" />
                      {lang === 'en' ? 'NESTRA Smart Maps' : 'Bản đồ thông minh NESTRA'}
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold">{copy.title}</h2>
                    <p className="text-sm text-white/80 leading-relaxed">{copy.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenMap}
                    className="h-12 px-6 rounded-xl bg-[#20A47B] hover:bg-[#167F5E] text-white font-semibold text-sm inline-flex items-center gap-2 shrink-0 cursor-pointer transition-colors"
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
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#123D35]">
                      {copy.title}
                    </h2>
                    <p className="text-sm text-[#58666E]">{copy.description}</p>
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
                          <div className="absolute inset-0 bg-gradient-to-t from-[#123D35]/85 via-[#123D35]/25 to-transparent p-4 flex flex-col justify-end text-white">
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
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#123D35]">
                      {copy.title}
                    </h2>
                    <p className="text-sm text-[#58666E]">{copy.description}</p>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {activeCols.map(({ col, count }) => {
                      const colCopy = getLocalizedCollection(col, lang);
                      return (
                        <button
                          key={col.id}
                          type="button"
                          onClick={() => onOpenCollection(col.slug)}
                          className="bg-white border border-[#E2E0D8] hover:border-[#20A47B] rounded-2xl overflow-hidden text-left group cursor-pointer transition-all"
                        >
                          <div className="aspect-[16/10] bg-[#ECE9E0] overflow-hidden">
                            <img
                              src={col.image}
                              alt={colCopy.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                          </div>
                          <div className="p-3.5">
                            <div className="font-bold text-sm text-[#123D35] group-hover:text-[#167F5E] line-clamp-1">
                              {colCopy.title}
                            </div>
                            <div className="text-xs text-[#58666E] tabular-nums mt-0.5">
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
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#123D35] flex items-center gap-2">
                      <GraduationCap className="w-6 h-6 text-[#20A47B]" />
                      {copy.title}
                    </h2>
                    <p className="text-sm text-[#58666E]">{copy.description}</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {unis.map((lm) => (
                      <button
                        key={lm.id}
                        type="button"
                        onClick={() => onOpenUniversity(lm)}
                        className="p-3.5 rounded-xl bg-white border border-[#E2E0D8] hover:border-[#20A47B] text-left cursor-pointer transition-colors"
                      >
                        <div className="text-sm font-semibold text-[#123D35] line-clamp-1">
                          {getLocalizedLandmarkName(lm, lang)}
                        </div>
                        <div className="text-[11px] text-[#58666E] mt-0.5">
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
                  <h2 className="font-display text-xl font-bold text-[#123D35] flex items-center gap-2">
                    <Factory className="w-5 h-5 text-[#20A47B]" />
                    {copy.title}
                  </h2>
                  <div className="flex flex-wrap gap-2.5">
                    {list.map((lm) => (
                      <button
                        key={lm.id}
                        type="button"
                        onClick={() => onOpenUniversity(lm)}
                        className="px-4 py-2 rounded-xl bg-white border border-[#E2E0D8] hover:border-[#20A47B] text-xs font-semibold text-[#123D35] cursor-pointer"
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
                  <h2 className="font-display text-xl font-bold text-[#123D35] flex items-center gap-2">
                    <TrainFront className="w-5 h-5 text-[#20A47B]" />
                    {copy.title}
                  </h2>
                  <div className="flex flex-wrap gap-2.5">
                    {list.map((lm) => (
                      <button
                        key={lm.id}
                        type="button"
                        onClick={() => onOpenUniversity(lm)}
                        className="px-4 py-2 rounded-xl bg-[#E4EEE9] border border-[#20A47B]/30 hover:bg-[#20A47B] hover:text-white text-xs font-semibold text-[#167F5E] transition-colors cursor-pointer"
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
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#123D35] flex items-center gap-2">
                        <Play className="w-5 h-5 text-[#D9644A] fill-[#D9644A]" />
                        {copy.title}
                      </h2>
                      <p className="text-sm text-[#58666E]">{copy.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onApplyFilter({ videoOnly: true })}
                      className="text-xs font-semibold text-[#167F5E] hover:underline cursor-pointer"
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
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#123D35]">
                        {copy.title}
                      </h2>
                      <p className="text-sm text-[#58666E]">{copy.description}</p>
                    </div>
                    {onOpenRoommates && (
                      <button
                        type="button"
                        onClick={onOpenRoommates}
                        className="text-xs font-semibold text-[#167F5E] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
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
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#123D35] flex items-center gap-2">
                        <PawPrint className="w-5 h-5 text-[#20A47B]" />
                        {copy.title}
                      </h2>
                      <p className="text-sm text-[#58666E]">{copy.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onApplyFilter({ petAllowed: true })}
                      className="text-xs font-semibold text-[#167F5E] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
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
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#123D35]">
                        {copy.title}
                      </h2>
                      <p className="text-sm text-[#58666E]">{copy.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onApplyFilter({ categoryIds: ['can-ho'], requiredAmenities: ['full-noi-that'] })}
                      className="text-xs font-semibold text-[#167F5E] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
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
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#123D35]">
                        {copy.title}
                      </h2>
                      <p className="text-sm text-[#58666E]">{copy.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onApplyFilter({ sortBy: 'price-asc' })}
                      className="text-xs font-semibold text-[#167F5E] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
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
                  <h2 className="font-display text-xl font-bold text-[#123D35] flex items-center gap-2">
                    <Briefcase className="w-5 h-5 text-[#20A47B]" />
                    {copy.title}
                  </h2>
                  <div className="flex flex-wrap gap-2.5">
                    {list.map((lm) => (
                      <button
                        key={lm.id}
                        type="button"
                        onClick={() => onOpenUniversity(lm)}
                        className="px-4 py-2 rounded-xl bg-white border border-[#E2E0D8] hover:border-[#20A47B] text-xs font-semibold text-[#123D35] cursor-pointer"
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
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#123D35] flex items-center gap-2">
                        <FileText className="w-5 h-5 text-[#20A47B]" />
                        {copy.title}
                      </h2>
                      <p className="text-sm text-[#58666E]">{copy.description}</p>
                    </div>
                    {onOpenRentalRequests && (
                      <button
                        type="button"
                        onClick={onOpenRentalRequests}
                        className="text-xs font-semibold text-[#167F5E] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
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
                        className="bg-white border border-[#E2E0D8] hover:border-[#20A47B] rounded-2xl p-4 text-left space-y-1.5 cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#167F5E]">{getCityLabel(req.city, lang, true)}</span>
                          <span className="text-[#58666E] tabular-nums">{req.occupants} {lang === 'en' ? 'people' : 'người'}</span>
                        </div>
                        <div className="font-bold text-sm text-[#123D35] tabular-nums">
                          {formatCurrencyLocalized(req.budgetMin, lang)} – {formatCurrencyLocalized(req.budgetMax, lang)}
                        </div>
                        <p className="text-xs text-[#58666E] line-clamp-2">{req.note || (req.district ? req.district : getCityLabel(req.city, lang))}</p>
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
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#123D35] flex items-center gap-2">
                        <Wrench className="w-5 h-5 text-[#20A47B]" />
                        {copy.title}
                      </h2>
                      <p className="text-sm text-[#58666E]">{copy.description}</p>
                    </div>
                    {onOpenLivingServices && (
                      <button
                        type="button"
                        onClick={onOpenLivingServices}
                        className="text-xs font-semibold text-[#167F5E] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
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
                          className="bg-white border border-[#E2E0D8] hover:border-[#20A47B] rounded-xl p-3.5 text-left cursor-pointer"
                        >
                          <div className="text-sm font-semibold text-[#123D35] line-clamp-1">
                            {lang === 'en' ? c.en : c.vi}
                          </div>
                          <div className="text-[11px] text-[#58666E] mt-1 tabular-nums">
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
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#123D35] flex items-center gap-2">
                      <TrendingUp className="w-5 h-5 text-[#20A47B]" />
                      {copy.title}
                    </h2>
                    <p className="text-sm text-[#58666E]">{copy.description}</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {cityPriceInsights.map((row) => (
                      <div
                        key={row.city}
                        className="bg-white border border-[#E2E0D8] rounded-2xl p-4 space-y-1.5"
                      >
                        <div className="font-bold text-[#123D35]">
                          {getCityLabel(row.city, lang)}
                        </div>
                        <div className="text-lg font-extrabold text-[#167F5E] tabular-nums">
                          {formatCurrencyLocalized(row.avg, lang)}
                        </div>
                        <div className="text-[11px] text-[#58666E] tabular-nums">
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
                  className="bg-[#E4EEE9] border border-[#20A47B]/25 rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-5"
                >
                  <div className="space-y-1.5 max-w-2xl">
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#123D35]">
                      {copy.title}
                    </h2>
                    <p className="text-sm text-[#334155]">{copy.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenHost}
                    className="h-11 px-6 rounded-xl bg-[#123D35] hover:bg-[#167F5E] text-white font-semibold text-sm shrink-0 cursor-pointer transition-colors"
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
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#123D35] flex items-center gap-2">
                        <BookOpen className="w-5 h-5 text-[#20A47B]" />
                        {copy.title}
                      </h2>
                      <p className="text-sm text-[#58666E]">{copy.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenGuide}
                      className="text-xs font-semibold text-[#167F5E] hover:underline cursor-pointer"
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
                          className="bg-white border border-[#E2E0D8] hover:border-[#20A47B] rounded-2xl p-5 text-left space-y-2 cursor-pointer"
                        >
                          <div className="text-[11px] font-semibold text-[#167F5E]">
                            {g.category} · {g.readTime}
                          </div>
                          <div className="font-bold text-[#123D35] line-clamp-2">{g.title}</div>
                          <p className="text-xs text-[#58666E] line-clamp-2">{g.excerpt}</p>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );

            case 'faq':
              return (
                <section key={section.id} className="space-y-4">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#123D35]">
                    {copy.title}
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {faqs.map((f) => (
                      <details
                        key={f.q}
                        className="bg-white border border-[#E2E0D8] rounded-2xl p-4 group"
                      >
                        <summary className="font-semibold text-sm text-[#123D35] cursor-pointer list-none flex items-center justify-between gap-2">
                          <span>{f.q}</span>
                          <span className="text-[#20A47B] text-lg leading-none transition-transform duration-200 group-open:rotate-45">+</span>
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
