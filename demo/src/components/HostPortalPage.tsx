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
  Calendar,
  RotateCcw,
} from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { getAccessibleOrganizationIds } from '../services/authService';
import { evaluateRoomAvailability } from '../services/availabilityService';
import { computeListingAnalyticsSummary } from '../services/analyticsService';
import { INVOICE_STATUS_META, ROOM_STATUS_META, TICKET_STATUS_META } from '../data/demoDatabase';
import { formatVND } from '../utils/format';
import type { RoomStatus, TicketStatus } from '../types/saas';
import type { AppointmentStatus, Room } from '../types/domain';
import { DemoAccountSwitcher } from './DemoAccountSwitcher';
import { useLanguage } from '../contexts/LanguageContext';
import {
  getAppointmentStatusLabel,
  getInvoiceStatusLabel,
  getRoomStatusLabel,
  getTicketCategoryLabel,
  getTicketPriorityLabel,
  getTicketStatusLabel,
} from '../i18n/labels';

type HostTab = 'overview' | 'rooms' | 'bookings' | 'contracts' | 'invoices' | 'maintenance';

export function HostPortalPage({
  onOpenAdmin,
  onOpenERP,
}: {
  onOpenAdmin: () => void;
  onOpenERP?: (section?: string) => void;
}) {
  const { lang, t, tr } = useLanguage();
  const {
    db,
    currentUser,
    addRoom,
    updateRoomPrice,
    updateRoomStatus,
    confirmRooms,
    updateAppointmentStatus,
    activateContract,
    renewContractById,
    terminateContract,
    recordMeters,
    generateInvoices,
    recordPayment,
    refundPaymentById,
    updateTicketStatus,
  } = useAppStore();

  const [tab, setTab] = useState<HostTab>('overview');
  const [selectedBuildingId, setSelectedBuildingId] = useState<string>('all');

  // Add room form
  const [addingRoom, setAddingRoom] = useState(false);
  const [newRoomCode, setNewRoomCode] = useState('');
  const [newRoomFloor, setNewRoomFloor] = useState('1');
  const [newRoomArea, setNewRoomArea] = useState('25');
  const [newRoomRent, setNewRoomRent] = useState('3500000');
  const [roomError, setRoomError] = useState('');

  // Quick price editor (syncs directly to Marketplace)
  const [priceEditRoomId, setPriceEditRoomId] = useState<string | null>(null);
  const [draftRent, setDraftRent] = useState('');

  // Contract create modal/form
  const [creatingContract, setCreatingContract] = useState(false);
  const [ctrRoomId, setCtrRoomId] = useState('');
  const [ctrName, setCtrName] = useState('');
  const [ctrPhone, setCtrPhone] = useState('');
  const [ctrStart, setCtrStart] = useState('2026-12-20');
  const [ctrEnd, setCtrEnd] = useState('2027-12-19');
  const [ctrError, setCtrError] = useState('');

  // Meter editor
  const [editingMeterRoomId, setEditingMeterRoomId] = useState<string | null>(null);
  const [draftElec, setDraftElec] = useState('');
  const [draftWater, setDraftWater] = useState('');
  const [isReplacement, setIsReplacement] = useState(false);
  const [meterError, setMeterError] = useState('');

  // Payment error/amount input
  const [payAmountByInv, setPayAmountByInv] = useState<Record<string, string>>({});
  const [paymentError, setPaymentError] = useState('');

  // Invoice period generator
  const [invoicePeriod, setInvoicePeriod] = useState('12/2026');

  // Organization isolation
  const accessibleOrgIds = useMemo(
    () => getAccessibleOrganizationIds(currentUser, db.organizations.map((o) => o.id)),
    [currentUser, db.organizations]
  );

  const buildings = useMemo(
    () => db.buildings.filter((b) => accessibleOrgIds.includes(b.organizationId)),
    [db.buildings, accessibleOrgIds]
  );

  const rooms = useMemo(
    () =>
      db.rooms.filter(
        (r) =>
          accessibleOrgIds.includes(r.organizationId) &&
          (selectedBuildingId === 'all' || r.buildingId === selectedBuildingId)
      ),
    [db.rooms, accessibleOrgIds, selectedBuildingId]
  );

  const roomIds = useMemo(() => new Set(rooms.map((r) => r.id)), [rooms]);

  const contracts = useMemo(
    () => db.contracts.filter((c) => roomIds.has(c.roomId)),
    [db.contracts, roomIds]
  );

  const invoices = useMemo(
    () => db.invoices.filter((i) => roomIds.has(i.roomId) && i.period === invoicePeriod),
    [db.invoices, roomIds, invoicePeriod]
  );

  const payments = useMemo(
    () => db.payments.filter((p) => accessibleOrgIds.includes(p.organizationId)).slice(0, 12),
    [db.payments, accessibleOrgIds]
  );

  const appointments = useMemo(
    () => db.appointments.filter((a) => accessibleOrgIds.includes(a.organizationId)),
    [db.appointments, accessibleOrgIds]
  );

  const tickets = useMemo(
    () => db.tickets.filter((t) => roomIds.has(t.roomId)),
    [db.tickets, roomIds]
  );

  // Live KPIs strictly derived from current scoped state
  const kpis = useMemo(() => {
    const totalRooms = rooms.length;
    const occupied = rooms.filter((r) => r.status === 'OCCUPIED').length;
    const availableRooms = rooms.filter((r) => r.status === 'AVAILABLE');
    const availableNeedingConfirm = availableRooms.filter(
      (r) => evaluateRoomAvailability(r.status, r.lastConfirmedAt).hoursSinceConfirmed > 72
    );
    const totalBilled = invoices.reduce((s, i) => s + i.totalAmount, 0);
    const totalCollected = invoices.reduce((s, i) => s + i.paidAmount, 0);
    const outstandingDebt = Math.max(0, totalBilled - totalCollected);
    const depositsHeld = contracts
      .filter((c) => c.status === 'ACTIVE' || c.status === 'EXPIRING_SOON')
      .reduce((s, c) => s + c.depositHeld, 0);
    const expiringContracts = contracts.filter((c) => c.status === 'EXPIRING_SOON').length;
    const pendingBookings = appointments.filter((a) => a.status === 'PENDING').length;
    const openTickets = tickets.filter((t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS').length;

    return {
      totalRooms,
      occupied,
      availableRooms,
      availableNeedingConfirm,
      occupancyRate: totalRooms > 0 ? Math.round((occupied / totalRooms) * 100) : 0,
      totalBilled,
      totalCollected,
      outstandingDebt,
      depositsHeld,
      expiringContracts,
      pendingBookings,
      openTickets,
    };
  }, [rooms, invoices, contracts, appointments, tickets]);

  // Multi-period revenue bars derived live from invoices
  const monthlySeries = useMemo(() => {
    return ['10/2026', '11/2026', '12/2026'].map((period) => {
      const list = db.invoices.filter((i) => roomIds.has(i.roomId) && i.period === period);
      return {
        label: lang === 'en' ? `M${period.slice(0, 2)}` : `T${period.slice(0, 2)}`,
        billed: list.reduce((s, i) => s + i.totalAmount, 0),
        collected: list.reduce((s, i) => s + i.paidAmount, 0),
      };
    });
  }, [db.invoices, roomIds]);

  const maxChartVal = Math.max(1, ...monthlySeries.map((d) => Math.max(d.billed, d.collected)));

  const handleAddRoomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetBld = selectedBuildingId === 'all' ? buildings[0]?.id : selectedBuildingId;
    if (!targetBld) return;
    const res = addRoom({
      buildingId: targetBld,
      code: newRoomCode,
      floor: Number(newRoomFloor) || 1,
      area: Number(newRoomArea) || 25,
      baseRent: Number(newRoomRent) || 3500000,
    });
    if (!res.ok) {
      setRoomError(res.error || tr('Không thể thêm phòng.', 'Unable to add room.'));
      return;
    }
    setRoomError('');
    setNewRoomCode('');
    setAddingRoom(false);
  };

  const handleCreateContractSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetRoom = rooms.find((r) => r.id === ctrRoomId);
    if (!targetRoom) {
      setCtrError(tr('Vui lòng chọn phòng còn trống.', 'Please select an available room.'));
      return;
    }
    const res = activateContract({
      roomId: targetRoom.id,
      tenantName: ctrName,
      tenantPhone: ctrPhone,
      monthlyRent: targetRoom.baseRent,
      depositAmount: targetRoom.depositAmount,
      startDate: ctrStart,
      endDate: ctrEnd,
    });
    if (!res.ok) {
      setCtrError(res.error || tr('Không thể tạo hợp đồng.', 'Unable to create contract.'));
      return;
    }
    setCtrError('');
    setCtrName('');
    setCtrPhone('');
    setCreatingContract(false);
  };

  const openMeterEditor = (room: Room) => {
    setEditingMeterRoomId(room.id);
    setDraftElec(String(room.currElectricityReading));
    setDraftWater(String(room.currWaterReading));
    setIsReplacement(false);
    setMeterError('');
  };

  const saveMeter = (room: Room) => {
    const res = recordMeters({
      roomId: room.id,
      period: invoicePeriod,
      electricityValue: Number(draftElec),
      waterValue: Number(draftWater),
      isMeterReplacement: isReplacement,
    });
    if (!res.ok) {
      setMeterError(res.error || tr('Chỉ số không hợp lệ.', 'Invalid meter reading.'));
      return;
    }
    setMeterError('');
    setEditingMeterRoomId(null);
  };

  const handleCustomPayment = (invoiceId: string, defaultAmount: number) => {
    const raw = payAmountByInv[invoiceId];
    const amount = raw !== undefined && raw.trim() !== '' ? Number(raw) : defaultAmount;
    const res = recordPayment({ invoiceId, amount, method: 'BANK_TRANSFER' });
    if (!res.ok) {
      setPaymentError(res.error || tr('Số tiền thanh toán không hợp lệ.', 'Invalid payment amount.'));
      return;
    }
    setPaymentError('');
    setPayAmountByInv((p) => ({ ...p, [invoiceId]: '' }));
  };

  const tabs: { id: HostTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: t.hostTabOverview, icon: LayoutDashboard },
    { id: 'rooms', label: t.hostTabRooms(rooms.length), icon: Building2 },
    { id: 'bookings', label: t.hostTabBookings(kpis.pendingBookings), icon: Calendar },
    { id: 'contracts', label: t.hostTabContracts(contracts.length), icon: FileText },
    { id: 'invoices', label: t.hostTabInvoices, icon: Receipt },
    { id: 'maintenance', label: t.hostTabMaintenance(kpis.openTickets), icon: Wrench },
  ];

  return (
    <div
      className="bg-[#F6F8FB] min-h-[calc(100vh-4rem)] py-8 md:py-10"
      data-testid="host-portal"
      data-building-count={buildings.length}
      data-room-count={rooms.length}
      data-current-user={currentUser.id}
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-6">
        {/* Top bar */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-[#64748B] mb-1">
              {db.brandSettings.name} {t.hostSubtitle}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
              {t.hostTitle}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={selectedBuildingId}
              onChange={(e) => setSelectedBuildingId(e.target.value)}
              aria-label={t.hostSelectBuildingAria}
              data-testid="host-building-filter"
              className="h-10 px-3 bg-white border border-[#E2E8F0] rounded-lg text-sm font-medium text-[#0F172A] cursor-pointer"
            >
              <option value="all">{t.hostAllBuildings(buildings.length)}</option>
              {buildings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <DemoAccountSwitcher />
            {onOpenERP && (
              <button
                type="button"
                onClick={() => onOpenERP('executive')}
                className="h-10 px-3.5 rounded-lg bg-[#00A982] hover:bg-[#007F64] text-sm font-semibold text-white whitespace-nowrap cursor-pointer"
              >
                {t.hostBtnERP}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAdmin}
              className="h-10 px-3.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-sm font-medium text-[#334155] whitespace-nowrap cursor-pointer"
            >
              {lang === 'en' ? 'Admin' : 'Quản trị'}
            </button>
          </div>
        </div>

        {/* Navigation tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[#E2E8F0]">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`host-tab-${item.id}`}
                onClick={() => setTab(item.id)}
                className={`px-3.5 py-2.5 text-sm font-medium rounded-t-lg border-b-2 inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-[#0057C2] text-[#0057C2] bg-white font-semibold'
                    : 'border-transparent text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Live KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5">
            <div className="text-xs text-[#64748B]">{tr('Tỷ lệ lấp đầy', 'Occupancy Rate')}</div>
            <div className="mt-1.5 font-display text-2xl font-bold text-[#0F172A] tabular-nums">
              {kpis.occupancyRate}%
            </div>
            <div className="mt-1 text-xs text-[#64748B] tabular-nums">
              {tr(
                `${kpis.occupied}/${kpis.totalRooms} đang thuê · ${kpis.availableRooms.length} trống`,
                `${kpis.occupied}/${kpis.totalRooms} occupied · ${kpis.availableRooms.length} vacant`
              )}
            </div>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5">
            <div className="text-xs text-[#64748B]">{tr(`Thực thu kỳ ${invoicePeriod}`, `Collected (${invoicePeriod})`)}</div>
            <div className="mt-1.5 font-display text-xl sm:text-2xl font-bold text-emerald-700 tabular-nums">
              {formatVND(kpis.totalCollected)}
            </div>
            <div className="mt-1 text-xs text-[#64748B] tabular-nums">
              {tr(`Lập hóa đơn: ${formatVND(kpis.totalBilled)}`, `Billed: ${formatVND(kpis.totalBilled)}`)}
            </div>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5">
            <div className="text-xs text-[#64748B]">{tr('Công nợ chưa thu', 'Outstanding Balance')}</div>
            <div className="mt-1.5 font-display text-xl sm:text-2xl font-bold text-[#F25C05] tabular-nums">
              {formatVND(kpis.outstandingDebt)}
            </div>
            <div className="mt-1 text-xs text-[#64748B] tabular-nums">
              {tr(
                `${invoices.filter((i) => i.status !== 'PAID').length} hóa đơn cần theo dõi`,
                `${invoices.filter((i) => i.status !== 'PAID').length} invoice(s) to follow up`
              )}
            </div>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5">
            <div className="text-xs text-[#64748B]">{tr('Tiền cọc đang giữ (riêng)', 'Security Deposits Held')}</div>
            <div className="mt-1.5 font-display text-xl sm:text-2xl font-bold text-[#0057C2] tabular-nums">
              {formatVND(kpis.depositsHeld)}
            </div>
            <div className="mt-1 text-xs text-[#64748B]">
              {tr('Tách biệt khỏi doanh thu thuê', 'Excluded from rental revenue')}
            </div>
          </div>
        </div>

        {/* OVERVIEW */}
        {tab === 'overview' && (() => {
          const analytics = computeListingAnalyticsSummary(db, {
            landlordUserId: currentUser.role === 'admin' || currentUser.role === 'super_admin' ? undefined : currentUser.id,
          });
          return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-12 bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-[#0F172A]">
                    {tr('Phễu tương tác tin đăng (dữ liệu sự kiện thực tế)', 'Listing Funnel Analytics (event-backed)')}
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    {tr(
                      'Tính trực tiếp từ sự kiện cục bộ, hội thoại, lịch xem và đề nghị giá — không dùng số liệu ngẫu nhiên.',
                      'Derived live from deduplicated local events, chats, viewings, and offers — zero random numbers.'
                    )}
                  </p>
                </div>
                {analytics.hasDemoData && (
                  <span className="rounded bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                    DEMO / LOCAL
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 text-xs">
                {[
                  { label: tr('Lượt xem', 'Views'), value: analytics.views },
                  { label: tr('Hội thoại', 'Chats'), value: analytics.chatsStarted },
                  { label: tr('Yêu cầu xem', 'Viewing reqs'), value: analytics.viewingRequests },
                  { label: tr('Đã xác nhận', 'Confirmed'), value: analytics.viewingConfirmed },
                  { label: tr('Đề nghị giá', 'Offers'), value: analytics.offersSubmitted },
                  { label: tr('Chốt điều khoản', 'Agreed terms'), value: analytics.dealsCompleted },
                ].map((m) => (
                  <div key={m.label} className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                    <div className="text-[#64748B]">{m.label}</div>
                    <div className="mt-1 font-display text-xl font-bold text-[#102A43] tabular-nums">{m.value}</div>
                  </div>
                ))}
              </div>
            </section>
            <section className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-2xl p-6">
              <div className="flex items-center justify-between gap-4 mb-6">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">
                    {tr('Lập hóa đơn & thực thu 3 kỳ gần nhất', 'Billed vs. Collected (Last 3 Periods)')}
                  </h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {tr('Tính trực tiếp từ hóa đơn & sổ thanh toán hiện tại', 'Calculated live from invoices & payment ledger')}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-6 items-end h-48">
                {monthlySeries.map((row) => (
                  <div key={row.label} className="flex flex-col items-center h-full justify-end gap-2">
                    <div className="w-full h-full flex items-end justify-center gap-2">
                      <div
                        className="w-7 sm:w-9 bg-[#CBD5E1] rounded-t"
                        style={{ height: `${Math.max(4, Math.round((row.billed / maxChartVal) * 100))}%` }}
                        title={tr(`Lập hóa đơn: ${formatVND(row.billed)}`, `Billed: ${formatVND(row.billed)}`)}
                      />
                      <div
                        className="w-7 sm:w-9 bg-[#0057C2] rounded-t"
                        style={{ height: `${Math.max(4, Math.round((row.collected / maxChartVal) * 100))}%` }}
                        title={tr(`Thực thu: ${formatVND(row.collected)}`, `Collected: ${formatVND(row.collected)}`)}
                      />
                    </div>
                    <span className="text-xs font-medium text-[#475569] tabular-nums">{row.label}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">{tr('Việc cần xử lý', 'Action Items')}</h2>
              <div className="divide-y divide-[#F1F5F9] text-sm">
                <div className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-medium text-[#0F172A]">{tr('Phòng trống cần xác nhận lại', 'Vacant rooms to reconfirm')}</div>
                    <div className="text-xs text-[#64748B]">{tr('Quá 72 giờ sẽ giảm thứ hạng / quá 7 ngày sẽ tạm ẩn', 'Over 72h lowers ranking / over 7d hides listing')}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('rooms')}
                    className="text-xs font-semibold text-[#F25C05] hover:underline tabular-nums cursor-pointer"
                  >
                    {tr(`${kpis.availableNeedingConfirm.length} phòng`, `${kpis.availableNeedingConfirm.length} rooms`)}
                  </button>
                </div>
                <div className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-medium text-[#0F172A]">{tr('Lịch xem phòng chờ duyệt', 'Pending viewing requests')}</div>
                    <div className="text-xs text-[#64748B]">{tr('Xác nhận hoặc đổi giờ cho khách tìm phòng', 'Confirm or reschedule for renters')}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('bookings')}
                    className="text-xs font-semibold text-[#0057C2] hover:underline tabular-nums cursor-pointer"
                  >
                    {tr(`${kpis.pendingBookings} lịch`, `${kpis.pendingBookings} pending`)}
                  </button>
                </div>
                <div className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-medium text-[#0F172A]">{tr('Hợp đồng sắp hết hạn', 'Expiring contracts')}</div>
                    <div className="text-xs text-[#64748B]">{tr('Liên hệ gia hạn hoặc chuẩn bị thanh lý', 'Follow up to renew or prepare checkout')}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('contracts')}
                    className="text-xs font-semibold text-[#0057C2] hover:underline tabular-nums cursor-pointer"
                  >
                    {tr(`${kpis.expiringContracts} hợp đồng`, `${kpis.expiringContracts} leases`)}
                  </button>
                </div>
                <div className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-medium text-[#0F172A]">{tr('Yêu cầu bảo trì đang mở', 'Open maintenance tickets')}</div>
                    <div className="text-xs text-[#64748B]">{tr('Đồng bộ trực tiếp từ cổng cư dân', 'Synced directly from Resident Portal')}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('maintenance')}
                    className="text-xs font-semibold text-[#F25C05] hover:underline tabular-nums cursor-pointer"
                  >
                    {tr(`${kpis.openTickets} yêu cầu`, `${kpis.openTickets} tickets`)}
                  </button>
                </div>
              </div>
            </section>
          </div>
          );
        })()}

        {/* ROOMS TAB */}
        {tab === 'rooms' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => confirmRooms(kpis.availableRooms.map((r) => r.id))}
                  className="h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {tr(
                    `Xác nhận hàng loạt phòng trống (${kpis.availableRooms.length})`,
                    `Confirm all vacant rooms (${kpis.availableRooms.length})`
                  )}
                </button>
              </div>
              <button
                type="button"
                onClick={() => setAddingRoom((prev) => !prev)}
                className="h-10 px-4 rounded-lg bg-[#0057C2] hover:bg-[#004299] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {tr('Thêm phòng mới', 'Add Room')}
              </button>
            </div>

            {addingRoom && (
              <form
                onSubmit={handleAddRoomSubmit}
                className="bg-white border border-[#E2E8F0] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
              >
                <div>
                  <label htmlFor="rm-code" className="block text-xs font-medium text-[#475569] mb-1">{tr('Mã phòng *', 'Room code *')}</label>
                  <input id="rm-code" type="text" value={newRoomCode} onChange={(e) => setNewRoomCode(e.target.value)} placeholder="P.501" className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm" />
                </div>
                <div>
                  <label htmlFor="rm-floor" className="block text-xs font-medium text-[#475569] mb-1">{tr('Tầng', 'Floor')}</label>
                  <input id="rm-floor" type="number" min={1} value={newRoomFloor} onChange={(e) => setNewRoomFloor(e.target.value)} className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm tabular-nums" />
                </div>
                <div>
                  <label htmlFor="rm-area" className="block text-xs font-medium text-[#475569] mb-1">{tr('Diện tích (m²)', 'Area (m²)')}</label>
                  <input id="rm-area" type="number" min={8} value={newRoomArea} onChange={(e) => setNewRoomArea(e.target.value)} className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm tabular-nums" />
                </div>
                <div>
                  <label htmlFor="rm-rent" className="block text-xs font-medium text-[#475569] mb-1">{tr('Giá thuê (₫)', 'Monthly rent (₫)')}</label>
                  <input id="rm-rent" type="number" step={100000} value={newRoomRent} onChange={(e) => setNewRoomRent(e.target.value)} className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm tabular-nums" />
                </div>
                <button type="submit" className="h-10 rounded-lg bg-[#F25C05] hover:bg-[#D44E00] text-white text-sm font-semibold cursor-pointer">
                  {tr('Lưu phòng', 'Save Room')}
                </button>
                {roomError && <p className="sm:col-span-5 text-xs text-red-600">{roomError}</p>}
              </form>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {rooms.map((room) => {
                const statusMeta = ROOM_STATUS_META[room.status];
                const bld = db.buildings.find((b) => b.id === room.buildingId);
                const avail = evaluateRoomAvailability(room.status, room.lastConfirmedAt);
                const activeCtr = contracts.find((c) => c.roomId === room.id && (c.status === 'ACTIVE' || c.status === 'EXPIRING_SOON'));
                const editingPrice = priceEditRoomId === room.id;

                return (
                  <div key={room.id} className="bg-white border border-[#E2E8F0] rounded-xl p-4 flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-display text-lg font-bold text-[#0F172A] tabular-nums">{room.code}</div>
                        <div className="text-xs text-[#64748B] truncate max-w-[140px]">{bld?.name}</div>
                      </div>
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border whitespace-nowrap ${statusMeta.className}`}>
                        {getRoomStatusLabel(room.status, lang)}
                      </span>
                    </div>

                    <div className="text-sm space-y-1">
                      {editingPrice ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            step={100000}
                            value={draftRent}
                            onChange={(e) => setDraftRent(e.target.value)}
                            className="w-full h-8 px-2 border border-[#CBD5E1] rounded text-xs tabular-nums"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              updateRoomPrice(room.id, Number(draftRent));
                              setPriceEditRoomId(null);
                            }}
                            className="h-8 px-2.5 rounded bg-[#0057C2] text-white text-xs font-semibold cursor-pointer"
                          >
                            {tr('Lưu', 'Save')}
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#0057C2] tabular-nums">
                            {formatVND(room.baseRent)}{tr('/th', '/mo')}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setPriceEditRoomId(room.id);
                              setDraftRent(String(room.baseRent));
                            }}
                            className="text-[11px] text-[#64748B] hover:text-[#0057C2] underline cursor-pointer"
                          >
                            {tr('Sửa giá', 'Edit price')}
                          </button>
                        </div>
                      )}
                      <div className="text-xs text-[#64748B] tabular-nums">
                        {room.area} m² · {tr(`Tầng ${room.floor}`, `Floor ${room.floor}`)}
                      </div>
                      <div className={`text-[11px] ${avail.isStaleHidden ? 'text-red-600 font-semibold' : avail.isAgeing ? 'text-amber-700 font-medium' : 'text-[#64748B]'}`}>
                        {lang === 'en'
                          ? avail.isStaleHidden
                            ? `Hidden (>7d unconfirmed)`
                            : avail.isAgeing
                              ? `Confirm soon (${Math.round(avail.hoursSinceConfirmed)}h ago)`
                              : `Confirmed ${Math.max(0, Math.round(avail.hoursSinceConfirmed))}h ago`
                          : avail.badgeLabel}
                      </div>
                      {activeCtr && (
                        <div className="text-xs text-[#334155] truncate">
                          {tr('Khách:', 'Tenant:')} <span className="font-medium">{activeCtr.tenantName}</span>
                        </div>
                      )}
                    </div>

                    <div className="mt-auto pt-3 border-t border-[#F1F5F9] space-y-2">
                      <select
                        value={room.status}
                        onChange={(e) => updateRoomStatus(room.id, e.target.value as RoomStatus)}
                        aria-label={tr(`Trạng thái phòng ${room.code}`, `Status for room ${room.code}`)}
                        className="w-full h-9 px-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs font-medium text-[#0F172A] cursor-pointer"
                      >
                        <option value="AVAILABLE">{getRoomStatusLabel('AVAILABLE', lang)}</option>
                        <option value="AVAILABLE_SOON">{getRoomStatusLabel('AVAILABLE_SOON', lang)}</option>
                        <option value="RESERVED">{getRoomStatusLabel('RESERVED', lang)}</option>
                        <option value="OCCUPIED">{getRoomStatusLabel('OCCUPIED', lang)}</option>
                        <option value="MAINTENANCE">{getRoomStatusLabel('MAINTENANCE', lang)}</option>
                      </select>
                      {room.status === 'AVAILABLE' && (
                        <button
                          type="button"
                          onClick={() => confirmRooms([room.id])}
                          className="w-full h-8 rounded-lg bg-[#EEF4FC] hover:bg-[#DBEAFE] text-[#0057C2] text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {tr('Xác nhận còn trống', 'Confirm available')}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* BOOKINGS TAB */}
        {tab === 'bookings' && (
          <section className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-[#E2E8F0]">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">{tr('Quản lý lịch xem phòng', 'Viewing Appointments')}</h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                {tr('Mọi cập nhật trạng thái sẽ tự động gửi thông báo tới khách tìm phòng.', 'Status updates notify the renter automatically.')}
              </p>
            </div>
            <div className="divide-y divide-[#F1F5F9]">
              {appointments.length > 0 ? appointments.map((apt) => (
                <div key={apt.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="font-semibold text-[#0F172A] text-sm">{apt.listingTitle}</div>
                    <div className="text-xs text-[#475569] tabular-nums">
                      {tr('Khách:', 'Visitor:')} <strong>{apt.visitorName}</strong> ({apt.visitorPhone}) · {apt.date} · {apt.timeSlot}
                    </div>
                    {apt.note && <div className="text-xs text-[#64748B]">{tr('Ghi chú:', 'Note:')} {apt.note}</div>}
                  </div>
                  <select
                    value={apt.status}
                    onChange={(e) => updateAppointmentStatus(apt.id, e.target.value as AppointmentStatus)}
                    className="h-9 px-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs font-medium text-[#0F172A] cursor-pointer"
                  >
                    {(['PENDING', 'CONFIRMED', 'RESCHEDULED', 'DECLINED', 'COMPLETED', 'NO_SHOW', 'CANCELLED'] as AppointmentStatus[]).map((st) => (
                      <option key={st} value={st}>{getAppointmentStatusLabel(st, lang)}</option>
                    ))}
                  </select>
                </div>
              )) : (
                <div className="p-10 text-center text-xs text-[#64748B]">
                  {tr('Chưa có lịch hẹn nào trong tổ chức của bạn.', 'No viewing appointments in your organization yet.')}
                </div>
              )}
            </div>
          </section>
        )}

        {/* CONTRACTS TAB */}
        {tab === 'contracts' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#64748B]">
                {tr(
                  'Hệ thống chặn chồng lấn hợp đồng trên cùng phòng và tách riêng sổ tiền cọc khỏi doanh thu thuê.',
                  'Overlapping leases on the same room are blocked and deposits are tracked separately from rental revenue.'
                )}
              </p>
              <button
                type="button"
                onClick={() => setCreatingContract((p) => !p)}
                className="h-10 px-4 rounded-lg bg-[#0057C2] hover:bg-[#004299] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {tr('Tạo & kích hoạt hợp đồng', 'Create & Activate Contract')}
              </button>
            </div>

            {creatingContract && (
              <form onSubmit={handleCreateContractSubmit} className="bg-white border border-[#E2E8F0] rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">{tr('Chọn phòng *', 'Select room *')}</label>
                  <select value={ctrRoomId} onChange={(e) => setCtrRoomId(e.target.value)} className="w-full h-10 px-2.5 border border-[#E2E8F0] rounded-lg text-sm">
                    <option value="">{tr('-- Chọn phòng --', '-- Select room --')}</option>
                    {rooms.filter((r) => r.status === 'AVAILABLE' || r.status === 'RESERVED').map((r) => (
                      <option key={r.id} value={r.id}>{r.code} ({formatVND(r.baseRent)})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">{tr('Họ tên người thuê *', 'Tenant full name *')}</label>
                  <input type="text" value={ctrName} onChange={(e) => setCtrName(e.target.value)} placeholder={tr('Nguyễn Văn Bình', 'Nguyen Van Binh')} className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">{tr('Số điện thoại *', 'Phone number *')}</label>
                  <input type="tel" value={ctrPhone} onChange={(e) => setCtrPhone(e.target.value)} placeholder="0901 112 223" className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">{tr('Ngày bắt đầu', 'Start date')}</label>
                  <input type="date" value={ctrStart} onChange={(e) => setCtrStart(e.target.value)} className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">{tr('Ngày kết thúc', 'End date')}</label>
                  <input type="date" value={ctrEnd} onChange={(e) => setCtrEnd(e.target.value)} className="w-full h-10 px-3 border border-[#E2E8F0] rounded-lg text-sm" />
                </div>
                <button type="submit" className="h-10 rounded-lg bg-[#F25C05] hover:bg-[#D44E00] text-white text-sm font-semibold cursor-pointer">
                  {tr('Kích hoạt (bản mẫu)', 'Activate (Demo)')}
                </button>
                {ctrError && <p className="sm:col-span-3 text-xs text-red-600">{ctrError}</p>}
              </form>
            )}

            <div className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-sm">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs text-[#64748B]">
                    <tr>
                      <th className="text-left px-4 py-3 font-semibold">{tr('Phòng & Mã mời', 'Room & Invite Code')}</th>
                      <th className="text-left px-4 py-3 font-semibold">{tr('Người thuê', 'Tenant')}</th>
                      <th className="text-left px-4 py-3 font-semibold">{tr('Thời hạn', 'Term')}</th>
                      <th className="text-right px-4 py-3 font-semibold">{tr('Giá thuê', 'Rent')}</th>
                      <th className="text-right px-4 py-3 font-semibold">{tr('Cọc đang giữ', 'Deposit Held')}</th>
                      <th className="text-right px-4 py-3 font-semibold">{tr('Thao tác', 'Actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {contracts.map((c) => (
                      <tr key={c.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#0F172A] tabular-nums">{c.roomCode}</div>
                          <div className="text-[11px] font-mono text-[#0057C2]">{c.inviteCode}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-[#0F172A]">{c.tenantName}</div>
                          <div className="text-xs text-[#64748B] tabular-nums">{c.tenantPhone}</div>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#334155] tabular-nums">
                          {c.startDate} → {c.endDate}
                          <div className="text-[11px] text-[#64748B]">{getRoomStatusLabel(c.status, lang)}</div>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums font-medium">{formatVND(c.monthlyRent)}</td>
                        <td className="px-4 py-3 text-right tabular-nums font-semibold text-[#0057C2]">{formatVND(c.depositHeld)}</td>
                        <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                          {(c.status === 'ACTIVE' || c.status === 'EXPIRING_SOON') && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  const nextYear = new Date(`${c.endDate}T00:00:00Z`);
                                  nextYear.setUTCMonth(nextYear.getUTCMonth() + 6);
                                  renewContractById(c.id, nextYear.toISOString().split('T')[0]);
                                }}
                                className="text-xs font-medium text-[#0057C2] hover:underline cursor-pointer"
                              >
                                {tr('Gia hạn +6T', 'Renew +6M')}
                              </button>
                              <button
                                type="button"
                                onClick={() => terminateContract(c.id, 0, tr('Hoàn tất hợp đồng mẫu', 'Completed demo contract'))}
                                className="text-xs font-medium text-red-600 hover:underline cursor-pointer"
                              >
                                {tr('Thanh lý', 'Terminate')}
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* INVOICES, PAYMENT LEDGER & METERS */}
        {tab === 'invoices' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <label className="text-xs font-medium text-[#475569]">{tr('Kỳ hóa đơn:', 'Billing period:')}</label>
                <select
                  value={invoicePeriod}
                  onChange={(e) => setInvoicePeriod(e.target.value)}
                  className="h-9 px-3 bg-white border border-[#E2E8F0] rounded-lg text-sm font-medium cursor-pointer"
                >
                  <option value="10/2026">10/2026</option>
                  <option value="11/2026">11/2026</option>
                  <option value="12/2026">12/2026</option>
                  <option value="01/2027">01/2027</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => generateInvoices(invoicePeriod, accessibleOrgIds.length === 1 ? accessibleOrgIds[0] : 'all')}
                className="h-9 px-4 rounded-lg bg-[#0057C2] hover:bg-[#004299] text-white text-xs font-semibold cursor-pointer"
              >
                {tr(`Tạo hàng loạt hóa đơn kỳ ${invoicePeriod}`, `Generate invoices for ${invoicePeriod}`)}
              </button>
            </div>

            {paymentError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{paymentError}</span>
              </div>
            )}

            <section className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-sm">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs text-[#64748B]">
                    <tr>
                      <th className="text-left px-4 py-3 font-semibold">{tr('Phòng / Khách', 'Room / Tenant')}</th>
                      <th className="text-right px-4 py-3 font-semibold">{tr('Tổng tiền', 'Total')}</th>
                      <th className="text-right px-4 py-3 font-semibold">{tr('Đã thu', 'Paid')}</th>
                      <th className="text-right px-4 py-3 font-semibold">{tr('Còn lại', 'Remaining')}</th>
                      <th className="text-left px-4 py-3 font-semibold">{tr('Trạng thái', 'Status')}</th>
                      <th className="text-right px-4 py-3 font-semibold">{tr('Ghi nhận thanh toán', 'Record Payment')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {invoices.map((inv) => {
                      const remaining = Math.max(0, inv.totalAmount - inv.paidAmount);
                      return (
                        <tr key={inv.id} className="hover:bg-[#F8FAFC]">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-[#0F172A] tabular-nums">{inv.roomCode} · {inv.tenantName}</div>
                            <div className="text-xs text-[#64748B]">{tr(`Hạn ${inv.dueDate}`, `Due ${inv.dueDate}`)}</div>
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums font-medium">{formatVND(inv.totalAmount)}</td>
                          <td className="px-4 py-3 text-right tabular-nums text-emerald-700 font-medium">{formatVND(inv.paidAmount)}</td>
                          <td className="px-4 py-3 text-right tabular-nums text-[#F25C05] font-semibold">{formatVND(remaining)}</td>
                          <td className="px-4 py-3">
                            <span className={`text-xs font-semibold px-2.5 py-1 rounded-md whitespace-nowrap ${INVOICE_STATUS_META[inv.status].className}`}>
                              {getInvoiceStatusLabel(inv.status, lang)}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            {remaining > 0 ? (
                              <div className="inline-flex items-center gap-1.5">
                                <input
                                  type="number"
                                  placeholder={String(remaining)}
                                  value={payAmountByInv[inv.id] ?? ''}
                                  onChange={(e) => setPayAmountByInv((p) => ({ ...p, [inv.id]: e.target.value }))}
                                  className="w-28 h-8 px-2 border border-[#CBD5E1] rounded text-xs tabular-nums"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleCustomPayment(inv.id, remaining)}
                                  className="h-8 px-3 rounded-lg bg-[#0057C2] hover:bg-[#004299] text-white text-xs font-semibold cursor-pointer"
                                >
                                  {tr('Ghi thu', 'Record')}
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-[#64748B]">{tr('Hoàn tất', 'Settled')}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Recent Payment Ledger */}
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-3">
              <h3 className="font-display text-base font-bold text-[#0F172A]">{tr('Sổ giao dịch thanh toán gần nhất', 'Recent Payment Ledger')}</h3>
              <div className="divide-y divide-[#F1F5F9] text-xs">
                {payments.map((p) => (
                  <div key={p.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <strong className="tabular-nums text-[#0F172A]">{p.referenceCode}</strong> · {p.payerName} · {p.note}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`font-bold tabular-nums ${p.amount < 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                        {p.amount > 0 ? '+' : ''}{formatVND(p.amount)}
                      </span>
                      {p.status === 'COMPLETED' && p.amount > 0 && (
                        <button
                          type="button"
                          onClick={() => refundPaymentById(p.id, tr('Hoàn tiền điều chỉnh mẫu', 'Demo refund adjustment'))}
                          className="inline-flex items-center gap-1 text-[11px] text-[#64748B] hover:text-red-600 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          {tr('Hoàn', 'Refund')}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Meter Reading update */}
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-4">
              <h3 className="font-display text-base font-bold text-[#0F172A]">{tr('Ghi chỉ số điện nước & thay công tơ', 'Utility Meter Readings & Replacements')}</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {rooms.filter((r) => r.status === 'OCCUPIED').slice(0, 9).map((r) => {
                  const isEditing = editingMeterRoomId === r.id;
                  return (
                    <div key={r.id} className="p-4 border border-[#E2E8F0] rounded-xl space-y-2.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-semibold text-[#0F172A] tabular-nums">{r.code}</span>
                        <span className="text-xs text-[#64748B] tabular-nums">
                          {Math.max(0, r.currElectricityReading - r.prevElectricityReading)} kWh
                        </span>
                      </div>
                      {isEditing ? (
                        <div className="space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            <input type="number" value={draftElec} onChange={(e) => setDraftElec(e.target.value)} aria-label={tr('Chỉ số điện mới', 'New electricity reading')} className="h-8 px-2 border border-[#CBD5E1] rounded text-xs tabular-nums" />
                            <input type="number" value={draftWater} onChange={(e) => setDraftWater(e.target.value)} aria-label={tr('Chỉ số nước mới', 'New water reading')} className="h-8 px-2 border border-[#CBD5E1] rounded text-xs tabular-nums" />
                          </div>
                          <label className="flex items-center gap-1.5 text-[11px] text-[#475569] cursor-pointer">
                            <input type="checkbox" checked={isReplacement} onChange={(e) => setIsReplacement(e.target.checked)} className="accent-[#0057C2]" />
                            {tr('Thay công tơ mới (đặt lại mốc 0)', 'Meter replaced (reset baseline to 0)')}
                          </label>
                          {meterError && <p className="text-[11px] text-red-600">{meterError}</p>}
                          <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setEditingMeterRoomId(null)} className="text-xs text-[#64748B] cursor-pointer">{tr('Hủy', 'Cancel')}</button>
                            <button type="button" onClick={() => saveMeter(r)} className="h-7 px-3 rounded bg-[#0057C2] text-white text-xs font-semibold cursor-pointer">{tr('Lưu', 'Save')}</button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between text-xs text-[#475569]">
                          <span className="tabular-nums">{tr('Điện', 'Power')} {r.prevElectricityReading} → {r.currElectricityReading}</span>
                          <button type="button" onClick={() => openMeterEditor(r)} className="text-[#0057C2] font-semibold hover:underline cursor-pointer">
                            {tr('Cập nhật', 'Update')}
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

        {/* MAINTENANCE */}
        {tab === 'maintenance' && (
          <section className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-[#E2E8F0]">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">{tr('Yêu cầu bảo trì & sửa chữa', 'Maintenance & Repair Requests')}</h2>
            </div>
            <div className="divide-y divide-[#F1F5F9]">
              {tickets.map((t) => (
                <div key={t.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#0F172A] tabular-nums">{t.roomCode}</span>
                      <span className="text-sm font-medium text-[#0F172A]">{t.title}</span>
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded ${TICKET_STATUS_META[t.status].className}`}>
                        {getTicketStatusLabel(t.status, lang)}
                      </span>
                    </div>
                    <p className="text-xs text-[#64748B]">
                      {getTicketCategoryLabel(t.category, lang)} · {getTicketPriorityLabel(t.priority, lang)} · {tr('Báo bởi', 'Reported by')} {t.reporterName}
                    </p>
                    <p className="text-xs text-[#475569]">{t.description}</p>
                  </div>
                  <select
                    value={t.status}
                    onChange={(e) => updateTicketStatus(t.id, e.target.value as TicketStatus)}
                    className="h-9 px-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs font-medium cursor-pointer"
                  >
                    {(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as TicketStatus[]).map((st) => (
                      <option key={st} value={st}>{getTicketStatusLabel(st, lang)}</option>
                    ))}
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
