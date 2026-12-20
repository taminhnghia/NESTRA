import type { DemoUser, UnifiedDatabaseState } from '../types/domain';
import { getAccessibleOrganizationIds } from './authService';
import { computeDepositSummary, computePropertyProfitability, forecastCashFlow } from './financeService';

export interface OperatorAIAnswer {
  question: string;
  answer: string;
  sourceLabel: string;
  linkPath: string;
  metrics: Array<{ label: string; value: string }>;
  safetyNote: string;
}

const fmt = (n: number) => `${Math.round(n).toLocaleString('vi-VN')} ₫`;

/**
 * Rule-based Operator AI assistant (DEMO).
 * Reads exclusively from live business services scoped by actor permissions.
 * NEVER guesses numbers, moves money, approves contracts, or toggles locks/cameras.
 */
export function answerOperatorAIQuestion(
  state: UnifiedDatabaseState,
  actor: DemoUser,
  rawQuestion: string
): OperatorAIAnswer {
  const q = rawQuestion.toLowerCase();
  const allowedOrgs = new Set(
    getAccessibleOrganizationIds(
      actor,
      state.organizations.map((o) => o.id)
    )
  );
  const safetyNote = 'Chế độ đọc tham khảo — AI không tự chuyển tiền, duyệt hợp đồng, đổi giá hay điều khiển thiết bị.';

  if (q.includes('chủ nhà') || q.includes('phải trả')) {
    const ownerPayables = (state.payables || []).filter(
      (p) => allowedOrgs.has(p.organizationId) && p.categoryCode === 'AP001' && p.paymentStatus !== 'PAID'
    );
    const total = ownerPayables.reduce((s, p) => s + p.outstandingAmount, 0);
    return {
      question: rawQuestion,
      answer: `Hiện có ${ownerPayables.length} khoản tiền thuê đầu vào (AP001) chưa thanh toán cho chủ sở hữu với tổng số tiền ${fmt(total)}.`,
      sourceLabel: 'Accounts Payable Service (AP001)',
      linkPath: '/host/payables',
      metrics: [
        { label: 'Số khoản AP001 chưa trả', value: String(ownerPayables.length) },
        { label: 'Tổng cần trả', value: fmt(total) },
      ],
      safetyNote,
    };
  }

  if (q.includes('lỗ') || q.includes('hòa vốn')) {
    const blds = state.buildings.filter((b) => allowedOrgs.has(b.organizationId));
    const reports = blds.map((b) => computePropertyProfitability(state, b.id)).filter((x): x is NonNullable<typeof x> => Boolean(x));
    const loss = reports.filter((r) => r.isLossMaking);
    return {
      question: rawQuestion,
      answer:
        loss.length > 0
          ? `Phát hiện ${loss.length} tòa nhà đang lỗ vận hành: ${loss.map((l) => `${l.buildingName} (${fmt(l.operatingResult)})`).join(', ')}.`
          : `Chưa có tòa nhà nào trong phạm vi quyền đang bị lỗ vận hành trên dữ liệu hóa đơn/AP hiện tại.`,
      sourceLabel: 'Property Profitability Engine',
      linkPath: '/host/reports',
      metrics: reports.slice(0, 4).map((r) => ({
        label: r.buildingName,
        value: `${fmt(r.operatingResult)} · HV: ${r.breakEvenOccupancyPercent ?? 'N/A'}%`,
      })),
      safetyNote,
    };
  }

  if (q.includes('cọc')) {
    const ds = computeDepositSummary(state, actor.organizationIds[0]);
    return {
      question: rawQuestion,
      answer: `Tiền cọc được tách riêng khỏi doanh thu: đã giao chủ sở hữu ${fmt(ds.depositsPaid)}, đang giữ của khách thuê ${fmt(ds.depositsReceived)}.`,
      sourceLabel: 'Deposit Ledger (DEPOSIT_PAID / DEPOSIT_RECEIVED)',
      linkPath: '/host/finance',
      metrics: [
        { label: 'Cọc đã giao chủ sở hữu', value: fmt(ds.depositsPaid) },
        { label: 'Cọc đang giữ khách thuê', value: fmt(ds.depositsReceived) },
        { label: 'Chênh lệch ròng', value: fmt(ds.netDepositFloat) },
      ],
      safetyNote,
    };
  }

  if (q.includes('hoa hồng') || q.includes('môi giới')) {
    const comms = (state.commissionSnapshots || []).filter((c) => allowedOrgs.has(c.organizationId));
    const payable = comms.filter((c) => c.status !== 'PAID' && c.status !== 'REVERSED' && c.status !== 'CANCELLED');
    const owed = payable.reduce((s, c) => s + c.outstandingAmount, 0);
    return {
      question: rawQuestion,
      answer: `Tổng hoa hồng môi giới còn phải trả là ${fmt(owed)} (${payable.length} bản ghi trên tổng ${comms.length} hoa hồng).`,
      sourceLabel: 'Commission Settlement Engine',
      linkPath: '/host/brokers',
      metrics: [
        { label: 'Hoa hồng còn nợ', value: fmt(owed) },
        { label: 'Số bản ghi chưa tất toán', value: String(payable.length) },
      ],
      safetyNote,
    };
  }

  if (q.includes('hết hạn') || q.includes('master lease')) {
    const expiring = (state.masterLeases || []).filter(
      (m) => allowedOrgs.has(m.organizationId) && m.status === 'EXPIRING_SOON'
    );
    return {
      question: rawQuestion,
      answer: `Có ${expiring.length} hợp đồng thuê đầu vào (Master Lease) ở trạng thái sắp hết hạn cần ưu tiên rà soát gia hạn hoặc bàn giao.`,
      sourceLabel: 'Master Lease Service',
      linkPath: '/host/master-leases',
      metrics: expiring.slice(0, 4).map((m) => ({ label: m.contractCode, value: `Hết hạn ${m.endDate}` })),
      safetyNote,
    };
  }

  if (q.includes('tiền mặt') || q.includes('dòng tiền') || q.includes('30 ngày')) {
    const fc = forecastCashFlow(state, 30, 'BASE', { organizationId: actor.organizationIds[0] });
    return {
      question: rawQuestion,
      answer: fc.hasNegativeCashAlert
        ? `CẢNH BÁO: Dự báo dòng tiền 30 ngày tới (kịch bản cơ sở) bị âm ${fmt(fc.projectedClosingCash)}.`
        : `Dự báo dòng tiền 30 ngày tới (kịch bản cơ sở) dương ${fmt(fc.projectedClosingCash)}.`,
      sourceLabel: 'Cash Flow Forecast Engine (Base Scenario)',
      linkPath: '/host/finance',
      metrics: [
        { label: 'Thu dự kiến 30 ngày', value: fmt(fc.expectedInflows) },
        { label: 'Chi dự kiến 30 ngày', value: fmt(fc.expectedOutflows) },
        { label: 'Số dư cuối kỳ dự báo', value: fmt(fc.projectedClosingCash) },
      ],
      safetyNote,
    };
  }

  if (q.includes('trống')) {
    const vacant = state.rooms.filter((r) => allowedOrgs.has(r.organizationId) && r.status === 'AVAILABLE');
    return {
      question: rawQuestion,
      answer: `Hiện có ${vacant.length} phòng trống thuộc phạm vi quyền quản lý của bạn.`,
      sourceLabel: 'Room Inventory',
      linkPath: '/host',
      metrics: vacant.slice(0, 4).map((r) => ({ label: r.code, value: fmt(r.baseRent) })),
      safetyNote,
    };
  }

  return {
    question: rawQuestion,
    answer: 'Hãy hỏi về: tiền phải trả chủ nhà, tòa nhà đang lỗ, Master Lease sắp hết hạn, tiền cọc đang giữ/đã giao, nợ hoa hồng môi giới, phòng trống hoặc dự báo dòng tiền 30 ngày.',
    sourceLabel: 'NESTRA Operator AI (Rule-Based Demo)',
    linkPath: '/host',
    metrics: [],
    safetyNote,
  };
}
