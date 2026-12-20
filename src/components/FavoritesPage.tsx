import { useState } from 'react';
import { FolderPlus, Heart, Scale, Trash2, ArrowRight } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import type { MarketplaceListingView } from '../types/domain';
import { formatPricePerMonth } from '../utils/format';

interface FavoritesPageProps {
  onSelectListing: (listing: MarketplaceListingView) => void;
  onOpenCompare: () => void;
}

export function FavoritesPage({ onSelectListing, onOpenCompare }: FavoritesPageProps) {
  const {
    userCollections,
    allListingsIncludingStale,
    createCollection,
    renameCollection,
    deleteCollection,
    saveListingToCollection,
    moveListingCollection,
    removeListingFromCollection,
    toggleCompareListing,
    db,
  } = useAppStore();

  const [activeColId, setActiveColId] = useState(userCollections[0]?.id || '');
  const [newColName, setNewColName] = useState('');
  const [renameText, setRenameText] = useState('');
  const [renaming, setRenaming] = useState(false);

  const activeCol = userCollections.find((c) => c.id === activeColId) || userCollections[0];

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43]">Phòng đã lưu & Danh sách cá nhân</h1>
          <p className="text-sm text-[#64748B] mt-1">
            Phân loại phòng theo mục tiêu, ghi chú riêng và theo dõi biến động giá so với lúc bạn lưu.
          </p>
        </div>
        {db.compareListingIds.length > 0 && (
          <button
            type="button"
            onClick={onOpenCompare}
            className="h-10 px-4 rounded-xl bg-[#00A982] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Scale className="w-4 h-4" />
            So sánh ({db.compareListingIds.length})
          </button>
        )}
      </div>

      {/* Create collection bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!newColName.trim()) return;
          const res = createCollection(newColName.trim());
          if (res.ok) setNewColName('');
        }}
        className="flex gap-2 max-w-md"
      >
        <input
          type="text"
          value={newColName}
          onChange={(e) => setNewColName(e.target.value)}
          placeholder="Tên danh sách mới (VD: Gần chỗ làm Q1)..."
          className="flex-1 h-10 px-3 rounded-xl bg-white border border-[#E2E8F0] text-sm"
        />
        <button
          type="submit"
          className="h-10 px-4 rounded-xl bg-[#102A43] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <FolderPlus className="w-4 h-4" />
          Tạo danh sách
        </button>
      </form>

      {/* Collection Tabs */}
      <div className="flex flex-wrap gap-2">
        {userCollections.map((c) => {
          const active = c.id === activeCol?.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setActiveColId(c.id);
                setRenaming(false);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                active ? 'bg-[#E5F8F2] border-[#00A982] text-[#007F64]' : 'bg-white border-[#E2E8F0] text-[#334155]'
              }`}
            >
              {c.name} ({c.items.length})
            </button>
          );
        })}
      </div>

      {/* Active collection management */}
      {activeCol && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            {renaming ? (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={renameText}
                  onChange={(e) => setRenameText(e.target.value)}
                  className="h-8 px-2.5 rounded border border-[#E2E8F0] bg-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    renameCollection(activeCol.id, renameText);
                    setRenaming(false);
                  }}
                  className="h-8 px-3 rounded bg-[#00A982] text-white font-semibold cursor-pointer"
                >
                  Lưu
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <span className="font-bold text-sm text-[#102A43]">{activeCol.name}</span>
                {!activeCol.isDefault && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setRenameText(activeCol.name);
                        setRenaming(true);
                      }}
                      className="text-[#007F64] hover:underline cursor-pointer"
                    >
                      Đổi tên
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCollection(activeCol.id)}
                      className="text-[#FF6846] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Xóa danh sách
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {activeCol.items.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activeCol.items.map((item) => {
                const listing = allListingsIncludingStale.find((l) => l.id === item.listingId);
                if (!listing) return null;
                const priceChanged = item.savedPrice > 0 && listing.price !== item.savedPrice;
                return (
                  <div key={item.listingId} className="bg-white border border-[#E2E8F0] rounded-2xl p-4 space-y-3">
                    <div className="flex gap-3">
                      <img src={listing.images[0]} alt={listing.title} className="w-24 h-24 rounded-xl object-cover shrink-0" />
                      <div className="min-w-0 flex-1 space-y-1">
                        <button
                          type="button"
                          onClick={() => onSelectListing(listing)}
                          className="text-left font-bold text-sm text-[#102A43] hover:text-[#007F64] line-clamp-2 cursor-pointer"
                        >
                          {listing.title}
                        </button>
                        <div className="text-sm font-extrabold text-[#007F64] tabular-nums">{formatPricePerMonth(listing.price)}</div>
                        {priceChanged && (
                          <div className="text-[11px] text-amber-700 font-medium">
                            Giá đã thay đổi (lúc lưu: {formatPricePerMonth(item.savedPrice)})
                          </div>
                        )}
                        <div className="text-[11px] text-[#64748B]">{listing.district}, {listing.city}</div>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={item.note}
                      onChange={(e) => saveListingToCollection(activeCol.id, item.listingId, e.target.value)}
                      placeholder="Ghi chú riêng cho phòng này..."
                      className="w-full h-9 px-3 rounded-lg bg-[#F5F7FA] border border-[#E2E8F0] text-xs"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <select
                        value=""
                        onChange={(e) => {
                          if (e.target.value) moveListingCollection(item.listingId, activeCol.id, e.target.value);
                        }}
                        className="h-8 px-2 rounded border border-[#E2E8F0] text-xs cursor-pointer"
                      >
                        <option value="">Di chuyển sang...</option>
                        {userCollections
                          .filter((c) => c.id !== activeCol.id)
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                      </select>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleCompareListing(listing.id)}
                          className="h-8 px-2.5 rounded border border-[#E2E8F0] hover:bg-[#F5F7FA] cursor-pointer"
                        >
                          So sánh
                        </button>
                        <button
                          type="button"
                          onClick={() => removeListingFromCollection(activeCol.id, item.listingId)}
                          className="h-8 px-2.5 rounded border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          Xóa
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectListing(listing)}
                          className="h-8 px-2.5 rounded bg-[#E5F8F2] text-[#007F64] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          Mở <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-12 text-center space-y-2">
              <Heart className="w-8 h-8 text-[#CBD5E1] mx-auto" />
              <div className="font-semibold text-[#102A43]">Danh sách này chưa có phòng nào</div>
              <p className="text-xs text-[#64748B]">Nhấn biểu tượng trái tim trên bất kỳ tin đăng nào để lưu vào đây.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
