import type { AppLang } from '../i18n/translations';
import type { UnifiedDatabaseState } from '../types/domain';
import { computeDepositSummary, computePropertyProfitability, PAYABLE_CATEGORY_LABELS } from './financeService';
import {
  getOperatingModelLabel,
  getPayableCategoryLabelLocalized,
  getRoomStatusLabel,
} from '../i18n/labels';

export interface ReportDefinition {
  code: string; // R01..R26
  title: string;
  titleVi: string;
  group: 'OWNER' | 'FINANCE' | 'BROKER' | 'INVESTMENT';
  description: string;
  descriptionEn: string;
}

export const REPORT_CATALOG: ReportDefinition[] = [
  { code: 'R01', title: 'Owner Portfolio', titleVi: 'Danh mục chủ sở hữu', group: 'OWNER', description: 'Tổng hợp bất động sản theo chủ sở hữu', descriptionEn: 'Summary of properties by owner' },
  { code: 'R02', title: 'Master Lease Summary', titleVi: 'Tổng hợp thuê gốc', group: 'OWNER', description: 'Danh mục hợp đồng thuê đầu vào', descriptionEn: 'Active and draft master lease portfolio' },
  { code: 'R03', title: 'Master Lease Expiration', titleVi: 'Hợp đồng gốc sắp hết hạn', group: 'OWNER', description: 'Cảnh báo hợp đồng thuê đầu vào sắp hết hạn', descriptionEn: 'Upcoming master lease expiration alerts' },
  { code: 'R04', title: 'Sublease Summary', titleVi: 'Tổng hợp cho thuê lại', group: 'OWNER', description: 'Hợp đồng cho thuê lại & liên kết thuê gốc', descriptionEn: 'Subleases linked to master leases' },
  { code: 'R05', title: 'Owner Settlement', titleVi: 'Đối soát chủ sở hữu', group: 'OWNER', description: 'Bảng đối soát chủ sở hữu đã/chưa duyệt', descriptionEn: 'Approved and pending owner settlements' },
  { code: 'R06', title: 'Rental Revenue', titleVi: 'Doanh thu thuê phòng', group: 'FINANCE', description: 'Doanh thu thuê phòng (loại trừ cọc)', descriptionEn: 'Rental revenue excluding refundable deposits' },
  { code: 'R07', title: 'Rental Collection', titleVi: 'Tỷ lệ thực thu', group: 'FINANCE', description: 'Tỷ lệ thực thu theo hóa đơn', descriptionEn: 'Collection rate by invoice' },
  { code: 'R08', title: 'Accounts Receivable', titleVi: 'Công nợ phải thu', group: 'FINANCE', description: 'Công nợ phải thu khách thuê', descriptionEn: 'Outstanding tenant receivables' },
  { code: 'R09', title: 'Accounts Payable', titleVi: 'Công nợ phải trả', group: 'FINANCE', description: 'Công nợ phải trả chủ nhà, NCC & môi giới', descriptionEn: 'Payables to owners, vendors & brokers' },
  { code: 'R10', title: 'Recurring Expenses', titleVi: 'Chi phí định kỳ', group: 'FINANCE', description: 'Chi phí định kỳ theo chu kỳ', descriptionEn: 'Recurring expenses by billing cycle' },
  { code: 'R11', title: 'Cash Flow Forecast', titleVi: 'Dự báo dòng tiền', group: 'FINANCE', description: 'Dự báo dòng tiền 30/60/90 ngày', descriptionEn: '30/60/90-day cash flow projection' },
  { code: 'R12', title: 'Deposit Paid', titleVi: 'Cọc đã giao chủ nhà', group: 'FINANCE', description: 'Tiền cọc đã giao chủ sở hữu', descriptionEn: 'Security deposits paid to owners' },
  { code: 'R13', title: 'Deposit Received', titleVi: 'Cọc đang giữ của khách', group: 'FINANCE', description: 'Tiền cọc đang giữ của khách thuê', descriptionEn: 'Security deposits held from tenants' },
  { code: 'R14', title: 'Broker Performance', titleVi: 'Hiệu suất môi giới', group: 'BROKER', description: 'Hiệu suất môi giới & số hợp đồng', descriptionEn: 'Broker performance and closed leases' },
  { code: 'R15', title: 'Broker Commission', titleVi: 'Tổng hợp hoa hồng', group: 'BROKER', description: 'Tổng hợp hoa hồng theo trạng thái', descriptionEn: 'Commission summary by status' },
  { code: 'R16', title: 'Commission Settlement', titleVi: 'Thanh toán hoa hồng', group: 'BROKER', description: 'Lịch sử thanh toán hoa hồng', descriptionEn: 'Commission payout history' },
  { code: 'R17', title: 'Lead Conversion', titleVi: 'Chuyển đổi khách hàng', group: 'BROKER', description: 'Phễu chuyển đổi khách hàng tiềm năng', descriptionEn: 'Lead conversion funnel' },
  { code: 'R18', title: 'Viewing Performance', titleVi: 'Hiệu quả dẫn khách', group: 'BROKER', description: 'Hiệu quả dẫn khách xem phòng', descriptionEn: 'Property viewing conversion' },
  { code: 'R19', title: 'Property P&L', titleVi: 'Lãi/lỗ vận hành tòa nhà', group: 'INVESTMENT', description: 'Lãi/lỗ vận hành từng tòa nhà', descriptionEn: 'Operating profit & loss by building' },
  { code: 'R20', title: 'Occupancy Analysis', titleVi: 'Phân tích tỷ lệ lấp đầy', group: 'INVESTMENT', description: 'Tỷ lệ lấp đầy từng tài sản', descriptionEn: 'Occupancy rate by property' },
  { code: 'R21', title: 'Vacancy Cost', titleVi: 'Chi phí cơ hội phòng trống', group: 'INVESTMENT', description: 'Chi phí cơ hội phòng trống', descriptionEn: 'Vacancy opportunity cost' },
  { code: 'R22', title: 'Property ROI', titleVi: 'Tỷ suất hoàn vốn', group: 'INVESTMENT', description: 'Tỷ suất hoàn vốn tài sản (khi có vốn đầu tư)', descriptionEn: 'Property return on investment (with CAPEX)' },
  { code: 'R23', title: 'CAPEX', titleVi: 'Vốn đầu tư cải tạo', group: 'INVESTMENT', description: 'Tổng vốn đầu tư cải tạo & nội thất', descriptionEn: 'Renovation & furnishing capital expenditure' },
  { code: 'R24', title: 'Renovation Budget', titleVi: 'Ngân sách cải tạo', group: 'INVESTMENT', description: 'Dự toán so với thực chi cải tạo', descriptionEn: 'Renovation budget vs actual spend' },
  { code: 'R25', title: 'Revenue Sharing', titleVi: 'Phân chia doanh thu', group: 'OWNER', description: 'Kết quả phân chia doanh thu', descriptionEn: 'Revenue sharing breakdown' },
  { code: 'R26', title: 'Management Fees', titleVi: 'Phí quản lý tài sản', group: 'OWNER', description: 'Phí quản lý bất động sản', descriptionEn: 'Property management fees' },
];

