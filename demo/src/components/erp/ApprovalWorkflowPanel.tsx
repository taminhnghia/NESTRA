import { useState } from 'react';
import { CheckCircle2, Clock, Plus, ShieldAlert, XCircle } from 'lucide-react';
import type { ApprovalRequest, DemoUser, UnifiedDatabaseState } from '../../types/domain';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  getApprovalEntityLabel,
  getApprovalRoleLabel,
  getRoomStatusLabel,
} from '../../i18n/labels';

export interface ApprovalStepState {
  level: number;
  titleVi: string;
  titleEn: string;
  roleKey: 'operations_manager' | 'accountant' | 'org_admin';
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  decidedBy?: string;
  decidedAt?: string;
  comment?: string;
}

export interface MultiLevelApprovalItem extends ApprovalRequest {
  currentLevel: number;
  steps: ApprovalStepState[];
}

const fmt = (n: number) => `${Math.round(n).toLocaleString('vi-VN')} ₫`;

const ENTITY_TYPES: ApprovalRequest['entityType'][] = [
  'MASTER_LEASE',
  'COMMISSION',
  'PAYABLE',
  'OWNER_SETTLEMENT',
  'RENOVATION',
  'LEAD_DISPUTE',
];

function buildDefaultSteps(req: ApprovalRequest): ApprovalStepState[] {
  if (req.status === 'APPROVED') {
    return [
      { level: 1, titleVi: 'Duyệt vận hành', titleEn: 'Operations Review', roleKey: 'operations_manager', status: 'APPROVED', decidedBy: req.decidedBy || '—', decidedAt: req.decidedAt },
      { level: 2, titleVi: 'Kiểm soát tài chính', titleEn: 'Finance Verification', roleKey: 'accountant', status: 'APPROVED', decidedBy: req.decidedBy || '—', decidedAt: req.decidedAt },
      { level: 3, titleVi: 'Phê duyệt giám đốc', titleEn: 'Director Sign-off', roleKey: 'org_admin', status: 'APPROVED', decidedBy: req.decidedBy || '—', decidedAt: req.decidedAt, comment: req.note },
    ];
  }
  if (req.status === 'REJECTED') {
    return [
      { level: 1, titleVi: 'Duyệt vận hành', titleEn: 'Operations Review', roleKey: 'operations_manager', status: 'REJECTED', decidedBy: req.decidedBy || '—', decidedAt: req.decidedAt, comment: req.note },
      { level: 2, titleVi: 'Kiểm soát tài chính', titleEn: 'Finance Verification', roleKey: 'accountant', status: 'PENDING' },
      { level: 3, titleVi: 'Phê duyệt giám đốc', titleEn: 'Director Sign-off', roleKey: 'org_admin', status: 'PENDING' },
    ];
  }
  return [
    { level: 1, titleVi: 'Duyệt vận hành', titleEn: 'Operations Review', roleKey: 'operations_manager', status: 'PENDING' },
    { level: 2, titleVi: 'Kiểm soát tài chính', titleEn: 'Finance Verification', roleKey: 'accountant', status: 'PENDING' },
    { level: 3, titleVi: 'Phê duyệt giám đốc', titleEn: 'Director Sign-off', roleKey: 'org_admin', status: 'PENDING' },
  ];
}

interface ApprovalWorkflowPanelProps {
  db: UnifiedDatabaseState;
  currentUser: DemoUser;
  defaultOrganizationId: string;
  onCreateRequest: (req: MultiLevelApprovalItem) => void;
  onDecision: (reqId: string, level: number, decision: 'APPROVED' | 'REJECTED', comment: string) => void;
  externalItems: MultiLevelApprovalItem[];
}

