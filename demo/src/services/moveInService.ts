import type {
  DemoUser,
  MoveInChecklist,
  MoveInTaskGroupKey,
  UnifiedDatabaseState,
} from '../types/domain';
import { MOVE_IN_GROUP_META } from '../types/v15';

export function createMoveInChecklist(
  state: UnifiedDatabaseState,
  user: DemoUser,
  input: {
    title: string;
    moveInDate: string;
    listingId?: string;
    roomId?: string;
  },
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; checklist: MoveInChecklist } {
  const baseDate = new Date(input.moveInDate || nowIso);
  const addDays = (d: number) =>
    new Date(baseDate.getTime() + d * 86_400_000).toISOString().slice(0, 10);

  const checklist: MoveInChecklist = {
    id: `mic-${Date.now()}-${Math.floor(Math.random() * 100)}`,
    userId: user.id,
    title: input.title.trim() || 'Checklist chuẩn bị nhận phòng',
    listingId: input.listingId,
    roomId: input.roomId,
    moveInDate: input.moveInDate || nowIso.slice(0, 10),
    tasks: MOVE_IN_GROUP_META.map((g, idx) => ({
      id: `task-${g.key}-${Date.now()}`,
      group: g.key,
      titleVi: g.vi,
      titleEn: g.en,
      done: false,
      dueDate: addDays(idx < 5 ? -1 : idx < 9 ? 0 : 3),
      note: '',
      linkedServiceCategory: g.linkedServiceCategory,
    })),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    ok: true,
    checklist,
    nextState: {
      ...state,
      moveInChecklists: [checklist, ...(state.moveInChecklists || [])],
      updatedAt: nowIso,
    },
  };
}

export function toggleMoveInTask(
  state: UnifiedDatabaseState,
  checklistId: string,
  taskId: string
): UnifiedDatabaseState {
  return {
    ...state,
    moveInChecklists: (state.moveInChecklists || []).map((c) =>
      c.id === checklistId
        ? {
            ...c,
            tasks: c.tasks.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t)),
            updatedAt: new Date().toISOString(),
          }
        : c
    ),
  };
}

export function updateMoveInTaskNote(
  state: UnifiedDatabaseState,
  checklistId: string,
  taskId: string,
  note: string,
  dueDate?: string
): UnifiedDatabaseState {
  return {
    ...state,
    moveInChecklists: (state.moveInChecklists || []).map((c) =>
      c.id === checklistId
        ? {
            ...c,
            tasks: c.tasks.map((t) =>
              t.id === taskId ? { ...t, note, dueDate: dueDate ?? t.dueDate } : t
            ),
            updatedAt: new Date().toISOString(),
          }
        : c
    ),
  };
}

export function addCustomMoveInTask(
  state: UnifiedDatabaseState,
  checklistId: string,
  group: MoveInTaskGroupKey,
  title: string,
  dueDate?: string
): UnifiedDatabaseState {
  const clean = title.trim();
  if (!clean) return state;
  return {
    ...state,
    moveInChecklists: (state.moveInChecklists || []).map((c) =>
      c.id === checklistId
        ? {
            ...c,
            tasks: [
              ...c.tasks,
              {
                id: `task-custom-${Date.now()}`,
                group,
                titleVi: clean,
                titleEn: clean,
                done: false,
                dueDate: dueDate || c.moveInDate,
                isCustom: true,
              },
            ],
            updatedAt: new Date().toISOString(),
          }
        : c
    ),
  };
}

export interface MovingAssistantEstimateResult {
  items: import('../types/v22').MovingCostEstimateItem[];
  totalEstimatedVnd: number;
  selectedQuoteCount: number;
  isDemoEstimate: boolean;
}

/**
 * V2.1 Moving Assistant estimator across moving, cleaning, internet, furniture, essentials, and repairs.
 * Strictly advisory — NEVER auto-books any service provider.
 */
export function calculateMovingAssistantEstimate(
  items: import('../types/v22').MovingCostEstimateItem[]
): MovingAssistantEstimateResult {
  const safeItems = items.map((item) => ({
    ...item,
    estimatedVnd: Math.max(0, Math.round(item.estimatedVnd || 0)),
  }));
  const totalEstimatedVnd = safeItems.reduce((sum, i) => sum + i.estimatedVnd, 0);
  const selectedQuoteCount = safeItems.filter((i) => Boolean(i.selectedQuoteId)).length;
  return {
    items: safeItems,
    totalEstimatedVnd,
    selectedQuoteCount,
    isDemoEstimate: true,
  };
}

