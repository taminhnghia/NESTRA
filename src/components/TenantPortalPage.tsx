import { useState } from 'react';
import { Home, FileText, Wrench, Zap, CheckCircle2 } from 'lucide-react';
import type { DemoDatabaseState, MaintenanceTicket } from '../types/saas';
import { INVOICE_STATUS_META, TENANT_UTILITY_HISTORY, TICKET_STATUS_META } from '../data/demoDatabase';
import { formatVND } from '../utils/format';

interface TenantPortalPageProps {
  brandName: string;
  db: DemoDatabaseState;
  onPayInvoiceDemo: (invoiceId: string) => void;
  onCreateTicket: (ticket: Omit<MaintenanceTicket, 'id' | 'createdAt' | 'status'>) => void;
}

export function TenantPortalPage({
  brandName,
  db,
  onPayInvoiceDemo,
  onCreateTicket,
}: TenantPortalPageProps) {
  // Active demo tenant profile: Trần Gia Huy - P.302
  const activeContract = db.contracts.find((c) => c.roomCode === 'P.302') || db.contracts[0];
  const activeRoom = db.rooms.find((r) => r.id === activeContract?.roomId);
  const myInvoices = db.invoices.filter((inv) => inv.roomId === activeContract?.roomId);
  const myTickets = db.tickets.filter((t) => t.roomId === activeContract?.roomId);
  const currentInvoice = myInvoices[0];

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MaintenanceTicket['category']>('Điện');
  const [priority, setPriority] = useState<MaintenanceTicket['priority']>('Trung bình');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');

  const maxKwh = Math.max(...TENANT_UTILITY_HISTORY.map((m) => m.electricityKwh));

  const handleSubmitTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Vui lòng nhập tiêu đề sự cố cần hỗ trợ.');
      return;
    }
    if (!activeContract) return;
    setFormError('');
    onCreateTicket({
      roomId: activeContract.roomId,
      roomCode: activeContract.roomCode,
      buildingName: activeContract.buildingName,
      title: title.trim(),
      category,
      priority,
      reporterName: activeContract.tenantName,
      description: description.trim() || 'Người thuê gửi yêu cầu kiểm tra từ cổng Tenant.',
      estimatedCost: 0,
    });
    setTitle('');
    setDescription('');
  };

  return (
    <div className="bg-[#F6F8FB] min-h-[calc(100vh-4rem)] py-8 md:py-12">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-[#64748B] mb-1">
              {brandName} Living · Dữ liệu DEMO
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
              Xin chào, {activeContract?.tenantName || 'Người thuê'}
            </h1>
            <p className="mt-1 text-sm text-[#475569]">
              {activeContract
                ? `Đang cư trú tại ${activeContract.roomCode} · ${activeContract.buildingName}`
                : 'Chưa có hợp đồng đang hoạt động'}
            </p>
          </div>
          <span className="text-xs text-[#475569] bg-white border border-[#E2E8F0] px-3 py-1.5 rounded-lg self-start sm:self-auto">
            Tài khoản Demo Người thuê
          </span>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
            <div className="text-xs text-[#64748B] flex items-center gap-1.5 mb-2">
              <Home className="w-4 h-4 text-[#0057C2]" aria-hidden="true" />
              Tiền thuê hàng tháng
            </div>
            <div className="font-display text-xl font-bold text-[#0F172A] tabular-nums">
              {activeContract ? formatVND(activeContract.monthlyRent) : '0 đ'}
            </div>
            <div className="text-xs text-[#64748B] mt-1 tabular-nums">
              Diện tích {activeRoom?.area || 0} m²
            </div>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
            <div className="text-xs text-[#64748B] flex items-center gap-1.5 mb-2">
              <FileText className="w-4 h-4 text-[#0057C2]" aria-hidden="true" />
              Tiền cọc đang giữ
            </div>
            <div className="font-display text-xl font-bold text-[#0F172A] tabular-nums">
              {activeContract ? formatVND(activeContract.depositHeld) : '0 đ'}
            </div>
            <div className="text-xs text-[#64748B] mt-1">
              Hoàn trả khi thanh lý hợp đồng
            </div>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
            <div className="text-xs text-[#64748B] flex items-center gap-1.5 mb-2">
              <Zap className="w-4 h-4 text-[#F25C05]" aria-hidden="true" />
              Điện tiêu thụ kỳ này
            </div>
            <div className="font-display text-xl font-bold text-[#0F172A] tabular-nums">
              {activeRoom ? activeRoom.currElectricityReading - activeRoom.prevElectricityReading : 0} kWh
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
          {/* Left: Invoice & Utility Trend */}
          <div className="lg:col-span-7 space-y-6">
            {currentInvoice && (
              <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0F172A]">
                      Hóa đơn kỳ {currentInvoice.period}
                    </h2>
                    <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                      Hạn thanh toán: {currentInvoice.dueDate}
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
                  <div className="py-2.5 flex justify-between">
                    <dt className="text-[#475569]">Tiền thuê phòng</dt>
                    <dd className="tabular-nums font-medium text-[#0F172A]">{formatVND(currentInvoice.rentAmount)}</dd>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <dt className="text-[#475569]">Tiền điện</dt>
                    <dd className="tabular-nums font-medium text-[#0F172A]">{formatVND(currentInvoice.electricityAmount)}</dd>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <dt className="text-[#475569]">Tiền nước</dt>
                    <dd className="tabular-nums font-medium text-[#0F172A]">{formatVND(currentInvoice.waterAmount)}</dd>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <dt className="text-[#475569]">Internet</dt>
                    <dd className="tabular-nums font-medium text-[#0F172A]">{formatVND(currentInvoice.internetAmount)}</dd>
                  </div>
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
                      Thanh toán mô phỏng trong chế độ Demo (chưa trừ tiền thật).
                    </span>
                    <button
                      type="button"
                      onClick={() => onPayInvoiceDemo(currentInvoice.id)}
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

            {/* Utility Usage Bar Chart */}
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6">
              <h2 className="font-display text-lg font-bold text-[#0F172A] mb-1">
                Lịch sử tiêu thụ điện (kWh)
              </h2>
              <p className="text-xs text-[#64748B] mb-6">
                Biểu đồ 5 tháng gần nhất tại phòng {activeContract?.roomCode} (dữ liệu mẫu)
              </p>

              <div className="grid grid-cols-5 gap-3 items-end h-40">
                {TENANT_UTILITY_HISTORY.map((m) => {
                  const pct = Math.round((m.electricityKwh / maxKwh) * 100);
                  return (
                    <div key={m.month} className="flex flex-col items-center h-full justify-end gap-2">
                      <span className="text-xs font-semibold tabular-nums text-[#0F172A]">
                        {m.electricityKwh}
                      </span>
                      <div className="w-full max-w-[48px] bg-[#EEF4FC] rounded-t-lg overflow-hidden h-full flex items-end">
                        <div
                          className="w-full bg-[#0057C2] rounded-t-lg transition-all duration-300"
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-xs text-[#64748B] font-medium">{m.month}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right: Report Maintenance + My Tickets */}
          <div className="lg:col-span-5 space-y-6">
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6">
              <h2 className="font-display text-lg font-bold text-[#0F172A] mb-1">
                Gửi yêu cầu sửa chữa
              </h2>
              <p className="text-xs text-[#64748B] mb-4">
                Yêu cầu sẽ đồng bộ ngay sang trang quản lý của Chủ nhà.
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
                        {t.category} · Ưu tiên {t.priority} · {t.createdAt}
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
