import type { UnifiedDatabaseState } from '../types/domain';
import { computeDepositSummary, computePropertyProfitability, PAYABLE_CATEGORY_LABELS } from './financeService';

export interface ReportDefinition {
  code: string; // R01..R26
  title: string;
  group: 'OWNER' | 'FINANCE' | 'BROKER' | 'INVESTMENT';
  description: string;
}

export const REPORT_CATALOG: ReportDefinition[] = [
  { code: 'R01', title: 'Owner Portfolio', group: 'OWNER', description: 'Tổng hợp bất động sản theo chủ sở hữu' },
  { code: 'R02', title: 'Master Lease Summary', group: 'OWNER', description: 'Danh mục hợp đồng thuê đầu vào' },
  { code: 'R03', title: 'Master Lease Expiration', group: 'OWNER', description: 'Cảnh báo Master Lease sắp hết hạn' },
  { code: 'R04', title: 'Sublease Summary', group: 'OWNER', description: 'Hợp đồng cho thuê lại & liên kết Master Lease' },
  { code: 'R05', title: 'Owner Settlement', group: 'OWNER', description: 'Bảng đối soát chủ sở hữu đã/chưa duyệt' },
  { code: 'R06', title: 'Rental Revenue', group: 'FINANCE', description: 'Doanh thu thuê phòng (loại trừ cọc)' },
  { code: 'R07', title: 'Rental Collection', group: 'FINANCE', description: 'Tỷ lệ thực thu theo hóa đơn' },
  { code: 'R08', title: 'Accounts Receivable', group: 'FINANCE', description: 'Công nợ phải thu khách thuê' },
  { code: 'R09', title: 'Accounts Payable', group: 'FINANCE', description: 'Công nợ phải trả chủ nhà, NCC & môi giới' },
  { code: 'R10', title: 'Recurring Expenses', group: 'FINANCE', description: 'Chi phí định kỳ theo chu kỳ' },
  { code: 'R11', title: 'Cash Flow Forecast', group: 'FINANCE', description: 'Dự báo dòng tiền 30/60/90 ngày' },
  { code: 'R12', title: 'Deposit Paid', group: 'FINANCE', description: 'Tiền cọc đã giao chủ sở hữu' },
  { code: 'R13', title: 'Deposit Received', group: 'FINANCE', description: 'Tiền cọc đang giữ của khách thuê' },
  { code: 'R14', title: 'Broker Performance', group: 'BROKER', description: 'Hiệu suất môi giới & số hợp đồng' },
  { code: 'R15', title: 'Broker Commission', group: 'BROKER', description: 'Tổng hợp hoa hồng theo trạng thái' },
  { code: 'R16', title: 'Commission Settlement', group: 'BROKER', description: 'Lịch sử thanh toán hoa hồng' },
  { code: 'R17', title: 'Lead Conversion', group: 'BROKER', description: 'Phễu chuyển đổi khách hàng CRM' },
  { code: 'R18', title: 'Viewing Performance', group: 'BROKER', description: 'Hiệu quả dẫn khách xem phòng' },
  { code: 'R19', title: 'Property P&L', group: 'INVESTMENT', description: 'Lãi/lỗ vận hành từng tòa nhà' },
  { code: 'R20', title: 'Occupancy Analysis', group: 'INVESTMENT', description: 'Tỷ lệ lấp đầy từng tài sản' },
  { code: 'R21', title: 'Vacancy Cost', group: 'INVESTMENT', description: 'Chi phí cơ hội phòng trống' },
  { code: 'R22', title: 'Property ROI', group: 'INVESTMENT', description: 'Tỷ suất hoàn vốn tài sản (khi có CAPEX)' },
  { code: 'R23', title: 'CAPEX', group: 'INVESTMENT', description: 'Tổng vốn đầu tư cải tạo & nội thất' },
  { code: 'R24', title: 'Renovation Budget', group: 'INVESTMENT', description: 'Dự toán so với thực chi cải tạo' },
  { code: 'R25', title: 'Revenue Sharing', group: 'OWNER', description: 'Kết quả phân chia doanh thu' },
  { code: 'R26', title: 'Management Fees', group: 'OWNER', description: 'Phí quản lý bất động sản' },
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
  options?: { organizationId?: string }
): GeneratedReportTable {
  const orgId = options?.organizationId && options.organizationId !== 'all' ? options.organizationId : undefined;
  const def = REPORT_CATALOG.find((r) => r.code === code) || REPORT_CATALOG[0];

  switch (code) {
    case 'R01': {
      const owners = (state.propertyOwners || []).filter((o) => !orgId || o.organizationId === orgId);
      return {
        code,
        title: def.title,
        headers: ['Mã chủ sở hữu', 'Tên', 'Mô hình', 'SĐT', 'Số hợp đồng đầu vào', 'Trạng thái'],
        rows: owners.map((o) => [
          o.ownerCode,
          o.displayName,
          o.cooperationType,
          o.contactPhone,
          (state.masterLeases || []).filter((m) => m.ownerId === o.id).length,
          o.status,
        ]),
      };
    }
    case 'R02':
    case 'R03': {
      const leases = (state.masterLeases || []).filter((m) => !orgId || m.organizationId === orgId);
      return {
        code,
        title: def.title,
        headers: ['Mã HĐ', 'Tòa nhà', 'Giá thuê/tháng', 'Cọc đã giao', 'Bắt đầu', 'Kết thúc', 'Trạng thái'],
        rows: leases.map((m) => [
          m.contractCode,
          state.buildings.find((b) => b.id === m.buildingId)?.name || m.buildingId,
          m.monthlyRent,
          m.depositPaidHeld,
          m.startDate,
          m.endDate,
          m.status,
        ]),
      };
    }
    case 'R09': {
      const payables = (state.payables || []).filter((p) => !orgId || p.organizationId === orgId);
      const totalOut = payables.reduce((s, p) => s + p.outstandingAmount, 0);
      return {
        code,
        title: def.title,
        headers: ['Mã AP', 'Nhà cung cấp', 'Hạng mục', 'Kỳ', 'Hạn', 'Phải trả', 'Còn lại', 'Trạng thái'],
        rows: payables.map((p) => [
          p.payableCode,
          p.supplierName,
          PAYABLE_CATEGORY_LABELS[p.categoryCode],
          p.servicePeriod,
          p.dueDate,
          p.originalAmount,
          p.outstandingAmount,
          p.paymentStatus,
        ]),
        totalNote: `Tổng công nợ còn lại: ${totalOut.toLocaleString('vi-VN')} ₫`,
      };
    }
    case 'R12':
    case 'R13': {
      const ds = computeDepositSummary(state, orgId);
      return {
        code,
        title: def.title,
        headers: ['Chỉ tiêu', 'Số tiền (VND)', 'Ghi chú'],
        rows: [
          ['Tiền cọc đã giao chủ sở hữu (DEPOSIT_PAID)', ds.depositsPaid, 'Tách khỏi chi phí vận hành'],
          ['Tiền cọc đang giữ khách thuê (DEPOSIT_RECEIVED)', ds.depositsReceived, 'Tách khỏi doanh thu'],
          ['Chênh lệch dòng tiền cọc', ds.netDepositFloat, 'Tham khảo quản trị thanh khoản'],
        ],
      };
    }
    case 'R14':
    case 'R15':
    case 'R16': {
      const comms = (state.commissionSnapshots || []).filter((c) => !orgId || c.organizationId === orgId);
      return {
        code,
        title: def.title,
        headers: ['Mã HH', 'Môi giới', 'Loại chính sách', 'Tổng HH', 'Đã trả', 'Còn lại', 'Trạng thái'],
        rows: comms.map((c) => [
          c.commissionCode,
          (state.brokerProfiles || []).find((b) => b.id === c.brokerId)?.displayName || c.brokerId,
          c.policyName,
          c.totalCommission,
          c.paidAmount,
          c.outstandingAmount,
          c.status,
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
          p.breakEvenOccupancyPercent === null ? 'Chưa đủ dữ liệu' : `${p.breakEvenOccupancyPercent}%`,
        ]);
      return {
        code,
        title: def.title,
        headers: ['Tòa nhà', 'Lấp đầy', 'Doanh thu VH', 'Chi phí VH', 'Kết quả VH', 'CAPEX tách riêng', 'Hòa vốn'],
        rows,
        totalNote: 'Tiền cọc hoàn lại được loại trừ hoàn toàn khỏi doanh thu. Chi phí cơ hội không cộng vào chi phí thực tế.',
      };
    }
    case 'R23':
    case 'R24': {
      const projects = (state.renovationProjects || []).filter((r) => !orgId || r.organizationId === orgId);
      return {
        code,
        title: def.title,
        headers: ['Mã dự án', 'Tên dự án', 'Ngân sách', 'Thực chi', 'Tăng thu dự kiến/tháng', 'Trạng thái'],
        rows: projects.map((p) => [
          p.projectCode,
          p.title,
          p.approvedBudget,
          p.actualCost,
          p.expectedMonthlyUplift,
          p.status,
        ]),
      };
    }
    default: {
      const invs = state.invoices.filter((i) => !orgId || i.organizationId === orgId);
      return {
        code,
        title: def.title,
        headers: ['Phòng', 'Tòa nhà', 'Kỳ', 'Tổng hóa đơn', 'Đã thu', 'Trạng thái'],
        rows: invs.slice(0, 50).map((i) => [
          i.roomCode,
          i.buildingName,
          i.period,
          i.totalAmount,
          i.paidAmount,
          i.status,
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
