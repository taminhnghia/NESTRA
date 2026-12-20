import { useState } from 'react';
import { X, ShieldCheck, Check } from 'lucide-react';
import type { MarketplaceListingView, UserCostProfile } from '../types/domain';
import type { RentalListing } from '../types/rental';
import { AMENITY_LABELS, CATEGORY_LABELS, formatPricePerMonth, formatVND } from '../utils/format';
import { calculateListingTrueCost, DEFAULT_USER_COST_PROFILE } from '../services/costCalculatorService';
import { calculateTrueCost } from '../utils/costCalculator';

interface CompareModalProps {
  listings: (MarketplaceListingView | RentalListing)[];
  isOpen: boolean;
  costProfile?: UserCostProfile;
  onClose: () => void;
  onRemove: (id: string) => void;
  onSelectListing: (listing: MarketplaceListingView | RentalListing) => void;
}

export function CompareModal({
  listings,
  isOpen,
  costProfile = DEFAULT_USER_COST_PROFILE,
  onClose,
  onRemove,
  onSelectListing,
}: CompareModalProps) {
  const [onlyDiff, setOnlyDiff] = useState(false);

  if (!isOpen || listings.length === 0) return null;

  const costs = listings.map((l) =>
    'room' in l
      ? calculateListingTrueCost(l as MarketplaceListingView, costProfile)
      : calculateTrueCost(l as RentalListing, {
          occupants: costProfile.occupants,
          motorbikes: costProfile.motorbikes,
          electricityKwh: costProfile.electricityKwh,
          waterM3: costProfile.waterM3,
        })
  );

  const minPrice = Math.min(...listings.map((l) => l.price));
  const maxArea = Math.max(...listings.map((l) => l.area));
  const minTrueCost = Math.min(...costs.map((c) => c.monthlyEstimatedTotal));

  const isDifferent = (values: string[]) => new Set(values).size > 1;

  const rows: { key: string; label: string; values: string[]; render: () => React.ReactNode }[] = [
    {
      key: 'price',
      label: 'Giá thuê cơ bản',
      values: listings.map((l) => String(l.price)),
      render: () =>
        listings.map((item) => (
          <td
            key={item.id}
            className={`p-4 tabular-nums font-bold ${
              item.price === minPrice ? 'text-[#007F64] bg-[#E5F8F2]/60' : 'text-[#102A43]'
            }`}
          >
            {formatPricePerMonth(item.price)}
          </td>
        )),
    },
    {
      key: 'trueCost',
      label: 'Tổng chi phí dự kiến',
      values: costs.map((c) => `${c.monthlyEstimatedTotal}-${c.unknownCount}`),
      render: () =>
        listings.map((item, idx) => (
          <td
            key={item.id}
            className={`p-4 tabular-nums font-semibold ${
              costs[idx].monthlyEstimatedTotal === minTrueCost && costs[idx].unknownCount === 0
                ? 'text-[#007F64] bg-[#E5F8F2]/60'
                : 'text-[#0F172A]'
            }`}
          >
            {formatPricePerMonth(costs[idx].monthlyEstimatedTotal)}
            {costs[idx].unknownCount > 0 && (
              <div className="text-[11px] font-normal text-amber-700 mt-0.5">
                Chưa rõ {costs[idx].unknownCount} khoản
              </div>
            )}
          </td>
        )),
    },
    {
      key: 'deposit',
      label: 'Tiền đặt cọc',
      values: listings.map((l) => String(l.deposit)),
      render: () =>
        listings.map((item) => (
          <td key={item.id} className="p-4 tabular-nums text-[#334155]">
            {formatVND(item.deposit)}
          </td>
        )),
    },
    {
      key: 'area',
      label: 'Diện tích & đơn giá',
      values: listings.map((l) => String(l.area)),
      render: () =>
        listings.map((item) => (
          <td
            key={item.id}
            className={`p-4 tabular-nums ${
              item.area === maxArea ? 'text-[#007F64] bg-[#E5F8F2]/60 font-semibold' : 'text-[#334155]'
            }`}
          >
            {item.area} m²
            <div className="text-[11px] font-normal text-[#64748B]">
              {formatVND(Math.round(item.price / item.area))}/m²
            </div>
          </td>
        )),
    },
    {
      key: 'category',
      label: 'Loại hình & khu vực',
      values: listings.map((l) => `${l.category}|${l.district}|${l.city}`),
      render: () =>
        listings.map((item) => (
          <td key={item.id} className="p-4 text-xs text-[#334155]">
            <div className="font-medium text-[#0F172A]">{CATEGORY_LABELS[item.category]}</div>
            <div className="text-[#64748B] mt-0.5">
              {item.district}, {item.city}
            </div>
          </td>
        )),
    },
    {
      key: 'verified',
      label: 'Xác thực',
      values: listings.map((l) => String(l.verified)),
      render: () =>
        listings.map((item) => (
          <td key={item.id} className="p-4 text-xs">
            {item.verified ? (
              <span className="inline-flex items-center gap-1 text-[#007F64] font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                NESTRA Verify
              </span>
            ) : (
              <span className="text-[#64748B]">Chưa xác thực</span>
            )}
          </td>
        )),
    },
    {
      key: 'fees',
      label: 'Điện / Nước / Wifi',
      values: listings.map((l) => `${l.electricityFee}|${l.waterFee}|${l.internetFee}`),
      render: () =>
        listings.map((item) => (
          <td key={item.id} className="p-4 text-xs text-[#334155] space-y-1">
            <div>Điện: {item.electricityFee}</div>
            <div>Nước: {item.waterFee}</div>
            <div>Wifi: {item.internetFee}</div>
          </td>
        )),
    },
    {
      key: 'amenities',
      label: 'Tiện ích chính',
      values: listings.map((l) => [...l.amenities].sort().join(',')),
      render: () =>
        listings.map((item) => (
          <td key={item.id} className="p-4 text-xs text-[#334155]">
            <ul className="space-y-1">
              {item.amenities.slice(0, 6).map((a) => (
                <li key={a} className="inline-flex items-center gap-1 mr-2.5">
                  <Check className="w-3 h-3 text-[#00A982] shrink-0" />
                  <span>{AMENITY_LABELS[a]}</span>
                </li>
              ))}
            </ul>
          </td>
        )),
    },
  ];

  const visibleRows = onlyDiff ? rows.filter((r) => isDifferent(r.values)) : rows;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#102A43]/60 backdrop-blur-sm p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl max-h-[90vh] bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-4 shrink-0">
          <div>
            <h2 id="compare-modal-title" className="font-display text-xl font-bold text-[#102A43]">
              So sánh phòng ({listings.length}/5)
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Tổng chi phí tính theo cấu hình của bạn: {costProfile.occupants} người, {costProfile.motorbikes} xe, {costProfile.electricityKwh} kWh/tháng.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#102A43] cursor-pointer">
              <input
                type="checkbox"
                checked={onlyDiff}
                onChange={(e) => setOnlyDiff(e.target.checked)}
                className="accent-[#00A982]"
              />
              Chỉ hiện điểm khác nhau
            </label>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng bảng so sánh"
              className="w-9 h-9 rounded-lg hover:bg-[#F5F7FA] flex items-center justify-center text-[#334155] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto overflow-y-auto flex-1">
          <table className="w-full min-w-[680px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F5F7FA]">
                <th className="text-left p-4 w-44 text-xs font-semibold text-[#64748B] align-top">Tiêu chí</th>
                {listings.map((item) => (
                  <th key={item.id} className="text-left p-4 align-top min-w-[200px]">
                    <div className="relative aspect-[4/3] w-full rounded-lg overflow-hidden bg-[#EDF2F7] mb-2.5">
                      <img src={item.images[0]} alt={item.title} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => onRemove(item.id)}
                        aria-label={`Bỏ ${item.title} khỏi bảng so sánh`}
                        className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-white/95 hover:bg-white flex items-center justify-center text-[#334155] shadow-sm cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectListing(item);
                      }}
                      className="text-left font-semibold text-[#102A43] hover:text-[#007F64] line-clamp-2 text-xs leading-snug cursor-pointer"
                    >
                      {item.title}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {visibleRows.map((r) => (
                <tr key={r.key} className={isDifferent(r.values) && !onlyDiff ? 'bg-white' : ''}>
                  <td className="p-4 text-xs font-medium text-[#64748B]">{r.label}</td>
                  {r.render()}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
