import { useState } from 'react';
import { Home, FileText, Wrench, Zap, CheckCircle2, KeyRound, Receipt, Download } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import { formatCurrencyLocalized, translateSystemText } from '../i18n/content';
import { resolveTenantPortalScope } from '../services/tenantService';
import { INVOICE_STATUS_META, TICKET_STATUS_META } from '../data/demoDatabase';
import type { MaintenanceTicket } from '../types/domain';
import { DemoAccountSwitcher } from './DemoAccountSwitcher';
import { exportContractPdf } from '../utils/pdfExport';

const INVOICE_STATUS_EN: Record<string, string> = {
  DRAFT: 'Draft',
  SENT: 'Issued',
  UNPAID: 'Unpaid',
  PARTIALLY_PAID: 'Partially paid',
  PAID: 'Paid',
  OVERDUE: 'Overdue',
  VOID: 'Void',
};

const TICKET_STATUS_EN: Record<string, string> = {
  NEW: 'New',
  OPEN: 'Open',
  IN_PROGRESS: 'In progress',
  WAITING_PARTS: 'Waiting parts',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
};

const CATEGORY_EN: Record<string, string> = {
  Điện: 'Electrical',
  Nước: 'Plumbing',
  'Điều hòa': 'Air conditioning',
  'Khóa cửa': 'Locks & doors',
  Khác: 'Other',
};

const PRIORITY_EN: Record<string, string> = {
  Thấp: 'Low',
  'Trung bình': 'Medium',
  Cao: 'High',
};

