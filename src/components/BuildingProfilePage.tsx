import { ArrowLeft, Building2, MapPin } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import { getCityLabel } from '../i18n/labels';
import { ListingCard } from './ListingCard';
import type { MarketplaceListingView } from '../types/domain';
import type { RentalListing } from '../types/rental';

export function BuildingProfilePage({
  slug,
  onBack,
  onSelectListing,
}: {
  slug: string;
  onBack: () => void;
  onSelectListing: (item: MarketplaceListingView) => void;
}) {
  const { lang, tr } = useLanguage();
  const { db, marketplaceListings, toggleSaveListing, toggleCompareListing } = useAppStore();
  const building = db.buildings.find((b) => b.slug === slug);

  if (!building) {
    return (
      <div className="max-w-[800px] mx-auto px-4 py-16 text-center space-y-3">
        <h1 className="font-display text-2xl font-bold text-[#0F172A]">
          {tr('Không tìm thấy tòa nhà', 'Building not found')}
        </h1>
        <button type="button" onClick={onBack} className="text-sm font-semibold text-[#007F64] cursor-pointer">
          {tr('Quay lại', 'Go back')}
        </button>
      </div>
    );
  }

  const buildingRooms = db.rooms.filter((r) => r.buildingId === building.id);
  const availableCount = buildingRooms.filter((r) => r.status === 'AVAILABLE').length;
  const linkedListings = marketplaceListings.filter((l) => l.buildingId === building.id);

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

      <div className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
        <div className="md:col-span-5 aspect-[4/3] md:aspect-auto bg-[#EDF2F7]">
          <img src={building.coverImage} alt={building.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
        </div>
        <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-3">
          <div className="text-xs font-medium text-[#007F64] flex items-center gap-1.5">
            <Building2 className="w-4 h-4" />
            {tr('Tòa nhà vận hành trên NESTRA', 'Building managed on NESTRA')}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">{building.name}</h1>
          <p className="text-sm text-[#475569] flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-[#00A982] shrink-0" />
            {building.address}, {getCityLabel(building.city, lang)}
          </p>
          <div className="pt-2 flex flex-wrap gap-6 text-sm">
            <div>
              <span className="text-[#64748B] block text-xs">{tr('Tổng số phòng', 'Total units')}</span>
              <strong className="tabular-nums text-[#0F172A]">{buildingRooms.length}</strong>
            </div>
            <div>
              <span className="text-[#64748B] block text-xs">{tr('Đang còn trống', 'Available now')}</span>
              <strong className="tabular-nums text-[#007F64]">{availableCount}</strong>
            </div>
            <div>
              <span className="text-[#64748B] block text-xs">{tr('Số tầng', 'Floors')}</span>
              <strong className="tabular-nums text-[#0F172A]">{building.floors}</strong>
            </div>
          </div>
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-[#0F172A]">
          {tr(
            `Tin đăng đang mở tại tòa nhà (${linkedListings.length})`,
            `Active listings in this building (${linkedListings.length})`
          )}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {linkedListings.map((item) => (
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
      </section>
    </div>
  );
}
