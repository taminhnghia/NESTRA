import { useState } from 'react';
import { Home, FileText, Wrench, Zap, CheckCircle2, KeyRound, Receipt } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { resolveTenantPortalScope } from '../services/tenantService';
import { INVOICE_STATUS_META, TICKET_STATUS_META } from '../data/demoDatabase';
import { formatVND } from '../utils/format';
import type { MaintenanceTicket } from '../types/domain';
import { DemoAccountSwitcher } from './DemoAccountSwitcher';

export function TenantPortalPage({ onGoHome }: { onGoHome: () => void }) {
  const { db, currentUser, recordPayment, createTicket, claimInviteCode } = useAppStore();
  const [selectedContractId, setSelectedContractId] = useState<string | undefined>(undefined);

  // Strictly isolated lookup: currentUser -> tenantProfile -> activeOccupancy -> contract -> room
  const scope = resolveTenantPortalScope(db, currentUser, selectedContractId);
  const { selectedContract: activeContract, contracts, room: activeRoom, invoices: myInvoices, tickets: myTickets, meterReadings } = scope;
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
      setInviteError(res.error || 'Không thể liên kết hợp đồng.');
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
      setFormError(res.error || 'Vui lòng nhập đầy đủ thông tin.');
      return;
    }
    setFormError('');
    setTitle('');
    setDescription('');
  };

  // Strict empty state when user has NO active contract (no fallback to P.302 or contracts[0]!)
  if (!activeContract) {
    return (
      <div className="bg-[#F6F8FB] min-h-[calc(100vh-4rem)] py-12 px-4 sm:px-6">
        <div className="max-w-xl mx-auto bg-white border border-[#E2E8F0] rounded-2xl p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-[#EEF4FC] text-[#0057C2] flex items-center justify-center mx-auto">
              <KeyRound className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl font-bold text-[#0F172A]">
              Chưa có hợp đồng đang hoạt động
            </h1>
            <p className="text-sm text-[#475569] leading-relaxed">
              Tài khoản <strong>{currentUser.fullName}</strong> hiện chưa được gắn với hợp đồng thuê nào trên {db.brandSettings.name}. Nhập mã mời do chủ nhà cấp hoặc chuyển sang tài khoản cư dân Demo để xem dữ liệu mẫu.
            </p>
          </div>

          <form onSubmit={handleClaimInvite} className="space-y-3 pt-4 border-t border-[#E2E8F0]">
            <label htmlFor="invite-code-input" className="block text-xs font-medium text-[#475569]">
              Nhập mã mời hợp đồng từ chủ nhà
            </label>
            <div className="flex gap-2">
              <input
                id="invite-code-input"
                type="text"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder="Ví dụ: NESTRA-P302-100"
                className="flex-1 h-10 px-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-sm uppercase focus:outline-none focus:border-[#0057C2]"
              />
              <button
                type="submit"
                className="h-10 px-4 rounded-lg bg-[#0057C2] hover:bg-[#004299] text-white text-sm font-semibold cursor-pointer"
              >
                Liên kết
              </button>
            </div>
            {inviteError && <p className="text-xs text-red-600">{inviteError}</p>}
          </form>

          <div className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
            <DemoAccountSwitcher />
            <button
              type="button"
              onClick={onGoHome}
              className="text-sm font-medium text-[#0057C2] hover:underline cursor-pointer"
            >
              Tìm phòng cho thuê →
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
    <div className="bg-[#F6F8FB] min-h-[calc(100vh-4rem)] py-8 md:py-12">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-[#64748B] mb-1">
              {db.brandSettings.name} Living · Dữ liệu cô lập theo cư dân (DEMO)
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
              Xin chào, {currentUser.fullName}
            </h1>
            <p className="mt-1 text-sm text-[#475569]">
              Đang cư trú tại <strong>{activeContract.roomCode}</strong> · {activeContract.buildingName} · Hợp đồng đến{' '}
              <span className="tabular-nums">{activeContract.endDate}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {contracts.length > 1 && (
              <select
                value={activeContract.id}
                onChange={(e) => setSelectedContractId(e.target.value)}
                aria-label="Chọn hợp đồng thuê"
                className="h-10 px-3 bg-white border border-[#E2E8F0] rounded-lg text-sm font-medium text-[#0F172A] cursor-pointer"
              >
                {contracts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.roomCode} · {c.buildingName}
                  </option>
                ))}
              </select>
            )}
            <DemoAccountSwitcher />
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
            <div className="text-xs text-[#64748B] flex items-center gap-1.5 mb-2">
              <Home className="w-4 h-4 text-[#0057C2]" aria-hidden="true" />
              Tiền thuê hàng tháng
            </div>
            <div className="font-display text-xl font-bold text-[#0F172A] tabular-nums">
              {formatVND(activeContract.monthlyRent)}
            </div>
            <div className="text-xs text-[#64748B] mt-1 tabular-nums">
              Diện tích {activeRoom?.area || 0} m²
            </div>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
            <div className="text-xs text-[#64748B] flex items-center gap-1.5 mb-2">
              <FileText className="w-4 h-4 text-[#0057C2]" aria-hidden="true" />
              Tiền cọc đang giữ (ký quỹ)
            </div>
            <div className="font-display text-xl font-bold text-[#0F172A] tabular-nums">
              {formatVND(activeContract.depositHeld)}
            </div>
            <div className="text-xs text-[#64748B] mt-1">
              Hoàn trả khi thanh lý hợp đồng
            </div>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
            <div className="text-xs text-[#64748B] flex items-center gap-1.5 mb-2">
              <Zap className="w-4 h-4 text-[#F25C05]" aria-hidden="true" />
              Điện tiêu thụ kỳ gần nhất
            </div>
            <div className="font-display text-xl font-bold text-[#0F172A] tabular-nums">
              {activeRoom ? Math.max(0, activeRoom.currElectricityReading - activeRoom.prevElectricityReading) : 0} kWh
            </div>
            <div className="text-xs text-[#64748B] mt-1 tabular-nums">
              {activeRoom ? formatVND(activeRoom.electricityRate) : '0 đ'}/kWh
            </div>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
            <div className="text-xs text-[#64748B] flex items-center gap-1.5 mb-2">
              <Wrench className="w-4 h-4 text-[#0057C2]" aria-hidden="true" />
              Yêu cầu bảo trì
            </div>
            <div className="font-display text-xl font-bold text-[#0F172A] tabular-nums">
              {myTickets.filter((t) => t.status !== 'CLOSED' && t.status !== 'RESOLVED').length} đang mở
            </div>
            <div className="text-xs text-[#64748B] mt-1 tabular-nums">
              Tổng {myTickets.length} yêu cầu đã gửi
            </div>
          </div>
        </div>

        {/* Main 2-column content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Current Invoice + Receipts + Utility History */}
          <div className="lg:col-span-7 space-y-6">
            {currentInvoice && (
              <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0F172A]">
                      Hóa đơn kỳ {currentInvoice.period}
                    </h2>
                    <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                      Hạn thanh toán: {currentInvoice.dueDate} · Số tiền đã đóng băng khi phát hành
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold px-2.5 py-1 rounded-md ${
                      INVOICE_STATUS_META[currentInvoice.status].className
                    }`}
                  >
                    {INVOICE_STATUS_META[currentInvoice.status].label}
                  </span>
                </div>

                <dl className="divide-y divide-[#F1F5F9] text-sm">
                  {currentInvoice.items.map((item) => (
                    <div key={item.id} className="py-2.5 flex justify-between">
                      <dt className="text-[#475569]">{item.label}</dt>
                      <dd className="tabular-nums font-medium text-[#0F172A]">{formatVND(item.amount)}</dd>
                    </div>
                  ))}
                  {currentInvoice.paidAmount > 0 && (
                    <div className="py-2.5 flex justify-between text-emerald-700">
                      <dt>Đã thanh toán</dt>
                      <dd className="tabular-nums font-semibold">-{formatVND(currentInvoice.paidAmount)}</dd>
                    </div>
                  )}
                  <div className="pt-3 flex justify-between text-base font-bold">
                    <dt className="text-[#0F172A]">Còn phải thanh toán</dt>
                    <dd className="tabular-nums text-[#0057C2]">
                      {formatVND(Math.max(0, currentInvoice.totalAmount - currentInvoice.paidAmount))}
                    </dd>
                  </div>
                </dl>

                {currentInvoice.status !== 'PAID' ? (
                  <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#E2E8F0]">
                    <span className="text-xs text-[#64748B]">
                      Thanh toán mô phỏng (Demo) — ghi vào sổ cái Payment & Allocation.
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        recordPayment({
                          invoiceId: currentInvoice.id,
                          amount: Math.max(0, currentInvoice.totalAmount - currentInvoice.paidAmount),
                          method: 'QR_DEMO',
                          note: 'Người thuê thanh toán mô phỏng qua cổng Tenant',
                        })
                      }
                      className="h-10 px-5 rounded-lg bg-[#F25C05] hover:bg-[#D44E00] text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Thanh toán mô phỏng
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-sm text-emerald-700 font-medium pt-2 border-t border-[#E2E8F0]">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    Đã hoàn tất thanh toán kỳ {currentInvoice.period}
                  </div>
                )}
              </section>
            )}

            {/* Payment Receipt Ledger */}
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-[#0057C2]" />
                <h2 className="font-display text-lg font-bold text-[#0F172A]">
                  Biên lai & Lịch sử thanh toán ({myPayments.length})
                </h2>
              </div>
              {myPayments.length > 0 ? (
                <ul className="divide-y divide-[#F1F5F9] text-xs">
                  {myPayments.map((p) => (
                    <li key={p.id} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-[#0F172A] tabular-nums">
                          {p.referenceCode} · {p.status === 'REFUNDED' ? 'Đã hoàn tiền' : p.amount < 0 ? 'Khoản hoàn' : 'Thành công (Demo)'}
                        </div>
                        <div className="text-[#64748B] mt-0.5">{p.note}</div>
                      </div>
                      <div className={`font-bold tabular-nums text-sm ${p.amount < 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                        {p.amount > 0 ? '+' : ''}{formatVND(p.amount)}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#64748B]">Chưa có giao dịch thanh toán nào.</p>
              )}
            </section>

            {/* Live Meter History */}
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6">
              <h2 className="font-display text-lg font-bold text-[#0F172A] mb-1">
                Lịch sử chỉ số điện ({activeContract.roomCode})
              </h2>
              <p className="text-xs text-[#64748B] mb-5">
                Lấy trực tiếp từ sổ ghi công tơ của tòa nhà {activeContract.buildingName}
              </p>

              {elecReadings.length > 0 ? (
                <div className="grid grid-cols-5 gap-3 items-end h-36">
                  {elecReadings.map((m) => {
                    const pct = Math.max(12, Math.round((m.usage / maxKwh) * 100));
                    return (
                      <div key={m.id} className="flex flex-col items-center h-full justify-end gap-1.5">
                        <span className="text-xs font-semibold tabular-nums text-[#0F172A]">
                          {m.usage} kWh
                        </span>
                        <div className="w-full max-w-[48px] bg-[#EEF4FC] rounded-t-lg overflow-hidden h-full flex items-end">
                          <div className="w-full bg-[#0057C2] rounded-t-lg" style={{ height: `${pct}%` }} />
                        </div>
                        <span className="text-[11px] text-[#64748B] font-medium">{m.period}</span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#64748B]">Chưa có lịch sử ghi công tơ.</p>
              )}
            </section>
          </div>

          {/* Right: Report Maintenance + My Tickets */}
          <div className="lg:col-span-5 space-y-6">
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6">
              <h2 className="font-display text-lg font-bold text-[#0F172A] mb-1">
                Gửi yêu cầu sửa chữa
              </h2>
              <p className="text-xs text-[#64748B] mb-4">
                Đồng bộ tức thì tới chủ nhà và tạo thông báo trực tiếp.
              </p>

              <form onSubmit={handleSubmitTicket} className="space-y-3.5">
                <div>
                  <label htmlFor="tkt-title" className="block text-xs font-medium text-[#475569] mb-1">
                    Vấn đề cần hỗ trợ *
                  </label>
                  <input
                    id="tkt-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ví dụ: Vòi nước bồn rửa bị rò rỉ"
                    className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-sm focus:outline-none focus:bg-white focus:border-[#0057C2]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="tkt-cat" className="block text-xs font-medium text-[#475569] mb-1">
                      Nhóm sự cố
                    </label>
                    <select
                      id="tkt-cat"
                      value={category}
                      onChange={(e) => setCategory(e.target.value as MaintenanceTicket['category'])}
                      className="w-full h-10 px-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-sm focus:outline-none focus:border-[#0057C2]"
                    >
                      <option value="Điện">Điện</option>
                      <option value="Nước">Nước</option>
                      <option value="Điều hòa">Điều hòa</option>
                      <option value="Khóa cửa">Khóa cửa</option>
                      <option value="Khác">Khác</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="tkt-prio" className="block text-xs font-medium text-[#475569] mb-1">
                      Mức độ ưu tiên
                    </label>
                    <select
                      id="tkt-prio"
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as MaintenanceTicket['priority'])}
                      className="w-full h-10 px-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-sm focus:outline-none focus:border-[#0057C2]"
                    >
                      <option value="Thấp">Thấp</option>
                      <option value="Trung bình">Trung bình</option>
                      <option value="Cao">Cao</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="tkt-desc" className="block text-xs font-medium text-[#475569] mb-1">
                    Mô tả chi tiết
                  </label>
                  <textarea
                    id="tkt-desc"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Thời gian tiện để kỹ thuật ghé kiểm tra..."
                    className="w-full p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-sm focus:outline-none focus:bg-white focus:border-[#0057C2]"
                  />
                </div>
                {formError && <p className="text-xs text-red-600">{formError}</p>}
                <button
                  type="submit"
                  className="w-full h-10 rounded-lg bg-[#0057C2] hover:bg-[#004299] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  Gửi yêu cầu bảo trì
                </button>
              </form>
            </section>

            {/* Ticket list */}
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-3">
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Lịch sử yêu cầu ({myTickets.length})
              </h3>
              {myTickets.length > 0 ? (
                <ul className="divide-y divide-[#F1F5F9]">
                  {myTickets.map((t) => (
                    <li key={t.id} className="py-3 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-medium text-[#0F172A] leading-snug">
                          {t.title}
                        </span>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                            TICKET_STATUS_META[t.status].className
                          }`}
                        >
                          {TICKET_STATUS_META[t.status].label}
                        </span>
                      </div>
                      <div className="text-xs text-[#64748B]">
                        {t.category} · Ưu tiên {t.priority} · {t.createdAt.split('T')[0]}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#64748B]">Chưa có yêu cầu sửa chữa nào.</p>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
