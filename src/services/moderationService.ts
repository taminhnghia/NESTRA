import type { ModerationCase, ModerationCaseStatus, UnifiedDatabaseState } from '../types/domain';

const ALLOWED_MODERATION_TRANSITIONS: Record<ModerationCaseStatus, ModerationCaseStatus[]> = {
  OPEN: ['IN_REVIEW', 'WAITING_INFORMATION', 'DISMISSED'],
  IN_REVIEW: ['WAITING_INFORMATION', 'RESOLVED', 'DISMISSED'],
  WAITING_INFORMATION: ['IN_REVIEW', 'RESOLVED', 'DISMISSED'],
  RESOLVED: ['APPEALED'],
  DISMISSED: ['APPEALED', 'IN_REVIEW'],
  APPEALED: ['IN_REVIEW', 'RESOLVED', 'DISMISSED'],
};

/**
 * Opens a moderation case from a report.
 * NEVER automatically confirms a violation from a single unreviewed report.
 */
export function openModerationCase(
  state: UnifiedDatabaseState,
  input: {
    entityType: ModerationCase['entityType'];
    entityId: string;
    entityLabel: string;
    reasonCode: string;
    summary: string;
    reporterUserId: string;
    evidenceRef?: string;
  },
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; moderationCase: ModerationCase } | { ok: false; error: string } {
  if (!input.summary.trim()) return { ok: false, error: 'Cần mô tả nội dung phản ánh.' };

  const existing = (state.moderationCases || []).find(
    (c) =>
      c.entityType === input.entityType &&
      c.entityId === input.entityId &&
      (c.status === 'OPEN' || c.status === 'IN_REVIEW' || c.status === 'WAITING_INFORMATION')
  );
  if (existing) {
    const bumped: ModerationCase = {
      ...existing,
      reportCount: existing.reportCount + 1,
      history: [
        ...existing.history,
        {
          at: nowIso,
          actorName: 'System',
          toStatus: existing.status,
          note: `Bổ sung phản ánh (${input.reasonCode}): ${input.summary.trim()}`,
        },
      ],
      updatedAt: nowIso,
    };
    return {
      ok: true,
      moderationCase: bumped,
      nextState: {
        ...state,
        moderationCases: (state.moderationCases || []).map((c) => (c.id === existing.id ? bumped : c)),
        updatedAt: nowIso,
      },
    };
  }

  const moderationCase: ModerationCase = {
    id: `mod-${Date.now()}`,
    caseCode: `MOD-${String(Date.now()).slice(-6)}`,
    entityType: input.entityType,
    entityId: input.entityId,
    entityLabel: input.entityLabel,
    reasonCode: input.reasonCode,
    summary: input.summary.trim(),
    evidenceRef: input.evidenceRef?.trim() || undefined,
    reporterUserId: input.reporterUserId,
    reportCount: 1,
    status: 'OPEN',
    outcomeConfirmed: false, // NEVER auto-confirmed from 1 unreviewed report
    history: [
      {
        at: nowIso,
        actorName: 'System',
        toStatus: 'OPEN',
        note: 'Hồ sơ mới chờ kiểm duyệt viên xem xét.',
      },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    ok: true,
    moderationCase,
    nextState: {
      ...state,
      moderationCases: [moderationCase, ...(state.moderationCases || [])],
      updatedAt: nowIso,
    },
  };
}

export function transitionModerationCase(
  state: UnifiedDatabaseState,
  caseId: string,
  nextStatus: ModerationCaseStatus,
  actorName: string,
  note: string,
  confirmViolation: boolean = false,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const target = (state.moderationCases || []).find((c) => c.id === caseId);
  if (!target) return { ok: false, error: 'Không tìm thấy hồ sơ kiểm duyệt.' };
  if (!(ALLOWED_MODERATION_TRANSITIONS[target.status] || []).includes(nextStatus)) {
    return { ok: false, error: `Không thể chuyển trạng thái từ ${target.status} sang ${nextStatus}.` };
  }
  if (note.trim().length < 3) return { ok: false, error: 'Vui lòng nhập ghi chú xử lý.' };

  const updated: ModerationCase = {
    ...target,
    status: nextStatus,
    assignedToName: actorName,
    outcomeConfirmed: nextStatus === 'RESOLVED' ? confirmViolation : nextStatus === 'DISMISSED' ? false : target.outcomeConfirmed,
    history: [
      ...target.history,
      {
        at: nowIso,
        actorName,
        fromStatus: target.status,
        toStatus: nextStatus,
        note: note.trim(),
      },
    ],
    updatedAt: nowIso,
  };

  return {
    ok: true,
    nextState: {
      ...state,
      moderationCases: (state.moderationCases || []).map((c) => (c.id === caseId ? updated : c)),
      updatedAt: nowIso,
    },
  };
}
