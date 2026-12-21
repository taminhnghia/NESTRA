import { useMemo, useState } from 'react';
import { Heart, ShieldAlert, Ban, Send, Calculator, Plus, X, Users } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import type { RoommatePostType } from '../types/v14';
import {
  blockRoommateProfile,
  createRoommateProfile,
  reportRoommateProfile,
  sendRoommateInvite,
  splitRoommateBills,
  toggleSaveRoommateProfile,
} from '../services/roommateService';
import { formatCurrencyLocalized } from '../i18n/content';
import { getCityLabel } from '../i18n/labels';
import { getVietnamDateString } from '../utils/vietnamTime';

const CITIES = ['TP. Hồ Chí Minh', 'Hà Nội', 'Đà Nẵng', 'Cần Thơ', 'Hải Phòng', 'Thừa Thiên Huế'];

export function RoommateMarketplacePage() {
  const { db, currentUser, commitDbState, showToast } = useAppStore();
  const { lang, tr } = useLanguage();

  const [tab, setTab] = useState<'ALL' | RoommatePostType>('ALL');
  const [cityFilter, setCityFilter] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  // Bill splitter state
  const [splitRent, setSplitRent] = useState(4_500_000);
  const [splitUtil, setSplitUtil] = useState(550_000);
  const [splitNet, setSplitNet] = useState(150_000);
  const [splitPark, setSplitPark] = useState(200_000);
  const [splitMembers, setSplitMembers] = useState(2);

  // Create profile state
  const [postType, setPostType] = useState<RoommatePostType>('SEEKING_CO_RENTER');
  const [city, setCity] = useState(CITIES[0]);
  const [district, setDistrict] = useState('');
  const [budget, setBudget] = useState(2_500_000);
  const [bio, setBio] = useState('');

  const profiles = useMemo(() => {
    return (db.roommateProfiles || []).filter((p) => {
      if (!p.active || p.blockedByUserIds.includes(currentUser.id)) return false;
      if (tab !== 'ALL' && p.type !== tab) return false;
      if (cityFilter && p.city !== cityFilter) return false;
      return true;
    });
  }, [db.roommateProfiles, currentUser.id, tab, cityFilter]);

  const billResult = splitRoommateBills(splitRent, splitUtil, splitNet, splitPark, splitMembers);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createRoommateProfile(db, currentUser, {
      type: postType,
      city,
      district,
      budgetPerPerson: budget,
      moveInDate: getVietnamDateString(new Date(Date.now() + 7 * 86_400_000).toISOString()),
      occupationLabel: 'Người thuê trên NESTRA',
      bio,
      lifestyle: {
        schedule: 'FLEXIBLE',
        cleanliness: 'VERY_TIDY',
        noise: 'QUIET',
        smoking: 'NO',
        pets: 'OK_WITH_PETS',
        guests: 'OCCASIONAL',
        cooking: 'SOMETIMES',
        workMode: 'OFFICE',
      },
      hideContactUntilAccepted: true,
    });
    if (!res.ok) {
      showToast(res.error, 'info');
      return;
    }
    commitDbState(res.nextState, tr('Đã đăng hồ sơ tìm bạn ở ghép.', 'Roommate profile published.'));
    setShowCreate(false);
    setBio('');
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43]">
            {tr('Tìm bạn ở ghép', 'Roommate Marketplace')}
          </h1>
          <p className="text-sm text-[#64748B] mt-1 max-w-2xl">
            {tr(
              'Kết nối người đang có phòng tìm thêm người share và người muốn cùng nhau đi thuê phòng mới. Thông tin liên hệ ẩn cho đến khi hai bên đồng ý.',
              'Match with people who already have a room or want to rent together. Contact details remain hidden until both accept.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="h-10 px-4 rounded-xl bg-[#00A982] hover:bg-[#007F64] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {tr('Đăng hồ sơ ở ghép', 'Post roommate profile')}
        </button>
      </div>

      {/* Filter Tabs + Bill Splitter */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'ALL', vi: 'Tất cả', en: 'All' },
                  { id: 'HAS_ROOM', vi: 'Đã có phòng', en: 'Has room' },
                  { id: 'SEEKING_CO_RENTER', vi: 'Tìm người cùng thuê', en: 'Seeking co-renter' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                    tab === t.id ? 'bg-[#102A43] text-white' : 'bg-white border border-[#E2E8F0] text-[#475569]'
                  }`}
                >
                  {lang === 'en' ? t.en : t.vi}
                </button>
              ))}
            </div>
            <select
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              className="h-9 px-3 rounded-xl border border-[#E2E8F0] bg-white text-xs font-medium"
            >
              <option value="">{tr('Tất cả thành phố', 'All cities')}</option>
              {CITIES.map((c) => <option key={c} value={c}>{getCityLabel(c, lang)}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {profiles.map((p) => {
              const saved = p.savedByUserIds.includes(currentUser.id);
              return (
                <article key={p.id} className="bg-white border border-[#E2E8F0] rounded-2xl p-4 flex flex-col gap-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded ${
                        p.type === 'HAS_ROOM' ? 'bg-[#E5F8F2] text-[#007F64]' : 'bg-sky-50 text-sky-700'
                      }`}>
                        {p.type === 'HAS_ROOM' ? tr('Đã có phòng', 'Has room') : tr('Tìm cùng thuê', 'Seeking co-renter')}
                      </span>
                      <h2 className="font-semibold text-[#102A43] text-sm mt-1">{p.displayName}</h2>
                      <div className="text-[11px] text-[#64748B]">
                        {p.district}, {getCityLabel(p.city, lang)}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-extrabold text-[#007F64] tabular-nums">
                        {formatCurrencyLocalized(p.budgetPerPerson, lang)}
                      </div>
                      <div className="text-[10px] text-[#64748B]">{tr('/người/tháng', '/person/mo')}</div>
                    </div>
                  </div>
                  <p className="text-xs text-[#475569] leading-relaxed">{p.bio}</p>
                  <div className="flex flex-wrap gap-1.5 text-[10px] text-[#334155]">
                    <span className="px-2 py-0.5 rounded bg-[#F5F7FA]">{p.lifestyle.schedule === 'EARLY_BIRD' ? tr('Ngủ sớm', 'Early bird') : p.lifestyle.schedule === 'NIGHT_OWL' ? tr('Thức khuya', 'Night owl') : tr('Linh hoạt', 'Flexible')}</span>
                    <span className="px-2 py-0.5 rounded bg-[#F5F7FA]">{p.lifestyle.cleanliness === 'VERY_TIDY' ? tr('Rất gọn gàng', 'Very tidy') : tr('Gọn vừa phải', 'Moderate tidy')}</span>
                    <span className="px-2 py-0.5 rounded bg-[#F5F7FA]">{p.lifestyle.smoking === 'NO' ? tr('Không hút thuốc', 'Non-smoker') : tr('Có hút thuốc', 'Smoker')}</span>
                  </div>
                  <div className="mt-auto pt-2.5 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const res = sendRoommateInvite(db, currentUser, p.id, '');
                        if (!res.ok) showToast(res.error, 'info');
                        else commitDbState(res.nextState, tr('Đã gửi lời mời kết nối.', 'Connection invite sent.'));
                      }}
                      className="h-8 px-3 rounded-lg bg-[#E5F8F2] text-[#007F64] hover:bg-[#00A982] hover:text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                      {tr('Kết nối', 'Connect')}
                    </button>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={tr('Lưu hồ sơ', 'Save profile')}
                        onClick={() => commitDbState(toggleSaveRoommateProfile(db, currentUser.id, p.id))}
                        className="p-1.5 rounded-lg hover:bg-[#F5F7FA] cursor-pointer"
                      >
                        <Heart className={`w-4 h-4 ${saved ? 'fill-[#FF6846] text-[#FF6846]' : 'text-[#64748B]'}`} />
                      </button>
                      <button
                        type="button"
                        aria-label={tr('Chặn hồ sơ', 'Block profile')}
                        onClick={() => commitDbState(blockRoommateProfile(db, currentUser.id, p.id), tr('Đã chặn hồ sơ.', 'Profile blocked.'))}
                        className="p-1.5 rounded-lg hover:bg-[#F5F7FA] text-[#64748B] cursor-pointer"
                      >
                        <Ban className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={tr('Báo cáo hồ sơ', 'Report profile')}
                        onClick={() => commitDbState(reportRoommateProfile(db, p.id), tr('Đã báo cáo để kiểm duyệt.', 'Profile reported.'))}
                        className="p-1.5 rounded-lg hover:bg-[#F5F7FA] text-[#64748B] cursor-pointer"
                      >
                        <ShieldAlert className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* Shared Bill Splitter Card */}
        <aside className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-3 lg:sticky lg:top-20">
          <h2 className="font-display text-base font-bold text-[#102A43] inline-flex items-center gap-2">
            <Calculator className="w-4 h-4 text-[#00A982]" />
            {tr('Chia chi phí phòng chung', 'Shared Bill Splitter')}
          </h2>
          <div className="space-y-2 text-xs">
            <label className="block space-y-1">
              <span className="text-[#64748B]">{tr('Tiền thuê phòng/tháng', 'Monthly rent')}</span>
              <input type="number" step={100000} value={splitRent} onChange={(e) => setSplitRent(Number(e.target.value))} className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] tabular-nums" />
            </label>
            <label className="block space-y-1">
              <span className="text-[#64748B]">{tr('Điện + nước + dịch vụ', 'Electricity, water & service')}</span>
              <input type="number" step={50000} value={splitUtil} onChange={(e) => setSplitUtil(Number(e.target.value))} className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] tabular-nums" />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[#64748B]">Internet</span>
                <input type="number" step={10000} value={splitNet} onChange={(e) => setSplitNet(Number(e.target.value))} className="w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0] tabular-nums" />
              </label>
              <label className="space-y-1">
                <span className="text-[#64748B]">{tr('Gửi xe tổng', 'Total parking')}</span>
                <input type="number" step={50000} value={splitPark} onChange={(e) => setSplitPark(Number(e.target.value))} className="w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0] tabular-nums" />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-[#64748B] inline-flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {tr('Số người chia', 'Members')}</span>
              <input type="number" min={1} max={10} value={splitMembers} onChange={(e) => setSplitMembers(Math.max(1, Number(e.target.value)))} className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] tabular-nums" />
            </label>
          </div>
          <div className="p-3.5 rounded-xl bg-[#E5F8F2] border border-[#00A982]/25 space-y-1">
            <div className="text-xs text-[#007F64]">{tr('Mỗi người đóng dự kiến', 'Estimated per person')}</div>
            <div className="text-xl font-extrabold text-[#102A43] tabular-nums">
              {formatCurrencyLocalized(billResult.perPerson, lang)}
            </div>
            <div className="text-[11px] text-[#475569] tabular-nums">
              {tr('Tổng cộng', 'Grand total')}: {formatCurrencyLocalized(billResult.grandTotal, lang)}
            </div>
          </div>
        </aside>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 bg-[#102A43]/60 flex items-center justify-center p-4" onClick={() => setShowCreate(false)}>
          <form onSubmit={handleCreate} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white rounded-2xl p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#102A43]">{tr('Đăng hồ sơ ở ghép', 'Post roommate profile')}</h2>
              <button type="button" onClick={() => setShowCreate(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <select value={postType} onChange={(e) => setPostType(e.target.value as RoommatePostType)} className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0]">
              <option value="HAS_ROOM">{tr('Tôi đã có phòng, tìm bạn ở ghép', 'I have a room, seeking a roommate')}</option>
              <option value="SEEKING_CO_RENTER">{tr('Tôi tìm bạn để cùng thuê phòng mới', 'Seeking co-renter for a new place')}</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <select value={city} onChange={(e) => setCity(e.target.value)} className="w-full h-10 px-2.5 rounded-xl border border-[#E2E8F0]">
                {CITIES.map((c) => <option key={c} value={c}>{getCityLabel(c, lang)}</option>)}
              </select>
              <input value={district} onChange={(e) => setDistrict(e.target.value)} placeholder={tr('Quận / Khu vực', 'District')} className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0]" />
            </div>
            <input type="number" step={100000} value={budget} onChange={(e) => setBudget(Number(e.target.value))} placeholder={tr('Ngân sách/người (VND)', 'Budget/person (VND)')} className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] tabular-nums" />
            <textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} placeholder={tr('Giới thiệu thói quen sinh hoạt & mong muốn...', 'Share your lifestyle preferences...')} className="w-full p-3 rounded-xl border border-[#E2E8F0]" />
            <button type="submit" className="w-full h-10 rounded-xl bg-[#00A982] text-white font-semibold cursor-pointer">
              {tr('Đăng hồ sơ', 'Publish profile')}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
