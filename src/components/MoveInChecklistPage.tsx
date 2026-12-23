import { useMemo, useState } from 'react';
import { CheckSquare, Square, Plus, Wrench } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import { MOVE_IN_GROUP_META, type MoveInTaskGroupKey } from '../types/v15';
import {
  addCustomMoveInTask,
  calculateMovingAssistantEstimate,
  createMoveInChecklist,
  toggleMoveInTask,
  updateMoveInTaskNote,
} from '../services/moveInService';
import { formatVND } from '../utils/format';
import { getVietnamDateString } from '../utils/vietnamTime';

export function MoveInChecklistPage({ onNavigate }: { onNavigate?: (path: string) => void }) {
  const { db, currentUser, commitDbState, showToast } = useAppStore();
  const { lang, tr } = useLanguage();

  const lists = useMemo(() => {
    const isAdmin = currentUser.role === 'admin' || currentUser.role === 'super_admin';
    return (db.moveInChecklists || []).filter((c) => isAdmin || c.userId === currentUser.id);
  }, [db.moveInChecklists, currentUser]);

  const [selectedId, setSelectedId] = useState('');
  const active = lists.find((l) => l.id === selectedId) || lists[0];
  const [customTitle, setCustomTitle] = useState('');
  const [customGroup, setCustomGroup] = useState<MoveInTaskGroupKey>('first-week');

  const progress = useMemo(() => {
    if (!active || active.tasks.length === 0) return 0;
    return Math.round((active.tasks.filter((t) => t.done).length / active.tasks.length) * 100);
  }, [active]);

  const handleCreate = () => {
    const res = createMoveInChecklist(db, currentUser, {
      title: tr('Chuẩn bị nhận phòng mới', 'New move-in checklist'),
      moveInDate: getVietnamDateString(new Date(Date.now() + 7 * 86_400_000).toISOString()),
    });
    commitDbState(res.nextState, tr('Đã tạo checklist 12 nhóm việc.', 'Created 12-group move-in checklist.'));
    setSelectedId(res.checklist.id);
  };

  return (
    <div className="mx-auto max-w-5xl px-3 py-4 sm:px-6 sm:py-8">
      <div className="mb-3.5 sm:mb-6 flex flex-col justify-between gap-2.5 sm:gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-brand-primary">
            NESTRA Move-In • V1.5
          </span>
          <h1 className="mt-0.5 sm:mt-1 text-xl font-extrabold text-slate-900 sm:text-3xl leading-tight">
            {tr('Checklist chuẩn bị chuyển nhà & nhận phòng', 'Move-In Checklist')}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-snug line-clamp-2 sm:line-clamp-none">
            {tr(
              '12 nhóm công việc cần kiểm tra từ lúc ký hợp đồng đến tuần đầu tiên sinh sống, liên kết trực tiếp Dịch vụ sinh hoạt.',
              '12 task groups from lease signing to first week, linked directly to Living Services.'
            )}
          </p>
        </div>
        <button type="button" onClick={handleCreate} className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-brand-primary px-3.5 py-2 text-xs font-bold text-white cursor-pointer">
          <Plus className="h-4 w-4" /> {tr('Tạo checklist mới', 'New checklist')}
        </button>
      </div>

      {lists.length > 1 && (
        <div className="mb-3 sm:mb-4 flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5 sm:gap-2 pb-1 sm:pb-0">
          {lists.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setSelectedId(l.id)}
              className={`shrink-0 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${active?.id === l.id ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-700'}`}
            >
              {l.title}
            </button>
          ))}
        </div>
      )}

      {!active ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 sm:p-10 text-center text-xs sm:text-sm text-slate-500">
          {tr('Chưa có checklist nào. Bấm "Tạo checklist mới" để bắt đầu.', 'No checklist yet. Click "New checklist" to begin.')}
        </div>
      ) : (
        <div className="space-y-3 sm:space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2 text-xs sm:text-sm font-bold">
              <span className="truncate">{active.title}</span>
              <span className="text-brand-primary shrink-0 tabular-nums">{progress}% ({active.tasks.filter((t) => t.done).length}/{active.tasks.length})</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full bg-brand-primary transition-all" style={{ width: `${progress}%` }} />
            </div>
          </div>

          <div className="space-y-2 sm:space-y-2.5">
            {active.tasks.map((task) => (
              <div key={task.id} className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 shadow-xs">
                <div className="flex items-start gap-2.5 sm:gap-3">
                  <button
                    type="button"
                    onClick={() => commitDbState(toggleMoveInTask(db, active.id, task.id))}
                    className="mt-0.5 text-brand-primary shrink-0 cursor-pointer"
                  >
                    {task.done ? <CheckSquare className="h-5 w-5" /> : <Square className="h-5 w-5 text-slate-400" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className={`text-sm font-bold ${task.done ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                        {lang === 'vi' ? task.titleVi : task.titleEn}
                      </p>
                      <div className="flex items-center gap-2">
                        {task.dueDate && (
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            {task.dueDate}
                          </span>
                        )}
                        {task.linkedServiceCategory && onNavigate && (
                          <button
                            type="button"
                            onClick={() => onNavigate('/dich-vu')}
                            className="inline-flex items-center gap-1 rounded-lg bg-brand-primary-light px-2 py-0.5 text-[10px] font-bold text-brand-primary"
                          >
                            <Wrench className="h-3 w-3" /> {tr('Thuê dịch vụ', 'Find service')}
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      value={task.note || ''}
                      onChange={(e) => commitDbState(updateMoveInTaskNote(db, active.id, task.id, e.target.value))}
                      placeholder={tr('Ghi chú cá nhân...', 'Personal note...')}
                      className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!customTitle.trim()) return;
              commitDbState(addCustomMoveInTask(db, active.id, customGroup, customTitle));
              setCustomTitle('');
              showToast(tr('Đã thêm việc tùy chỉnh.', 'Custom task added.'));
            }}
            className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-4"
          >
            <select value={customGroup} onChange={(e) => setCustomGroup(e.target.value as MoveInTaskGroupKey)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs">
              {MOVE_IN_GROUP_META.map((g) => (
                <option key={g.key} value={g.key}>{lang === 'vi' ? g.vi : g.en}</option>
              ))}
            </select>
            <input
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder={tr('Thêm việc cần làm riêng...', 'Add custom task...')}
              className="flex-1 min-w-[180px] rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <button type="submit" className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white">
              {tr('Thêm việc', 'Add task')}
            </button>
          </form>
        </div>
      )}

      {/* V2.1 Moving Assistant Cost Estimator */}
      <MovingAssistantSection />
    </div>
  );
}

function MovingAssistantSection() {
  const { tr } = useLanguage();
  const [movingFee, setMovingFee] = useState(450000);
  const [cleaningFee, setCleaningFee] = useState(320000);
  const [internetFee, setInternetFee] = useState(220000);
  const [essentialsFee, setEssentialsFee] = useState(600000);

  const estimate = useMemo(
    () =>
      calculateMovingAssistantEstimate([
        { category: 'MOVING', labelVi: 'Xe chuyển nhà', labelEn: 'Moving truck', estimatedVnd: movingFee },
        { category: 'CLEANING', labelVi: 'Vệ sinh phòng', labelEn: 'Deep cleaning', estimatedVnd: cleaningFee },
        { category: 'INTERNET', labelVi: 'Lắp đặt Internet', labelEn: 'Internet setup', estimatedVnd: internetFee },
        { category: 'ESSENTIALS', labelVi: 'Đồ dùng thiết yếu', labelEn: 'Essentials', estimatedVnd: essentialsFee },
      ]),
    [movingFee, cleaningFee, internetFee, essentialsFee]
  );

  return (
    <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-extrabold text-[#102A43]">
            {tr('Trợ lý chuyển nhà — Dự toán chi phí chuẩn bị (Demo)', 'Moving Assistant — Prep Cost Estimator (Demo)')}
          </h2>
          <p className="text-xs text-slate-500">
            {tr('Chỉ mang tính ước tính — KHÔNG tự động đặt dịch vụ khi chưa xác nhận.', 'Advisory estimate only — NEVER auto-books any service.')}
          </p>
        </div>
        <div className="rounded-xl bg-[#E5F8F2] px-4 py-2 text-right">
          <p className="text-[11px] font-medium text-[#007F64]">{tr('Tổng dự toán', 'Estimated total')}</p>
          <p className="text-lg font-extrabold text-[#007F64]">{formatVND(estimate.totalEstimatedVnd)}</p>
        </div>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <label className="space-y-1">
          <span className="font-semibold text-slate-700">{tr('Vận chuyển', 'Moving')}</span>
          <input type="number" min={0} step={50000} value={movingFee} onChange={(e) => setMovingFee(Number(e.target.value))} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
        </label>
        <label className="space-y-1">
          <span className="font-semibold text-slate-700">{tr('Vệ sinh', 'Cleaning')}</span>
          <input type="number" min={0} step={50000} value={cleaningFee} onChange={(e) => setCleaningFee(Number(e.target.value))} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
        </label>
        <label className="space-y-1">
          <span className="font-semibold text-slate-700">{tr('Internet / Wifi', 'Internet setup')}</span>
          <input type="number" min={0} step={50000} value={internetFee} onChange={(e) => setInternetFee(Number(e.target.value))} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
        </label>
        <label className="space-y-1">
          <span className="font-semibold text-slate-700">{tr('Vật dụng thiết yếu', 'Essentials')}</span>
          <input type="number" min={0} step={50000} value={essentialsFee} onChange={(e) => setEssentialsFee(Number(e.target.value))} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
        </label>
      </div>
    </div>
  );
}

