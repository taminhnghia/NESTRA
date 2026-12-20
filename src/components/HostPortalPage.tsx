import { useMemo, useState } from 'react';
import {
  Building2,
  FileText,
  Receipt,
  Wrench,
  LayoutDashboard,
  Plus,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import type {
  DemoDatabaseState,
  ManagedRoom,
  RoomStatus,
  TicketStatus,
} from '../types/saas';
import {
  INVOICE_STATUS_META,
  MONTHLY_CASHFLOW_SERIES,
  ROOM_STATUS_META,
  TICKET_STATUS_META,
} from '../data/demoDatabase';
import { formatVND } from '../utils/format';

interface HostPortalPageProps {
  brandName: string;
  db: DemoDatabaseState;
  onUpdateRoomStatus: (roomId: string, status: RoomStatus) => void;
  onConfirmRoomAvailable: (roomId: string) => void;
  onAddRoom: (room: Omit<ManagedRoom, 'id'>) => void;
  onRecordPayment: (invoiceId: string, amount: number) => void;
  onUpdateMeterReading: (roomId: string, currElectricity: number, currWater: number) => void;
  onUpdateTicketStatus: (ticketId: string, status: TicketStatus) => void;
  onOpenAdmin: () => void;
}

type HostTab = 'overview' | 'rooms' | 'contracts' | 'invoices' | 'maintenance';

export function HostPortalPage({
  brandName,
  db,
  onUpdateRoomStatus,
  onConfirmRoomAvailable,
  onAddRoom,
  onRecordPayment,
  onUpdateMeterReading,
  onUpdateTicketStatus,
  onOpenAdmin,
}: HostPortalPageProps) {
  const [tab, setTab] = useState<HostTab>('overview');
  const [selectedBuildingId, setSelectedBuildingId] = useState<string>('all');

  // Add room form
  const [addingRoom, setAddingRoom] = useState(false);
  const [newRoomCode, setNewRoomCode] = useState('');
  const [newRoomFloor, setNewRoomFloor] = useState('1');
  const [newRoomArea, setNewRoomArea] = useState('25');
  const [newRoomRent, setNewRoomRent] = useState('3500000');

  // Meter reading draft state
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null);
  const [draftElec, setDraftElec] = useState('');
  const [draftWater, setDraftWater] = useState('');
  const [meterWarning, setMeterWarning] = useState('');

  // Live filtered data
  const rooms = useMemo(
    () =>
      selectedBuildingId === 'all'
        ? db.rooms
        : db.rooms.filter((r) => r.buildingId === selectedBuildingId),
    [db.rooms, selectedBuildingId]
  );

  // KPIs strictly derived from live business state (never hardcoded!)
  const kpis = useMemo(() => {
    const totalRooms = rooms.length;
    const occupied = rooms.filter((r) => r.status === 'OCCUPIED').length;
    const available = rooms.filter((r) => r.status === 'AVAILABLE').length;
    const soon = rooms.filter((r) => r.status === 'AVAILABLE_SOON').length;
    const maintenance = rooms.filter((r) => r.status === 'MAINTENANCE').length;
    const occupancyRate = totalRooms > 0 ? Math.round((occupied / totalRooms) * 100) : 0;

    const totalBilled = db.invoices.reduce((s, i) => s + i.totalAmount, 0);
    const totalCollected = db.invoices.reduce((s, i) => s + i.paidAmount, 0);
    const outstandingDebt = Math.max(0, totalBilled - totalCollected);
    const depositsHeld = db.contracts
      .filter((c) => c.status === 'ACTIVE' || c.status === 'EXPIRING_SOON')
      .reduce((s, c) => s + c.depositHeld, 0);
    const expiringContracts = db.contracts.filter((c) => c.status === 'EXPIRING_SOON').length;
    const openTickets = db.tickets.filter((t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS').length;

    return {
      totalRooms,
      occupied,
      available,
      soon,
      maintenance,
      occupancyRate,
      totalBilled,
      totalCollected,
      outstandingDebt,
      depositsHeld,
      expiringContracts,
      openTickets,
    };
  }, [rooms, db.invoices, db.contracts, db.tickets]);

  const maxChartVal = Math.max(
    ...MONTHLY_CASHFLOW_SERIES.map((d) => Math.max(d.billed, d.collected)),
    kpis.totalBilled
  );

  const handleAddRoomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomCode.trim()) return;
    const targetBuildingId =
      selectedBuildingId === 'all' ? db.buildings[0]?.id || 'bld-1' : selectedBuildingId;
    onAddRoom({
      buildingId: targetBuildingId,
      code: newRoomCode.trim().toUpperCase(),
      floor: Number(newRoomFloor) || 1,
      area: Number(newRoomArea) || 25,
      baseRent: Number(newRoomRent) || 3500000,
      depositAmount: Number(newRoomRent) || 3500000,
      status: 'AVAILABLE',
      lastConfirmedAt: new Date().toISOString().split('T')[0],
      electricityRate: 3500,
      waterFee: 100000,
      internetFee: 0,
      prevElectricityReading: 0,
      currElectricityReading: 0,
      prevWaterReading: 0,
      currWaterReading: 0,
    });
    setNewRoomCode('');
    setAddingRoom(false);
  };

  const openMeterEditor = (room: ManagedRoom) => {
    setEditingRoomId(room.id);
    setDraftElec(String(room.currElectricityReading));
    setDraftWater(String(room.currWaterReading));
    setMeterWarning('');
  };

  const saveMeterReading = (room: ManagedRoom) => {
    const nextElec = Number(draftElec);
    const nextWater = Number(draftWater);
    if (nextElec < room.prevElectricityReading || nextWater < room.prevWaterReading) {
      setMeterWarning('Cảnh báo: Chỉ số mới nhỏ hơn chỉ số kỳ trước. Vui lòng kiểm tra lại công tơ.');
      return;
    }
    setMeterWarning('');
    onUpdateMeterReading(room.id, nextElec, nextWater);
    setEditingRoomId(null);
  };

  const tabs: { id: HostTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
    { id: 'rooms', label: 'Phòng & Tòa nhà', icon: Building2 },
    { id: 'contracts', label: 'Hợp đồng & Cọc', icon: FileText },
    { id: 'invoices', label: 'Điện nước & Hóa đơn', icon: Receipt },
    { id: 'maintenance', label: 'Bảo trì', icon: Wrench },
  ];

  return (
    <div className="bg-[#F6F8FB] min-h-[calc(100vh-4rem)] py-8 md:py-10">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-6">
        {/* Top contextual breadcrumb row */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-[#64748B] mb-1">
              {brandName} Host · Quản trị nhà cho thuê (Dữ liệu DEMO)
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
              Bảng điều hành chủ nhà
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={selectedBuildingId}
              onChange={(e) => setSelectedBuildingId(e.target.value)}
              aria-label="Chọn tòa nhà"
              className="h-10 px-3 bg-white border border-[#E2E8F0] rounded-lg text-sm font-medium text-[#0F172A] focus:outline-none focus:border-[#0057C2] cursor-pointer"
            >
              <option value="all">Tất cả tòa nhà ({db.buildings.length})</option>
              {db.buildings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onOpenAdmin}
              className="h-10 px-3.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-sm font-medium text-[#334155] transition-colors whitespace-nowrap cursor-pointer"
            >
              Quản trị hệ thống
            </button>
          </div>
        </div>

        {/* Sub-navigation tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[#E2E8F0]">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-4 py-2.5 text-sm font-medium rounded-t-lg border-b-2 inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#0057C2] text-[#0057C2] bg-white font-semibold'
                    : 'border-transparent text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* KPI Cards Row (Always derived live from state) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5">
            <div className="text-xs text-[#64748B]">Tỷ lệ lấp đầy</div>
            <div className="mt-1.5 font-display text-2xl font-bold text-[#0F172A] tabular-nums">
              {kpis.occupancyRate}%
            </div>
            <div className="mt-1 text-xs text-[#64748B] tabular-nums">
              {kpis.occupied}/{kpis.totalRooms} đang thuê · {kpis.available} trống
            </div>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5">
            <div className="text-xs text-[#64748B]">Tiền thực thu kỳ 12/2026</div>
            <div className="mt-1.5 font-display text-xl sm:text-2xl font-bold text-emerald-700 tabular-nums">
              {formatVND(kpis.totalCollected)}
            </div>
            <div className="mt-1 text-xs text-[#64748B] tabular-nums">
              Lập hóa đơn: {formatVND(kpis.totalBilled)}
            </div>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5">
            <div className="text-xs text-[#64748B]">Công nợ chưa thu</div>
            <div className="mt-1.5 font-display text-xl sm:text-2xl font-bold text-[#F25C05] tabular-nums">
              {formatVND(kpis.outstandingDebt)}
            </div>
            <div className="mt-1 text-xs text-[#64748B] tabular-nums">
              {db.invoices.filter((i) => i.status !== 'PAID').length} hóa đơn cần theo dõi
            </div>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5">
            <div className="text-xs text-[#64748B]">Tiền cọc đang giữ (riêng)</div>
            <div className="mt-1.5 font-display text-xl sm:text-2xl font-bold text-[#0057C2] tabular-nums">
              {formatVND(kpis.depositsHeld)}
            </div>
            <div className="mt-1 text-xs text-[#64748B]">
              Không tính vào doanh thu thuê phòng
            </div>
          </div>
        </div>

        {/* OVERVIEW TAB */}
        {tab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-2xl p-6">
              <div className="flex items-center justify-between gap-4 mb-6">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">
                    Xu hướng lập hóa đơn & thực thu
                  </h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Cột tháng 12 được tính trực tiếp từ hóa đơn hiện tại
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs text-[#475569]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#CBD5E1]" />
                    Lập hóa đơn
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#0057C2]" />
                    Thực thu
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-6 gap-3 items-end h-48">
                {[
                  ...MONTHLY_CASHFLOW_SERIES,
                  { month: 'T12', billed: kpis.totalBilled, collected: kpis.totalCollected },
                ].map((row) => {
                  const billedPct = Math.round((row.billed / maxChartVal) * 100);
                  const collectedPct = Math.round((row.collected / maxChartVal) * 100);
                  return (
                    <div key={row.month} className="flex flex-col items-center h-full justify-end gap-2">
                      <div className="w-full h-full flex items-end justify-center gap-1">
                        <div
                          className="w-3.5 sm:w-4 bg-[#CBD5E1] rounded-t"
                          style={{ height: `${billedPct}%` }}
                          title={`Lập hóa đơn: ${formatVND(row.billed)}`}
                        />
                        <div
                          className="w-3.5 sm:w-4 bg-[#0057C2] rounded-t"
                          style={{ height: `${collectedPct}%` }}
                          title={`Thực thu: ${formatVND(row.collected)}`}
                        />
                      </div>
                      <span className="text-xs font-medium text-[#64748B]">{row.month}</span>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">
                Việc cần xử lý
              </h2>
              <div className="divide-y divide-[#F1F5F9] text-sm">
                <div className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-medium text-[#0F172A]">Hợp đồng sắp hết hạn</div>
                    <div className="text-xs text-[#64748B]">Cần liên hệ gia hạn hoặc đăng tìm khách</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('contracts')}
                    className="text-xs font-semibold text-[#0057C2] hover:underline tabular-nums cursor-pointer"
                  >
                    {kpis.expiringContracts} hợp đồng
                  </button>
                </div>
                <div className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-medium text-[#0F172A]">Yêu cầu bảo trì đang mở</div>
                    <div className="text-xs text-[#64748B]">Đồng bộ trực tiếp từ cổng Người thuê</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('maintenance')}
                    className="text-xs font-semibold text-[#F25C05] hover:underline tabular-nums cursor-pointer"
                  >
                    {kpis.openTickets} yêu cầu
                  </button>
                </div>
                <div className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-medium text-[#0F172A]">Phòng trống cần xác nhận</div>
                    <div className="text-xs text-[#64748B]">Xác nhận 1 chạm để giữ thứ hạng hiển thị</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('rooms')}
                    className="text-xs font-semibold text-[#0057C2] hover:underline tabular-nums cursor-pointer"
                  >
                    {kpis.available} phòng
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* ROOMS TAB */}
        {tab === 'rooms' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm text-[#475569] tabular-nums">
                Đang hiển thị {rooms.length} phòng
              </div>
              <button
                type="button"
                onClick={() => setAddingRoom((prev) => !prev)}
                className="h-10 px-4 rounded-lg bg-[#0057C2] hover:bg-[#004299] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Thêm phòng mới
              </button>
            </div>

            {addingRoom && (
              <form
                onSubmit={handleAddRoomSubmit}
                className="bg-white border border-[#E2E8F0] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
              >
                <div>
                  <label htmlFor="rm-code" className="block text-xs font-medium text-[#475569] mb-1">
                    Mã phòng *
                  </label>
                  <input
                    id="rm-code"
                    type="text"
                    value={newRoomCode}
                    onChange={(e) => setNewRoomCode(e.target.value)}
                    placeholder="P.401"
                    className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="rm-floor" className="block text-xs font-medium text-[#475569] mb-1">
                    Tầng
                  </label>
                  <input
                    id="rm-floor"
                    type="number"
                    min={1}
                    value={newRoomFloor}
                    onChange={(e) => setNewRoomFloor(e.target.value)}
                    className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="rm-area" className="block text-xs font-medium text-[#475569] mb-1">
                    Diện tích (m²)
                  </label>
                  <input
                    id="rm-area"
                    type="number"
                    min={8}
                    value={newRoomArea}
                    onChange={(e) => setNewRoomArea(e.target.value)}
                    className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="rm-rent" className="block text-xs font-medium text-[#475569] mb-1">
                    Giá thuê (đ/tháng)
                  </label>
                  <input
                    id="rm-rent"
                    type="number"
                    step={100000}
                    value={newRoomRent}
                    onChange={(e) => setNewRoomRent(e.target.value)}
                    className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm tabular-nums"
                  />
                </div>
                <button
                  type="submit"
                  className="h-10 rounded-lg bg-[#F25C05] hover:bg-[#D44E00] text-white text-sm font-semibold cursor-pointer"
                >
                  Lưu phòng
                </button>
              </form>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {rooms.map((room) => {
                const statusMeta = ROOM_STATUS_META[room.status];
                const bld = db.buildings.find((b) => b.id === room.buildingId);
                return (
                  <div
                    key={room.id}
                    className="bg-white border border-[#E2E8F0] rounded-xl p-4 flex flex-col gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-display text-lg font-bold text-[#0F172A] tabular-nums">
                          {room.code}
                        </div>
                        <div className="text-xs text-[#64748B]">
                          {bld?.name} · Tầng {room.floor}
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded border whitespace-nowrap ${statusMeta.className}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>

                    <div className="text-sm space-y-1">
                      <div className="font-semibold text-[#0057C2] tabular-nums">
                        {formatVND(room.baseRent)}/tháng
                      </div>
                      <div className="text-xs text-[#64748B] tabular-nums">
                        {room.area} m² · Xác nhận: {room.lastConfirmedAt}
                      </div>
                      {room.tenantName && (
                        <div className="text-xs text-[#334155]">
                          Khách thuê: <span className="font-medium">{room.tenantName}</span>
                        </div>
                      )}
                    </div>

                    <div className="mt-auto pt-3 border-t border-[#F1F5F9] space-y-2">
                      <select
                        value={room.status}
                        onChange={(e) => onUpdateRoomStatus(room.id, e.target.value as RoomStatus)}
                        aria-label={`Trạng thái phòng ${room.code}`}
                        className="w-full h-9 px-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs font-medium text-[#0F172A] cursor-pointer"
                      >
                        <option value="AVAILABLE">Còn trống</option>
                        <option value="AVAILABLE_SOON">Sắp trống</option>
                        <option value="RESERVED">Đang giữ chỗ</option>
                        <option value="OCCUPIED">Đang thuê</option>
                        <option value="MAINTENANCE">Bảo trì</option>
                      </select>

                      {room.status === 'AVAILABLE' && (
                        <button
                          type="button"
                          onClick={() => onConfirmRoomAvailable(room.id)}
                          className="w-full h-8 rounded-lg bg-[#EEF4FC] hover:bg-[#DBEAFE] text-[#0057C2] text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Xác nhận còn trống hôm nay
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* CONTRACTS TAB */}
        {tab === 'contracts' && (
          <section className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-[#E2E8F0]">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">
                Danh sách hợp đồng & sổ theo dõi tiền cọc
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Tiền cọc được quản lý riêng như khoản ký quỹ hoàn trả, không hạch toán vào doanh thu thuê phòng.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs text-[#64748B]">
                  <tr>
                    <th className="text-left px-5 py-3 font-semibold">Phòng</th>
                    <th className="text-left px-5 py-3 font-semibold">Người thuê</th>
                    <th className="text-left px-5 py-3 font-semibold">Thời hạn</th>
                    <th className="text-right px-5 py-3 font-semibold">Giá thuê</th>
                    <th className="text-right px-5 py-3 font-semibold">Tiền cọc giữ</th>
                    <th className="text-left px-5 py-3 font-semibold">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {db.contracts.map((c) => (
                    <tr key={c.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-[#0F172A] tabular-nums">{c.roomCode}</div>
                        <div className="text-xs text-[#64748B]">{c.buildingName}</div>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-[#0F172A]">{c.tenantName}</div>
                        <div className="text-xs text-[#64748B] tabular-nums">{c.tenantPhone}</div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#334155] tabular-nums">
                        {c.startDate} → {c.endDate}
                      </td>
                      <td className="px-5 py-3.5 text-right tabular-nums font-medium text-[#0F172A]">
                        {formatVND(c.monthlyRent)}
                      </td>
                      <td className="px-5 py-3.5 text-right tabular-nums font-semibold text-[#0057C2]">
                        {formatVND(c.depositHeld)}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`text-xs font-semibold px-2.5 py-1 rounded-md ${
                            c.status === 'EXPIRING_SOON'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {c.status === 'EXPIRING_SOON' ? 'Sắp hết hạn' : 'Đang hiệu lực'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* INVOICES & METERS TAB */}
        {tab === 'invoices' && (
          <div className="space-y-6">
            <section className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden">
              <div className="p-5 border-b border-[#E2E8F0]">
                <h2 className="font-display text-lg font-bold text-[#0F172A]">
                  Hóa đơn & Thu tiền kỳ 12/2026
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Phiếu tính tiền nội bộ demo — không thay thế hóa đơn điện tử thuế.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-sm">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs text-[#64748B]">
                    <tr>
                      <th className="text-left px-5 py-3 font-semibold">Phòng / Khách</th>
                      <th className="text-right px-5 py-3 font-semibold">Tổng tiền</th>
                      <th className="text-right px-5 py-3 font-semibold">Đã thu</th>
                      <th className="text-right px-5 py-3 font-semibold">Còn lại</th>
                      <th className="text-left px-5 py-3 font-semibold">Trạng thái</th>
                      <th className="text-right px-5 py-3 font-semibold">Ghi nhận</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {db.invoices.map((inv) => {
                      const remaining = Math.max(0, inv.totalAmount - inv.paidAmount);
                      return (
                        <tr key={inv.id} className="hover:bg-[#F8FAFC]">
                          <td className="px-5 py-3.5">
                            <div className="font-semibold text-[#0F172A] tabular-nums">
                              {inv.roomCode} · {inv.tenantName}
                            </div>
                            <div className="text-xs text-[#64748B]">
                              Hạn: {inv.dueDate} · Điện {formatVND(inv.electricityAmount)}
                            </div>
                          </td>
                          <td className="px-5 py-3.5 text-right tabular-nums font-medium">
                            {formatVND(inv.totalAmount)}
                          </td>
                          <td className="px-5 py-3.5 text-right tabular-nums text-emerald-700 font-medium">
                            {formatVND(inv.paidAmount)}
                          </td>
                          <td className="px-5 py-3.5 text-right tabular-nums text-[#F25C05] font-semibold">
                            {formatVND(remaining)}
                          </td>
                          <td className="px-5 py-3.5">
                            <span
                              className={`text-xs font-semibold px-2.5 py-1 rounded-md whitespace-nowrap ${
                                INVOICE_STATUS_META[inv.status].className
                              }`}
                            >
                              {INVOICE_STATUS_META[inv.status].label}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right whitespace-nowrap">
                            {remaining > 0 ? (
                              <div className="inline-flex items-center gap-2">
                                {remaining >= 1000000 && (
                                  <button
                                    type="button"
                                    onClick={() => onRecordPayment(inv.id, Math.round(remaining / 2))}
                                    className="text-xs font-medium text-[#0057C2] hover:underline cursor-pointer"
                                  >
                                    Thu 50%
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onRecordPayment(inv.id, remaining)}
                                  className="h-8 px-3 rounded-lg bg-[#0057C2] hover:bg-[#004299] text-white text-xs font-semibold cursor-pointer"
                                >
                                  Thu đủ
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-[#64748B]">Hoàn tất</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Quick Meter Reading update */}
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-4">
              <h3 className="font-display text-base font-bold text-[#0F172A]">
                Ghi nhanh chỉ số điện nước
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {db.rooms
                  .filter((r) => r.status === 'OCCUPIED')
                  .map((r) => {
                    const isEditing = editingRoomId === r.id;
                    const elecUsed = r.currElectricityReading - r.prevElectricityReading;
                    return (
                      <div key={r.id} className="p-4 border border-[#E2E8F0] rounded-xl space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#0F172A] tabular-nums">{r.code}</span>
                          <span className="text-xs text-[#64748B] tabular-nums">
                            Tiêu thụ: {elecUsed} kWh
                          </span>
                        </div>
                        {isEditing ? (
                          <div className="space-y-2">
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="number"
                                value={draftElec}
                                onChange={(e) => setDraftElec(e.target.value)}
                                aria-label="Chỉ số điện mới"
                                className="h-9 px-2.5 border border-[#CBD5E1] rounded-lg text-xs tabular-nums"
                              />
                              <input
                                type="number"
                                value={draftWater}
                                onChange={(e) => setDraftWater(e.target.value)}
                                aria-label="Chỉ số nước mới"
                                className="h-9 px-2.5 border border-[#CBD5E1] rounded-lg text-xs tabular-nums"
                              />
                            </div>
                            {meterWarning && (
                              <p className="text-[11px] text-red-600 flex items-start gap-1">
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                <span>{meterWarning}</span>
                              </p>
                            )}
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingRoomId(null)}
                                className="text-xs text-[#64748B] px-2 cursor-pointer"
                              >
                                Hủy
                              </button>
                              <button
                                type="button"
                                onClick={() => saveMeterReading(r)}
                                className="h-7 px-3 rounded-md bg-[#0057C2] text-white text-xs font-semibold cursor-pointer"
                              >
                                Lưu
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between text-xs text-[#475569]">
                            <span className="tabular-nums">
                              Điện {r.prevElectricityReading} → {r.currElectricityReading}
                            </span>
                            <button
                              type="button"
                              onClick={() => openMeterEditor(r)}
                              className="text-[#0057C2] font-semibold hover:underline cursor-pointer"
                            >
                              Cập nhật
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </section>
          </div>
        )}

        {/* MAINTENANCE TAB */}
        {tab === 'maintenance' && (
          <section className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-[#E2E8F0]">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">
                Yêu cầu bảo trì & sửa chữa
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Mọi cập nhật trạng thái đồng bộ ngay sang tài khoản Người thuê.
              </p>
            </div>
            <div className="divide-y divide-[#F1F5F9]">
              {db.tickets.map((t) => (
                <div
                  key={t.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#0F172A] tabular-nums">{t.roomCode}</span>
                      <span className="text-sm font-medium text-[#0F172A]">{t.title}</span>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                          TICKET_STATUS_META[t.status].className
                        }`}
                      >
                        {TICKET_STATUS_META[t.status].label}
                      </span>
                    </div>
                    <p className="text-xs text-[#64748B]">
                      {t.category} · Ưu tiên {t.priority} · Báo bởi {t.reporterName} · {t.createdAt}
                    </p>
                    <p className="text-xs text-[#475569]">{t.description}</p>
                  </div>

                  <select
                    value={t.status}
                    onChange={(e) => onUpdateTicketStatus(t.id, e.target.value as TicketStatus)}
                    aria-label={`Trạng thái bảo trì ${t.title}`}
                    className="h-9 px-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs font-medium text-[#0F172A] shrink-0 cursor-pointer"
                  >
                    <option value="OPEN">Mới tạo</option>
                    <option value="IN_PROGRESS">Đang xử lý</option>
                    <option value="RESOLVED">Đã khắc phục</option>
                    <option value="CLOSED">Hoàn tất</option>
                  </select>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
