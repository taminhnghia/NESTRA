import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { CITIES, PRESET_ROOM_IMAGES } from '../data/mockListings';
import type { AmenityKey, RentalCategory, RentalListing } from '../types/rental';
import { useLanguage } from '../contexts/LanguageContext';
import { getAmenityLabel, getCityLabel } from '../i18n/labels';
import { getLocalizedDistrict } from '../i18n/content';

interface PostListingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateListing: (listing: RentalListing) => void;
}

const ALL_AMENITIES: AmenityKey[] = [
  'dieu-hoa',
  'gac-lung',
  'gio-tu-do',
  'khong-chung-chu',
  'may-giat',
  'cho-de-xe',
  'thang-may',
  'full-noi-that',
  'ban-cong',
  'wifi',
];

export function PostListingModal({
  isOpen,
  onClose,
  onCreateListing,
}: PostListingModalProps) {
  const { lang, tr } = useLanguage();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<Exclude<RentalCategory, 'all'>>('phong-tro');
  const [city, setCity] = useState(CITIES[0].name);
  const [district, setDistrict] = useState(CITIES[0].districts[0]);
  const [address, setAddress] = useState('');
  const [price, setPrice] = useState('3500000');
  const [area, setArea] = useState('25');
  const [deposit, setDeposit] = useState('3500000');
  const [electricityFee, setElectricityFee] = useState('3.500 đ/kWh');
  const [waterFee, setWaterFee] = useState('100.000 đ/người');
  const [maxOccupants, setMaxOccupants] = useState('2');
  const [selectedImage, setSelectedImage] = useState(PRESET_ROOM_IMAGES[0].url);
  const [selectedAmenities, setSelectedAmenities] = useState<AmenityKey[]>([
    'dieu-hoa',
    'gio-tu-do',
    'wifi',
    'cho-de-xe',
  ]);
  const [description, setDescription] = useState('');
  const [landlordName, setLandlordName] = useState('');
  const [landlordPhone, setLandlordPhone] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const cityInfo = CITIES.find((c) => c.name === city) || CITIES[0];

  const toggleAmenity = (key: AmenityKey) => {
    setSelectedAmenities((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !address.trim() || !landlordName.trim() || !landlordPhone.trim()) {
      setError(
        tr(
          'Vui lòng điền đầy đủ tiêu đề, địa chỉ, tên và số điện thoại liên hệ.',
          'Please fill in title, address, host name, and contact phone.'
        )
      );
      return;
    }
    const numericPrice = Number(price);
    const numericArea = Number(area);
    if (!numericPrice || numericPrice < 300_000) {
      setError(
        tr(
          'Mức giá thuê không hợp lệ (tối thiểu 300.000 đ/tháng).',
          'Invalid rent amount (minimum 300,000 VND/mo).'
        )
      );
      return;
    }
    if (!numericArea || numericArea < 8) {
      setError(tr('Diện tích phòng phải từ 8 m² trở lên.', 'Area must be at least 8 m².'));
      return;
    }

    const newListing: RentalListing = {
      id: `user-${Date.now()}`,
      title: title.trim(),
      category,
      price: numericPrice,
      deposit: Number(deposit) || numericPrice,
      area: numericArea,
      city,
      district,
      ward: district,
      address: address.trim(),
      images: [selectedImage],
      verified: false,
      hasVideoReview: false,
      postedHoursAgo: 0,
      postedLabel: 'Vừa đăng',
      electricityFee: electricityFee.trim() || '3.500 đ/kWh',
      waterFee: waterFee.trim() || '100.000 đ/người',
      internetFee: 'Miễn phí',
      parkingFee: 'Thỏa thuận',
      maxOccupants: Number(maxOccupants) || 2,
      amenities: selectedAmenities,
      nearbyPlaces: [`Khu vực ${district}`, `Trung tâm ${cityInfo.shortName}`],
      description:
        description.trim() ||
        'Phòng sạch sẽ, thoáng mát, an ninh đảm bảo. Liên hệ trực tiếp chủ nhà để hẹn giờ xem phòng thực tế.',
      landlordName: landlordName.trim(),
      landlordPhone: landlordPhone.trim(),
      landlordRole: 'Chủ nhà trực tiếp',
      landlordResponseRate: 'Mới đăng trên NESTRA',
      isUserPosted: true,
    };

    onCreateListing(newListing);
    setTitle('');
    setAddress('');
    setDescription('');
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-listing-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl h-full sm:h-auto sm:max-h-[92vh] bg-white sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between shrink-0">
          <div>
            <h2 id="post-listing-title" className="font-display text-xl font-bold text-[#0F172A]">
              {tr('Đăng tin cho thuê miễn phí', 'Post a free rental listing')}
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              {tr(
                'Tin đăng sẽ hiển thị ngay lập tức trên danh sách tìm kiếm.',
                'Your listing will appear immediately in the marketplace feed.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('Đóng biểu mẫu đăng tin', 'Close listing form')}
            className="w-9 h-9 rounded-lg hover:bg-[#F1F5F9] flex items-center justify-center text-[#334155] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 p-6 space-y-5">
          <div>
            <label htmlFor="post-title" className="block text-sm font-medium text-[#0F172A] mb-1.5">
              {tr('Tiêu đề tin đăng *', 'Listing title *')}
            </label>
            <input
              id="post-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={tr(
                'Ví dụ: Phòng trọ gác lửng thoáng mát gần ĐH Bách Khoa',
                'e.g. Bright loft room near HCMC University of Technology'
              )}
              className="w-full h-11 px-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:bg-white focus:border-[#00A982]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label htmlFor="post-category" className="block text-sm font-medium text-[#0F172A] mb-1.5">
                {tr('Loại hình', 'Property type')}
              </label>
              <select
                id="post-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as Exclude<RentalCategory, 'all'>)}
                className="w-full h-11 px-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:bg-white focus:border-[#00A982]"
              >
                <option value="phong-tro">{tr('Phòng trọ', 'Room')}</option>
                <option value="can-ho">{tr('Căn hộ / Studio', 'Apartment / Studio')}</option>
                <option value="nha-nguyen-can">{tr('Nhà nguyên căn', 'House')}</option>
                <option value="o-ghep">{tr('Ở ghép / KTX', 'Shared / Dorm')}</option>
              </select>
            </div>
            <div>
              <label htmlFor="post-city" className="block text-sm font-medium text-[#0F172A] mb-1.5">
                {tr('Tỉnh / Thành phố', 'City')}
              </label>
              <select
                id="post-city"
                value={city}
                onChange={(e) => {
                  const nextCity = e.target.value;
                  setCity(nextCity);
                  const found = CITIES.find((c) => c.name === nextCity);
                  if (found) setDistrict(found.districts[0]);
                }}
                className="w-full h-11 px-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:bg-white focus:border-[#00A982]"
              >
                {CITIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {getCityLabel(c.name, lang, true)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="post-district" className="block text-sm font-medium text-[#0F172A] mb-1.5">
                {tr('Quận / Khu vực', 'District / Area')}
              </label>
              <select
                id="post-district"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full h-11 px-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:bg-white focus:border-[#00A982]"
              >
                {cityInfo.districts.map((d) => (
                  <option key={d} value={d}>
                    {getLocalizedDistrict(d, lang)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="post-address" className="block text-sm font-medium text-[#0F172A] mb-1.5">
              {tr('Địa chỉ cụ thể *', 'Street address *')}
            </label>
            <input
              id="post-address"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={tr('Số nhà, tên đường, phường...', 'House number, street, ward...')}
              className="w-full h-11 px-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:bg-white focus:border-[#00A982]"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label htmlFor="post-price" className="block text-xs font-medium text-[#475569] mb-1">
                {tr('Giá thuê (đ/tháng)', 'Rent (VND/mo)')}
              </label>
              <input
                id="post-price"
                type="number"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-sm tabular-nums focus:outline-none focus:bg-white focus:border-[#00A982]"
              />
            </div>
            <div>
              <label htmlFor="post-deposit" className="block text-xs font-medium text-[#475569] mb-1">
                {tr('Tiền cọc (đ)', 'Deposit (VND)')}
              </label>
              <input
                id="post-deposit"
                type="number"
                value={deposit}
                onChange={(e) => setDeposit(e.target.value)}
                className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-sm tabular-nums focus:outline-none focus:bg-white focus:border-[#00A982]"
              />
            </div>
            <div>
              <label htmlFor="post-area" className="block text-xs font-medium text-[#475569] mb-1">
                {tr('Diện tích (m²)', 'Area (m²)')}
              </label>
              <input
                id="post-area"
                type="number"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-sm tabular-nums focus:outline-none focus:bg-white focus:border-[#00A982]"
              />
            </div>
            <div>
              <label htmlFor="post-occ" className="block text-xs font-medium text-[#475569] mb-1">
                {tr('Ở tối đa (người)', 'Max occupants')}
              </label>
              <input
                id="post-occ"
                type="number"
                min={1}
                max={12}
                value={maxOccupants}
                onChange={(e) => setMaxOccupants(e.target.value)}
                className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-sm tabular-nums focus:outline-none focus:bg-white focus:border-[#00A982]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="post-elec" className="block text-xs font-medium text-[#475569] mb-1">
                {tr('Giá điện', 'Electricity rate')}
              </label>
              <input
                id="post-elec"
                type="text"
                value={electricityFee}
                onChange={(e) => setElectricityFee(e.target.value)}
                className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-sm focus:outline-none focus:bg-white focus:border-[#00A982]"
              />
            </div>
            <div>
              <label htmlFor="post-water" className="block text-xs font-medium text-[#475569] mb-1">
                {tr('Giá nước', 'Water rate')}
              </label>
              <input
                id="post-water"
                type="text"
                value={waterFee}
                onChange={(e) => setWaterFee(e.target.value)}
                className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-sm focus:outline-none focus:bg-white focus:border-[#00A982]"
              />
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-[#0F172A] mb-2">
              {tr('Chọn ảnh minh họa phù hợp', 'Choose a cover photo')}
            </span>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
              {PRESET_ROOM_IMAGES.map((img) => {
                const selected = selectedImage === img.url;
                return (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setSelectedImage(img.url)}
                    className={`rounded-lg overflow-hidden border-2 text-left transition-all cursor-pointer ${
                      selected ? 'border-[#00A982] ring-2 ring-[#00A982]/20' : 'border-transparent hover:border-[#CBD5E1]'
                    }`}
                  >
                    <div className="aspect-[4/3] w-full bg-[#EDF2F7]">
                      <img
                        src={img.url}
                        alt={img.label}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-[#0F172A] mb-2">
              {tr('Tiện ích có sẵn', 'Included amenities')}
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {ALL_AMENITIES.map((key) => {
                const checked = selectedAmenities.includes(key);
                return (
                  <label
                    key={key}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                      checked
                        ? 'border-[#00A982] bg-[#E5F8F2] text-[#007F64]'
                        : 'border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleAmenity(key)}
                      className="sr-only"
                    />
                    <span>{getAmenityLabel(key, lang)}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="post-desc" className="block text-sm font-medium text-[#0F172A] mb-1.5">
              {tr('Mô tả chi tiết', 'Description')}
            </label>
            <textarea
              id="post-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={tr(
                'Mô tả về ánh sáng, an ninh, đường vào, quy định giờ giấc và các trường học lân cận...',
                'Describe natural light, security, alley access, curfew rules, and nearby landmarks...'
              )}
              className="w-full p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:bg-white focus:border-[#00A982]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-[#E2E8F0]">
            <div>
              <label htmlFor="post-name" className="block text-sm font-medium text-[#0F172A] mb-1.5">
                {tr('Họ tên chủ nhà / quản lý *', 'Host / manager name *')}
              </label>
              <input
                id="post-name"
                type="text"
                value={landlordName}
                onChange={(e) => setLandlordName(e.target.value)}
                placeholder={tr('Nguyễn Văn Minh', 'Full name')}
                className="w-full h-11 px-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:bg-white focus:border-[#00A982]"
              />
            </div>
            <div>
              <label htmlFor="post-phone" className="block text-sm font-medium text-[#0F172A] mb-1.5">
                {tr('Số điện thoại liên hệ *', 'Contact phone *')}
              </label>
              <input
                id="post-phone"
                type="tel"
                value={landlordPhone}
                onChange={(e) => setLandlordPhone(e.target.value)}
                placeholder="0909 123 456"
                className="w-full h-11 px-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm tabular-nums focus:outline-none focus:bg-white focus:border-[#00A982]"
              />
            </div>
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="h-11 px-5 rounded-xl border border-[#E2E8F0] text-sm font-medium text-[#475569] hover:bg-[#F8FAFC] cursor-pointer"
            >
              {tr('Hủy', 'Cancel')}
            </button>
            <button
              type="submit"
              className="h-11 px-6 rounded-xl bg-[#FF6846] hover:bg-[#E25334] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {tr('Đăng tin ngay', 'Publish listing')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
