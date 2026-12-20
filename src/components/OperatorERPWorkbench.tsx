import { useMemo, useState } from 'react';
import {
  BarChart3,
  Bot,
  Building2,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  HandCoins,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { approveCommission, compareVacancyCostVsCommission, payCommission } from '../services/commissionService';
import {
  computeDepositSummary,
  computePropertyProfitability,
  forecastCashFlow,
  generateRecurringPayablesForPeriod,
  PAYABLE_CATEGORY_LABELS,
  payPayable,
} from '../services/financeService';
import { exportOwnersCsv } from '../services/ownerService';
import { generateMasterLeasePayablesForPeriod } from '../services/masterLeaseService';
import { exportReportCsv, generateReport, REPORT_CATALOG } from '../services/reportService';
import { answerOperatorAIQuestion, type OperatorAIAnswer } from '../services/operatorAIService';
import { useLanguage } from '../contexts/LanguageContext';

const fmt = (n: number) => `${Math.round(n).toLocaleString('vi-VN')} ₫`;

export type ERPSectionKey =
  | 'executive'
  | 'owners'
  | 'master-leases'
  | 'brokers'
  | 'payables'
  | 'finance'
  | 'capex'
  | 'reports'
  | 'operator-ai';

export default function OperatorERPWorkbench({
  initialSection = 'executive',
  onNavigatePath,
}: {
  initialSection?: string;
  onNavigatePath: (path: string) => void;
}) {
  const { db, currentUser, commitDbState, showToast } = useAppStore();
  const { lang, t } = useLanguage();
  const [section, setSection] = useState<ERPSectionKey>(() => {
    const valid: ERPSectionKey[] = ['executive', 'owners', 'master-leases', 'brokers', 'payables', 'finance', 'capex', 'reports', 'operator-ai'];
    return valid.includes(initialSection as ERPSectionKey) ? (initialSection as ERPSectionKey) : 'executive';
  });
  const [reportCode, setReportCode] = useState('R19');
  const [aiInput, setAiInput] = useState('Tháng này tôi phải trả bao nhiêu tiền cho chủ nhà?');
  const [aiAnswer, setAiAnswer] = useState<OperatorAIAnswer | null>(null);
  const [forecastScenario, setForecastScenario] = useState<'CONSERVATIVE' | 'BASE' | 'OPTIMISTIC'>('BASE');

  const depositSummary = useMemo(() => computeDepositSummary(db), [db]);
  const forecast30 = useMemo(() => forecastCashFlow(db, 30, forecastScenario), [db, forecastScenario]);
  const profitReports = useMemo(
    () =>
      db.buildings
        .map((b) => computePropertyProfitability(db, b.id))
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [db]
  );
  const currentReport = useMemo(() => generateReport(db, reportCode), [db, reportCode]);

  const currentPeriod = new Date().toISOString().slice(0, 7);
  const vacancyDemo = compareVacancyCostVsCommission(4_000_000, 30, 50);

  const navItems: Array<{ key: ERPSectionKey; label: string; icon: typeof BarChart3 }> = [
    { key: 'executive', label: t.erpNavExecutive, icon: BarChart3 },
    { key: 'owners', label: t.erpNavOwners, icon: Users },
    { key: 'master-leases', label: t.erpNavMasterLeases, icon: Building2 },
    { key: 'brokers', label: t.erpNavBrokers, icon: HandCoins },
    { key: 'payables', label: t.erpNavPayables, icon: Wallet },
    { key: 'finance', label: t.erpNavFinance, icon: TrendingUp },
    { key: 'capex', label: t.erpNavCapex, icon: FileSpreadsheet },
    { key: 'reports', label: t.erpNavReports, icon: Download },
    { key: 'operator-ai', label: t.erpNavAI, icon: Bot },
  ];

  const handleDownloadCsv = (filename: string, csvText: string) => {
    const blob = new Blob([`\uFEFF${csvText}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] pb-16">
      <div className="bg-[#102A43] text-white">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#5EEAD4]">
                {t.erpSubtitle}
              </div>
              <h1 className="text-xl sm:text-2xl font-bold mt-1">
                {t.erpTitle}
              </h1>
            </div>
            <button
              type="button"
              onClick={() => onNavigatePath('/host')}
              className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
            >
              {t.erpBackHost}
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-5">
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setSection(item.key);
                  onNavigatePath(`/host/${item.key}`);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  section === item.key ? 'bg-[#00A982] text-white' : 'bg-white/10 text-slate-200 hover:bg-white/20'
                }`}
              >
                <item.icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 mt-6 space-y-6">
        {section === 'executive' && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: lang === 'en' ? 'Owners' : 'Chủ sở hữu', value: String((db.propertyOwners || []).length) },
                { label: lang === 'en' ? 'Active Master Leases' : 'Hợp đồng thuê gốc hiệu lực', value: String((db.masterLeases || []).filter((m) => ['ACTIVE', 'EXPIRING_SOON'].includes(m.status)).length) },
                { label: lang === 'en' ? 'Brokers / Leads' : 'Môi giới / Khách tiềm năng', value: `${(db.brokerProfiles || []).length} / ${(db.leads || []).length}` },
                { label: lang === 'en' ? 'Accounts Payable' : 'Công nợ phải trả', value: fmt((db.payables || []).reduce((s, p) => s + p.outstandingAmount, 0)) },
                { label: lang === 'en' ? 'Deposits Paid (Owner)' : 'Cọc đã giao (Chủ sở hữu)', value: fmt(depositSummary.depositsPaid) },
                { label: lang === 'en' ? 'Deposits Held (Tenant)' : 'Cọc đang giữ (Cư dân)', value: fmt(depositSummary.depositsReceived) },
                { label: lang === 'en' ? '30-Day Cash Forecast' : 'Dự báo tiền mặt 30 ngày', value: fmt(forecast30.projectedClosingCash) },
                { label: lang === 'en' ? 'CAPEX Renovations' : 'Chi phí cải tạo (tách riêng)', value: fmt((db.renovationProjects || []).reduce((s, p) => s + p.actualCost, 0)) },
              ].map((k) => (
                <div key={k.label} className="bg-white border border-[#E2E8F0] rounded-xl p-4">
                  <div className="text-xs text-[#64748B] font-medium">{k.label}</div>
                  <div className="mt-1.5 text-lg font-bold text-[#102A43] tabular-nums">{k.value}</div>
                </div>
              ))}
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E2E8F0] font-semibold text-sm text-[#102A43]">
                Hiệu quả vận hành theo tòa nhà (tách riêng tiền cọc & CAPEX)
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#F5F7FA] text-[#64748B] text-xs">
                    <tr>
                      <th className="text-left px-4 py-2.5">Tòa nhà</th>
                      <th className="text-right px-4 py-2.5">Lấp đầy</th>
                      <th className="text-right px-4 py-2.5">Doanh thu VH</th>
                      <th className="text-right px-4 py-2.5">Chi phí VH</th>
                      <th className="text-right px-4 py-2.5">Kết quả VH</th>
                      <th className="text-right px-4 py-2.5">CAPEX riêng</th>
                      <th className="text-right px-4 py-2.5">Hòa vốn</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {profitReports.map((r) => (
                      <tr key={r.buildingId}>
                        <td className="px-4 py-2.5 font-medium text-[#102A43]">{r.buildingName}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{r.occupancyRate}%</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{fmt(r.operatingRevenue)}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{fmt(r.operatingExpense)}</td>
                        <td className={`px-4 py-2.5 text-right tabular-nums font-bold ${r.isLossMaking ? 'text-[#FF6846]' : 'text-[#007F64]'}`}>
                          {fmt(r.operatingResult)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-[#64748B]">{fmt(r.capexSeparate)}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-xs">
                          {r.breakEvenOccupancyPercent === null ? 'Chưa đủ DL' : `${r.breakEvenOccupancyPercent}%`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {section === 'owners' && (
          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
              <span className="font-semibold text-sm text-[#102A43]">Danh sách Chủ sở hữu ({(db.propertyOwners || []).length})</span>
              <button
                type="button"
                onClick={() => handleDownloadCsv('nestra-owners.csv', exportOwnersCsv(db.propertyOwners || []))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold hover:bg-[#F5F7FA] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F5F7FA] text-[#64748B] text-xs">
                  <tr>
                    <th className="text-left px-4 py-2.5">Mã</th>
                    <th className="text-left px-4 py-2.5">Chủ sở hữu</th>
                    <th className="text-left px-4 py-2.5">Mô hình hợp tác</th>
                    <th className="text-left px-4 py-2.5">Liên hệ</th>
                    <th className="text-left px-4 py-2.5">TK Demo</th>
                    <th className="text-left px-4 py-2.5">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {(db.propertyOwners || []).map((o) => (
                    <tr key={o.id}>
                      <td className="px-4 py-2.5 font-mono text-xs">{o.ownerCode}</td>
                      <td className="px-4 py-2.5 font-semibold text-[#102A43]">{o.displayName}</td>
                      <td className="px-4 py-2.5 text-xs">{o.cooperationType}</td>
                      <td className="px-4 py-2.5 text-xs">{o.contactPhone}</td>
                      <td className="px-4 py-2.5 text-xs text-[#64748B]">{o.bankRef.maskedAccount}</td>
                      <td className="px-4 py-2.5 text-xs font-semibold text-[#007F64]">{o.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {section === 'master-leases' && (
          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
              <span className="font-semibold text-sm text-[#102A43]">Hợp đồng thuê đầu vào (Master Leases)</span>
              <button
                type="button"
                onClick={() => {
                  const res = generateMasterLeasePayablesForPeriod(db, currentPeriod);
                  commitDbState(res.nextState, `Sinh ${res.createdCount} công nợ AP001 kỳ ${currentPeriod} (bỏ qua ${res.skippedDuplicates} trùng).`);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#00A982] hover:bg-[#007F64] text-white text-xs font-semibold cursor-pointer"
              >
                Sinh AP001 kỳ {currentPeriod} (Idempotent)
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F5F7FA] text-[#64748B] text-xs">
                  <tr>
                    <th className="text-left px-4 py-2.5">Mã HĐ</th>
                    <th className="text-left px-4 py-2.5">Tòa nhà</th>
                    <th className="text-right px-4 py-2.5">Giá thuê/tháng</th>
                    <th className="text-right px-4 py-2.5">Cọc đã giao</th>
                    <th className="text-left px-4 py-2.5">Cho thuê lại</th>
                    <th className="text-left px-4 py-2.5">Thời hạn</th>
                    <th className="text-left px-4 py-2.5">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {(db.masterLeases || []).map((ml) => (
                    <tr key={ml.id}>
                      <td className="px-4 py-2.5 font-mono text-xs font-semibold">{ml.contractCode}</td>
                      <td className="px-4 py-2.5 text-xs">{db.buildings.find((b) => b.id === ml.buildingId)?.name}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{fmt(ml.monthlyRent)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{fmt(ml.depositPaidHeld)}</td>
                      <td className="px-4 py-2.5 text-xs">{ml.subleaseAllowed ? 'Cho phép' : 'Không'}</td>
                      <td className="px-4 py-2.5 text-xs">{ml.startDate} → {ml.endDate}</td>
                      <td className="px-4 py-2.5 text-xs font-semibold">{ml.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {section === 'brokers' && (
          <div className="space-y-4">
            <div className="bg-[#E5F8F2] border border-[#00A982]/30 rounded-xl p-4 text-xs text-[#007F64]">
              <strong>So sánh chi phí phòng trống vs hoa hồng (ví dụ phòng 4tr):</strong> Phòng trống 30 ngày mất cơ hội {fmt(vacancyDemo.opportunityCost)}, hoa hồng 50% là {fmt(vacancyDemo.commissionAmount)} (chênh lệch {fmt(vacancyDemo.netAdvantageVsWaiting)}). {vacancyDemo.disclaimer}
            </div>
            <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E2E8F0] font-semibold text-sm text-[#102A43]">
                Quản lý duyệt & chi trả hoa hồng ({(db.commissionSnapshots || []).length})
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#F5F7FA] text-[#64748B] text-xs">
                    <tr>
                      <th className="text-left px-4 py-2.5">Mã HH</th>
                      <th className="text-left px-4 py-2.5">Môi giới</th>
                      <th className="text-left px-4 py-2.5">Chính sách</th>
                      <th className="text-right px-4 py-2.5">Tổng</th>
                      <th className="text-right px-4 py-2.5">Còn lại</th>
                      <th className="text-left px-4 py-2.5">Trạng thái</th>
                      <th className="text-right px-4 py-2.5">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {(db.commissionSnapshots || []).slice(0, 15).map((c) => {
                      const brk = (db.brokerProfiles || []).find((b) => b.id === c.brokerId);
                      return (
                        <tr key={c.id}>
                          <td className="px-4 py-2.5 font-mono text-xs">{c.commissionCode}</td>
                          <td className="px-4 py-2.5 text-xs">{brk?.displayName || c.brokerId}</td>
                          <td className="px-4 py-2.5 text-xs text-[#64748B]">{c.policyName}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{fmt(c.totalCommission)}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{fmt(c.outstandingAmount)}</td>
                          <td className="px-4 py-2.5 text-xs font-semibold">{c.status}</td>
                          <td className="px-4 py-2.5 text-right space-x-1.5 whitespace-nowrap">
                            {(c.status === 'PENDING' || c.status === 'QUALIFIED') && (
                              <button
                                type="button"
                                onClick={() => {
                                  const res = approveCommission(db, c.id, currentUser);
                                  if (!res.ok) showToast(res.error, 'info');
                                  else commitDbState(res.nextState, `Đã duyệt ${c.commissionCode} & tạo AP016.`);
                                }}
                                className="px-2.5 py-1 rounded bg-[#102A43] text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Duyệt
                              </button>
                            )}
                            {(['PAYABLE', 'PARTIALLY_PAID'].includes(c.status) && c.outstandingAmount > 0) && (
                              <button
                                type="button"
                                onClick={() => {
                                  const res = payCommission(db, {
                                    commissionId: c.id,
                                    amount: c.outstandingAmount,
                                    idempotencyKey: `ui-cpay-${c.id}-${c.paidAmount}`,
                                  }, currentUser);
                                  if (!res.ok) showToast(res.error, 'info');
                                  else commitDbState(res.nextState, `Đã ghi nhận chi trả demo ${c.commissionCode}.`);
                                }}
                                className="px-2.5 py-1 rounded bg-[#00A982] text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Chi trả Demo
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {section === 'payables' && (
          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
              <span className="font-semibold text-sm text-[#102A43]">Công nợ phải trả AP001–AP024 ({(db.payables || []).length})</span>
              <button
                type="button"
                onClick={() => {
                  const res = generateRecurringPayablesForPeriod(db, currentPeriod);
                  commitDbState(res.nextState, `Sinh ${res.createdCount} chi phí định kỳ kỳ ${currentPeriod} (bỏ qua ${res.skippedDuplicates} trùng).`);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#00A982] text-white text-xs font-semibold cursor-pointer"
              >
                Đồng bộ chi phí định kỳ {currentPeriod}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F5F7FA] text-[#64748B] text-xs">
                  <tr>
                    <th className="text-left px-4 py-2.5">Mã AP</th>
                    <th className="text-left px-4 py-2.5">Nhà cung cấp</th>
                    <th className="text-left px-4 py-2.5">Hạng mục</th>
                    <th className="text-left px-4 py-2.5">Hạn trả</th>
                    <th className="text-right px-4 py-2.5">Còn lại</th>
                    <th className="text-left px-4 py-2.5">Trạng thái</th>
                    <th className="text-right px-4 py-2.5">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {(db.payables || []).slice(0, 20).map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-2.5 font-mono text-xs">{p.payableCode}</td>
                      <td className="px-4 py-2.5 text-xs">{p.supplierName}</td>
                      <td className="px-4 py-2.5 text-xs">{PAYABLE_CATEGORY_LABELS[p.categoryCode]}</td>
                      <td className="px-4 py-2.5 text-xs">{p.dueDate}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums font-medium">{fmt(p.outstandingAmount)}</td>
                      <td className="px-4 py-2.5 text-xs font-semibold">{p.paymentStatus}</td>
                      <td className="px-4 py-2.5 text-right">
                        {p.outstandingAmount > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              const res = payPayable(db, {
                                payableId: p.id,
                                amount: p.outstandingAmount,
                                idempotencyKey: `ui-ap-${p.id}-${p.paidAmount}`,
                              }, currentUser);
                              if (!res.ok) showToast(res.error, 'info');
                              else commitDbState(res.nextState, `Đã tất toán ${p.payableCode} (Demo).`);
                            }}
                            className="px-2.5 py-1 rounded bg-[#00A982] text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Thanh toán
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {section === 'finance' && (
          <div className="space-y-4">
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-semibold text-sm text-[#102A43]">Dự báo dòng tiền 30 ngày (ProjectedClosingCash = Opening + Inflows − Outflows)</h2>
                <div className="flex gap-1.5">
                  {(['CONSERVATIVE', 'BASE', 'OPTIMISTIC'] as const).map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => setForecastScenario(sc)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                        forecastScenario === sc ? 'bg-[#102A43] text-white' : 'bg-[#F5F7FA] text-[#64748B]'
                      }`}
                    >
                      {sc}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid sm:grid-cols-4 gap-4">
                <div className="p-3.5 rounded-xl bg-[#F5F7FA]"><div className="text-xs text-[#64748B]">Số dư đầu kỳ</div><div className="font-bold text-[#102A43] mt-1 tabular-nums">{fmt(forecast30.openingCash)}</div></div>
                <div className="p-3.5 rounded-xl bg-[#E5F8F2]"><div className="text-xs text-[#007F64]">Thu dự kiến</div><div className="font-bold text-[#007F64] mt-1 tabular-nums">{fmt(forecast30.expectedInflows)}</div></div>
                <div className="p-3.5 rounded-xl bg-amber-50"><div className="text-xs text-amber-800">Chi dự kiến</div><div className="font-bold text-amber-800 mt-1 tabular-nums">{fmt(forecast30.expectedOutflows)}</div></div>
                <div className={`p-3.5 rounded-xl ${forecast30.hasNegativeCashAlert ? 'bg-red-50' : 'bg-[#102A43] text-white'}`}>
                  <div className="text-xs opacity-80">Cuối kỳ dự báo</div>
                  <div className="font-bold mt-1 tabular-nums">{fmt(forecast30.projectedClosingCash)}</div>
                </div>
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
                <div className="text-xs font-semibold text-[#64748B]">A. DEPOSIT_PAID (Đã giao chủ sở hữu)</div>
                <div className="text-2xl font-bold text-[#102A43] mt-2 tabular-nums">{fmt(depositSummary.depositsPaid)}</div>
                <div className="text-xs text-[#64748B] mt-1">Tách khỏi chi phí vận hành & doanh thu.</div>
              </div>
              <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
                <div className="text-xs font-semibold text-[#64748B]">B. DEPOSIT_RECEIVED (Đang giữ của khách thuê)</div>
                <div className="text-2xl font-bold text-[#007F64] mt-2 tabular-nums">{fmt(depositSummary.depositsReceived)}</div>
                <div className="text-xs text-[#64748B] mt-1">Không sử dụng để trả hoa hồng hoặc bù doanh thu.</div>
              </div>
            </div>
          </div>
        )}

        {section === 'capex' && (
          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E2E8F0] font-semibold text-sm text-[#102A43]">
              Dự án cải tạo & đầu tư tài sản (CAPEX tách khỏi OPEX)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F5F7FA] text-[#64748B] text-xs">
                  <tr>
                    <th className="text-left px-4 py-2.5">Mã</th>
                    <th className="text-left px-4 py-2.5">Dự án</th>
                    <th className="text-right px-4 py-2.5">Dự toán duyệt</th>
                    <th className="text-right px-4 py-2.5">Thực chi</th>
                    <th className="text-right px-4 py-2.5">Tăng thu kỳ vọng/tháng</th>
                    <th className="text-left px-4 py-2.5">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {(db.renovationProjects || []).map((rp) => (
                    <tr key={rp.id}>
                      <td className="px-4 py-2.5 font-mono text-xs">{rp.projectCode}</td>
                      <td className="px-4 py-2.5 font-medium">{rp.title}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{fmt(rp.approvedBudget)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums font-semibold">{fmt(rp.actualCost)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-[#007F64]">{fmt(rp.expectedMonthlyUplift)}</td>
                      <td className="px-4 py-2.5 text-xs font-semibold">{rp.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {section === 'reports' && (
          <div className="space-y-4">
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <select
                value={reportCode}
                onChange={(e) => setReportCode(e.target.value)}
                className="h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm font-medium text-[#102A43]"
              >
                {REPORT_CATALOG.map((r) => (
                  <option key={r.code} value={r.code}>{r.code} — {r.title}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => handleDownloadCsv(`nestra-${currentReport.code}.csv`, exportReportCsv(currentReport))}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-[#00A982] text-white text-xs font-semibold cursor-pointer"
              >
                <Download className="w-4 h-4" /> Xuất CSV ({currentReport.code})
              </button>
            </div>
            <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E2E8F0] font-semibold text-sm text-[#102A43]">
                {currentReport.code} — {currentReport.title}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#F5F7FA] text-[#64748B] text-xs">
                    <tr>
                      {currentReport.headers.map((h) => (
                        <th key={h} className="text-left px-4 py-2.5">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {currentReport.rows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="px-4 py-2 text-xs tabular-nums">
                            {typeof cell === 'number' ? fmt(cell) : cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {currentReport.totalNote && (
                <div className="px-4 py-3 border-t border-[#E2E8F0] text-xs font-medium text-[#007F64] bg-[#E5F8F2]/50">
                  {currentReport.totalNote}
                </div>
              )}
            </div>
          </div>
        )}

        {section === 'operator-ai' && (
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
            <div className="text-sm font-semibold text-[#102A43]">
              NESTRA Operator AI (Rule-Based Demo — đọc dữ liệu thật từ services)
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                'Tháng này tôi phải trả bao nhiêu tiền cho chủ nhà?',
                'Tòa nhà nào đang kinh doanh lỗ?',
                'Tôi đang giữ bao nhiêu tiền cọc?',
                'Tôi còn nợ hoa hồng bao nhiêu?',
                'Trong 30 ngày tới tôi có thiếu tiền mặt không?',
                'Phòng nào đang trống?',
              ].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => {
                    setAiInput(q);
                    setAiAnswer(answerOperatorAIQuestion(db, currentUser, q));
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#F5F7FA] hover:bg-[#E5F8F2] text-xs text-[#102A43] cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                value={aiInput}
                onChange={(e) => setAiInput(e.target.value)}
                className="flex-1 h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm"
                placeholder="Đặt câu hỏi tài chính / vận hành..."
              />
              <button
                type="button"
                onClick={() => setAiAnswer(answerOperatorAIQuestion(db, currentUser, aiInput))}
                className="h-10 px-4 rounded-lg bg-[#102A43] text-white text-sm font-semibold cursor-pointer"
              >
                Truy vấn
              </button>
            </div>
            {aiAnswer && (
              <div className="border border-[#E2E8F0] rounded-xl p-4 bg-[#F5F7FA] space-y-3">
                <div className="text-sm font-medium text-[#102A43]">{aiAnswer.answer}</div>
                <div className="grid sm:grid-cols-3 gap-2">
                  {aiAnswer.metrics.map((m) => (
                    <div key={m.label} className="bg-white rounded-lg p-3 border border-[#E2E8F0]">
                      <div className="text-[11px] text-[#64748B]">{m.label}</div>
                      <div className="text-sm font-bold text-[#102A43] mt-0.5 tabular-nums">{m.value}</div>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
                  <span className="inline-flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5 text-[#00A982]" /> Nguồn: {aiAnswer.sourceLabel}</span>
                  <span>{aiAnswer.safetyNote}</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
