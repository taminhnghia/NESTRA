import { useMemo, useState } from 'react';
import {
  Heart,
  ShieldAlert,
  Ban,
  Send,
  Calculator,
  Plus,
  X,
  Users,
  CheckCircle2,
  XCircle,
  PauseCircle,
  PlayCircle,
  Undo2,
} from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import type { RoommatePostType } from '../types/v14';
import type { BillSplitMode } from '../types/v15';
import {
  blockRoommateProfile,
  calculateBillSplitV15,
  cancelRoommateConnection,
  createRoommateProfile,
  reportRoommateProfile,
  respondRoommateInvite,
  sendRoommateInvite,
  toggleRoommateProfileActive,
  toggleSaveRoommateProfile,
  unblockRoommateProfile,
  withdrawRoommateInvite,
} from '../services/roommateService';
import { formatCurrencyLocalized } from '../i18n/content';
import { getCityLabel } from '../i18n/labels';
import { getVietnamDateString } from '../utils/vietnamTime';

const CITIES = ['TP. Hồ Chí Minh', 'Hà Nội', 'Đà Nẵng', 'Cần Thơ', 'Hải Phòng', 'Thừa Thiên Huế'];

const LIFESTYLE_TAG_LABELS: Record<string, { vi: string; en: string }> = {
  EARLY_BIRD: { vi: 'Ngủ sớm', en: 'Early bird' },
  NIGHT_OWL: { vi: 'Thức khuya', en: 'Night owl' },
  FLEXIBLE: { vi: 'Linh hoạt', en: 'Flexible' },
  VERY_TIDY: { vi: 'Rất gọn gàng', en: 'Very tidy' },
  MODERATE_TIDY: { vi: 'Gọn gàng', en: 'Tidy' },
  RELAXED: { vi: 'Thoải mái', en: 'Relaxed' },
  QUIET: { vi: 'Yên tĩnh', en: 'Quiet' },
  MODERATE: { vi: 'Vừa phải', en: 'Moderate' },
  LIVELY: { vi: 'Sôi nổi', en: 'Lively' },
  OK_WITH_PETS: { vi: 'Thích thú cưng', en: 'Pet OK' },
  NO: { vi: 'Không thú cưng', en: 'No pets' },
  HAS_PET: { vi: 'Có thú cưng', en: 'Has pet' },
  OFFICE: { vi: 'Đi làm VP', en: 'Office' },
  WFH: { vi: 'Làm tại nhà', en: 'WFH' },
  HYBRID: { vi: 'Hybrid', en: 'Hybrid' },
  STUDENT: { vi: 'Sinh viên', en: 'Student' },
};

type RoommateTab =
  | 'DISCOVER'
  | 'MINE'
  | 'SAVED'
  | 'INVITES_SENT'
  | 'INVITES_RECEIVED'
  | 'CONNECTIONS'
  | 'BLOCKED';

