import { useState } from 'react';
import { X } from 'lucide-react';
import type { CommissionPolicy, CommissionType } from '../../types/domain';
import { useLanguage } from '../../contexts/LanguageContext';

interface CommissionPolicyFormModalProps {
  existing?: CommissionPolicy | null;
  defaultOrganizationId: string;
  onClose: () => void;
  onSave: (policy: CommissionPolicy, isEdit: boolean) => void;
}

const COMMISSION_TYPES: Array<{ value: CommissionType; label: string }> = [
  { value: 'COM01_FIXED', label: 'COM01 — Fixed Amount' },
  { value: 'COM02_PERCENT_FIRST_MONTH', label: 'COM02 — % First Month Rent' },
  { value: 'COM03_PERCENT_CONTRACT_VALUE', label: 'COM03 — % Total Contract Value' },
  { value: 'COM04_PERCENT_COLLECTION', label: 'COM04 — % Actual Collection' },
  { value: 'COM05_TIERED', label: 'COM05 — Tiered' },
  { value: 'COM06_DURATION_BASED', label: 'COM06 — Duration Based' },
  { value: 'COM08_VACANCY_DURATION_BONUS', label: 'COM08 — Vacancy Duration Bonus' },
  { value: 'COM09_RENEWAL', label: 'COM09 — Renewal' },
  { value: 'COM12_CAMPAIGN_BONUS', label: 'COM12 — Campaign Bonus' },
];