export function TenantPortalPage({ onGoHome }: { onGoHome: () => void }) {
  const { lang, tr } = useLanguage();
  const { db, currentUser, recordPayment, createTicket, claimInviteCode } = useAppStore();
  const [selectedContractId, setSelectedContractId] = useState<string | undefined>(undefined);

  const scope = resolveTenantPortalScope(db, currentUser, selectedContractId);
  const {
    selectedContract: activeContract,
    contracts,
    room: activeRoom,
    invoices: myInvoices,
    tickets: myTickets,
    meterReadings,
  } = scope;
  const currentInvoice = myInvoices[0];

  const [inviteCode, setInviteCode] = useState('');
  const [inviteError, setInviteError] = useState('');

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MaintenanceTicket['category']>('Điện');
  const [priority, setPriority] = useState<MaintenanceTicket['priority']>('Trung bình');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');

  const handleClaimInvite = (e: React.FormEvent) => {
    e.preventDefault();
    const res = claimInviteCode(inviteCode);
    if (!res.ok) {
      setInviteError(res.error || tr('Không thể liên kết hợp đồng.', 'Could not link contract.'));
      return;
    }
    setInviteError('');
    setInviteCode('');
  };

  const handleSubmitTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeContract) return;
    const res = createTicket(activeContract.roomId, title, category, priority, description, activeContract.id);
    if (!res.ok) {
      setFormError(res.error || tr('Vui lòng nhập đầy đủ thông tin.', 'Please fill in all required fields.'));
      return;
    }
    setFormError('');
    setTitle('');
    setDescription('');
  };

  if (!activeContract) {
    return (
      <div className="bg-[#F5F7FA] min-h-[calc(100vh-4rem)] py-12 px-4 sm:px-6">
        <div className="max-w-xl mx-auto bg-white border border-[#E2E8F0] rounded-2xl p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-[#E5F8F2] text-[#007F64] flex items-center justify-center mx-auto">
              <KeyRound className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl font-bold text-[#0F172A]">
              {tr('Chưa có hợp đồng đang hoạt động', 'No active lease contract')}
            </h1>
            <p className="text-sm text-[#475569] leading-relaxed">
              {tr(
                `Tài khoản ${currentUser.fullName} hiện chưa được gắn với hợp đồng thuê nào trên ${db.brandSettings.name}. Nhập mã mời do chủ nhà cấp hoặc chuyển sang tài khoản cư dân mẫu để xem dữ liệu.`,
                `The account ${currentUser.fullName} is not linked to an active lease on ${db.brandSettings.name}. Enter your host’s invite code or switch to a demo resident account.`
              )}
            </p>
          </div>

          <form onSubmit={handleClaimInvite} className="space-y-3 pt-4 border-t border-[#E2E8F0]">
            <label htmlFor="invite-code-input" className="block text-xs font-medium text-[#475569]">
              {tr('Nhập mã mời hợp đồng từ chủ nhà', 'Enter contract invite code from host')}
            </label>
            <div className="flex gap-2">
              <input
                id="invite-code-input"
                type="text"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder={tr('Ví dụ: NESTRA-P302-100', 'e.g. NESTRA-P302-100')}
                className="flex-1 h-10 px-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-sm uppercase focus:outline-none focus:border-[#00A982]"
              />
              <button
                type="submit"
                className="h-10 px-4 rounded-lg bg-[#00A982] hover:bg-[#007F64] text-white text-sm font-semibold cursor-pointer"
              >
                {tr('Liên kết', 'Link contract')}
              </button>
            </div>
            {inviteError && <p className="text-xs text-red-600">{translateSystemText(inviteError, lang)}</p>}
          </form>

          <div className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
            <DemoAccountSwitcher />
            <button
              type="button"
              onClick={onGoHome}
              className="text-sm font-medium text-[#007F64] hover:underline cursor-pointer"
            >
              {tr('Tìm phòng cho thuê →', 'Browse rentals →')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const myPayments = db.payments.filter((p) => p.contractId === activeContract.id);
  const elecReadings = meterReadings.filter((m) => m.meterType === 'ELECTRICITY').slice(0, 5).reverse();
  const maxKwh = Math.max(10, ...elecReadings.map((m) => m.usage));

  return (
    <div className="bg-[#F5F7FA] min-h-[calc(100vh-4rem)] py-4 sm:py-8 md:py-12">
      <div className="max-w-[1200px] mx-auto px-3 sm:px-6 space-y-4 sm:space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 sm:gap-4">
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs font-medium text-[#64748B] mb-0.5 sm:mb-1 truncate">
              {tr(`${db.brandSettings.name} · Cổng cư dân (dữ liệu cô lập)`, `${db.brandSettings.name} · Resident Portal (isolated data)`)}
            </div>
            <h1 className="font-display text-xl sm:text-3xl font-bold text-[#0F172A] tracking-tight leading-tight">
              {tr(`Xin chào, ${currentUser.fullName}`, `Welcome, ${currentUser.fullName}`)}
            </h1>
            <p className="mt-0.5 sm:mt-1 text-xs sm:text-sm text-[#475569]">
              {tr('Đang cư trú tại', 'Living in')} <strong>{activeContract.roomCode}</strong> · {activeContract.buildingName} ·{' '}
              {tr('Hợp đồng đến', 'Lease until')} <span className="tabular-nums">{activeContract.endDate}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {contracts.length > 1 && (
              <select
                value={activeContract.id}
                onChange={(e) => setSelectedContractId(e.target.value)}
                aria-label={tr('Chọn hợp đồng thuê', 'Select lease contract')}
                className="h-9 sm:h-10 px-2.5 sm:px-3 bg-white border border-[#E2E8F0] rounded-lg text-xs sm:text-sm font-medium text-[#0F172A] cursor-pointer"
              >
                {contracts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.roomCode} · {c.buildingName}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => exportContractPdf(activeContract, { brandName: db.brandSettings.name, lang })}
              className="inline-flex items-center gap-1.5 h-9 sm:h-10 px-3 sm:px-3.5 rounded-lg bg-white border border-[#E2E8F0] text-xs font-semibold text-[#102A43] hover:bg-[#F8FAFC] cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#00A982]" />
              {tr('Xuất HĐ PDF', 'Export Contract PDF')}
            </button>
            <DemoAccountSwitcher />
          </div>
        </div>

        {/* Safety & simulated smart-device disclosure */}
        <div
          role="note"
          className="rounded-xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-900 leading-relaxed"
        >
          {tr(
            'Thông báo an toàn: Mọi trạng thái khóa/thiết bị IoT chưa liên kết phần cứng thật đều ở chế độ MÔ PHỎNG. NESTRA nghiêm cấm tự động khóa cửa hoặc ngắt quyền ra vào của cư dân vì công nợ.',
            'Safety notice: Any smart lock or IoT device not paired to real hardware is labeled SIMULATED. NESTRA strictly prohibits auto-locking doors or denying resident access over overdue balances.'
          )}
        </div>

        {/* Summary KPI Strip (2-col on mobile so invoices stay visible) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          <div className="min-w-0 bg-white border border-[#E2E8F0] rounded-xl p-3 sm:p-5">
            <div className="text-[11px] sm:text-xs text-[#64748B] flex items-center gap-1 mb-1 sm:mb-2">
              <Home className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-[#00A982]" aria-hidden="true" />
              <span className="truncate">{tr('Tiền thuê / tháng', 'Monthly rent')}</span>
            </div>
            <div className="font-display text-base sm:text-xl font-bold text-[#0F172A] tabular-nums truncate">
              {formatCurrencyLocalized(activeContract.monthlyRent, lang)}
            </div>
            <div className="text-[10px] sm:text-xs text-[#64748B] mt-0.5 sm:mt-1 tabular-nums">
              {tr('Diện tích', 'Floor area')} {activeRoom?.area || 0} m²
            </div>
          </div>

          <div className="min-w-0 bg-white border border-[#E2E8F0] rounded-xl p-3 sm:p-5">
            <div className="text-[11px] sm:text-xs text-[#64748B] flex items-center gap-1 mb-1 sm:mb-2">
              <FileText className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-[#00A982]" aria-hidden="true" />
              <span className="truncate">{tr('Tiền cọc giữ', 'Deposit held')}</span>
            </div>
            <div className="font-display text-base sm:text-xl font-bold text-[#0F172A] tabular-nums truncate">
              {formatCurrencyLocalized(activeContract.depositHeld, lang)}
            </div>
            <div className="text-[10px] sm:text-xs text-[#64748B] mt-0.5 sm:mt-1 truncate">
              {tr('Hoàn khi thanh lý HĐ', 'Refundable at move-out')}
            </div>
          </div>

          <div className="min-w-0 bg-white border border-[#E2E8F0] rounded-xl p-3 sm:p-5">
            <div className="text-[11px] sm:text-xs text-[#64748B] flex items-center gap-1 mb-1 sm:mb-2">
              <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-[#FF6846]" aria-hidden="true" />
              <span className="truncate">{tr('Điện kỳ gần nhất', 'Latest electricity')}</span>
            </div>
            <div className="font-display text-base sm:text-xl font-bold text-[#0F172A] tabular-nums truncate">
              {activeRoom ? Math.max(0, activeRoom.currElectricityReading - activeRoom.prevElectricityReading) : 0} kWh
            </div>
            <div className="text-[10px] sm:text-xs text-[#64748B] mt-0.5 sm:mt-1 tabular-nums truncate">
              {activeRoom ? formatCurrencyLocalized(activeRoom.electricityRate, lang) : formatCurrencyLocalized(0, lang)}/kWh
            </div>
          </div>

          <div className="min-w-0 bg-white border border-[#E2E8F0] rounded-xl p-3 sm:p-5">
            <div className="text-[11px] sm:text-xs text-[#64748B] flex items-center gap-1 mb-1 sm:mb-2">
              <Wrench className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-[#00A982]" aria-hidden="true" />
              <span className="truncate">{tr('Yêu cầu bảo trì', 'Maintenance')}</span>
            </div>
            <div className="font-display text-base sm:text-xl font-bold text-[#0F172A] tabular-nums truncate">
              {myTickets.filter((t) => t.status !== 'CLOSED' && t.status !== 'RESOLVED').length} {tr('đang mở', 'open')}
            </div>
            <div className="text-[10px] sm:text-xs text-[#64748B] mt-0.5 sm:mt-1 tabular-nums truncate">
              {tr(`Tổng ${myTickets.length} yêu cầu`, `${myTickets.length} total`)}
            </div>
          </div>
        </div>

        {/* Main 2-column content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
          <div className="min-w-0 lg:col-span-7 space-y-4 sm:space-y-6">
            {currentInvoice && (
              <section className="bg-white border border-[#E2E8F0] rounded-2xl p-4 sm:p-6 space-y-4 sm:space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0F172A]">
                      {tr(`Hóa đơn kỳ ${currentInvoice.period}`, `Invoice for ${currentInvoice.period}`)}
                    </h2>
                    <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                      {tr('Hạn thanh toán', 'Due date')}: {currentInvoice.dueDate} ·{' '}
                      {tr('Số tiền đã chốt khi phát hành', 'Amount locked upon issue')}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold px-2.5 py-1 rounded-md ${
                      INVOICE_STATUS_META[currentInvoice.status].className
                    }`}
                  >
                    {lang === 'en'
                      ? INVOICE_STATUS_EN[currentInvoice.status] || INVOICE_STATUS_META[currentInvoice.status].label
                      : INVOICE_STATUS_META[currentInvoice.status].label}
                  </span>
                </div>

                <dl className="divide-y divide-[#F1F5F9] text-sm">
                  {currentInvoice.items.map((item) => (
                    <div key={item.id} className="py-2.5 flex justify-between">
                      <dt className="text-[#475569]">{item.label}</dt>
                      <dd className="tabular-nums font-medium text-[#0F172A]">
                        {formatCurrencyLocalized(item.amount, lang)}
                      </dd>
                    </div>
                  ))}
                  {currentInvoice.paidAmount > 0 && (
                    <div className="py-2.5 flex justify-between text-[#007F64]">
                      <dt>{tr('Đã thanh toán', 'Paid')}</dt>
                      <dd className="tabular-nums font-semibold">-{formatCurrencyLocalized(currentInvoice.paidAmount, lang)}</dd>
                    </div>
                  )}
                  <div className="pt-3 flex justify-between text-base font-bold">
                    <dt className="text-[#0F172A]">{tr('Còn phải thanh toán', 'Balance due')}</dt>
                    <dd className="tabular-nums text-[#007F64]">
                      {formatCurrencyLocalized(Math.max(0, currentInvoice.totalAmount - currentInvoice.paidAmount), lang)}
                    </dd>
                  </div>
                </dl>

                {currentInvoice.status !== 'PAID' ? (
                  <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#E2E8F0]">
                    <span className="text-xs text-[#64748B]">
                      {tr(
                        'Thanh toán mô phỏng — ghi trực tiếp vào sổ thanh toán nội bộ.',
                        'Simulated payment — recorded directly into the payment ledger.'
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        recordPayment({
                          invoiceId: currentInvoice.id,
                          amount: Math.max(0, currentInvoice.totalAmount - currentInvoice.paidAmount),
                          method: 'QR_DEMO',
                          note: tr('Người thuê thanh toán mô phỏng qua cổng cư dân', 'Simulated payment from Resident Portal'),
                        })
                      }
                      className="h-10 px-5 rounded-lg bg-[#FF6846] hover:bg-[#E25334] text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {tr('Thanh toán mô phỏng', 'Pay now (demo)')}
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-sm text-[#007F64] font-medium pt-2 border-t border-[#E2E8F0]">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    {tr(`Đã hoàn tất thanh toán kỳ ${currentInvoice.period}`, `Paid in full for ${currentInvoice.period}`)}
                  </div>
                )}
              </section>
            )}

            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-[#00A982]" />
                <h2 className="font-display text-lg font-bold text-[#0F172A]">
                  {tr(`Biên lai & Lịch sử thanh toán (${myPayments.length})`, `Receipts & payment history (${myPayments.length})`)}
                </h2>
              </div>
              {myPayments.length > 0 ? (
                <ul className="divide-y divide-[#F1F5F9] text-xs">
                  {myPayments.map((p) => (
                    <li key={p.id} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-[#0F172A] tabular-nums">
                          {p.referenceCode} ·{' '}
                          {p.status === 'REFUNDED'
                            ? tr('Đã hoàn tiền', 'Refunded')
                            : p.amount < 0
                              ? tr('Khoản hoàn', 'Credit')
                              : tr('Thành công (mô phỏng)', 'Completed (demo)')}
                        </div>
                        <div className="text-[#64748B] mt-0.5">{p.note}</div>
                      </div>
                      <div className={`font-bold tabular-nums text-sm ${p.amount < 0 ? 'text-red-600' : 'text-[#007F64]'}`}>
                        {p.amount > 0 ? '+' : ''}
                        {formatCurrencyLocalized(p.amount, lang)}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#64748B]">{tr('Chưa có giao dịch thanh toán nào.', 'No payments recorded yet.')}</p>
              )}
            </section>

            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6">
              <h2 className="font-display text-lg font-bold text-[#0F172A] mb-1">
                {tr(`Lịch sử chỉ số điện (${activeContract.roomCode})`, `Electricity usage history (${activeContract.roomCode})`)}
              </h2>
              <p className="text-xs text-[#64748B] mb-5">
                {tr(
                  `Lấy trực tiếp từ sổ ghi công tơ của tòa nhà ${activeContract.buildingName}`,
                  `Synced directly from meter logs at ${activeContract.buildingName}`
                )}
              </p>

              {elecReadings.length > 0 ? (
                <div className="grid grid-cols-5 gap-3 items-end h-36">
                  {elecReadings.map((m) => {
                    const pct = Math.max(12, Math.round((m.usage / maxKwh) * 100));
                    return (
                      <div key={m.id} className="flex flex-col items-center h-full justify-end gap-1.5">
                        <span className="text-xs font-semibold tabular-nums text-[#0F172A]">{m.usage} kWh</span>
                        <div className="w-full max-w-[48px] bg-[#E5F8F2] rounded-t-lg overflow-hidden h-full flex items-end">
                          <div className="w-full bg-[#00A982] rounded-t-lg" style={{ height: `${pct}%` }} />
                        </div>
                        <span className="text-[11px] text-[#64748B] font-medium">{m.period}</span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#64748B]">{tr('Chưa có lịch sử ghi công tơ.', 'No meter readings yet.')}</p>
              )}
            </section>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6">
              <h2 className="font-display text-lg font-bold text-[#0F172A] mb-1">
                {tr('Gửi yêu cầu sửa chữa', 'Submit maintenance request')}
              </h2>
              <p className="text-xs text-[#64748B] mb-4">
                {tr('Đồng bộ tức thì tới chủ nhà và tạo thông báo trực tiếp.', 'Synced instantly with your host and notification center.')}
              </p>

              <form onSubmit={handleSubmitTicket} className="space-y-3.5">
                <div>
                  <label htmlFor="tkt-title" className="block text-xs font-medium text-[#475569] mb-1">
                    {tr('Vấn đề cần hỗ trợ *', 'Issue summary *')}
                  </label>
                  <input
                    id="tkt-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={tr('Ví dụ: Vòi nước bồn rửa bị rò rỉ', 'e.g. Kitchen sink faucet leak')}
                    className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-sm focus:outline-none focus:bg-white focus:border-[#00A982]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="tkt-cat" className="block text-xs font-medium text-[#475569] mb-1">
                      {tr('Nhóm sự cố', 'Category')}
                    </label>
                    <select
                      id="tkt-cat"
                      value={category}
                      onChange={(e) => setCategory(e.target.value as MaintenanceTicket['category'])}
                      className="w-full h-10 px-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-sm focus:outline-none focus:border-[#00A982]"
                    >
                      <option value="Điện">{tr('Điện', 'Electrical')}</option>
                      <option value="Nước">{tr('Nước', 'Plumbing')}</option>
                      <option value="Điều hòa">{tr('Điều hòa', 'Air conditioning')}</option>
                      <option value="Khóa cửa">{tr('Khóa cửa', 'Locks & doors')}</option>
                      <option value="Khác">{tr('Khác', 'Other')}</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="tkt-prio" className="block text-xs font-medium text-[#475569] mb-1">
                      {tr('Mức độ ưu tiên', 'Priority')}
                    </label>
                    <select
                      id="tkt-prio"
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as MaintenanceTicket['priority'])}
                      className="w-full h-10 px-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-sm focus:outline-none focus:border-[#00A982]"
                    >
                      <option value="Thấp">{tr('Thấp', 'Low')}</option>
                      <option value="Trung bình">{tr('Trung bình', 'Medium')}</option>
                      <option value="Cao">{tr('Cao', 'High')}</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="tkt-desc" className="block text-xs font-medium text-[#475569] mb-1">
                    {tr('Mô tả chi tiết', 'Details')}
                  </label>
                  <textarea
                    id="tkt-desc"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={tr('Thời gian tiện để kỹ thuật ghé kiểm tra...', 'Preferred time for technician access...')}
                    className="w-full p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-sm focus:outline-none focus:bg-white focus:border-[#00A982]"
                  />
                </div>
                {formError && <p className="text-xs text-red-600">{translateSystemText(formError, lang)}</p>}
                <button
                  type="submit"
                  className="w-full h-10 rounded-lg bg-[#00A982] hover:bg-[#007F64] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {tr('Gửi yêu cầu bảo trì', 'Send request')}
                </button>
              </form>
            </section>

            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-3">
              <h3 className="text-sm font-semibold text-[#0F172A]">
                {tr(`Lịch sử yêu cầu (${myTickets.length})`, `Request history (${myTickets.length})`)}
              </h3>
              {myTickets.length > 0 ? (
                <ul className="divide-y divide-[#F1F5F9]">
                  {myTickets.map((t) => (
                    <li key={t.id} className="py-3 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-medium text-[#0F172A] leading-snug">{t.title}</span>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                            TICKET_STATUS_META[t.status].className
                          }`}
                        >
                          {lang === 'en'
                            ? TICKET_STATUS_EN[t.status] || TICKET_STATUS_META[t.status].label
                            : TICKET_STATUS_META[t.status].label}
                        </span>
                      </div>
                      <div className="text-xs text-[#64748B]">
                        {lang === 'en' ? CATEGORY_EN[t.category] || t.category : t.category} ·{' '}
                        {tr('Ưu tiên', 'Priority')} {lang === 'en' ? PRIORITY_EN[t.priority] || t.priority : t.priority} ·{' '}
                        {t.createdAt.split('T')[0]}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#64748B]">{tr('Chưa có yêu cầu sửa chữa nào.', 'No maintenance tickets yet.')}</p>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
