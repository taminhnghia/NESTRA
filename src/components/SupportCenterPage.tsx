import { useState } from 'react';
import { Download, HelpCircle, LifeBuoy, MessageSquarePlus } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import type { BetaFeedbackType, SupportTicketCategory } from '../types/domain';
import {
  createBetaFeedback,
  createLocalSupportTicket,
  exportBetaFeedbackCsv,
  exportBetaFeedbackJson,
} from '../services/supportFeedbackService';
import { BRAND } from '../config/brand';
import { isDemoModeAllowed } from '../config/runtimeConfig';
import { getSupabaseClient } from '../lib/supabase';

function triggerDownload(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function SupportCenterPage() {
  const { db, currentUser, commitDbState, showToast } = useAppStore();
  const { lang } = useLanguage();
  const isVi = lang === 'vi';

  const [tktCategory, setTktCategory] = useState<SupportTicketCategory>('SEARCH_FILTER');
  const [tktSubject, setTktSubject] = useState('');
  const [tktMessage, setTktMessage] = useState('');

  const [fbType, setFbType] = useState<BetaFeedbackType>('UX');
  const [fbSeverity, setFbSeverity] = useState<'LOW' | 'MEDIUM' | 'HIGH'>('MEDIUM');
  const [fbRoute, setFbRoute] = useState(typeof window !== 'undefined' ? window.location.pathname : '/ho-tro');
  const [fbSummary, setFbSummary] = useState('');
  const [fbDetail, setFbDetail] = useState('');
  const [fbSteps, setFbSteps] = useState('');

  const tickets = db.supportTickets || [];
  const feedbacks = db.betaFeedbacks || [];

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tktSubject.trim() || !tktMessage.trim()) {
      showToast(
        isVi ? 'Vui lòng nhập tiêu đề và nội dung cần hỗ trợ.' : 'Please enter both subject and message.',
        'info'
      );
      return;
    }

    if (!isDemoModeAllowed()) {
      const sb = getSupabaseClient();
      if (!sb) {
        showToast(
          isVi ? 'Chưa cấu hình kết nối Supabase để gửi yêu cầu hỗ trợ.' : 'Supabase connection is not configured yet.',
          'info'
        );
        return;
      }
      const { data: userData } = await sb.auth.getUser();
      const userId = userData?.user?.id;
      if (!userId) {
        showToast(
          isVi ? 'Vui lòng đăng nhập để gửi ticket hỗ trợ.' : 'Please sign in to submit a support ticket.',
          'info'
        );
        return;
      }
      const { error } = await sb.from('support_tickets').insert({
        user_id: userId,
        category: tktCategory,
        subject: tktSubject.trim(),
        body: tktMessage.trim(),
        status: 'OPEN',
      });
      if (error) {
        showToast(
          isVi ? 'Không thể lưu yêu cầu hỗ trợ lên hệ thống.' : 'Unable to save support ticket to server.',
          'info'
        );
        return;
      }
      setTktSubject('');
      setTktMessage('');
      showToast(
        isVi ? 'Đã gửi yêu cầu hỗ trợ lên hệ thống NESTRA.' : 'Support ticket submitted to NESTRA.',
        'success'
      );
      return;
    }

    const res = createLocalSupportTicket(db, currentUser.id, {
      name: currentUser.fullName,
      contactRef: currentUser.email,
      category: tktCategory,
      subject: tktSubject,
      message: tktMessage,
      relatedRoute: '/ho-tro',
    });
    if (!res.ok) {
      showToast(res.error, 'info');
      return;
    }
    commitDbState(
      res.nextState,
      isVi
        ? 'Đã lưu ticket hỗ trợ cục bộ (DEMO không gửi email/CSKH thật).'
        : 'Saved local support ticket (DEMO does not send real emails).'
    );
    setTktSubject('');
    setTktMessage('');
  };

  const handleSubmitFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createBetaFeedback(db, currentUser.id, {
      type: fbType,
      severity: fbSeverity,
      route: fbRoute,
      summary: fbSummary,
      detail: fbDetail,
      stepsToReproduce: fbSteps,
      deviceSummary: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 80) : 'Web',
    });
    if (!res.ok) {
      showToast(res.error, 'info');
      return;
    }
    commitDbState(
      res.nextState,
      isVi ? 'Đã lưu phản hồi Beta cục bộ.' : 'Saved local Beta feedback.'
    );
    setFbSummary('');
    setFbDetail('');
    setFbSteps('');
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-8">
      <div className="rounded-2xl bg-[#102A43] text-white p-6 md:p-8">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#00A982]/20 text-[#5FE3C3] px-3 py-1 text-xs font-medium mb-2">
          <LifeBuoy className="h-3.5 w-3.5" /> NESTRA v{BRAND.version} Beta
        </span>
        <h1 className="text-2xl md:text-3xl font-bold">
          {isVi ? 'Trung tâm hỗ trợ & Phản hồi Beta' : 'Support Center & Beta Feedback'}
        </h1>
        <p className="text-slate-300 text-sm mt-1">
          {isDemoModeAllowed()
            ? isVi
              ? 'Lưu ý trung thực: Trong bản DEMO, ticket và phản hồi chỉ được lưu cục bộ trên trình duyệt — chưa gửi email hay kết nối đội ngũ CSKH thật.'
              : 'Honest notice: In DEMO mode, tickets and feedback are stored locally in your browser — no real email or live staff connection is active.'
            : isVi
              ? 'Khi đã đăng nhập, yêu cầu hỗ trợ sẽ được lưu trực tiếp vào hệ thống Supabase (email phản hồi tự động chỉ hoạt động sau khi cấu hình Resend SMTP).'
              : 'When signed in, support tickets persist directly in Supabase (outbound email alerts activate after Resend SMTP is configured).'}
        </p>
      </div>

      {/* FAQ */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-3">
        <h2 className="text-base font-semibold text-[#102A43] flex items-center gap-2">
          <HelpCircle className="h-4 w-4 text-[#00A982]" />
          {isVi ? 'Câu hỏi thường gặp (Beta)' : 'Frequently Asked Questions'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-[#64748B]">
          <div className="rounded-xl bg-[#F5F7FA] p-4 space-y-1">
            <div className="font-semibold text-[#0F172A]">
              {isVi ? 'Dữ liệu tôi thao tác có mất khi tải lại trang không?' : 'Does my data persist on refresh?'}
            </div>
            <p>{isVi ? 'Không. Dữ liệu được lưu vào IndexedDB/localStorage trên trình duyệt của bạn.' : 'No. Data persists in your browser IndexedDB/localStorage.'}</p>
          </div>
          <div className="rounded-xl bg-[#F5F7FA] p-4 space-y-1">
            <div className="font-semibold text-[#0F172A]">
              {isVi ? 'Có thanh toán tiền thật trong bản Beta không?' : 'Are real payments processed in Beta?'}
            </div>
            <p>{isVi ? 'Không. Toàn bộ luồng thanh toán và đặt cọc đều là Sandbox/minh họa.' : 'No. All payment and deposit flows run in Sandbox/demo mode.'}</p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Support Ticket */}
        <form onSubmit={handleSubmitTicket} className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#102A43] flex items-center gap-2">
            <LifeBuoy className="h-4 w-4 text-[#00A982]" />
            {isDemoModeAllowed()
              ? isVi ? 'Tạo ticket hỗ trợ (cục bộ)' : 'Create local support ticket'
              : isVi ? 'Gửi yêu cầu hỗ trợ' : 'Submit support ticket'}
          </h2>
          <select
            value={tktCategory}
            onChange={(e) => setTktCategory(e.target.value as SupportTicketCategory)}
            className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-xs"
          >
            <option value="SEARCH_FILTER">{isVi ? 'Tìm kiếm & Bộ lọc' : 'Search & Filters'}</option>
            <option value="BOOKING_TOUR">{isVi ? 'Đặt lịch & Hành trình xem phòng' : 'Bookings & Tour'}</option>
            <option value="COST_CALC">{isVi ? 'Tính chi phí thực tế' : 'Cost Calculator'}</option>
            <option value="ACCOUNT_DEMO">{isVi ? 'Tài khoản' : 'Account'}</option>
            <option value="PARTNER">{isVi ? 'Đối tác / Chủ nhà' : 'Partners / Hosts'}</option>
            <option value="OTHER">{isVi ? 'Khác' : 'Other'}</option>
          </select>
          <input
            value={tktSubject}
            onChange={(e) => setTktSubject(e.target.value)}
            placeholder={isVi ? 'Tiêu đề cần hỗ trợ...' : 'Ticket subject...'}
            className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
          />
          <textarea
            rows={3}
            value={tktMessage}
            onChange={(e) => setTktMessage(e.target.value)}
            placeholder={isVi ? 'Mô tả chi tiết vấn đề...' : 'Describe your issue...'}
            className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-[#102A43] hover:bg-[#1b3c5d] text-white font-semibold py-2.5 text-sm"
          >
            {isDemoModeAllowed()
              ? isVi ? 'Lưu ticket cục bộ' : 'Save local ticket'
              : isVi ? 'Gửi yêu cầu hỗ trợ' : 'Submit support ticket'}
          </button>
          {tickets.length > 0 && (
            <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
              <div className="text-xs font-semibold text-[#64748B]">
                {isVi ? `Ticket đã lưu (${tickets.length})` : `Saved tickets (${tickets.length})`}
              </div>
              {tickets.slice(0, 3).map((t) => (
                <div key={t.id} className="rounded-lg bg-[#F5F7FA] p-2.5 text-xs">
                  <div className="font-medium text-[#0F172A]">{t.subject}</div>
                  <div className="text-[#64748B]">{t.deliveryMode} · {t.status}</div>
                </div>
              ))}
            </div>
          )}
        </form>

        {/* Beta Feedback */}
        <form onSubmit={handleSubmitFeedback} className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[#102A43] flex items-center gap-2">
              <MessageSquarePlus className="h-4 w-4 text-[#00A982]" />
              {isVi ? 'Gửi phản hồi Beta' : 'Submit Beta feedback'}
            </h2>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() =>
                  triggerDownload(
                    exportBetaFeedbackJson(feedbacks),
                    `nestra-beta-feedback-${BRAND.version}.json`,
                    'application/json'
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-[11px] font-medium"
              >
                <Download className="h-3 w-3" /> JSON
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerDownload(
                    exportBetaFeedbackCsv(feedbacks),
                    `nestra-beta-feedback-${BRAND.version}.csv`,
                    'text/csv'
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-[11px] font-medium"
              >
                <Download className="h-3 w-3" /> CSV
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <select
              value={fbType}
              onChange={(e) => setFbType(e.target.value as BetaFeedbackType)}
              className="rounded-lg border border-[#E2E8F0] px-2.5 py-2 text-xs"
            >
              <option value="BUG">Bug</option>
              <option value="UX">UX</option>
              <option value="INCORRECT_INFO">{isVi ? 'Sai thông tin' : 'Wrong info'}</option>
              <option value="MISSING_FEATURE">{isVi ? 'Thiếu tính năng' : 'Missing feature'}</option>
              <option value="PERFORMANCE">{isVi ? 'Hiệu năng' : 'Performance'}</option>
              <option value="OTHER">{isVi ? 'Khác' : 'Other'}</option>
            </select>
            <select
              value={fbSeverity}
              onChange={(e) => setFbSeverity(e.target.value as 'LOW' | 'MEDIUM' | 'HIGH')}
              className="rounded-lg border border-[#E2E8F0] px-2.5 py-2 text-xs"
            >
              <option value="LOW">{isVi ? 'Thấp' : 'Low'}</option>
              <option value="MEDIUM">{isVi ? 'Trung bình' : 'Medium'}</option>
              <option value="HIGH">{isVi ? 'Cao' : 'High'}</option>
            </select>
            <input
              value={fbRoute}
              onChange={(e) => setFbRoute(e.target.value)}
              placeholder="/route"
              className="rounded-lg border border-[#E2E8F0] px-2.5 py-2 text-xs"
            />
          </div>
          <input
            value={fbSummary}
            onChange={(e) => setFbSummary(e.target.value)}
            placeholder={isVi ? 'Tóm tắt ngắn gọn...' : 'Short summary...'}
            className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
          />
          <textarea
            rows={2}
            value={fbDetail}
            onChange={(e) => setFbDetail(e.target.value)}
            placeholder={isVi ? 'Mô tả chi tiết...' : 'Detailed feedback...'}
            className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
          />
          <input
            value={fbSteps}
            onChange={(e) => setFbSteps(e.target.value)}
            placeholder={isVi ? 'Các bước tái hiện (không bắt buộc)...' : 'Steps to reproduce (optional)...'}
            className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-[#00A982] hover:bg-[#007F64] text-white font-semibold py-2.5 text-sm"
          >
            {isVi ? 'Lưu phản hồi Beta' : 'Save Beta feedback'}
          </button>
          {feedbacks.length > 0 && (
            <div className="pt-3 border-t border-[#E2E8F0] text-xs text-[#64748B]">
              {isVi ? `Đã ghi nhận ${feedbacks.length} phản hồi cục bộ (sẵn sàng xuất JSON/CSV).` : `${feedbacks.length} local feedback record(s) ready to export.`}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