export function ApprovalWorkflowPanel({
  db,
  currentUser,
  defaultOrganizationId,
  onCreateRequest,
  onDecision,
  externalItems,
}: ApprovalWorkflowPanelProps) {
  const { lang, tr } = useLanguage();
  const [showCreate, setShowCreate] = useState(false);
  const [entityType, setEntityType] = useState<ApprovalRequest['entityType']>('MASTER_LEASE');
  const [entityId, setEntityId] = useState(db.masterLeases?.[0]?.id || 'ml-demo-1');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [decisionNote, setDecisionNote] = useState('');
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [noteError, setNoteError] = useState('');

  const mergedItems: MultiLevelApprovalItem[] = [
    ...externalItems,
    ...(db.approvalRequests || [])
      .filter((r) => !externalItems.some((e) => e.id === r.id))
      .map((r) => ({
        ...r,
        currentLevel: r.status === 'APPROVED' ? 3 : 1,
        steps: buildDefaultSteps(r),
      })),
  ];

  const visibleItems = mergedItems.filter((item) => filterStatus === 'ALL' || item.status === filterStatus);
  const activeItem = visibleItems.find((i) => i.id === selectedId) || visibleItems[0] || null;

  const entityChoices = (): Array<{ id: string; label: string; amount?: number }> => {
    if (entityType === 'MASTER_LEASE') {
      return (db.masterLeases || []).map((m) => ({ id: m.id, label: `${m.contractCode} — ${fmt(m.monthlyRent)}`, amount: m.monthlyRent }));
    }
    if (entityType === 'COMMISSION') {
      return (db.commissionSnapshots || []).map((c) => ({ id: c.id, label: `${c.commissionCode} — ${fmt(c.totalCommission)}`, amount: c.totalCommission }));
    }
    if (entityType === 'PAYABLE') {
      return (db.payables || []).slice(0, 20).map((p) => ({ id: p.id, label: `${p.payableCode} — ${fmt(p.originalAmount)}`, amount: p.originalAmount }));
    }
    if (entityType === 'OWNER_SETTLEMENT') {
      return (db.ownerSettlements || []).map((s) => ({ id: s.id, label: `${s.settlementCode} (${s.period})`, amount: s.ownerAmount }));
    }
    if (entityType === 'RENOVATION') {
      return (db.renovationProjects || []).map((r) => ({ id: r.id, label: `${r.projectCode} — ${r.title}`, amount: r.approvedBudget }));
    }
    return (db.leadDisputes || []).map((d) => ({ id: d.id, label: `${d.id} — ${d.reason}` }));
  };

  const handleSubmitCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const nowIso = new Date().toISOString();
    const item: MultiLevelApprovalItem = {
      id: `apr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      organizationId: defaultOrganizationId,
      entityType,
      entityId: entityId || 'manual',
      title: title.trim(),
      amount: amount.trim() ? Math.round(Number(amount)) : undefined,
      requestedBy: currentUser.fullName,
      status: 'PENDING',
      createdAt: nowIso,
      currentLevel: 1,
      steps: [
        { level: 1, titleVi: 'Duyệt vận hành', titleEn: 'Operations Review', roleKey: 'operations_manager', status: 'PENDING' },
        { level: 2, titleVi: 'Kiểm soát tài chính', titleEn: 'Finance Verification', roleKey: 'accountant', status: 'PENDING' },
        { level: 3, titleVi: 'Phê duyệt giám đốc', titleEn: 'Director Sign-off', roleKey: 'org_admin', status: 'PENDING' },
      ],
    };
    onCreateRequest(item);
    setSelectedId(item.id);
    setTitle('');
    setAmount('');
    setShowCreate(false);
  };

  const triggerDecision = (decision: 'APPROVED' | 'REJECTED') => {
    if (!activeItem || activeItem.status !== 'PENDING') return;
    if (decision === 'REJECTED' && decisionNote.trim().length < 3) {
      setNoteError(tr('Vui lòng nhập lý do từ chối (tối thiểu 3 ký tự).', 'Please enter a rejection reason (min 3 characters).'));
      return;
    }
    setNoteError('');
    onDecision(activeItem.id, activeItem.currentLevel, decision, decisionNote.trim());
    setDecisionNote('');
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-bold text-sm text-[#102A43]">
            {tr('Quy trình phê duyệt đa cấp', 'Multi-Level Approval Workflow')}
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            {tr('3 cấp kiểm soát: Vận hành → Tài chính → Giám đốc điều hành.', '3-stage control: Operations → Finance → Executive Director.')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilterStatus(st)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                filterStatus === st ? 'bg-[#102A43] text-white' : 'bg-[#F5F7FA] text-[#64748B]'
              }`}
            >
              {getRoomStatusLabel(st, lang)}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00A982] hover:bg-[#007F64] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {tr('Tạo tờ trình duyệt', 'New Approval Request')}
          </button>
        </div>
      </div>

      {showCreate && (
        <form onSubmit={handleSubmitCreate} className="bg-white border border-[#00A982]/40 rounded-xl p-5 space-y-3">
          <div className="text-sm font-semibold text-[#102A43]">
            {tr('Khởi tạo yêu cầu phê duyệt mới', 'Submit New Approval Request')}
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{tr('Loại hồ sơ', 'Entity Type')}</span>
              <select
                value={entityType}
                onChange={(e) => setEntityType(e.target.value as ApprovalRequest['entityType'])}
                className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm"
              >
                {ENTITY_TYPES.map((et) => (
                  <option key={et} value={et}>{getApprovalEntityLabel(et, lang)}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{tr('Hồ sơ liên kết', 'Linked Record')}</span>
              <select
                value={entityId}
                onChange={(e) => {
                  const val = e.target.value;
                  setEntityId(val);
                  const found = entityChoices().find((c) => c.id === val);
                  if (found?.amount && !amount) setAmount(String(found.amount));
                }}
                className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm"
              >
                {entityChoices().map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
                {entityChoices().length === 0 && <option value="manual">—</option>}
              </select>
            </label>
            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{tr('Tiêu đề tờ trình *', 'Request Title *')}</span>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={tr('VD: Duyệt hợp đồng thuê gốc tòa Bình Thạnh', 'e.g. Approve Binh Thanh master lease')}
                className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm"
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{tr('Giá trị (VNĐ)', 'Amount (VND)')}</span>
              <input
                type="number"
                min={0}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="50000000"
                className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm tabular-nums"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreate(false)} className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold cursor-pointer">
              {tr('Đóng', 'Cancel')}
            </button>
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#00A982] text-white text-xs font-semibold cursor-pointer">
              {tr('Gửi duyệt Cấp 1', 'Submit to Level 1')}
            </button>
          </div>
        </form>
      )}

      <div className="grid lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E2E8F0] text-xs font-semibold text-[#64748B] uppercase tracking-wider">
            {tr(`Danh sách yêu cầu (${visibleItems.length})`, `Requests Queue (${visibleItems.length})`)}
          </div>
          <div className="divide-y divide-[#E2E8F0] max-h-[520px] overflow-y-auto">
            {visibleItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`w-full text-left px-4 py-3.5 hover:bg-[#F8FAFC] cursor-pointer transition-colors ${
                  activeItem?.id === item.id ? 'bg-[#E5F8F2]/60 border-l-4 border-[#00A982]' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold text-[#102A43] line-clamp-1">{item.title}</span>
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      item.status === 'APPROVED'
                        ? 'bg-[#E5F8F2] text-[#007F64]'
                        : item.status === 'REJECTED'
                        ? 'bg-red-50 text-red-700'
                        : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {item.status === 'PENDING' ? tr(`Cấp ${item.currentLevel}/3`, `L${item.currentLevel}/3`) : getRoomStatusLabel(item.status, lang)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#64748B] mt-1">
                  <span>{getApprovalEntityLabel(item.entityType, lang)} · {item.requestedBy}</span>
                  {item.amount ? <span className="font-semibold text-[#102A43] tabular-nums">{fmt(item.amount)}</span> : null}
                </div>
              </button>
            ))}
            {visibleItems.length === 0 && (
              <div className="px-4 py-10 text-center text-xs text-[#64748B]">
                {tr('Chưa có yêu cầu phê duyệt nào.', 'No approval requests yet.')}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-5">
          {!activeItem ? (
            <div className="py-12 text-center text-sm text-[#64748B]">
              {tr('Chọn một tờ trình bên trái để xem tiến trình và phê duyệt.', 'Select a request on the left to review and approve.')}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4">
                <div>
                  <div className="text-xs font-medium text-[#64748B]">{getApprovalEntityLabel(activeItem.entityType, lang)} · {activeItem.entityId}</div>
                  <h3 className="text-lg font-bold text-[#102A43] mt-0.5">{activeItem.title}</h3>
                  <div className="text-xs text-[#64748B] mt-1">
                    {tr('Người đề xuất', 'Requested by')}: <strong>{activeItem.requestedBy}</strong>
                    {activeItem.amount ? <> · {tr('Giá trị', 'Amount')}: <strong className="text-[#102A43]">{fmt(activeItem.amount)}</strong></> : null}
                  </div>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold ${
                    activeItem.status === 'APPROVED'
                      ? 'bg-[#E5F8F2] text-[#007F64]'
                      : activeItem.status === 'REJECTED'
                      ? 'bg-red-50 text-red-700'
                      : 'bg-amber-50 text-amber-800'
                  }`}
                >
                  {getRoomStatusLabel(activeItem.status, lang)}
                </span>
              </div>

              <div className="space-y-3">
                <div className="text-xs font-semibold text-[#334155] uppercase tracking-wider">
                  {tr('Tiến trình phê duyệt 3 cấp', '3-Stage Approval Pipeline')}
                </div>
                {activeItem.steps.map((step) => {
                  const isCurrent = activeItem.status === 'PENDING' && step.level === activeItem.currentLevel;
                  return (
                    <div
                      key={step.level}
                      className={`flex items-start gap-3 p-3.5 rounded-xl border ${
                        step.status === 'APPROVED'
                          ? 'bg-[#E5F8F2]/50 border-[#00A982]/40'
                          : step.status === 'REJECTED'
                          ? 'bg-red-50 border-red-200'
                          : isCurrent
                          ? 'bg-amber-50/60 border-amber-300'
                          : 'bg-[#F8FAFC] border-[#E2E8F0]'
                      }`}
                    >
                      <div className="mt-0.5">
                        {step.status === 'APPROVED' ? (
                          <CheckCircle2 className="w-5 h-5 text-[#007F64]" />
                        ) : step.status === 'REJECTED' ? (
                          <XCircle className="w-5 h-5 text-red-600" />
                        ) : isCurrent ? (
                          <ShieldAlert className="w-5 h-5 text-amber-600" />
                        ) : (
                          <Clock className="w-5 h-5 text-[#94A3B8]" />
                        )}
                      </div>
                      <div className="flex-1 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#102A43]">
                            {tr(`Cấp ${step.level}`, `Level ${step.level}`)} — {lang === 'en' ? step.titleEn : step.titleVi}
                          </span>
                          <span className="text-[11px] font-semibold text-[#64748B]">{getApprovalRoleLabel(step.roleKey, lang)}</span>
                        </div>
                        {step.decidedBy && (
                          <div className="text-[#475569] mt-1">
                            {getRoomStatusLabel(step.status, lang)} · <strong>{step.decidedBy}</strong>
                            {step.decidedAt ? ` (${step.decidedAt.slice(0, 10)})` : ''}
                          </div>
                        )}
                        {step.comment && (
                          <div className="mt-1 italic text-[#334155]">“{step.comment}”</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {activeItem.status === 'PENDING' && (
                <div className="pt-3 border-t border-[#E2E8F0] space-y-3">
                  <label className="block space-y-1 text-xs font-medium text-[#334155]">
                    <span>{tr(`Ghi chú phê duyệt Cấp ${activeItem.currentLevel}`, `Decision Note (Level ${activeItem.currentLevel})`)}</span>
                    <textarea
                      rows={2}
                      value={decisionNote}
                      onChange={(e) => setDecisionNote(e.target.value)}
                      placeholder={tr('Nhập nhận xét hoặc lý do từ chối...', 'Add review comment or rejection reason...')}
                      className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                    />
                  </label>
                  {noteError && <div className="text-xs text-red-600 font-medium">{noteError}</div>}
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => triggerDecision('REJECTED')}
                      className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 cursor-pointer"
                    >
                      <XCircle className="w-4 h-4" />
                      {tr('Từ chối', 'Reject')}
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerDecision('APPROVED')}
                      className="inline-flex items-center gap-1.5 h-10 px-5 rounded-xl bg-[#00A982] hover:bg-[#007F64] text-white text-xs font-semibold cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {activeItem.currentLevel >= 3
                        ? tr('Phê duyệt cuối cùng', 'Final Approve')
                        : tr(`Duyệt chuyển Cấp ${activeItem.currentLevel + 1}`, `Approve & Advance to Level ${activeItem.currentLevel + 1}`)}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
