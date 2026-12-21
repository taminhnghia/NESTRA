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

export function validateBackupPayload(raw: unknown): { ok: true; state: UnifiedDatabaseState } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Tệp sao lưu không phải định dạng JSON hợp lệ.' };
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
  return {
    ok: true,
    state: {
      ...createSeedDatabase(),
      ...candidate,
      schemaVersion: SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
    } as UnifiedDatabaseState,
  };
}
