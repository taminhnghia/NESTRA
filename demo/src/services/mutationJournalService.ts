/**
 * Mutation Journal 5.0 (Prompt 09 — BATCH 04 & N02 / N04)
 *
 * Scoped strictly by actorUserId + workspaceId.
 * - Deterministic merge between memory and persisted localStorage (never lets stale disk overwrite newer memory!).
 * - Strict runtime validation of every persisted record (status, revision, timestamp, actor/workspace match, future skew).
 * - Operation-scoped payload fingerprint (NEVER fingerprints the entire DB state or relies on FNV as crypto security).
 * - Rejects unsupported shapes (functions, symbols, circular refs, exceeding max depth).
 * - Explicit idempotency outcomes: NEW | IN_PROGRESS | REPLAY_COMMITTED | RETRYABLE_FAILURE | CONFLICT | EXPIRED.
 * - Honest persistence status: PERSISTED only when written to localStorage; SESSION_ONLY when memory-only.
 *
 * Mode boundary:
 *  - DEMO_LOCAL: browser localStorage journal with memory fallback + flush recovery (NOT atomic multi-key).
 *  - CONNECTED_BETA: server-side PostgreSQL transactional mutation log + unique constraint required.
 */

export const MUTATION_JOURNAL_STATUSES = [
  'PENDING',
  'COMMITTED',
  'PERSISTED',
  'FAILED',
  'CONFLICT',
] as const;

export type MutationJournalStatus = (typeof MUTATION_JOURNAL_STATUSES)[number];

export interface MutationJournalEntry {
  mutationId: string;
  actorUserId: string;
  workspaceId: string;
  operationType: string;
  targetEntityId?: string;
  payloadFingerprint: string;
  entryRevision?: number;
  resultRevision: number;
  status: MutationJournalStatus;
  createdAt: string;
  updatedAt: string;
}

const JOURNAL_KEY_PREFIX = 'nestra:mutjournal:v1:';
export const MUTATION_JOURNAL_MAX_ENTRIES = 250;
export const MUTATION_JOURNAL_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const MAX_FUTURE_SKEW_MS = 24 * 60 * 60 * 1000;
export const FINGERPRINT_MAX_DEPTH = 8;

const VALID_STATUS_SET = new Set<string>(MUTATION_JOURNAL_STATUSES);
const STATUS_RANK: Record<MutationJournalStatus, number> = {
  PENDING: 1,
  FAILED: 2,
  CONFLICT: 3,
  COMMITTED: 4,
  PERSISTED: 5,
};

const memoryJournal = new Map<string, MutationJournalEntry[]>();

function hasStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

function journalKey(actorUserId: string, workspaceId: string): string {
  return `${JOURNAL_KEY_PREFIX}${encodeURIComponent(actorUserId || 'anon')}:${encodeURIComponent(workspaceId || 'default')}`;
}

function canonicalStringifyStrict(value: unknown, depth = 0, seen = new WeakSet<object>()): string {
  if (value === null || value === undefined) return String(value);
  const t = typeof value;
  if (t === 'function' || t === 'symbol' || t === 'bigint') {
    throw new Error(`UNSUPPORTED_PAYLOAD_TYPE:${t}`);
  }
  if (t === 'number') {
    if (!Number.isFinite(value as number)) throw new Error('UNSUPPORTED_PAYLOAD_NON_FINITE_NUMBER');
    return JSON.stringify(value);
  }
  if (t !== 'object') return JSON.stringify(value);
  if (depth > FINGERPRINT_MAX_DEPTH) {
    throw new Error('UNSUPPORTED_PAYLOAD_MAX_DEPTH');
  }
  const ref = value as object;
  if (seen.has(ref)) {
    throw new Error('UNSUPPORTED_PAYLOAD_CIRCULAR');
  }
  seen.add(ref);
  try {
    if (Array.isArray(value)) {
      return `[${value.map((v) => canonicalStringifyStrict(v, depth + 1, seen)).join(',')}]`;
    }
    const entries = Object.keys(value as Record<string, unknown>)
      .sort()
      .map((k) => {
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') {
          throw new Error('UNSUPPORTED_PAYLOAD_FORBIDDEN_KEY');
        }
        return `${JSON.stringify(k)}:${canonicalStringifyStrict((value as Record<string, unknown>)[k], depth + 1, seen)}`;
      });
    return `{${entries.join(',')}}`;
  } finally {
    seen.delete(ref);
  }
}

