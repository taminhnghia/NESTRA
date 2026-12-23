import { useMemo, useState } from 'react';
import { Send, SlidersHorizontal, ShieldCheck, CheckCircle2, AlertCircle } from 'lucide-react';
import type { MarketplaceListingView } from '../types/domain';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import { getAmenityLabel, getCategoryLabel, getCityLabel } from '../i18n/labels';
import {
  formatCurrencyLocalized,
  formatDistanceLocalized,
  formatMonthlyRentLocalized,
  getLocalizedDistrict,
  getLocalizedListingTitle,
} from '../i18n/content';
import {
  DEFAULT_AI_WEIGHTS,
  evaluateAIMatchingV2,
  parseSmartPreferenceQuery,
  type AIMatchingWeights,
} from '../services/aiMatchingService';

interface NestraAIPageProps {
  brandName: string;
  listings: MarketplaceListingView[];
  onSelectListing: (listing: MarketplaceListingView) => void;
}

const SAMPLE_PROMPTS_VI = [
  'Phòng gần UEH dưới 4 triệu cho 2 người, có điều hòa, cửa sổ',
  'Phòng trọ gần HUTECH tổng chi phí dưới 5 triệu có điều hòa, giờ tự do',
  'Căn hộ mini ban công tại TP. HCM dưới 6 triệu, có thang máy',
  'Studio gần biển Mỹ Khê Đà Nẵng đầy đủ nội thất dưới 5 triệu',
];

const SAMPLE_PROMPTS_EN = [
  'Room near UEH under 4M for 2 people with AC and window',
  'Room near HUTECH under 5M total with AC and flexible hours',
  'Mini apartment with balcony in HCMC under 6M and elevator',
  'Furnished studio near My Khe Beach Da Nang under 5M',
];

function translateMatchReason(text: string, lang: 'vi' | 'en'): string {
  if (lang === 'vi') return text;
  return text
    .replace(/Trong ngân sách thuê/gi, 'Within rent budget')
    .replace(/Tổng chi phí ước tính hợp lý/gi, 'Estimated total cost within budget')
    .replace(/Gần địa điểm mốc/gi, 'Close to target landmark')
    .replace(/Đầy đủ tiện ích yêu cầu/gi, 'Includes requested amenities')
    .replace(/Đã xác thực/gi, 'Verified listing')
    .replace(/Phù hợp số người ở/gi, 'Fits occupant count')
    .replace(/Còn trống ngay/gi, 'Available immediately')
    .replace(/Vượt ngân sách/gi, 'Over budget')
    .replace(/Thiếu tiện ích/gi, 'Missing amenity')
    .replace(/Quá xa mốc/gi, 'Outside preferred radius')
    .replace(/Cần xác nhận/gi, 'Needs confirmation')
    .replace(/chưa rõ phí/gi, 'unknown utility fee');
}