export function CommissionPolicyFormModal({
  existing,
  defaultOrganizationId,
  onClose,
  onSave,
}: CommissionPolicyFormModalProps) {
  const { tr } = useLanguage();
  const [policyCode, setPolicyCode] = useState(existing?.policyCode || `CPOL-${String(Date.now()).slice(-4)}`);
  const [name, setName] = useState(existing?.name || '');
  const [scopeType, setScopeType] = useState<CommissionPolicy['scopeType']>(existing?.scopeType || 'ORGANIZATION');
  const [commissionType, setCommissionType] = useState<CommissionType>(existing?.commissionType || 'COM02_PERCENT_FIRST_MONTH');
  const [calculationBasis, setCalculationBasis] = useState<CommissionPolicy['calculationBasis']>(
    existing?.calculationBasis || 'FIRST_MONTH_RENT'
  );
  const [percentage, setPercentage] = useState(String(existing?.percentage ?? 50));
  const [fixedAmount, setFixedAmount] = useState(String(existing?.fixedAmount ?? 0));
  const [campaignBonus, setCampaignBonus] = useState(String(existing?.campaignBonus ?? 0));
  const [minContractMonths, setMinContractMonths] = useState(String(existing?.minContractMonths ?? 6));
  const [priority, setPriority] = useState(String(existing?.priority ?? 10));
  const [holdingDays, setHoldingDays] = useState(String(existing?.holdingDays ?? 7));
  const [effectiveFrom, setEffectiveFrom] = useState(existing?.effectiveFrom || new Date().toISOString().slice(0, 10));
  const [effectiveTo, setEffectiveTo] = useState(existing?.effectiveTo || '');
  const [requireSignedContract, setRequireSignedContract] = useState(existing?.requireSignedContract ?? true);
  const [requireFirstMonthPaid, setRequireFirstMonthPaid] = useState(existing?.requireFirstMonthPaid ?? true);
  const [requireMoveIn, setRequireMoveIn] = useState(existing?.requireMoveIn ?? false);
  const [active, setActive] = useState(existing?.active ?? true);
  const [notes, setNotes] = useState(existing?.notes || '');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const pct = Number(percentage);
    if (!policyCode.trim() || !name.trim()) {
      setError(tr('Vui lòng nhập mã và tên chính sách hoa hồng.', 'Please enter policy code and name.'));
      return;
    }
    if (!Number.isFinite(pct) || pct < 0 || pct > 200) {
      setError(tr('Tỷ lệ % phải nằm trong khoảng 0 đến 200%.', 'Percentage must be between 0 and 200%.'));
      return;
    }

    const nowIso = new Date().toISOString();
    const policy: CommissionPolicy = {
      id: existing?.id || `cpol-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      policyCode: policyCode.trim(),
      organizationId: existing?.organizationId || defaultOrganizationId,
      name: name.trim(),
      version: existing ? existing.version + 1 : 1,
      scopeType,
      scopeId: existing?.scopeId,
      commissionType,
      calculationBasis,
      percentage: pct,
      fixedAmount: Math.max(0, Math.round(Number(fixedAmount) || 0)),
      campaignBonus: Math.max(0, Math.round(Number(campaignBonus) || 0)),
      minimumAmount: existing?.minimumAmount,
      maximumAmount: existing?.maximumAmount,
      minContractMonths: Math.max(1, Number(minContractMonths) || 6),
      requireSignedContract,
      requireMoveIn,
      requireFirstMonthPaid,
      holdingDays: Math.max(0, Number(holdingDays) || 0),
      tiers: existing?.tiers,
      priority: Math.max(0, Number(priority) || 10),
      stackable: existing?.stackable ?? false,
      active,
      effectiveFrom,
      effectiveTo: effectiveTo || undefined,
      notes: notes.trim() || undefined,
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    onSave(policy, Boolean(existing));
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0F172A]/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-[#E2E8F0] w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="sticky top-0 bg-white px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#102A43]">
              {existing
                ? tr(`Chỉnh sửa chính sách ${existing.policyCode}`, `Edit Policy ${existing.policyCode}`)
                : tr('Tạo chính sách hoa hồng mới', 'Create Commission Policy')}
            </h2>
            <p className="text-xs text-[#64748B]">
              {tr('Các bản ghi hoa hồng đã chốt (frozen snapshot) sẽ không bị thay đổi.', 'Frozen commission snapshots are never altered by policy edits.')}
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
              <span>{tr('Mã chính sách *', 'Policy Code *')}</span>
              <input value={policyCode} onChange={(e) => setPolicyCode(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm font-mono" />
            </label>
            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{tr('Phạm vi áp dụng', 'Scope')}</span>
              <select value={scopeType} onChange={(e) => setScopeType(e.target.value as CommissionPolicy['scopeType'])} className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm">
                <option value="ORGANIZATION">ORGANIZATION</option>
                <option value="AGENCY">AGENCY</option>
                <option value="BROKER">BROKER</option>
                <option value="BUILDING">BUILDING</option>
                <option value="CAMPAIGN">CAMPAIGN</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1 text-xs font-medium text-[#334155]">
            <span>{tr('Tên chính sách *', 'Policy Name *')}</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={tr('VD: Hoa hồng 50% tháng đầu cho HĐ >= 6 tháng', 'e.g. 50% First-Month Commission (6+ mo lease)')}
              className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm"
            />
          </label>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{tr('Mô hình tính', 'Commission Model')}</span>
              <select value={commissionType} onChange={(e) => setCommissionType(e.target.value as CommissionType)} className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm">
                {COMMISSION_TYPES.map((ct) => (
                  <option key={ct.value} value={ct.value}>{ct.label}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{tr('Cơ sở tính', 'Calculation Basis')}</span>
              <select value={calculationBasis} onChange={(e) => setCalculationBasis(e.target.value as CommissionPolicy['calculationBasis'])} className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm">
                <option value="FIRST_MONTH_RENT">FIRST_MONTH_RENT</option>
                <option value="CONTRACT_VALUE">CONTRACT_VALUE</option>
                <option value="ACTUAL_COLLECTION">ACTUAL_COLLECTION</option>
                <option value="FIXED">FIXED</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{tr('Tỷ lệ (%)', 'Rate (%)')}</span>
              <input type="number" step="0.5" min={0} max={200} value={percentage} onChange={(e) => setPercentage(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm tabular-nums" />
            </label>
            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{tr('Cố định (VNĐ)', 'Fixed (VND)')}</span>
              <input type="number" min={0} value={fixedAmount} onChange={(e) => setFixedAmount(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm tabular-nums" />
            </label>
            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{tr('Thưởng (VNĐ)', 'Bonus (VND)')}</span>
              <input type="number" min={0} value={campaignBonus} onChange={(e) => setCampaignBonus(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm tabular-nums" />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{tr('HĐ tối thiểu (tháng)', 'Min Months')}</span>
              <input type="number" min={1} value={minContractMonths} onChange={(e) => setMinContractMonths(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm" />
            </label>
            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{tr('Ngày giữ tiền', 'Hold Days')}</span>
              <input type="number" min={0} value={holdingDays} onChange={(e) => setHoldingDays(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm" />
            </label>
            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{tr('Độ ưu tiên', 'Priority')}</span>
              <input type="number" min={0} value={priority} onChange={(e) => setPriority(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm" />
            </label>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{tr('Hiệu lực từ', 'Effective From')}</span>
              <input type="date" value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm" />
            </label>
            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{tr('Hiệu lực đến (tùy chọn)', 'Effective To (optional)')}</span>
              <input type="date" value={effectiveTo} onChange={(e) => setEffectiveTo(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm" />
            </label>
          </div>

          <div className="flex flex-wrap gap-4 text-xs text-[#334155]">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={requireSignedContract} onChange={(e) => setRequireSignedContract(e.target.checked)} className="accent-[#00A982]" />
              {tr('Bắt buộc ký HĐ', 'Require signed lease')}
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={requireFirstMonthPaid} onChange={(e) => setRequireFirstMonthPaid(e.target.checked)} className="accent-[#00A982]" />
              {tr('Đã thu tháng đầu', 'Require 1st month paid')}
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={requireMoveIn} onChange={(e) => setRequireMoveIn(e.target.checked)} className="accent-[#00A982]" />
              {tr('Đã nhận phòng', 'Require move-in')}
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-[#007F64]">
              <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="accent-[#00A982]" />
              {tr('Đang kích hoạt', 'Active')}
            </label>
          </div>

          <label className="block space-y-1 text-xs font-medium text-[#334155]">
            <span>{tr('Ghi chú', 'Notes')}</span>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm" />
          </label>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
            <button type="button" onClick={onClose} className="h-10 px-4 rounded-xl border border-[#E2E8F0] text-sm font-semibold text-[#334155] hover:bg-[#F5F7FA] cursor-pointer">
              {tr('Hủy', 'Cancel')}
            </button>
            <button type="submit" className="h-10 px-5 rounded-xl bg-[#00A982] hover:bg-[#007F64] text-white text-sm font-semibold cursor-pointer">
              {existing ? tr('Lưu thay đổi', 'Update Policy') : tr('Tạo chính sách', 'Create Policy')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