export function RoommateMarketplacePage({
  initialTab,
  onNavigate,
}: {
  initialTab?: RoommateTab;
  onNavigate?: (path: string) => void;
}) {
  const { db, currentUser, commitDbState, showToast } = useAppStore();
  const { lang, tr } = useLanguage();

  const [tab, setTab] = useState<RoommateTab>(initialTab || 'DISCOVER');
  const [postFilter, setPostFilter] = useState<'ALL' | RoommatePostType>('ALL');
  const [cityFilter, setCityFilter] = useState('');
  const [noiseFilter, setNoiseFilter] = useState<'ALL' | 'QUIET' | 'MODERATE' | 'LIVELY'>('ALL');
  const [petFilter, setPetFilter] = useState<'ALL' | 'OK_WITH_PETS' | 'NO'>('ALL');
  const [showCreate, setShowCreate] = useState(false);

  // 5-mode Bill Splitter state
  const [splitMode, setSplitMode] = useState<BillSplitMode>('EQUAL');
  const [splitRent, setSplitRent] = useState(5_000_000);
  const [splitElec, setSplitElec] = useState(400_000);
  const [splitWater, setSplitWater] = useState(150_000);
  const [splitNet, setSplitNet] = useState(150_000);
  const [splitPark, setSplitPark] = useState(200_000);
  const [splitOther, setSplitOther] = useState(0);
  const [members, setMembers] = useState([
    { id: 'm1', name: 'Thành viên A', areaSqm: 18, stayDays: 30, customRatio: 55, personalItemsTotal: 0 },
    { id: 'm2', name: 'Thành viên B', areaSqm: 12, stayDays: 20, customRatio: 45, personalItemsTotal: 120_000 },
  ]);

  // Create profile state
  const [postType, setPostType] = useState<RoommatePostType>('SEEKING_CO_RENTER');
  const [city, setCity] = useState(CITIES[0]);
  const [district, setDistrict] = useState('');
  const [budget, setBudget] = useState(2_500_000);
  const [bio, setBio] = useState('');

  const allProfiles = db.roommateProfiles || [];
  const allInvites = db.roommateInvites || [];
  const allConnections = db.roommateConnections || [];

  const discoverProfiles = useMemo(() => {
    return allProfiles.filter((p) => {
      if (!p.active) return false;
      if (p.blockedByUserIds.includes(currentUser.id)) return false;
      if (postFilter !== 'ALL' && p.type !== postFilter) return false;
      if (cityFilter && p.city !== cityFilter) return false;
      if (noiseFilter !== 'ALL' && p.lifestyle.noise !== noiseFilter) return false;
      if (petFilter !== 'ALL' && p.lifestyle.pets !== petFilter) return false;
      return true;
    });
  }, [allProfiles, currentUser.id, postFilter, cityFilter, noiseFilter, petFilter]);

  const myProfiles = useMemo(
    () => allProfiles.filter((p) => p.userId === currentUser.id),
    [allProfiles, currentUser.id]
  );
  const savedProfiles = useMemo(
    () => allProfiles.filter((p) => p.savedByUserIds.includes(currentUser.id)),
    [allProfiles, currentUser.id]
  );
  const blockedProfiles = useMemo(
    () => allProfiles.filter((p) => p.blockedByUserIds.includes(currentUser.id)),
    [allProfiles, currentUser.id]
  );
  const sentInvites = useMemo(
    () => allInvites.filter((i) => i.fromUserId === currentUser.id),
    [allInvites, currentUser.id]
  );
  const receivedInvites = useMemo(
    () => allInvites.filter((i) => i.toUserId === currentUser.id),
    [allInvites, currentUser.id]
  );
  const myConnections = useMemo(
    () => allConnections.filter((c) => c.userIds.includes(currentUser.id)),
    [allConnections, currentUser.id]
  );

  const splitResult = useMemo(
    () =>
      calculateBillSplitV15({
        mode: splitMode,
        totalRent: splitRent,
        electricityTotal: splitElec,
        waterTotal: splitWater,
        internetFee: splitNet,
        parkingTotal: splitPark,
        otherSharedTotal: splitOther,
        members,
      }),
    [splitMode, splitRent, splitElec, splitWater, splitNet, splitPark, splitOther, members]
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createRoommateProfile(db, currentUser, {
      type: postType,
      city,
      district,
      budgetPerPerson: budget,
      moveInDate: getVietnamDateString(new Date(Date.now() + 7 * 86_400_000).toISOString()),
      occupationLabel: tr('Người đi làm / Sinh viên', 'Professional / Student'),
      bio,
      lifestyle: {
        schedule: 'FLEXIBLE',
        cleanliness: 'VERY_TIDY',
        noise: 'QUIET',
        smoking: 'NO',
        pets: 'OK_WITH_PETS',
        guests: 'OCCASIONAL',
        cooking: 'SOMETIMES',
        workMode: 'HYBRID',
      },
    });
    if (!res.ok) {
      showToast(res.error, 'info');
      return;
    }
    commitDbState(res.nextState, tr('Đã đăng hồ sơ ở ghép.', 'Roommate profile published.'));
    setShowCreate(false);
    setBio('');
  };

  const tabs: { key: RoommateTab; label: string; count?: number }[] = [
    { key: 'DISCOVER', label: tr('Khám phá', 'Discover'), count: discoverProfiles.length },
    { key: 'MINE', label: tr('Hồ sơ của tôi', 'My profiles'), count: myProfiles.length },
    { key: 'SAVED', label: tr('Đã lưu', 'Saved'), count: savedProfiles.length },
    { key: 'INVITES_SENT', label: tr('Lời mời đã gửi', 'Sent invites'), count: sentInvites.length },
    { key: 'INVITES_RECEIVED', label: tr('Lời mời đã nhận', 'Received invites'), count: receivedInvites.length },
    { key: 'CONNECTIONS', label: tr('Đã kết nối', 'Connections'), count: myConnections.filter((c) => c.status === 'ACTIVE').length },
    { key: 'BLOCKED', label: tr('Đã chặn', 'Blocked'), count: blockedProfiles.length },
  ];

  const renderProfileCard = (p: (typeof allProfiles)[number], mode: 'default' | 'mine' | 'blocked' = 'default') => {
    const isSaved = p.savedByUserIds.includes(currentUser.id);
    return (
      <div key={p.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-1">
              <span className="inline-block rounded bg-brand-primary-light px-2 py-0.5 text-[10px] font-bold text-brand-primary">
                {p.type === 'HAS_ROOM' ? tr('Có sẵn phòng', 'Has room') : tr('Tìm người cùng thuê', 'Seeking co-renter')}
              </span>
              {!p.active && (
                <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                  {tr('Tạm ẩn', 'Paused')}
                </span>
              )}
              {p.isDemo && (
                <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">DEMO</span>
              )}
            </div>
            <h3 className="mt-1.5 text-sm font-extrabold text-slate-900">{p.displayName}</h3>
            <p className="text-xs text-slate-500">
              {p.district}, {getCityLabel(p.city, lang)}
            </p>
          </div>
          <p className="text-sm font-extrabold text-brand-primary shrink-0">
            {formatCurrencyLocalized(p.budgetPerPerson, lang)}
          </p>
        </div>

        <p className="mt-1.5 text-xs text-slate-700 line-clamp-2">{p.bio}</p>

        <div className="mt-2.5 flex flex-wrap gap-1 text-[10px] font-medium text-slate-600">
          {[p.lifestyle.schedule, p.lifestyle.cleanliness, p.lifestyle.noise, p.lifestyle.pets, p.lifestyle.workMode].map((tag, idx) => (
            <span key={`${tag}-${idx}`} className="rounded bg-slate-100 px-1.5 py-0.5 whitespace-nowrap">
              {LIFESTYLE_TAG_LABELS[tag] ? (lang === 'en' ? LIFESTYLE_TAG_LABELS[tag].en : LIFESTYLE_TAG_LABELS[tag].vi) : tag}
            </span>
          ))}
        </div>

        <div className="mt-auto pt-3 flex items-center gap-1.5 border-t border-slate-100">
          {mode === 'mine' ? (
            <button
              type="button"
              onClick={() => {
                const res = toggleRoommateProfileActive(db, currentUser, p.id);
                if (res.ok)
                  commitDbState(res.nextState, p.active ? tr('Đã tạm ẩn hồ sơ.', 'Profile paused.') : tr('Đã mở lại hồ sơ.', 'Profile reactivated.'));
              }}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white"
            >
              {p.active ? <PauseCircle className="h-3.5 w-3.5" /> : <PlayCircle className="h-3.5 w-3.5" />}
              {p.active ? tr('Tạm ẩn hồ sơ', 'Pause profile') : tr('Mở lại hồ sơ', 'Resume profile')}
            </button>
          ) : mode === 'blocked' ? (
            <button
              type="button"
              onClick={() => {
                commitDbState(unblockRoommateProfile(db, currentUser.id, p.id), tr('Đã bỏ chặn.', 'Unblocked.'));
              }}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700"
            >
              <Undo2 className="h-3.5 w-3.5" /> {tr('Bỏ chặn', 'Unblock')}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  const res = sendRoommateInvite(db, currentUser, p.id, '');
                  if (res.ok) commitDbState(res.nextState, tr('Đã gửi lời mời kết nối.', 'Invite sent.'));
                  else showToast(res.error, 'info');
                }}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800"
              >
                <Send className="h-3 w-3" /> {tr('Gửi lời mời', 'Invite')}
              </button>
              <button
                type="button"
                title={tr('Lưu', 'Save')}
                onClick={() => commitDbState(toggleSaveRoommateProfile(db, currentUser.id, p.id))}
                className={`rounded-lg border p-1.5 ${isSaved ? 'border-rose-300 bg-rose-50 text-rose-600' : 'border-slate-200 text-slate-500'}`}
              >
                <Heart className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title={tr('Chặn', 'Block')}
                onClick={() => commitDbState(blockRoommateProfile(db, currentUser.id, p.id), tr('Đã chặn hồ sơ.', 'Profile blocked.'))}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:text-rose-600"
              >
                <Ban className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title={tr('Báo cáo', 'Report')}
                onClick={() => commitDbState(reportRoommateProfile(db, p.id), tr('Đã ghi nhận báo cáo.', 'Report recorded.'))}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:text-amber-600"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-6xl px-3 py-4 sm:px-6 sm:py-8">
      <div className="mb-3.5 sm:mb-6 flex flex-col justify-between gap-2.5 sm:gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-brand-primary">
            NESTRA Roommates • V1.5
          </span>
          <h1 className="mt-0.5 sm:mt-1 flex items-center gap-1.5 sm:gap-2 text-xl font-extrabold text-slate-900 sm:text-3xl leading-tight">
            <Users className="h-5 w-5 sm:h-7 sm:w-7 shrink-0 text-brand-primary" />
            {tr('Tìm bạn ở ghép & chia chi phí', 'Roommate Marketplace & Bill Split')}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-snug line-clamp-2 sm:line-clamp-none">
            {tr(
              'Bảo vệ quyền riêng tư liên hệ cho tới khi hai bên chấp nhận kết nối. Hỗ trợ 5 chế độ chia hóa đơn làm tròn chính xác từng đồng.',
              'Contact stays hidden until both sides connect. Includes 5 exact-rounding bill split modes.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-brand-primary px-3.5 py-2 sm:px-4 sm:py-2.5 text-xs sm:text-sm font-bold text-white cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          {tr('Đăng hồ sơ ở ghép', 'Create profile')}
        </button>
      </div>

      {/* 7-tab Navigation (single-line scrollable on mobile) */}
      <div className="mb-3.5 sm:mb-5 flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5 border-b border-slate-200 pb-2.5 sm:pb-3">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 sm:px-3 text-xs font-bold transition cursor-pointer ${
              tab === t.key ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t.label} {typeof t.count === 'number' && <span className="ml-0.5 opacity-70">({t.count})</span>}
          </button>
        ))}
      </div>

      <div className="grid min-w-0 gap-4 sm:gap-6 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          {tab === 'DISCOVER' && (
            <>
              <div className="mb-3 sm:mb-4 flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5 sm:gap-2 pb-1 sm:pb-0">
                {(['ALL', 'HAS_ROOM', 'SEEKING_CO_RENTER'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setPostFilter(t)}
                    className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                      postFilter === t ? 'bg-brand-primary text-white' : 'border border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    {t === 'ALL' ? tr('Tất cả', 'All') : t === 'HAS_ROOM' ? tr('Có sẵn phòng', 'Has room') : tr('Tìm người cùng thuê', 'Seeking')}
                  </button>
                ))}
                <select value={cityFilter} onChange={(e) => setCityFilter(e.target.value)} className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold">
                  <option value="">{tr('Mọi tỉnh/thành', 'All cities')}</option>
                  {CITIES.map((c) => <option key={c} value={c}>{getCityLabel(c, lang)}</option>)}
                </select>
                <select value={noiseFilter} onChange={(e) => setNoiseFilter(e.target.value as typeof noiseFilter)} className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold">
                  <option value="ALL">{tr('Độ ồn: Tất cả', 'Noise: All')}</option>
                  <option value="QUIET">{tr('Yên tĩnh', 'Quiet')}</option>
                  <option value="MODERATE">{tr('Vừa phải', 'Moderate')}</option>
                  <option value="LIVELY">{tr('Sôi nổi', 'Lively')}</option>
                </select>
                <select value={petFilter} onChange={(e) => setPetFilter(e.target.value as typeof petFilter)} className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold">
                  <option value="ALL">{tr('Thú cưng: Tất cả', 'Pets: All')}</option>
                  <option value="OK_WITH_PETS">{tr('Thoải mái thú cưng', 'Pet OK')}</option>
                  <option value="NO">{tr('Không thú cưng', 'No pets')}</option>
                </select>
              </div>
              <div className="grid gap-3 sm:gap-4 sm:grid-cols-2">
                {discoverProfiles.map((p) => renderProfileCard(p, 'default'))}
              </div>
            </>
          )}

          {tab === 'MINE' && (
            <div className="grid gap-4 sm:grid-cols-2">
              {myProfiles.length === 0 ? (
                <p className="col-span-2 rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                  {tr('Bạn chưa đăng hồ sơ ở ghép nào.', 'You have no roommate profiles yet.')}
                </p>
              ) : myProfiles.map((p) => renderProfileCard(p, 'mine'))}
            </div>
          )}

          {tab === 'SAVED' && (
            <div className="grid gap-4 sm:grid-cols-2">
              {savedProfiles.length === 0 ? (
                <p className="col-span-2 rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                  {tr('Chưa lưu hồ sơ nào.', 'No saved profiles yet.')}
                </p>
              ) : savedProfiles.map((p) => renderProfileCard(p, 'default'))}
            </div>
          )}

          {tab === 'BLOCKED' && (
            <div className="grid gap-4 sm:grid-cols-2">
              {blockedProfiles.length === 0 ? (
                <p className="col-span-2 rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                  {tr('Danh sách chặn đang trống.', 'Blocked list is empty.')}
                </p>
              ) : blockedProfiles.map((p) => renderProfileCard(p, 'blocked'))}
            </div>
          )}

          {tab === 'INVITES_SENT' && (
            <div className="space-y-3">
              {sentInvites.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                  {tr('Bạn chưa gửi lời mời nào.', 'No sent invites yet.')}
                </p>
              ) : sentInvites.map((inv) => (
                <div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs">
                  <div>
                    <p className="font-bold text-slate-900">{tr('Tới hồ sơ:', 'To profile:')} {inv.profileId}</p>
                    <p className="mt-1 text-slate-600">{inv.message}</p>
                    <span className="mt-1.5 inline-block rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold">{inv.status}</span>
                  </div>
                  {inv.status === 'PENDING' && (
                    <button
                      type="button"
                      onClick={() => {
                        const res = withdrawRoommateInvite(db, currentUser, inv.id);
                        if (res.ok) commitDbState(res.nextState, tr('Đã thu hồi lời mời.', 'Invite withdrawn.'));
                        else showToast(res.error, 'info');
                      }}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {tr('Thu hồi', 'Withdraw')}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {tab === 'INVITES_RECEIVED' && (
            <div className="space-y-3">
              {receivedInvites.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                  {tr('Chưa có lời mời mới gửi tới bạn.', 'No received invites.')}
                </p>
              ) : receivedInvites.map((inv) => (
                <div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs">
                  <div>
                    <p className="font-bold text-slate-900">{inv.fromName}</p>
                    <p className="mt-1 text-slate-600">{inv.message}</p>
                    <span className="mt-1.5 inline-block rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold">{inv.status}</span>
                  </div>
                  {inv.status === 'PENDING' && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const res = respondRoommateInvite(db, currentUser, inv.id, 'ACCEPTED');
                          if (res.ok) commitDbState(res.nextState, tr('Đã chấp nhận và tạo kết nối!', 'Accepted & connected!'));
                          else showToast(res.error, 'info');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> {tr('Chấp nhận', 'Accept')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const res = respondRoommateInvite(db, currentUser, inv.id, 'REJECTED');
                          if (res.ok) commitDbState(res.nextState, tr('Đã từ chối lời mời.', 'Invite declined.'));
                          else showToast(res.error, 'info');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-700"
                      >
                        <XCircle className="h-3.5 w-3.5" /> {tr('Từ chối', 'Decline')}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {tab === 'CONNECTIONS' && (
            <div className="space-y-3">
              {myConnections.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                  {tr('Chưa có kết nối bạn ở ghép nào.', 'No active roommate connections.')}
                </p>
              ) : myConnections.map((c) => {
                const otherId = c.userIds.find((id) => id !== currentUser.id) || c.userIds[0];
                return (
                  <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs">
                    <div>
                      <p className="font-bold text-slate-900">{c.userNames[otherId] || otherId}</p>
                      <p className="text-slate-500">{c.sharedDistrict}, {getCityLabel(c.sharedCity, lang)}</p>
                      <span className={`mt-1 inline-block rounded px-2 py-0.5 text-[10px] font-bold ${c.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                        {c.status}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      {c.status === 'ACTIVE' && onNavigate && (
                        <button
                          type="button"
                          onClick={() => onNavigate('/tin-nhan')}
                          className="rounded-lg bg-brand-primary px-3 py-1.5 font-bold text-white"
                        >
                          {tr('Nhắn tin', 'Chat')}
                        </button>
                      )}
                      {c.status === 'ACTIVE' && (
                        <button
                          type="button"
                          onClick={() => {
                            const res = cancelRoommateConnection(db, currentUser, c.id);
                            if (res.ok) commitDbState(res.nextState, tr('Đã hủy kết nối.', 'Connection cancelled.'));
                          }}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-600"
                        >
                          {tr('Hủy kết nối', 'Disconnect')}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 5-mode Shared Bill Calculator */}
        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <Calculator className="h-5 w-5 text-brand-primary" />
            <h2 className="text-base font-extrabold text-slate-900">
              {tr('Chia chi phí 5 chế độ', '5-Mode Bill Splitter')}
            </h2>
          </div>

          <div className="mt-3 flex flex-wrap gap-1">
            {([
              ['EQUAL', tr('Chia đều', 'Equal')],
              ['BY_AREA', tr('Theo m²', 'Area')],
              ['BY_DAYS', tr('Theo ngày', 'Days')],
              ['CUSTOM_RATIO', tr('Tỷ lệ %', 'Ratio')],
              ['ITEMIZED', tr('Khoản riêng', 'Itemized')],
            ] as const).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => setSplitMode(m)}
                className={`rounded-md px-2 py-1 text-[10px] font-bold ${splitMode === m ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <label className="block">
              <span className="font-semibold text-slate-600">{tr('Tiền thuê', 'Rent')}</span>
              <input type="number" value={splitRent} onChange={(e) => setSplitRent(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5" />
            </label>
            <label className="block">
              <span className="font-semibold text-slate-600">{tr('Điện', 'Elec')}</span>
              <input type="number" value={splitElec} onChange={(e) => setSplitElec(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5" />
            </label>
            <label className="block">
              <span className="font-semibold text-slate-600">{tr('Nước', 'Water')}</span>
              <input type="number" value={splitWater} onChange={(e) => setSplitWater(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5" />
            </label>
            <label className="block">
              <span className="font-semibold text-slate-600">Internet</span>
              <input type="number" value={splitNet} onChange={(e) => setSplitNet(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5" />
            </label>
            <label className="block">
              <span className="font-semibold text-slate-600">{tr('Gửi xe', 'Parking')}</span>
              <input type="number" value={splitPark} onChange={(e) => setSplitPark(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5" />
            </label>
            <label className="block">
              <span className="font-semibold text-slate-600">{tr('Phí chung khác', 'Other')}</span>
              <input type="number" value={splitOther} onChange={(e) => setSplitOther(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5" />
            </label>
          </div>

          <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
            {members.map((m, idx) => (
              <div key={m.id} className="grid grid-cols-2 gap-1.5 text-[11px]">
                <input
                  value={m.name}
                  onChange={(e) => setMembers((prev) => prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))}
                  className="rounded-lg border border-slate-200 px-2 py-1 font-semibold"
                />
                {splitMode === 'BY_AREA' && (
                  <input type="number" min={1} value={m.areaSqm} onChange={(e) => setMembers((prev) => prev.map((x, i) => (i === idx ? { ...x, areaSqm: Number(e.target.value) } : x)))} className="rounded-lg border border-slate-200 px-2 py-1" placeholder="m²" />
                )}
                {splitMode === 'BY_DAYS' && (
                  <input type="number" min={0} max={31} value={m.stayDays} onChange={(e) => setMembers((prev) => prev.map((x, i) => (i === idx ? { ...x, stayDays: Number(e.target.value) } : x)))} className="rounded-lg border border-slate-200 px-2 py-1" placeholder="ngày" />
                )}
                {splitMode === 'CUSTOM_RATIO' && (
                  <input type="number" min={0} value={m.customRatio} onChange={(e) => setMembers((prev) => prev.map((x, i) => (i === idx ? { ...x, customRatio: Number(e.target.value) } : x)))} className="rounded-lg border border-slate-200 px-2 py-1" placeholder="%" />
                )}
                {splitMode === 'ITEMIZED' && (
                  <input type="number" min={0} value={m.personalItemsTotal} onChange={(e) => setMembers((prev) => prev.map((x, i) => (i === idx ? { ...x, personalItemsTotal: Number(e.target.value) } : x)))} className="rounded-lg border border-slate-200 px-2 py-1" placeholder={tr('Khoản riêng', 'Personal')} />
                )}
                {splitMode === 'EQUAL' && <span className="self-center text-right text-slate-400">{tr('Chia đều', 'Equal')}</span>}
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setMembers((prev) => [
                  ...prev,
                  { id: `m${Date.now()}`, name: `Thành viên ${prev.length + 1}`, areaSqm: 14, stayDays: 30, customRatio: 30, personalItemsTotal: 0 },
                ])
              }
              className="w-full rounded-lg border border-dashed border-slate-300 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
            >
              + {tr('Thêm thành viên', 'Add member')}
            </button>
          </div>

          <div className="mt-4 rounded-xl bg-brand-primary-light p-3.5 text-xs space-y-2">
            <div className="flex justify-between font-semibold text-slate-700">
              <span>{tr('Tổng hóa đơn', 'Grand total')}</span>
              <span>{formatCurrencyLocalized(splitResult.grandTotal, lang)}</span>
            </div>
            {splitResult.allocations.map((a) => (
              <div key={a.memberId} className="flex justify-between border-t border-brand-primary/15 pt-1.5">
                <div>
                  <p className="font-bold text-slate-900">{a.name}</p>
                  <p className="text-[10px] text-slate-500">{a.weightLabel}</p>
                </div>
                <span className="font-extrabold text-brand-primary">
                  {formatCurrencyLocalized(a.totalShare, lang)}
                </span>
              </div>
            ))}
            <p className="pt-1 text-[10px] font-semibold text-emerald-700">
              ✓ {splitResult.isExactSum ? tr('Tổng phân bổ khớp 100% từng đồng.', 'Exact VND sum verified.') : ''}
            </p>
          </div>
        </aside>
      </div>

      {/* Create Profile Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-extrabold text-slate-900">{tr('Đăng hồ sơ ở ghép', 'Create Roommate Profile')}</h2>
              <button type="button" onClick={() => setShowCreate(false)} className="rounded-lg p-1 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-3 text-sm">
              <select value={postType} onChange={(e) => setPostType(e.target.value as RoommatePostType)} className="w-full rounded-xl border border-slate-200 px-3 py-2">
                <option value="SEEKING_CO_RENTER">{tr('Tìm người cùng thuê phòng', 'Seeking co-renter')}</option>
                <option value="HAS_ROOM">{tr('Có sẵn phòng, tìm bạn share', 'Has room to share')}</option>
              </select>
              <div className="grid grid-cols-2 gap-3">
                <select value={city} onChange={(e) => setCity(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2">
                  {CITIES.map((c) => <option key={c} value={c}>{getCityLabel(c, lang)}</option>)}
                </select>
                <input value={district} onChange={(e) => setDistrict(e.target.value)} placeholder={tr('Quận / Khu vực', 'District')} className="rounded-xl border border-slate-200 px-3 py-2" />
              </div>
              <input type="number" value={budget} onChange={(e) => setBudget(Number(e.target.value))} placeholder={tr('Ngân sách/người (VNĐ)', 'Budget per person')} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
              <textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} placeholder={tr('Giới thiệu thói quen sinh hoạt, giờ giấc...', 'Lifestyle & schedule notes...')} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
              <button type="submit" className="w-full rounded-xl bg-brand-primary py-2.5 text-sm font-bold text-white">
                {tr('Đăng hồ sơ', 'Publish profile')}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
