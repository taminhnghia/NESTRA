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
  rawQuestion: string,
  lang: 'vi' | 'en' = 'vi'
): OperatorAIAnswer {
  const tr = (vi: string, en: string) => (lang === 'en' ? en : vi);
  const q = rawQuestion.toLowerCase();
  const allowedOrgs = new Set(
    getAccessibleOrganizationIds(
      actor,
      state.organizations.map((o) => o.id)
    )
  );
  const safetyNote = tr(
    'Chế độ đọc tham khảo — trợ lý không tự chuyển tiền, duyệt hợp đồng, đổi giá hay điều khiển thiết bị.',
    'Read-only advisory mode — the assistant never transfers funds, approves contracts, edits prices, or controls devices.'
  );

  if (q.includes('chủ nhà') || q.includes('phải trả') || q.includes('owner') || q.includes('owe')) {
    const ownerPayables = (state.payables || []).filter(
      (p) => allowedOrgs.has(p.organizationId) && p.categoryCode === 'AP001' && p.paymentStatus !== 'PAID'
    );
    const total = ownerPayables.reduce((s, p) => s + p.outstandingAmount, 0);
    return {
      question: rawQuestion,
      answer: tr(
        `Hiện có ${ownerPayables.length} khoản tiền thuê đầu vào chưa thanh toán cho chủ sở hữu với tổng số tiền ${fmt(total)}.`,
        `There are currently ${ownerPayables.length} unpaid master lease payables owed to owners totaling ${fmt(total)}.`
      ),
      sourceLabel: tr('Sổ công nợ phải trả (thuê gốc)', 'Accounts Payable Service (Master Lease)'),
      linkPath: '/host/payables',
      metrics: [
        { label: tr('Số khoản chưa trả', 'Unpaid items'), value: String(ownerPayables.length) },
        { label: tr('Tổng cần trả', 'Total payable'), value: fmt(total) },
      ],
      safetyNote,
    };
  }

  if (q.includes('lỗ') || q.includes('hòa vốn') || q.includes('losing') || q.includes('loss') || q.includes('break')) {
    const blds = state.buildings.filter((b) => allowedOrgs.has(b.organizationId));
    const reports = blds.map((b) => computePropertyProfitability(state, b.id)).filter((x): x is NonNullable<typeof x> => Boolean(x));
    const loss = reports.filter((r) => r.isLossMaking);
    return {
      question: rawQuestion,
      answer:
        loss.length > 0
          ? tr(
              `Phát hiện ${loss.length} tòa nhà đang lỗ vận hành: ${loss.map((l) => `${l.buildingName} (${fmt(l.operatingResult)})`).join(', ')}.`,
              `Found ${loss.length} building(s) with an operating loss: ${loss.map((l) => `${l.buildingName} (${fmt(l.operatingResult)})`).join(', ')}.`
            )
          : tr(
              'Chưa có tòa nhà nào trong phạm vi quyền đang bị lỗ vận hành trên dữ liệu hóa đơn và công nợ hiện tại.',
              'No buildings in your accessible scope are currently running an operating loss based on existing invoices and payables.'
            ),
      sourceLabel: tr('Phân tích lãi/lỗ tòa nhà', 'Property Profitability Engine'),
      linkPath: '/host/reports',
      metrics: reports.slice(0, 4).map((r) => ({
        label: r.buildingName,
        value: `${fmt(r.operatingResult)} · ${tr('HV', 'BE')}: ${r.breakEvenOccupancyPercent ?? '—'}%`,
      })),
      safetyNote,
    };
  }

  if (q.includes('cọc') || q.includes('deposit')) {
    const ds = computeDepositSummary(state, actor.organizationIds[0]);
    return {
      question: rawQuestion,
      answer: tr(
        `Tiền cọc được tách riêng khỏi doanh thu: đã giao chủ sở hữu ${fmt(ds.depositsPaid)}, đang giữ của khách thuê ${fmt(ds.depositsReceived)}.`,
        `Security deposits are tracked separately from revenue: ${fmt(ds.depositsPaid)} paid to owners and ${fmt(ds.depositsReceived)} held from tenants.`
      ),
      sourceLabel: tr('Sổ theo dõi tiền cọc', 'Deposit Ledger'),
      linkPath: '/host/finance',
      metrics: [
        { label: tr('Cọc đã giao chủ sở hữu', 'Deposits paid to owners'), value: fmt(ds.depositsPaid) },
        { label: tr('Cọc đang giữ khách thuê', 'Deposits held from tenants'), value: fmt(ds.depositsReceived) },
        { label: tr('Chênh lệch ròng', 'Net deposit float'), value: fmt(ds.netDepositFloat) },
      ],
      safetyNote,
    };
  }

  if (q.includes('hoa hồng') || q.includes('môi giới') || q.includes('commission') || q.includes('broker')) {
    const comms = (state.commissionSnapshots || []).filter((c) => allowedOrgs.has(c.organizationId));
    const payable = comms.filter((c) => c.status !== 'PAID' && c.status !== 'REVERSED' && c.status !== 'CANCELLED');
    const owed = payable.reduce((s, c) => s + c.outstandingAmount, 0);
    return {
      question: rawQuestion,
      answer: tr(
        `Tổng hoa hồng môi giới còn phải trả là ${fmt(owed)} (${payable.length} bản ghi trên tổng ${comms.length} hoa hồng).`,
        `Total outstanding broker commissions: ${fmt(owed)} (${payable.length} unsettled out of ${comms.length} total records).`
      ),
      sourceLabel: tr('Hệ thống đối soát hoa hồng', 'Commission Settlement Engine'),
      linkPath: '/host/brokers',
      metrics: [
        { label: tr('Hoa hồng còn nợ', 'Outstanding commission'), value: fmt(owed) },
        { label: tr('Số bản ghi chưa tất toán', 'Unsettled records'), value: String(payable.length) },
      ],
      safetyNote,
    };
  }

  if (q.includes('hết hạn') || q.includes('master lease') || q.includes('expir')) {
    const expiring = (state.masterLeases || []).filter(
      (m) => allowedOrgs.has(m.organizationId) && m.status === 'EXPIRING_SOON'
    );
    return {
      question: rawQuestion,
      answer: tr(
        `Có ${expiring.length} hợp đồng thuê đầu vào ở trạng thái sắp hết hạn cần ưu tiên rà soát gia hạn hoặc bàn giao.`,
        `There are ${expiring.length} expiring master lease(s) that should be reviewed for renewal or handover.`
      ),
      sourceLabel: tr('Quản lý hợp đồng thuê gốc', 'Master Lease Service'),
      linkPath: '/host/master-leases',
      metrics: expiring.slice(0, 4).map((m) => ({
        label: m.contractCode,
        value: tr(`Hết hạn ${m.endDate}`, `Expires ${m.endDate}`),
      })),
      safetyNote,
    };
  }

  if (q.includes('tiền mặt') || q.includes('dòng tiền') || q.includes('30 ngày') || q.includes('cash') || q.includes('30 day')) {
    const fc = forecastCashFlow(state, 30, 'BASE', { organizationId: actor.organizationIds[0] });
    return {
      question: rawQuestion,
      answer: fc.hasNegativeCashAlert
        ? tr(
            `CẢNH BÁO: Dự báo dòng tiền 30 ngày tới (kịch bản cơ sở) bị âm ${fmt(fc.projectedClosingCash)}.`,
            `ALERT: Projected 30-day closing cash balance (base scenario) is negative at ${fmt(fc.projectedClosingCash)}.`
          )
        : tr(
            `Dự báo dòng tiền 30 ngày tới (kịch bản cơ sở) dương ${fmt(fc.projectedClosingCash)}.`,
            `Projected 30-day closing cash balance (base scenario) is positive at ${fmt(fc.projectedClosingCash)}.`
          ),
      sourceLabel: tr('Dự báo dòng tiền (kịch bản cơ sở)', 'Cash Flow Forecast Engine (Base Scenario)'),
      linkPath: '/host/finance',
      metrics: [
        { label: tr('Thu dự kiến 30 ngày', 'Expected inflows (30d)'), value: fmt(fc.expectedInflows) },
        { label: tr('Chi dự kiến 30 ngày', 'Expected outflows (30d)'), value: fmt(fc.expectedOutflows) },
        { label: tr('Số dư cuối kỳ dự báo', 'Projected closing cash'), value: fmt(fc.projectedClosingCash) },
      ],
      safetyNote,
    };
  }

  if (q.includes('trống') || q.includes('vacant') || q.includes('available')) {
    const vacant = state.rooms.filter((r) => allowedOrgs.has(r.organizationId) && r.status === 'AVAILABLE');
    return {
      question: rawQuestion,
      answer: tr(
        `Hiện có ${vacant.length} phòng trống thuộc phạm vi quyền quản lý của bạn.`,
        `There are currently ${vacant.length} available room(s) in your management scope.`
      ),
      sourceLabel: tr('Kho phòng', 'Room Inventory'),
      linkPath: '/host',
      metrics: vacant.slice(0, 4).map((r) => ({ label: r.code, value: fmt(r.baseRent) })),
      safetyNote,
    };
  }

  return {
    question: rawQuestion,
    answer: tr(
      'Hãy hỏi về: tiền phải trả chủ nhà, tòa nhà đang lỗ, hợp đồng thuê gốc sắp hết hạn, tiền cọc đang giữ/đã giao, nợ hoa hồng môi giới, phòng trống hoặc dự báo dòng tiền 30 ngày.',
      'Try asking about: owner payables, loss-making buildings, expiring master leases, security deposits held/paid, unpaid broker commissions, vacant rooms, or 30-day cash flow.'
    ),
    sourceLabel: tr('Trợ lý vận hành NESTRA (bản mẫu)', 'NESTRA Operator Assistant (Demo)'),
    linkPath: '/host',
    metrics: [],
    safetyNote,
  };
}
