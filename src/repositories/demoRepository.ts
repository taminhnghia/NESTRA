import { createSeedDatabase, SCHEMA_VERSION } from '../data/seed/nestraSeed';
import type { UnifiedDatabaseState } from '../types/domain';
import { migrateLegacyStorageIntoState } from './migration';
import {
  clearPersistedState,
  loadPersistedState,
  savePersistedState,
  type StorageBackend,
} from './storageRepository';

export interface BootRepositoryResult {
  state: UnifiedDatabaseState;
  backend: StorageBackend;
}

export async function bootDemoRepository(): Promise<BootRepositoryResult> {
  const { data: existing, backend } = await loadPersistedState<UnifiedDatabaseState>();

  if (existing && (existing.schemaVersion || 0) >= SCHEMA_VERSION && Array.isArray(existing.rooms) && existing.rooms.length > 0) {
    return { state: existing, backend };
  }

  const seeded = createSeedDatabase();
  if (typeof window !== 'undefined') {
    const { nextState } = migrateLegacyStorageIntoState(seeded, window.localStorage);
    const savedBackend = await savePersistedState(nextState);
    return { state: nextState, backend: savedBackend };
  }

  return { state: seeded, backend: 'memory' };
}

export async function persistDemoState(state: UnifiedDatabaseState): Promise<StorageBackend> {
  return savePersistedState({
    ...state,
    updatedAt: new Date().toISOString(),
  });
}

export async function resetDemoRepository(): Promise<UnifiedDatabaseState> {
  await clearPersistedState();
  const fresh = createSeedDatabase();
  await savePersistedState(fresh);
  return fresh;
}

export const MAX_SUPPORTED_SCHEMA_VERSION = 8;

export interface SafeImportResult {
  ok: boolean;
  state?: UnifiedDatabaseState;
  error?: string;
  warnings: string[];
  snapshotBackup?: UnifiedDatabaseState;
}

export function validateBackupPayload(
  raw: unknown,
  options?: { maxSchemaVersion?: number }
): { ok: true; state: UnifiedDatabaseState; warnings: string[] } | { ok: false; error: string } {
  const maxSchema = options?.maxSchemaVersion ?? MAX_SUPPORTED_SCHEMA_VERSION;
  const warnings: string[] = [];

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Tệp sao lưu không phải định dạng JSON đối tượng hợp lệ.' };
  }
  const candidate = raw as Partial<UnifiedDatabaseState>;
  if (
    !Array.isArray(candidate.organizations) ||
    !Array.isArray(candidate.buildings) ||
    !Array.isArray(candidate.rooms) ||
    !Array.isArray(candidate.listings) ||
    !Array.isArray(candidate.contracts) ||
    !Array.isArray(candidate.invoices)
  ) {
    return {
      ok: false,
      error: 'Tệp JSON thiếu cấu trúc dữ liệu cốt lõi (organizations/buildings/rooms/listings/contracts/invoices).',
    };
  }

  if (typeof candidate.schemaVersion === 'number' && candidate.schemaVersion > maxSchema) {
    return {
      ok: false,
      error: `Tệp sao lưu có phiên bản schema v${candidate.schemaVersion} cao hơn phiên bản ứng dụng hỗ trợ (v${maxSchema}).`,
    };
  }

  const orgIds = new Set(candidate.organizations.map((o) => o?.id).filter(Boolean));
  const missingOrgBuildings = candidate.buildings.filter((b) => b && !orgIds.has(b.organizationId));
  if (missingOrgBuildings.length > 0) {
    return {
      ok: false,
      error: `Phát hiện ${missingOrgBuildings.length} tòa nhà thiếu liên kết tổ chức (organizationId) hợp lệ.`,
    };
  }

  const buildingIds = new Set(candidate.buildings.map((b) => b?.id).filter(Boolean));
  const missingBldRooms = candidate.rooms.filter((r) => r && !buildingIds.has(r.buildingId));
  if (missingBldRooms.length > 0) {
    warnings.push(`Có ${missingBldRooms.length} phòng tham chiếu tòa nhà không còn tồn tại.`);
  }

  const mergedSchemaVersion = Math.max(
    SCHEMA_VERSION,
    typeof candidate.schemaVersion === 'number' ? candidate.schemaVersion : SCHEMA_VERSION
  );

  return {
    ok: true,
    warnings,
    state: {
      ...createSeedDatabase(),
      ...candidate,
      schemaVersion: mergedSchemaVersion,
      updatedAt: new Date().toISOString(),
    } as UnifiedDatabaseState,
  };
}

export async function safeImportBackupJson(
  jsonText: string,
  currentSnapshot: UnifiedDatabaseState,
  hydrateFn?: (s: UnifiedDatabaseState) => Promise<UnifiedDatabaseState>
): Promise<SafeImportResult> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return {
      ok: false,
      error: 'Không thể phân tích cú pháp JSON. Dữ liệu hiện tại được giữ nguyên.',
      warnings: [],
    };
  }

  const validated = validateBackupPayload(parsed);
  if (!validated.ok) {
    return { ok: false, error: validated.error, warnings: [] };
  }

  try {
    const hydrated = hydrateFn ? await hydrateFn(validated.state) : validated.state;
    // Persist before caller swaps in-memory state so refresh matches immediately
    await savePersistedState(hydrated);
    return {
      ok: true,
      state: hydrated,
      warnings: validated.warnings,
      snapshotBackup: currentSnapshot,
    };
  } catch {
    // Recovery attempt: restore snapshot
    try {
      await savePersistedState(currentSnapshot);
    } catch {
      // Ignore secondary storage failure
    }
    return {
      ok: false,
      error: 'Lưu dữ liệu khôi phục thất bại. Đã giữ nguyên dữ liệu trước đó.',
      warnings: [],
    };
  }
}
