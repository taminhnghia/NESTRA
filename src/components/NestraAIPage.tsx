import { useMemo, useState } from 'react';
import { Send, SlidersHorizontal, ShieldCheck, CheckCircle2, AlertCircle } from 'lucide-react';
import type { RentalListing } from '../types/rental';
import {
  DEFAULT_WEIGHTS,
  parseVietnameseQuery,
  rankListings,
  type RankingWeights,
} from '../utils/aiParser';
import { AMENITY_LABELS, CATEGORY_LABELS, formatPricePerMonth } from '../utils/format';

interface NestraAIPageProps {
  brandName: string;
  listings: RentalListing[];
  onSelectListing: (listing: RentalListing) => void;
}

const SAMPLE_PROMPTS = [
  'Phòng trọ cho 2 người gần HUTECH dưới 4 triệu có gác lửng, điều hòa',
  'Căn hộ mini ban công thoáng tại TP. HCM dưới 6 triệu, có thang máy',
  'Studio gần biển Mỹ Khê Đà Nẵng đầy đủ nội thất dưới 5 triệu',
  'Nhà nguyên căn tại Cầu Giấy Hà Nội cho 4 người dưới 10 triệu',
];

export function NestraAIPage({ brandName, listings, onSelectListing }: NestraAIPageProps) {
  const [input, setInput] = useState(SAMPLE_PROMPTS[0]);
  const [activeQuery, setActiveQuery] = useState(SAMPLE_PROMPTS[0]);
  const [weights, setWeights] = useState<RankingWeights>(DEFAULT_WEIGHTS);
  const [showWeights, setShowWeights] = useState(false);

  const parsed = useMemo(() => parseVietnameseQuery(activeQuery), [activeQuery]);
  const ranked = useMemo(
    () => rankListings(listings, parsed, weights),
    [listings, parsed, weights]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    setActiveQuery(input.trim());
  };

  const applySample = (prompt: string) => {
    setInput(prompt);
    setActiveQuery(prompt);
  };

  return (
    <div className="bg-[#F6F8FB] min-h-[calc(100vh-4rem)] py-10 md:py-14">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h1
              className="font-display font-bold text-[#0F172A] tracking-tight leading-[1.15]"
              style={{ fontSize: 'clamp(1.75rem, 3.2vw, 2.5rem)' }}
            >
              {brandName} AI — Trợ lý tìm phòng thông minh
            </h1>
            <p className="mt-2 text-[15px] text-[#475569] leading-relaxed">
              Mô tả nhu cầu bằng tiếng Việt tự nhiên. Hệ thống trích xuất tiêu chí và xếp hạng trực tiếp từ danh sách phòng thật đang có trên nền tảng.
            </p>
          </div>
          <div className="text-xs font-medium text-[#475569] bg-white border border-[#E2E8F0] px-3.5 py-2 rounded-lg whitespace-nowrap shrink-0 self-start md:self-auto">
            Chế độ gợi ý cục bộ (Rule-based)
          </div>
        </div>

        {/* Conversational Search Input */}
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-4">
          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ví dụ: Phòng cho 2 người gần Bách Khoa dưới 4 triệu, có điều hòa, giờ tự do..."
              aria-label="Nhập yêu cầu tìm phòng"
              className="flex-1 h-12 px-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:bg-white focus:border-[#0057C2] focus:ring-2 focus:ring-[#0057C2]/15"
            />
            <button
              type="submit"
              className="h-12 px-6 rounded-xl bg-[#0057C2] hover:bg-[#004299] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              Phân tích & Tìm
            </button>
          </form>

          {/* Sample prompts */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[#64748B] font-medium">Gợi ý nhanh:</span>
            {SAMPLE_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => applySample(p)}
                className="px-3 py-1.5 rounded-lg bg-[#F8FAFC] hover:bg-[#EEF4FC] border border-[#E2E8F0] hover:border-[#BFDBFE] text-[#334155] hover:text-[#0057C2] transition-colors text-left cursor-pointer"
              >
                {p}
              </button>
            ))}
          </div>

          {/* Extracted structured filter readout */}
          <div className="pt-4 border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#334155]">
              <span className="font-semibold text-[#0F172A]">Tiêu chí nhận diện:</span>
              <span>{parsed.city || 'Toàn quốc'}</span>
              <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
              <span>{parsed.category ? CATEGORY_LABELS[parsed.category] : 'Mọi loại hình'}</span>
              {parsed.maxPrice && (
                <>
                  <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                  <span className="tabular-nums font-medium text-[#0057C2]">
                    ≤ {(parsed.maxPrice / 1_000_000).toFixed(1)} triệu
                  </span>
                </>
              )}
              {parsed.occupants && (
                <>
                  <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                  <span className="tabular-nums">{parsed.occupants} người</span>
                </>
              )}
              {parsed.requiredAmenities.length > 0 && (
                <>
                  <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                  <span>{parsed.requiredAmenities.map((a) => AMENITY_LABELS[a]).join(', ')}</span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowWeights((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0057C2] hover:underline whitespace-nowrap cursor-pointer self-start sm:self-auto"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              {showWeights ? 'Ẩn trọng số xếp hạng' : 'Tùy chỉnh trọng số'}
            </button>
          </div>

          {showWeights && (
            <div className="p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              {(
                [
                  { key: 'budget', label: 'Ngân sách' },
                  { key: 'location', label: 'Vị trí & di chuyển' },
                  { key: 'amenities', label: 'Tiện nghi' },
                  { key: 'verification', label: 'Xác thực tin' },
                ] as const
              ).map((item) => (
                <label key={item.key} className="space-y-1.5 block">
                  <div className="flex justify-between font-medium text-[#334155]">
                    <span>{item.label}</span>
                    <span className="tabular-nums text-[#0057C2]">{weights[item.key]}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    step={5}
                    value={weights[item.key]}
                    onChange={(e) =>
                      setWeights((prev) => ({
                        ...prev,
                        [item.key]: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[#0057C2] cursor-pointer"
                  />
                </label>
              ))}
            </div>
          )}
        </div>

        {/* Ranked results */}
        <div className="space-y-4">
          <div className="flex items-center justify-between text-sm text-[#475569]">
            <span className="tabular-nums">
              Xếp hạng <strong className="text-[#0F172A]">{ranked.length}</strong> phòng thực tế phù hợp nhất
            </span>
            <span className="text-xs text-[#64748B]">
              Điểm phù hợp tách biệt với điểm tin cậy xác thực
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {ranked.slice(0, 6).map(({ listing, matchScore, trustScore, reasons, caveats }) => (
              <article
                key={listing.id}
                onClick={() => onSelectListing(listing)}
                className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden flex flex-col cursor-pointer hover:-translate-y-0.5 hover:shadow-lg hover:shadow-slate-200/70 transition-all duration-200"
              >
                <div className="aspect-[4/3] w-full bg-[#EDF2F7] overflow-hidden relative">
                  <img
                    src={listing.images[0]}
                    alt={listing.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-3 flex items-end justify-between text-white">
                    <div>
                      <div className="text-[11px] text-white/80">Độ phù hợp</div>
                      <div className="font-display text-lg font-bold tabular-nums leading-none">
                        {matchScore}/100
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] text-white/80">Tin cậy</div>
                      <div className="text-sm font-semibold tabular-nums inline-flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        {trustScore}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col space-y-3">
                  <div>
                    <div className="text-xs text-[#64748B]">
                      {CATEGORY_LABELS[listing.category]} · {listing.area} m² · {listing.district}
                    </div>
                    <h3 className="mt-1 text-[15px] font-semibold text-[#0F172A] line-clamp-2 leading-snug">
                      {listing.title}
                    </h3>
                    <div className="mt-1.5 text-base font-bold text-[#0057C2] tabular-nums">
                      {formatPricePerMonth(listing.price)}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#F1F5F9] space-y-1.5 text-xs flex-1">
                    {reasons.map((r) => (
                      <div key={r} className="flex items-start gap-1.5 text-emerald-800">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-600" aria-hidden="true" />
                        <span>{r}</span>
                      </div>
                    ))}
                    {caveats.map((c) => (
                      <div key={c} className="flex items-start gap-1.5 text-amber-800">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" aria-hidden="true" />
                        <span>{c}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
