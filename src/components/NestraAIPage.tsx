import { useMemo, useState } from 'react';
import { Send, SlidersHorizontal, ShieldCheck, CheckCircle2, AlertCircle } from 'lucide-react';
import type { MarketplaceListingView } from '../types/domain';
import { useAppStore } from '../contexts/AppStoreContext';
import {
  DEFAULT_AI_WEIGHTS,
  evaluateAIMatchingV2,
  parseSmartPreferenceQuery,
  type AIMatchingWeights,
} from '../services/aiMatchingService';
import { formatStraightLineDistance } from '../services/locationService';
import { AMENITY_LABELS, CATEGORY_LABELS, formatPricePerMonth, formatVND } from '../utils/format';

interface NestraAIPageProps {
  brandName: string;
  listings: MarketplaceListingView[];
  onSelectListing: (listing: MarketplaceListingView) => void;
}

const SAMPLE_PROMPTS = [
  'Phòng gần UEH dưới 4 triệu cho 2 người, có máy lạnh, cửa sổ',
  'Phòng trọ gần HUTECH tổng chi phí dưới 5 triệu có điều hòa, giờ tự do',
  'Căn hộ mini ban công tại TP. HCM dưới 6 triệu, có thang máy',
  'Studio gần biển Mỹ Khê Đà Nẵng đầy đủ nội thất dưới 5 triệu',
];

