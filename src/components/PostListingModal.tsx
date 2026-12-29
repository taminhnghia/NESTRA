import { useEffect, useRef, useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, ImagePlus, Loader2, Upload, X } from 'lucide-react';
import { CITIES, PRESET_ROOM_IMAGES } from '../data/mockListings';
import type { AmenityKey, RentalCategory, RentalListing } from '../types/rental';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { isDemoModeAllowed } from '../config/runtimeConfig';
import { deleteFromSupabaseStorage, uploadToSupabaseStorage } from '../services/supabaseService';
import {
  compressImageFileForUpload,
  MAX_LISTING_IMAGES,
  readImageAsOptimizedDataUrl,
  validateImageContent,
} from '../utils/imageUpload';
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
  const { authUser, isSupabaseReady } = useAuth();
  const demoMode = isDemoModeAllowed();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const storagePathMapRef = useRef<Map<string, string>>(new Map());
  const submittedRef = useRef(false);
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
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(null);
  const [uploadError, setUploadError] = useState('');
  const [isDraggingImages, setIsDraggingImages] = useState(false);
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

  const cleanupOrphanUploads = () => {
    if (demoMode || submittedRef.current) return;
    const orphanPaths = Array.from(storagePathMapRef.current.values());
    if (orphanPaths.length > 0) {
      storagePathMapRef.current.clear();
      void deleteFromSupabaseStorage('listing-images', orphanPaths);
    }
  };

  const handleCloseModal = () => {
    cleanupOrphanUploads();
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    submittedRef.current = false;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseModal();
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

  const handleImageFiles = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;
    setUploadError('');

    const remaining = MAX_LISTING_IMAGES - uploadedImages.length;
    if (remaining <= 0) {
      setUploadError(
        tr(
          `Bạn đã tải tối đa ${MAX_LISTING_IMAGES} ảnh. Hãy xóa bớt ảnh cũ để thêm ảnh mới.`,
          `You can upload up to ${MAX_LISTING_IMAGES} photos. Remove one to add more.`
        )
      );
      return;
    }

    if (!demoMode && (!isSupabaseReady || !authUser)) {
      setUploadError(
        tr(
          'Vui lòng đăng nhập tài khoản để tải ảnh thật lên (hoặc chọn ảnh minh họa bên dưới).',
          'Please sign in to upload real photos (or select a sample photo below).'
        )
      );
      return;
    }

    const batch = incoming.slice(0, remaining);
    const added: string[] = [];
    const errors: string[] = [];

    setUploadBusy(true);
    setUploadProgress({ done: 0, total: batch.length });
    try {
      let processed = 0;
      for (const file of batch) {
        const validation = await validateImageContent(file, lang);
        if (!validation.ok) {
          errors.push(`${file.name}: ${validation.error}`);
          processed += 1;
          setUploadProgress({ done: processed, total: batch.length });
          continue;
        }
        if (demoMode) {
          try {
            const dataUrl = await readImageAsOptimizedDataUrl(file, {
              maxDimension: 1280,
              quality: 0.8,
            });
            added.push(dataUrl);
          } catch {
            errors.push(
              `${file.name}: ${tr('Không thể đọc tệp ảnh này.', 'Could not read this image file.')}`
            );
          }
        } else if (authUser) {
          const optimizedFile = await compressImageFileForUpload(file, {
            maxDimension: 1600,
            quality: 0.82,
          });
          const uploaded = await uploadToSupabaseStorage({
            bucket: 'listing-images',
            file: optimizedFile,
            ownerScopeId: authUser.id,
          });
          if (!uploaded.ok || !uploaded.data?.publicUrl) {
            errors.push(
              `${file.name}: ${uploaded.error || tr('Tải ảnh thất bại.', 'Upload failed.')}`
            );
            processed += 1;
            setUploadProgress({ done: processed, total: batch.length });
            continue;
          }
          storagePathMapRef.current.set(uploaded.data.publicUrl, uploaded.data.path);
          added.push(uploaded.data.publicUrl);
        }
        processed += 1;
        setUploadProgress({ done: processed, total: batch.length });
      }

      if (added.length > 0) {
        setUploadedImages((prev) => {
          const next = [...prev, ...added].slice(0, MAX_LISTING_IMAGES);
          return next;
        });
        setSelectedImage((prev) =>
          uploadedImages.includes(prev) ? prev : added[0]
        );
      }

      if (incoming.length > remaining) {
        errors.push(
          tr(
            `Chỉ thêm ${remaining} ảnh đầu tiên (tối đa ${MAX_LISTING_IMAGES} ảnh mỗi tin).`,
            `Added only the first ${remaining} photo(s) (max ${MAX_LISTING_IMAGES} per listing).`
          )
        );
      }
      if (errors.length > 0) {
        setUploadError(errors.join(' · '));
      }
    } finally {
      setUploadBusy(false);
      setUploadProgress(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (cameraInputRef.current) cameraInputRef.current.value = '';
    }
  };

  const handleRemoveUploadedImage = (urlToRemove: string) => {
    const storedPath = storagePathMapRef.current.get(urlToRemove);
    if (!demoMode && storedPath) {
      storagePathMapRef.current.delete(urlToRemove);
      void deleteFromSupabaseStorage('listing-images', [storedPath]);
    }
    setUploadedImages((prev) => {
      const next = prev.filter((u) => u !== urlToRemove);
      if (selectedImage === urlToRemove) {
        setSelectedImage(next[0] || PRESET_ROOM_IMAGES[0].url);
      }
      return next;
    });
  };

  const handleMoveUploadedImage = (index: number, direction: -1 | 1) => {
    setUploadedImages((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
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
      images: [
        selectedImage,
        ...uploadedImages.filter((url) => url !== selectedImage),
      ].slice(0, MAX_LISTING_IMAGES),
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

    submittedRef.current = true;
    storagePathMapRef.current.clear();
    onCreateListing(newListing);
    setTitle('');
    setAddress('');
    setDescription('');
    setUploadedImages([]);
    setSelectedImage(PRESET_ROOM_IMAGES[0].url);
    setUploadError('');
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-listing-title"
      onClick={handleCloseModal}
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
            onClick={handleCloseModal}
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

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="block text-sm font-medium text-[#0F172A]">
                {tr('Ảnh phòng (tải ảnh lên hoặc chọn ảnh minh họa)', 'Room photos (upload or choose a sample)')}
              </span>
              <span className="text-xs text-[#64748B] tabular-nums">
                {uploadedImages.length}/{MAX_LISTING_IMAGES} {tr('ảnh đã tải', 'uploaded')}
              </span>
            </div>

            {/* Drag-and-drop & file picker upload zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingImages(true);
              }}
              onDragLeave={() => setIsDraggingImages(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingImages(false);
                if (e.dataTransfer.files?.length) {
                  void handleImageFiles(e.dataTransfer.files);
                }
              }}
              className={`rounded-xl border-2 border-dashed p-4 transition-colors ${
                isDraggingImages
                  ? 'border-[#00A982] bg-[#E5F8F2]/60'
                  : 'border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#00A982]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                multiple
                onChange={(e) => {
                  if (e.target.files?.length) {
                    void handleImageFiles(e.target.files);
                  }
                }}
                className="hidden"
                data-testid="post-listing-image-input"
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                capture="environment"
                onChange={(e) => {
                  if (e.target.files?.length) {
                    void handleImageFiles(e.target.files);
                  }
                }}
                className="hidden"
                data-testid="post-listing-camera-input"
              />
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-center text-[#007F64] shrink-0">
                    {uploadBusy ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <ImagePlus className="w-5 h-5" />
                    )}
                  </div>
                  <div className="text-xs">
                    <p className="font-semibold text-[#0F172A]">
                      {tr('Tải ảnh thật của phòng từ máy tính hoặc điện thoại', 'Upload real photos from your device')}
                    </p>
                    <p className="text-[#64748B] mt-0.5">
                      {tr(
                        `Kéo thả, chọn ảnh hoặc chụp trực tiếp · JPG, PNG, WebP, AVIF · Tối đa ${MAX_LISTING_IMAGES} ảnh, 5 MB/ảnh`,
                        `Drag & drop, pick files, or capture · JPG, PNG, WebP, AVIF · Up to ${MAX_LISTING_IMAGES} photos, 5 MB each`
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={uploadBusy || uploadedImages.length >= MAX_LISTING_IMAGES}
                    onClick={() => cameraInputRef.current?.click()}
                    className="h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] disabled:opacity-50 text-[#123D35] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors sm:hidden"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    {tr('Chụp', 'Camera')}
                  </button>
                  <button
                    type="button"
                    disabled={uploadBusy || uploadedImages.length >= MAX_LISTING_IMAGES}
                    onClick={() => fileInputRef.current?.click()}
                    data-testid="post-listing-upload-btn"
                    className="h-9 px-3.5 rounded-lg bg-[#123D35] hover:bg-[#167F5E] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {uploadBusy
                      ? uploadProgress
                        ? tr(`Đang tải ${uploadProgress.done}/${uploadProgress.total}...`, `Uploading ${uploadProgress.done}/${uploadProgress.total}...`)
                        : tr('Đang tải...', 'Uploading...')
                      : tr('Tải ảnh lên', 'Upload photos')}
                  </button>
                </div>
              </div>
              {uploadProgress && (
                <div className="mt-2.5 space-y-1">
                  <div className="h-1.5 w-full rounded-full bg-[#E2E8F0] overflow-hidden">
                    <div
                      className="h-full bg-[#167F5E] transition-all"
                      style={{ width: `${Math.round((uploadProgress.done / Math.max(1, uploadProgress.total)) * 100)}%` }}
                    />
                  </div>
                </div>
              )}
              {uploadError && (
                <p className="text-xs text-rose-600 mt-2.5" role="alert">
                  {uploadError}
                </p>
              )}
            </div>

            {/* Uploaded photos preview strip */}
            {uploadedImages.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[#334155]">
                  {tr('Ảnh bạn đã tải lên (bấm ảnh để đặt làm ảnh bìa, dùng mũi tên để sắp xếp)', 'Your uploaded photos (click to set cover, arrows to reorder)')}
                </p>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5" data-testid="post-listing-uploaded-grid">
                  {uploadedImages.map((url, idx) => {
                    const isCover = selectedImage === url;
                    return (
                      <div
                        key={`${idx}-${url.slice(0, 32)}`}
                        className={`relative rounded-lg overflow-hidden border-2 transition-all group ${
                          isCover ? 'border-[#00A982] ring-2 ring-[#00A982]/20' : 'border-[#E2E8F0] hover:border-[#94A3B8]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedImage(url)}
                          className="block w-full aspect-[4/3] bg-[#EDF2F7] cursor-pointer"
                          aria-label={tr(`Đặt ảnh ${idx + 1} làm ảnh bìa`, `Set photo ${idx + 1} as cover`)}
                        >
                          <img
                            src={url}
                            alt={tr(`Ảnh phòng đã tải ${idx + 1}`, `Uploaded room photo ${idx + 1}`)}
                            className="w-full h-full object-cover"
                          />
                        </button>
                        {isCover && (
                          <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-[#123D35]/90 text-white text-[10px] font-semibold leading-none">
                            {tr('Ảnh bìa', 'Cover')}
                          </span>
                        )}
                        {uploadedImages.length > 1 && (
                          <div className="absolute bottom-1 right-1 flex items-center gap-0.5">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveUploadedImage(idx, -1)}
                              aria-label={tr(`Chuyển ảnh ${idx + 1} sang trái`, `Move photo ${idx + 1} left`)}
                              className="w-5 h-5 rounded bg-[#0F172A]/75 hover:bg-[#123D35] disabled:opacity-30 text-white flex items-center justify-center cursor-pointer"
                            >
                              <ChevronLeft className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === uploadedImages.length - 1}
                              onClick={() => handleMoveUploadedImage(idx, 1)}
                              aria-label={tr(`Chuyển ảnh ${idx + 1} sang phải`, `Move photo ${idx + 1} right`)}
                              className="w-5 h-5 rounded bg-[#0F172A]/75 hover:bg-[#123D35] disabled:opacity-30 text-white flex items-center justify-center cursor-pointer"
                            >
                              <ChevronRight className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveUploadedImage(url)}
                          aria-label={tr(`Xóa ảnh ${idx + 1}`, `Remove photo ${idx + 1}`)}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#0F172A]/75 hover:bg-rose-600 text-white flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Preset gallery fallback */}
            <div>
              <span className="block text-xs font-medium text-[#64748B] mb-2">
                {tr('Hoặc chọn ảnh minh họa phù hợp', 'Or choose a sample cover photo')}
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
              onClick={handleCloseModal}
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
