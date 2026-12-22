import type { PayOS as PayOSType } from '@payos/node';
import { getPayosEnvConfig } from './paymentEnv.js';

/**
 * Lazy payOS SDK client factory.
 * `@payos/node` (v2.0.6, CommonJS entry `lib/index.js`) is dynamically imported
 * ONLY when creating/cancelling real payment links — never at module cold start
 * on health or webhook verification routes.
 */
export async function createPayosSdkClientAsync(
  env: NodeJS.ProcessEnv = process.env
): Promise<PayOSType | null> {
  const cfg = getPayosEnvConfig(env);
  if (!cfg.configured) return null;

  const mod = (await import('@payos/node')) as {
    PayOS?: typeof PayOSType;
    default?: { PayOS?: typeof PayOSType };
  };
  const PayOSCtor = mod.PayOS || mod.default?.PayOS;
  if (typeof PayOSCtor !== 'function') {
    throw new Error('Unable to resolve PayOS constructor from @payos/node');
  }

  return new PayOSCtor({
    clientId: cfg.clientId,
    apiKey: cfg.apiKey,
    checksumKey: cfg.checksumKey,
  });
}
