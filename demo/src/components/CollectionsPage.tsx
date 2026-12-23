import { ArrowLeft, MapPin } from 'lucide-react';
import type { Landmark, MarketplaceListingView, RentalCollection, UserCostProfile } from '../types/domain';
import { executeMarketplaceSearch } from '../services/searchService';
import { resolveCollectionListings } from '../services/collectionService';
import { useLanguage } from '../contexts/LanguageContext';
import { ListingCard } from './ListingCard';

interface CollectionsPageProps {
  mode: 'collection' | 'area' | 'university';
  title: string;
  description: string;
  collection?: RentalCollection;
  landmark?: Landmark;
  areaName?: string;
  listings: MarketplaceListingView[];
  landmarks: Landmark[];
  costProfile: UserCostProfile;
  synonyms: Record<string, string[]>;
  savedIds: string[];
  compareIds: string[];
  onBack: () => void;
  onSelectListing: (listing: MarketplaceListingView) => void;
  onBookListing: (listing: MarketplaceListingView) => void;
  onToggleSave: (id: string) => void;
  onToggleCompare: (id: string) => void;
  onOpenOnMap: () => void;
}

export function CollectionsPage({
  mode,
  title,
  description,
  collection,
  landmark,
  areaName,
  listings,
  landmarks,
  costProfile,
  synonyms,
  savedIds,
  compareIds,
  onBack,
  onSelectListing,
  onBookListing,
  onToggleSave,
  onToggleCompare,
  onOpenOnMap,
}: CollectionsPageProps) {
  const { lang } = useLanguage();
  const results =
    mode === 'collection' && collection
      ? resolveCollectionListings(collection, listings, { landmarks, costProfile, synonyms }).map((listing) => ({
          listing,
          distanceKm: null as number | null,
        }))
      : mode === 'university' && landmark
      ? executeMarketplaceSearch(
          listings,
          { landmarkId: landmark.id, radiusKm: 5, sortBy: 'distance-asc', pageSize: 100 },
          { landmarks, costProfile, synonyms }
        ).completeItems.map((i) => ({ listing: i.listing, distanceKm: i.distanceKm }))
      : executeMarketplaceSearch(
          listings,
          { provinceId: areaName, pageSize: 100 },
          { landmarks, costProfile, synonyms }
        ).completeItems.map((i) => ({ listing: i.listing, distanceKm: i.distanceKm }));

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#102A43] hover:text-[#007F64] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          {lang === 'en' ? 'Home' : 'Trang chủ'}
        </button>
        <button
          type="button"
          onClick={onOpenOnMap}
          className="h-9 px-3.5 rounded-lg bg-[#E5F8F2] text-[#007F64] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <MapPin className="w-3.5 h-3.5" />
          {lang === 'en' ? 'View on map' : 'Xem trên bản đồ'}
        </button>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-3xl p-6 sm:p-8 space-y-2">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43]">{title}</h1>
        <p className="text-sm text-[#475569] max-w-3xl">{description}</p>
        <div className="text-xs text-[#007F64] font-semibold tabular-nums pt-1">
          {lang === 'en'
            ? `${results.length} matching ${results.length === 1 ? 'unit' : 'units'} from live data`
            : `${results.length} phòng đang phù hợp theo dữ liệu trực tiếp`}
        </div>
      </div>

      {results.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {results.map(({ listing, distanceKm }) => (
            <ListingCard
              key={listing.id}
              listing={listing}
              isSaved={savedIds.includes(listing.id)}
              isCompared={compareIds.includes(listing.id)}
              costProfile={costProfile}
              distanceKm={distanceKm}
              onToggleSave={onToggleSave}
              onToggleCompare={onToggleCompare}
              onSelect={(l) => onSelectListing(l as MarketplaceListingView)}
              onBook={(l) => onBookListing(l as MarketplaceListingView)}
            />
          ))}
        </div>
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-12 text-center text-sm text-[#64748B]">
          {lang === 'en'
            ? 'No rentals currently match all criteria in this collection.'
            : 'Hiện chưa có phòng nào khớp hoàn toàn tiêu chí của bộ sưu tập này.'}
        </div>
      )}
    </div>
  );
}
