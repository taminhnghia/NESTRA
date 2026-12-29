import crypto from 'node:crypto';
import { DomainError, type UnifiedMemoryStore } from './types';

export type PayOSSimulationScenario =
  | 'success'
  | 'cancel'
  | 'underpaid'
  | 'expired'
  | 'offline'
  | 'duplicate'
  | 'out-of-order'
  | 'refund';

export type SimulatedPaymentStatus =
  | 'PENDING'
  | 'PAID'
  | 'CANCELLED'
  | 'UNDERPAID'
  | 'EXPIRED'
  | 'OFFLINE_RETRY_QUEUED'
  | 'REFUNDED';

export interface SimulatedPayOSIntent {
  orderCode: string;
  organizationId: string;
  invoiceId: string;
  expectedAmountVnd: number;
  receivedAmountVnd: number;
  status: SimulatedPaymentStatus;
  simulated: true;
  ledgerNamespace: 'SIMULATED_LEDGER';
  events: Array<{
    eventId: string;
    scenario: PayOSSimulationScenario;
    at: string;
    note: string;
  }>;
  updatedAt: string;
}

/**
 * Isolated payOS payment simulator covering all 8 required lifecycle scenarios.
 * Zero live API calls, zero real money charges, strictly separated into `SIMULATED_LEDGER`.
 * Never marks an order PAID from a frontend redirect query string!
 */
export function simulatePayOSFlow(
  store: UnifiedMemoryStore,
  input: {
    organizationId: string;
    invoiceId: string;
    orderCode: string;
    expectedAmountVnd: number;
    scenario: PayOSSimulationScenario;
    receivedAmountVnd?: number;
    /** Guards against mistakenly invoking live payments */
    paymentMode?: string;
    fromFrontendRedirect?: boolean;
  }
): SimulatedPayOSIntent {
  if (input.fromFrontendRedirect) {
    throw new DomainError(
      'FRONTEND_REDIRECT_UNTRUSTED',
      'Không bao giờ đánh dấu đã thanh toán từ URL redirect của trình duyệt. Phải xác minh webhook phía server.',
      400
    );
  }
  const paymentMode = (input.paymentMode || process.env.PAYMENT_MODE || 'DISABLED').toUpperCase();
  if (paymentMode === 'LIVE') {
    throw new DomainError(
      'SIMULATOR_BLOCKED_IN_LIVE',
      'Bộ mô phỏng payOS bị khóa khi PAYMENT_MODE=LIVE.',
      403
    );
  }
  if (!Number.isFinite(input.expectedAmountVnd) || input.expectedAmountVnd <= 0) {
    throw new DomainError('INVALID_AMOUNT', 'Số tiền hóa đơn phải lớn hơn 0.', 400);
  }

  const now = new Date().toISOString();
  const key = `${input.organizationId}::${input.orderCode}`;
  const existing = store.simulatedPayOSIntents.get(key) as unknown as SimulatedPayOSIntent | undefined;

  const intent: SimulatedPayOSIntent = existing ?? {
    orderCode: input.orderCode,
    organizationId: input.organizationId,
    invoiceId: input.invoiceId,
    expectedAmountVnd: Math.round(input.expectedAmountVnd),
    receivedAmountVnd: 0,
    status: 'PENDING',
    simulated: true,
    ledgerNamespace: 'SIMULATED_LEDGER',
    events: [],
    updatedAt: now,
  };

  const pushEvent = (note: string) => {
    intent.events.push({
      eventId: crypto.randomUUID(),
      scenario: input.scenario,
      at: now,
      note,
    });
    intent.updatedAt = now;
  };

  const appendSimLedger = (type: string, amountVnd: number, note: string) => {
    store.simulatedLedger.push({
      id: crypto.randomUUID(),
      namespace: 'SIMULATED_LEDGER',
      organizationId: input.organizationId,
      orderCode: input.orderCode,
      invoiceId: input.invoiceId,
      type,
      amountVnd,
      note,
      simulated: true,
      createdAt: now,
    });
  };

  switch (input.scenario) {
    case 'success': {
      if (intent.status === 'PAID') {
        pushEvent('Duplicate success ignored (idempotent).');
        break;
      }
      intent.receivedAmountVnd = intent.expectedAmountVnd;
      intent.status = 'PAID';
      pushEvent('Webhook xác nhận thanh toán mô phỏng đủ số tiền.');
      appendSimLedger('SIM_PAYMENT_IN', intent.expectedAmountVnd, 'payOS simulated success');
      break;
    }
    case 'duplicate': {
      pushEvent('Webhook trùng lặp đã được bỏ qua an toàn — không ghi sổ kép.');
      break;
    }
    case 'out-of-order': {
      // Late CANCEL/PENDING webhook arriving after PAID must never downgrade PAID
      if (intent.status === 'PAID' || intent.status === 'REFUNDED') {
        pushEvent('Sự kiện đến trễ (out-of-order) bị bỏ qua để bảo vệ trạng thái cuối.');
      } else {
        intent.status = 'PENDING';
        pushEvent('Sự kiện đến sớm được xếp hàng chờ đối soát.');
      }
      break;
    }
    case 'underpaid': {
      const received = Math.max(1, Math.min(Math.round(input.receivedAmountVnd ?? intent.expectedAmountVnd * 0.5), intent.expectedAmountVnd - 1));
      intent.receivedAmountVnd = received;
      intent.status = 'UNDERPAID';
      pushEvent(`Khách chuyển thiếu (${received} < ${intent.expectedAmountVnd} VND) — giữ chờ xử lý thủ công.`);
      appendSimLedger('SIM_PAYMENT_UNDERPAID', received, 'payOS simulated underpaid');
      break;
    }
    case 'cancel': {
      if (intent.status === 'PAID' || intent.status === 'REFUNDED') {
        pushEvent('Bỏ qua hủy vì đơn đã thanh toán trước đó.');
      } else {
        intent.status = 'CANCELLED';
        pushEvent('Người dùng hủy thanh toán mô phỏng.');
      }
      break;
    }
    case 'expired': {
      if (intent.status === 'PAID' || intent.status === 'REFUNDED') {
        pushEvent('Bỏ qua hết hạn vì đơn đã thanh toán trước đó.');
      } else {
        intent.status = 'EXPIRED';
        pushEvent('Mã QR thanh toán mô phỏng đã hết hạn.');
      }
      break;
    }
    case 'offline': {
      intent.status = 'OFFLINE_RETRY_QUEUED';
      pushEvent('Mất kết nối mạng — lưu trạng thái chờ gửi lại khi có mạng (không mất biên lai).');
      break;
    }
    case 'refund': {
      if (intent.status !== 'PAID') {
        throw new DomainError('REFUND_REQUIRES_PAID', 'Chỉ có thể mô phỏng hoàn tiền cho đơn đã thanh toán.', 409);
      }
      intent.status = 'REFUNDED';
      pushEvent('Đã ghi nhận bút toán hoàn tiền mô phỏng (không hoàn tiền thật).');
      appendSimLedger('SIM_REFUND_OUT', -intent.receivedAmountVnd, 'payOS simulated refund');
      break;
    }
  }

  store.simulatedPayOSIntents.set(key, intent as unknown as Record<string, unknown>);
  return intent;
}
