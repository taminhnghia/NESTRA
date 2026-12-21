import { useState } from 'react';
import {
  ShieldCheck,
  Database,
  RefreshCw,
  DollarSign,
  Briefcase,
  Activity,
  Download,
  AlertTriangle,
} from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import type { MasterDataDomain, ModerationCaseStatus, PartnerApplicationStatus } from '../types/v22';
import { transitionPartnerApplication, revokeDistributionGrant } from '../services/partnerService';
import { summarizeCommercialRevenue, reverseAffiliateCommission } from '../services/monetizationService';
import { transitionModerationCase } from '../services/moderationService';
import { upsertMasterDataEntry, toggleMasterDataActive, exportMasterDataJson } from '../services/masterDataService';
import {
  NESTRA_PRO_CONTRACT_VERSION,
  runMockNestraProSync,
  resolveNestraProConflict,
} from '../services/nestraProSyncService';
import { getDeploymentEnvironment, getAuthMethodsReadiness } from '../services/accountService';
import { getDataMode } from '../config/runtimeConfig';
import { BRAND } from '../config/brand';
import { BETA_QA_SCENARIOS } from '../services/supportFeedbackService';
import { formatVND } from '../utils/format';

export default function AdminV22Panel() {
  const { db, currentUser, commitDbState, showToast } = useAppStore();
  const { lang } = useLanguage();
  const [subTab, setSubTab] = useState<
    'partners' | 'commercial' | 'moderation' | 'master_data' | 'pro_sync' | 'health' | 'qa_center'
  >('partners');

  // Master data quick-add state
  const [mdDomain, setMdDomain] = useState<MasterDataDomain>('REGION');
  const [mdCode, setMdCode] = useState('');
  const [mdVi, setMdVi] = useState('');
  const [mdEn, setMdEn] = useState('');

  const revenue = summarizeCommercialRevenue(db);
  const deployEnv = getDeploymentEnvironment();
  const authMethods = getAuthMethodsReadiness();

  const handlePartnerAction = (id: string, next: PartnerApplicationStatus, note: string) => {
    const res = transitionPartnerApplication(db, id, next, currentUser.id, note);
    if (!res.ok) return showToast(res.error, 'info');
    commitDbState(res.nextState, `${id} → ${next}`);
  };

  const handleRevokeGrant = (id: string) => {
    const res = revokeDistributionGrant(db, id, 'Admin demo revocation');
    if (!res.ok) return showToast(res.error, 'info');
    commitDbState(res.nextState, lang === 'en' ? 'Grant revoked (history preserved).' : 'Đã thu hồi ủy quyền (giữ nguyên lịch sử).');
  };

  const handleModerationAction = (id: string, next: ModerationCaseStatus, confirmViolation: boolean) => {
    const res = transitionModerationCase(
      db,
      id,
      next,
      currentUser.fullName,
      `Admin chuyển trạng thái sang ${next}`,
      confirmViolation
    );
    if (!res.ok) return showToast(res.error, 'info');
    commitDbState(res.nextState, `${lang === 'en' ? 'Case updated' : 'Đã cập nhật hồ sơ'}: ${next}`);
  };

  const handleAddMasterData = (e: React.FormEvent) => {
    e.preventDefault();
    const res = upsertMasterDataEntry(db, {
      domain: mdDomain,
      code: mdCode,
      labelVi: mdVi,
      labelEn: mdEn,
    });
    if (!res.ok) return showToast(res.error, 'info');
    commitDbState(res.nextState, lang === 'en' ? 'Master data added.' : 'Đã thêm dữ liệu chuẩn.');
    setMdCode('');
    setMdVi('');
    setMdEn('');
  };

  const handleExportMasterData = () => {
    const json = exportMasterDataJson(db);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nestra-master-data-v${db.schemaVersion}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRunMockSync = (testForbidden: boolean) => {
    const res = runMockNestraProSync(db, {
      direction: 'PULL',
      mode: 'MANUAL',
      idempotencyKey: testForbidden ? `blocked-${Date.now()}` : `manual-${Date.now()}`,
      samplePayload: testForbidden ? { roomId: 'rm-1', cccd: 'BLOCKED_TEST' } : { roomId: 'rm-1', status: 'AVAILABLE' },
    });
    commitDbState(res.nextState, res.log.summary);
  };

  const tabs = [
    { id: 'partners' as const, icon: Briefcase, vi: 'Đối tác & Ủy quyền', en: 'Partners & Grants' },
    { id: 'commercial' as const, icon: DollarSign, vi: 'Thương mại & Affiliate', en: 'Commercial & Affiliate' },
    { id: 'moderation' as const, icon: ShieldCheck, vi: 'Kiểm duyệt (6 trạng thái)', en: 'Moderation Cases' },
    { id: 'master_data' as const, icon: Database, vi: 'Dữ liệu chuẩn', en: 'Master Data' },
    { id: 'pro_sync' as const, icon: RefreshCw, vi: 'NESTRA Pro Bridge', en: 'NESTRA Pro Bridge' },
    { id: 'health' as const, icon: Activity, vi: 'Sức khỏe hệ thống', en: 'System Health' },
    { id: 'qa_center' as const, icon: ShieldCheck, vi: 'Beta QA Center', en: 'Beta QA Center' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                subTab === t.id
                  ? 'bg-[#102A43] text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:border-[#00A982]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {lang === 'en' ? t.en : t.vi}
            </button>
          );
        })}
      </div>

      {subTab === 'partners' && (
        <div className="grid lg:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <h3 className="font-bold text-[#102A43] text-sm">
              {lang === 'en' ? 'Partner Applications' : 'Hồ sơ đối tác'} ({(db.partnerApplications || []).length})
            </h3>
            {(db.partnerApplications || []).map((a) => (
              <div key={a.id} className="border border-slate-200 rounded-xl p-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#102A43]">{a.businessName}</span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 font-semibold">{a.status}</span>
                </div>
                <p className="text-slate-500">
                  {a.category} · {a.city} · {a.email}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {a.status === 'SUBMITTED' && (
                    <button
                      onClick={() => handlePartnerAction(a.id, 'UNDER_REVIEW', 'Bắt đầu rà soát hồ sơ')}
                      className="px-2.5 py-1 rounded-lg bg-sky-600 text-white font-medium"
                    >
                      {lang === 'en' ? 'Start review' : 'Rà soát'}
                    </button>
                  )}
                  {a.status === 'UNDER_REVIEW' && (
                    <>
                      <button
                        onClick={() =>
                          handlePartnerAction(a.id, 'APPROVED', 'Đã duyệt đối tác (không tự cấp huy hiệu xác minh).')
                        }
                        className="px-2.5 py-1 rounded-lg bg-[#00A982] text-white font-medium"
                      >
                        {lang === 'en' ? 'Approve' : 'Duyệt'}
                      </button>
                      <button
                        onClick={() => handlePartnerAction(a.id, 'REJECTED', 'Thiếu chứng từ ủy quyền')}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-medium"
                      >
                        {lang === 'en' ? 'Reject' : 'Từ chối'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <h3 className="font-bold text-[#102A43] text-sm">
              {lang === 'en' ? 'Distribution Grants' : 'Ủy quyền phân phối'} ({(db.distributionGrants || []).length})
            </h3>
            {(db.distributionGrants || []).map((g) => (
              <div key={g.id} className="border border-slate-200 rounded-xl p-3 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#102A43]">{g.granteeName}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full font-semibold ${
                      g.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {g.status}
                  </span>
                </div>
                <p className="text-slate-500">
                  {g.grantorOwnerName} · {g.effectiveFrom} → {g.expiresAt}
                </p>
                {g.status === 'ACTIVE' && (
                  <button
                    onClick={() => handleRevokeGrant(g.id)}
                    className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-medium"
                  >
                    {lang === 'en' ? 'Revoke grant' : 'Thu hồi ủy quyền'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'commercial' && (
        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
              <p className="text-xs text-amber-800">{lang === 'en' ? 'Demo Sandbox Revenue' : 'Doanh thu Demo Sandbox'}</p>
              <p className="text-lg font-extrabold text-amber-900">{formatVND(revenue.demoSandboxRevenueVnd)}</p>
              <p className="text-[11px] text-amber-700">{revenue.demoOrderCount} demo orders</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-xs text-slate-500">{lang === 'en' ? 'Verified Real Revenue' : 'Doanh thu thực đã xác thực'}</p>
              <p className="text-lg font-extrabold text-[#102A43]">{formatVND(revenue.verifiedRealRevenueVnd)}</p>
              <p className="text-[11px] text-slate-500">{revenue.verifiedOrderCount} verified orders</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-xs text-slate-500">{lang === 'en' ? 'Active Promotions' : 'Quảng bá đang chạy'}</p>
              <p className="text-lg font-extrabold text-[#007F64]">
                {(db.listingPromotions || []).filter((p) => p.status === 'ACTIVE').length}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-xs text-slate-500">{lang === 'en' ? 'Affiliate Events' : 'Sự kiện Affiliate'}</p>
              <p className="text-lg font-extrabold text-[#102A43]">{(db.affiliateReferrals || []).length}</p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
            <h3 className="font-bold text-[#102A43] text-sm">
              {lang === 'en' ? 'Affiliate Commissions (Demo)' : 'Hoa hồng Affiliate (Demo)'}
            </h3>
            {(db.affiliateReferrals || []).map((ev) => (
              <div key={ev.id} className="border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-bold text-[#102A43]">{ev.referralCode}</span> · {ev.eventType} · {ev.commissionStatus}
                  <p className="text-slate-500">{ev.dedupeKey}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#007F64]">{formatVND(ev.commissionAmountVnd)}</span>
                  {ev.commissionStatus === 'QUALIFIED' && (
                    <button
                      onClick={() => {
                        const r = reverseAffiliateCommission(db, ev.id, 'Admin demo reversal');
                        if (r.ok) commitDbState(r.nextState, 'Đã hoàn/đảo hoa hồng demo.');
                      }}
                      className="px-2 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-medium"
                    >
                      {lang === 'en' ? 'Reverse' : 'Đảo hoa hồng'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'moderation' && (
        <div className="space-y-3">
          {(db.moderationCases || []).map((c) => (
            <div key={c.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-[#102A43]">{c.caseCode}</span> · {c.entityLabel}
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 font-semibold">{c.status}</span>
              </div>
              <p className="text-slate-600">{c.summary}</p>
              <p className="text-slate-500">
                {lang === 'en' ? 'Reports' : 'Số phản ánh'}: {c.reportCount} ·{' '}
                {lang === 'en' ? 'Outcome confirmed' : 'Xác nhận vi phạm'}: {c.outcomeConfirmed ? 'YES' : 'NO'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {c.status === 'OPEN' && (
                  <button
                    onClick={() => handleModerationAction(c.id, 'IN_REVIEW', false)}
                    className="px-2.5 py-1 rounded-lg bg-sky-600 text-white font-medium"
                  >
                    IN_REVIEW
                  </button>
                )}
                {(c.status === 'IN_REVIEW' || c.status === 'WAITING_INFORMATION') && (
                  <>
                    <button
                      onClick={() => handleModerationAction(c.id, 'WAITING_INFORMATION', false)}
                      className="px-2.5 py-1 rounded-lg bg-amber-500 text-white font-medium"
                    >
                      WAITING_INFO
                    </button>
                    <button
                      onClick={() => handleModerationAction(c.id, 'RESOLVED', true)}
                      className="px-2.5 py-1 rounded-lg bg-[#00A982] text-white font-medium"
                    >
                      RESOLVED
                    </button>
                    <button
                      onClick={() => handleModerationAction(c.id, 'DISMISSED', false)}
                      className="px-2.5 py-1 rounded-lg bg-slate-600 text-white font-medium"
                    >
                      DISMISSED
                    </button>
                  </>
                )}
                {(c.status === 'RESOLVED' || c.status === 'DISMISSED') && (
                  <button
                    onClick={() => handleModerationAction(c.id, 'APPEALED', false)}
                    className="px-2.5 py-1 rounded-lg bg-purple-600 text-white font-medium"
                  >
                    APPEALED
                  </button>
                )}
              </div>
              <div className="pt-2 border-t border-slate-100 space-y-1 text-[11px] text-slate-500">
                {c.history.slice(-3).map((h, i) => (
                  <p key={i}>
                    • [{h.toStatus}] {h.actorName}: {h.note}
                  </p>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {subTab === 'master_data' && (
        <div className="space-y-4">
          <form onSubmit={handleAddMasterData} className="bg-white border border-slate-200 rounded-2xl p-4 grid sm:grid-cols-5 gap-2">
            <select
              value={mdDomain}
              onChange={(e) => setMdDomain(e.target.value as MasterDataDomain)}
              className="border border-slate-200 rounded-xl px-2.5 py-2 text-xs"
            >
              <option value="REGION">REGION</option>
              <option value="PROPERTY_TYPE">PROPERTY_TYPE</option>
              <option value="FEE_METHOD">FEE_METHOD</option>
              <option value="SERVICE_CATEGORY">SERVICE_CATEGORY</option>
              <option value="REPORT_REASON">REPORT_REASON</option>
            </select>
            <input
              required
              value={mdCode}
              onChange={(e) => setMdCode(e.target.value)}
              placeholder="CODE"
              className="border border-slate-200 rounded-xl px-2.5 py-2 text-xs"
            />
            <input
              required
              value={mdVi}
              onChange={(e) => setMdVi(e.target.value)}
              placeholder="Nhãn VI"
              className="border border-slate-200 rounded-xl px-2.5 py-2 text-xs"
            />
            <input
              required
              value={mdEn}
              onChange={(e) => setMdEn(e.target.value)}
              placeholder="Label EN"
              className="border border-slate-200 rounded-xl px-2.5 py-2 text-xs"
            />
            <button type="submit" className="rounded-xl bg-[#00A982] text-white text-xs font-semibold px-3 py-2">
              {lang === 'en' ? 'Add' : 'Thêm'}
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-[#102A43] text-sm">
                {lang === 'en' ? 'Master Data Entries' : 'Danh mục dữ liệu chuẩn'} ({(db.masterDataEntries || []).length})
              </h3>
              <button
                onClick={handleExportMasterData}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium hover:border-[#00A982]"
              >
                <Download className="w-3.5 h-3.5" />
                Export JSON
              </button>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {(db.masterDataEntries || []).map((e) => (
                <div key={e.id} className="border border-slate-200 rounded-xl p-2.5 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-[#102A43]">{e.code} <span className="font-normal text-slate-400">v{e.version}</span></p>
                    <p className="text-slate-600">{lang === 'en' ? e.labelEn : e.labelVi}</p>
                    <p className="text-[11px] text-slate-400">{e.domain}</p>
                  </div>
                  <button
                    onClick={() => commitDbState(toggleMasterDataActive(db, e.id))}
                    className={`px-2 py-0.5 rounded-full font-semibold ${
                      e.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {e.active ? 'ON' : 'OFF'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'pro_sync' && (
        <div className="space-y-4">
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <p className="font-bold text-amber-900 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                NESTRA Pro Sync Bridge v{NESTRA_PRO_CONTRACT_VERSION} — DECOUPLED_INTERFACE_ONLY
              </p>
              <p className="text-amber-800">
                {lang === 'en'
                  ? 'NOT connected to production NESTRA Pro. Forbidden fields (CCCD, private contracts, debt ledger, smart locks, cameras) are strictly blocked.'
                  : 'CHƯA kết nối thật với NESTRA Pro. Tự động chặn các trường nhạy cảm (CCCD, hợp đồng riêng, công nợ, khóa thông minh, camera).'}
              </p>
            </div>
            <div className="flex gap-2 shrink-0">
              <button
                onClick={() => handleRunMockSync(false)}
                className="px-3 py-1.5 rounded-lg bg-[#102A43] text-white font-semibold"
              >
                {lang === 'en' ? 'Mock Sync' : 'Chạy Sync mô phỏng'}
              </button>
              <button
                onClick={() => handleRunMockSync(true)}
                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold"
              >
                {lang === 'en' ? 'Test Forbidden Guard' : 'Test chặn trường cấm'}
              </button>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
              <h3 className="font-bold text-[#102A43] text-sm">Conflicts ({(db.nestraProConflicts || []).length})</h3>
              {(db.nestraProConflicts || []).map((c) => (
                <div key={c.id} className="border border-slate-200 rounded-xl p-3 text-xs space-y-1.5">
                  <p className="font-semibold text-[#102A43]">
                    {c.localEntityId} ↔ {c.externalEntityId} · {c.field}
                  </p>
                  <p className="text-slate-600">
                    Local: <b>{c.localValue}</b> | External: <b>{c.externalValue}</b>
                  </p>
                  {c.resolution ? (
                    <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
                      Resolved: {c.resolution}
                    </span>
                  ) : (
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          const r = resolveNestraProConflict(db, c.id, 'KEEP_LOCAL');
                          if (r.ok) commitDbState(r.nextState, 'Đã giữ giá trị nội bộ.');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#102A43] text-white"
                      >
                        KEEP_LOCAL
                      </button>
                      <button
                        onClick={() => {
                          const r = resolveNestraProConflict(db, c.id, 'ACCEPT_EXTERNAL');
                          if (r.ok) commitDbState(r.nextState, 'Đã chấp nhận giá trị bên ngoài.');
                        }}
                        className="px-2.5 py-1 rounded-lg border border-slate-300"
                      >
                        ACCEPT_EXTERNAL
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
              <h3 className="font-bold text-[#102A43] text-sm">Sync Logs ({(db.nestraProSyncLogs || []).length})</h3>
              {(db.nestraProSyncLogs || []).slice(0, 6).map((l) => (
                <div key={l.id} className="border border-slate-200 rounded-xl p-2.5 text-xs space-y-0.5">
                  <div className="flex items-center justify-between font-semibold">
                    <span>{l.mode} · {l.direction}</span>
                    <span className={l.status === 'BLOCKED_FORBIDDEN_FIELDS' ? 'text-rose-700' : 'text-[#007F64]'}>
                      {l.status}
                    </span>
                  </div>
                  <p className="text-slate-600">{l.summary}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'health' && (
        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2 text-xs">
            <h3 className="font-bold text-[#102A43] text-sm">Runtime Environment (No Secrets)</h3>
            <p>Version: <b>{BRAND.version}-beta</b></p>
            <p>Deploy Env: <b>{deployEnv}</b></p>
            <p>Data Mode: <b>{getDataMode()}</b></p>
            <p>Schema Version: <b>v{db.schemaVersion}</b></p>
            <p>Migration Entries: <b>{(db.migrationHistory || []).length}</b></p>
            <p>Feedback Saved (local): <b>{(db.betaFeedbacks || []).length}</b></p>
            <p>Support Tickets (local): <b>{(db.supportTickets || []).length}</b></p>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2 text-xs">
            <h3 className="font-bold text-[#102A43] text-sm">Auth Provider Readiness</h3>
            {authMethods.map((m) => (
              <div key={m.method} className="flex items-start justify-between gap-2 border-b border-slate-100 pb-1.5 last:border-0">
                <div>
                  <p className="font-semibold text-[#102A43]">{lang === 'en' ? m.labelEn : m.labelVi}</p>
                  <p className="text-slate-500">{lang === 'en' ? m.noteEn : m.noteVi}</p>
                </div>
                <span className="shrink-0 px-2 py-0.5 rounded-full bg-slate-100 font-semibold text-[10px]">
                  {m.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'qa_center' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-[#102A43] text-sm">
                Beta QA Center — {BETA_QA_SCENARIOS.length} {lang === 'en' ? 'UAT scenarios' : 'kịch bản UAT'}
              </h3>
              <p className="text-xs text-slate-500">
                {lang === 'en'
                  ? 'Honest status: items needing real browser/Vercel checks remain MANUAL_VERIFICATION_REQUIRED.'
                  : 'Trạng thái trung thực: các mục cần kiểm thử trên trình duyệt/Vercel giữ nguyên MANUAL_VERIFICATION_REQUIRED.'}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
              VERCEL BETA READY · v{BRAND.version}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-slate-500 border-b border-slate-200">
                  <th className="py-2 pr-2">ID</th>
                  <th className="py-2 pr-2">{lang === 'en' ? 'Scenario' : 'Kịch bản'}</th>
                  <th className="py-2 pr-2">Route</th>
                  <th className="py-2 pr-2">{lang === 'en' ? 'Status' : 'Trạng thái'}</th>
                  <th className="py-2">{lang === 'en' ? 'Note' : 'Ghi chú'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {BETA_QA_SCENARIOS.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2 pr-2 font-mono font-semibold text-[#102A43]">{s.id}</td>
                    <td className="py-2 pr-2 font-medium text-[#0F172A]">{lang === 'en' ? s.titleEn : s.titleVi}</td>
                    <td className="py-2 pr-2 font-mono text-slate-500">{s.route}</td>
                    <td className="py-2 pr-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          s.status === 'PASSED'
                            ? 'bg-emerald-50 text-emerald-700'
                            : s.status === 'FAILED'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="py-2 text-slate-500">{lang === 'en' ? s.noteEn : s.noteVi}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
