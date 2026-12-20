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
} from 'lucide-react';
import type { HomepageSectionConfig, Landmark, MarketplaceListingView, RentalCollection, SearchFilter, UserCostProfile } from '../types/domain';
import { CITIES } from '../data/mockListings';
import { CATEGORY_LABELS, formatVND } from '../utils/format';
import { resolveCollectionListings } from '../services/collectionService';
import { computeListingReviewSummary } from '../services/reviewService';
import { useAppStore } from '../contexts/AppStoreContext';
import { ListingCard } from './ListingCard';
import { RENTAL_GUIDES } from '../data/mockListings';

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
  onSelectListing: (listing: MarketplaceListingView) => void;
  onBookListing: (listing: MarketplaceListingView) => void;
  onToggleSave: (id: string) => void;
  onToggleCompare: (id: string) => void;
}

const FAQS = [
  {
    q: 'Tổng chi phí thực tế hàng tháng trên NESTRA được tính thế nào?',
    a: 'NESTRA cộng tiền thuê cơ bản, ước tính điện, nước, internet, gửi xe, rác và phí quản lý theo số người dùng của bạn. Các khoản chưa rõ đơn giá luôn ghi rõ “Chưa rõ”, tuyệt đối không tự cộng 0 đ.',
  },
  {
    q: 'Tọa độ và khoảng cách trên bản đồ có phải lộ trình đường bộ thực tế không?',
    a: 'Trong bản Demo hiện tại, tọa độ là mốc gần đúng và khoảng cách được tính theo đường chim bay (Haversine). Thời gian di chuyển đường bộ sẽ được bật khi kết nối Routing Provider ở môi trường Production.',
  },
  {
    q: 'Ai được phép gửi đánh giá xác thực?',
    a: 'Chỉ tài khoản có lịch hẹn xem phòng đã hoàn thành (COMPLETED) hoặc có hợp đồng/hồ sơ cư dân hợp lệ tại phòng đó mới được đăng đánh giá xác thực.',
  },
  {
    q: 'Dữ liệu thay đổi trên Demo có được lưu lại khi tải lại trang không?',
    a: 'Có. Toàn bộ phòng, hợp đồng, hóa đơn, lịch xem và bộ sưu tập cá nhân được lưu cục bộ trên trình duyệt qua IndexedDB (tự động chuyển sang localStorage nếu trình duyệt hạn chế).',
  },
];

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
  onSelectListing,
  onBookListing,
  onToggleSave,
  onToggleCompare,
}: HomeSectionsProps) {
  const { db, searchSynonyms } = useAppStore();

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
        .map((section) => {
          switch (section.key) {
            case 'categories':
              return (
                <section key={section.id} className="space-y-4">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#102A43]">{section.title}</h2>
                    <p className="text-sm text-[#64748B]">{section.description}</p>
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
                          <div className="font-bold text-[#102A43] group-hover:text-[#007F64]">{CATEGORY_LABELS[cat]}</div>
                          <div className="text-xs text-[#64748B] tabular-nums mt-0.5">{count} phòng đang mở</div>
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
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#102A43]">{section.title}</h2>
                      <p className="text-sm text-[#64748B]">{section.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onApplyFilter({ recentlyConfirmed: true, availableOnly: true })}
                      className="text-xs font-semibold text-[#007F64] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      Xem tất cả <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">{items.map(renderCard)}</div>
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
                        {section.title}
                      </h2>
                      <p className="text-sm text-[#64748B]">{section.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onApplyFilter({ verifiedOnly: true })}
                      className="text-xs font-semibold text-[#007F64] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      Lọc đã xác thực <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">{items.map(renderCard)}</div>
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
                      NESTRA Maps · OpenStreetMap
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold">{section.title}</h2>
                    <p className="text-sm text-white/80 leading-relaxed">{section.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenMap}
                    className="h-12 px-6 rounded-xl bg-[#00A982] hover:bg-[#007F64] text-white font-semibold text-sm inline-flex items-center gap-2 shrink-0 cursor-pointer transition-colors"
                  >
                    Mở bản đồ thông minh <ArrowRight className="w-4 h-4" />
                  </button>
                </section>
              );

            case 'featured_cities':
              return (
                <section key={section.id} className="space-y-4">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#102A43]">{section.title}</h2>
                    <p className="text-sm text-[#64748B]">{section.description}</p>
                  </div>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {CITIES.slice(0, section.limit).map((city) => {
                      const count = listings.filter((l) => l.city === city.name).length;
                      return (
                        <button
                          key={city.name}
                          type="button"
                          onClick={() => onOpenArea(city.name)}
                          className="relative aspect-[4/3] rounded-2xl overflow-hidden group text-left cursor-pointer"
                        >
                          <img src={city.coverImage} alt={city.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#102A43]/85 via-[#102A43]/25 to-transparent p-4 flex flex-col justify-end text-white">
                            <div className="font-display text-lg font-bold">{city.shortName}</div>
                            <div className="text-xs text-white/80 tabular-nums">{count} phòng đang mở</div>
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
                  count: resolveCollectionListings(col, listings, { landmarks, costProfile, synonyms: searchSynonyms }).length,
                }))
                .filter((x) => x.count > 0)
                .slice(0, section.limit);
              if (activeCols.length === 0) return null;
              return (
                <section key={section.id} className="space-y-4">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#102A43]">{section.title}</h2>
                    <p className="text-sm text-[#64748B]">{section.description}</p>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {activeCols.map(({ col, count }) => (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => onOpenCollection(col.slug)}
                        className="bg-white border border-[#E2E8F0] hover:border-[#00A982] rounded-2xl overflow-hidden text-left group cursor-pointer transition-all"
                      >
                        <div className="aspect-[16/10] bg-[#EDF2F7] overflow-hidden">
                          <img src={col.image} alt={col.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                        </div>
                        <div className="p-3.5">
                          <div className="font-bold text-sm text-[#102A43] group-hover:text-[#007F64] line-clamp-1">{col.title}</div>
                          <div className="text-xs text-[#64748B] tabular-nums mt-0.5">{count} phòng phù hợp</div>
                        </div>
                      </button>
                    ))}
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
                      {section.title}
                    </h2>
                    <p className="text-sm text-[#64748B]">{section.description}</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {unis.map((lm) => (
                      <button
                        key={lm.id}
                        type="button"
                        onClick={() => onOpenUniversity(lm)}
                        className="p-3.5 rounded-xl bg-white border border-[#E2E8F0] hover:border-[#00A982] text-left cursor-pointer transition-colors"
                      >
                        <div className="text-sm font-semibold text-[#102A43] line-clamp-1">{lm.name}</div>
                        <div className="text-[11px] text-[#64748B] mt-0.5">{lm.district}, {lm.city}</div>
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
                    {section.title}
                  </h2>
                  <div className="flex flex-wrap gap-2.5">
                    {list.map((lm) => (
                      <button
                        key={lm.id}
                        type="button"
                        onClick={() => onOpenUniversity(lm)}
                        className="px-4 py-2 rounded-xl bg-white border border-[#E2E8F0] hover:border-[#00A982] text-xs font-semibold text-[#102A43] cursor-pointer"
                      >
                        {lm.name}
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
                    {section.title}
                  </h2>
                  <div className="flex flex-wrap gap-2.5">
                    {list.map((lm) => (
                      <button
                        key={lm.id}
                        type="button"
                        onClick={() => onOpenUniversity(lm)}
                        className="px-4 py-2 rounded-xl bg-[#E5F8F2] border border-[#00A982]/30 hover:bg-[#00A982] hover:text-white text-xs font-semibold text-[#007F64] transition-colors cursor-pointer"
                      >
                        {lm.name}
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
                        {section.title}
                      </h2>
                      <p className="text-sm text-[#64748B]">{section.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onApplyFilter({ videoOnly: true })}
                      className="text-xs font-semibold text-[#007F64] hover:underline cursor-pointer"
                    >
                      Xem tất cả video
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">{items.map(renderCard)}</div>
                </section>
              );
            }

            case 'roommates': {
              const items = listings.filter((l) => l.category === 'o-ghep').slice(0, section.limit);
              if (items.length === 0) return null;
              return (
                <section key={section.id} className="space-y-4">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#102A43]">{section.title}</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">{items.map(renderCard)}</div>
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
                      {section.title}
                    </h2>
                    <p className="text-sm text-[#64748B]">{section.description}</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {cityPriceInsights.map((row) => (
                      <div key={row.city} className="bg-white border border-[#E2E8F0] rounded-2xl p-4 space-y-1.5">
                        <div className="font-bold text-[#102A43]">{row.city}</div>
                        <div className="text-lg font-extrabold text-[#007F64] tabular-nums">{formatVND(row.avg)}</div>
                        <div className="text-[11px] text-[#64748B] tabular-nums">
                          Trung bình từ {row.count} phòng ({formatVND(row.min)} – {formatVND(row.max)})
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
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#102A43]">{section.title}</h2>
                    <p className="text-sm text-[#334155]">{section.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenHost}
                    className="h-11 px-6 rounded-xl bg-[#102A43] hover:bg-[#007F64] text-white font-semibold text-sm shrink-0 cursor-pointer transition-colors"
                  >
                    Mở cổng chủ nhà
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
                        {section.title}
                      </h2>
                      <p className="text-sm text-[#64748B]">{section.description}</p>
                    </div>
                    <button type="button" onClick={onOpenGuide} className="text-xs font-semibold text-[#007F64] hover:underline cursor-pointer">
                      Xem cẩm nang
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {RENTAL_GUIDES.slice(0, section.limit).map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={onOpenGuide}
                        className="bg-white border border-[#E2E8F0] hover:border-[#00A982] rounded-2xl p-5 text-left space-y-2 cursor-pointer"
                      >
                        <div className="text-[11px] font-semibold text-[#007F64]">{g.category} · {g.readTime}</div>
                        <div className="font-bold text-[#102A43] line-clamp-2">{g.title}</div>
                        <p className="text-xs text-[#64748B] line-clamp-2">{g.excerpt}</p>
                      </button>
                    ))}
                  </div>
                </section>
              );

            case 'faq':
              return (
                <section key={section.id} className="space-y-4">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#102A43]">{section.title}</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {FAQS.map((f) => (
                      <details key={f.q} className="bg-white border border-[#E2E8F0] rounded-2xl p-4 group">
                        <summary className="font-semibold text-sm text-[#102A43] cursor-pointer list-none flex items-center justify-between gap-2">
                          <span>{f.q}</span>
                          <span className="text-[#00A982] text-lg leading-none">+</span>
                        </summary>
                        <p className="mt-2.5 text-xs text-[#475569] leading-relaxed">{f.a}</p>
                      </details>
                    ))}
                  </div>
                </section>
              );

            default:
              return null;
          }
        })}
    </div>
  );
}
