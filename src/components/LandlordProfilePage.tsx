import { ArrowLeft, Building2, CheckCircle2, Phone, UserCheck } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import { translateSystemText } from '../i18n/content';
import { ListingCard } from './ListingCard';
import type { MarketplaceListingView } from '../types/domain';
import type { RentalListing } from '../types/rental';

export function LandlordProfilePage({
  slug,
  onBack,
  onSelectListing,
}: {
  slug: string;
  onBack: () => void;
  onSelectListing: (item: MarketplaceListingView) => void;
}) {
  const { lang, tr } = useLanguage();
  const { db, marketplaceListings, allListingsIncludingStale, toggleSaveListing, toggleCompareListing } = useAppStore();

  const matchingAll = allListingsIncludingStale.filter((l) => l.landlordSlug === slug);
  const matchingActive = marketplaceListings.filter((l) => l.landlordSlug === slug);
  const sample = matchingActive[0] || matchingAll[0];

  if (!sample) {
    return (
      <div className="max-w-[800px] mx-auto px-4 py-16 text-center space-y-3">
        <h1 className="font-display text-2xl font-bold text-[#0F172A]">
          {tr('Không tìm thấy hồ sơ chủ nhà', 'Host profile not found')}
        </h1>
        <p className="text-sm text-[#64748B]">
          {tr(
            'Liên kết có thể đã thay đổi hoặc chủ nhà chưa có tin đăng công khai.',
            'This link may have changed or the host currently has no public listings.'
          )}
        </p>
        <button type="button" onClick={onBack} className="text-sm font-semibold text-[#007F64] cursor-pointer">
          {tr('Quay lại trang chủ', 'Back to home')}
        </button>
      </div>
    );
  }

  const buildingIds = Array.from(new Set(matchingAll.map((l) => l.buildingId)));
  const buildingCount = buildingIds.length;
  const availableRooms = db.rooms.filter(
    (r) => buildingIds.includes(r.buildingId) && r.status === 'AVAILABLE'
  ).length;
  const verifiedCount = matchingActive.filter((l) => l.verified).length;

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#007F64] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        {tr('Quay lại tìm thuê', 'Back to listings')}
      </button>

      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 rounded-xl bg-[#E5F8F2] text-[#007F64] flex items-center justify-center shrink-0">
            <UserCheck className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <div className="text-xs font-medium text-[#007F64]">
              {translateSystemText(sample.landlordRole, lang)}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">{sample.landlordName}</h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#475569]">
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Phone className="w-4 h-4 text-[#FF6846]" />
                {sample.landlordPhone}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#007F64]">
                <CheckCircle2 className="w-4 h-4" />
                {translateSystemText(sample.landlordResponseRate, lang)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-6 text-sm border-t md:border-t-0 md:border-l border-[#E2E8F0] pt-4 md:pt-0 md:pl-6">
          <div>
            <span className="text-[#64748B] block text-xs">{tr('Tòa nhà', 'Buildings')}</span>
            <strong className="tabular-nums text-[#0F172A] inline-flex items-center gap-1">
              <Building2 className="w-4 h-4 text-[#00A982]" />
              {buildingCount}
            </strong>
          </div>
          <div>
            <span className="text-[#64748B] block text-xs">{tr('Phòng trống', 'Available units')}</span>
            <strong className="tabular-nums text-[#007F64]">{availableRooms}</strong>
          </div>
          <div>
            <span className="text-[#64748B] block text-xs">{tr('Tin đã xác thực', 'Verified listings')}</span>
            <strong className="tabular-nums text-[#007F64]">
              {verifiedCount}/{matchingActive.length}
            </strong>
          </div>
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-[#0F172A]">
          {tr(
            `Tin cho thuê đang hiển thị (${matchingActive.length})`,
            `Active listings (${matchingActive.length})`
          )}
        </h2>
        {matchingActive.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {matchingActive.map((item) => (
              <ListingCard
                key={item.id}
                listing={item as unknown as RentalListing}
                isSaved={db.savedListingIds.includes(item.id)}
                isCompared={db.compareListingIds.includes(item.id)}
                onToggleSave={toggleSaveListing}
                onToggleCompare={toggleCompareListing}
                onSelect={() => onSelectListing(item)}
              />
            ))}
          </div>
        ) : (
          <div className="py-12 px-6 bg-white border border-[#E2E8F0] rounded-2xl text-center text-sm text-[#64748B]">
            {tr(
              'Hiện chưa có tin đăng khả dụng từ chủ nhà này (có thể tin đang tạm ẩn do quá 7 ngày chưa xác nhận lại).',
              'This host currently has no active listings (some posts may be paused pending reconfirmation).'
            )}
          </div>
        )}
      </section>
    </div>
  );
}
