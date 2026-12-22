/**
 * Backward-compatible server Supabase wrapper.
 * Uses explicit `.js` extensions and lazy SDK loading.
 */
export {
  getServerSupabaseEnvConfig as getServerSupabaseEnv,
  type ServerSupabaseEnv,
} from './paymentEnv.js';

export {
  createServerSupabaseClientAsync as createServerSupabaseClient,
  verifySupabaseBearerToken,
} from './supabasePaymentPersistence.js';
