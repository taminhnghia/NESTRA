import type {
  DemoUser,
  ListingReport,
  TrustVerificationType,
  UnifiedDatabaseState,
  VerificationEvidenceRecord,
} from '../types/domain';

export function recordTrustVerification(
  state: UnifiedDatabaseState,
  admin: DemoUser,
  input: {
    entityType: VerificationEvidenceRecord['entityType'];
    entityId: string;
    type: TrustVerificationType;
    status: VerificationEvidenceRecord['status'];
    source: VerificationEvidenceRecord['source'];
    note?: string;
    expiresInDays?: number;
  },
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; record: VerificationEvidenceRecord } | { ok: false; error: string } {
  if (admin.role !== 'admin' && admin.role !== 'super_admin') {
    return { ok: false, error: 'Chỉ quản trị viên mới có quyền cập nhật bằng chứng xác minh.' };
  }
  const existingList = state.verificationEvidence || [];
  const existing = existingList.find(
    (v) => v.entityType === input.entityType && v.entityId === input.entityId && v.type === input.type
  );
  const expiresAt =
    input.status === 'VERIFIED'
      ? new Date(new Date(nowIso).getTime() + (input.expiresInDays || 90) * 86_400_000).toISOString()
      : undefined;

  const historyEntry = {
    status: input.status,
    actorName: admin.fullName,
    note: input.note,
    changedAt: nowIso,
  };

  const record: VerificationEvidenceRecord = existing
    ? {
        ...existing,
        status: input.status,
        source: input.source,
        verifiedByActorId: admin.id,
        verifiedByActorName: admin.fullName,
        verifiedAt: input.status === 'VERIFIED' ? nowIso : existing.verifiedAt,
        expiresAt,
        note: input.note,
        history: [...(existing.history || []), historyEntry],
      }
    : {
        id: `ver-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        entityType: input.entityType,
        entityId: input.entityId,
        type: input.type,
        status: input.status,
        source: input.source,
        verifiedByActorId: admin.id,
        verifiedByActorName: admin.fullName,
        verifiedAt: input.status === 'VERIFIED' ? nowIso : undefined,
        expiresAt,
        note: input.note,
        history: [historyEntry],
      };

  const nextEvidence = existing
    ? existingList.map((v) => (v.id === existing.id ? record : v))
    : [record, ...existingList];

  return {
    ok: true,
    record,
    nextState: {
      ...state,
      verificationEvidence: nextEvidence,
      updatedAt: nowIso,
    },
  };
}

export function resolveListingReport(
  state: UnifiedDatabaseState,
  admin: DemoUser,
  reportId: string,
  status: ListingReport['status'],
  moderationNote: string,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  if (admin.role !== 'admin' && admin.role !== 'super_admin') {
    return { ok: false, error: 'Chỉ quản trị viên mới có quyền xử lý báo cáo vi phạm.' };
  }
  const report = (state.listingReports || []).find((r) => r.id === reportId);
  if (!report) return { ok: false, error: 'Không tìm thấy báo cáo.' };

  return {
    ok: true,
    nextState: {
      ...state,
      listingReports: (state.listingReports || []).map((r) =>
        r.id === reportId
          ? {
              ...r,
              status,
              moderationNote: moderationNote.trim(),
              resolvedByUserId: admin.id,
              resolvedAt: nowIso,
            }
          : r
      ),
      updatedAt: nowIso,
    },
  };
}