export function NestraAIPage({ brandName, listings, onSelectListing }: NestraAIPageProps) {
  const { landmarks, db } = useAppStore();
  const [input, setInput] = useState(SAMPLE_PROMPTS[0]);
  const [activeQuery, setActiveQuery] = useState(SAMPLE_PROMPTS[0]);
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

  const renderCard = (rec: (typeof result.exactMatches)[number], isNear = false) => (
    <article
      key={rec.listing.id}
      onClick={() => onSelectListing(rec.listing)}
      className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden flex flex-col cursor-pointer hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200"
    >
      <div className="aspect-[4/3] w-full bg-[#EDF2F7] overflow-hidden relative">
        <img src={rec.listing.images[0]} alt={rec.listing.title} className="w-full h-full object-cover" />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#102A43]/90 to-transparent p-3 flex items-end justify-between text-white">
          <div>
            <div className="text-[10px] text-white/80">{isNear ? 'Gợi ý gần đúng' : 'Độ phù hợp'}</div>
            <div className="font-display text-lg font-bold tabular-nums leading-none">{rec.matchScore}/100</div>
          </div>
          <div className="text-right">
            <div className="text-[10px] text-white/80">Độ đủ dữ liệu</div>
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
            {CATEGORY_LABELS[rec.listing.category]} · {rec.listing.area} m² · {rec.listing.district}
            {rec.distanceKm !== null && ` · ${formatStraightLineDistance(rec.distanceKm)}`}
          </div>
          <h3 className="mt-1 text-[15px] font-semibold text-[#102A43] line-clamp-2 leading-snug">
            {rec.listing.title}
          </h3>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-base font-bold text-[#007F64] tabular-nums">{formatPricePerMonth(rec.listing.price)}</span>
            <span className="text-[11px] text-[#64748B] tabular-nums">
              {rec.cost.hasIncompleteInfo ? 'Thiếu thông tin phí' : `Tổng ~${formatVND(rec.cost.monthlyEstimatedTotal)}`}
            </span>
          </div>
        </div>

        <div className="pt-3 border-t border-[#F1F5F9] space-y-1 text-xs flex-1">
          {rec.matchedReasons.map((r) => (
            <div key={r} className="flex items-start gap-1.5 text-[#007F64]">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{r}</span>
            </div>
          ))}
          {rec.hardConstraintViolations.map((v) => (
            <div key={v} className="flex items-start gap-1.5 text-[#FF6846]">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>Chưa đạt: {v}</span>
            </div>
          ))}
          {rec.itemsToConfirm.map((c) => (
            <div key={c} className="flex items-start gap-1.5 text-amber-800">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
              <span>{c}</span>
            </div>
          ))}
        </div>
      </div>
    </article>
  );

  return (
    <div className="bg-[#F5F7FA] min-h-[calc(100vh-4rem)] py-10 md:py-12">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#102A43] tracking-tight">
              {brandName} AI — Gợi ý phòng thông minh V2
            </h1>
            <p className="mt-2 text-sm text-[#475569] leading-relaxed">
              Phân tích nhu cầu tiếng Việt, tách ràng buộc cứng và mềm, loại bỏ phòng hết hạn/đã thuê, và hiển thị rõ mức độ đầy đủ dữ liệu trước khi chấm điểm.
            </p>
          </div>
          <div className="text-xs font-medium text-[#102A43] bg-white border border-[#E2E8F0] px-3.5 py-2 rounded-lg shrink-0 self-start">
            Chế độ Demo cục bộ (Rule-based — chưa gọi Gemini API)
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-4">
          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ví dụ: Phòng gần UEH dưới 4 triệu cho 2 người, có máy lạnh, cửa sổ..."
              aria-label="Nhập yêu cầu tìm phòng"
              className="flex-1 h-12 px-4 bg-[#F5F7FA] border border-[#E2E8F0] rounded-xl text-sm text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#00A982]"
            />
            <button
              type="submit"
              className="h-12 px-6 rounded-xl bg-[#00A982] hover:bg-[#007F64] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Phân tích & Tìm
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[#64748B] font-medium">Thử nhanh:</span>
            {SAMPLE_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setInput(p);
                  setActiveQuery(p);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#F5F7FA] hover:bg-[#E5F8F2] border border-[#E2E8F0] hover:border-[#00A982]/40 text-[#334155] hover:text-[#007F64] transition-colors text-left cursor-pointer"
              >
                {p}
              </button>
            ))}
          </div>

          <div className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[#334155]">
              <strong className="text-[#102A43]">Đã nhận diện:</strong>
              <span>{profile.landmarkName || profile.city || 'Toàn quốc'}</span>
              {profile.category && <span>· {CATEGORY_LABELS[profile.category]}</span>}
              {profile.maxRent && <span className="text-[#007F64] font-semibold">· Giá ≤ {(profile.maxRent / 1_000_000).toFixed(1)} tr</span>}
              {profile.maxTotalMonthlyCost && (
                <span className="text-[#007F64] font-semibold">· Tổng ≤ {(profile.maxTotalMonthlyCost / 1_000_000).toFixed(1)} tr</span>
              )}
              {profile.occupants && <span>· {profile.occupants} người</span>}
              {profile.requiredAmenities.map((a) => (
                <span key={a}>· {AMENITY_LABELS[a]}</span>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowWeights((p) => !p)}
              className="inline-flex items-center gap-1.5 font-semibold text-[#007F64] hover:underline cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {showWeights ? 'Ẩn trọng số 7 tiêu chí' : 'Tùy chỉnh trọng số'}
            </button>
          </div>

          {showWeights && (
            <div className="p-4 bg-[#F5F7FA] border border-[#E2E8F0] rounded-xl grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 text-[11px]">
              {(
                [
                  { key: 'budget', label: 'Ngân sách' },
                  { key: 'location', label: 'Vị trí' },
                  { key: 'amenities', label: 'Tiện nghi' },
                  { key: 'verification', label: 'Xác thực' },
                  { key: 'livingConditions', label: 'Điều kiện sống' },
                  { key: 'neighborhood', label: 'Khu vực' },
                  { key: 'verifiedReviews', label: 'Đánh giá' },
                ] as const
              ).map((item) => (
                <label key={item.key} className="space-y-1 block">
                  <div className="flex justify-between font-medium text-[#102A43]">
                    <span>{item.label}</span>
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
          <div className="flex items-center justify-between text-sm">
            <h2 className="font-display text-lg font-bold text-[#102A43]">
              Đạt ràng buộc cứng ({result.exactMatches.length})
            </h2>
            {result.excludedUnavailableCount > 0 && (
              <span className="text-xs text-[#64748B]">
                Đã loại {result.excludedUnavailableCount} phòng không còn trống / quá hạn
              </span>
            )}
          </div>
          {result.exactMatches.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {result.exactMatches.map((r) => renderCard(r, false))}
            </div>
          ) : (
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-8 text-center text-sm text-[#64748B]">
              Chưa có phòng đạt toàn bộ ràng buộc cứng. Xem các gợi ý gần đúng bên dưới để cân nhắc điều chỉnh tiêu chí.
            </div>
          )}
        </section>

        {/* Near matches */}
        {result.nearMatches.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display text-lg font-bold text-[#102A43]">
              Gợi ý gần đúng ({result.nearMatches.slice(0, 6).length})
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
