import { useMemo, useState } from 'react';
import { Award, Building2, Check, Copy, Link2, Plus, ShieldCheck, Users } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import {
  buildReferralUrl,
  getAuthorizedBrokerRooms,
  registerLeadWithProtection,
  resolveBrokerProfileForUser,
} from '../services/brokerService';
import { calculateCommissionForPolicy } from '../services/commissionService';
import { useLanguage } from '../contexts/LanguageContext';
import { getRoomStatusLabel } from '../i18n/labels';

const fmt = (n: number) => `${Math.round(n).toLocaleString('vi-VN')} ₫`;

type BrokerTab = 'dashboard' | 'inventory' | 'leads' | 'commissions';

export default function BrokerPortalPage({
  initialSection,
  onNavigatePath,
}: {
  initialSection?: string;
  onNavigatePath: (path: string) => void;
}) {
  const { db, currentUser, commitDbState, showToast } = useAppStore();
  const { lang, t } = useLanguage();
  const [tab, setTab] = useState<BrokerTab>(() => {
    if (initialSection === 'inventory' || initialSection === 'leads' || initialSection === 'commissions') return initialSection;
    return 'dashboard';
  });
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [leadName, setLeadName] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadBudget, setLeadBudget] = useState('4000000');
  const [leadError, setLeadError] = useState('');

  const broker = useMemo(() => resolveBrokerProfileForUser(db, currentUser), [db, currentUser]);
  const inventory = useMemo(() => (broker ? getAuthorizedBrokerRooms(db, broker) : []), [db, broker]);
  const myLeads = useMemo(
    () => (broker ? (db.leads || []).filter((l) => l.brokerId === broker.id) : []),
    [db.leads, broker]
  );
  const myCommissions = useMemo(
    () => (broker ? (db.commissionSnapshots || []).filter((c) => c.brokerId === broker.id) : []),
    [db.commissionSnapshots, broker]
  );

  if (!broker) {
    return (
      <div className="max-w-[760px] mx-auto px-4 py-16">
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-8 text-center space-y-4">
          <ShieldCheck className="w-10 h-10 text-[#00A982] mx-auto" />
          <h1 className="text-xl font-bold text-[#102A43]">{t.brokerPortalTitle}</h1>
          <p className="text-sm text-[#64748B]">
            {t.brokerEmptyDesc}
          </p>
        </div>
      </div>
    );
  }

  const paidComm = myCommissions.reduce((s, c) => s + c.paidAmount, 0);
  const owedComm = myCommissions
    .filter((c) => c.status !== 'REVERSED' && c.status !== 'CANCELLED')
    .reduce((s, c) => s + c.outstandingAmount, 0);

  const handleRegisterLead = (e: React.FormEvent) => {
    e.preventDefault();
    setLeadError('');
    const res = registerLeadWithProtection(db, {
      organizationId: broker.organizationId,
      fullName: leadName,
      phone: leadPhone,
      source: 'BROKER',
      brokerId: broker.id,
      referralCode: broker.brokerCode,
      preferredCity: 'TP. Hồ Chí Minh',
      maxRentBudget: Number(leadBudget) || 4_000_000,
      protectionDays: 7,
    }, currentUser);
    if (!res.ok) {
      setLeadError(res.error);
      return;
    }
    commitDbState(res.nextState, `Đã đăng ký & bảo lưu khách hàng ${res.lead.leadCode} trong 7 ngày.`);
    setLeadName('');
    setLeadPhone('');
  };

  const handleCopy = (path: string, key: string) => {
    const full = `${window.location.origin}${buildReferralUrl(path, broker.brokerCode)}`;
    navigator.clipboard?.writeText(full).catch(() => undefined);
    setCopiedCode(key);
    showToast(`Đã sao chép link giới thiệu (${broker.brokerCode}).`, 'info');
    window.setTimeout(() => setCopiedCode(null), 1800);
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] pb-16">
      <div className="bg-[#102A43] text-white">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-7 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-[#5EEAD4]">
              {t.footerEcoBroker} · {broker.brokerCode}
            </div>
            <h1 className="text-2xl font-bold mt-1">{broker.displayName}</h1>
            <p className="text-sm text-slate-300 mt-1">
              {lang === 'en'
                ? `Default split: ${broker.defaultSplitPercent}% agent / ${broker.teamLeaderSplitPercent}% team lead / ${broker.platformFeePercent}% platform.`
                : `Tỷ lệ mặc định: ${broker.defaultSplitPercent}% cá nhân / ${broker.teamLeaderSplitPercent}% trưởng nhóm / ${broker.platformFeePercent}% nền tảng.`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {([
              { key: 'dashboard', label: t.brokerTabDashboard },
              { key: 'inventory', label: t.brokerTabInventory(inventory.length) },
              { key: 'leads', label: t.brokerTabLeads(myLeads.length) },
              { key: 'commissions', label: t.brokerTabCommissions(myCommissions.length) },
            ] as const).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setTab(item.key);
                  onNavigatePath(item.key === 'dashboard' ? '/broker/dashboard' : `/broker/${item.key}`);
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  tab === item.key ? 'bg-[#00A982] text-white' : 'bg-white/10 text-slate-200 hover:bg-white/20'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 mt-6 space-y-6">
        {tab === 'dashboard' && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: lang === 'en' ? 'Authorized Rooms' : 'Phòng được phân quyền', value: String(inventory.length), icon: Building2 },
              { label: lang === 'en' ? 'Protected Leads' : 'Khách hàng đang bảo lưu', value: String(myLeads.length), icon: Users },
              { label: lang === 'en' ? 'Paid Commissions' : 'Hoa hồng đã nhận', value: fmt(paidComm), icon: Award },
              { label: lang === 'en' ? 'Pending Commissions' : 'Hoa hồng chờ trả', value: fmt(owedComm), icon: Link2 },
            ].map((k) => (
              <div key={k.label} className="bg-white border border-[#E2E8F0] rounded-xl p-4">
                <div className="flex items-center justify-between text-xs text-[#64748B]">
                  <span>{k.label}</span>
                  <k.icon className="w-4 h-4 text-[#00A982]" />
                </div>
                <div className="mt-2 text-lg font-bold text-[#102A43] tabular-nums">{k.value}</div>
              </div>
            ))}
          </div>
        )}

        {tab === 'inventory' && (
          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between">
              <span className="font-semibold text-sm text-[#102A43]">Kho phòng được phân quyền (ẩn giá vốn & hợp đồng đầu vào)</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F5F7FA] text-[#64748B] text-xs">
                  <tr>
                    <th className="text-left px-4 py-2.5">Phòng</th>
                    <th className="text-left px-4 py-2.5">Tòa nhà</th>
                    <th className="text-right px-4 py-2.5">Giá thuê</th>
                    <th className="text-left px-4 py-2.5">Trạng thái</th>
                    <th className="text-right px-4 py-2.5">Hoa hồng dự kiến</th>
                    <th className="text-right px-4 py-2.5">Link giới thiệu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {inventory.map(({ room, building, policyId }) => {
                    const policy = (db.commissionPolicies || []).find((p) => p.id === policyId) || (db.commissionPolicies || [])[1];
                    const calc = policy
                      ? calculateCommissionForPolicy(policy, { monthlyRent: room.baseRent, contractMonths: 12, vacancyDaysAtDeal: 20 })
                      : null;
                    const lu = db.listingUnits.find((x) => x.roomId === room.id);
                    const lst = lu ? db.listings.find((l) => l.id === lu.listingId) : undefined;
                    const targetPath = lst ? `/phong/${lst.slug}` : '/tim-kiem';
                    return (
                      <tr key={room.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-2.5 font-semibold text-[#102A43]">{room.code}</td>
                        <td className="px-4 py-2.5 text-xs text-[#64748B]">{building.name}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-medium">{fmt(room.baseRent)}</td>
                        <td className="px-4 py-2.5 text-xs">{getRoomStatusLabel(room.status, lang)}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-[#007F64] font-semibold">
                          {calc ? fmt(calc.totalCommission) : '—'}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleCopy(targetPath, room.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E2E8F0] text-xs font-medium hover:bg-[#E5F8F2] hover:text-[#007F64] cursor-pointer"
                          >
                            {copiedCode === room.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            {copiedCode === room.id ? t.brokerCopied : t.brokerCopyLink}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'leads' && (
          <div className="space-y-4">
            <form onSubmit={handleRegisterLead} className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3">
              <div className="font-semibold text-sm text-[#102A43] flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-[#00A982]" /> Đăng ký khách hàng & bảo lưu 7 ngày
              </div>
              <div className="grid sm:grid-cols-4 gap-3">
                <input
                  value={leadName}
                  onChange={(e) => setLeadName(e.target.value)}
                  placeholder="Họ tên khách"
                  className="h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm"
                  required
                />
                <input
                  value={leadPhone}
                  onChange={(e) => setLeadPhone(e.target.value)}
                  placeholder="Số điện thoại"
                  className="h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm"
                  required
                />
                <input
                  type="number"
                  value={leadBudget}
                  onChange={(e) => setLeadBudget(e.target.value)}
                  placeholder="Ngân sách (VND)"
                  className="h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm"
                />
                <button
                  type="submit"
                  className="h-10 rounded-lg bg-[#00A982] hover:bg-[#007F64] text-white text-sm font-semibold cursor-pointer"
                >
                  Đăng ký bảo lưu
                </button>
              </div>
              {leadError && <div className="text-xs text-[#FF6846] font-medium">{leadError}</div>}
            </form>

            <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#F5F7FA] text-[#64748B] text-xs">
                    <tr>
                      <th className="text-left px-4 py-2.5">Mã Lead</th>
                      <th className="text-left px-4 py-2.5">Khách hàng</th>
                      <th className="text-left px-4 py-2.5">SĐT</th>
                      <th className="text-right px-4 py-2.5">Ngân sách</th>
                      <th className="text-left px-4 py-2.5">Bảo lưu đến</th>
                      <th className="text-left px-4 py-2.5">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {myLeads.map((l) => (
                      <tr key={l.id}>
                        <td className="px-4 py-2.5 font-mono text-xs">{l.leadCode}</td>
                        <td className="px-4 py-2.5 font-medium">{l.fullName}</td>
                        <td className="px-4 py-2.5 text-xs">{l.phone}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{fmt(l.maxRentBudget)}</td>
                        <td className="px-4 py-2.5 text-xs">{l.protectionEnd || '—'}</td>
                        <td className="px-4 py-2.5 text-xs font-semibold">{l.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === 'commissions' && (
          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E2E8F0] text-xs text-[#64748B]">
              Hoa hồng đã chốt snapshot sẽ không bị thay đổi khi cập nhật chính sách sau này. Môi giới không thể tự phê duyệt hoa hồng của mình.
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F5F7FA] text-[#64748B] text-xs">
                  <tr>
                    <th className="text-left px-4 py-2.5">Mã HH</th>
                    <th className="text-left px-4 py-2.5">Chính sách</th>
                    <th className="text-right px-4 py-2.5">Tổng HH</th>
                    <th className="text-right px-4 py-2.5">Đã nhận</th>
                    <th className="text-right px-4 py-2.5">Còn lại</th>
                    <th className="text-left px-4 py-2.5">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {myCommissions.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-2.5 font-mono text-xs">{c.commissionCode}</td>
                      <td className="px-4 py-2.5 text-xs">{c.policyName}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums font-medium">{fmt(c.totalCommission)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-[#007F64]">{fmt(c.paidAmount)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{fmt(c.outstandingAmount)}</td>
                      <td className="px-4 py-2.5 text-xs font-semibold">{c.status}</td>
                    </tr>
                  ))}
                  {myCommissions.length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-8 text-center text-sm text-[#64748B]">Chưa có khoản hoa hồng nào.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
