import { useMemo } from 'react';
import { ArrowLeft, BadgeCheck, Building2, Heart, MessageSquare, ShieldCheck, Star } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ListingCard } from './ListingCard';
import type { MarketplaceListingView } from '../types/domain';
import type { RentalListing } from '../types/rental';

export function BrokerProfilePage({
  slug,
  onBack,
  onSelectListing,
  onNavigate,
}: {
  slug: string;
  onBack: () => void;
  onSelectListing: (item: MarketplaceListingView) => void;
  onNavigate: (path: string) => void;
}) {
  const { tr } = useLanguage();
  const { db, currentUser, marketplaceListings, toggleSaveListing, toggleCompareListing, toggleFollow, startListingChat } =
    useAppStore();

  const broker = useMemo(
    () =>
      (db.brokerProfiles || []).find(
        (b) =>
          b.id === slug ||
          b.brokerCode.toLowerCase() === slug.toLowerCase() ||
          b.displayName.toLowerCase().replace(/\s+/g, '-') === slug.toLowerCase()
      ),
    [db.brokerProfiles, slug]
  );

  // ONLY show active authorized building/room listings — NEVER internal commission or expired authorizations
  const activeAssignments = useMemo(() => {
    if (!broker) return [];
    return (db.brokerAssignments || []).filter(
      (a) => a.active && (a.brokerId === broker.id || (broker.agencyId && a.agencyId === broker.agencyId))
    );
  }, [db.brokerAssignments, broker]);

  const authorizedListings = useMemo(() => {
    if (!broker || activeAssignments.length === 0) return [];
    return marketplaceListings.filter((l) =>
      activeAssignments.some(
        (a) =>
          a.buildingId === l.buildingId &&
          (!a.roomIds || a.roomIds.length === 0 || a.roomIds.includes(l.roomId))
      )
    );
  }, [broker, activeAssignments, marketplaceListings]);

  const agency = broker?.agencyId ? (db.brokerAgencies || []).find((ag) => ag.id === broker.agencyId) : undefined;
  const isFollowing = broker ? (db.follows || []).some((f) => f.userId === currentUser.id && f.targetType === 'BROKER' && f.targetSlug === broker.brokerCode) : false;

  if (!broker) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center space-y-3">
        <h1 className="font-display text-2xl font-bold text-[#0F172A]">
          {tr('Không tìm thấy hồ sơ môi giới', 'Broker profile not found')}
        </h1>
        <button type="button" onClick={onBack} className="text-sm font-semibold text-[#007F64] cursor-pointer">
          {tr('Quay lại trang chủ', 'Back to home')}
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-8 space-y-8">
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
          <div className="w-16 h-16 rounded-2xl bg-[#102A43] text-white font-display font-bold text-xl flex items-center justify-center shrink-0">
            {broker.displayName.slice(0, 2).toUpperCase()}
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-[#007F64] inline-flex items-center gap-1">
                <BadgeCheck className="w-4 h-4" />
                {tr('Môi giới được ủy quyền', 'Authorized Broker')}
              </span>
              <span className="text-slate-400">•</span>
              <span className="font-mono text-slate-600">{broker.brokerCode}</span>
              {agency && <span className="text-slate-500">• {agency.name}</span>}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">{broker.displayName}</h1>
            <p className="text-xs text-[#64748B]">
              {tr(
                'Trang công khai chỉ hiển thị các tin đăng đang có hiệu lực ủy quyền — tuyệt đối không tiết lộ hoa hồng nội bộ.',
                'Public profile displays only currently authorized listings — internal commissions are never disclosed.'
              )}
            </p>
            <div className="pt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => toggleFollow('BROKER', broker.brokerCode, broker.displayName)}
                className={`h-9 px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  isFollowing ? 'border-[#00A982] bg-[#E5F8F2] text-[#007F64]' : 'border-[#E2E8F0] bg-white text-[#102A43]'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${isFollowing ? 'fill-current' : ''}`} />
                {isFollowing ? tr('Đang theo dõi', 'Following') : tr('Theo dõi', 'Follow')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const first = authorizedListings[0];
                  if (first) {
                    const cid = startListingChat(first.id, first.roomId);
                    if (cid) onNavigate(`/tin-nhan/${cid}`);
                  } else {
                    onNavigate('/yeu-cau-thue');
                  }
                }}
                className="h-9 px-3.5 rounded-xl bg-[#00A982] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                {tr('Nhắn tin tư vấn', 'Message broker')}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/yeu-cau-thue')}
                className="h-9 px-3.5 rounded-xl border border-[#102A43] text-[#102A43] text-xs font-bold cursor-pointer"
              >
                {tr('Gửi yêu cầu tìm nhà', 'Send rental request')}
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-6 text-sm border-t md:border-t-0 md:border-l border-[#E2E8F0] pt-4 md:pt-0 md:pl-6">
          <div>
            <span className="text-[#64748B] block text-xs">{tr('Tòa nhà phụ trách', 'Authorized buildings')}</span>
            <strong className="tabular-nums text-[#0F172A] inline-flex items-center gap-1">
              <Building2 className="w-4 h-4 text-[#00A982]" />
              {new Set(activeAssignments.map((a) => a.buildingId)).size}
            </strong>
          </div>
          <div>
            <span className="text-[#64748B] block text-xs">{tr('Tin đang mở', 'Active listings')}</span>
            <strong className="tabular-nums text-[#007F64]">{authorizedListings.length}</strong>
          </div>
          <div>
            <span className="text-[#64748B] block text-xs">{tr('Trạng thái xác minh', 'Verification')}</span>
            <strong className="text-[#007F64] inline-flex items-center gap-1 text-xs">
              <ShieldCheck className="w-4 h-4" />
              {broker.status === 'ACTIVE' ? tr('Đang hoạt động', 'Active') : tr('Tạm ngưng', 'Inactive')}
            </strong>
          </div>
        </div>
      </div>

      {/* Brokerage Policy */}
      <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 text-xs text-[#475569] space-y-1.5">
        <h2 className="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
          <Star className="w-4 h-4 text-amber-500" />
          {tr('Chính sách làm việc công khai', 'Public Brokerage Policy')}
        </h2>
        <p>
          {tr(
            '• Minh bạch toàn bộ phí dịch vụ trước khi đi xem phòng. Không thu phí xem phòng trái phép.',
            '• Full fee transparency before viewing. Zero unauthorized viewing fees.'
          )}
        </p>
        <p>
          {tr(
            '• Danh sách phòng hết hạn ủy quyền sẽ tự động bị loại khỏi trang hồ sơ này.',
            '• Listings with expired authorization are automatically excluded from this profile.'
          )}
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-[#0F172A]">
          {tr(`Tin đăng đang ủy quyền (${authorizedListings.length})`, `Authorized active listings (${authorizedListings.length})`)}
        </h2>
        {authorizedListings.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {authorizedListings.map((item) => (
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
              'Hiện chưa có tin đăng nào trong phạm vi ủy quyền còn hiệu lực.',
              'No active authorized listings at the moment.'
            )}
          </div>
        )}
      </section>
    </div>
  );
}
