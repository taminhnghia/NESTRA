import type {
  DemoUser,
  Payment,
  PaymentAllocation,
  PaymentMethod,
  UnifiedDatabaseState,
} from '../types/domain';
import { addNotification } from './notificationService';

export interface RecordPaymentInput {
  invoiceId: string;
  amount: number;
  method?: PaymentMethod;
  note?: string;
  idempotencyKey?: string;
  allowOverpayment?: boolean;
}

export function recordInvoicePayment(
  state: UnifiedDatabaseState,
  input: RecordPaymentInput,
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; payment: Payment; duplicate?: boolean } | { ok: false; error: string } {
  const invoice = state.invoices.find((i) => i.id === input.invoiceId);
  if (!invoice) return { ok: false, error: 'Không tìm thấy hóa đơn.' };

  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    return { ok: false, error: 'Số tiền thanh toán phải lớn hơn 0 và hợp lệ.' };
  }
  const cleanAmount = Math.round(input.amount);

  // Idempotency protection: avoid double-charging same key
  const key = input.idempotencyKey || `idem-${input.invoiceId}-${cleanAmount}-${Date.now()}`;
  const existing = state.payments.find((p) => p.idempotencyKey === key);
  if (existing) {
    return { ok: true, nextState: state, payment: existing, duplicate: true };
  }

  const remaining = Math.max(0, invoice.totalAmount - invoice.paidAmount);
  if (cleanAmount > remaining && !input.allowOverpayment) {
    return {
      ok: false,
      error: `Số tiền nhập (${cleanAmount.toLocaleString('vi-VN')} đ) vượt quá dư nợ còn lại (${remaining.toLocaleString('vi-VN')} đ). Vui lòng kiểm tra lại hoặc xác nhận ghi nhận dư có.`,
    };
  }

  const ts = Date.now();
  const paymentId = `pay-${ts}`;
  const allocatedAmount = Math.min(cleanAmount, remaining);
  const overpaymentDelta = Math.max(0, cleanAmount - remaining);

  const payment: Payment = {
    id: paymentId,
    organizationId: invoice.organizationId,
    invoiceId: invoice.id,
    contractId: invoice.contractId,
    roomId: invoice.roomId,
    payerName: invoice.tenantName,
    amount: cleanAmount,
    method: input.method || 'QR_DEMO',
    status: 'COMPLETED',
    referenceCode: `TXN-${String(ts).slice(-6)}`,
    idempotencyKey: key,
    note: input.note?.trim() || 'Ghi nhận thanh toán hóa đơn (Demo)',
    recordedByUserId: actor.id,
    createdAt: nowIso,
  };

  const allocation: PaymentAllocation = {
    id: `alloc-${ts}`,
    paymentId,
    invoiceId: invoice.id,
    amount: cleanAmount,
    createdAt: nowIso,
  };

  const nextPaid = invoice.paidAmount + allocatedAmount;
  const nextOverpaid = invoice.overpaidAmount + overpaymentDelta;
  const nextStatus = nextPaid >= invoice.totalAmount ? 'PAID' : 'PARTIALLY_PAID';

  let nextState: UnifiedDatabaseState = {
    ...state,
    payments: [payment, ...state.payments],
    paymentAllocations: [allocation, ...state.paymentAllocations],
    invoices: state.invoices.map((inv) =>
      inv.id === invoice.id
        ? { ...inv, paidAmount: nextPaid, overpaidAmount: nextOverpaid, status: nextStatus }
        : inv
    ),
    auditLogs: [
      {
        id: `aud-pay-${ts}`,
        organizationId: invoice.organizationId,
        actorUserId: actor.id,
        actorName: actor.fullName,
        action: 'PAYMENT_RECORDED',
        entityType: 'PAYMENT',
        entityId: paymentId,
        summary: `Thu ${cleanAmount.toLocaleString('vi-VN')} đ cho hóa đơn ${invoice.roomCode} kỳ ${invoice.period} (${payment.referenceCode}).`,
        createdAt: nowIso,
      },
      ...state.auditLogs,
    ],
    updatedAt: nowIso,
  };

  const tenantProfile = state.tenantProfiles.find((tp) => tp.id === invoice.tenantProfileId);
  if (tenantProfile?.userId) {
    nextState = addNotification(
      nextState,
      {
        recipientUserId: tenantProfile.userId,
        organizationId: invoice.organizationId,
        title: `Đã ghi nhận thanh toán ${cleanAmount.toLocaleString('vi-VN')} đ`,
        message: `Hóa đơn ${invoice.roomCode} kỳ ${invoice.period} — Mã giao dịch: ${payment.referenceCode} (Demo).`,
        type: 'PAYMENT',
        linkPath: '/tenant',
      },
      nowIso
    );
  }

  return { ok: true, nextState, payment };
}

export function refundPayment(
  state: UnifiedDatabaseState,
  paymentId: string,
  reason: string,
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const target = state.payments.find((p) => p.id === paymentId);
  if (!target) return { ok: false, error: 'Không tìm thấy giao dịch thanh toán.' };
  if (target.status !== 'COMPLETED' || target.amount <= 0) {
    return { ok: false, error: 'Giao dịch này đã được hoàn tiền hoặc không thể hoàn.' };
  }

  const invoice = state.invoices.find((i) => i.id === target.invoiceId);
  if (!invoice) return { ok: false, error: 'Không tìm thấy hóa đơn liên kết.' };

  const ts = Date.now();
  const refundEntry: Payment = {
    id: `pay-ref-${ts}`,
    organizationId: target.organizationId,
    invoiceId: target.invoiceId,
    contractId: target.contractId,
    roomId: target.roomId,
    payerName: target.payerName,
    amount: -target.amount,
    method: 'REFUND',
    status: 'COMPLETED',
    referenceCode: `REF-${target.referenceCode}`,
    idempotencyKey: `refund-${target.id}`,
    note: `Hoàn tiền giao dịch ${target.referenceCode}: ${reason.trim() || 'Điều chỉnh kế toán'}`,
    recordedByUserId: actor.id,
    createdAt: nowIso,
  };

  const refundAlloc: PaymentAllocation = {
    id: `alloc-ref-${ts}`,
    paymentId: refundEntry.id,
    invoiceId: invoice.id,
    amount: -target.amount,
    createdAt: nowIso,
  };

  const nextPaid = Math.max(0, invoice.paidAmount - target.amount);
  const nextStatus = nextPaid === 0 ? 'ISSUED' : nextPaid >= invoice.totalAmount ? 'PAID' : 'PARTIALLY_PAID';

  return {
    ok: true,
    nextState: {
      ...state,
      payments: [
        refundEntry,
        ...state.payments.map((p) => (p.id === paymentId ? { ...p, status: 'REFUNDED' as const } : p)),
      ],
      paymentAllocations: [refundAlloc, ...state.paymentAllocations],
      invoices: state.invoices.map((inv) =>
        inv.id === invoice.id ? { ...inv, paidAmount: nextPaid, status: nextStatus } : inv
      ),
      auditLogs: [
        {
          id: `aud-ref-${ts}`,
          organizationId: target.organizationId,
          actorUserId: actor.id,
          actorName: actor.fullName,
          action: 'PAYMENT_REFUNDED',
          entityType: 'PAYMENT',
          entityId: paymentId,
          summary: `Hoàn tiền ${target.amount.toLocaleString('vi-VN')} đ cho giao dịch ${target.referenceCode}.`,
          createdAt: nowIso,
        },
        ...state.auditLogs,
      ],
      updatedAt: nowIso,
    },
  };
}
