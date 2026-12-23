import { useState } from 'react';
import { X } from 'lucide-react';
import type {
  EscalationType,
  MasterLease,
  MasterLeaseStatus,
  OperatingScope,
  PaymentCycle,
  PropertyBuilding,
  PropertyOwner,
} from '../../types/domain';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  getEscalationTypeLabel,
  getPaymentCycleLabel,
  getRoomStatusLabel,
} from '../../i18n/labels';

interface MasterLeaseFormModalProps {
  existing?: MasterLease | null;
  buildings: PropertyBuilding[];
  owners: PropertyOwner[];
  defaultOrganizationId: string;
  onClose: () => void;
  onSave: (payload: {
    isEdit: boolean;
    id?: string;
    contractCode: string;
    organizationId: string;
    ownerId: string;
    buildingId: string;
    scopeKind: OperatingScope['scopeKind'];
    floorNumbersText: string;
    roomIdsText: string;
    startDate: string;
    endDate: string;
    monthlyRent: number;
    paymentCycle: PaymentCycle;
    dueDay: number;
    prepaidMonths: number;
    depositPaidAmount: number;
    rentFreeDays: number;
    renovationGraceDays: number;
    escalationType: EscalationType;
    escalationValue: number;
    escalationCapPercent?: number;
    subleaseAllowed: boolean;
    renovationAllowed: boolean;
    status: MasterLeaseStatus;
    notes: string;
  }) => { ok: boolean; error?: string };
}

const STATUS_OPTIONS: MasterLeaseStatus[] = [
  'DRAFT',
  'PENDING_APPROVAL',
  'ACTIVE',
  'EXPIRING_SOON',
  'TERMINATED',
];

const PAYMENT_CYCLES: PaymentCycle[] = ['MONTHLY', 'QUARTERLY', 'SEMIANNUAL', 'ANNUAL'];
const ESCALATION_TYPES: EscalationType[] = ['NONE', 'PERCENTAGE', 'FIXED_AMOUNT', 'STEPPED'];

