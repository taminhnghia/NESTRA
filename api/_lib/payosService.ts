/**
 * Backward-compatible barrel exporting separated payOS modules.
 * Uses explicit `.js` extensions for Node.js ESM compatibility.
 * Contains ZERO eager imports of `@payos/node` or `@supabase/supabase-js`.
 */
export {
  DEFAULT_PAYMENT_EXPIRY_MINUTES,
  NESTRA_PRO_DEFERRED_USE_CASES,
  SERVER_PAYMENT_CATALOG,
  buildPaymentExpiry,
  generateOrderCode,
  isDeferredThirdPartyRentalSku,
  resolveAuthoritativeAmount,
  resolveReturnUrlDisplayStatus,
  validateRefundRequest,
  type PaymentOrderStatus,
  type ServerPaymentSku,
} from './paymentCatalog.js';

export {
  getPayosEnvConfig,
  getServerPaymentHealthSnapshot,
  type PayosEnvConfig,
} from './paymentEnv.js';

export {
  buildWebhookEventKey,
  computePayosWebhookSignature,
  evaluatePayosWebhookEvent,
  isPayosSampleWebhookPayload,
  sanitizeWebhookPayloadForAudit,
  verifyPayosWebhookSignature,
  type PaymentOrderRecord,
  type WebhookProcessResult,
} from './payosWebhook.js';

export { createPayosSdkClientAsync } from './payosClient.js';
