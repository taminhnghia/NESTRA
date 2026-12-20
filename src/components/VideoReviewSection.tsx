import { Play, ArrowRight } from 'lucide-react';
import { CITIES } from '../data/mockListings';
import type { RentalListing } from '../types/rental';
import { useLanguage } from '../contexts/LanguageContext';
import { getCityLabel } from '../i18n/labels';
import {
  formatShortPriceLocalized,
  getLocalizedDistrict,
  getLocalizedListingTitle,
} from '../i18n/content';

interface VideoReviewSectionProps {
  listings: RentalListing[];
  onOpenVideo: (listing: RentalListing) => void;
  onSelectCity: (cityName: string) => void;
}

export function VideoReviewSection({
  listings,
  onOpenVideo,
  onSelectCity,
}: VideoReviewSectionProps) {
  const { lang, tr } = useLanguage();
  const videoListings = listings.filter((l) => l.hasVideoReview).slice(0, 3);

  return (
    <section
      id="video-review"
      className="py-14 md:py-20 bg-white border-y border-[#E2E8F0]"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-16">
        {/* Video walkthroughs */}
        <div>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
                {tr('Video đánh giá thực tế', 'Real video walkthroughs')}
              </h2>
              <p className="mt-1.5 text-[15px] text-[#475569]">
                {tr(
                  'Xem trước đường vào, ánh sáng phòng và tiện ích trước khi mất thời gian di chuyển.',
                  'Preview the street entrance, natural light, and amenities before traveling to view.'
                )}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {videoListings.map((item) => {
              const title = getLocalizedListingTitle(item.id, item.title, lang);
              return (
                <article
                  key={item.id}
                  onClick={() => onOpenVideo(item)}
                  className="group cursor-pointer flex flex-col"
                >
                  <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-[#102A43]">
                    <img
                      src={item.images[0]}
                      alt={tr(`Video thực tế: ${title}`, `Video walkthrough: ${title}`)}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04] opacity-90"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent flex flex-col justify-between p-4">
                      <div className="flex justify-end">
                        <span className="text-xs font-semibold text-white/95 tabular-nums bg-black/45 px-2.5 py-1 rounded-md">
                          {item.videoDuration}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="w-11 h-11 rounded-full bg-white text-[#00A982] flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 shadow-lg">
                          <Play className="w-4 h-4 fill-[#00A982] ml-0.5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs text-white/85 truncate">
                            {getLocalizedDistrict(item.district, lang)} · {formatShortPriceLocalized(item.price, lang)}/{tr('tháng', 'mo')}
                          </div>
                          <div className="text-sm font-semibold text-white truncate">
                            {tr('Xem lộ trình phòng', 'Watch room tour')}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <h3 className="mt-3 text-[15px] font-semibold text-[#0F172A] group-hover:text-[#007F64] transition-colors line-clamp-2">
                    {title}
                  </h3>
                </article>
              );
            })}
          </div>
        </div>

        {/* Explore by city */}
        <div className="pt-4 border-t border-[#E2E8F0]">
          <div className="mb-7">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
              {tr('Khám phá theo khu vực', 'Explore by city')}
            </h2>
            <p className="mt-1.5 text-[15px] text-[#475569]">
              {tr(
                'Chọn thành phố để lọc nhanh phòng trọ, nhà nguyên căn và căn hộ đang còn trống.',
                'Pick a city to browse available rooms, whole houses, and serviced apartments.'
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {CITIES.map((city) => {
              const count = listings.filter((l) => l.city === city.name).length;
              const cityLabel = getCityLabel(city.name, lang, true);
              return (
                <button
                  key={city.name}
                  type="button"
                  onClick={() => onSelectCity(city.name)}
                  className="group relative aspect-[4/3] rounded-xl overflow-hidden text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A982] focus-visible:ring-offset-2"
                >
                  <img
                    src={city.coverImage}
                    alt={tr(`Phòng trọ tại ${cityLabel}`, `Rentals in ${cityLabel}`)}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#102A43]/90 via-[#102A43]/35 to-transparent p-4 flex flex-col justify-end text-white">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-lg font-bold">{cityLabel}</span>
                      <ArrowRight
                        className="w-4 h-4 opacity-80 transition-transform group-hover:translate-x-1"
                        aria-hidden="true"
                      />
                    </div>
                    <div className="text-xs text-white/85 mt-0.5 tabular-nums">
                      {tr(`${count} tin đang hiển thị`, `${count} active listing(s)`)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