export function MasterLeaseFormModal({
  existing,
  buildings,
  owners,
  defaultOrganizationId,
  onClose,
  onSave,
}: MasterLeaseFormModalProps) {
  const { lang, tr } = useLanguage();
  const initialScope = existing?.scopes[0];

  const [contractCode, setContractCode] = useState(existing?.contractCode || `ML-${String(Date.now()).slice(-4)}`);
  const [ownerId, setOwnerId] = useState(existing?.ownerId || owners[0]?.id || '');
  const [buildingId, setBuildingId] = useState(existing?.buildingId || buildings[0]?.id || '');
  const [scopeKind, setScopeKind] = useState<OperatingScope['scopeKind']>(initialScope?.scopeKind || 'WHOLE_BUILDING');
  const [floorNumbersText, setFloorNumbersText] = useState((initialScope?.floorNumbers || []).join(', '));
  const [roomIdsText, setRoomIdsText] = useState((initialScope?.roomIds || []).join(', '));
  const [startDate, setStartDate] = useState(existing?.startDate || new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(
    existing?.endDate || new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10)
  );
  const [monthlyRent, setMonthlyRent] = useState(String(existing?.monthlyRent || 50_000_000));
  const [paymentCycle, setPaymentCycle] = useState<PaymentCycle>(existing?.paymentCycle || 'MONTHLY');
  const [dueDay, setDueDay] = useState(String(existing?.dueDay || 5));
  const [prepaidMonths, setPrepaidMonths] = useState(String(existing?.prepaidMonths || 0));
  const [depositPaidAmount, setDepositPaidAmount] = useState(String(existing?.depositPaidAmount || 100_000_000));
  const [rentFreeDays, setRentFreeDays] = useState(String(existing?.rentFreeDays || 15));
  const [renovationGraceDays, setRenovationGraceDays] = useState(String(existing?.renovationGraceDays || 0));
  const [escalationType, setEscalationType] = useState<EscalationType>(existing?.escalationType || 'PERCENTAGE');
  const [escalationValue, setEscalationValue] = useState(String(existing?.escalationValue ?? 5));
  const [escalationCapPercent, setEscalationCapPercent] = useState(
    existing?.escalationCapPercent !== undefined ? String(existing.escalationCapPercent) : '10'
  );
  const [subleaseAllowed, setSubleaseAllowed] = useState(existing?.subleaseAllowed ?? true);
  const [renovationAllowed, setRenovationAllowed] = useState(existing?.renovationAllowed ?? true);
  const [status, setStatus] = useState<MasterLeaseStatus>(existing?.status || 'ACTIVE');
  const [notes, setNotes] = useState(existing?.notes || '');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const rent = Math.round(Number(monthlyRent));
    if (!contractCode.trim()) {
      setError(tr('Vui lòng nhập mã hợp đồng.', 'Please enter a contract code.'));
      return;
    }
    if (!ownerId || !buildingId) {
      setError(tr('Vui lòng chọn chủ sở hữu và tòa nhà.', 'Please select an owner and building.'));
      return;
    }
    if (!Number.isFinite(rent) || rent <= 0) {
      setError(tr('Giá thuê hàng tháng phải lớn hơn 0.', 'Monthly rent must be greater than 0.'));
      return;
    }
    if (endDate <= startDate) {
      setError(tr('Ngày kết thúc phải sau ngày bắt đầu.', 'End date must be after start date.'));
      return;
    }

    const res = onSave({
      isEdit: Boolean(existing),
      id: existing?.id,
      contractCode: contractCode.trim(),
      organizationId: existing?.organizationId || defaultOrganizationId,
      ownerId,
      buildingId,
      scopeKind,
      floorNumbersText,
      roomIdsText,
      startDate,
      endDate,
      monthlyRent: rent,
      paymentCycle,
      dueDay: Math.min(28, Math.max(1, Number(dueDay) || 5)),
      prepaidMonths: Math.max(0, Number(prepaidMonths) || 0),
      depositPaidAmount: Math.max(0, Math.round(Number(depositPaidAmount) || 0)),
      rentFreeDays: Math.max(0, Number(rentFreeDays) || 0),
      renovationGraceDays: Math.max(0, Number(renovationGraceDays) || 0),
      escalationType,
      escalationValue: Number(escalationValue) || 0,
      escalationCapPercent: escalationCapPercent.trim() ? Number(escalationCapPercent) : undefined,
      subleaseAllowed,
      renovationAllowed,
      status,
      notes: notes.trim(),
    });
    if (!res.ok) {
      setError(res.error || tr('Không thể lưu hợp đồng thuê gốc.', 'Could not save master lease.'));
      return;
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0F172A]/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-[#E2E8F0] w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="sticky top-0 bg-white px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#102A43]">
              {existing
                ? tr(`Chỉnh sửa hợp đồng thuê gốc ${existing.contractCode}`, `Edit Master Lease ${existing.contractCode}`)
                : tr('Tạo mới hợp đồng thuê gốc', 'Create New Master Lease')}
            </h2>
            <p className="text-xs text-[#64748B]">
              {tr('Hệ thống tự động kiểm tra chồng lấn phạm vi và sinh lịch thuê.', 'Automatically checks scope overlap and generates rent schedules.')}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg hover:bg-[#F5F7FA] cursor-pointer">
            <X className="w-5 h-5 text-[#64748B]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{tr('Mã hợp đồng *', 'Contract Code *')}</span>
              <input
                value={contractCode}
                onChange={(e) => setContractCode(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm font-mono"
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{tr('Trạng thái', 'Status')}</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as MasterLeaseStatus)}
                className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>{getRoomStatusLabel(opt, lang)}</option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{tr('Chủ sở hữu *', 'Property Owner *')}</span>
              <select
                value={ownerId}
                onChange={(e) => setOwnerId(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm"
              >
                {owners.map((o) => (
                  <option key={o.id} value={o.id}>{o.ownerCode} — {o.displayName}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{tr('Tòa nhà *', 'Building *')}</span>
              <select
                value={buildingId}
                onChange={(e) => setBuildingId(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm"
              >
                {buildings.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{tr('Phạm vi bàn giao', 'Operating Scope')}</span>
              <select
                value={scopeKind}
                onChange={(e) => setScopeKind(e.target.value as OperatingScope['scopeKind'])}
                className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm"
              >
                <option value="WHOLE_BUILDING">{tr('Nguyên tòa nhà', 'Whole Building')}</option>
                <option value="FLOORS">{tr('Theo tầng', 'Selected Floors')}</option>
                <option value="ROOMS">{tr('Theo phòng cụ thể', 'Selected Rooms')}</option>
              </select>
            </label>
            {scopeKind === 'FLOORS' && (
              <label className="space-y-1 text-xs font-medium text-[#334155]">
                <span>{tr('Số tầng (cách nhau dấu phẩy)', 'Floor numbers (comma separated)')}</span>
                <input
                  value={floorNumbersText}
                  onChange={(e) => setFloorNumbersText(e.target.value)}
                  placeholder="1, 2, 3"
                  className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm"
                />
              </label>
            )}
            {scopeKind === 'ROOMS' && (
              <label className="space-y-1 text-xs font-medium text-[#334155]">
                <span>{tr('Mã phòng (cách nhau dấu phẩy)', 'Room IDs (comma separated)')}</span>
                <input
                  value={roomIdsText}
                  onChange={(e) => setRoomIdsText(e.target.value)}
                  placeholder="room-101, room-102"
                  className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm"
                />
              </label>
            )}

            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{tr('Ngày bắt đầu *', 'Start Date *')}</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm"
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{tr('Ngày kết thúc *', 'End Date *')}</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm"
              />
            </label>

            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{tr('Giá thuê / tháng (VNĐ) *', 'Monthly Rent (VND) *')}</span>
              <input
                type="number"
                min={1}
                value={monthlyRent}
                onChange={(e) => setMonthlyRent(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm tabular-nums"
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{tr('Tiền cọc giao chủ nhà (VNĐ)', 'Deposit Paid to Owner (VND)')}</span>
              <input
                type="number"
                min={0}
                value={depositPaidAmount}
                onChange={(e) => setDepositPaidAmount(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm tabular-nums"
              />
            </label>

            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{tr('Chu kỳ thanh toán', 'Payment Cycle')}</span>
              <select
                value={paymentCycle}
                onChange={(e) => setPaymentCycle(e.target.value as PaymentCycle)}
                className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm"
              >
                {PAYMENT_CYCLES.map((c) => (
                  <option key={c} value={c}>{getPaymentCycleLabel(c, lang)}</option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-3 gap-2">
              <label className="space-y-1 text-xs font-medium text-[#334155]">
                <span>{tr('Ngày TT', 'Due Day')}</span>
                <input type="number" min={1} max={28} value={dueDay} onChange={(e) => setDueDay(e.target.value)} className="w-full h-10 px-2 rounded-lg border border-[#E2E8F0] text-sm" />
              </label>
              <label className="space-y-1 text-xs font-medium text-[#334155]">
                <span>{tr('Miễn thuê', 'Free Days')}</span>
                <input type="number" min={0} value={rentFreeDays} onChange={(e) => setRentFreeDays(e.target.value)} className="w-full h-10 px-2 rounded-lg border border-[#E2E8F0] text-sm" />
              </label>
              <label className="space-y-1 text-xs font-medium text-[#334155]">
                <span>{tr('Trả trước', 'Prepaid')}</span>
                <input type="number" min={0} value={prepaidMonths} onChange={(e) => setPrepaidMonths(e.target.value)} className="w-full h-10 px-2 rounded-lg border border-[#E2E8F0] text-sm" />
              </label>
            </div>

            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{tr('Điều chỉnh giá', 'Escalation Type')}</span>
              <select
                value={escalationType}
                onChange={(e) => setEscalationType(e.target.value as EscalationType)}
                className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm"
              >
                {ESCALATION_TYPES.map((t) => (
                  <option key={t} value={t}>{getEscalationTypeLabel(t, lang)}</option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1 text-xs font-medium text-[#334155]">
                <span>{tr('Mức tăng', 'Value')}</span>
                <input type="number" value={escalationValue} onChange={(e) => setEscalationValue(e.target.value)} className="w-full h-10 px-2 rounded-lg border border-[#E2E8F0] text-sm" />
              </label>
              <label className="space-y-1 text-xs font-medium text-[#334155]">
                <span>{tr('Trần tăng %', 'Cap %')}</span>
                <input type="number" value={escalationCapPercent} onChange={(e) => setEscalationCapPercent(e.target.value)} className="w-full h-10 px-2 rounded-lg border border-[#E2E8F0] text-sm" />
              </label>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-1 text-xs text-[#334155]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={subleaseAllowed} onChange={(e) => setSubleaseAllowed(e.target.checked)} className="rounded accent-[#00A982]" />
              {tr('Cho phép cho thuê lại', 'Allow subleasing')}
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={renovationAllowed} onChange={(e) => setRenovationAllowed(e.target.checked)} className="rounded accent-[#00A982]" />
              {tr('Cho phép cải tạo phòng', 'Allow renovation')}
            </label>
            <label className="inline-flex items-center gap-2">
              <span>{tr('Ân hạn cải tạo (ngày):', 'Renovation grace days:')}</span>
              <input type="number" min={0} value={renovationGraceDays} onChange={(e) => setRenovationGraceDays(e.target.value)} className="w-20 h-8 px-2 rounded border border-[#E2E8F0] text-xs" />
            </label>
          </div>

          <label className="block space-y-1 text-xs font-medium text-[#334155]">
            <span>{tr('Ghi chú hợp đồng', 'Notes')}</span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
            />
          </label>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-xl border border-[#E2E8F0] text-sm font-semibold text-[#334155] hover:bg-[#F5F7FA] cursor-pointer"
            >
              {tr('Hủy', 'Cancel')}
            </button>
            <button
              type="submit"
              className="h-10 px-5 rounded-xl bg-[#00A982] hover:bg-[#007F64] text-white text-sm font-semibold cursor-pointer"
            >
              {existing ? tr('Cập nhật hợp đồng', 'Update Lease') : tr('Lưu hợp đồng', 'Save Lease')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
