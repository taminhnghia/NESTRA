import type { MasterDataDomain, MasterDataEntry, UnifiedDatabaseState } from '../types/domain';

export function upsertMasterDataEntry(
  state: UnifiedDatabaseState,
  input: {
    domain: MasterDataDomain;
    code: string;
    labelVi: string;
    labelEn: string;
    aliases?: string[];
    effectiveFrom?: string;
    description?: string;
    active?: boolean;
  },
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; entry: MasterDataEntry } | { ok: false; error: string } {
  const code = input.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '_');
  if (!code || !input.labelVi.trim() || !input.labelEn.trim()) {
    return { ok: false, error: 'Cần nhập mã, nhãn tiếng Việt và nhãn tiếng Anh.' };
  }

  const list = state.masterDataEntries || [];
  const dup = list.find((e) => e.domain === input.domain && e.code === code);
  if (dup) {
    return { ok: false, error: `Mã "${code}" đã tồn tại trong danh mục ${input.domain}.` };
  }

  const entry: MasterDataEntry = {
    id: `md-${input.domain.toLowerCase()}-${code.toLowerCase()}-${Date.now()}`,
    domain: input.domain,
    code,
    labelVi: input.labelVi.trim(),
    labelEn: input.labelEn.trim(),
    aliases: input.aliases?.map((a) => a.trim()).filter(Boolean),
    version: 1,
    active: input.active ?? true,
    effectiveFrom: input.effectiveFrom || nowIso.slice(0, 10),
    description: input.description?.trim() || undefined,
    updatedAt: nowIso,
  };

  return {
    ok: true,
    entry,
    nextState: {
      ...state,
      masterDataEntries: [entry, ...list],
      updatedAt: nowIso,
    },
  };
}

export function toggleMasterDataActive(
  state: UnifiedDatabaseState,
  entryId: string,
  nowIso: string = new Date().toISOString()
): UnifiedDatabaseState {
  return {
    ...state,
    masterDataEntries: (state.masterDataEntries || []).map((e) =>
      e.id === entryId ? { ...e, active: !e.active, version: e.version + 1, updatedAt: nowIso } : e
    ),
    updatedAt: nowIso,
  };
}

export function exportMasterDataJson(state: UnifiedDatabaseState): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      schemaVersion: state.schemaVersion,
      entries: state.masterDataEntries || [],
    },
    null,
    2
  );
}
