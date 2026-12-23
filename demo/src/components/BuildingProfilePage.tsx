import { useMemo, useState } from 'react';
import { ArrowLeft, Building2, Grid3x3, Layers, List, MapPin, Scale } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import { getCityLabel, getRoomStatusLabel } from '../i18n/labels';
import { formatMonthlyRentLocalized } from '../i18n/content';
import { ListingCard } from './ListingCard';
import type { AvailabilityWindowFilter, MarketplaceListingView, Room } from '../types/domain';
import type { RentalListing } from '../types/rental';
import {
  buildBuildingAvailabilityCalendar,
  compareFlexibleRentalOptions,
  filterCalendarEntries,
  getFlexibleOptionsForRoom,
} from '../services/flexibleRentalService';
import { formatVND } from '../utils/format';

const ROOM_STATUS_BADGE: Record<string, string> = {
  AVAILABLE: 'bg-emerald-100 text-emerald-800',
  AVAILABLE_SOON: 'bg-blue-100 text-blue-800',
  RESERVED: 'bg-amber-100 text-amber-800',
  OCCUPIED: 'bg-slate-200 text-slate-700',
  MAINTENANCE: 'bg-orange-100 text-orange-800',
  INACTIVE: 'bg-slate-100 text-slate-400',
};

export function BuildingProfilePage({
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
  const { db, marketplaceListings, toggleSaveListing, toggleCompareListing } = useAppStore();
  const building = db.buildings.find((b) => b.slug === slug);

  const [viewMode, setViewMode] = useState<'floorplan' | 'grid' | 'list'>('floorplan');
  const [selectedFloor, setSelectedFloor] = useState<number | 'ALL'>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [compareRoomIds, setCompareRoomIds] = useState<string[]>([]);
  const [availabilityWindow, setAvailabilityWindow] = useState<AvailabilityWindowFilter>('ALL');

  const buildingRooms = useMemo(
    () => (building ? db.rooms.filter((r) => r.buildingId === building.id) : []),
    [db.rooms, building]
  );

  const floors = useMemo(
    () => Array.from(new Set(buildingRooms.map((r) => r.floor))).sort((a, b) => a - b),
    [buildingRooms]
  );

  const filteredRooms = useMemo(
    () =>
      buildingRooms.filter((r) => {
        if (selectedFloor !== 'ALL' && r.floor !== selectedFloor) return false;
        if (selectedStatus !== 'ALL' && r.status !== selectedStatus) return false;
        return true;
      }),
    [buildingRooms, selectedFloor, selectedStatus]
  );

  const calendarEntries = useMemo(
    () => (building ? buildBuildingAvailabilityCalendar(db, building.id) : []),
    [db, building]
  );
  const filteredCalendar = useMemo(
    () => filterCalendarEntries(calendarEntries, availabilityWindow),
    [calendarEntries, availabilityWindow]
  );
  const sampleFlexibleComparisons = useMemo(() => {
    const firstRoom = buildingRooms[0];
    if (!firstRoom) return [];
    const opts = getFlexibleOptionsForRoom(db, firstRoom.id);
    return compareFlexibleRentalOptions(opts, 450000);
  }, [db, buildingRooms]);

  const linkedListings = useMemo(
    () => (building ? marketplaceListings.filter((l) => l.buildingId === building.id) : []),
    [building, marketplaceListings]
  );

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

  const availableCount = buildingRooms.filter((r) => r.status === 'AVAILABLE').length;
  const openRoomListing = (room: Room) => {
    const lu = db.listingUnits.find((u) => u.roomId === room.id);
    const lst = lu ? marketplaceListings.find((l) => l.id === lu.listingId) : undefined;
    if (lst) onSelectListing(lst);
  };

  const toggleCompareRoom = (roomId: string) => {
    setCompareRoomIds((prev) =>
      prev.includes(roomId) ? prev.filter((id) => id !== roomId) : [...prev, roomId].slice(0, 4)
    );
  };

  const comparedRooms = buildingRooms.filter((r) => compareRoomIds.includes(r.id));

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

      {/* Building Header */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
        <div className="md:col-span-5 aspect-[4/3] md:aspect-auto bg-[#EDF2F7]">
          <img src={building.coverImage} alt={building.name} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
        </div>
        <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-3">
          <div className="text-xs font-medium text-[#007F64] flex items-center gap-1.5">
            <Building2 className="w-4 h-4" />
            {tr('Tòa nhà vận hành trên NESTRA (chế độ công khai)', 'Building on NESTRA (public view)')}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">{building.name}</h1>
          <p className="text-sm text-[#475569] flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-[#00A982] shrink-0" />
            {building.address}, {getCityLabel(building.city, lang)}
          </p>
          <p className="text-[11px] text-[#64748B]">
            {tr(
              'Vì quyền riêng tư, trang công khai chỉ hiển thị mã phòng và trạng thái trống — KHÔNG công khai tên người thuê, lịch sinh hoạt, mã cửa hay camera nội bộ.',
              'For privacy, only room codes and public availability are shown — tenant names, schedules, door codes, and cameras are never exposed.'
            )}
          </p>
          <div className="pt-2 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <div>
              <span className="text-[#64748B] block text-xs">{tr('Tổng số phòng', 'Total units')}</span>
              <strong className="tabular-nums text-[#0F172A]">{buildingRooms.length}</strong>
            </div>
            <div>
              <span className="text-[#64748B] block text-xs">{tr('Đang trống', 'Available')}</span>
              <strong className="tabular-nums text-[#007F64]">{availableCount}</strong>
            </div>
            <div>
              <span className="text-[#64748B] block text-xs">{tr('Sắp trống', 'Available soon')}</span>
              <strong className="tabular-nums text-blue-700">{buildingRooms.filter((r) => r.status === 'AVAILABLE_SOON').length}</strong>
            </div>
            <div>
              <span className="text-[#64748B] block text-xs">{tr('Đã đặt / Giữ', 'Reserved')}</span>
              <strong className="tabular-nums text-amber-700">{buildingRooms.filter((r) => r.status === 'RESERVED').length}</strong>
            </div>
            <div>
              <span className="text-[#64748B] block text-xs">{tr('Đang thuê', 'Occupied')}</span>
              <strong className="tabular-nums text-slate-700">{buildingRooms.filter((r) => r.status === 'OCCUPIED').length}</strong>
            </div>
            <div>
              <span className="text-[#64748B] block text-xs">{tr('Bảo trì', 'Maintenance')}</span>
              <strong className="tabular-nums text-orange-700">{buildingRooms.filter((r) => r.status === 'MAINTENANCE').length}</strong>
            </div>
            <div>
              <span className="text-[#64748B] block text-xs">{tr('Tạm ngừng', 'Inactive')}</span>
              <strong className="tabular-nums text-slate-500">{buildingRooms.filter((r) => r.status === 'INACTIVE').length}</strong>
            </div>
            <div>
              <span className="text-[#64748B] block text-xs">{tr('Số tầng', 'Floors')}</span>
              <strong className="tabular-nums text-[#0F172A]">{building.floors}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Floor → Room Type → Room → Bed Matrix */}
      <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F172A]">
              {tr('Sơ đồ tầng & danh sách phòng trong tòa nhà', 'Floorplan & Unit Matrix')}
            </h2>
            <p className="text-xs text-[#64748B]">
              {tr('Chọn tầng, lọc 6 trạng thái phòng và so sánh nhanh các phòng cùng tòa nhà.', 'Filter by floor or status and compare units inside this building.')}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {([
              ['floorplan', Layers, tr('Sơ đồ tầng', 'Floors')],
              ['grid', Grid3x3, tr('Lưới', 'Grid')],
              ['list', List, tr('Danh sách', 'List')],
            ] as const).map(([mode, Icon, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                  viewMode === mode ? 'border-[#102A43] bg-[#102A43] text-white' : 'border-[#E2E8F0] bg-white text-[#475569]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <button
            type="button"
            onClick={() => setSelectedFloor('ALL')}
            className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${selectedFloor === 'ALL' ? 'bg-[#00A982] text-white' : 'bg-slate-100 text-slate-600'}`}
          >
            {tr('Tất cả tầng', 'All floors')}
          </button>
          {floors.map((fl) => (
            <button
              key={fl}
              type="button"
              onClick={() => setSelectedFloor(fl)}
              className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${selectedFloor === fl ? 'bg-[#00A982] text-white' : 'bg-slate-100 text-slate-600'}`}
            >
              {tr(`Tầng ${fl}`, `Floor ${fl}`)}
            </button>
          ))}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="ml-auto rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-xs"
          >
            <option value="ALL">{tr('Tất cả 6 trạng thái', 'All 6 statuses')}</option>
            {(['AVAILABLE', 'AVAILABLE_SOON', 'RESERVED', 'OCCUPIED', 'MAINTENANCE', 'INACTIVE'] as const).map((s) => (
              <option key={s} value={s}>{getRoomStatusLabel(s, lang)}</option>
            ))}
          </select>
        </div>

        {viewMode === 'floorplan' && (
          <div className="space-y-4">
            {floors
              .filter((fl) => selectedFloor === 'ALL' || fl === selectedFloor)
              .map((fl) => {
                const roomsOnFloor = filteredRooms.filter((r) => r.floor === fl);
                if (roomsOnFloor.length === 0) return null;
                return (
                  <div key={fl} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2">
                    <div className="text-xs font-extrabold text-[#102A43]">{tr(`Tầng ${fl}`, `Floor ${fl}`)}</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
                      {roomsOnFloor.map((r) => {
                        const beds = (db.beds || []).filter((b) => b.roomId === r.id);
                        const isCmp = compareRoomIds.includes(r.id);
                        return (
                          <div key={r.id} className="rounded-xl border border-[#E2E8F0] bg-white p-3 space-y-1.5 text-xs">
                            <div className="flex items-center justify-between gap-1">
                              <strong className="text-[#0F172A]">{r.code}</strong>
                              <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${ROOM_STATUS_BADGE[r.status] || 'bg-slate-100'}`}>
                                {getRoomStatusLabel(r.status, lang)}
                              </span>
                            </div>
                            <p className="text-[#475569] tabular-nums">
                              {r.area} m² • <strong>{formatMonthlyRentLocalized(r.baseRent, lang)}</strong>
                            </p>
                            {beds.length > 0 && (
                              <div className="flex flex-wrap gap-1 pt-0.5">
                                {beds.map((b) => (
                                  <span key={b.id} className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${b.status === 'AVAILABLE' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                                    {b.code}
                                  </span>
                                ))}
                              </div>
                            )}
                            <div className="flex gap-1.5 pt-1">
                              <button type="button" onClick={() => openRoomListing(r)} className="flex-1 rounded-lg bg-[#E5F8F2] py-1 text-[10px] font-bold text-[#007F64] cursor-pointer">
                                {tr('Xem phòng', 'View')}
                              </button>
                              <button type="button" onClick={() => toggleCompareRoom(r.id)} className={`rounded-lg border px-2 py-1 text-[10px] font-bold cursor-pointer ${isCmp ? 'border-[#00A982] bg-[#00A982] text-white' : 'border-[#E2E8F0] text-slate-600'}`}>
                                <Scale className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
          </div>
        )}

        {viewMode === 'grid' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {filteredRooms.map((r) => (
              <div key={r.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-1">
                <div className="flex justify-between">
                  <strong>{r.code}</strong>
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${ROOM_STATUS_BADGE[r.status] || ''}`}>{getRoomStatusLabel(r.status, lang)}</span>
                </div>
                <p className="text-[#475569]">{tr(`Tầng ${r.floor}`, `Fl ${r.floor}`)} • {r.area} m²</p>
                <p className="font-bold text-[#007F64]">{formatMonthlyRentLocalized(r.baseRent, lang)}</p>
              </div>
            ))}
          </div>
        )}

        {viewMode === 'list' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                  <th className="py-2 pr-3">{tr('Mã phòng', 'Unit')}</th>
                  <th className="py-2 pr-3">{tr('Tầng', 'Floor')}</th>
                  <th className="py-2 pr-3">{tr('Diện tích', 'Area')}</th>
                  <th className="py-2 pr-3">{tr('Giá thuê', 'Rent')}</th>
                  <th className="py-2">{tr('Trạng thái', 'Status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {filteredRooms.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 pr-3 font-bold text-[#0F172A]">{r.code}</td>
                    <td className="py-2 pr-3">{r.floor}</td>
                    <td className="py-2 pr-3">{r.area} m²</td>
                    <td className="py-2 pr-3 font-semibold text-[#007F64] tabular-nums">{formatMonthlyRentLocalized(r.baseRent, lang)}</td>
                    <td className="py-2"><span className={`rounded px-2 py-0.5 text-[10px] font-bold ${ROOM_STATUS_BADGE[r.status] || ''}`}>{getRoomStatusLabel(r.status, lang)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {comparedRooms.length >= 2 && (
          <div className="rounded-xl border border-[#00A982]/40 bg-[#E5F8F2]/60 p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <strong className="text-[#007F64]">{tr(`So sánh nhanh ${comparedRooms.length} phòng trong tòa nhà`, `Comparing ${comparedRooms.length} units in this building`)}</strong>
              <button type="button" onClick={() => setCompareRoomIds([])} className="text-[11px] font-bold text-slate-600 cursor-pointer">{tr('Xóa so sánh', 'Clear')}</button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {comparedRooms.map((r) => (
                <div key={r.id} className="rounded-lg bg-white p-2.5 border border-[#E2E8F0]">
                  <p className="font-bold text-[#0F172A]">{r.code} ({tr(`T${r.floor}`, `F${r.floor}`)})</p>
                  <p>{r.area} m² • {formatMonthlyRentLocalized(r.baseRent, lang)}</p>
                  <p className="text-[10px] text-[#64748B]">{getRoomStatusLabel(r.status, lang)}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* V2.4 Privacy-Safe Availability Calendar & Flexible Rental Options */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[#0F172A]">
              {tr('Lịch trống phòng (Ẩn danh tính)', 'Availability Calendar (Privacy-Safe)')}
            </h2>
            <span className="text-[11px] text-[#64748B]">
              {tr('Không lộ tên người thuê cũ', 'No tenant PII exposed')}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {(
              [
                ['ALL', tr('Tất cả', 'All')],
                ['NOW', tr('Trống ngay', 'Now')],
                ['WITHIN_7D', tr('7 ngày', '7 days')],
                ['WITHIN_15D', tr('15 ngày', '15 days')],
                ['WITHIN_30D', tr('30 ngày', '30 days')],
                ['UNKNOWN_DATE', tr('Chưa rõ ngày', 'TBD')],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setAvailabilityWindow(key)}
                className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer ${
                  availabilityWindow === key
                    ? 'bg-[#00A982] text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
            {filteredCalendar.slice(0, 9).map((e) => (
              <div key={e.roomId} className="rounded-lg border border-[#E2E8F0] p-2.5 space-y-0.5">
                <div className="font-bold text-[#0F172A]">{e.roomCode}</div>
                <div className="text-[10px] text-[#007F64] font-semibold">{e.status}</div>
                <div className="text-[10px] text-[#64748B]">
                  {e.availableFromDate || tr('Trống ngay / chờ cập nhật', 'Now / pending')}
                </div>
              </div>
            ))}
            {filteredCalendar.length === 0 && (
              <p className="col-span-full text-xs text-[#64748B] py-3">
                {tr('Không có phòng phù hợp mốc thời gian này.', 'No units match this availability window.')}
              </p>
            )}
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-3">
          <h2 className="font-display text-base font-bold text-[#0F172A]">
            {tr('Gói thuê linh hoạt (tham khảo)', 'Flexible Rental Options (Sample)')}
          </h2>
          <p className="text-[11px] text-[#64748B]">
            {tr('So sánh tổng chi phí kỳ hạn và mức trung bình tháng — không phải đặt phòng theo giờ kiểu khách sạn.', 'Compares term totals and effective monthly averages (residential stays, not hourly OTA).')}
          </p>
          <div className="space-y-2 text-xs">
            {sampleFlexibleComparisons.map((c) => (
              <div
                key={c.option.id}
                className="rounded-xl border border-[#E2E8F0] p-3 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <div className="font-semibold text-[#0F172A]">
                    {lang === 'en' ? c.option.labelEn : c.option.labelVi}
                  </div>
                  <div className="text-[10px] text-[#64748B]">
                    {lang === 'en' ? c.option.cancellationPolicyEn : c.option.cancellationPolicyVi}
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="font-bold text-[#007F64]">{formatVND(c.monthlyRent)}/{tr('tháng', 'mo')}</div>
                  <div className="text-[10px] text-[#64748B]">
                    {tr('Vào ở:', 'Move-in:')} {formatVND(c.moveInCash)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-[#0F172A]">
            {tr(`Tin đăng đang mở tại tòa nhà (${linkedListings.length})`, `Active listings in this building (${linkedListings.length})`)}
          </h2>
          {onNavigate && (
            <button type="button" onClick={() => onNavigate('/ban-do')} className="text-xs font-bold text-[#007F64] cursor-pointer">
              {tr('Xem trên bản đồ →', 'View on map →')}
            </button>
          )}
        </div>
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