function hashCanonicalString(str: string): string {
  // Deterministic non-cryptographic fingerprint for idempotency comparison in DEMO_LOCAL only.
  // NOT a cryptographic integrity or security guarantee!
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
  }
  return `opfp_${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

/**
 * Computes a deterministic fingerprint over a normalized payload.
 * Throws on unsupported shapes (circular refs, functions, symbols, depth > 8).
 */
export function computePayloadFingerprint(payload: unknown): string {
  const str = canonicalStringifyStrict(payload);
  return hashCanonicalString(str);
}

/**
 * Operation-scoped idempotency fingerprint (BATCH 05 — N04):
 * Hashes operationType + targetEntityId + normalized request payload + actor + workspace.
 * Never depends on random timestamps or unrelated database mutations.
 */
export function computeOperationFingerprint(input: {
  operationType: string;
  targetEntityId?: string;
  payload: unknown;
  actorUserId: string;
  workspaceId: string;
}): string {
  const str = canonicalStringifyStrict({
    op: input.operationType.trim(),
    target: (input.targetEntityId || '').trim(),
    actor: input.actorUserId.trim(),
    ws: input.workspaceId.trim(),
    payload: input.payload,
  });
  return hashCanonicalString(str);
}

function isValidJournalEntry(
  raw: unknown,
  expectedActor: string,
  expectedWorkspace: string,
  nowMs: number,
  includeExpired = false
): raw is MutationJournalEntry {
  if (!raw || typeof raw !== 'object') return false;
  const e = raw as Record<string, unknown>;
  if (typeof e.mutationId !== 'string' || !e.mutationId.trim()) return false;
  if (typeof e.operationType !== 'string' || !e.operationType.trim()) return false;
  if (typeof e.payloadFingerprint !== 'string' || !e.payloadFingerprint.trim()) return false;
  if (e.actorUserId !== expectedActor || e.workspaceId !== expectedWorkspace) return false;
  if (typeof e.status !== 'string' || !VALID_STATUS_SET.has(e.status)) return false;
  if (typeof e.resultRevision !== 'number' || !Number.isSafeInteger(e.resultRevision) || e.resultRevision < 0) {
    return false;
  }
  if (
    e.entryRevision !== undefined &&
    (typeof e.entryRevision !== 'number' || !Number.isSafeInteger(e.entryRevision) || e.entryRevision < 1)
  ) {
    return false;
  }
  if (typeof e.createdAt !== 'string' || typeof e.updatedAt !== 'string') return false;
  const createdMs = Date.parse(e.createdAt);
  const updatedMs = Date.parse(e.updatedAt);
  if (!Number.isFinite(createdMs) || !Number.isFinite(updatedMs)) return false;
  if (updatedMs < createdMs - 60_000) return false;
  if (updatedMs > nowMs + MAX_FUTURE_SKEW_MS || createdMs > nowMs + MAX_FUTURE_SKEW_MS) return false;
  if (!includeExpired && nowMs - updatedMs > MUTATION_JOURNAL_TTL_MS) return false;
  return true;
}

function chooseNewerEntry(a: MutationJournalEntry, b: MutationJournalEntry): MutationJournalEntry {
  const revA = a.entryRevision ?? 1;
  const revB = b.entryRevision ?? 1;
  if (revA !== revB) return revB > revA ? b : a;
  const tsA = Date.parse(a.updatedAt);
  const tsB = Date.parse(b.updatedAt);
  if (tsA !== tsB) return tsB > tsA ? b : a;
  return STATUS_RANK[b.status] >= STATUS_RANK[a.status] ? b : a;
}

function mergeJournalLists(
  diskEntries: MutationJournalEntry[],
  memEntries: MutationJournalEntry[]
): MutationJournalEntry[] {
  const byId = new Map<string, MutationJournalEntry>();
  for (const e of diskEntries) byId.set(e.mutationId, e);
  for (const e of memEntries) {
    const existing = byId.get(e.mutationId);
    byId.set(e.mutationId, existing ? chooseNewerEntry(existing, e) : e);
  }
  return Array.from(byId.values())
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .slice(0, MUTATION_JOURNAL_MAX_ENTRIES);
}

function readDiskEntriesRaw(actorUserId: string, workspaceId: string): unknown[] {
  if (!hasStorage()) return [];
  try {
    const raw = window.localStorage.getItem(journalKey(actorUserId, workspaceId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function loadMutationJournal(
  actorUserId: string,
  workspaceId: string,
  nowMs: number = Date.now(),
  options?: { includeExpired?: boolean }
): MutationJournalEntry[] {
  const key = journalKey(actorUserId, workspaceId);
  const includeExpired = Boolean(options?.includeExpired);
  const diskValid = readDiskEntriesRaw(actorUserId, workspaceId).filter((e): e is MutationJournalEntry =>
    isValidJournalEntry(e, actorUserId, workspaceId, nowMs, includeExpired)
  );
  const memValid = (memoryJournal.get(key) || []).filter((e) =>
    isValidJournalEntry(e, actorUserId, workspaceId, nowMs, includeExpired)
  );
  // Deterministic merge: NEVER lets stale disk clobber newer memory entries!
  return mergeJournalLists(diskValid, memValid);
}

function saveMutationJournal(
  actorUserId: string,
  workspaceId: string,
  entries: MutationJournalEntry[]
): 'PERSISTED' | 'SESSION_ONLY' {
  const key = journalKey(actorUserId, workspaceId);
  const trimmed = entries
    .slice()
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .slice(0, MUTATION_JOURNAL_MAX_ENTRIES);
  memoryJournal.set(key, trimmed);
  if (hasStorage()) {
    try {
      window.localStorage.setItem(key, JSON.stringify(trimmed));
      return 'PERSISTED';
    } catch {
      return 'SESSION_ONLY';
    }
  }
  return 'SESSION_ONLY';
}

export function flushMutationJournalToStorage(
  actorUserId: string,
  workspaceId: string,
  nowMs: number = Date.now()
): { storage: 'PERSISTED' | 'SESSION_ONLY'; flushedCount: number } {
  const merged = loadMutationJournal(actorUserId, workspaceId, nowMs);
  const storage = saveMutationJournal(actorUserId, workspaceId, merged);
  return { storage, flushedCount: merged.length };
}

export type IdempotencyCheckResult =
  | { outcome: 'NEW' }
  | { outcome: 'IN_PROGRESS'; entry: MutationJournalEntry }
  | { outcome: 'REPLAY_COMMITTED'; entry: MutationJournalEntry }
  | { outcome: 'RETRYABLE_FAILURE'; entry: MutationJournalEntry }
  | { outcome: 'EXPIRED'; entry: MutationJournalEntry }
  | { outcome: 'CONFLICT'; entry: MutationJournalEntry; message: string };

export function checkIdempotencyRecord(input: {
  actorUserId: string;
  workspaceId: string;
  mutationId: string;
  payloadFingerprint: string;
  operationType?: string;
  nowMs?: number;
}): IdempotencyCheckResult {
  const nowMs = input.nowMs ?? Date.now();
  const entries = loadMutationJournal(input.actorUserId, input.workspaceId, nowMs, { includeExpired: true });
  const existing = entries.find((e) => e.mutationId === input.mutationId);
  if (!existing) return { outcome: 'NEW' };

  const updatedMs = Date.parse(existing.updatedAt);
  if (nowMs - updatedMs > MUTATION_JOURNAL_TTL_MS) {
    return { outcome: 'EXPIRED', entry: existing };
  }
  if (input.operationType && existing.operationType !== input.operationType) {
    return {
      outcome: 'CONFLICT',
      entry: existing,
      message: 'Cùng mã mutationId nhưng loại nghiệp vụ (operationType) khác nhau.',
    };
  }
  if (existing.payloadFingerprint !== input.payloadFingerprint) {
    return {
      outcome: 'CONFLICT',
      entry: existing,
      message: 'Cùng mã mutationId nhưng nội dung thay đổi khác nhau (xung đột idempotency).',
    };
  }
  if (existing.status === 'PENDING') {
    return { outcome: 'IN_PROGRESS', entry: existing };
  }
  if (existing.status === 'FAILED') {
    // FAILED MUST NEVER replay as success!
    return { outcome: 'RETRYABLE_FAILURE', entry: existing };
  }
  if (existing.status === 'CONFLICT') {
    return {
      outcome: 'CONFLICT',
      entry: existing,
      message: 'Bản ghi mutationId đang ở trạng thái xung đột.',
    };
  }
  return { outcome: 'REPLAY_COMMITTED', entry: existing };
}

export function recordMutationJournalEntry(entry: MutationJournalEntry): {
  storage: 'PERSISTED' | 'SESSION_ONLY';
  entry: MutationJournalEntry;
} {
  const nowMs = Math.max(Date.now(), Date.parse(entry.updatedAt) || 0);
  const existingList = loadMutationJournal(entry.actorUserId, entry.workspaceId, nowMs);
  const prior = existingList.find((e) => e.mutationId === entry.mutationId);
  const nextEntry: MutationJournalEntry = {
    ...entry,
    entryRevision: entry.entryRevision ?? (prior ? (prior.entryRevision ?? 1) + 1 : 1),
  };
  const next = mergeJournalLists(existingList, [nextEntry]);
  const storage = saveMutationJournal(entry.actorUserId, entry.workspaceId, next);
  return { storage, entry: nextEntry };
}

export function clearMutationJournalForTests(actorUserId: string, workspaceId: string): void {
  const key = journalKey(actorUserId, workspaceId);
  memoryJournal.delete(key);
  if (hasStorage()) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore
    }
  }
}
