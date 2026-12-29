import crypto from 'node:crypto';
import {
  ADMIN_ROLES,
  FIN_ROLES,
  OPS_ROLES,
  DomainError,
  computeCanonicalHash,
  dateRangesOverlap,
  getTable,
  hasRole,
  isPeriodClosed,
  periodLockKey,
  resolvePeriodVN,
  type AuthContext,
  type UnifiedMemoryStore,
  type UnifiedRow,
} from './types';

export const ALL_18_COMMANDS = [
  'CONTRACT_CREATE',
  'CONTRACT_RENEW',
  'RESIDENT_CHECKOUT',
  'INVOICE_ISSUE',
  'PAYMENT_POST',
  'PAYMENT_REVERSE',
  'PERIOD_CLOSE',
  'OWNER_SETTLEMENT',
  'BROKER_COMMISSION',
  'MINIMART_ORDER',
  'PAYOS_STATUS',
  'PAYOS_CANCEL',
  'EMAIL_DISPATCH',
  'CONNECT_RETRY_DLQ',
  'RESERVATION_CREATE',
  'CONTRACT_SIGN',
  'PAYMENT_HISTORY',
  'EMAIL_TEMPLATE_PREVIEW',
] as const;

export type UnifiedCommandName = (typeof ALL_18_COMMANDS)[number];

export interface CommandResult {
  status: number;
  replayed?: boolean;
  data: Record<string, unknown>;
}

const MUTATING_COMMANDS = new Set<UnifiedCommandName>([
  'CONTRACT_CREATE',
  'CONTRACT_RENEW',
  'RESIDENT_CHECKOUT',
  'INVOICE_ISSUE',
  'PAYMENT_POST',
  'PAYMENT_REVERSE',
  'PERIOD_CLOSE',
  'OWNER_SETTLEMENT',
  'BROKER_COMMISSION',
  'MINIMART_ORDER',
  'PAYOS_CANCEL',
  'EMAIL_DISPATCH',
  'CONNECT_RETRY_DLQ',
  'RESERVATION_CREATE',
  'CONTRACT_SIGN',
]);

