import { useState } from 'react';
import { Bell, CheckCircle2, Trash2, Building2, ArrowUpRight } from 'lucide-react';
import { CITIES } from '../data/mockListings';
import type { AutoSearchAlert, RentalCategory, RentalListing } from '../types/rental';
import { useLanguage } from '../contexts/LanguageContext';
import { getCategoryLabel, getCityLabel } from '../i18n/labels';
import { getLocalizedDistrict } from '../i18n/content';

interface AutoFinderSectionProps {
  listings: RentalListing[];
  alerts: AutoSearchAlert[];
  userListingCount: number;
  onCreateAlert: (alert: Omit<AutoSearchAlert, 'id' | 'createdAt' | 'active'>) => void;
  onDeleteAlert: (id: string) => void;
  onToggleAlert: (id: string) => void;
  onApplyAlertFilter: (alert: AutoSearchAlert) => void;
  onOpenPostModal: () => void;
  onViewMyListings: () => void;
}

export function AutoFinderSection({
  listings,
  alerts,
  userListingCount,
  onCreateAlert,
  onDeleteAlert,
  onToggleAlert,
  onApplyAlertFilter,
  onOpenPostModal,
  onViewMyListings,
}: AutoFinderSectionProps) {
  const { lang } = useLanguage();
  const [city, setCity] = useState(CITIES[0].name);
  const [district, setDistrict] = useState('');
  const [category, setCategory] = useState<RentalCategory>('phong-tro');
  const [maxPrice, setMaxPrice] = useState('4');
  const [minArea, setMinArea] = useState('20');
  const [contact, setContact] = useState('');
  const [moveInDate, setMoveInDate] = useState('');
  const [error, setError] = useState('');

  const selectedCity = CITIES.find((c) => c.name === city);
  const districts = selectedCity ? selectedCity.districts : [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contact.trim()) {
      setError(
        lang === 'en'
          ? 'Please enter an email or phone number to receive alerts.'
          : 'Vui lòng nhập thư điện tử hoặc số điện thoại để nhận thông báo.'
      );
      return;
    }
    setError('');
    onCreateAlert({
      city,
      district,
      category,
      maxPrice: Number(maxPrice) || 5,
      minArea: Number(minArea) || 0,
      contact: contact.trim(),
      moveInDate,
    });
    setContact('');
    setMoveInDate('');
  };

  const countMatches = (alert: AutoSearchAlert) =>
    listings.filter((l) => {
      if (alert.city && l.city !== alert.city) return false;
      if (alert.district && l.district !== alert.district) return false;
      if (alert.category !== 'all' && l.category !== alert.category) return false;
      if (l.price > alert.maxPrice * 1_000_000) return false;
      if (l.area < alert.minArea) return false;
      return true;
    }).length;

  return (
    <section id="tim-tu-dong" className="py-14 md:py-20 bg-[#F6F8FB]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left: Auto room finder form + active alerts */}
        <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 flex flex-col">
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#0F172A] tracking-tight">
                {lang === 'en' ? 'Auto Rental Finder' : 'Tìm trọ tự động'}
              </h2>
              <p className="mt-1.5 text-[15px] text-[#475569] leading-relaxed">
                {lang === 'en'
                  ? 'Set your preferences once. Whenever matching rooms appear, NESTRA saves and highlights them automatically.'
                  : 'Thiết lập tiêu chí một lần. Khi có phòng mới phù hợp, hệ thống sẽ lưu và hiển thị ngay danh sách khớp nhu cầu của bạn.'}
              </p>
            </div>
            <Bell className="w-6 h-6 text-[#0057C2] shrink-0 mt-1 hidden sm:block" aria-hidden="true" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label htmlFor="alert-city" className="block text-xs font-medium text-[#475569] mb-1.5">
                  {lang === 'en' ? 'City' : 'Thành phố'}
                </label>
                <select
                  id="alert-city"
                  value={city}
                  onChange={(e) => {
                    setCity(e.target.value);
                    setDistrict('');
                  }}
                  className="w-full h-11 px-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#0057C2]"
                >
                  {CITIES.map((c) => (
                    <option key={c.name} value={c.name}>
                      {getCityLabel(c.name, lang, true)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="alert-district" className="block text-xs font-medium text-[#475569] mb-1.5">
                  {lang === 'en' ? 'District / Area' : 'Quận / Khu vực'}
                </label>
                <select
                  id="alert-district"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full h-11 px-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#0057C2]"
                >
                  <option value="">{lang === 'en' ? 'All districts' : 'Tất cả quận'}</option>
                  {districts.map((d) => (
                    <option key={d} value={d}>
                      {getLocalizedDistrict(d, lang)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="alert-category" className="block text-xs font-medium text-[#475569] mb-1.5">
                  {lang === 'en' ? 'Property type' : 'Loại hình'}
                </label>
                <select
                  id="alert-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as RentalCategory)}
                  className="w-full h-11 px-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#0057C2]"
                >
                  <option value="all">{lang === 'en' ? 'All property types' : 'Tất cả loại hình'}</option>
                  <option value="phong-tro">{getCategoryLabel('phong-tro', lang)}</option>
                  <option value="can-ho">{getCategoryLabel('can-ho', lang)}</option>
                  <option value="nha-nguyen-can">{getCategoryLabel('nha-nguyen-can', lang)}</option>
                  <option value="o-ghep">{getCategoryLabel('o-ghep', lang)}</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label htmlFor="alert-price" className="block text-xs font-medium text-[#475569] mb-1.5">
                  {lang === 'en' ? 'Max budget (M VND)' : 'Ngân sách tối đa (triệu)'}
                </label>
                <input
                  id="alert-price"
                  type="number"
                  min={1}
                  max={50}
                  step="0.5"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  className="w-full h-11 px-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm tabular-nums text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#0057C2]"
                />
              </div>
              <div>
                <label htmlFor="alert-area" className="block text-xs font-medium text-[#475569] mb-1.5">
                  {lang === 'en' ? 'Min area (m²)' : 'Diện tích tối thiểu (m²)'}
                </label>
                <input
                  id="alert-area"
                  type="number"
                  min={10}
                  max={200}
                  value={minArea}
                  onChange={(e) => setMinArea(e.target.value)}
                  className="w-full h-11 px-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm tabular-nums text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#0057C2]"
                />
              </div>
              <div>
                <label htmlFor="alert-date" className="block text-xs font-medium text-[#475569] mb-1.5">
                  {lang === 'en' ? 'Target move-in' : 'Dự kiến chuyển vào'}
                </label>
                <input
                  id="alert-date"
                  type="date"
                  value={moveInDate}
                  onChange={(e) => setMoveInDate(e.target.value)}
                  className="w-full h-11 px-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#0057C2]"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <input
                type="text"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder={
                  lang === 'en'
                    ? 'Phone number or email for alerts...'
                    : 'Số điện thoại hoặc thư điện tử nhận tin...'
                }
                aria-label={
                  lang === 'en'
                    ? 'Phone number or email for alerts'
                    : 'Số điện thoại hoặc thư điện tử nhận tin'
                }
                className="flex-1 h-12 px-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:bg-white focus:border-[#0057C2] focus:ring-2 focus:ring-[#0057C2]/15"
              />
              <button
                type="submit"
                className="h-12 px-6 bg-[#0057C2] hover:bg-[#004299] text-white font-semibold text-sm rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {lang === 'en' ? 'Enable Auto Finder' : 'Kích hoạt tìm tự động'}
              </button>
            </div>
            {error && <p className="text-xs text-red-600">{error}</p>}
          </form>

          {/* Saved alerts list */}
          {alerts.length > 0 && (
            <div className="mt-6 pt-5 border-t border-[#E2E8F0] space-y-3">
              <div className="text-xs font-semibold text-[#475569]">
                {lang === 'en'
                  ? `Active alerts (${alerts.length})`
                  : `Tiêu chí đang theo dõi (${alerts.length})`}
              </div>
              <ul className="divide-y divide-[#E2E8F0]">
                {alerts.map((alert) => {
                  const matches = countMatches(alert);
                  return (
                    <li
                      key={alert.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[#0F172A]">
                          {getCategoryLabel(alert.category, lang)}{' '}
                          {lang === 'en' ? 'in' : 'tại'}{' '}
                          {alert.district
                            ? getLocalizedDistrict(alert.district, lang)
                            : getCityLabel(alert.city, lang)}{' '}
                          · ≤ {alert.maxPrice}{' '}
                          {lang === 'en' ? 'M VND' : 'triệu'}
                          {alert.minArea > 0 ? ` · ≥ ${alert.minArea} m²` : ''}
                        </div>
                        <div className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                          {lang === 'en'
                            ? `Via ${alert.contact} · ${matches} matching`
                            : `Nhận qua ${alert.contact} · ${matches} tin hiện khớp`}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <button
                          type="button"
                          onClick={() => onApplyAlertFilter(alert)}
                          className="text-xs font-semibold text-[#0057C2] hover:underline whitespace-nowrap cursor-pointer"
                        >
                          {lang === 'en' ? `View ${matches}` : `Xem ${matches} phòng`}
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleAlert(alert.id)}
                          className="text-xs font-medium text-[#475569] hover:text-[#0F172A] whitespace-nowrap cursor-pointer"
                        >
                          {alert.active
                            ? lang === 'en'
                              ? 'Active'
                              : 'Đang bật'
                            : lang === 'en'
                            ? 'Paused'
                            : 'Đã tạm dừng'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteAlert(alert.id)}
                          aria-label={lang === 'en' ? 'Delete alert' : 'Xóa tiêu chí tìm tự động'}
                          className="text-[#64748B] hover:text-red-600 transition-colors cursor-pointer p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        {/* Right: Landlord Host panel */}
        <div className="lg:col-span-5 bg-[#0B2545] text-white rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center mb-6">
              <Building2 className="w-5 h-5 text-white" aria-hidden="true" />
            </div>
            <h2 className="font-display text-2xl font-bold tracking-tight leading-snug">
              {lang === 'en'
                ? 'Are you a landlord or apartment manager?'
                : 'Bạn là chủ trọ hoặc quản lý căn hộ?'}
            </h2>
            <p className="mt-3 text-[15px] text-white/80 leading-relaxed">
              {lang === 'en'
                ? 'Post listings free on NESTRA to reach verified renters directly, reduce spam brokers, and fill vacancies faster.'
                : 'Đăng tin miễn phí trên NESTRA để tiếp cận đúng khách thuê có nhu cầu thực, hạn chế môi giới rác và lấp đầy phòng trống nhanh chóng.'}
            </p>

            <ul className="mt-6 space-y-3 text-sm text-white/90">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#FDBA74] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {lang === 'en'
                    ? 'Show transparent utility rates, room area, and amenities upfront.'
                    : 'Minh bạch chi phí điện nước, diện tích và tiện ích ngay trên tin đăng.'}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#FDBA74] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {lang === 'en'
                    ? 'Receive direct viewing bookings from students and professionals.'
                    : 'Nhận lịch hẹn xem phòng trực tiếp từ sinh viên và người đi làm.'}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#FDBA74] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {lang === 'en'
                    ? 'Manage, edit, or unpublish filled units at any time.'
                    : 'Quản lý, chỉnh sửa hoặc gỡ tin đã cho thuê bất kỳ lúc nào.'}
                </span>
              </li>
            </ul>
          </div>

          <div className="mt-8 pt-6 border-t border-white/15 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={onOpenPostModal}
              className="flex-1 h-12 px-5 rounded-xl bg-[#F25C05] hover:bg-[#D44E00] text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              {lang === 'en' ? 'Post Free Listing' : 'Đăng tin miễn phí'}
            </button>
            <button
              type="button"
              onClick={onViewMyListings}
              className="h-12 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-sm transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {lang === 'en'
                ? `My listings (${userListingCount})`
                : `Tin đã đăng (${userListingCount})`}
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
