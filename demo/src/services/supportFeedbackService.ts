import type {
  BetaFeedbackRecord,
  BetaFeedbackType,
  BetaQaScenario,
  SupportTicketCategory,
  SupportTicketRecord,
  UnifiedDatabaseState,
} from '../types/domain';
import { BRAND } from '../config/brand';

export function createLocalSupportTicket(
  state: UnifiedDatabaseState,
  userId: string,
  input: {
    name: string;
    contactRef: string;
    category: SupportTicketCategory;
    subject: string;
    message: string;
    relatedRoute?: string;
  },
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; ticket: SupportTicketRecord } | { ok: false; error: string } {
  if (!input.subject.trim() || !input.message.trim()) {
    return { ok: false, error: 'Vui lòng nhập tiêu đề và nội dung cần hỗ trợ.' };
  }
  const ticket: SupportTicketRecord = {
    id: `tkt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    userId,
    name: input.name.trim() || 'Người dùng Beta',
    contactRef: input.contactRef.trim() || 'local-demo',
    category: input.category,
    subject: input.subject.trim(),
    message: input.message.trim(),
    relatedRoute: input.relatedRoute,
    status: 'LOCAL_OPEN',
    deliveryMode: 'LOCAL_ONLY_DEMO',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  return {
    ok: true,
    ticket,
    nextState: {
      ...state,
      supportTickets: [ticket, ...(state.supportTickets || [])],
      updatedAt: nowIso,
    },
  };
}

export function createBetaFeedback(
  state: UnifiedDatabaseState,
  userId: string,
  input: {
    type: BetaFeedbackType;
    severity: BetaFeedbackRecord['severity'];
    route: string;
    summary: string;
    detail: string;
    stepsToReproduce?: string;
    deviceSummary?: string;
  },
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; feedback: BetaFeedbackRecord } | { ok: false; error: string } {
  if (!input.summary.trim() || !input.detail.trim()) {
    return { ok: false, error: 'Vui lòng nhập tóm tắt và mô tả chi tiết phản hồi.' };
  }
  const feedback: BetaFeedbackRecord = {
    id: `fb-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    userId,
    type: input.type,
    severity: input.severity,
    route: input.route || '/',
    appVersion: BRAND.version,
    summary: input.summary.trim(),
    detail: input.detail.trim(),
    stepsToReproduce: input.stepsToReproduce?.trim(),
    deviceSummary: input.deviceSummary?.trim() || 'Web Browser',
    createdAt: nowIso,
    isDemoLocal: true,
  };
  return {
    ok: true,
    feedback,
    nextState: {
      ...state,
      betaFeedbacks: [feedback, ...(state.betaFeedbacks || [])],
      updatedAt: nowIso,
    },
  };
}

/**
 * Exports beta feedback safely as JSON without secrets or raw contact PII.
 */
export function exportBetaFeedbackJson(feedbacks: BetaFeedbackRecord[]): string {
  const sanitized = feedbacks.map((f) => ({
    id: f.id,
    type: f.type,
    severity: f.severity,
    route: f.route,
    appVersion: f.appVersion,
    summary: f.summary,
    detail: f.detail,
    stepsToReproduce: f.stepsToReproduce || '',
    deviceSummary: f.deviceSummary,
    createdAt: f.createdAt,
  }));
  return JSON.stringify(sanitized, null, 2);
}

