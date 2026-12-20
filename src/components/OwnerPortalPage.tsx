import { useMemo, useState } from 'react';
import { Building2, Download, FileText, Landmark, ShieldCheck, Wallet, ArrowLeft } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { resolveOwnerPortalScope } from '../services/ownerService';
import { useLanguage } from '../contexts/LanguageContext';
import { getRoomStatusLabel } from '../i18n/labels';
import { exportMasterLeasePdf, exportSettlementPdf } from '../utils/pdfExport';

const fmt = (n: number) => `${Math.round(n).toLocaleString('vi-VN')} ₫`;
const fmtDate = (iso: string) => {
  if (!iso) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return y && m && d ? `${d}/${m}/${y}` : iso;
};

type OwnerTab = 'overview' | 'properties' | 'agreements' | 'payments' | 'settlements' | 'documents';

export default function OwnerPortalPage({
  initialSection,
  onNavigatePath,
}: {
  initialSection?: string;
  onNavigatePath: (path: string) => void;
}) {
  const { db, currentUser } = useAppStore();
  const { lang, t } = useLanguage();
  const [tab, setTab] = useState<OwnerTab>(() => {
    if (initialSection === 'properties' || initialSection === 'agreements' || initialSection === 'payments' || initialSection === 'settlements' || initialSection === 'documents') {
      return initialSection;
    }
    return 'overview';
  });

  const scope = useMemo(() => resolveOwnerPortalScope(db, currentUser), [db, currentUser]);

  if (!scope) {
    return (
      <div className="max-w-[760px] mx-auto px-4 py-16">
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-8 text-center space-y-4">
          <ShieldCheck className="w-10 h-10 text-[#00A982] mx-auto" />
          <h1 className="text-xl font-bold text-[#102A43]">{t.ownerPortalTitle}</h1>
          <p className="text-sm text-[#64748B]">
            {t.ownerEmptyDesc}
          </p>
          <button
            type="button"
            onClick={() => onNavigatePath('/')}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl border border-[#E2E8F0] text-sm font-medium text-[#102A43] hover:bg-[#F5F7FA] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> {t.backHome}
          </button>
        </div>
      </div>
    );
  }

  const tabs: Array<{ key: OwnerTab; label: string }> = [
    { key: 'overview', label: t.ownerTabOverview },
    { key: 'properties', label: t.ownerTabProperties(scope.properties.length) },
    { key: 'agreements', label: t.ownerTabAgreements },
    { key: 'payments', label: t.ownerTabPayments },
    { key: 'settlements', label: t.ownerTabSettlements },
    { key: 'documents', label: t.ownerTabDocuments },
  ];

  return (
    <div className="min-h-screen bg-[#F5F7FA] pb-16">
      <div className="bg-[#102A43] text-white">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-7 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-[#5EEAD4]">
              {t.footerEcoOwner} · {t.ownerPortalBadge}
            </div>
            <h1 className="text-2xl font-bold mt-1">{scope.primaryOwner.displayName}</h1>
            <p className="text-sm text-slate-300 mt-1">
              {t.ownerCodeLabel}: {scope.primaryOwner.ownerCode}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {tabs.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setTab(item.key);
                  onNavigatePath(item.key === 'overview' ? '/owner/dashboard' : `/owner/${item.key}`);
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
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
        {/* Privacy banner */}
        <div className="bg-[#E5F8F2] border border-[#00A982]/30 rounded-xl px-4 py-3 text-xs text-[#007F64] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>{t.ownerPrivacyBanner}</span>
        </div>

        {tab === 'overview' && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: lang === 'en' ? 'Owned Properties' : 'Bất động sản sở hữu', value: String(scope.properties.length), icon: Building2 },
                { label: lang === 'en' ? 'Expected Receivable' : 'Khoản dự kiến nhận', value: fmt(scope.expectedReceivable), icon: Wallet },
                { label: lang === 'en' ? 'Received Amount' : 'Đã nhận', value: fmt(scope.receivedAmount), icon: Landmark },
                { label: lang === 'en' ? 'Deposits Held' : 'Tiền cọc đang giữ', value: fmt(scope.depositsHeld), icon: FileText },
              ].map((kpi) => (
                <div key={kpi.label} className="bg-white border border-[#E2E8F0] rounded-xl p-4">
                  <div className="flex items-center justify-between text-[#64748B] text-xs font-medium">
                    <span>{kpi.label}</span>
                    <kpi.icon className="w-4 h-4 text-[#00A982]" />
                  </div>
                  <div className="mt-2 text-lg font-bold text-[#102A43] tabular-nums">{kpi.value}</div>
                </div>
              ))}
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E2E8F0] font-semibold text-sm text-[#102A43]">
                Hợp đồng thuê đầu vào / Thỏa thuận gần nhất
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#F5F7FA] text-[#64748B] text-xs">
                    <tr>
                      <th className="text-left px-4 py-2.5">Mã HĐ</th>
                      <th className="text-left px-4 py-2.5">Bất động sản</th>
                      <th className="text-right px-4 py-2.5">Giá thuê/tháng</th>
                      <th className="text-right px-4 py-2.5">Tiền cọc</th>
                      <th className="text-left px-4 py-2.5">Hiệu lực</th>
                      <th className="text-left px-4 py-2.5">{lang === 'en' ? 'Status' : 'Trạng thái'}</th>
                      <th className="text-right px-4 py-2.5">PDF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {scope.masterLeases.map((ml) => {
                      const bld = db.buildings.find((b) => b.id === ml.buildingId);
                      return (
                        <tr key={ml.id} className="hover:bg-[#F8FAFC]">
                          <td className="px-4 py-2.5 font-mono text-xs font-semibold text-[#102A43]">{ml.contractCode}</td>
                          <td className="px-4 py-2.5 text-[#0F172A]">{bld?.name || ml.buildingId}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums font-medium">{fmt(ml.monthlyRent)}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{fmt(ml.depositPaidHeld)}</td>
                          <td className="px-4 py-2.5 text-xs text-[#64748B]">{fmtDate(ml.startDate)} → {fmtDate(ml.endDate)}</td>
                          <td className="px-4 py-2.5">
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              ml.status === 'EXPIRING_SOON' ? 'bg-amber-50 text-amber-700' : 'bg-[#E5F8F2] text-[#007F64]'
                            }`}>
                              {getRoomStatusLabel(ml.status, lang)}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                exportMasterLeasePdf(ml, {
                                  brandName: db.brandSettings.name,
                                  ownerName: scope.primaryOwner.displayName,
                                  buildingName: bld?.name || ml.buildingId,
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
                    {scope.masterLeases.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-sm text-[#64748B]">
                          {lang === 'en' ? 'No master leases yet.' : 'Chưa có hợp đồng thuê đầu vào nào.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {tab === 'properties' && (
          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E2E8F0] font-semibold text-sm text-[#102A43]">
              Danh sách bất động sản thuộc quyền sở hữu
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F5F7FA] text-[#64748B] text-xs">
                  <tr>
                    <th className="text-left px-4 py-2.5">Tòa nhà</th>
                    <th className="text-left px-4 py-2.5">Địa chỉ</th>
                    <th className="text-right px-4 py-2.5">Số phòng</th>
                    <th className="text-right px-4 py-2.5">Tỷ lệ sở hữu</th>
                    <th className="text-left px-4 py-2.5">Quyền xem LN Operator</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {scope.properties.map((bld) => {
                    const share = scope.ownerships.find((o) => o.buildingId === bld.id)?.sharePercentage ?? 100;
                    const roomCount = db.rooms.filter((r) => r.buildingId === bld.id).length;
                    const canProfit = scope.canViewOperatorProfit(bld.id);
                    return (
                      <tr key={bld.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-2.5 font-semibold text-[#102A43]">{bld.name}</td>
                        <td className="px-4 py-2.5 text-xs text-[#64748B]">{bld.address}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{roomCount}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-semibold">{share}%</td>
                        <td className="px-4 py-2.5 text-xs">
                          {canProfit ? (
                            <span className="text-[#007F64] font-medium">Theo thỏa thuận chia sẻ / quản lý</span>
                          ) : (
                            <span className="text-[#64748B]">Ẩn (HĐ thuê cố định)</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'agreements' && (
          <div className="space-y-4">
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
              <h2 className="font-semibold text-sm text-[#102A43] mb-3">Thỏa thuận quản lý tài sản ({scope.managementAgreements.length})</h2>
              {scope.managementAgreements.length === 0 ? (
                <p className="text-xs text-[#64748B]">Không có thỏa thuận quản lý nào.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {scope.managementAgreements.map((m) => (
                    <div key={m.id} className="flex flex-wrap justify-between gap-2 p-3 rounded-lg bg-[#F5F7FA]">
                      <span className="font-semibold text-[#102A43]">{m.agreementCode} · {m.feeType}</span>
                      <span>{m.feeType === 'FIXED_MONTHLY' ? fmt(m.feeFixedMonthly) : `${m.feePercentage}%`} · {fmtDate(m.startDate)} → {fmtDate(m.endDate)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
              <h2 className="font-semibold text-sm text-[#102A43] mb-3">Thỏa thuận chia sẻ doanh thu ({scope.revenueShareAgreements.length})</h2>
              {scope.revenueShareAgreements.length === 0 ? (
                <p className="text-xs text-[#64748B]">Không có thỏa thuận chia sẻ doanh thu nào.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {scope.revenueShareAgreements.map((r) => (
                    <div key={r.id} className="flex flex-wrap justify-between gap-2 p-3 rounded-lg bg-[#F5F7FA]">
                      <span className="font-semibold text-[#102A43]">{r.agreementCode} · {r.revenueBasis}</span>
                      <span>Chủ sở hữu {r.ownerSharePercent}% / Operator {r.operatorSharePercent}%</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'payments' && (
          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between">
              <span className="font-semibold text-sm text-[#102A43]">Lịch thanh toán từ Operator</span>
              <span className="text-xs text-[#64748B]">Chưa nhận: <strong className="text-[#FF6846]">{fmt(scope.outstandingAmount)}</strong></span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F5F7FA] text-[#64748B] text-xs">
                  <tr>
                    <th className="text-left px-4 py-2.5">Mã khoản</th>
                    <th className="text-left px-4 py-2.5">Kỳ</th>
                    <th className="text-left px-4 py-2.5">Hạn trả</th>
                    <th className="text-right px-4 py-2.5">Phải nhận</th>
                    <th className="text-right px-4 py-2.5">Đã nhận</th>
                    <th className="text-left px-4 py-2.5">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {scope.ownerPayables.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-2.5 font-mono text-xs">{p.payableCode}</td>
                      <td className="px-4 py-2.5 text-xs">{p.servicePeriod}</td>
                      <td className="px-4 py-2.5 text-xs">{fmtDate(p.dueDate)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{fmt(p.originalAmount)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-[#007F64]">{fmt(p.paidAmount)}</td>
                      <td className="px-4 py-2.5 text-xs font-semibold">{p.paymentStatus}</td>
                    </tr>
                  ))}
                  {scope.ownerPayables.length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-8 text-center text-sm text-[#64748B]">Chưa có lịch thanh toán nào.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'settlements' && (
          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E2E8F0] font-semibold text-sm text-[#102A43]">
              Kỳ đối soát doanh thu & chi phí (chỉ áp dụng khi có thỏa thuận chia sẻ / quản lý)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F5F7FA] text-[#64748B] text-xs">
                  <tr>
                    <th className="text-left px-4 py-2.5">Mã đối soát</th>
                    <th className="text-left px-4 py-2.5">Kỳ</th>
                    <th className="text-right px-4 py-2.5">Doanh thu đủ ĐK</th>
                    <th className="text-right px-4 py-2.5">Chi phí hợp lệ</th>
                    <th className="text-right px-4 py-2.5">Cọc loại trừ</th>
                    <th className="text-right px-4 py-2.5">Phần chủ sở hữu</th>
                    <th className="text-left px-4 py-2.5">{lang === 'en' ? 'Status' : 'Trạng thái'}</th>
                    <th className="text-right px-4 py-2.5">PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {scope.settlements.map((s) => {
                    const bld = db.buildings.find((b) => b.id === s.buildingId);
                    return (
                      <tr key={s.id}>
                        <td className="px-4 py-2.5 font-mono text-xs">{s.settlementCode}</td>
                        <td className="px-4 py-2.5 text-xs">{s.period}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{fmt(s.eligibleRevenue)}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{fmt(s.eligibleExpenses)}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-[#64748B]">{fmt(s.depositsExcluded)}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-bold text-[#007F64]">{fmt(s.ownerAmount)}</td>
                        <td className="px-4 py-2.5 text-xs font-semibold">{s.status}{s.isFrozen ? (lang === 'en' ? ' (Frozen)' : ' (Đã khóa)') : ''}</td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              exportSettlementPdf(s, {
                                brandName: db.brandSettings.name,
                                ownerName: scope.primaryOwner.displayName,
                                buildingName: bld?.name || s.buildingId,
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
                  {scope.settlements.length === 0 && (
                    <tr><td colSpan={8} className="px-4 py-8 text-center text-sm text-[#64748B]">{lang === 'en' ? 'No settlement statements yet.' : 'Chưa có kỳ đối soát nào.'}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'documents' && (
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 text-center text-sm text-[#64748B]">
            Kho lưu trữ hợp đồng & biên bản Demo ({scope.documents.length} tài liệu). Mọi bản ký trong Demo đều mang nhãn <code className="bg-[#F5F7FA] px-1.5 py-0.5 rounded text-[#102A43]">DEMO_DRAFT</code> và chưa có giá trị pháp lý.
          </div>
        )}
      </div>
    </div>
  );
}
