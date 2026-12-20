import { X, ShieldCheck, Check } from 'lucide-react';
import type { RentalListing } from '../types/rental';
import { AMENITY_LABELS, CATEGORY_LABELS, formatPricePerMonth, formatVND } from '../utils/format';
import { calculateTrueCost } from '../utils/costCalculator';

interface CompareModalProps {
  listings: RentalListing[];
  isOpen: boolean;
  onClose: () => void;
  onRemove: (id: string) => void;
  onSelectListing: (listing: RentalListing) => void;
}

export function CompareModal({
  listings,
  isOpen,
  onClose,
  onRemove,
  onSelectListing,
}: CompareModalProps) {
  if (!isOpen || listings.length === 0) return null;

  const costs = listings.map((l) =>
    calculateTrueCost(l, { occupants: 2, motorbikes: 1, electricityKwh: 90, waterM3: 6 })
  );
  const minPrice = Math.min(...listings.map((l) => l.price));
  const maxArea = Math.max(...listings.map((l) => l.area));
  const minTrueCost = Math.min(...costs.map((c) => c.monthlyEstimatedTotal));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 backdrop-blur-sm p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl max-h-[90vh] bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 id="compare-modal-title" className="font-display text-xl font-bold text-[#0F172A]">
              So sánh phòng ({listings.length}/5)
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Tổng chi phí dự kiến được tính giả định cho 2 người ở, 1 xe máy, ~90 kWh điện/tháng.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng so sánh"
            className="w-9 h-9 rounded-lg hover:bg-[#F1F5F9] flex items-center justify-center text-[#334155] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-x-auto overflow-y-auto flex-1">
          <table className="w-full min-w-[680px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC]">
                <th className="text-left p-4 w-44 text-xs font-semibold text-[#64748B] align-top">
                  Tiêu chí
                </th>
                {listings.map((item) => (
                  <th key={item.id} className="text-left p-4 align-top min-w-[200px]">
                    <div className="relative aspect-[4/3] w-full rounded-lg overflow-hidden bg-[#EDF2F7] mb-2.5">
                      <img
                        src={item.images[0]}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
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
                      className="text-left font-semibold text-[#0F172A] hover:text-[#0057C2] line-clamp-2 text-xs leading-snug cursor-pointer"
                    >
                      {item.title}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              <tr>
                <td className="p-4 text-xs font-medium text-[#64748B]">Giá thuê cơ bản</td>
                {listings.map((item) => (
                  <td
                    key={item.id}
                    className={`p-4 tabular-nums font-bold ${
                      item.price === minPrice ? 'text-emerald-700 bg-emerald-50/40' : 'text-[#0057C2]'
                    }`}
                  >
                    {formatPricePerMonth(item.price)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 text-xs font-medium text-[#64748B]">Tổng chi phí dự kiến</td>
                {listings.map((item, idx) => (
                  <td
                    key={item.id}
                    className={`p-4 tabular-nums font-semibold ${
                      costs[idx].monthlyEstimatedTotal === minTrueCost
                        ? 'text-emerald-700 bg-emerald-50/40'
                        : 'text-[#0F172A]'
                    }`}
                  >
                    {formatPricePerMonth(costs[idx].monthlyEstimatedTotal)}
                    {costs[idx].unknownCount > 0 && (
                      <div className="text-[11px] font-normal text-amber-700 mt-0.5">
                        Còn {costs[idx].unknownCount} khoản chưa rõ
                      </div>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 text-xs font-medium text-[#64748B]">Tiền cọc</td>
                {listings.map((item) => (
                  <td key={item.id} className="p-4 tabular-nums text-[#334155]">
                    {formatVND(item.deposit)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 text-xs font-medium text-[#64748B]">Diện tích & đơn giá</td>
                {listings.map((item) => (
                  <td
                    key={item.id}
                    className={`p-4 tabular-nums ${
                      item.area === maxArea ? 'text-emerald-700 bg-emerald-50/40 font-semibold' : 'text-[#334155]'
                    }`}
                  >
                    {item.area} m²
                    <div className="text-[11px] font-normal text-[#64748B]">
                      {formatVND(Math.round(item.price / item.area))}/m²
                    </div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 text-xs font-medium text-[#64748B]">Loại hình & khu vực</td>
                {listings.map((item) => (
                  <td key={item.id} className="p-4 text-xs text-[#334155]">
                    <div className="font-medium text-[#0F172A]">{CATEGORY_LABELS[item.category]}</div>
                    <div className="text-[#64748B] mt-0.5">{item.district}, {item.city}</div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 text-xs font-medium text-[#64748B]">Xác thực</td>
                {listings.map((item) => (
                  <td key={item.id} className="p-4 text-xs">
                    {item.verified ? (
                      <span className="inline-flex items-center gap-1 text-[#0057C2] font-semibold">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        NESTRA Verify
                      </span>
                    ) : (
                      <span className="text-[#64748B]">Chưa xác thực</span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 text-xs font-medium text-[#64748B]">Điện / Nước / Wifi</td>
                {listings.map((item) => (
                  <td key={item.id} className="p-4 text-xs text-[#334155] space-y-1">
                    <div>Điện: {item.electricityFee}</div>
                    <div>Nước: {item.waterFee}</div>
                    <div>Wifi: {item.internetFee}</div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 text-xs font-medium text-[#64748B]">Tiện ích chính</td>
                {listings.map((item) => (
                  <td key={item.id} className="p-4 text-xs text-[#334155]">
                    <ul className="space-y-1">
                      {item.amenities.slice(0, 6).map((a) => (
                        <li key={a} className="inline-flex items-center gap-1 mr-2.5">
                          <Check className="w-3 h-3 text-[#0057C2] shrink-0" />
                          <span>{AMENITY_LABELS[a]}</span>
                        </li>
                      ))}
                    </ul>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
