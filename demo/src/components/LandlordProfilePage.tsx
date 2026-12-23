import { useMemo, useState } from 'react';
import { ArrowLeft, Building2, CheckCircle2, Heart, MapPin, MessageSquare, Phone, ShieldCheck, Star, UserCheck } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import { translateSystemText } from '../i18n/content';
import { getCityLabel } from '../i18n/labels';
import { ListingCard } from './ListingCard';
import type { MarketplaceListingView } from '../types/domain';
import type { RentalListing } from '../types/rental';

type OwnerStorefrontTab = 'overview' | 'buildings' | 'rooms' | 'map' | 'reviews' | 'policies' | 'contact';

export function LandlordProfilePage({
  slug,
  onBack,
  onSelectListing,
  onNavigate,
}: {
  slug: string;
  onBack: () => void;
  onSelectListing: (item: MarketplaceListingView) => void;
  onNavigate?: (path: string) => void;
}) {
  const { lang, tr } = useLanguage();
  const {
    db,
    currentUser,
    marketplaceListings,
    allListingsIncludingStale,
    toggleSaveListing,
    toggleCompareListing,
    toggleFollow,
    startListingChat,
  } = useAppStore();

  const [tab, setTab] = useState<OwnerStorefrontTab>('overview');

  const matchingAll = useMemo(
    () => allListingsIncludingStale.filter((l) => l.landlordSlug === slug),
    [allListingsIncludingStale, slug]
  );
  const matchingActive = useMemo(
    () => marketplaceListings.filter((l) => l.landlordSlug === slug),
    [marketplaceListings, slug]
  );
  const sample = matchingActive[0] || matchingAll[0];

  const buildingIds = useMemo(() => Array.from(new Set(matchingAll.map((l) => l.buildingId))), [matchingAll]);
  const ownerBuildings = useMemo(
    () => db.buildings.filter((b) => buildingIds.includes(b.id)),
    [db.buildings, buildingIds]
  );
  const ownerListingIds = useMemo(() => new Set(matchingAll.map((l) => l.id)), [matchingAll]);
  const publicReviews = useMemo(
    () => (db.reviews || []).filter((r) => ownerListingIds.has(r.listingId) && r.status === 'PUBLISHED'),
    [db.reviews, ownerListingIds]
  );

  const isFollowing = (db.follows || []).some(
    (f) => f.userId === currentUser.id && f.targetType === 'OWNER' && f.targetSlug === slug
  );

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

  const availableRooms = db.rooms.filter(
    (r) => buildingIds.includes(r.buildingId) && r.status === 'AVAILABLE'
  ).length;
  const verifiedCount = matchingActive.filter((l) => l.verified).length;
  const avgRating =
    publicReviews.length > 0
      ? (publicReviews.reduce((s, r) => s + r.ratings.overall, 0) / publicReviews.length).toFixed(1)
      : null;

  const tabs: { key: OwnerStorefrontTab; label: string }[] = [
    { key: 'overview', label: tr('Tổng quan', 'Overview') },
    { key: 'buildings', label: tr(`Tòa nhà (${ownerBuildings.length})`, `Buildings (${ownerBuildings.length})`) },
    { key: 'rooms', label: tr(`Phòng đang mở (${matchingActive.length})`, `Listings (${matchingActive.length})`) },
    { key: 'map', label: tr('Khu vực / Bản đồ', 'Areas / Map') },
    { key: 'reviews', label: tr(`Đánh giá (${publicReviews.length})`, `Reviews (${publicReviews.length})`) },
    { key: 'policies', label: tr('Chính sách thuê', 'Policies') },
    { key: 'contact', label: tr('Liên hệ', 'Contact') },
  ];

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#007F64] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        {tr('Quay lại tìm thuê', 'Back to listings')}
      </button>

      {/* Public Storefront Header (strictly NO private revenue, debts, contracts, tenant PII) */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="w-16 h-16 rounded-2xl bg-[#E5F8F2] text-[#007F64] flex items-center justify-center shrink-0">
            <UserCheck className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[#007F64] inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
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
              {avgRating && (
                <span className="inline-flex items-center gap-1 font-bold text-[#0F172A]">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                  {avgRating}/5 ({publicReviews.length})
                </span>
              )}
            </div>
            <div className="pt-1 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => toggleFollow('OWNER', slug, sample.landlordName)}
                className={`h-9 px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  isFollowing ? 'border-[#00A982] bg-[#E5F8F2] text-[#007F64]' : 'border-[#E2E8F0] bg-white text-[#102A43]'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${isFollowing ? 'fill-current' : ''}`} />
                {isFollowing ? tr('Đang theo dõi', 'Following') : tr('Theo dõi chủ nhà', 'Follow host')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const first = matchingActive[0];
                  if (first) {
                    const cid = startListingChat(first.id, first.roomId);
                    if (cid) onNavigate?.(`/tin-nhan/${cid}`);
                  }
                }}
                className="h-9 px-3.5 rounded-xl bg-[#00A982] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                {tr('Nhắn tin chủ nhà', 'Message host')}
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-6 text-sm border-t md:border-t-0 md:border-l border-[#E2E8F0] pt-4 md:pt-0 md:pl-6">
          <div>
            <span className="text-[#64748B] block text-xs">{tr('Tòa nhà', 'Buildings')}</span>
            <strong className="tabular-nums text-[#0F172A] inline-flex items-center gap-1">
              <Building2 className="w-4 h-4 text-[#00A982]" />
              {ownerBuildings.length}
            </strong>
          </div>
          <div>
            <span className="text-[#64748B] block text-xs">{tr('Phòng trống', 'Available')}</span>
            <strong className="tabular-nums text-[#007F64]">{availableRooms}</strong>
          </div>
          <div>
            <span className="text-[#64748B] block text-xs">{tr('Tin đã xác thực', 'Verified')}</span>
            <strong className="tabular-nums text-[#007F64]">
              {verifiedCount}/{matchingActive.length}
            </strong>
          </div>
        </div>
      </div>

      {/* 7-Tab Storefront Navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[#E2E8F0] pb-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
              tab === t.key ? 'bg-[#102A43] text-white' : 'bg-white border border-[#E2E8F0] text-[#475569] hover:text-[#102A43]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <section className="space-y-4">
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 text-xs text-[#475569]">
            {tr(
              'Trang công khai chỉ hiển thị tòa nhà, phòng đang mở và đánh giá xác thực. Không bao giờ công khai doanh thu, hợp đồng, công nợ hoặc thông tin người thuê hiện tại.',
              'Public storefront shows only buildings, active units, and verified reviews. Revenue, contracts, debts, and tenant PII are strictly excluded.'
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {matchingActive.slice(0, 6).map((item) => (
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
      )}

      {tab === 'buildings' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {ownerBuildings.map((b) => {
            const avail = db.rooms.filter((r) => r.buildingId === b.id && r.status === 'AVAILABLE').length;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => onNavigate?.(`/toa-nha/${encodeURIComponent(b.slug)}`)}
                className="text-left rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden hover:border-[#00A982] transition cursor-pointer"
              >
                <img src={b.coverImage} alt={b.name} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="w-full h-40 object-cover bg-slate-100" />
                <div className="p-4 space-y-1">
                  <h3 className="font-bold text-sm text-[#0F172A]">{b.name}</h3>
                  <p className="text-xs text-[#64748B] flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#00A982]" />
                    {b.district}, {getCityLabel(b.city, lang)}
                  </p>
                  <p className="text-xs font-bold text-[#007F64] pt-1">
                    {avail} {tr('phòng trống', 'available')} • {b.floors} {tr('tầng', 'floors')}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {tab === 'rooms' && (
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
      )}

      {tab === 'map' && (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-3 text-sm">
          <h2 className="font-bold text-[#0F172A]">{tr('Các khu vực đang có phòng trống', 'Neighborhoods with active listings')}</h2>
          <div className="flex flex-wrap gap-2">
            {Array.from(new Set(ownerBuildings.map((b) => `${b.district}, ${getCityLabel(b.city, lang)}`))).map((area) => (
              <span key={area} className="rounded-xl bg-[#F5F7FA] border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-[#102A43]">
                {area}
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={() => onNavigate?.('/ban-do')}
            className="h-9 px-4 rounded-xl bg-[#00A982] text-white text-xs font-bold cursor-pointer"
          >
            {tr('Mở bản đồ toàn màn hình', 'Open interactive map')}
          </button>
        </div>
      )}

      {tab === 'reviews' && (
        <div className="space-y-3">
          {publicReviews.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center text-sm text-[#64748B]">
              {tr('Chưa có đánh giá xác thực công khai.', 'No public verified reviews yet.')}
            </div>
          ) : (
            publicReviews.map((r) => (
              <div key={r.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <strong className="text-[#0F172A]">{r.authorName}</strong>
                  <span className="font-bold text-amber-600">{r.ratings.overall}/5</span>
                </div>
                <p className="text-[#334155]">{r.comment}</p>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'policies' && (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-2 text-xs text-[#475569]">
          <h2 className="text-sm font-bold text-[#0F172A]">{tr('Chính sách thuê minh bạch', 'Transparent Rental Policies')}</h2>
          <p>• {tr('Tiền điện, nước, internet, gửi xe được liệt kê công khai ở từng phòng trước khi đặt lịch xem.', 'Utilities and fees are disclosed on each listing prior to viewing.')}</p>
          <p>• {tr('Không thu phí đặt lịch xem phòng trên NESTRA.', 'Zero booking fees to schedule a room viewing on NESTRA.')}</p>
          <p>• {tr('Chủ nhà có quyền trả lời đánh giá xác thực nhưng KHÔNG thể tự ẩn đánh giá tiêu cực.', 'Hosts may reply to verified reviews but cannot hide negative ratings.')}</p>
        </div>
      )}

      {tab === 'contact' && (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-3 text-sm">
          <h2 className="font-bold text-[#0F172A]">{tr('Liên hệ trực tiếp chủ nhà', 'Direct Host Contact')}</h2>
          <p className="text-xs text-[#475569]">{tr('Điện thoại công khai:', 'Public phone:')} <strong className="tabular-nums">{sample.landlordPhone}</strong></p>
          <div className="flex flex-wrap gap-2">
            <a href={`tel:${sample.landlordPhone.replace(/\s+/g, '')}`} className="h-9 px-4 rounded-xl bg-[#E5F8F2] text-[#007F64] text-xs font-bold inline-flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5" /> {tr('Gọi ngay', 'Call now')}
            </a>
            <button
              type="button"
              onClick={() => {
                const first = matchingActive[0];
                if (first) {
                  const cid = startListingChat(first.id, first.roomId);
                  if (cid) onNavigate?.(`/tin-nhan/${cid}`);
                }
              }}
              className="h-9 px-4 rounded-xl bg-[#102A43] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" /> {tr('Nhắn tin qua NESTRA Chat', 'Message on NESTRA Chat')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