export interface GeneratedReportTable {
  code: string;
  title: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  totalNote?: string;
}

export function generateReport(
  state: UnifiedDatabaseState,
  code: string,
  options?: { organizationId?: string; lang?: AppLang }
): GeneratedReportTable {
  const orgId = options?.organizationId && options.organizationId !== 'all' ? options.organizationId : undefined;
  const lang: AppLang = options?.lang || 'vi';
  const tr = (vi: string, en: string) => (lang === 'en' ? en : vi);
  const def = REPORT_CATALOG.find((r) => r.code === code) || REPORT_CATALOG[0];
  const title = lang === 'en' ? def.title : def.titleVi;

  switch (code) {
    case 'R01': {
      const owners = (state.propertyOwners || []).filter((o) => !orgId || o.organizationId === orgId);
      return {
        code,
        title,
        headers: [
          tr('Mã chủ sở hữu', 'Owner Code'),
          tr('Tên', 'Name'),
          tr('Mô hình', 'Model'),
          tr('SĐT', 'Phone'),
          tr('Số hợp đồng đầu vào', 'Master Leases'),
          tr('Trạng thái', 'Status'),
        ],
        rows: owners.map((o) => [
          o.ownerCode,
          o.displayName,
          getOperatingModelLabel(o.cooperationType, lang),
          o.contactPhone,
          (state.masterLeases || []).filter((m) => m.ownerId === o.id).length,
          getRoomStatusLabel(o.status, lang),
        ]),
      };
    }
    case 'R02':
    case 'R03': {
      const leases = (state.masterLeases || []).filter((m) => !orgId || m.organizationId === orgId);
      return {
        code,
        title,
        headers: [
          tr('Mã HĐ', 'Contract Code'),
          tr('Tòa nhà', 'Building'),
          tr('Giá thuê/tháng', 'Monthly Rent'),
          tr('Cọc đã giao', 'Deposit Paid'),
          tr('Bắt đầu', 'Start Date'),
          tr('Kết thúc', 'End Date'),
          tr('Trạng thái', 'Status'),
        ],
        rows: leases.map((m) => [
          m.contractCode,
          state.buildings.find((b) => b.id === m.buildingId)?.name || m.buildingId,
          m.monthlyRent,
          m.depositPaidHeld,
          m.startDate,
          m.endDate,
          getRoomStatusLabel(m.status, lang),
        ]),
      };
    }
    case 'R09': {
      const payables = (state.payables || []).filter((p) => !orgId || p.organizationId === orgId);
      const totalOut = payables.reduce((s, p) => s + p.outstandingAmount, 0);
      return {
        code,
        title,
        headers: [
          tr('Mã công nợ', 'AP Code'),
          tr('Nhà cung cấp', 'Vendor'),
          tr('Hạng mục', 'Category'),
          tr('Kỳ', 'Period'),
          tr('Hạn', 'Due Date'),
          tr('Phải trả', 'Amount'),
          tr('Còn lại', 'Remaining'),
          tr('Trạng thái', 'Status'),
        ],
        rows: payables.map((p) => [
          p.payableCode,
          p.supplierName,
          getPayableCategoryLabelLocalized(p.categoryCode, PAYABLE_CATEGORY_LABELS[p.categoryCode], lang),
          p.servicePeriod,
          p.dueDate,
          p.originalAmount,
          p.outstandingAmount,
          getRoomStatusLabel(p.paymentStatus, lang),
        ]),
        totalNote: tr(
          `Tổng công nợ còn lại: ${totalOut.toLocaleString('vi-VN')} ₫`,
          `Total outstanding payables: ${totalOut.toLocaleString('vi-VN')} ₫`
        ),
      };
    }
    case 'R12':
    case 'R13': {
      const ds = computeDepositSummary(state, orgId);
      return {
        code,
        title,
        headers: [tr('Chỉ tiêu', 'Metric'), tr('Số tiền (VND)', 'Amount (VND)'), tr('Ghi chú', 'Notes')],
        rows: [
          [
            tr('Tiền cọc đã giao chủ sở hữu', 'Security deposits paid to owners'),
            ds.depositsPaid,
            tr('Tách khỏi chi phí vận hành', 'Excluded from operating expenses'),
          ],
          [
            tr('Tiền cọc đang giữ khách thuê', 'Security deposits held from tenants'),
            ds.depositsReceived,
            tr('Tách khỏi doanh thu', 'Excluded from rental revenue'),
          ],
          [
            tr('Chênh lệch dòng tiền cọc', 'Net deposit float'),
            ds.netDepositFloat,
            tr('Tham khảo quản trị thanh khoản', 'Liquidity reference only'),
          ],
        ],
      };
    }
    case 'R14':
    case 'R15':
    case 'R16': {
      const comms = (state.commissionSnapshots || []).filter((c) => !orgId || c.organizationId === orgId);
      return {
        code,
        title,
        headers: [
          tr('Mã HH', 'Code'),
          tr('Môi giới', 'Broker'),
          tr('Loại chính sách', 'Policy'),
          tr('Tổng HH', 'Total'),
          tr('Đã trả', 'Paid'),
          tr('Còn lại', 'Remaining'),
          tr('Trạng thái', 'Status'),
        ],
        rows: comms.map((c) => [
          c.commissionCode,
          (state.brokerProfiles || []).find((b) => b.id === c.brokerId)?.displayName || c.brokerId,
          c.policyName,
          c.totalCommission,
          c.paidAmount,
          c.outstandingAmount,
          getRoomStatusLabel(c.status, lang),
        ]),
      };
    }
    case 'R19':
    case 'R20':
    case 'R21':
    case 'R22': {
      const blds = state.buildings.filter((b) => !orgId || b.organizationId === orgId);
      const rows = blds
        .map((b) => computePropertyProfitability(state, b.id))
        .filter((x): x is NonNullable<typeof x> => Boolean(x))
        .map((p) => [
          p.buildingName,
          `${p.occupiedRooms}/${p.totalRooms} (${p.occupancyRate}%)`,
          p.operatingRevenue,
          p.operatingExpense,
          p.operatingResult,
          p.capexSeparate,
          p.breakEvenOccupancyPercent === null ? tr('Chưa đủ dữ liệu', 'Insufficient data') : `${p.breakEvenOccupancyPercent}%`,
        ]);
      return {
        code,
        title,
        headers: [
          tr('Tòa nhà', 'Building'),
          tr('Lấp đầy', 'Occupancy'),
          tr('Doanh thu VH', 'Operating Revenue'),
          tr('Chi phí VH', 'Operating Expense'),
          tr('Kết quả VH', 'Operating Result'),
          tr('Vốn đầu tư tách riêng', 'Separate CAPEX'),
          tr('Hòa vốn', 'Break-even'),
        ],
        rows,
        totalNote: tr(
          'Tiền cọc hoàn lại được loại trừ hoàn toàn khỏi doanh thu. Chi phí cơ hội không cộng vào chi phí thực tế.',
          'Refundable deposits are strictly excluded from revenue. Opportunity costs are excluded from actual expenses.'
        ),
      };
    }
    case 'R23':
    case 'R24': {
      const projects = (state.renovationProjects || []).filter((r) => !orgId || r.organizationId === orgId);
      return {
        code,
        title,
        headers: [
          tr('Mã dự án', 'Code'),
          tr('Tên dự án', 'Project Name'),
          tr('Ngân sách', 'Budget'),
          tr('Thực chi', 'Actual Cost'),
          tr('Tăng thu dự kiến/tháng', 'Est. Monthly Uplift'),
          tr('Trạng thái', 'Status'),
        ],
        rows: projects.map((p) => [
          p.projectCode,
          p.title,
          p.approvedBudget,
          p.actualCost,
          p.expectedMonthlyUplift,
          getRoomStatusLabel(p.status, lang),
        ]),
      };
    }
    default: {
      const invs = state.invoices.filter((i) => !orgId || i.organizationId === orgId);
      return {
        code,
        title,
        headers: [
          tr('Phòng', 'Room'),
          tr('Tòa nhà', 'Building'),
          tr('Kỳ', 'Period'),
          tr('Tổng hóa đơn', 'Total Billed'),
          tr('Đã thu', 'Collected'),
          tr('Trạng thái', 'Status'),
        ],
        rows: invs.slice(0, 50).map((i) => [
          i.roomCode,
          i.buildingName,
          i.period,
          i.totalAmount,
          i.paidAmount,
          getRoomStatusLabel(i.status, lang),
        ]),
      };
    }
  }
}

export function exportReportCsv(table: GeneratedReportTable): string {
  const esc = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return [
    table.headers.map(esc).join(','),
    ...table.rows.map((row) => row.map(esc).join(',')),
  ].join('\n');
}
