import { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Factory,
  GraduationCap,
  MapPin,
  Plus,
  Users,
} from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import type { HousingAudienceSegment } from '../types/domain';
import { createCorporateHousingRequest } from '../services/groupRentalService';
import { formatVND } from '../utils/format';
import { isDemoModeAllowed } from '../config/runtimeConfig';

interface HousingHubPageProps {
  segment: HousingAudienceSegment;
  onNavigate: (path: string) => void;
  onSelectListing: (slug: string) => void;
}

export default function HousingHubPage({
  segment,
  onNavigate,
  onSelectListing,
}: HousingHubPageProps) {
  const { db, currentUser, marketplaceListings, landmarks, commitDbState } = useAppStore();
  const { lang } = useLanguage();
  const isVi = lang === 'vi';

  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState(currentUser.fullName);
  const [city, setCity] = useState('TP. Hồ Chí Minh');
  const [roomsNeeded, setRoomsNeeded] = useState(4);
  const [peopleCount, setPeopleCount] = useState(8);
  const [budgetPerRoomMax, setBudgetPerRoomMax] = useState(4500000);
  const [leaseTermMonths, setLeaseTermMonths] = useState(6);
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const segmentLandmarks = useMemo(() => {
    if (segment === 'STUDENT') return landmarks.filter((l) => l.category === 'UNIVERSITY');
    if (segment === 'WORKER') return landmarks.filter((l) => l.category === 'INDUSTRIAL_PARK');
    return landmarks.filter((l) => l.category === 'OFFICE' || l.category === 'INDUSTRIAL_PARK');
  }, [landmarks, segment]);

  const matchingListings = useMemo(() => {
    if (segment === 'STUDENT') {
      return [...marketplaceListings]
        .filter((l) => l.price <= 5500000 || l.category === 'o-ghep' || l.category === 'phong-tro')
        .sort((a, b) => a.price - b.price)
        .slice(0, 8);
    }
    if (segment === 'WORKER') {
      return [...marketplaceListings]
        .filter((l) => l.price <= 4500000)
        .sort((a, b) => a.price - b.price)
        .slice(0, 8);
    }
    return [...marketplaceListings]
      .filter((l) => l.room.maxOccupants >= 2)
      .slice(0, 8);
  }, [marketplaceListings, segment]);

  const corporateRequests = db.corporateInquiries || [];

  const handleSubmitCorporate = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const res = createCorporateHousingRequest(db, currentUser.id, {
      companyName,
      contactName,
      contactPhoneMasked: currentUser.phone ? `${currentUser.phone.slice(0, 3)}****${currentUser.phone.slice(-3)}` : '090****000',
      city,
      roomsNeeded,
      peopleCount,
      budgetPerRoomMax,
      totalMonthlyBudgetMax: roomsNeeded * budgetPerRoomMax,
      startDate: new Date().toISOString().slice(0, 10),
      leaseTermMonths,
      requirements: ['Wi-Fi', 'Bãi giữ xe', 'Hóa đơn rõ ràng'],
      note,
    });
    if (!res.ok) {
      setFormError(res.error);
      return;
    }
    commitDbState(
      res.nextState,
      isVi ? 'Đã lưu yêu cầu nhà ở doanh nghiệp (dữ liệu cục bộ Beta).' : 'Saved corporate housing request (local Beta).'
    );
    setCompanyName('');
    setNote('');
  };

  const meta = {
    STUDENT: {
      icon: GraduationCap,
      titleVi: 'Phòng trọ sinh viên & gần trường',
      titleEn: 'Student & Campus Housing',
      descVi: 'Tổng hợp phòng trọ giá hợp lý, ở ghép và gợi ý gần các trường đại học đã có trong hệ thống.',
      descEn: 'Budget-friendly rooms, shared living, and verified campus landmarks already in NESTRA.',
    },
    WORKER: {
      icon: Factory,
      titleVi: 'Nhà ở công nhân & khu công nghiệp',
      titleEn: 'Worker & Industrial Park Housing',
      descVi: 'Các lựa chọn chi phí thấp, minh bạch điện nước gần khu công nghiệp và khu chế xuất.',
      descEn: 'Affordable rooms with transparent utility pricing near industrial parks.',
    },
    CORPORATE: {
      icon: Building2,
      titleVi: 'Nhà ở doanh nghiệp & đội ngũ dự án',
      titleEn: 'Corporate & Project Team Housing',
      descVi: 'Gửi yêu cầu thuê nhiều phòng cùng lúc, theo dõi ngân sách và báo giá sức chứa (Beta cục bộ).',
      descEn: 'Submit multi-room corporate requests and validate capacity/budget quotes (local Beta).',
    },
  }[segment];

  const Icon = meta.icon;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-8">
      <div className="rounded-2xl bg-[#102A43] text-white p-6 md:p-8">
        <div className="flex flex-wrap items-center gap-3 mb-3">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#00A982]/20 text-[#5FE3C3] px-3 py-1 text-xs font-medium">
            <Icon className="h-4 w-4" />
            {isDemoModeAllowed()
              ? isVi ? 'Dữ liệu minh họa Beta' : 'Beta Demo Data'
              : isVi ? 'NESTRA Official' : 'NESTRA Official'}
          </span>
        </div>
        <h1 className="text-2xl md:text-3xl font-bold mb-2">
          {isVi ? meta.titleVi : meta.titleEn}
        </h1>
        <p className="text-slate-300 text-sm md:text-base max-w-3xl">
          {isVi ? meta.descVi : meta.descEn}
        </p>

        <div className="mt-5 flex flex-wrap gap-2">
          {[
            { key: 'STUDENT', path: '/phong-tro-sinh-vien', label: isVi ? 'Sinh viên' : 'Students' },
            { key: 'WORKER', path: '/nha-o-cong-nhan', label: isVi ? 'Công nhân' : 'Workers' },
            { key: 'CORPORATE', path: '/nha-o-doanh-nghiep', label: isVi ? 'Doanh nghiệp' : 'Corporate' },
            { key: 'GROUP', path: '/nhom-tim-nha', label: isVi ? 'Nhóm tìm nhà' : 'NESTRA Group' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => onNavigate(tab.path)}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                tab.key === segment
                  ? 'bg-[#00A982] text-white'
                  : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {segmentLandmarks.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-[#102A43]">
            {isVi ? 'Mốc địa điểm sẵn có trong hệ thống' : 'Verified landmarks in system'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {segmentLandmarks.slice(0, 6).map((lm) => (
              <div
                key={lm.id}
                className="rounded-xl border border-[#E2E8F0] bg-white p-4 flex items-start gap-3"
              >
                <MapPin className="h-5 w-5 text-[#00A982] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="font-medium text-sm text-[#0F172A] truncate">{lm.name}</div>
                  <div className="text-xs text-[#64748B]">{lm.city}{lm.district ? ` · ${lm.district}` : ''}</div>
                  <div className="text-[11px] text-[#64748B] mt-1">
                    {lm.isDemo
                      ? isVi ? 'Tọa độ minh họa' : 'Demo approximate'
                      : isVi ? 'Đã xác minh' : 'Verified'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {segment === 'CORPORATE' && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleSubmitCorporate}
            className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4"
          >
            <h2 className="text-lg font-semibold text-[#102A43] flex items-center gap-2">
              <Plus className="h-5 w-5 text-[#00A982]" />
              {isVi ? 'Gửi yêu cầu nhà ở nhiều phòng' : 'Submit multi-room corporate request'}
            </h2>
            {formError && (
              <div className="rounded-lg bg-red-50 text-red-700 px-3 py-2 text-xs">{formError}</div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="text-xs text-[#64748B] space-y-1">
                <span>{isVi ? 'Tên công ty / đơn vị' : 'Company name'}</span>
                <input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A]"
                  placeholder={isVi ? 'VD: Công ty ABC' : 'e.g. ABC Tech'}
                />
              </label>
              <label className="text-xs text-[#64748B] space-y-1">
                <span>{isVi ? 'Người liên hệ' : 'Contact name'}</span>
                <input
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A]"
                />
              </label>
              <label className="text-xs text-[#64748B] space-y-1">
                <span>{isVi ? 'Thành phố' : 'City'}</span>
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A]"
                />
              </label>
              <label className="text-xs text-[#64748B] space-y-1">
                <span>{isVi ? 'Số tháng thuê dự kiến' : 'Lease term (months)'}</span>
                <input
                  type="number"
                  min={1}
                  value={leaseTermMonths}
                  onChange={(e) => setLeaseTermMonths(Number(e.target.value) || 1)}
                  className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A]"
                />
              </label>
              <label className="text-xs text-[#64748B] space-y-1">
                <span>{isVi ? 'Số phòng cần' : 'Rooms needed'}</span>
                <input
                  type="number"
                  min={1}
                  value={roomsNeeded}
                  onChange={(e) => setRoomsNeeded(Number(e.target.value) || 1)}
                  className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A]"
                />
              </label>
              <label className="text-xs text-[#64748B] space-y-1">
                <span>{isVi ? 'Số nhân sự' : 'Headcount'}</span>
                <input
                  type="number"
                  min={1}
                  value={peopleCount}
                  onChange={(e) => setPeopleCount(Number(e.target.value) || 1)}
                  className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A]"
                />
              </label>
            </div>
            <label className="block text-xs text-[#64748B] space-y-1">
              <span>{isVi ? 'Ngân sách tối đa mỗi phòng (VND/tháng)' : 'Max budget per room (VND/mo)'}</span>
              <input
                type="number"
                min={500000}
                step={100000}
                value={budgetPerRoomMax}
                onChange={(e) => setBudgetPerRoomMax(Number(e.target.value) || 0)}
                className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A]"
              />
            </label>
            <label className="block text-xs text-[#64748B] space-y-1">
              <span>{isVi ? 'Ghi chú thêm' : 'Notes'}</span>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A]"
              />
            </label>
            <div className="rounded-lg bg-[#F5F7FA] px-3 py-2 text-xs text-[#64748B]">
              {isVi
                ? `Tổng ngân sách dự kiến: ${formatVND(roomsNeeded * budgetPerRoomMax)}/tháng. Lưu cục bộ ở chế độ Beta.`
                : `Estimated max total: ${formatVND(roomsNeeded * budgetPerRoomMax)}/mo. Saved locally in Beta mode.`}
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-[#00A982] hover:bg-[#007F64] text-white font-semibold py-2.5 text-sm transition"
            >
              {isVi ? 'Lưu yêu cầu báo giá' : 'Save quote request'}
            </button>
          </form>

          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-[#102A43] flex items-center gap-2">
              <Users className="h-5 w-5 text-[#00A982]" />
              {isVi ? `Yêu cầu đang mở (${corporateRequests.length})` : `Open requests (${corporateRequests.length})`}
            </h2>
            {corporateRequests.map((req) => (
              <div
                key={req.id}
                className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[#0F172A] text-sm">{req.companyName}</div>
                    <div className="text-xs text-[#64748B]">
                      {req.city} · {req.roomsNeeded} {isVi ? 'phòng' : 'rooms'} · {req.peopleCount} {isVi ? 'người' : 'people'}
                    </div>
                  </div>
                  <span className="rounded-md bg-[#E5F8F2] text-[#007F64] px-2 py-0.5 text-[11px] font-medium">
                    {req.status}
                  </span>
                </div>
                <div className="text-xs text-[#0F172A]">
                  {isVi ? 'Ngân sách tối đa:' : 'Max budget:'}{' '}
                  <strong>{formatVND(req.totalMonthlyBudgetMax)}</strong>/{isVi ? 'tháng' : 'mo'} ({formatVND(req.budgetPerRoomMax)}/{isVi ? 'phòng' : 'room'})
                </div>
                {req.note && <p className="text-xs text-[#64748B]">{req.note}</p>}
                {req.isDemo && (
                  <div className="text-[11px] text-[#64748B] flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#00A982]" />
                    {isVi ? 'Bản ghi mẫu cục bộ Beta' : 'Local Beta sample record'}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#102A43]">
          {isVi ? 'Gợi ý phòng phù hợp đang đăng' : 'Matching published listings'}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {matchingListings.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => onSelectListing(l.slug)}
              className="text-left rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden hover:border-[#00A982] transition"
            >
              <img
                src={l.images[0]}
                alt={l.title}
                className="h-36 w-full object-cover"
                loading="lazy"
              />
              <div className="p-3.5 space-y-1">
                <div className="font-semibold text-sm text-[#0F172A] line-clamp-1">{l.title}</div>
                <div className="text-xs text-[#64748B]">{l.district} · {l.area}m²</div>
                <div className="font-bold text-sm text-[#007F64]">
                  {formatVND(l.price)}/{isVi ? 'tháng' : 'mo'}
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
