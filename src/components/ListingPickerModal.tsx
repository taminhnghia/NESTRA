import { useMemo, useState } from 'react';
import { Search, X, Check } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import { formatMonthlyRentLocalized, getLocalizedDistrict, getLocalizedListingTitle } from '../i18n/content';
import { getAvailableSelectionsForListing } from '../services/rentalSelectionService';

interface ListingPickerModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  multiSelect?: boolean;
  maxSelection?: number;
  excludeLandlordUserId?: string;
  selectedListingIds: string[];
  onConfirm: (selections: { listingId: string; roomId: string }[]) => void;
}

const PAGE_SIZE = 20;

export function ListingPickerModal({
  open,
  onClose,
  title,
  multiSelect = false,
  maxSelection = 10,
  excludeLandlordUserId,
  selectedListingIds,
  onConfirm,
}: ListingPickerModalProps) {
  const { db, allListingsIncludingStale } = useAppStore();
  const { lang, tr } = useLanguage();

  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'ALL' | 'AVAILABLE' | 'SAVED' | 'VIEWED'>('AVAILABLE');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [picked, setPicked] = useState<Map<string, string>>(() => {
    const map = new Map<string, string>();
    for (const id of selectedListingIds) {
      const lu = db.listingUnits.find((u) => u.listingId === id);
      if (lu) map.set(id, lu.roomId);
    }
    return map;
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allListingsIncludingStale.filter((l) => {
      if (excludeLandlordUserId && l.landlordUserId === excludeLandlordUserId) return false;
      const meta = db.listings.find((x) => x.id === l.id);
      if (meta?.status !== 'PUBLISHED') return false;
      if (filterMode === 'AVAILABLE' && l.roomStatus !== 'AVAILABLE' && l.roomStatus !== 'AVAILABLE_SOON') return false;
      if (filterMode === 'SAVED' && !db.savedListingIds.includes(l.id)) return false;
      if (filterMode === 'VIEWED' && !(db.viewedListingIds || []).includes(l.id)) return false;
      if (!q) return true;
      return (
        l.title.toLowerCase().includes(q) ||
        l.roomCode.toLowerCase().includes(q) ||
        l.address.toLowerCase().includes(q) ||
        l.district.toLowerCase().includes(q) ||
        l.buildingName.toLowerCase().includes(q) ||
        l.landlordName.toLowerCase().includes(q)
      );
    });
  }, [allListingsIncludingStale, db.listings, db.savedListingIds, db.viewedListingIds, excludeLandlordUserId, filterMode, query]);

  if (!open) return null;

  const pageItems = filtered.slice(0, visibleCount);
  const remaining = Math.max(0, filtered.length - visibleCount);

  const togglePick = (listingId: string, roomId: string) => {
    setPicked((prev) => {
      const next = new Map(prev);
      if (multiSelect) {
        if (next.has(listingId)) {
          next.delete(listingId);
        } else if (next.size < maxSelection) {
          next.set(listingId, roomId);
        }
      } else {
        next.clear();
        next.set(listingId, roomId);
      }
      return next;
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              {title || tr('Chọn phòng cụ thể', 'Select listing & room')}
            </h2>
            <p className="text-xs text-slate-500">
              {tr(`Tìm thấy ${filtered.length} tin đăng phù hợp (không giới hạn 15–20 tin).`, `${filtered.length} matching listings (unbounded search).`)}
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 hover:bg-slate-100 cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-2.5 border-b border-slate-100 px-5 py-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder={tr('Tìm theo tên, mã phòng, địa chỉ, tòa nhà, chủ nhà...', 'Search title, room code, address, building, host...')}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-brand-primary"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {([
              ['AVAILABLE', tr('Còn trống', 'Available')],
              ['ALL', tr('Tất cả đang đăng', 'All published')],
              ['SAVED', tr('Đã lưu', 'Saved')],
              ['VIEWED', tr('Đã xem gần đây', 'Recently viewed')],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setFilterMode(key);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                  filterMode === key ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 px-5">
          {pageItems.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-400">
              {tr('Không tìm thấy phòng phù hợp bộ lọc.', 'No listings match your filters.')}
            </p>
          ) : (
            pageItems.map((item) => {
              const selections = getAvailableSelectionsForListing(db, item.id);
              const selectedRoomId = picked.get(item.id);
              const isSelected = Boolean(selectedRoomId);
              const defaultRoomId = selectedRoomId || selections.find((s) => s.available)?.selection.roomId || item.roomId;

              return (
                <div key={item.id} className="py-3 flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => togglePick(item.id, defaultRoomId)}
                      className="flex-1 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                            isSelected ? 'border-brand-primary bg-brand-primary text-white' : 'border-slate-300 bg-white'
                          }`}
                        >
                          {isSelected && <Check className="h-3.5 w-3.5" />}
                        </span>
                        <span className="text-sm font-bold text-slate-900">
                          {getLocalizedListingTitle(item.id, item.title, lang)}
                        </span>
                      </div>
                      <p className="ml-7 mt-0.5 text-[11px] text-slate-500">
                        {item.buildingName} • {getLocalizedDistrict(item.district, lang)} • {item.landlordName} •{' '}
                        <strong className="text-emerald-700">{formatMonthlyRentLocalized(item.price, lang)}</strong>
                      </p>
                    </button>
                  </div>

                  {/* Explicit room picker when listing has multiple units */}
                  {selections.length > 1 && (
                    <div className="ml-7 flex flex-wrap gap-1.5">
                      {selections.map((opt) => (
                        <button
                          key={`${opt.selection.roomId}-${opt.selection.bedId || ''}`}
                          type="button"
                          disabled={!opt.available}
                          onClick={() => togglePick(item.id, opt.selection.roomId)}
                          className={`rounded-lg border px-2 py-1 text-[10px] font-semibold cursor-pointer disabled:opacity-40 ${
                            selectedRoomId === opt.selection.roomId
                              ? 'border-brand-primary bg-emerald-50 text-emerald-800'
                              : 'border-slate-200 bg-white text-slate-600'
                          }`}
                        >
                          {opt.roomCode}
                          {opt.bedCode ? `/${opt.bedCode}` : ''} • {opt.area}m² ({formatMonthlyRentLocalized(opt.baseRent, lang)})
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}

          {remaining > 0 && (
            <div className="py-3 text-center">
              <button
                type="button"
                onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {tr(`Tải thêm (${remaining} còn lại)`, `Load more (${remaining} remaining)`)}
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-5 py-3">
          <span className="text-xs font-semibold text-slate-600">
            {tr(`Đã chọn: ${picked.size}${multiSelect ? `/${maxSelection}` : ''}`, `Selected: ${picked.size}${multiSelect ? `/${maxSelection}` : ''}`)}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              {tr('Hủy', 'Cancel')}
            </button>
            <button
              type="button"
              disabled={picked.size === 0}
              onClick={() => {
                const list = Array.from(picked.entries()).map(([listingId, roomId]) => ({ listingId, roomId }));
                onConfirm(list);
                onClose();
              }}
              className="rounded-xl bg-brand-primary px-4 py-2 text-xs font-bold text-white disabled:opacity-40 cursor-pointer"
            >
              {tr('Xác nhận chọn', 'Confirm selection')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
