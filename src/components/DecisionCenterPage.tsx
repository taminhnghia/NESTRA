import { useMemo, useState } from 'react';
import { Award, Scale, SlidersHorizontal } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import type { DecisionWeightProfile, SmartWishlistStage } from '../types/domain';
import {
  DEFAULT_DECISION_WEIGHTS,
  SMART_WISHLIST_STAGE_META,
  scoreDecisionCandidates,
  setSmartWishlistStage,
} from '../services/decisionCenterService';
import { formatVND } from '../utils/format';

interface DecisionCenterPageProps {
  onSelectListing: (slug: string) => void;
}

export default function DecisionCenterPage({ onSelectListing }: DecisionCenterPageProps) {
  const { db, marketplaceListings, commitDbState } = useAppStore();
  const { lang } = useLanguage();
  const isVi = lang === 'vi';

  const [weights, setWeights] = useState<DecisionWeightProfile>(DEFAULT_DECISION_WEIGHTS);
  const [selectedGroupId, setSelectedGroupId] = useState<string>(db.rentalSearchGroups?.[0]?.id || '');

  const candidates = useMemo(() => {
    const saved = new Set(db.savedListingIds || []);
    const viewed = new Set(db.viewedListingIds || []);
    const filtered = marketplaceListings.filter((l) => saved.has(l.id) || viewed.has(l.id));
    return (filtered.length >= 2 ? filtered : marketplaceListings).slice(0, 6);
  }, [db.savedListingIds, db.viewedListingIds, marketplaceListings]);

  const scored = useMemo(
    () =>
      scoreDecisionCandidates(db, candidates, weights, {
        groupId: selectedGroupId || undefined,
      }),
    [db, candidates, weights, selectedGroupId]
  );

  const stageByListing = useMemo(() => {
    const map = new Map<string, SmartWishlistStage>();
    for (const e of db.smartWishlistEntries || []) {
      map.set(e.listingId, e.stage);
    }
    return map;
  }, [db.smartWishlistEntries]);

  const handleStageChange = (listingId: string, stage: SmartWishlistStage) => {
    const next = setSmartWishlistStage(db, listingId, stage);
    commitDbState(next, isVi ? 'Đã cập nhật giai đoạn quyết định thuê.' : 'Updated decision stage.');
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      <div className="rounded-2xl bg-[#102A43] text-white p-6 md:p-8">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#00A982]/20 text-[#5FE3C3] px-3 py-1 text-xs font-medium mb-2">
          <Scale className="h-3.5 w-3.5" /> {isVi ? 'Trung tâm quyết định thuê' : 'Decision Center'}
        </span>
        <h1 className="text-2xl md:text-3xl font-bold">
          {isVi ? 'So sánh & chấm điểm minh bạch' : 'Weighted Comparison & Explanations'}
        </h1>
        <p className="text-slate-300 text-sm mt-1">
          {isVi
            ? 'Tự điều chỉnh trọng số theo ưu tiên của bạn — mọi điểm số đều hiển thị lý do tính toán rõ ràng.'
            : 'Adjust scoring weights to match your priorities — every score shows transparent reasons.'}
        </p>
      </div>

      {/* Weights editor */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#102A43] flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[#00A982]" />
            {isVi ? 'Trọng số ưu tiên' : 'Scoring weights'}
          </h2>
          {(db.rentalSearchGroups || []).length > 0 && (
            <select
              value={selectedGroupId}
              onChange={(e) => setSelectedGroupId(e.target.value)}
              className="rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 text-xs"
            >
              <option value="">{isVi ? 'Không tính phiếu nhóm' : 'Exclude group votes'}</option>
              {(db.rentalSearchGroups || []).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {(
            [
              { key: 'monthlyCost', label: isVi ? 'Chi phí tháng' : 'Monthly' },
              { key: 'moveInCost', label: isVi ? 'Tiền nhận phòng' : 'Move-in' },
              { key: 'commuteMinutes', label: isVi ? 'Di chuyển' : 'Commute' },
              { key: 'totalPeriodCost', label: isVi ? 'Tổng 12 tháng' : '12m Total' },
              { key: 'amenityFit', label: isVi ? 'Tiện nghi' : 'Amenities' },
              { key: 'groupVoteFit', label: isVi ? 'Phiếu nhóm' : 'Group vote' },
              { key: 'offerAdvantage', label: isVi ? 'Ưu đãi giá' : 'Offer' },
            ] as const
          ).map((w) => (
            <label key={w.key} className="text-[11px] text-[#64748B] space-y-1">
              <div className="flex justify-between">
                <span>{w.label}</span>
                <strong className="text-[#0F172A]">{weights[w.key]}</strong>
              </div>
              <input
                type="range"
                min={0}
                max={40}
                value={weights[w.key]}
                onChange={(e) =>
                  setWeights((prev) => ({ ...prev, [w.key]: Number(e.target.value) }))
                }
                className="w-full accent-[#00A982]"
              />
            </label>
          ))}
        </div>
      </section>

      {/* Ranked options */}
      <section className="space-y-4">
        {scored.map((opt, idx) => {
          const currentStage = stageByListing.get(opt.listing.id) || 'INTERESTED';
          return (
            <div
              key={opt.listing.id}
              className={`rounded-2xl border bg-white p-5 space-y-3 ${
                idx === 0 ? 'border-[#00A982]' : 'border-[#E2E8F0]'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#102A43] text-white px-2 py-0.5 text-xs font-bold">
                      #{idx + 1}
                    </span>
                    {idx === 0 && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#E5F8F2] text-[#007F64] px-2 py-0.5 text-xs font-semibold">
                        <Award className="h-3.5 w-3.5" />
                        {isVi ? 'Phù hợp nhất theo trọng số' : 'Top weighted match'}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectListing(opt.listing.slug)}
                      className="font-semibold text-[#0F172A] hover:text-[#007F64] text-left"
                    >
                      {opt.listing.title}
                    </button>
                  </div>
                  <div className="text-xs text-[#64748B]">
                    {opt.listing.district} · {opt.listing.area}m² · {opt.listing.roomCode}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold text-[#007F64]">{opt.totalScore}</div>
                  <div className="text-[11px] text-[#64748B]">/ 100</div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-[#F5F7FA] rounded-xl p-3">
                <div>
                  <div className="text-[#64748B]">{isVi ? 'Tổng tháng (ước tính)' : 'Est. monthly'}</div>
                  <div className="font-semibold text-[#0F172A]">{formatVND(opt.estimatedMonthlyTotal)}</div>
                </div>
                <div>
                  <div className="text-[#64748B]">{isVi ? 'Tiền nhận phòng' : 'Move-in cash'}</div>
                  <div className="font-semibold text-[#0F172A]">{formatVND(opt.estimatedMoveInCash)}</div>
                </div>
                <div>
                  <div className="text-[#64748B]">{isVi ? 'Tổng 6 tháng' : '6-month total'}</div>
                  <div className="font-semibold text-[#0F172A]">{formatVND(opt.totalSixMonths)}</div>
                </div>
                <div>
                  <div className="text-[#64748B]">{isVi ? 'Tổng 12 tháng' : '12-month total'}</div>
                  <div className="font-semibold text-[#0F172A]">{formatVND(opt.totalTwelveMonths)}</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {(isVi ? opt.reasonsVi : opt.reasonsEn).map((r, i) => (
                    <span
                      key={i}
                      className="rounded-md bg-[#E5F8F2] text-[#007F64] px-2 py-0.5 text-[11px]"
                    >
                      {r}
                    </span>
                  ))}
                </div>
                <select
                  value={currentStage}
                  onChange={(e) =>
                    handleStageChange(opt.listing.id, e.target.value as SmartWishlistStage)
                  }
                  className="rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 text-xs text-[#0F172A]"
                  aria-label="Smart wishlist stage"
                >
                  {SMART_WISHLIST_STAGE_META.map((s) => (
                    <option key={s.key} value={s.key}>
                      {isVi ? s.vi : s.en}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
