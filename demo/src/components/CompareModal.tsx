import { useState } from 'react';
import { X, ShieldCheck, Check, AlertTriangle, Link2 } from 'lucide-react';
import type { MarketplaceListingView, UserCostProfile } from '../types/domain';
import type { RentalListing } from '../types/rental';
import { calculateListingTrueCost, DEFAULT_USER_COST_PROFILE } from '../services/costCalculatorService';
import { calculateTrueCost } from '../utils/costCalculator';
import { useLanguage } from '../contexts/LanguageContext';
import { getAmenityLabel, getCategoryLabel, getCityLabel } from '../i18n/labels';
import {
  formatCurrencyLocalized,
  formatMonthlyRentLocalized,
  getLocalizedDistrict,
  getLocalizedListingTitle,
  translateFeeString,
} from '../i18n/content';

interface CompareModalProps {
  listings: (MarketplaceListingView | RentalListing)[];
  missingIds?: string[];
  isOpen: boolean;
  costProfile?: UserCostProfile;
  onClose: () => void;
  onRemove: (id: string) => void;
  onSelectListing: (listing: MarketplaceListingView | RentalListing) => void;
  onCopyShareLink?: () => void;
}

export function CompareModal({
  listings,
  missingIds = [],
  isOpen,
  costProfile = DEFAULT_USER_COST_PROFILE,
  onClose,
  onRemove,
  onSelectListing,
  onCopyShareLink,
}: CompareModalProps) {
  const { lang, tr } = useLanguage();
  const [onlyDiff, setOnlyDiff] = useState(false);

  if (!isOpen || (listings.length === 0 && missingIds.length === 0)) return null;

  // Unified canonical cost engine for all items (§3.4)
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

  const minPrice = listings.length ? Math.min(...listings.map((l) => l.price)) : 0;
  const maxArea = listings.length ? Math.max(...listings.map((l) => l.area)) : 0;
  const completeCosts = costs.filter((c) => c.unknownCount === 0);
  const minTrueCost = completeCosts.length ? Math.min(...completeCosts.map((c) => c.monthlyEstimatedTotal)) : Infinity;
  const minMoveIn = costs.length ? Math.min(...costs.map((c) => c.initialMoveInCost)) : Infinity;

  const isDifferent = (values: string[]) => new Set(values).size > 1;

  const rows: { key: string; label: string; values: string[]; render: () => React.ReactNode }[] = [
    {
      key: 'status',
      label: tr('Tình trạng phòng', 'Availability'),
      values: listings.map((l) => ('room' in l ? l.roomStatus : 'AVAILABLE')),
      render: () =>
        listings.map((item) => {
          const st = 'room' in item ? item.roomStatus : 'AVAILABLE';
          const ok = st === 'AVAILABLE';
          return (
            <td key={item.id} className="p-3.5 text-xs">
              <span className={`font-semibold ${ok ? 'text-[#007F64]' : 'text-amber-700'}`}>
                {ok
                  ? tr('Còn trống', 'Available')
                  : st === 'AVAILABLE_SOON'
                  ? tr('Sắp trống', 'Available soon')
                  : tr('Hết phòng / cần hỏi lại', 'Unavailable')}
              </span>
            </td>
          );
        }),
    },
    {
      key: 'price',
      label: tr('Giá thuê niêm yết', 'Listed base rent'),
      values: listings.map((l) => String(l.price)),
      render: () =>
        listings.map((item) => (
          <td
            key={item.id}
            className={`p-3.5 tabular-nums font-bold ${
              item.price === minPrice ? 'text-[#007F64] bg-[#E5F8F2]/60' : 'text-[#102A43]'
            }`}
          >
            {formatMonthlyRentLocalized(item.price, lang)}
          </td>
        )),
    },
    {
      key: 'trueCost',
      label: tr('Tổng thực chi / tháng', 'True monthly total'),
      values: costs.map((c) => `${c.monthlyEstimatedTotal}-${c.unknownCount}`),
      render: () =>
        listings.map((item, idx) => (
          <td
            key={item.id}
            className={`p-3.5 tabular-nums font-semibold ${
              costs[idx].unknownCount === 0 && costs[idx].monthlyEstimatedTotal === minTrueCost
                ? 'text-[#007F64] bg-[#E5F8F2]/60'
                : 'text-[#0F172A]'
            }`}
          >
            {formatMonthlyRentLocalized(costs[idx].monthlyEstimatedTotal, lang)}
            {costs[idx].unknownCount > 0 && (
              <div className="text-[11px] font-normal text-amber-700 mt-0.5">
                {tr(`Chưa rõ ${costs[idx].unknownCount} khoản`, `${costs[idx].unknownCount} unknown fee(s)`)}
              </div>
            )}
          </td>
        )),
    },
    {
      key: 'perPerson',
      label: tr(`Chi phí mỗi người (${costProfile.occupants})`, `Per person (${costProfile.occupants})`),
      values: costs.map((c) => String(c.costPerPerson)),
      render: () =>
        listings.map((item, idx) => (
          <td key={item.id} className="p-3.5 tabular-nums text-xs font-semibold text-[#102A43]">
            {formatCurrencyLocalized(costs[idx].costPerPerson, lang)}
          </td>
        )),
    },
    {
      key: 'moveIn',
      label: tr('Cần khi nhận phòng', 'Move-in upfront'),
      values: costs.map((c) => String(c.initialMoveInCost)),
      render: () =>
        listings.map((item, idx) => (
          <td
            key={item.id}
            className={`p-3.5 tabular-nums text-xs font-semibold ${
              costs[idx].initialMoveInCost === minMoveIn ? 'text-[#007F64] bg-[#E5F8F2]/60' : 'text-[#334155]'
            }`}
          >
            {formatCurrencyLocalized(costs[idx].initialMoveInCost, lang)}
          </td>
        )),
    },
    {
      key: 'deposit',
      label: tr('Tiền đặt cọc', 'Security deposit'),
      values: listings.map((l) => String(l.deposit)),
      render: () =>
        listings.map((item) => (
          <td key={item.id} className="p-3.5 tabular-nums text-xs text-[#334155]">
            {formatCurrencyLocalized(item.deposit, lang)}
          </td>
        )),
    },
    {
      key: 'area',
      label: tr('Diện tích & đơn giá/m²', 'Area & price/m²'),
      values: listings.map((l) => String(l.area)),
      render: () =>
        listings.map((item) => (
          <td
            key={item.id}
            className={`p-3.5 tabular-nums text-xs ${
              item.area === maxArea ? 'text-[#007F64] bg-[#E5F8F2]/60 font-semibold' : 'text-[#334155]'
            }`}
          >
            {item.area} m²
            <div className="text-[11px] font-normal text-[#64748B]">
              {formatCurrencyLocalized(Math.round(item.price / Math.max(1, item.area)), lang)}/m²
            </div>
          </td>
        )),
    },
    {
      key: 'category',
      label: tr('Loại hình & khu vực', 'Type & area'),
      values: listings.map((l) => `${l.category}|${l.district}|${l.city}`),
      render: () =>
        listings.map((item) => (
          <td key={item.id} className="p-3.5 text-xs text-[#334155]">
            <div className="font-medium text-[#0F172A]">{getCategoryLabel(item.category, lang)}</div>
            <div className="text-[#64748B] mt-0.5">
              {getLocalizedDistrict(item.district, lang)}, {getCityLabel(item.city, lang)}
            </div>
          </td>
        )),
    },
    {
      key: 'capacity',
      label: tr('Sức chứa tối đa', 'Max occupants'),
      values: listings.map((l) => String(l.maxOccupants)),
      render: () =>
        listings.map((item) => (
          <td key={item.id} className="p-3.5 text-xs tabular-nums text-[#334155]">
            {tr(`${item.maxOccupants} người`, `${item.maxOccupants} people`)}
          </td>
        )),
    },
    {
      key: 'verified',
      label: tr('Xác thực', 'Verification'),
      values: listings.map((l) => String(l.verified)),
      render: () =>
        listings.map((item) => (
          <td key={item.id} className="p-3.5 text-xs">
            {item.verified ? (
              <span className="inline-flex items-center gap-1 text-[#007F64] font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                {tr('Đã xác thực', 'Verified')}
              </span>
            ) : (
              <span className="text-[#64748B]">{tr('Chưa xác thực', 'Not verified')}</span>
            )}
          </td>
        )),
    },
    {
      key: 'fees',
      label: tr('Điện / Nước / Mạng / Xe', 'Utilities & parking'),
      values: listings.map((l) => `${l.electricityFee}|${l.waterFee}|${l.internetFee}|${l.parkingFee}`),
      render: () =>
        listings.map((item) => (
          <td key={item.id} className="p-3.5 text-xs text-[#334155] space-y-0.5">
            <div>{tr('Điện', 'Elec')}: {translateFeeString(item.electricityFee, lang)}</div>
            <div>{tr('Nước', 'Water')}: {translateFeeString(item.waterFee, lang)}</div>
            <div>{tr('Mạng', 'Net')}: {translateFeeString(item.internetFee, lang)}</div>
            <div>{tr('Xe', 'Park')}: {translateFeeString(item.parkingFee, lang)}</div>
          </td>
        )),
    },
    {
      key: 'rules',
      label: tr('Nội quy chính', 'Key rules'),
      values: listings.map((l) =>
        'room' in l ? `${Boolean(l.room.petAllowed)}|${l.room.cookingAllowed !== false}|${l.room.privateBathroom !== false}` : 'na'
      ),
      render: () =>
        listings.map((item) =>
          'room' in item ? (
            <td key={item.id} className="p-3.5 text-xs text-[#334155] space-y-0.5">
              <div>{tr('Thú cưng', 'Pets')}: {item.room.petAllowed ? tr('Có', 'Yes') : tr('Không', 'No')}</div>
              <div>{tr('Nấu ăn', 'Cooking')}: {item.room.cookingAllowed !== false ? tr('Có', 'Yes') : tr('Hạn chế', 'Limited')}</div>
              <div>{tr('WC riêng', 'Private bath')}: {item.room.privateBathroom !== false ? tr('Có', 'Yes') : tr('Chung', 'Shared')}</div>
            </td>
          ) : (
            <td key={item.id} className="p-3.5 text-xs text-[#64748B]">—</td>
          )
        ),
    },
    {
      key: 'amenities',
      label: tr('Tiện ích chính', 'Amenities'),
      values: listings.map((l) => [...l.amenities].sort().join(',')),
      render: () =>
        listings.map((item) => (
          <td key={item.id} className="p-3.5 text-xs text-[#334155]">
            <ul className="space-y-1">
              {item.amenities.slice(0, 6).map((a) => (
                <li key={a} className="inline-flex items-center gap-1 mr-2">
                  <Check className="w-3 h-3 text-[#00A982] shrink-0" />
                  <span>{getAmenityLabel(a, lang)}</span>
                </li>
              ))}
            </ul>
          </td>
        )),
    },
    {
      key: 'updated',
      label: tr('Cập nhật gần nhất', 'Last updated'),
      values: listings.map((l) => l.postedLabel),
      render: () =>
        listings.map((item) => (
          <td key={item.id} className="p-3.5 text-xs text-[#64748B]">
            {item.postedLabel}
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
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div>
            <h2 id="compare-modal-title" className="font-display text-xl font-bold text-[#102A43]">
              {tr(`So sánh phòng (${listings.length}/4)`, `Compare homes (${listings.length}/4)`)}
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              {tr(
                `Tính theo công thức chuẩn: ${costProfile.occupants} người, ${costProfile.motorbikes} xe, ${costProfile.electricityKwh} kWh/tháng.`,
                `Unified formula: ${costProfile.occupants} occupant(s), ${costProfile.motorbikes} motorbike(s), ${costProfile.electricityKwh} kWh/mo.`
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#102A43] cursor-pointer">
              <input
                type="checkbox"
                checked={onlyDiff}
                onChange={(e) => setOnlyDiff(e.target.checked)}
                className="accent-[#00A982]"
              />
              {tr('Ẩn tiêu chí giống nhau', 'Hide identical rows')}
            </label>
            {onCopyShareLink && (
              <button
                type="button"
                onClick={onCopyShareLink}
                className="h-8 px-3 rounded-lg border border-[#E2E8F0] hover:bg-[#F5F7FA] text-xs font-semibold text-[#102A43] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5 text-[#00A982]" />
                {tr('Sao chép link', 'Share link')}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={tr('Đóng bảng so sánh', 'Close comparison')}
              className="w-9 h-9 rounded-lg hover:bg-[#F5F7FA] flex items-center justify-center text-[#334155] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {missingIds.length > 0 && (
          <div className="px-5 py-2.5 bg-amber-50 border-b border-amber-200 text-xs text-amber-900 flex items-center gap-2 shrink-0">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>
              {tr(
                `Một số tin trong đường dẫn so sánh đã bị xóa, ẩn hoặc ngừng đăng (${missingIds.join(', ')}).`,
                `Some listings in this compare link were deleted or hidden (${missingIds.join(', ')}).`
              )}
            </span>
          </div>
        )}

        <div className="overflow-x-auto overflow-y-auto flex-1">
          <table className="w-full min-w-[640px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F5F7FA]">
                <th className="sticky left-0 z-10 bg-[#F5F7FA] text-left p-3.5 w-40 min-w-[140px] text-xs font-semibold text-[#64748B] align-top border-r border-[#E2E8F0]">
                  {tr('Tiêu chí', 'Criteria')}
                </th>
                {listings.map((item) => {
                  const title = getLocalizedListingTitle(item.id, item.title, lang);
                  return (
                    <th key={item.id} className="text-left p-3.5 align-top min-w-[190px]">
                      <div className="relative aspect-[4/3] w-full rounded-lg overflow-hidden bg-[#EDF2F7] mb-2">
                        <img src={item.images[0]} alt={title} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => onRemove(item.id)}
                          aria-label={tr(`Bỏ ${title} khỏi bảng so sánh`, `Remove ${title} from comparison`)}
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
                        {title}
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {visibleRows.map((r) => (
                <tr key={r.key} className="bg-white">
                  <td className="sticky left-0 z-10 bg-white p-3.5 text-xs font-medium text-[#64748B] border-r border-[#E2E8F0]">
                    {r.label}
                  </td>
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
