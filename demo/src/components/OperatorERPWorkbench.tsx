import { useMemo, useState } from 'react';
import {
  BarChart3,
  Bot,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  HandCoins,
  Pencil,
  Plus,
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
import {
  createMasterLease,
  generateMasterLeasePayablesForPeriod,
  generateMasterLeaseSchedule,
} from '../services/masterLeaseService';
import { exportReportCsv, generateReport, REPORT_CATALOG } from '../services/reportService';
import { answerOperatorAIQuestion, type OperatorAIAnswer } from '../services/operatorAIService';
import { useLanguage } from '../contexts/LanguageContext';
import { CloudAccountButton } from './CloudAccountButton';
import { MasterLeaseFormModal } from './erp/MasterLeaseFormModal';
import { CommissionPolicyFormModal } from './erp/CommissionPolicyFormModal';
import { ApprovalWorkflowPanel, type MultiLevelApprovalItem } from './erp/ApprovalWorkflowPanel';
import { exportMasterLeasePdf, exportSettlementPdf } from '../utils/pdfExport';
import { authFetch, type FirebaseUser } from '../lib/firebase';
import type { CommissionPolicy, MasterLease, OperatingScope } from '../types/domain';
import {
  getCommissionTypeLabel,
  getForecastScenarioLabel,
  getOperatingModelLabel,
  getPayableCategoryLabelLocalized,
  getRoomStatusLabel,
} from '../i18n/labels';

const fmt = (n: number) => `${Math.round(n).toLocaleString('vi-VN')} ₫`;

export type ERPSectionKey =
  | 'executive'
  | 'owners'
  | 'master-leases'
  | 'brokers'
  | 'payables'
  | 'approvals'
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
  const { lang, t, tr } = useLanguage();
  const [section, setSection] = useState<ERPSectionKey>(() => {
    const valid: ERPSectionKey[] = ['executive', 'owners', 'master-leases', 'brokers', 'payables', 'approvals', 'finance', 'capex', 'reports', 'operator-ai'];
    return valid.includes(initialSection as ERPSectionKey) ? (initialSection as ERPSectionKey) : 'executive';
  });
  const [reportCode, setReportCode] = useState('R19');
  const [aiInput, setAiInput] = useState(() =>
    lang === 'en'
      ? 'How much do I owe property owners this month?'
      : 'Tháng này tôi phải trả bao nhiêu tiền cho chủ nhà?'
  );
  const [aiAnswer, setAiAnswer] = useState<OperatorAIAnswer | null>(null);
  const [forecastScenario, setForecastScenario] = useState<'CONSERVATIVE' | 'BASE' | 'OPTIMISTIC'>('BASE');
  const [cloudUser, setCloudUser] = useState<FirebaseUser | null>(null);
  const [cloudOrgId, setCloudOrgId] = useState<string>('org-nestra-saigon');
  const [showMasterLeaseModal, setShowMasterLeaseModal] = useState(false);
  const [editingMasterLease, setEditingMasterLease] = useState<MasterLease | null>(null);
  const [showPolicyModal, setShowPolicyModal] = useState(false);
  const [editingPolicy, setEditingPolicy] = useState<CommissionPolicy | null>(null);
  const [approvalItems, setApprovalItems] = useState<MultiLevelApprovalItem[]>([]);

  const depositSummary = useMemo(() => computeDepositSummary(db), [db]);
  const forecast30 = useMemo(() => forecastCashFlow(db, 30, forecastScenario), [db, forecastScenario]);
  const profitReports = useMemo(
    () =>
      db.buildings
        .map((b) => computePropertyProfitability(db, b.id))
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [db]
  );
  const currentReport = useMemo(() => generateReport(db, reportCode, { lang }), [db, reportCode, lang]);

  const currentPeriod = new Date().toISOString().slice(0, 7);
  const vacancyDemo = compareVacancyCostVsCommission(4_000_000, 30, 50);
  const defaultOrgId = db.organizations[0]?.id || 'org-nestra-saigon';

  const navItems: Array<{ key: ERPSectionKey; label: string; icon: typeof BarChart3 }> = [
    { key: 'executive', label: t.erpNavExecutive, icon: BarChart3 },
    { key: 'owners', label: t.erpNavOwners, icon: Users },
    { key: 'master-leases', label: t.erpNavMasterLeases, icon: Building2 },
    { key: 'brokers', label: t.erpNavBrokers, icon: HandCoins },
    { key: 'payables', label: t.erpNavPayables, icon: Wallet },
    { key: 'approvals', label: t.erpNavApprovals, icon: ClipboardCheck },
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
            <div className="flex flex-wrap items-center gap-2">
              <CloudAccountButton
                onAuthChange={(u, orgId) => {
                  setCloudUser(u);
                  if (orgId) setCloudOrgId(orgId);
                }}
              />
              <button
                type="button"
                onClick={() => onNavigatePath('/host')}
                className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
              >
                {t.erpBackHost}
              </button>
            </div>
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
                {tr(
                  'Hiệu quả vận hành theo tòa nhà (tách riêng tiền cọc và chi phí cải tạo)',
                  'Operating Performance by Building (deposits & renovations excluded)'
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#F5F7FA] text-[#64748B] text-xs">
                    <tr>
                      <th className="text-left px-4 py-2.5">{tr('Tòa nhà', 'Building')}</th>
                      <th className="text-right px-4 py-2.5">{tr('Lấp đầy', 'Occupancy')}</th>
                      <th className="text-right px-4 py-2.5">{tr('Doanh thu VH', 'Operating Rev.')}</th>
                      <th className="text-right px-4 py-2.5">{tr('Chi phí VH', 'Operating Exp.')}</th>
                      <th className="text-right px-4 py-2.5">{tr('Kết quả VH', 'Operating Result')}</th>
                      <th className="text-right px-4 py-2.5">{tr('Cải tạo riêng', 'Renovation CapEx')}</th>
                      <th className="text-right px-4 py-2.5">{tr('Hòa vốn', 'Break-even')}</th>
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
                          {r.breakEvenOccupancyPercent === null ? tr('Chưa đủ DL', 'N/A') : `${r.breakEvenOccupancyPercent}%`}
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
              <span className="font-semibold text-sm text-[#102A43]">
                {tr(`Danh sách chủ sở hữu (${(db.propertyOwners || []).length})`, `Property Owners (${(db.propertyOwners || []).length})`)}
              </span>
              <button
                type="button"
                onClick={() => handleDownloadCsv('nestra-owners.csv', exportOwnersCsv(db.propertyOwners || []))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold hover:bg-[#F5F7FA] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> {tr('Xuất CSV', 'Export CSV')}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F5F7FA] text-[#64748B] text-xs">
                  <tr>
                    <th className="text-left px-4 py-2.5">{tr('Mã', 'Code')}</th>
                    <th className="text-left px-4 py-2.5">{tr('Chủ sở hữu', 'Owner')}</th>
                    <th className="text-left px-4 py-2.5">{tr('Mô hình hợp tác', 'Operating Model')}</th>
                    <th className="text-left px-4 py-2.5">{tr('Liên hệ', 'Contact')}</th>
                    <th className="text-left px-4 py-2.5">{tr('Tài khoản mẫu', 'Account Ref')}</th>
                    <th className="text-left px-4 py-2.5">{tr('Trạng thái', 'Status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {(db.propertyOwners || []).map((o) => (
                    <tr key={o.id}>
                      <td className="px-4 py-2.5 font-mono text-xs">{o.ownerCode}</td>
                      <td className="px-4 py-2.5 font-semibold text-[#102A43]">{o.displayName}</td>
                      <td className="px-4 py-2.5 text-xs">{getOperatingModelLabel(o.cooperationType, lang)}</td>
                      <td className="px-4 py-2.5 text-xs">{o.contactPhone}</td>
                      <td className="px-4 py-2.5 text-xs text-[#64748B]">{o.bankRef.maskedAccount}</td>
                      <td className="px-4 py-2.5 text-xs font-semibold text-[#007F64]">{getRoomStatusLabel(o.status, lang)}</td>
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
              <span className="font-semibold text-sm text-[#102A43]">
                {tr('Hợp đồng thuê đầu vào', 'Master Leases')}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingMasterLease(null);
                    setShowMasterLeaseModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#102A43] hover:bg-[#0F172A] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {tr('Tạo hợp đồng thuê gốc', 'New Master Lease')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const res = generateMasterLeasePayablesForPeriod(db, currentPeriod);
                    commitDbState(
                      res.nextState,
                      tr(
                        `Đã sinh ${res.createdCount} công nợ tiền thuê gốc kỳ ${currentPeriod} (bỏ qua ${res.skippedDuplicates} bản trùng).`,
                        `Generated ${res.createdCount} master lease payables for ${currentPeriod} (${res.skippedDuplicates} duplicates skipped).`
                      )
                    );
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#00A982] hover:bg-[#007F64] text-white text-xs font-semibold cursor-pointer"
                >
                  {tr(`Sinh công nợ kỳ ${currentPeriod}`, `Generate AP001 (${currentPeriod})`)}
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F5F7FA] text-[#64748B] text-xs">
                  <tr>
                    <th className="text-left px-4 py-2.5">{tr('Mã HĐ', 'Code')}</th>
                    <th className="text-left px-4 py-2.5">{tr('Tòa nhà', 'Building')}</th>
                    <th className="text-right px-4 py-2.5">{tr('Giá thuê/tháng', 'Monthly Rent')}</th>
                    <th className="text-right px-4 py-2.5">{tr('Cọc đã giao', 'Deposit Paid')}</th>
                    <th className="text-left px-4 py-2.5">{tr('Cho thuê lại', 'Sublease')}</th>
                    <th className="text-left px-4 py-2.5">{tr('Thời hạn', 'Term')}</th>
                    <th className="text-left px-4 py-2.5">{tr('Trạng thái', 'Status')}</th>
                    <th className="text-right px-4 py-2.5">{tr('Thao tác', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {(db.masterLeases || []).map((ml) => {
                    const bld = db.buildings.find((b) => b.id === ml.buildingId);
                    const owner = (db.propertyOwners || []).find((o) => o.id === ml.ownerId);
                    return (
                      <tr key={ml.id}>
                        <td className="px-4 py-2.5 font-mono text-xs font-semibold">{ml.contractCode}</td>
                        <td className="px-4 py-2.5 text-xs">{bld?.name || ml.buildingId}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{fmt(ml.monthlyRent)}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{fmt(ml.depositPaidHeld)}</td>
                        <td className="px-4 py-2.5 text-xs">{ml.subleaseAllowed ? tr('Cho phép', 'Allowed') : tr('Không', 'No')}</td>
                        <td className="px-4 py-2.5 text-xs">{ml.startDate} → {ml.endDate}</td>
                        <td className="px-4 py-2.5 text-xs font-semibold">{getRoomStatusLabel(ml.status, lang)}</td>
                        <td className="px-4 py-2.5 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMasterLease(ml);
                              setShowMasterLeaseModal(true);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#E2E8F0] text-[11px] font-semibold text-[#102A43] hover:bg-[#F5F7FA] cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" /> {lang === 'en' ? 'Edit' : 'Sửa'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              exportMasterLeasePdf(ml, {
                                brandName: db.brandSettings.name,
                                ownerName: owner?.displayName || ml.ownerId,
                                buildingName: bld?.name || ml.buildingId,
                                lang,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#E2E8F0] text-[11px] font-semibold text-[#007F64] hover:bg-[#E5F8F2] cursor-pointer"
                          >
                            <Download className="w-3 h-3" /> PDF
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

        {section === 'brokers' && (
          <div className="space-y-4">
            <div className="bg-[#E5F8F2] border border-[#00A982]/30 rounded-xl p-4 text-xs text-[#007F64]">
              <strong>{tr('So sánh chi phí phòng trống và hoa hồng (ví dụ phòng 4 triệu):', 'Vacancy cost vs. commission (4M VND room example):')}</strong>{' '}
              {tr(
                `Phòng trống 30 ngày mất cơ hội ${fmt(vacancyDemo.opportunityCost)}, hoa hồng 50% là ${fmt(vacancyDemo.commissionAmount)} (chênh lệch ${fmt(vacancyDemo.netAdvantageVsWaiting)}). Ước tính kinh tế tham khảo — không cam kết chắc chắn môi giới sẽ lấp đầy phòng.`,
                `30 vacant days cost ${fmt(vacancyDemo.opportunityCost)} in opportunity loss versus ${fmt(vacancyDemo.commissionAmount)} at 50% commission (net advantage ${fmt(vacancyDemo.netAdvantageVsWaiting)}). Reference estimate only — broker placement is not guaranteed.`
              )}
            </div>
            <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-sm text-[#102A43]">
                  {tr(`Chính sách hoa hồng (${(db.commissionPolicies || []).length})`, `Commission Policies (${(db.commissionPolicies || []).length})`)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEditingPolicy(null);
                    setShowPolicyModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00A982] hover:bg-[#007F64] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {tr('Tạo chính sách', 'New Policy')}
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#F5F7FA] text-[#64748B] text-xs">
                    <tr>
                      <th className="text-left px-4 py-2.5">{tr('Mã', 'Code')}</th>
                      <th className="text-left px-4 py-2.5">{tr('Tên chính sách', 'Policy Name')}</th>
                      <th className="text-left px-4 py-2.5">{tr('Mô hình', 'Model')}</th>
                      <th className="text-right px-4 py-2.5">{tr('Tỷ lệ / Cố định', 'Rate / Fixed')}</th>
                      <th className="text-left px-4 py-2.5">{tr('Trạng thái', 'Status')}</th>
                      <th className="text-right px-4 py-2.5">{tr('Thao tác', 'Actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {(db.commissionPolicies || []).map((pol) => (
                      <tr key={pol.id}>
                        <td className="px-4 py-2.5 font-mono text-xs">{pol.policyCode}</td>
                        <td className="px-4 py-2.5 text-xs font-medium text-[#102A43]">{pol.name}</td>
                        <td className="px-4 py-2.5 text-xs text-[#64748B]">{getCommissionTypeLabel(pol.commissionType, lang)}</td>
                        <td className="px-4 py-2.5 text-right text-xs tabular-nums">
                          {pol.percentage > 0 ? `${pol.percentage}%` : ''}{pol.percentage > 0 && pol.fixedAmount > 0 ? ' + ' : ''}{pol.fixedAmount > 0 ? fmt(pol.fixedAmount) : ''}
                        </td>
                        <td className="px-4 py-2.5 text-xs font-semibold">
                          <span className={pol.active ? 'text-[#007F64]' : 'text-[#94A3B8]'}>
                            {pol.active ? getRoomStatusLabel('ACTIVE', lang) : getRoomStatusLabel('INACTIVE', lang)}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPolicy(pol);
                              setShowPolicyModal(true);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#E2E8F0] text-[11px] font-semibold text-[#102A43] hover:bg-[#F5F7FA] cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" /> {lang === 'en' ? 'Edit' : 'Sửa'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const nextPolicies = (db.commissionPolicies || []).map((p) =>
                                p.id === pol.id ? { ...p, active: !p.active, updatedAt: new Date().toISOString() } : p
                              );
                              commitDbState(
                                { ...db, commissionPolicies: nextPolicies, updatedAt: new Date().toISOString() },
                                !pol.active
                                  ? tr(`Đã bật chính sách ${pol.policyCode}.`, `Enabled policy ${pol.policyCode}.`)
                                  : tr(`Đã tắt chính sách ${pol.policyCode}.`, `Disabled policy ${pol.policyCode}.`)
                              );
                            }}
                            className="px-2 py-1 rounded border border-[#E2E8F0] text-[11px] font-semibold text-[#64748B] hover:bg-[#F5F7FA] cursor-pointer"
                          >
                            {pol.active ? (lang === 'en' ? 'Disable' : 'Tắt') : (lang === 'en' ? 'Enable' : 'Bật')}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E2E8F0] font-semibold text-sm text-[#102A43]">
                {lang === 'en' ? `Commission Approval & Payouts (${(db.commissionSnapshots || []).length})` : `Quản lý duyệt & chi trả hoa hồng (${(db.commissionSnapshots || []).length})`}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#F5F7FA] text-[#64748B] text-xs">
                    <tr>
                      <th className="text-left px-4 py-2.5">{tr('Mã hoa hồng', 'Code')}</th>
                      <th className="text-left px-4 py-2.5">{tr('Môi giới', 'Broker')}</th>
                      <th className="text-left px-4 py-2.5">{tr('Chính sách', 'Policy')}</th>
                      <th className="text-right px-4 py-2.5">{tr('Tổng', 'Total')}</th>
                      <th className="text-right px-4 py-2.5">{tr('Còn lại', 'Outstanding')}</th>
                      <th className="text-left px-4 py-2.5">{tr('Trạng thái', 'Status')}</th>
                      <th className="text-right px-4 py-2.5">{tr('Thao tác', 'Actions')}</th>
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
                          <td className="px-4 py-2.5 text-xs font-semibold">{getRoomStatusLabel(c.status, lang)}</td>
                          <td className="px-4 py-2.5 text-right space-x-1.5 whitespace-nowrap">
                            {(c.status === 'PENDING' || c.status === 'QUALIFIED') && (
                              <button
                                type="button"
                                onClick={() => {
                                  const res = approveCommission(db, c.id, currentUser);
                                  if (!res.ok) showToast(res.error, 'info');
                                  else commitDbState(res.nextState, tr(`Đã duyệt ${c.commissionCode} và tạo khoản phải trả.`, `Approved ${c.commissionCode} and generated payable.`));
                                }}
                                className="px-2.5 py-1 rounded bg-[#102A43] text-white text-[11px] font-semibold cursor-pointer"
                              >
                                {tr('Duyệt', 'Approve')}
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
                                  else commitDbState(res.nextState, tr(`Đã ghi nhận chi trả mẫu ${c.commissionCode}.`, `Recorded payout for ${c.commissionCode}.`));
                                }}
                                className="px-2.5 py-1 rounded bg-[#00A982] text-white text-[11px] font-semibold cursor-pointer"
                              >
                                {tr('Chi trả mẫu', 'Record Payout')}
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
              <span className="font-semibold text-sm text-[#102A43]">
                {tr(`Công nợ phải trả (${(db.payables || []).length})`, `Accounts Payable (${(db.payables || []).length})`)}
              </span>
              <button
                type="button"
                onClick={() => {
                  const res = generateRecurringPayablesForPeriod(db, currentPeriod);
                  commitDbState(
                    res.nextState,
                    tr(
                      `Đã sinh ${res.createdCount} chi phí định kỳ kỳ ${currentPeriod} (bỏ qua ${res.skippedDuplicates} bản trùng).`,
                      `Generated ${res.createdCount} recurring payables for ${currentPeriod} (${res.skippedDuplicates} duplicates skipped).`
                    )
                  );
                }}
                className="px-3 py-1.5 rounded-lg bg-[#00A982] text-white text-xs font-semibold cursor-pointer"
              >
                {tr(`Đồng bộ chi phí định kỳ ${currentPeriod}`, `Sync recurring costs (${currentPeriod})`)}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F5F7FA] text-[#64748B] text-xs">
                  <tr>
                    <th className="text-left px-4 py-2.5">{tr('Mã công nợ', 'Code')}</th>
                    <th className="text-left px-4 py-2.5">{tr('Nhà cung cấp', 'Vendor')}</th>
                    <th className="text-left px-4 py-2.5">{tr('Hạng mục', 'Category')}</th>
                    <th className="text-left px-4 py-2.5">{tr('Hạn trả', 'Due Date')}</th>
                    <th className="text-right px-4 py-2.5">{tr('Còn lại', 'Outstanding')}</th>
                    <th className="text-left px-4 py-2.5">{tr('Trạng thái', 'Status')}</th>
                    <th className="text-right px-4 py-2.5">{tr('Thao tác', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {(db.payables || []).slice(0, 20).map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-2.5 font-mono text-xs">{p.payableCode}</td>
                      <td className="px-4 py-2.5 text-xs">{p.supplierName}</td>
                      <td className="px-4 py-2.5 text-xs">{getPayableCategoryLabelLocalized(p.categoryCode, PAYABLE_CATEGORY_LABELS[p.categoryCode], lang)}</td>
                      <td className="px-4 py-2.5 text-xs">{p.dueDate}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums font-medium">{fmt(p.outstandingAmount)}</td>
                      <td className="px-4 py-2.5 text-xs font-semibold">{getRoomStatusLabel(p.paymentStatus, lang)}</td>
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
                              else commitDbState(res.nextState, tr(`Đã tất toán ${p.payableCode}.`, `Settled payable ${p.payableCode}.`));
                            }}
                            className="px-2.5 py-1 rounded bg-[#00A982] text-white text-[11px] font-semibold cursor-pointer"
                          >
                            {tr('Thanh toán', 'Mark Paid')}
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

        {section === 'approvals' && (
          <ApprovalWorkflowPanel
            db={db}
            currentUser={currentUser}
            defaultOrganizationId={defaultOrgId}
            externalItems={approvalItems}
            onCreateRequest={(item) => {
              setApprovalItems((prev) => [item, ...prev]);
              commitDbState(
                {
                  ...db,
                  approvalRequests: [
                    {
                      id: item.id,
                      organizationId: item.organizationId,
                      entityType: item.entityType,
                      entityId: item.entityId,
                      title: item.title,
                      amount: item.amount,
                      requestedBy: item.requestedBy,
                      status: 'PENDING',
                      createdAt: item.createdAt,
                    },
                    ...(db.approvalRequests || []),
                  ],
                  updatedAt: new Date().toISOString(),
                },
                lang === 'en' ? 'Submitted approval request to Level 1.' : 'Đã gửi tờ trình duyệt lên Cấp 1.'
              );
              if (cloudUser) {
                authFetch('/api/approval-requests', {
                  method: 'POST',
                  body: JSON.stringify({
                    id: item.id,
                    organizationId: cloudOrgId,
                    entityType: item.entityType,
                    entityId: item.entityId,
                    title: item.title,
                    amount: item.amount,
                  }),
                }).catch(() => {});
              }
            }}
            onDecision={(reqId, level, decision, comment) => {
              const nowIso = new Date().toISOString();
              setApprovalItems((prev) => {
                const exists = prev.find((i) => i.id === reqId);
                const baseList = exists
                  ? prev
                  : [
                      ...(db.approvalRequests || [])
                        .filter((r) => r.id === reqId)
                        .map((r) => ({
                          ...r,
                          currentLevel: 1,
                          steps: [
                            { level: 1, titleVi: 'Duyệt vận hành', titleEn: 'Operations Review', roleKey: 'operations_manager' as const, status: 'PENDING' as const },
                            { level: 2, titleVi: 'Kiểm soát tài chính', titleEn: 'Finance Verification', roleKey: 'accountant' as const, status: 'PENDING' as const },
                            { level: 3, titleVi: 'Phê duyệt giám đốc', titleEn: 'Director Sign-off', roleKey: 'org_admin' as const, status: 'PENDING' as const },
                          ],
                        })),
                      ...prev,
                    ];
                return baseList.map((item) => {
                  if (item.id !== reqId) return item;
                  const nextSteps = item.steps.map((s) =>
                    s.level === level
                      ? { ...s, status: decision, decidedBy: currentUser.fullName, decidedAt: nowIso, comment: comment || undefined }
                      : s
                  );
                  const isFinal = decision === 'APPROVED' && level >= 3;
                  const nextStatus = decision === 'REJECTED' ? 'REJECTED' : isFinal ? 'APPROVED' : 'PENDING';
                  const nextLevel = decision === 'APPROVED' && !isFinal ? level + 1 : level;
                  return { ...item, currentLevel: nextLevel, status: nextStatus, steps: nextSteps, decidedBy: currentUser.fullName, decidedAt: nowIso, note: comment || item.note };
                });
              });

              const isFinalApprove = decision === 'APPROVED' && level >= 3;
              const finalStatus = decision === 'REJECTED' ? 'REJECTED' : isFinalApprove ? 'APPROVED' : 'PENDING';
              commitDbState(
                {
                  ...db,
                  approvalRequests: (db.approvalRequests || []).map((r) =>
                    r.id === reqId
                      ? { ...r, status: finalStatus, decidedBy: currentUser.fullName, decidedAt: nowIso, note: comment || r.note }
                      : r
                  ),
                  updatedAt: nowIso,
                },
                decision === 'REJECTED'
                  ? (lang === 'en' ? 'Request rejected.' : 'Đã từ chối tờ trình.')
                  : isFinalApprove
                  ? (lang === 'en' ? 'Final approval completed.' : 'Đã phê duyệt hoàn tất 3 cấp.')
                  : (lang === 'en' ? `Approved Level ${level}, moved to Level ${level + 1}.` : `Đã duyệt Cấp ${level}, chuyển Cấp ${level + 1}.`)
              );

              if (cloudUser) {
                authFetch(`/api/approval-requests/${encodeURIComponent(reqId)}/decision`, {
                  method: 'POST',
                  body: JSON.stringify({ organizationId: cloudOrgId, decision, comment }),
                }).catch(() => {});
              }
            }}
          />
        )}

        {section === 'finance' && (
          <div className="space-y-4">
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-semibold text-sm text-[#102A43]">
                  {tr('Dự báo dòng tiền 30 ngày (Đầu kỳ + Thu dự kiến − Chi dự kiến)', '30-Day Cash Flow Forecast (Opening + Inflows − Outflows)')}
                </h2>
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
                      {getForecastScenarioLabel(sc, lang)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid sm:grid-cols-4 gap-4">
                <div className="p-3.5 rounded-xl bg-[#F5F7FA]"><div className="text-xs text-[#64748B]">{tr('Số dư đầu kỳ', 'Opening Cash')}</div><div className="font-bold text-[#102A43] mt-1 tabular-nums">{fmt(forecast30.openingCash)}</div></div>
                <div className="p-3.5 rounded-xl bg-[#E5F8F2]"><div className="text-xs text-[#007F64]">{tr('Thu dự kiến', 'Expected Inflows')}</div><div className="font-bold text-[#007F64] mt-1 tabular-nums">{fmt(forecast30.expectedInflows)}</div></div>
                <div className="p-3.5 rounded-xl bg-amber-50"><div className="text-xs text-amber-800">{tr('Chi dự kiến', 'Expected Outflows')}</div><div className="font-bold text-amber-800 mt-1 tabular-nums">{fmt(forecast30.expectedOutflows)}</div></div>
                <div className={`p-3.5 rounded-xl ${forecast30.hasNegativeCashAlert ? 'bg-red-50' : 'bg-[#102A43] text-white'}`}>
                  <div className="text-xs opacity-80">{tr('Cuối kỳ dự báo', 'Projected Closing')}</div>
                  <div className="font-bold mt-1 tabular-nums">{fmt(forecast30.projectedClosingCash)}</div>
                </div>
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
                <div className="text-xs font-semibold text-[#64748B]">{tr('Tiền cọc đã giao chủ sở hữu', 'Deposits Paid to Owners')}</div>
                <div className="text-2xl font-bold text-[#102A43] mt-2 tabular-nums">{fmt(depositSummary.depositsPaid)}</div>
                <div className="text-xs text-[#64748B] mt-1">{tr('Tách khỏi chi phí vận hành và doanh thu.', 'Separated from operating expenses and revenue.')}</div>
              </div>
              <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
                <div className="text-xs font-semibold text-[#64748B]">{tr('Tiền cọc đang giữ của cư dân', 'Deposits Held from Tenants')}</div>
                <div className="text-2xl font-bold text-[#007F64] mt-2 tabular-nums">{fmt(depositSummary.depositsReceived)}</div>
                <div className="text-xs text-[#64748B] mt-1">{tr('Không sử dụng để trả hoa hồng hoặc bù doanh thu.', 'Never used to pay commissions or offset revenue.')}</div>
              </div>
            </div>
            <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E2E8F0] font-semibold text-sm text-[#102A43]">
                {tr(`Biên bản đối soát chủ sở hữu (${(db.ownerSettlements || []).length})`, `Owner Settlement Statements (${(db.ownerSettlements || []).length})`)}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#F5F7FA] text-[#64748B] text-xs">
                    <tr>
                      <th className="text-left px-4 py-2.5">{tr('Mã', 'Code')}</th>
                      <th className="text-left px-4 py-2.5">{tr('Kỳ', 'Period')}</th>
                      <th className="text-left px-4 py-2.5">{tr('Chủ sở hữu', 'Owner')}</th>
                      <th className="text-right px-4 py-2.5">{tr('Phần chủ sở hữu', 'Owner Payable')}</th>
                      <th className="text-left px-4 py-2.5">{tr('Trạng thái', 'Status')}</th>
                      <th className="text-right px-4 py-2.5">PDF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {(db.ownerSettlements || []).map((st) => {
                      const owner = (db.propertyOwners || []).find((o) => o.id === st.ownerId);
                      const bld = db.buildings.find((b) => b.id === st.buildingId);
                      return (
                        <tr key={st.id}>
                          <td className="px-4 py-2.5 font-mono text-xs">{st.settlementCode}</td>
                          <td className="px-4 py-2.5 text-xs">{st.period}</td>
                          <td className="px-4 py-2.5 text-xs">{owner?.displayName || st.ownerId}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums font-bold text-[#007F64]">{fmt(st.ownerAmount)}</td>
                          <td className="px-4 py-2.5 text-xs font-semibold">{getRoomStatusLabel(st.status, lang)}</td>
                          <td className="px-4 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                exportSettlementPdf(st, {
                                  brandName: db.brandSettings.name,
                                  ownerName: owner?.displayName || st.ownerId,
                                  buildingName: bld?.name || st.buildingId,
                                  lang,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E2E8F0] text-[11px] font-semibold text-[#102A43] hover:bg-[#F5F7FA] cursor-pointer"
                            >
                              <Download className="w-3 h-3" /> PDF
                            </button>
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

        {section === 'capex' && (
          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E2E8F0] font-semibold text-sm text-[#102A43]">
              {tr('Dự án cải tạo và đầu tư tài sản (tách khỏi chi phí vận hành)', 'Renovation & Asset Improvement Projects (separated from operating costs)')}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F5F7FA] text-[#64748B] text-xs">
                  <tr>
                    <th className="text-left px-4 py-2.5">{tr('Mã', 'Code')}</th>
                    <th className="text-left px-4 py-2.5">{tr('Dự án', 'Project')}</th>
                    <th className="text-right px-4 py-2.5">{tr('Dự toán duyệt', 'Approved Budget')}</th>
                    <th className="text-right px-4 py-2.5">{tr('Thực chi', 'Actual Cost')}</th>
                    <th className="text-right px-4 py-2.5">{tr('Tăng thu kỳ vọng/tháng', 'Expected Uplift / mo')}</th>
                    <th className="text-left px-4 py-2.5">{tr('Trạng thái', 'Status')}</th>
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
                      <td className="px-4 py-2.5 text-xs font-semibold">{getRoomStatusLabel(rp.status, lang)}</td>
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
                  <option key={r.code} value={r.code}>
                    {r.code} — {lang === 'en' ? r.title : r.titleVi}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => handleDownloadCsv(`nestra-${currentReport.code}.csv`, exportReportCsv(currentReport))}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-[#00A982] text-white text-xs font-semibold cursor-pointer"
              >
                <Download className="w-4 h-4" /> {tr(`Xuất CSV (${currentReport.code})`, `Export CSV (${currentReport.code})`)}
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
              {tr('Trợ lý vận hành NESTRA (đọc dữ liệu trực tiếp từ hệ thống)', 'NESTRA Operator Assistant (reads live system data)')}
            </div>
            <div className="flex flex-wrap gap-2">
              {(lang === 'en'
                ? [
                    'How much do I owe property owners this month?',
                    'Which building is losing money?',
                    'How much security deposit am I holding?',
                    'How much commission do I still owe?',
                    'Will I run short of cash in the next 30 days?',
                    'Which rooms are currently vacant?',
                  ]
                : [
                    'Tháng này tôi phải trả bao nhiêu tiền cho chủ nhà?',
                    'Tòa nhà nào đang kinh doanh lỗ?',
                    'Tôi đang giữ bao nhiêu tiền cọc?',
                    'Tôi còn nợ hoa hồng bao nhiêu?',
                    'Trong 30 ngày tới tôi có thiếu tiền mặt không?',
                    'Phòng nào đang trống?',
                  ]
              ).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => {
                    setAiInput(q);
                    setAiAnswer(answerOperatorAIQuestion(db, currentUser, q, lang));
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
                placeholder={tr('Đặt câu hỏi tài chính hoặc vận hành...', 'Ask a finance or operations question...')}
              />
              <button
                type="button"
                onClick={() => setAiAnswer(answerOperatorAIQuestion(db, currentUser, aiInput, lang))}
                className="h-10 px-4 rounded-lg bg-[#102A43] text-white text-sm font-semibold cursor-pointer"
              >
                {tr('Truy vấn', 'Run Query')}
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
                  <span className="inline-flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5 text-[#00A982]" /> {tr('Nguồn:', 'Source:')} {aiAnswer.sourceLabel}</span>
                  <span>{aiAnswer.safetyNote}</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {showMasterLeaseModal && (
        <MasterLeaseFormModal
          existing={editingMasterLease}
          buildings={db.buildings}
          owners={db.propertyOwners || []}
          defaultOrganizationId={defaultOrgId}
          onClose={() => {
            setShowMasterLeaseModal(false);
            setEditingMasterLease(null);
          }}
          onSave={(payload) => {
            const scope: OperatingScope = {
              buildingId: payload.buildingId,
              scopeKind: payload.scopeKind,
              floorNumbers:
                payload.scopeKind === 'FLOORS'
                  ? payload.floorNumbersText.split(',').map((x) => Number(x.trim())).filter((n) => Number.isFinite(n))
                  : undefined,
              roomIds:
                payload.scopeKind === 'ROOMS'
                  ? payload.roomIdsText.split(',').map((x) => x.trim()).filter(Boolean)
                  : undefined,
            };
            const owner = (db.propertyOwners || []).find((o) => o.id === payload.ownerId);
            const bld = db.buildings.find((b) => b.id === payload.buildingId);

            if (!payload.isEdit) {
              const res = createMasterLease(
                db,
                {
                  contractCode: payload.contractCode,
                  organizationId: payload.organizationId,
                  ownerId: payload.ownerId,
                  buildingId: payload.buildingId,
                  scopes: [scope],
                  startDate: payload.startDate,
                  endDate: payload.endDate,
                  monthlyRent: payload.monthlyRent,
                  paymentCycle: payload.paymentCycle,
                  dueDay: payload.dueDay,
                  prepaidMonths: payload.prepaidMonths,
                  depositPaidAmount: payload.depositPaidAmount,
                  rentFreeDays: payload.rentFreeDays,
                  renovationGraceDays: payload.renovationGraceDays,
                  escalationType: payload.escalationType,
                  escalationValue: payload.escalationValue,
                  escalationCapPercent: payload.escalationCapPercent,
                  subleaseAllowed: payload.subleaseAllowed,
                  renovationAllowed: payload.renovationAllowed,
                  activateImmediately: payload.status === 'ACTIVE',
                  notes: payload.notes,
                },
                currentUser
              );
              if (!res.ok) return { ok: false, error: res.error };
              commitDbState(res.nextState, lang === 'en' ? `Created Master Lease ${res.lease.contractCode}.` : `Đã tạo Master Lease ${res.lease.contractCode}.`);
              if (cloudUser) {
                authFetch('/api/master-leases', {
                  method: 'POST',
                  body: JSON.stringify({
                    ...res.lease,
                    organizationId: cloudOrgId,
                    ownerName: owner?.displayName || '',
                    buildingName: bld?.name || '',
                  }),
                }).catch(() => {});
              }
              return { ok: true };
            }

            const nowIso = new Date().toISOString();
            let updatedLease: MasterLease | null = null;
            const nextLeases = (db.masterLeases || []).map((ml) => {
              if (ml.id !== payload.id) return ml;
              const nextVersion = ml.version + 1;
              updatedLease = {
                ...ml,
                contractCode: payload.contractCode,
                ownerId: payload.ownerId,
                buildingId: payload.buildingId,
                scopes: [scope],
                startDate: payload.startDate,
                endDate: payload.endDate,
                monthlyRent: payload.monthlyRent,
                paymentCycle: payload.paymentCycle,
                dueDay: payload.dueDay,
                prepaidMonths: payload.prepaidMonths,
                depositPaidAmount: payload.depositPaidAmount,
                depositPaidHeld: payload.depositPaidAmount,
                rentFreeDays: payload.rentFreeDays,
                renovationGraceDays: payload.renovationGraceDays,
                escalationType: payload.escalationType,
                escalationValue: payload.escalationValue,
                escalationCapPercent: payload.escalationCapPercent,
                subleaseAllowed: payload.subleaseAllowed,
                renovationAllowed: payload.renovationAllowed,
                status: payload.status,
                notes: payload.notes,
                version: nextVersion,
                versions: [
                  ...ml.versions,
                  {
                    version: nextVersion,
                    changedAt: nowIso,
                    changedBy: currentUser.fullName,
                    reason: lang === 'en' ? 'Updated via ERP form' : 'Cập nhật qua form ERP',
                    monthlyRent: payload.monthlyRent,
                    endDate: payload.endDate,
                    subleaseAllowed: payload.subleaseAllowed,
                  },
                ],
                updatedAt: nowIso,
              };
              return updatedLease;
            });

            if (updatedLease) {
              const target = updatedLease as MasterLease;
              const rebuiltSchedules = [
                ...generateMasterLeaseSchedule(target),
                ...(db.masterLeaseSchedules || []).filter((s) => s.masterLeaseId !== target.id),
              ];
              commitDbState(
                { ...db, masterLeases: nextLeases, masterLeaseSchedules: rebuiltSchedules, updatedAt: nowIso },
                lang === 'en' ? `Updated Master Lease ${target.contractCode}.` : `Đã cập nhật Master Lease ${target.contractCode}.`
              );
              if (cloudUser) {
                authFetch('/api/master-leases', {
                  method: 'POST',
                  body: JSON.stringify({
                    ...target,
                    organizationId: cloudOrgId,
                    ownerName: owner?.displayName || '',
                    buildingName: bld?.name || '',
                  }),
                }).catch(() => {});
              }
            }
            return { ok: true };
          }}
        />
      )}

      {showPolicyModal && (
        <CommissionPolicyFormModal
          existing={editingPolicy}
          defaultOrganizationId={defaultOrgId}
          onClose={() => {
            setShowPolicyModal(false);
            setEditingPolicy(null);
          }}
          onSave={(policy, isEdit) => {
            const nextPolicies = isEdit
              ? (db.commissionPolicies || []).map((p) => (p.id === policy.id ? policy : p))
              : [policy, ...(db.commissionPolicies || [])];
            commitDbState(
              { ...db, commissionPolicies: nextPolicies, updatedAt: new Date().toISOString() },
              isEdit
                ? (lang === 'en' ? `Updated policy ${policy.policyCode}.` : `Đã cập nhật chính sách ${policy.policyCode}.`)
                : (lang === 'en' ? `Created policy ${policy.policyCode}.` : `Đã tạo chính sách ${policy.policyCode}.`)
            );
            if (cloudUser) {
              authFetch('/api/commission-policies', {
                method: 'POST',
                body: JSON.stringify({ ...policy, organizationId: cloudOrgId }),
              }).catch(() => {});
            }
          }}
        />
      )}
    </div>
  );
}
