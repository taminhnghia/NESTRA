import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  Check,
  ThumbsDown,
  ThumbsUp,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import type { GroupVoteChoice } from '../types/domain';
import {
  addMemberToGroup,
  calculateGroupCostSplit,
  castGroupVote,
  createRentalSearchGroup,
  detectGroupConflicts,
} from '../services/groupRentalService';
import { formatVND } from '../utils/format';

interface GroupRentalPageProps {
  onNavigate: (path: string) => void;
}

export default function GroupRentalPage({ onNavigate }: GroupRentalPageProps) {
  const { db, currentUser, commitDbState } = useAppStore();
  const { lang } = useLanguage();
  const isVi = lang === 'vi';

  const groups = db.rentalSearchGroups || [];
  const [selectedGroupId, setSelectedGroupId] = useState<string>(groups[0]?.id || '');
  const activeGroup = groups.find((g) => g.id === selectedGroupId) || groups[0];

  const [newGroupName, setNewGroupName] = useState('');
  const [memberName, setMemberName] = useState('');
  const [memberBudget, setMemberBudget] = useState(2500000);
  const [memberVehicles, setMemberVehicles] = useState(1);

  const [splitParkingSeparately, setSplitParkingSeparately] = useState(
    activeGroup?.expensePlan.splitParkingSeparately ?? true
  );
  const [rent, setRent] = useState(activeGroup?.expensePlan.rent ?? 8000000);
  const [electricity, setElectricity] = useState(activeGroup?.expensePlan.electricity ?? 800000);
  const [water, setWater] = useState(activeGroup?.expensePlan.water ?? 400000);
  const [internet, setInternet] = useState(activeGroup?.expensePlan.internet ?? 200000);
  const [parkingPerVehicle, setParkingPerVehicle] = useState(
    activeGroup?.expensePlan.parkingPerVehicle ?? 150000
  );

  const splitResult = useMemo(() => {
    const members = activeGroup?.members || [];
    return calculateGroupCostSplit(
      members.map((m) => ({ id: m.id, name: m.name, vehicles: m.vehicles })),
      {
        splitParkingSeparately,
        rent,
        electricity,
        water,
        internet,
        parkingPerVehicle,
        otherShared: 0,
      }
    );
  }, [activeGroup, splitParkingSeparately, rent, electricity, water, internet, parkingPerVehicle]);

  const conflictSummary = useMemo(
    () => (activeGroup ? detectGroupConflicts(activeGroup) : null),
    [activeGroup]
  );

  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createRentalSearchGroup(db, currentUser.id, {
      name: newGroupName,
      purpose: 'FRIENDS',
      city: 'TP. Hồ Chí Minh',
      targetMoveInDate: new Date().toISOString().slice(0, 10),
      ownerName: currentUser.fullName,
      maxBudgetPerPerson: 2500000,
    });
    if (res.ok) {
      commitDbState(res.nextState, isVi ? 'Đã tạo nhóm tìm nhà mới.' : 'Created new rental group.');
      setSelectedGroupId(res.group.id);
      setNewGroupName('');
    }
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroup) return;
    const res = addMemberToGroup(db, activeGroup.id, {
      name: memberName,
      vehicles: memberVehicles,
      preference: {
        maxBudgetPerPerson: memberBudget,
        preferredDistricts: [],
        maxCommuteMinutes: 30,
      },
    });
    if (res.ok) {
      commitDbState(res.nextState, isVi ? 'Đã thêm thành viên vào nhóm.' : 'Member added.');
      setMemberName('');
    }
  };

  const handleVote = (listingId: string, roomId: string, choice: GroupVoteChoice) => {
    if (!activeGroup || activeGroup.members.length === 0) return;
    const actor =
      activeGroup.members.find((m) => m.userId === currentUser.id) || activeGroup.members[0];
    const res = castGroupVote(db, activeGroup.id, actor.id, listingId, roomId, choice);
    if (res.ok) {
      commitDbState(
        res.nextState,
        isVi
          ? 'Đã ghi nhận bình chọn (không tự động đặt lịch/giữ phòng).'
          : 'Vote recorded (never auto-books or reserves).'
      );
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      <div className="rounded-2xl bg-[#102A43] text-white p-6 md:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#00A982]/20 text-[#5FE3C3] px-3 py-1 text-xs font-medium mb-2">
            <Users className="h-3.5 w-3.5" /> NESTRA Group · Beta
          </span>
          <h1 className="text-2xl md:text-3xl font-bold">
            {isVi ? 'Nhóm tìm nhà & Chia tiền minh bạch' : 'Group Search & Exact Cost Splitter'}
          </h1>
          <p className="text-slate-300 text-sm mt-1">
            {isVi
              ? 'Bình chọn phòng theo nhóm (không tự động đặt lịch) và chia tiền chính xác từng đồng bằng bộ tính V1.5.'
              : 'Vote on rooms collaboratively (never auto-books) and split expenses to the exact VND.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/quyet-dinh-thue')}
          className="rounded-xl bg-[#00A982] hover:bg-[#007F64] px-4 py-2.5 text-sm font-semibold text-white shrink-0"
        >
          {isVi ? 'Mở Trung tâm quyết định' : 'Open Decision Center'}
        </button>
      </div>

      {/* Group switcher & create */}
      <div className="flex flex-wrap items-center gap-2">
        {groups.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setSelectedGroupId(g.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium border transition ${
              activeGroup?.id === g.id
                ? 'border-[#00A982] bg-[#E5F8F2] text-[#007F64]'
                : 'border-[#E2E8F0] bg-white text-[#0F172A]'
            }`}
          >
            {g.name} ({g.members.length})
          </button>
        ))}
        <form onSubmit={handleCreateGroup} className="flex items-center gap-2 ml-auto">
          <input
            value={newGroupName}
            onChange={(e) => setNewGroupName(e.target.value)}
            placeholder={isVi ? 'Tên nhóm mới...' : 'New group name...'}
            className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs"
          />
          <button
            type="submit"
            className="rounded-lg bg-[#102A43] text-white px-3 py-1.5 text-xs font-medium"
          >
            {isVi ? 'Tạo nhóm' : 'Create'}
          </button>
        </form>
      </div>

      {activeGroup && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Members & Conflicts */}
          <div className="lg:col-span-5 space-y-5">
            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
              <h2 className="font-semibold text-[#102A43] text-sm flex items-center gap-2">
                <Users className="h-4 w-4 text-[#00A982]" />
                {isVi ? `Thành viên nhóm (${activeGroup.members.length})` : `Members (${activeGroup.members.length})`}
              </h2>
              <div className="space-y-2">
                {activeGroup.members.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl bg-[#F5F7FA] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-[#0F172A]">
                        {m.name}{' '}
                        {m.role === 'OWNER' && (
                          <span className="text-[10px] font-medium text-[#007F64]">({isVi ? 'Trưởng nhóm' : 'Owner'})</span>
                        )}
                      </div>
                      <div className="text-[#64748B]">
                        {isVi ? 'Ngân sách:' : 'Budget:'} {formatVND(m.preference.maxBudgetPerPerson)} · {m.vehicles}{' '}
                        {isVi ? 'xe' : 'vehicle(s)'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddMember} className="grid grid-cols-3 gap-2 pt-2 border-t border-[#E2E8F0]">
                <input
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  placeholder={isVi ? 'Tên...' : 'Name...'}
                  className="col-span-1 rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 text-xs"
                />
                <input
                  type="number"
                  value={memberBudget}
                  onChange={(e) => setMemberBudget(Number(e.target.value) || 0)}
                  className="col-span-1 rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 text-xs"
                  title={isVi ? 'Ngân sách tối đa' : 'Max budget'}
                />
                <div className="flex gap-1">
                  <input
                    type="number"
                    min={0}
                    max={5}
                    value={memberVehicles}
                    onChange={(e) => setMemberVehicles(Number(e.target.value) || 0)}
                    className="w-12 rounded-lg border border-[#E2E8F0] px-1.5 py-1.5 text-xs"
                    title={isVi ? 'Số xe' : 'Vehicles'}
                  />
                  <button
                    type="submit"
                    className="flex-1 rounded-lg bg-[#00A982] text-white px-2 py-1.5 text-xs font-medium flex items-center justify-center"
                    aria-label="Add member"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </form>
            </section>

            {conflictSummary && (
              <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-2">
                <h3 className="font-semibold text-sm text-[#102A43] flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-[#FF6846]" />
                  {isVi ? 'Phân tích ngân sách & xung đột' : 'Budget & Conflict Summary'}
                </h3>
                <div className="text-xs text-[#0F172A]">
                  {isVi ? 'Tổng ngân sách nhóm:' : 'Total group budget:'}{' '}
                  <strong>{formatVND(conflictSummary.totalBudget)}</strong>
                </div>
                {conflictSummary.districtOverlap.length > 0 && (
                  <div className="text-xs text-[#007F64]">
                    {isVi ? 'Khu vực trùng khớp:' : 'Overlapping areas:'}{' '}
                    {conflictSummary.districtOverlap.join(', ')}
                  </div>
                )}
                {conflictSummary.conflictNotes.length === 0 ? (
                  <div className="text-xs text-[#007F64] flex items-center gap-1">
                    <Check className="h-3.5 w-3.5" />
                    {isVi ? 'Chưa phát hiện xung đột lớn.' : 'No major conflicts detected.'}
                  </div>
                ) : (
                  <ul className="list-disc pl-4 space-y-1 text-xs text-[#64748B]">
                    {conflictSummary.conflictNotes.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                )}
              </section>
            )}
          </div>

          {/* Right: Exact Cost Splitter & Voting */}
          <div className="lg:col-span-7 space-y-5">
            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold text-[#102A43] text-sm flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-[#00A982]" />
                  {isVi ? 'Chia tiền nhóm (Group Cost Splitter)' : 'Group Cost Splitter'}
                </h2>
                <label className="inline-flex items-center gap-2 text-xs text-[#0F172A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={splitParkingSeparately}
                    onChange={(e) => setSplitParkingSeparately(e.target.checked)}
                    className="rounded border-slate-300 text-[#00A982]"
                  />
                  {isVi ? 'Tách phí gửi xe theo từng người' : 'Split parking per vehicle'}
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {[
                  { label: isVi ? 'Tiền phòng' : 'Rent', value: rent, set: setRent },
                  { label: isVi ? 'Điện' : 'Electric', value: electricity, set: setElectricity },
                  { label: isVi ? 'Nước' : 'Water', value: water, set: setWater },
                  { label: 'Internet', value: internet, set: setInternet },
                  { label: isVi ? 'Xe/chiếc' : 'Parking/veh', value: parkingPerVehicle, set: setParkingPerVehicle },
                ].map((f) => (
                  <label key={f.label} className="text-[11px] text-[#64748B] space-y-1">
                    <span>{f.label}</span>
                    <input
                      type="number"
                      min={0}
                      step={50000}
                      value={f.value}
                      onChange={(e) => f.set(Number(e.target.value) || 0)}
                      className="w-full rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 text-xs text-[#0F172A]"
                    />
                  </label>
                ))}
              </div>

              <div className="rounded-xl bg-[#E5F8F2] p-3.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="text-[#102A43] font-medium">
                  {isVi ? 'Tổng chi phí tháng:' : 'Monthly grand total:'}
                </span>
                <span className="font-bold text-[#007F64] text-base">
                  {formatVND(splitResult.grandTotal)}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-[#64748B] border-b border-[#E2E8F0]">
                      <th className="py-2">{isVi ? 'Thành viên' : 'Member'}</th>
                      <th className="py-2">{isVi ? 'Số xe' : 'Vehicles'}</th>
                      <th className="py-2 text-right">{isVi ? 'Phần chung' : 'Common'}</th>
                      <th className="py-2 text-right">{isVi ? 'Gửi xe' : 'Parking'}</th>
                      <th className="py-2 text-right">{isVi ? 'Tổng phải trả' : 'Total'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {splitResult.allocations.map((a) => (
                      <tr key={a.memberId} className="border-b border-[#F1F5F9]">
                        <td className="py-2 font-medium text-[#0F172A]">{a.name}</td>
                        <td className="py-2 text-[#64748B]">{a.vehicles}</td>
                        <td className="py-2 text-right">{formatVND(a.baseCommonShare)}</td>
                        <td className="py-2 text-right">{formatVND(a.parkingShare)}</td>
                        <td className="py-2 text-right font-bold text-[#102A43]">{formatVND(a.totalShare)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="text-[11px] text-[#64748B]">
                {splitResult.isExactSum
                  ? isVi ? 'Đã kiểm tra khớp chính xác từng đồng (reused calculateBillSplitV15).' : 'Verified exact VND sum (reused calculateBillSplitV15).'
                  : isVi ? 'Cần kiểm tra sai số làm tròn.' : 'Check rounding delta.'}
              </div>
            </section>

            {/* Candidate Room Voting */}
            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
              <h2 className="font-semibold text-[#102A43] text-sm">
                {isVi ? 'Bình chọn phòng ứng viên' : 'Candidate Room Voting'}
              </h2>
              <p className="text-xs text-[#64748B]">
                {isVi
                  ? 'Bình chọn chỉ dùng để thống nhất trong nhóm — hệ thống không tự động đặt lịch hoặc giữ phòng.'
                  : 'Voting only records member consensus — it never auto-books or reserves.'}
              </p>
              <div className="space-y-3">
                {activeGroup.candidateSelections.map((cand) => {
                  const listing = db.listings.find((l) => l.id === cand.listingId);
                  const room = db.rooms.find((r) => r.id === cand.roomId);
                  const votes = activeGroup.votes.filter(
                    (v) => v.listingId === cand.listingId && v.roomId === cand.roomId
                  );
                  const favCount = votes.filter((v) => v.choice === 'FAVORITE').length;
                  const conCount = votes.filter((v) => v.choice === 'CONSIDER').length;
                  const unsCount = votes.filter((v) => v.choice === 'UNSUITABLE').length;
                  return (
                    <div
                      key={`${cand.listingId}-${cand.roomId}`}
                      className="rounded-xl border border-[#E2E8F0] p-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-[#0F172A] truncate">
                          {listing?.title || cand.listingId}
                        </div>
                        <div className="text-xs text-[#64748B]">
                          {room ? `${room.code} · ${formatVND(room.baseRent)}/tháng` : cand.roomId}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleVote(cand.listingId, cand.roomId, 'FAVORITE')}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#E5F8F2] text-[#007F64] px-2.5 py-1.5 text-xs font-medium"
                        >
                          <ThumbsUp className="h-3.5 w-3.5" /> {favCount}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleVote(cand.listingId, cand.roomId, 'CONSIDER')}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#F5F7FA] text-[#102A43] px-2.5 py-1.5 text-xs font-medium"
                        >
                          {isVi ? 'Cân nhắc' : 'Consider'} {conCount}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleVote(cand.listingId, cand.roomId, 'UNSUITABLE')}
                          className="inline-flex items-center gap-1 rounded-lg bg-red-50 text-red-700 px-2.5 py-1.5 text-xs font-medium"
                        >
                          <ThumbsDown className="h-3.5 w-3.5" /> {unsCount}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