function csvEscape(val: string): string {
  const clean = val.replace(/"/g, '""').replace(/\r?\n/g, ' ');
  return `"${clean}"`;
}

export function exportBetaFeedbackCsv(feedbacks: BetaFeedbackRecord[]): string {
  const header = 'id,type,severity,route,appVersion,summary,detail,stepsToReproduce,createdAt';
  const rows = feedbacks.map((f) =>
    [
      csvEscape(f.id),
      csvEscape(f.type),
      csvEscape(f.severity),
      csvEscape(f.route),
      csvEscape(f.appVersion),
      csvEscape(f.summary),
      csvEscape(f.detail),
      csvEscape(f.stepsToReproduce || ''),
      csvEscape(f.createdAt),
    ].join(',')
  );
  return [header, ...rows].join('\n');
}

export const BETA_QA_SCENARIOS: BetaQaScenario[] = [
  { id: 'UAT-01', titleVi: 'Tìm kiếm & lọc phòng cơ bản', titleEn: 'Search & basic room filters', route: '/tim-kiem', status: 'PASSED', noteVi: 'Đã xác minh qua unit test tìm kiếm.', noteEn: 'Verified by search unit tests.', verificationMode: 'AUTOMATED' },
  { id: 'UAT-02', titleVi: 'Tính tổng chi phí thực tế (True Cost)', titleEn: 'True Cost monthly calculator', route: '/tim-kiem', status: 'PASSED', noteVi: 'Đã xác minh phép tính điện/nước/rác/xe.', noteEn: 'Verified electricity/water/parking math.', verificationMode: 'AUTOMATED' },
  { id: 'UAT-03', titleVi: 'Chọn đúng phòng trong tin đa phòng', titleEn: 'Strict multi-room selection', route: '/phong/', status: 'PASSED', noteVi: 'Không tự đổi sang units[0] khi lỗi.', noteEn: 'No silent fallback to units[0].', verificationMode: 'AUTOMATED' },
  { id: 'UAT-04', titleVi: 'Tạo lịch xem nhiều phòng cùng tòa nhà', titleEn: 'Multi-room same-building tour', route: '/hanh-trinh-xem-phong', status: 'PASSED', noteVi: 'Phân biệt distinctStopCount & roomVisitCount.', noteEn: 'Separates distinctStopCount & roomVisitCount.', verificationMode: 'AUTOMATED' },
  { id: 'UAT-05', titleVi: 'Tham quan tòa nhà (BUILDING_VISIT)', titleEn: 'Building-level visit stop', route: '/hanh-trinh-xem-phong', status: 'PASSED', noteVi: 'Không bắt buộc chọn phòng giả.', noteEn: 'Does not force fake room ID.', verificationMode: 'AUTOMATED' },
  { id: 'UAT-06', titleVi: 'Lưu yêu thích đa đối tượng (Universal Favorites)', titleEn: 'Universal favorites save & delta', route: '/da-luu', status: 'PASSED', noteVi: 'Chống trùng lặp, giữ nguyên roomId.', noteEn: 'Duplicate guarded, preserves roomId.', verificationMode: 'AUTOMATED' },
  { id: 'UAT-07', titleVi: 'Khôi phục sao lưu JSON an toàn (Safe Import)', titleEn: 'Safe JSON backup import', route: '/admin', status: 'PASSED', noteVi: 'Từ chối JSON lỗi, schema tương lai & thiếu orgId.', noteEn: 'Rejects corrupt JSON, future schema, missing org.', verificationMode: 'AUTOMATED' },
  { id: 'UAT-08', titleVi: 'Lịch trống phòng & ẩn dữ liệu nhạy cảm', titleEn: 'Privacy-safe availability calendar', route: '/toa-nha/', status: 'PASSED', noteVi: 'Không lộ hợp đồng/tên người thuê cũ.', noteEn: 'Never exposes tenant identity or contract end.', verificationMode: 'AUTOMATED' },
  { id: 'UAT-09', titleVi: 'Thuê linh hoạt (1–3m, 6–12m, học kỳ)', titleEn: 'Flexible rental term comparison', route: '/toa-nha/', status: 'PASSED', noteVi: 'Tính chi phí trung bình tháng & tổng kỳ hạn.', noteEn: 'Computes effective avg & period total.', verificationMode: 'AUTOMATED' },
  { id: 'UAT-10', titleVi: 'Khu vực sinh viên & công nhân', titleEn: 'Student & worker housing hubs', route: '/phong-tro-sinh-vien', status: 'MANUAL_VERIFICATION_REQUIRED', noteVi: 'Cần kiểm tra hiển thị trực tiếp trên trình duyệt di động.', noteEn: 'Needs manual mobile viewport check.', verificationMode: 'MANUAL' },
  { id: 'UAT-11', titleVi: 'Yêu cầu nhà ở doanh nghiệp đa phòng', titleEn: 'Corporate multi-room quotes', route: '/nha-o-doanh-nghiep', status: 'PASSED', noteVi: 'Kiểm tra giới hạn sức chứa & ngân sách.', noteEn: 'Capacity & budget validator verified.', verificationMode: 'AUTOMATED' },
  { id: 'UAT-12', titleVi: 'Chia tiền nhóm (ví dụ 9.850.000đ)', titleEn: 'Group Cost Splitter exact sum', route: '/nhom-tim-nha', status: 'PASSED', noteVi: 'Đã khớp chính xác 9.850.000đ (chia đều & tách xe).', noteEn: 'Exact match 9,850,000 VND (equal & split parking).', verificationMode: 'AUTOMATED' },
  { id: 'UAT-13', titleVi: 'Bình chọn nhóm không tự động đặt phòng', titleEn: 'Group voting never auto-books', route: '/nhom-tim-nha', status: 'PASSED', noteVi: 'Chỉ ghi nhận lựa chọn thành viên.', noteEn: 'Only records member votes.', verificationMode: 'AUTOMATED' },
  { id: 'UAT-14', titleVi: 'Trung tâm quyết định (Decision Center)', titleEn: 'Decision Center weighted scoring', route: '/quyet-dinh-thue', status: 'PASSED', noteVi: 'Tùy chỉnh trọng số & giải thích rõ ràng.', noteEn: 'Editable weights with transparent reasons.', verificationMode: 'AUTOMATED' },
  { id: 'UAT-15', titleVi: 'Tạo hàng loạt 40 phòng (5 tầng × 8 phòng)', titleEn: 'Bulk 40-room generator & CSV', route: '/host', status: 'PASSED', noteVi: 'Chặn trùng mã & kiểm tra CSV hợp lệ.', noteEn: 'Duplicate guard & CSV validation verified.', verificationMode: 'AUTOMATED' },
  { id: 'UAT-16', titleVi: 'Gửi ticket hỗ trợ nội bộ Beta', titleEn: 'Local beta support ticket', route: '/ho-tro', status: 'PASSED', noteVi: 'Ghi rõ chỉ lưu cục bộ, không gửi email thật.', noteEn: 'Clearly labeled local-only demo.', verificationMode: 'AUTOMATED' },
  { id: 'UAT-17', titleVi: 'Gửi & xuất phản hồi Beta (JSON/CSV)', titleEn: 'Beta feedback export JSON/CSV', route: '/ho-tro', status: 'PASSED', noteVi: 'Không xuất secret/thông tin nhạy cảm.', noteEn: 'Sanitized export without secrets.', verificationMode: 'AUTOMATED' },
  { id: 'UAT-18', titleVi: 'Cập nhật Service Worker không mất form', titleEn: 'SW update never reloads mid-form', route: '/', status: 'MANUAL_VERIFICATION_REQUIRED', noteVi: 'Cần test thủ công trên Vercel HTTPS.', noteEn: 'Requires manual test on Vercel HTTPS.', verificationMode: 'MANUAL' },
  { id: 'UAT-19', titleVi: 'Hiển thị bản đồ Leaflet & filter di động', titleEn: 'Leaflet map & mobile drawer', route: '/ban-do', status: 'MANUAL_VERIFICATION_REQUIRED', noteVi: 'Cần kiểm tra trên thiết bị thực tế.', noteEn: 'Needs real device verification.', verificationMode: 'MANUAL' },
  { id: 'UAT-20', titleVi: 'Chạy live trên https://nestra-jet-eight.vercel.app/', titleEn: 'Live Vercel deployment check', route: '/', status: 'MANUAL_VERIFICATION_REQUIRED', noteVi: 'VERCEL DEPLOYMENT VERIFICATION PENDING sau khi push.', noteEn: 'Pending live Vercel verification after push.', verificationMode: 'MANUAL' },
];
