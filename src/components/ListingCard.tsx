import { useState } from 'react';
import { Heart, Play, ShieldCheck, Home, MapPin, Star, Scale, Calendar, AlertCircle } from 'lucide-react';
import type { RentalListing } from '../types/rental';
import type { MarketplaceListingView, UserCostProfile } from '../types/domain';
import { formatPricePerMonth, formatShortPrice } from '../utils/format';
import { calculateListingTrueCost, DEFAULT_USER_COST_PROFILE } from '../services/costCalculatorService';
import { formatStraightLineDistance } from '../services/locationService';
import { useLanguage } from '../contexts/LanguageContext';
import { formatPostedLabel, getAmenityLabel, getCategoryLabel, getCityLabel } from '../i18n/labels';
import { getLocalizedDistrict, getLocalizedListingTitle } from '../i18n/content';

interface ListingCardProps {
  listing: MarketplaceListingView | RentalListing;
  isSaved: boolean;
  isCompared?: boolean;
  costProfile?: UserCostProfile;
  distanceKm?: number | null;
  reviewAverage?: number;
  reviewCount?: number;
  aiMatchScore?: number;
  onToggleSave: (id: string) => void;
  onToggleCompare?: (id: string) => void;
  onSelect: (listing: MarketplaceListingView | RentalListing) => void;
  onBook?: (listing: MarketplaceListingView | RentalListing) => void;
  onHover?: (id: string | null) => void;
}

