/**
 * Mutation Journal 4.0 (BATCH 02 — Transaction Engine Idempotency)
 *
 * Scoped strictly by actorUserId + workspaceId.
 * Persists lightweight idempotency entries (NEVER raw sensitive payloads!)
 * with deterministic payload fingerprints, result revision, status, and retention limits.
 *
 * Mode boundary:
 *  - DEMO_LOCAL: browser localStorage journal with memory fallback (simulation).
 *  - CONNECTED: server-side PostgreSQL unique constraint & transactional mutation log required.
 */

export type MutationJournalStatus = 'PENDING' | 'COMMITTED' | 'PERSISTED' | 'FAILED' | 'CONFLICT';

export interface MutationJournalEntry {
  mutationId: string;
  actorUserId: string;
  workspaceId: string;
  operationType: string;
  payloadFingerprint: string;
  resultRevision: number;
  status: MutationJournalStatus;
  createdAt: string;
  updatedAt: string;
}

const JOURNAL_KEY_PREFIX = 'nestra:mutjournal:v1:';
export const MUTATION_JOURNAL_MAX_ENTRIES = 250;
export const MUTATION_JOURNAL_TTL_MS = 7 * 24 * 60 * 60 * 1000;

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

function canonicalStringify(value: unknown, depth = 0, seen = new WeakSet<object>()): string {
  if (value === null || value === undefined) return String(value);
  if (typeof value !== 'object') return JSON.stringify(value);
  if (depth > 8) return '"[MAX_DEPTH]"';
  const ref = value as object;
  if (seen.has(ref)) return '"[CIRCULAR]"';
  seen.add(ref);
  try {
    if (Array.isArray(value)) {
      return `[${value.map((v) => canonicalStringify(v, depth + 1, seen)).join(',')}]`;
    }
    const entries = Object.keys(value as Record<string, unknown>)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonicalStringify((value as Record<string, unknown>)[k], depth + 1, seen)}`);
    return `{${entries.join(',')}}`;
  } finally {
    seen.delete(ref);
  }
}

/**
 * Deterministic 64-bit-ish FNV-1a fingerprint over canonical JSON.
 * Stores NO sensitive payload fields in the journal!
 */
export function computePayloadFingerprint(payload: unknown): string {
  const str = canonicalStringify(payload);
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
  }
  return `fp_${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

export function loadMutationJournal(
  actorUserId: string,
  workspaceId: string,
  nowMs: number = Date.now()
): MutationJournalEntry[] {
  const key = journalKey(actorUserId, workspaceId);
  let rawEntries: MutationJournalEntry[] = memoryJournal.get(key) || [];
  if (hasStorage()) {
    try {
      const disk = window.localStorage.getItem(key);
      if (disk) {
        const parsed = JSON.parse(disk);
        if (Array.isArray(parsed)) rawEntries = parsed as MutationJournalEntry[];
      }
    } catch {
      // fall back to memoryJournal
    }
  }
  return rawEntries.filter((e) => {
    if (!e || typeof e.mutationId !== 'string' || typeof e.payloadFingerprint !== 'string') return false;
    const ts = Date.parse(e.updatedAt || e.createdAt);
    return Number.isFinite(ts) && nowMs - ts <= MUTATION_JOURNAL_TTL_MS;
  });
}

function saveMutationJournal(
  actorUserId: string,
  workspaceId: string,
  entries: MutationJournalEntry[]
): 'PERSISTED' | 'SESSION_ONLY' {
  const key = journalKey(actorUserId, workspaceId);
  const trimmed = entries.slice(0, MUTATION_JOURNAL_MAX_ENTRIES);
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

export type IdempotencyCheckResult =
  | { outcome: 'NEW' }
  | { outcome: 'REPLAY'; entry: MutationJournalEntry }
  | { outcome: 'CONFLICT'; entry: MutationJournalEntry; message: string };

export function checkIdempotencyRecord(input: {
  actorUserId: string;
  workspaceId: string;
  mutationId: string;
  payloadFingerprint: string;
  nowMs?: number;
}): IdempotencyCheckResult {
  const entries = loadMutationJournal(input.actorUserId, input.workspaceId, input.nowMs);
  const existing = entries.find((e) => e.mutationId === input.mutationId);
  if (!existing) return { outcome: 'NEW' };
  if (existing.payloadFingerprint === input.payloadFingerprint) {
    return { outcome: 'REPLAY', entry: existing };
  }
  return {
    outcome: 'CONFLICT',
    entry: existing,
    message: 'Cùng mã mutationId nhưng nội dung thay đổi khác nhau (xung đột idempotency).',
  };
}

export function recordMutationJournalEntry(entry: MutationJournalEntry): {
  storage: 'PERSISTED' | 'SESSION_ONLY';
  entry: MutationJournalEntry;
} {
  const existing = loadMutationJournal(entry.actorUserId, entry.workspaceId);
  const next = [entry, ...existing.filter((e) => e.mutationId !== entry.mutationId)];
  const storage = saveMutationJournal(entry.actorUserId, entry.workspaceId, next);
  return { storage, entry };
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
