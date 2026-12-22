import crypto from 'node:crypto';

/**
 * Safe structured logger for Vercel Serverless Functions.
 * Strips any credential, token, checksum, signature, or private banking field.
 */

const FORBIDDEN_LOG_KEYS = new Set([
  'apikey',
  'api_key',
  'checksumkey',
  'checksum_key',
  'clientid',
  'client_id',
  'secret',
  'secretkey',
  'secret_key',
  'token',
  'accesstoken',
  'access_token',
  'authorization',
  'signature',
  'counteraccountnumber',
  'counteraccountname',
  'counteraccountbankname',
  'accountnumber',
  'password',
]);

export function createRequestId(rawHeader?: string | string[]): string {
  const headerVal = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
  const cleaned = typeof headerVal === 'string' ? headerVal.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) : '';
  return cleaned || `req_${crypto.randomBytes(6).toString('hex')}`;
}

export function sanitizeLogMeta(meta?: Record<string, unknown>): Record<string, unknown> {
  if (!meta || typeof meta !== 'object') return {};
  const safe: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (FORBIDDEN_LOG_KEYS.has(key.toLowerCase())) continue;
    if (value === null || value === undefined || typeof value === 'boolean' || typeof value === 'number') {
      safe[key] = value;
    } else if (typeof value === 'string') {
      safe[key] = value.slice(0, 120);
    }
  }
  return safe;
}

export function logSafeServerEvent(
  level: 'info' | 'warn' | 'error',
  category: string,
  requestId: string,
  meta?: Record<string, unknown>
): void {
  const record = {
    ts: new Date().toISOString(),
    service: 'NESTRA',
    level,
    category,
    requestId,
    ...sanitizeLogMeta(meta),
  };
  const line = JSON.stringify(record);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.info(line);
  }
}

export function classifySafeErrorCategory(err: unknown): string {
  if (!err || typeof err !== 'object') return 'UNKNOWN_ERROR';
  const rec = err as { code?: unknown; name?: unknown };
  const code = typeof rec.code === 'string' ? rec.code : '';
  if (code === 'ERR_MODULE_NOT_FOUND') return 'MODULE_RESOLUTION_ERROR';
  if (code === 'ENOTFOUND' || code === 'ECONNREFUSED' || code === 'ETIMEDOUT') return 'UPSTREAM_NETWORK_ERROR';
  const name = typeof rec.name === 'string' ? rec.name : '';
  if (name === 'SyntaxError') return 'PAYLOAD_PARSE_ERROR';
  if (name === 'TypeError') return 'RUNTIME_TYPE_ERROR';
  return 'UNHANDLED_SERVER_ERROR';
}
