import { useState } from 'react';
import { Heart, Play, ShieldCheck, Home } from 'lucide-react';
import type { RentalListing } from '../types/rental';
import { CATEGORY_LABELS, formatPricePerMonth } from '../utils/format';

interface ListingCardProps {
  listing: RentalListing;
  isSaved: boolean;
  isCompared?: boolean;
  onToggleSave: (id: string) => void;
  onToggleCompare?: (id: string) => void;
  onSelect: (listing: RentalListing) => void;
}

export function ListingCard({
  listing,
  isSaved,
  isCompared = false,
  onToggleSave,
  onToggleCompare,
  onSelect,
}: ListingCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <article
      onClick={() => onSelect(listing)}
      className="group bg-white rounded-xl border border-[#E2E8F0] overflow-hidden flex flex-col cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-slate-200/70 focus-within:ring-2 focus-within:ring-[#0057C2]"
    >
      {/* 4:3 Image frame */}
      <div className="relative aspect-[4/3] w-full bg-[#EDF2F7] overflow-hidden shrink-0">
        {!imgFailed && listing.images[0] ? (
          <img
            src={listing.images[0]}
            alt={listing.title}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#EEF4FC] to-[#E2E8F0] text-[#475569] px-4 text-center">
            <Home className="w-8 h-8 mb-2 text-[#0057C2]/60" aria-hidden="true" />
            <span className="text-xs font-medium">{listing.district}</span>
          </div>
        )}

        {/* Measured bottom scrim for subtle single indicator */}
        {(listing.hasVideoReview || listing.verified) && (
          <div
            className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/65 to-transparent flex items-end px-3 pb-2.5"
            aria-hidden="true"
          >
            {listing.hasVideoReview ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white">
                <Play className="w-3.5 h-3.5 fill-white" />
                NESTRA Reels · {listing.videoDuration}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white">
                <ShieldCheck className="w-3.5 h-3.5" />
                NESTRA Verify
              </span>
            )}
          </div>
        )}

        {/* Save button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSave(listing.id);
          }}
          aria-label={isSaved ? 'Bỏ lưu tin này' : 'Lưu tin yêu thích'}
          aria-pressed={isSaved}
          className="absolute top-2.5 right-2.5 w-10 h-10 rounded-full bg-white/90 hover:bg-white flex items-center justify-center transition-colors shadow-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0057C2]"
        >
          <Heart
            className={`w-4 h-4 transition-colors ${
              isSaved ? 'fill-[#F25C05] text-[#F25C05]' : 'text-[#334155]'
            }`}
          />
        </button>
      </div>

      {/* Card body — zero pill metadata discipline */}
      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-center justify-between gap-2 text-xs text-[#64748B] mb-2">
          <div className="flex items-center gap-1.5 truncate">
            <span>{CATEGORY_LABELS[listing.category]}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{listing.area} m²</span>
            {listing.isUserPosted && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#0057C2] font-medium">Tin của bạn</span>
              </>
            )}
          </div>

          {onToggleCompare && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCompare(listing.id);
              }}
              className={`text-xs font-medium shrink-0 cursor-pointer transition-colors ${
                isCompared ? 'text-[#0057C2] font-semibold' : 'text-[#64748B] hover:text-[#0057C2]'
              }`}
            >
              {isCompared ? 'Đang so sánh' : '+ So sánh'}
            </button>
          )}
        </div>

        <h3 className="text-[15px] leading-snug font-semibold text-[#0F172A] group-hover:text-[#0057C2] transition-colors line-clamp-2 min-h-[2.6em]">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(listing);
            }}
            className="text-left cursor-pointer focus:outline-none"
          >
            {listing.title}
          </button>
        </h3>

        <div className="mt-auto pt-3 flex flex-col gap-1">
          <div className="text-[16px] font-bold text-[#0057C2] tabular-nums">
            {formatPricePerMonth(listing.price)}
          </div>
          <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
            <span className="truncate">
              {listing.district}, {listing.city === 'TP. Hồ Chí Minh' ? 'TP. HCM' : listing.city === 'Thừa Thiên Huế' ? 'Huế' : listing.city}
            </span>
            <span className="shrink-0 whitespace-nowrap">
              {(listing as { isAgeing?: boolean }).isAgeing ? (
                <span className="text-amber-700 font-medium">Cần xác nhận lại</span>
              ) : (
                listing.postedLabel
              )}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