export function ListingCard({
  listing,
  isSaved,
  isCompared = false,
  costProfile = DEFAULT_USER_COST_PROFILE,
  distanceKm = null,
  reviewAverage,
  reviewCount,
  aiMatchScore,
  onToggleSave,
  onToggleCompare,
  onSelect,
  onBook,
  onHover,
}: ListingCardProps) {
  const { lang, t } = useLanguage();
  const [imgFailed, setImgFailed] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [heartPop, setHeartPop] = useState(false);
  const [activePhoto, setActivePhoto] = useState(0);

  const mp = 'room' in listing ? (listing as MarketplaceListingView) : null;
  const trueCost = mp ? calculateListingTrueCost(mp, costProfile) : null;
  const distText = formatStraightLineDistance(distanceKm);
  const isAgeing = Boolean(mp?.isAgeing);
  const currentImg = listing.images[activePhoto] || listing.images[0];

  const handleNextPhoto = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (listing.images.length <= 1) return;
    setImgFailed(false);
    setImgLoaded(false);
    setActivePhoto((prev) => (prev + 1) % listing.images.length);
  };

  return (
    <article
      onClick={() => onSelect(listing)}
      onMouseEnter={() => onHover?.(listing.id)}
      onMouseLeave={() => onHover?.(null)}
      className="group bg-white rounded-2xl border border-[#E2E0D8] overflow-hidden flex flex-col cursor-pointer transition-all duration-300 ease-out hover:-translate-y-1 hover:border-[#20A47B]/60 hover:shadow-xl hover:shadow-[#123D35]/10 active:scale-[0.99] focus-within:ring-2 focus-within:ring-[#20A47B]"
    >
      {/* 01. Photo gallery with swipe/cycle & badges */}
      <div className="relative aspect-[4/3] w-full bg-[#ECE9E0] overflow-hidden shrink-0">
        {!imgFailed && currentImg ? (
          <>
            {!imgLoaded && (
              <div className="absolute inset-0 nestra-shimmer" aria-hidden="true" />
            )}
            <img
              src={currentImg}
              alt={getLocalizedListingTitle(listing.id, listing.title, lang)}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onLoad={() => setImgLoaded(true)}
              onError={() => {
                setImgFailed(true);
                setImgLoaded(true);
              }}
              className={`w-full h-full object-cover transition-all duration-500 ease-out group-hover:scale-[1.04] ${
                imgLoaded ? 'opacity-100' : 'opacity-0'
              }`}
            />
          </>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-[#E4EEE9] text-[#123D35] px-4 text-center">
            <Home className="w-8 h-8 mb-2 text-[#167F5E]/70" aria-hidden="true" />
            <span className="text-xs font-medium">{getLocalizedDistrict(listing.district, lang)}</span>
          </div>
        )}

        {/* Top-left badges: Verification & Video */}
        <div className="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1.5">
          {listing.verified && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#123D35]/92 text-white text-[11px] font-semibold">
              <ShieldCheck className="w-3 h-3 text-[#D5B47C]" />
              {t.cardVerified}
            </span>
          )}
          {listing.hasVideoReview && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#D9644A] text-white text-[11px] font-semibold">
              <Play className="w-3 h-3 fill-white" />
              {listing.videoDuration || (lang === 'en' ? 'Video' : 'Video ngắn')}
            </span>
          )}
        </div>

        {/* 02 & 03. Favorite & Compare top-right */}
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
          {onToggleCompare && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCompare(listing.id);
              }}
              aria-label={isCompared ? t.cardRemoveCompare : t.cardAddCompare}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors shadow-sm cursor-pointer ${
                isCompared ? 'bg-[#20A47B] text-white' : 'bg-white/95 hover:bg-white text-[#123D35]'
              }`}
            >
              <Scale className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setHeartPop(false);
              requestAnimationFrame(() => setHeartPop(true));
              onToggleSave(listing.id);
            }}
            onAnimationEnd={() => setHeartPop(false)}
            aria-label={isSaved ? t.cardUnsave : t.cardSave}
            aria-pressed={isSaved}
            className="w-8 h-8 rounded-full bg-white/95 hover:bg-white flex items-center justify-center transition-transform duration-150 active:scale-90 shadow-sm cursor-pointer"
          >
            <Heart
              className={`w-4 h-4 transition-colors ${heartPop ? 'nestra-heart-pop' : ''} ${
                isSaved ? 'fill-[#D9644A] text-[#D9644A]' : 'text-[#123D35]'
              }`}
            />
          </button>
        </div>

        {/* 04. Gallery indicator + AI Match score (only when real profile exists) */}
        <div className="absolute inset-x-0 bottom-0 px-2.5 pb-2 pt-6 bg-gradient-to-t from-black/55 to-transparent flex items-center justify-between text-[11px] text-white">
          <div className="flex items-center gap-1.5">
            {isAgeing ? (
              <span className="inline-flex items-center gap-1 font-medium text-amber-200">
                <AlertCircle className="w-3 h-3" />
                {t.cardNeedsReconfirm}
              </span>
            ) : mp?.roomStatus === 'AVAILABLE' ? (
              <span className="font-medium text-[#A7F3D0]">{t.cardAvailable}</span>
            ) : mp?.roomStatus === 'AVAILABLE_SOON' ? (
              <span className="font-medium text-amber-200">{t.cardAvailableSoon}</span>
            ) : null}
          </div>
          <div className="flex items-center gap-1.5">
            {aiMatchScore !== undefined && (
              <span className="px-1.5 py-0.5 rounded bg-[#20A47B] font-bold tabular-nums">
                {t.cardMatchScore(aiMatchScore)}
              </span>
            )}
            {listing.images.length > 1 && (
              <button
                type="button"
                onClick={handleNextPhoto}
                className="px-1.5 py-0.5 rounded bg-black/50 hover:bg-black/70 tabular-nums cursor-pointer"
                aria-label={t.cardNextPhoto}
              >
                {activePhoto + 1}/{listing.images.length}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Card body */}
      <div className="p-4 flex flex-col flex-1 gap-2">
        {/* 08 & 09. Base rent + True estimated monthly cost */}
        <div className="flex items-baseline justify-between gap-2">
          <div className="text-[17px] font-extrabold text-[#123D35] tabular-nums">
            {lang === 'en'
              ? `${new Intl.NumberFormat('en-US').format(listing.price)} VND/mo`
              : formatPricePerMonth(listing.price)}
          </div>
          {trueCost && (
            <div className="text-[11px] text-[#58666E] text-right tabular-nums whitespace-nowrap">
              {trueCost.hasIncompleteInfo ? (
                <span className="text-amber-700 font-medium">{t.cardIncompleteFees}</span>
              ) : (
                <span>
                  {t.cardTotalEst(
                    lang === 'en'
                      ? `${(trueCost.monthlyEstimatedTotal / 1_000_000).toFixed(1)}M VND`
                      : formatShortPrice(trueCost.monthlyEstimatedTotal)
                  )}
                </span>
              )}
            </div>
          )}
        </div>

        {/* 10. Title */}
        <h3 className="text-[14.5px] leading-snug font-semibold text-[#202C33] group-hover:text-[#167F5E] transition-colors line-clamp-2 min-h-[2.5em]">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(listing);
            }}
            className="text-left cursor-pointer focus:outline-none"
          >
            {getLocalizedListingTitle(listing.id, listing.title, lang)}
          </button>
        </h3>

        {/* 11. Address & 15. Distance (real Haversine only) */}
        <div className="flex items-center gap-1 text-xs text-[#58666E] truncate">
          <MapPin className="w-3.5 h-3.5 text-[#20A47B] shrink-0" />
          <span className="truncate">
            {getLocalizedDistrict(listing.district, lang)}, {getCityLabel(listing.city, lang, true)}
          </span>
          {distText && <span className="text-[#167F5E] font-medium shrink-0">· {distText}</span>}
        </div>

        {/* 12, 13, 14. Area, occupants & top amenities (unboxed dot-separated metadata) */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-[#58666E] tabular-nums">
          <span>{getCategoryLabel(listing.category, lang)}</span>
          <span aria-hidden="true">·</span>
          <span>{listing.area} m²</span>
          <span aria-hidden="true">·</span>
          <span>{t.cardMaxOccupants(listing.maxOccupants)}</span>
          {listing.amenities.slice(0, 2).map((a) => (
            <span key={a} className="text-[#58666E]">
              · {getAmenityLabel(a, lang)}
            </span>
          ))}
        </div>

        {/* 16, 17, 19. Verified review (if real), confirmation time & Book button */}
        <div className="mt-auto pt-2.5 border-t border-[#ECE9E0] flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[#58666E] min-w-0 truncate">
            {reviewAverage !== undefined && reviewCount ? (
              <span className="inline-flex items-center gap-0.5 font-semibold text-[#123D35] tabular-nums shrink-0">
                <Star className="w-3.5 h-3.5 fill-[#D5B47C] text-[#D5B47C]" />
                {reviewAverage.toFixed(1)} ({reviewCount})
              </span>
            ) : null}
            <span className="truncate">{formatPostedLabel(listing.postedLabel, lang)}</span>
          </div>
          {onBook && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onBook(listing);
              }}
              className="h-7 px-2.5 rounded-lg bg-[#E4EEE9] hover:bg-[#123D35] text-[#123D35] hover:text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
            >
              <Calendar className="w-3 h-3" />
              {t.cardBookViewing}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