const EMAIL_PREVIEW_LOCALES: Record<string, { subject: Record<string, string>; body: Record<string, string> }> = {
  INVOICE_ISSUED: {
    subject: {
      vi: 'Thông báo hóa đơn thuê phòng mới',
      en: 'New rental invoice issued',
      'zh-Hans': '新房租账单通知',
      'zh-Hant': '新房租帳單通知',
      ko: '새 임대료 청구서가 발행되었습니다',
      ru: 'Выставлен новый счёт за аренду',
    },
    body: {
      vi: 'Hóa đơn kỳ {{period}} với số tiền {{amount}} đã sẵn sàng.',
      en: 'Your invoice for {{period}} totaling {{amount}} is ready.',
      'zh-Hans': '{{period}} 账单（金额 {{amount}}）已生成。',
      'zh-Hant': '{{period}} 帳單（金額 {{amount}}）已產生。',
      ko: '{{period}} 청구서({{amount}})가 준비되었습니다.',
      ru: 'Счёт за {{period}} на сумму {{amount}} готов.',
    },
  },
  PAYMENT_CONFIRMED: {
    subject: {
      vi: 'Xác nhận đã nhận thanh toán',
      en: 'Payment received confirmation',
      'zh-Hans': '付款确认通知',
      'zh-Hant': '付款確認通知',
      ko: '결제가 확인되었습니다',
      ru: 'Оплата подтверждена',
    },
    body: {
      vi: 'Chúng tôi đã ghi nhận khoản thanh toán {{amount}}.',
      en: 'We have recorded your payment of {{amount}}.',
      'zh-Hans': '我们已收到您的付款 {{amount}}。',
      'zh-Hant': '我們已收到您的付款 {{amount}}。',
      ko: '{{amount}} 결제가 정상적으로 확인되었습니다.',
      ru: 'Мы зафиксировали платёж на сумму {{amount}}.',
    },
  },
  EMAIL_VERIFY: {
    subject: { vi: 'Xác minh email NESTRA', en: 'Verify your NESTRA email', 'zh-Hans': '验证您的 NESTRA 邮箱', 'zh-Hant': '驗證您的 NESTRA 電子信箱', ko: 'NESTRA 이메일 인증', ru: 'Подтверждение email NESTRA' },
    body: { vi: 'Vui lòng mở liên kết xác minh tài khoản.', en: 'Please open the link to verify your account.', 'zh-Hans': '请点击链接验证您的账户。', 'zh-Hant': '請點擊連結驗證您的帳戶。', ko: '링크를 열어 계정을 인증하세요.', ru: 'Перейдите по ссылке для подтверждения аккаунта.' },
  },
  PASSWORD_RESET: {
    subject: { vi: 'Đặt lại mật khẩu NESTRA', en: 'Reset your NESTRA password', 'zh-Hans': '重置 NESTRA 密码', 'zh-Hant': '重設 NESTRA 密碼', ko: 'NESTRA 비밀번호 재설정', ru: 'Сброс пароля NESTRA' },
    body: { vi: 'Yêu cầu đặt lại mật khẩu cho {{email}}.', en: 'Password reset requested for {{email}}.', 'zh-Hans': '收到 {{email}} 的密码重置请求。', 'zh-Hant': '收到 {{email}} 的密碼重設請求。', ko: '{{email}}의 비밀번호 재설정이 요청되었습니다.', ru: 'Запрошен сброс пароля для {{email}}.' },
  },
  MAINTENANCE_UPDATE: {
    subject: { vi: 'Cập nhật phiếu bảo trì', en: 'Maintenance ticket update', 'zh-Hans': '维修工单更新', 'zh-Hant': '報修單更新', ko: '유지보수 요청 업데이트', ru: 'Обновление заявки на ремонт' },
    body: { vi: 'Phiếu bảo trì đang ở trạng thái {{status}}.', en: 'Your maintenance ticket is now {{status}}.', 'zh-Hans': '您的维修工单状态已更新为 {{status}}。', 'zh-Hant': '您的報修單狀態已更新為 {{status}}。', ko: '유지보수 요청 상태가 {{status}}(으)로 변경되었습니다.', ru: 'Статус вашей заявки: {{status}}.' },
  },
  OPS_ALERT: {
    subject: { vi: 'Cảnh báo vận hành NESTRA', en: 'NESTRA operations alert', 'zh-Hans': 'NESTRA 运营提醒', 'zh-Hant': 'NESTRA 營運提醒', ko: 'NESTRA 운영 알림', ru: 'Операционное оповещение NESTRA' },
    body: { vi: 'Phát hiện sự kiện vận hành {{code}}.', en: 'Operations event detected: {{code}}.', 'zh-Hans': '检测到运营事件：{{code}}。', 'zh-Hant': '偵測到營運事件：{{code}}。', ko: '운영 이벤트가 감지되었습니다: {{code}}.', ru: 'Обнаружено операционное событие: {{code}}.' },
  },
};

function appendAudit(store: UnifiedMemoryStore, ctx: AuthContext, action: string, entity: string, entityId: string, details: Record<string, unknown>) {
  getTable(store, 'audit_logs').push({
    id: crypto.randomUUID(),
    organization_id: ctx.organizationId,
    actor_user_id: ctx.userId,
    actor_role: ctx.role,
    action,
    entity,
    entity_id: entityId,
    details,
    created_at: new Date().toISOString(),
  });
}

function appendLedger(
  store: UnifiedMemoryStore,
  orgId: string,
  period: string,
  entryType: string,
  amountVnd: number,
  refType: string,
  refId: string
) {
  if (isPeriodClosed(store, orgId, period)) {
    throw new DomainError('PERIOD_CLOSED', `Kỳ kế toán ${period} đã khóa.`, 409);
  }
  const row: UnifiedRow = {
    id: crypto.randomUUID(),
    organization_id: orgId,
    period,
    entry_type: entryType,
    amount_vnd: Math.round(amountVnd),
    ref_type: refType,
    ref_id: refId,
    created_at: new Date().toISOString(),
  };
  getTable(store, 'ledger_entries').push(row);
  return row;
}

