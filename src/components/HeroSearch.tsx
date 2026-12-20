import { useState } from 'react';
import { Search, MapPin, ChevronDown } from 'lucide-react';
import { CITIES, HERO_IMAGE } from '../data/mockListings';
import { CATEGORY_LABELS, PRICE_RANGE_OPTIONS } from '../utils/format';
import type { PriceRangeKey, RentalCategory } from '../types/rental';

interface HeroSearchProps {
  category: RentalCategory;
  city: string;
  district: string;
  priceRange: PriceRangeKey;
  keyword: string;
  onCategoryChange: (value: RentalCategory) => void;
  onCityChange: (value: string) => void;
  onDistrictChange: (value: string) => void;
  onPriceRangeChange: (value: PriceRangeKey) => void;
  onKeywordChange: (value: string) => void;
  onSubmitSearch: () => void;
  onQuickCitySelect: (cityName: string) => void;
}

const CATEGORIES: RentalCategory[] = ['all', 'phong-tro', 'nha-nguyen-can', 'can-ho', 'o-ghep'];

export function HeroSearch({
  category,
  city,
  district,
  priceRange,
  keyword,
  onCategoryChange,
  onCityChange,
  onDistrictChange,
  onPriceRangeChange,
  onKeywordChange,
  onSubmitSearch,
  onQuickCitySelect,
}: HeroSearchProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const selectedCityInfo = CITIES.find((c) => c.name === city);
  const availableDistricts = selectedCityInfo ? selectedCityInfo.districts : [];

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmitSearch();
  };

  return (
    <section className="relative w-full overflow-hidden bg-[#0B2545]">
      {/* Background photograph with fallback gradient */}
      {!heroImgFailed ? (
        <img
          src={HERO_IMAGE}
          alt="Không gian căn hộ hiện đại nhiều ánh sáng tại TP. Hồ Chí Minh"
          referrerPolicy="no-referrer"
          onError={() => setHeroImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-[#0057C2] via-[#0B2545] to-[#081A33]" />
      )}

      {/* Measured contrast scrim */}
      <div
        className="absolute inset-0 bg-gradient-to-b from-[#0B2545]/75 via-[#0B2545]/65 to-[#0B2545]/85"
        aria-hidden="true"
      />

      <div className="relative max-w-[1200px] mx-auto px-4 sm:px-6 pt-14 pb-16 md:pt-20 md:pb-24">
        <div className="max-w-3xl mx-auto text-center mb-8 md:mb-10">
          <h1
            className="font-display font-bold text-white tracking-tight text-balance leading-[1.15]"
            style={{ fontSize: 'clamp(2rem, 4vw, 3.25rem)' }}
          >
            Tìm trọ nhanh, chính chủ, xác thực thực tế
          </h1>
          <p className="mt-4 text-base md:text-lg text-white/90 font-normal max-w-2xl mx-auto leading-relaxed">
            Hàng nghìn phòng trọ, căn hộ mini và nhà nguyên căn minh bạch chi phí kèm video review thực tế tại TP. HCM, Hà Nội, Đà Nẵng và Huế.
          </p>
        </div>

        {/* Integrated Search Card */}
        <form
          onSubmit={handleFormSubmit}
          className="max-w-5xl mx-auto bg-white rounded-2xl shadow-2xl shadow-[#0B2545]/25 p-4 sm:p-5"
        >
          {/* Interactive category selector tabs */}
          <div
            role="tablist"
            aria-label="Chọn loại hình cho thuê"
            className="flex items-center gap-1 overflow-x-auto pb-3 mb-3 border-b border-[#E2E8F0]"
          >
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onCategoryChange(cat)}
                  className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#EEF4FC] text-[#0057C2] font-semibold'
                      : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              );
            })}
          </div>

          {/* Main search inputs row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
            {/* Keyword input */}
            <div className="lg:col-span-4 relative">
              <label htmlFor="hero-keyword" className="sr-only">
                Tìm theo đường, phường hoặc trường đại học
              </label>
              <Search
                className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="hero-keyword"
                type="text"
                value={keyword}
                onChange={(e) => onKeywordChange(e.target.value)}
                placeholder="Tên đường, khu vực, trường ĐH..."
                className="w-full h-12 pl-10 pr-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:bg-white focus:border-[#0057C2] focus:ring-2 focus:ring-[#0057C2]/15 transition-colors"
              />
            </div>

            {/* City select */}
            <div className="lg:col-span-2 relative">
              <label htmlFor="hero-city" className="sr-only">
                Tỉnh hoặc Thành phố
              </label>
              <MapPin
                className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <select
                id="hero-city"
                value={city}
                onChange={(e) => {
                  onCityChange(e.target.value);
                  onDistrictChange('');
                }}
                className="w-full h-12 pl-9 pr-8 appearance-none bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#0057C2] focus:ring-2 focus:ring-[#0057C2]/15 transition-colors cursor-pointer"
              >
                <option value="">Toàn quốc</option>
                {CITIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.shortName}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="w-4 h-4 text-[#64748B] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
            </div>

            {/* District select */}
            <div className="lg:col-span-2 relative">
              <label htmlFor="hero-district" className="sr-only">
                Quận hoặc Huyện
              </label>
              <select
                id="hero-district"
                value={district}
                onChange={(e) => onDistrictChange(e.target.value)}
                disabled={!city}
                className="w-full h-12 pl-3.5 pr-8 appearance-none bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm text-[#0F172A] disabled:text-[#94A3B8] disabled:cursor-not-allowed focus:outline-none focus:bg-white focus:border-[#0057C2] focus:ring-2 focus:ring-[#0057C2]/15 transition-colors cursor-pointer"
              >
                <option value="">{city ? 'Tất cả quận' : 'Chọn quận'}</option>
                {availableDistricts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="w-4 h-4 text-[#64748B] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
            </div>

            {/* Price select */}
            <div className="lg:col-span-2 relative">
              <label htmlFor="hero-price" className="sr-only">
                Mức giá thuê hàng tháng
              </label>
              <select
                id="hero-price"
                value={priceRange}
                onChange={(e) => onPriceRangeChange(e.target.value as PriceRangeKey)}
                className="w-full h-12 pl-3.5 pr-8 appearance-none bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#0057C2] focus:ring-2 focus:ring-[#0057C2]/15 transition-colors cursor-pointer"
              >
                {PRICE_RANGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="w-4 h-4 text-[#64748B] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
            </div>

            {/* Submit button */}
            <div className="lg:col-span-2">
              <button
                type="submit"
                className="w-full h-12 bg-[#F25C05] hover:bg-[#D44E00] active:scale-[0.99] text-white font-semibold text-sm rounded-xl transition-all duration-150 flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F25C05] focus-visible:ring-offset-2"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
                Tìm kiếm
              </button>
            </div>
          </div>
        </form>

        {/* Quiet inline quick-filter links */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-sm text-white/85">
          <span>Khu vực phổ biến:</span>
          {CITIES.map((c, idx) => (
            <span key={c.name} className="inline-flex items-center gap-3">
              <button
                type="button"
                onClick={() => onQuickCitySelect(c.name)}
                className="hover:text-white underline underline-offset-4 decoration-white/40 hover:decoration-white transition-colors cursor-pointer whitespace-nowrap"
              >
                {c.shortName}
              </button>
              {idx < CITIES.length - 1 && (
                <span aria-hidden="true" className="text-white/40">
                  ·
                </span>
              )}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