export function NestraAIPage({ brandName, listings, onSelectListing }: NestraAIPageProps) {
  const { lang, tr } = useLanguage();
  const { landmarks, db } = useAppStore();
  const samplePrompts = lang === 'en' ? SAMPLE_PROMPTS_EN : SAMPLE_PROMPTS_VI;
  const [input, setInput] = useState(SAMPLE_PROMPTS_VI[0]);
  const [activeQuery, setActiveQuery] = useState(SAMPLE_PROMPTS_VI[0]);
  const [weights, setWeights] = useState<AIMatchingWeights>(DEFAULT_AI_WEIGHTS);
  const [showWeights, setShowWeights] = useState(false);

  const profile = useMemo(() => parseSmartPreferenceQuery(activeQuery, landmarks), [activeQuery, landmarks]);
  const result = useMemo(
    () =>
      evaluateAIMatchingV2(listings, profile, {
        weights,
        landmarks,
        reviews: db.reviews || [],
        includeNearMatches: true,
      }),
    [listings, profile, weights, landmarks, db.reviews]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    setActiveQuery(input.trim());
  };

  const renderCard = (rec: (typeof result.exactMatches)[number], isNear = false) => {
    const title = getLocalizedListingTitle(rec.listing.id, rec.listing.title, lang);
    return (
      <article
        key={rec.listing.id}
        onClick={() => onSelectListing(rec.listing)}
        className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden flex flex-col cursor-pointer hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200"
      >
        <div className="aspect-[4/3] w-full bg-[#EDF2F7] overflow-hidden relative">
          <img src={rec.listing.images[0]} alt={title} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="w-full h-full object-cover transition-transform duration-500 ease-out hover:scale-[1.04]" />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#102A43]/90 to-transparent p-3 flex items-end justify-between text-white">
            <div>
              <div className="text-[10px] text-white/80">
                {isNear ? tr('Gợi ý gần đúng', 'Close match') : tr('Độ phù hợp', 'Match score')}
              </div>
              <div className="font-display text-lg font-bold tabular-nums leading-none">{rec.matchScore}/100</div>
            </div>
            <div className="text-right">
              <div className="text-[10px] text-white/80">{tr('Độ đủ dữ liệu', 'Data completeness')}</div>
              <div className="text-xs font-semibold tabular-nums inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#00A982]" />
                {rec.dataCompleteness}%
              </div>
            </div>
          </div>
        </div>

        <div className="p-4 flex-1 flex flex-col space-y-3">
          <div>
            <div className="text-[11px] text-[#64748B]">
              {getCategoryLabel(rec.listing.category, lang)} · {rec.listing.area} m² ·{' '}
              {getLocalizedDistrict(rec.listing.district, lang)}
              {rec.distanceKm !== null && ` · ${formatDistanceLocalized(rec.distanceKm, lang)}`}
            </div>
            <h3 className="mt-1 text-[15px] font-semibold text-[#102A43] line-clamp-2 leading-snug">
              {title}
            </h3>
            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <span className="text-base font-bold text-[#007F64] tabular-nums">
                {formatMonthlyRentLocalized(rec.listing.price, lang)}
              </span>
              <span className="text-[11px] text-[#64748B] tabular-nums">
                {rec.cost.hasIncompleteInfo
                  ? tr('Thiếu thông tin phí', 'Missing fee info')
                  : `${tr('Tổng', 'Total')} ~${formatCurrencyLocalized(rec.cost.monthlyEstimatedTotal, lang)}`}
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-[#F1F5F9] space-y-1 text-xs flex-1">
            {rec.matchedReasons.map((r) => (
              <div key={r} className="flex items-start gap-1.5 text-[#007F64]">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{translateMatchReason(r, lang)}</span>
              </div>
            ))}
            {rec.hardConstraintViolations.map((v) => (
              <div key={v} className="flex items-start gap-1.5 text-[#FF6846]">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  {tr('Chưa đạt', 'Missed')}: {translateMatchReason(v, lang)}
                </span>
              </div>
            ))}
            {rec.itemsToConfirm.map((c) => (
              <div key={c} className="flex items-start gap-1.5 text-amber-800">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                <span>{translateMatchReason(c, lang)}</span>
              </div>
            ))}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="bg-[#F5F7FA] min-h-[calc(100vh-4rem)] py-4 sm:py-10 md:py-12">
      <div className="max-w-[1200px] mx-auto px-3 sm:px-6 space-y-4 sm:space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-2.5 sm:gap-4">
          <div className="max-w-2xl">
            <h1 className="font-display text-xl sm:text-4xl font-bold text-[#102A43] tracking-tight leading-tight">
              {tr(`${brandName} — Gợi ý phòng thông minh`, `${brandName} Smart Match`)}
            </h1>
            <p className="mt-1 sm:mt-2 text-xs sm:text-sm text-[#475569] leading-snug sm:leading-relaxed">
              {tr(
                'Phân tích nhu cầu tự nhiên, tách ràng buộc bắt buộc và ưu tiên, loại bỏ phòng hết hạn hoặc đã thuê, và hiển thị rõ mức độ đầy đủ dữ liệu trước khi chấm điểm.',
                'Parses natural language criteria, separates hard vs. soft preferences, filters out unavailable units, and highlights data completeness before scoring.'
              )}
            </p>
          </div>
          <div className="text-[11px] sm:text-xs font-medium text-[#102A43] bg-white border border-[#E2E8F0] px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg shrink-0 self-start">
            {tr('Chế độ thử nghiệm cục bộ (chạy trên quy tắc)', 'Local demo mode (rule-based matching)')}
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-3.5 sm:p-6 space-y-3 sm:space-y-4">
          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5 sm:gap-3">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={tr(
                'Ví dụ: Phòng gần UEH dưới 4 triệu cho 2 người, có điều hòa, cửa sổ...',
                'e.g. Room near UEH under 4M for 2 people with AC and window...'
              )}
              aria-label={tr('Nhập yêu cầu tìm phòng', 'Enter rental requirements')}
              className="w-full sm:flex-1 h-11 sm:h-12 shrink-0 sm:shrink px-3.5 sm:px-4 bg-[#F5F7FA] border border-[#E2E8F0] rounded-xl text-sm text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#00A982]"
            />
            <button
              type="submit"
              className="h-10 sm:h-12 px-5 sm:px-6 rounded-xl bg-[#00A982] hover:bg-[#007F64] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {tr('Phân tích & Tìm', 'Analyze & Match')}
            </button>
          </form>

          <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-1.5 sm:gap-2 pb-1 sm:pb-0 text-[11px] sm:text-xs">
            <span className="text-[#64748B] font-medium shrink-0">{tr('Thử nhanh:', 'Quick examples:')}</span>
            {samplePrompts.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setInput(p);
                  setActiveQuery(p);
                }}
                className="shrink-0 whitespace-nowrap sm:whitespace-normal px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg bg-[#F5F7FA] hover:bg-[#E5F8F2] border border-[#E2E8F0] hover:border-[#00A982]/40 text-[#334155] hover:text-[#007F64] transition-colors text-left cursor-pointer"
              >
                {p}
              </button>
            ))}
          </div>

          <div className="pt-3 sm:pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 sm:gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-1.5 text-[#334155]">
              <strong className="text-[#102A43] mr-1">{tr('Đã nhận diện:', 'Detected:')}</strong>
              <span className="px-2 py-0.5 rounded-md bg-[#F5F7FA] border border-[#E2E8F0]">
                {profile.landmarkName || (profile.city ? getCityLabel(profile.city, lang) : tr('Toàn quốc', 'All cities'))}
              </span>
              {profile.category && (
                <span className="px-2 py-0.5 rounded-md bg-[#F5F7FA] border border-[#E2E8F0]">
                  {getCategoryLabel(profile.category, lang)}
                </span>
              )}
              {profile.maxRent && (
                <span className="px-2 py-0.5 rounded-md bg-[#E5F8F2] text-[#007F64] font-semibold">
                  {tr('Giá', 'Rent')} ≤ {(profile.maxRent / 1_000_000).toFixed(1)} {tr('triệu', 'M')}
                </span>
              )}
              {profile.maxTotalMonthlyCost && (
                <span className="px-2 py-0.5 rounded-md bg-[#E5F8F2] text-[#007F64] font-semibold">
                  {tr('Tổng', 'Total')} ≤ {(profile.maxTotalMonthlyCost / 1_000_000).toFixed(1)} {tr('triệu', 'M')}
                </span>
              )}
              {profile.occupants && (
                <span className="px-2 py-0.5 rounded-md bg-[#F5F7FA] border border-[#E2E8F0]">
                  {tr(`${profile.occupants} người`, `${profile.occupants} person(s)`)}
                </span>
              )}
              {profile.requiredAmenities.map((a) => (
                <span key={a} className="px-2 py-0.5 rounded-md bg-[#F5F7FA] border border-[#E2E8F0]">
                  {getAmenityLabel(a, lang)}
                </span>
              ))}
              {!profile.landmarkName && !profile.city && !profile.maxRent && !profile.maxTotalMonthlyCost && (
                <span className="text-amber-700">
                  {tr('Gợi ý: thêm khu vực hoặc ngân sách (vd: "dưới 4tr5") để lọc chính xác hơn.', 'Tip: add an area or budget (e.g. "under 4.5M") for sharper matches.')}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowWeights((p) => !p)}
              className="inline-flex items-center gap-1.5 font-semibold text-[#007F64] hover:underline cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {showWeights ? tr('Ẩn trọng số 7 tiêu chí', 'Hide 7 criteria weights') : tr('Tùy chỉnh trọng số', 'Tune weights')}
            </button>
          </div>

          {showWeights && (
            <div className="p-4 bg-[#F5F7FA] border border-[#E2E8F0] rounded-xl grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 text-[11px]">
              {(
                [
                  { key: 'budget', vi: 'Ngân sách', en: 'Budget' },
                  { key: 'location', vi: 'Vị trí', en: 'Location' },
                  { key: 'amenities', vi: 'Tiện nghi', en: 'Amenities' },
                  { key: 'verification', vi: 'Xác thực', en: 'Verified' },
                  { key: 'livingConditions', vi: 'Điều kiện sống', en: 'Living' },
                  { key: 'neighborhood', vi: 'Khu vực', en: 'Area' },
                  { key: 'verifiedReviews', vi: 'Đánh giá', en: 'Reviews' },
                ] as const
              ).map((item) => (
                <label key={item.key} className="space-y-1 block">
                  <div className="flex justify-between font-medium text-[#102A43]">
                    <span>{lang === 'en' ? item.en : item.vi}</span>
                    <span className="tabular-nums text-[#007F64]">{weights[item.key]}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={40}
                    step={5}
                    value={weights[item.key]}
                    onChange={(e) => setWeights((prev) => ({ ...prev, [item.key]: Number(e.target.value) }))}
                    className="w-full accent-[#00A982] cursor-pointer"
                  />
                </label>
              ))}
            </div>
          )}
        </div>

        {/* Exact matches */}
        <section className="space-y-4">
          <div className="flex items-center justify-between text-sm flex-wrap gap-2">
            <h2 className="font-display text-lg font-bold text-[#102A43]">
              {tr(`Đạt điều kiện bắt buộc (${result.exactMatches.length})`, `Exact matches (${result.exactMatches.length})`)}
            </h2>
            {result.excludedUnavailableCount > 0 && (
              <span className="text-xs text-[#64748B]">
                {tr(
                  `Đã loại ${result.excludedUnavailableCount} phòng không còn trống / quá hạn`,
                  `Excluded ${result.excludedUnavailableCount} unavailable or stale listing(s)`
                )}
              </span>
            )}
          </div>
          {result.exactMatches.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {result.exactMatches.map((r) => renderCard(r, false))}
            </div>
          ) : (
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-8 text-center text-sm text-[#64748B]">
              {tr(
                'Chưa có phòng đạt toàn bộ điều kiện bắt buộc. Xem các gợi ý gần đúng bên dưới để cân nhắc điều chỉnh tiêu chí.',
                'No units met every strict constraint. Check the close matches below or loosen your criteria.'
              )}
            </div>
          )}
        </section>

        {result.nearMatches.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display text-lg font-bold text-[#102A43]">
              {tr(`Gợi ý gần đúng (${result.nearMatches.slice(0, 6).length})`, `Close matches (${result.nearMatches.slice(0, 6).length})`)}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {result.nearMatches.slice(0, 6).map((r) => renderCard(r, true))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