export function executeUnifiedCommand(
  store: UnifiedMemoryStore,
  ctx: AuthContext,
  command: string,
  payload: Record<string, unknown>,
  options: { idempotencyKey?: string; sourceIp?: string } = {}
): CommandResult {
  const cmd = command as UnifiedCommandName;
  if (!(ALL_18_COMMANDS as readonly string[]).includes(cmd)) {
    throw new DomainError('UNKNOWN_COMMAND', `Lệnh không được hỗ trợ: ${command || '(trống)'}`, 400);
  }

  const idemKey = options.idempotencyKey?.trim();
  const payloadHash = computeCanonicalHash({ command: cmd, payload });
  if (idemKey && MUTATING_COMMANDS.has(cmd)) {
    const scopedKey = `${ctx.organizationId}::${cmd}::${idemKey}`;
    const existing = store.idempotency.get(scopedKey);
    if (existing) {
      if (existing.payloadHash !== payloadHash) {
        throw new DomainError(
          'IDEMPOTENCY_CONFLICT',
          'Idempotency-Key đã được sử dụng với dữ liệu khác.',
          409
        );
      }
      return { status: 200, replayed: true, data: existing.response };
    }
  }

  const saveAndReturn = (status: number, data: Record<string, unknown>): CommandResult => {
    if (idemKey && MUTATING_COMMANDS.has(cmd)) {
      const scopedKey = `${ctx.organizationId}::${cmd}::${idemKey}`;
      store.idempotency.set(scopedKey, {
        key: idemKey,
        organizationId: ctx.organizationId,
        command: cmd,
        payloadHash,
        status,
        response: data,
        createdAt: new Date().toISOString(),
      });
    }
    return { status, replayed: false, data };
  };

  const requireRoles = (allowed: readonly string[]) => {
    if (!hasRole(ctx, allowed as readonly AuthContext['role'][])) {
      throw new DomainError('FORBIDDEN', `Không có quyền thực thi lệnh ${cmd}.`, 403);
    }
  };

  const now = new Date().toISOString();

  switch (cmd) {
    case 'CONTRACT_CREATE': {
      requireRoles(OPS_ROLES);
      const roomId = String(payload.roomId || '').trim();
      const tenantId = String(payload.tenantId || '').trim();
      const monthlyRentVnd = Number(payload.monthlyRentVnd);
      const depositVnd = Number(payload.depositVnd ?? 0);
      const startDate = String(payload.startDate || '');
      const endDate = String(payload.endDate || '');
      if (!roomId || !tenantId || !startDate || !endDate || !Number.isFinite(monthlyRentVnd) || monthlyRentVnd <= 0) {
        throw new DomainError('INVALID_INPUT', 'Thiếu thông tin hợp đồng bắt buộc.', 400);
      }
      const contracts = getTable(store, 'contracts');
      const overlap = contracts.find(
        (c) =>
          c.organization_id === ctx.organizationId &&
          c.room_id === roomId &&
          c.status === 'ACTIVE' &&
          dateRangesOverlap(String(c.start_date), String(c.end_date), startDate, endDate)
      );
      if (overlap) {
        throw new DomainError('ROOM_CONTRACT_OVERLAP', 'Phòng đã có hợp đồng hiệu lực trong khoảng thời gian này.', 409);
      }
      const row: UnifiedRow = {
        id: crypto.randomUUID(),
        organization_id: ctx.organizationId,
        code: String(payload.code || `HD-${Date.now()}`),
        room_id: roomId,
        tenant_id: tenantId,
        monthly_rent_vnd: Math.round(monthlyRentVnd),
        deposit_vnd: Math.round(depositVnd),
        start_date: startDate,
        end_date: endDate,
        status: 'ACTIVE',
        revision: 1,
        created_at: now,
      };
      contracts.push(row);
      appendAudit(store, ctx, 'CONTRACT_CREATE', 'contracts', row.id, { roomId, tenantId });
      return saveAndReturn(201, { contract: row });
    }

    case 'CONTRACT_RENEW': {
      requireRoles(OPS_ROLES);
      const contractId = String(payload.contractId || '');
      const newEndDate = String(payload.newEndDate || '');
      const newMonthlyRentVnd = Number(payload.newMonthlyRentVnd);
      const contract = getTable(store, 'contracts').find((c) => c.id === contractId && c.organization_id === ctx.organizationId);
      if (!contract) throw new DomainError('NOT_FOUND', 'Không tìm thấy hợp đồng.', 404);
      if (payload.expectedRevision !== undefined && Number(payload.expectedRevision) !== Number(contract.revision ?? 1)) {
        throw new DomainError('REVISION_CONFLICT', 'Hợp đồng đã được cập nhật bởi phiên khác.', 409);
      }
      if (!newEndDate || !Number.isFinite(newMonthlyRentVnd) || newMonthlyRentVnd <= 0) {
        throw new DomainError('INVALID_INPUT', 'Ngày kết thúc mới hoặc giá thuê mới không hợp lệ.', 400);
      }
      contract.end_date = newEndDate;
      contract.monthly_rent_vnd = Math.round(newMonthlyRentVnd);
      contract.revision = Number(contract.revision ?? 1) + 1;
      contract.updated_at = now;
      appendAudit(store, ctx, 'CONTRACT_RENEW', 'contracts', contract.id, { newEndDate, newMonthlyRentVnd });
      return saveAndReturn(200, { contract });
    }

    case 'RESIDENT_CHECKOUT': {
      requireRoles(OPS_ROLES);
      const contractId = String(payload.contractId || '');
      const refundVnd = Math.max(0, Number(payload.refundVnd || 0));
      const forfeitVnd = Math.max(0, Number(payload.forfeitVnd || 0));
      const contract = getTable(store, 'contracts').find((c) => c.id === contractId && c.organization_id === ctx.organizationId);
      if (!contract) throw new DomainError('NOT_FOUND', 'Không tìm thấy hợp đồng.', 404);
      contract.status = 'ENDED';
      contract.updated_at = now;
      const room = getTable(store, 'rooms').find((r) => r.id === contract.room_id && r.organization_id === ctx.organizationId);
      if (room) room.occupancy_status = 'AVAILABLE';
      const period = resolvePeriodVN(String(payload.checkoutDate || now));
      if (refundVnd > 0) appendLedger(store, ctx.organizationId, period, 'DEPOSIT_REFUND', -refundVnd, 'contract', contract.id);
      if (forfeitVnd > 0) appendLedger(store, ctx.organizationId, period, 'DEPOSIT_FORFEIT_INCOME', forfeitVnd, 'contract', contract.id);
      appendAudit(store, ctx, 'RESIDENT_CHECKOUT', 'contracts', contract.id, { refundVnd, forfeitVnd });
      return saveAndReturn(200, { contract, refundVnd, forfeitVnd });
    }

    case 'INVOICE_ISSUE': {
      requireRoles(FIN_ROLES);
      const contractId = String(payload.contractId || '');
      const period = String(payload.period || resolvePeriodVN());
      const totalVnd = Number(payload.totalVnd);
      if (!contractId || !Number.isFinite(totalVnd) || totalVnd <= 0) {
        throw new DomainError('INVALID_INPUT', 'Thiếu contractId hoặc số tiền hóa đơn không hợp lệ.', 400);
      }
      if (isPeriodClosed(store, ctx.organizationId, period)) {
        throw new DomainError('PERIOD_CLOSED', `Kỳ kế toán ${period} đã khóa.`, 409);
      }
      const invoice: UnifiedRow = {
        id: crypto.randomUUID(),
        organization_id: ctx.organizationId,
        code: String(payload.code || `INV-${Date.now()}`),
        contract_id: contractId,
        period,
        due_date: String(payload.dueDate || now.slice(0, 10)),
        total_vnd: Math.round(totalVnd),
        discount_vnd: Math.max(0, Math.round(Number(payload.discountVnd || 0))),
        paid_vnd: 0,
        status: 'ISSUED',
        created_at: now,
      };
      getTable(store, 'invoices').push(invoice);
      appendLedger(store, ctx.organizationId, period, 'RENT_RECEIVABLE', Number(invoice.total_vnd), 'invoice', invoice.id);
      appendAudit(store, ctx, 'INVOICE_ISSUE', 'invoices', invoice.id, { period, totalVnd: invoice.total_vnd });
      return saveAndReturn(201, { invoice });
    }

    case 'PAYMENT_POST': {
      requireRoles(FIN_ROLES);
      const invoiceId = String(payload.invoiceId || '');
      const amountVnd = Number(payload.amountVnd);
      const invoice = getTable(store, 'invoices').find((i) => i.id === invoiceId && i.organization_id === ctx.organizationId);
      if (!invoice) throw new DomainError('NOT_FOUND', 'Không tìm thấy hóa đơn.', 404);
      if (!Number.isFinite(amountVnd) || amountVnd <= 0) {
        throw new DomainError('INVALID_AMOUNT', 'Số tiền thanh toán phải lớn hơn 0.', 400);
      }
      const period = String(invoice.period || resolvePeriodVN());
      if (isPeriodClosed(store, ctx.organizationId, period)) {
        throw new DomainError('PERIOD_CLOSED', `Kỳ kế toán ${period} đã khóa.`, 409);
      }
      const payment: UnifiedRow = {
        id: crypto.randomUUID(),
        organization_id: ctx.organizationId,
        invoice_id: invoice.id,
        amount_vnd: Math.round(amountVnd),
        provider: String(payload.provider || 'BANK_TRANSFER').toUpperCase(),
        provider_reference: payload.providerReference ? String(payload.providerReference) : null,
        status: 'POSTED',
        period,
        created_at: now,
      };
      getTable(store, 'payments').push(payment);
      invoice.paid_vnd = Number(invoice.paid_vnd || 0) + Number(payment.amount_vnd || 0);
      invoice.status = Number(invoice.paid_vnd) >= Number(invoice.total_vnd) ? 'PAID' : 'PARTIALLY_PAID';
      appendLedger(store, ctx.organizationId, period, 'CASH_RECEIPT', Number(payment.amount_vnd || 0), 'payment', payment.id);
      appendAudit(store, ctx, 'PAYMENT_POST', 'payments', payment.id, { invoiceId: invoice.id, amountVnd: payment.amount_vnd });
      return saveAndReturn(201, { payment, invoice });
    }

    case 'PAYMENT_REVERSE': {
      requireRoles([...ADMIN_ROLES, 'accountant']);
      const paymentId = String(payload.paymentId || '');
      const reason = String(payload.reason || '').trim();
      if (!reason) throw new DomainError('REASON_REQUIRED', 'Bắt buộc nhập lý do đảo bút toán.', 400);
      const payment = getTable(store, 'payments').find((p) => p.id === paymentId && p.organization_id === ctx.organizationId);
      if (!payment) throw new DomainError('NOT_FOUND', 'Không tìm thấy giao dịch thanh toán.', 404);
      if (payment.status === 'REVERSED') throw new DomainError('ALREADY_REVERSED', 'Giao dịch đã được đảo trước đó.', 409);
      const period = String(payment.period || resolvePeriodVN());
      if (isPeriodClosed(store, ctx.organizationId, period)) {
        throw new DomainError('PERIOD_CLOSED', `Kỳ kế toán ${period} đã khóa.`, 409);
      }
      payment.status = 'REVERSED';
      payment.reversed_reason = reason;
      const invoice = getTable(store, 'invoices').find((i) => i.id === payment.invoice_id);
      if (invoice) {
        invoice.paid_vnd = Math.max(0, Number(invoice.paid_vnd || 0) - Number(payment.amount_vnd || 0));
        invoice.status = Number(invoice.paid_vnd) === 0 ? 'ISSUED' : 'PARTIALLY_PAID';
      }
      appendLedger(store, ctx.organizationId, period, 'PAYMENT_REVERSAL', -Number(payment.amount_vnd || 0), 'payment', payment.id);
      appendAudit(store, ctx, 'PAYMENT_REVERSE', 'payments', payment.id, { reason });
      return saveAndReturn(200, { payment });
    }

    case 'PERIOD_CLOSE': {
      requireRoles(FIN_ROLES);
      const period = String(payload.period || resolvePeriodVN());
      if (!/^\d{4}-\d{2}$/.test(period)) {
        throw new DomainError('INVALID_PERIOD', 'Định dạng kỳ kế toán phải là YYYY-MM.', 400);
      }
      store.closedPeriods.add(periodLockKey(ctx.organizationId, period));
      appendAudit(store, ctx, 'PERIOD_CLOSE', 'accounting_periods', period, { period });
      return saveAndReturn(200, { period, status: 'CLOSED', lockedAt: now });
    }

    case 'OWNER_SETTLEMENT': {
      requireRoles(FIN_ROLES);
      const ownerUserId = String(payload.ownerUserId || '');
      const buildingId = String(payload.buildingId || '');
      const period = String(payload.period || resolvePeriodVN());
      const gross = Math.max(0, Number(payload.grossRentCollectedVnd || 0));
      const opex = Math.max(0, Number(payload.operatingExpenseVnd || 0));
      const feePct = Math.max(0, Math.min(100, Number(payload.managementFeePercent || 0)));
      if (!ownerUserId || !buildingId) {
        throw new DomainError('INVALID_INPUT', 'Thiếu ownerUserId hoặc buildingId.', 400);
      }
      const mgmtFeeVnd = Math.round((gross * feePct) / 100);
      const netPayableVnd = gross - opex - mgmtFeeVnd;
      const settlement: UnifiedRow = {
        id: crypto.randomUUID(),
        organization_id: ctx.organizationId,
        owner_user_id: ownerUserId,
        building_id: buildingId,
        period,
        gross_rent_collected_vnd: gross,
        operating_expense_vnd: opex,
        management_fee_vnd: mgmtFeeVnd,
        net_payable_vnd: netPayableVnd,
        status: 'APPROVED',
        created_at: now,
      };
      getTable(store, 'owner_settlements').push(settlement);
      appendAudit(store, ctx, 'OWNER_SETTLEMENT', 'owner_settlements', settlement.id, { netPayableVnd });
      return saveAndReturn(201, { settlement });
    }

    case 'BROKER_COMMISSION': {
      requireRoles(FIN_ROLES);
      const brokerUserId = String(payload.brokerUserId || '');
      const contractId = String(payload.contractId || '');
      const amountVnd = Number(payload.amountVnd);
      if (!brokerUserId || !contractId || !Number.isFinite(amountVnd) || amountVnd <= 0) {
        throw new DomainError('INVALID_INPUT', 'Thông tin hoa hồng môi giới không hợp lệ.', 400);
      }
      if (brokerUserId === ctx.userId) {
        throw new DomainError('SELF_APPROVAL_FORBIDDEN', 'Nghiêm cấm tự duyệt hoa hồng cho chính mình.', 403);
      }
      const commission: UnifiedRow = {
        id: crypto.randomUUID(),
        organization_id: ctx.organizationId,
        contract_id: contractId,
        broker_user_id: brokerUserId,
        amount_vnd: Math.round(amountVnd),
        policy_ref: String(payload.policyRef || 'STANDARD'),
        approved_by: ctx.userId,
        status: 'APPROVED',
        created_at: now,
      };
      getTable(store, 'broker_commissions').push(commission);
      appendAudit(store, ctx, 'BROKER_COMMISSION', 'broker_commissions', commission.id, { brokerUserId, amountVnd });
      return saveAndReturn(201, { commission });
    }

    case 'MINIMART_ORDER': {
      requireRoles([...OPS_ROLES, 'sales_staff', 'tenant']);
      const items = Array.isArray(payload.items) ? (payload.items as Array<{ productId: string; qty: number }>) : [];
      if (items.length === 0) throw new DomainError('EMPTY_ORDER', 'Đơn hàng phải có ít nhất 1 sản phẩm.', 400);
      const products = getTable(store, 'minimart_products');
      let totalVnd = 0;
      const lineItems: Array<{ productId: string; qty: number; unitPriceVnd: number }> = [];
      for (const item of items) {
        const prod = products.find((p) => p.id === item.productId && p.organization_id === ctx.organizationId);
        const qty = Math.floor(Number(item.qty || 0));
        if (!prod || qty <= 0) throw new DomainError('INVALID_PRODUCT', 'Sản phẩm hoặc số lượng không hợp lệ.', 400);
        if (Number(prod.stock_qty || 0) < qty) {
          throw new DomainError('OUT_OF_STOCK', `Không đủ tồn kho cho sản phẩm ${String(prod.name)}.`, 409);
        }
        prod.stock_qty = Number(prod.stock_qty || 0) - qty;
        const unitPrice = Number(prod.sale_price_vnd || 0);
        totalVnd += unitPrice * qty;
        lineItems.push({ productId: prod.id, qty, unitPriceVnd: unitPrice });
      }
      const order: UnifiedRow = {
        id: crypto.randomUUID(),
        organization_id: ctx.organizationId,
        order_code: String(payload.orderCode || `MM-${Date.now()}`),
        items: lineItems,
        total_vnd: totalVnd,
        status: 'FULFILLED',
        created_at: now,
      };
      getTable(store, 'minimart_orders').push(order);
      appendAudit(store, ctx, 'MINIMART_ORDER', 'minimart_orders', order.id, { totalVnd });
      return saveAndReturn(201, { order });
    }

    case 'PAYOS_STATUS': {
      requireRoles(FIN_ROLES);
      const orderCode = String(payload.orderCode || '');
      const sim = store.simulatedPayOSIntents.get(`${ctx.organizationId}::${orderCode}`);
      return {
        status: 200,
        data: sim
          ? { ...sim, source: 'SIMULATED_LEDGER' }
          : { orderCode, status: 'NOT_FOUND', simulated: true, mode: process.env.PAYMENT_MODE || 'DISABLED' },
      };
    }

    case 'PAYOS_CANCEL': {
      requireRoles(FIN_ROLES);
      const orderCode = String(payload.orderCode || '');
      if (!orderCode) throw new DomainError('INVALID_INPUT', 'Thiếu orderCode.', 400);
      const sim = store.simulatedPayOSIntents.get(`${ctx.organizationId}::${orderCode}`);
      if (sim && sim.status !== 'PAID' && sim.status !== 'REFUNDED') {
        sim.status = 'CANCELLED';
        sim.updatedAt = now;
      }
      appendAudit(store, ctx, 'PAYOS_CANCEL', 'payments', orderCode, { reason: payload.reason || 'cancelled' });
      return saveAndReturn(200, { orderCode, status: sim ? sim.status : 'CANCELLED', simulated: true });
    }

    case 'EMAIL_DISPATCH': {
      requireRoles([...ADMIN_ROLES, ...OPS_ROLES]);
      const recipient = String(payload.to || '').trim();
      const templateCode = String(payload.templateCode || 'OPS_ALERT').toUpperCase();
      if (!recipient || !recipient.includes('@')) {
        throw new DomainError('INVALID_RECIPIENT', 'Email người nhận không hợp lệ.', 400);
      }
      const row: UnifiedRow = {
        id: crypto.randomUUID(),
        organization_id: ctx.organizationId,
        recipient,
        template_code: templateCode,
        status: process.env.RESEND_API_KEY ? 'QUEUED' : 'SIMULATED_NO_SMTP',
        created_at: now,
      };
      getTable(store, 'notification_outbox').push(row);
      appendAudit(store, ctx, 'EMAIL_DISPATCH', 'notification_outbox', row.id, { templateCode });
      return saveAndReturn(202, { outbox: row });
    }

    case 'CONNECT_RETRY_DLQ': {
      requireRoles(ADMIN_ROLES);
      const eventId = String(payload.eventId || '');
      const dlq = store.connectDlq.find((d) => d.id === eventId && d.organization_id === ctx.organizationId);
      if (!dlq) throw new DomainError('NOT_FOUND', 'Không tìm thấy sự kiện DLQ.', 404);
      dlq.status = 'RETRY_QUEUED';
      dlq.attempts += 1;
      appendAudit(store, ctx, 'CONNECT_RETRY_DLQ', 'connect_dlq', dlq.id, { attempts: dlq.attempts });
      return saveAndReturn(200, { event: dlq });
    }

    case 'RESERVATION_CREATE': {
      requireRoles(OPS_ROLES);
      const roomId = String(payload.roomId || '').trim();
      const prospectName = String(payload.prospectName || '').trim();
      const checkInDate = String(payload.checkInDate || payload.moveInTargetDate || '').trim();
      const checkOutDate = String(payload.checkOutDate || payload.expiresAt || '').trim();
      if (!roomId || !prospectName || !checkInDate || !checkOutDate) {
        throw new DomainError('INVALID_INPUT', 'Thiếu roomId, tên khách hoặc khoảng ngày giữ chỗ.', 400);
      }
      const reservations = getTable(store, 'reservations');
      const overlap = reservations.find(
        (r) =>
          !r.deleted_at &&
          r.organization_id === ctx.organizationId &&
          r.room_id === roomId &&
          (r.status === 'ACTIVE' || r.status === 'CONFIRMED') &&
          dateRangesOverlap(String(r.check_in_date), String(r.check_out_date), checkInDate, checkOutDate)
      );
      if (overlap) {
        throw new DomainError(
          'RESERVATION_OVERLAP',
          'Phòng đã được giữ chỗ trong khoảng thời gian bị trùng (double-booking blocked).',
          409
        );
      }
      const row: UnifiedRow = {
        id: crypto.randomUUID(),
        organization_id: ctx.organizationId,
        room_id: roomId,
        prospect_name: prospectName,
        check_in_date: checkInDate,
        check_out_date: checkOutDate,
        move_in_target_date: checkInDate,
        expires_at: checkOutDate,
        status: 'ACTIVE',
        created_at: now,
      };
      reservations.push(row);
      appendAudit(store, ctx, 'RESERVATION_CREATE', 'reservations', row.id, { roomId, checkInDate, checkOutDate });
      return saveAndReturn(201, { reservation: row });
    }

    case 'CONTRACT_SIGN': {
      requireRoles([...OPS_ROLES, ...FIN_ROLES, 'tenant', 'property_owner']);
      const contractId = String(payload.contractId || '');
      const contract = getTable(store, 'contracts').find((c) => c.id === contractId && c.organization_id === ctx.organizationId);
      if (!contract) throw new DomainError('NOT_FOUND', 'Không tìm thấy hợp đồng.', 404);
      const evidenceHash = computeCanonicalHash({
        contractId: contract.id,
        signerUserId: ctx.userId,
        signerRole: ctx.role,
        signedAt: now,
        monthlyRentVnd: contract.monthly_rent_vnd,
      });
      const sig: UnifiedRow = {
        id: crypto.randomUUID(),
        organization_id: ctx.organizationId,
        contract_id: contract.id,
        signer_user_id: ctx.userId,
        signer_name: String(payload.signerName || ctx.email || 'Signer'),
        signer_role: ctx.role,
        method: String(payload.method || 'AUTHENTICATED_CONSENT'),
        evidence_hash: evidenceHash,
        signed_at: now,
        created_at: now,
      };
      getTable(store, 'contract_signatures').push(sig);
      appendAudit(store, ctx, 'CONTRACT_SIGN', 'contract_signatures', sig.id, { contractId: contract.id, evidenceHash });
      return saveAndReturn(201, { signature: sig });
    }

    case 'PAYMENT_HISTORY': {
      requireRoles([...FIN_ROLES, 'tenant', 'property_owner']);
      const limit = Math.min(Math.max(1, Number(payload.limit || 25)), 100);
      const invoiceFilter = payload.invoiceId ? String(payload.invoiceId) : null;
      let rows = getTable(store, 'payments').filter((p) => p.organization_id === ctx.organizationId);
      if (invoiceFilter) rows = rows.filter((p) => p.invoice_id === invoiceFilter);
      return { status: 200, data: { items: rows.slice(0, limit), total: rows.length } };
    }

    case 'EMAIL_TEMPLATE_PREVIEW': {
      requireRoles([...OPS_ROLES, ...FIN_ROLES]);
      const code = String(payload.templateCode || 'INVOICE_ISSUED').toUpperCase();
      const tpl = EMAIL_PREVIEW_LOCALES[code];
      if (!tpl) {
        throw new DomainError('INVALID_TEMPLATE', 'Mã mẫu email không hợp lệ.', 400);
      }
      const langRaw = String(payload.language || 'vi');
      const lang = tpl.subject[langRaw] ? langRaw : 'vi';
      const vars = (payload.vars as Record<string, unknown>) || {};
      const interpolate = (text: string) =>
        text.replace(/\{\{(\w+)\}\}/g, (_, k) => String(vars[k] ?? `{{${k}}}`));
      return {
        status: 200,
        data: {
          templateCode: code,
          language: lang,
          subject: interpolate(tpl.subject[lang]),
          body: interpolate(tpl.body[lang]),
        },
      };
    }
  }
}
