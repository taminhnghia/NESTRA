/**
 * Transactional email templates for NESTRA OFFICIAL (11 canonical events).
 * - Zero external dependencies
 * - Strict HTML escaping for every user-supplied value
 * - Safe URL validation (allows https://nestra.asia, https://nestra-jet-eight.vercel.app, localhost only)
 * - Bilingual Vietnamese & English
 */

export const EMAIL_TEMPLATE_KEYS = [
  'welcome',
  'email_verification',
  'password_reset',
  'org_approved',
  'org_rejected',
  'booking_confirmed',
  'booking_cancelled',
  'payment_confirmed',
  'payment_failed',
  'customer_support',
  'security_alert',
] as const;

export type EmailTemplateKey = (typeof EMAIL_TEMPLATE_KEYS)[number];

export interface EmailTemplateMeta {
  key: EmailTemplateKey;
  labelVi: string;
  labelEn: string;
  category: 'AUTH' | 'ORGANIZATION' | 'BOOKING' | 'PAYMENT' | 'SUPPORT' | 'SECURITY';
}

export const EMAIL_TEMPLATE_CATALOG: EmailTemplateMeta[] = [
  { key: 'welcome', labelVi: 'Chào mừng thành viên mới', labelEn: 'Welcome Email', category: 'AUTH' },
  { key: 'email_verification', labelVi: 'Xác minh địa chỉ email', labelEn: 'Email Verification', category: 'AUTH' },
  { key: 'password_reset', labelVi: 'Khôi phục mật khẩu', labelEn: 'Password Reset', category: 'AUTH' },
  { key: 'org_approved', labelVi: 'Duyệt tổ chức / đối tác', labelEn: 'Organization Approved', category: 'ORGANIZATION' },
  { key: 'org_rejected', labelVi: 'Từ chối yêu cầu tổ chức', labelEn: 'Organization Rejected', category: 'ORGANIZATION' },
  { key: 'booking_confirmed', labelVi: 'Xác nhận lịch xem phòng', labelEn: 'Viewing Confirmed', category: 'BOOKING' },
  { key: 'booking_cancelled', labelVi: 'Hủy lịch xem phòng', labelEn: 'Viewing Cancelled', category: 'BOOKING' },
  { key: 'payment_confirmed', labelVi: 'Xác nhận thanh toán', labelEn: 'Payment Confirmed', category: 'PAYMENT' },
  { key: 'payment_failed', labelVi: 'Thanh toán không thành công', labelEn: 'Payment Failed', category: 'PAYMENT' },
  { key: 'customer_support', labelVi: 'Phản hồi hỗ trợ khách hàng', labelEn: 'Customer Support Reply', category: 'SUPPORT' },
  { key: 'security_alert', labelVi: 'Cảnh báo bảo mật tài khoản', labelEn: 'Security Alert', category: 'SECURITY' },
];

export interface EmailTemplateVariables {
  recipientName?: string;
  actionUrl?: string;
  organizationName?: string;
  referenceCode?: string;
  amountVnd?: number;
  note?: string;
  scheduledAt?: string;
  eventSummary?: string;
}

export interface RenderedEmailTemplate {
  key: EmailTemplateKey;
  subject: string;
  html: string;
  text: string;
}

export function isValidEmailTemplateKey(value: unknown): value is EmailTemplateKey {
  return typeof value === 'string' && (EMAIL_TEMPLATE_KEYS as readonly string[]).includes(value);
}

export function escapeHtml(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const ALLOWED_ACTION_HOSTS = new Set([
  'nestra.asia',
  'www.nestra.asia',
  'nestra-jet-eight.vercel.app',
  'localhost',
  '127.0.0.1',
]);

export function sanitizeActionUrl(rawUrl?: string): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const isHttpLocal =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    if (parsed.protocol !== 'https:' && !isHttpLocal) return null;
    if (!ALLOWED_ACTION_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function formatVnd(amount?: number): string {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) return '—';
  return `${Math.round(amount).toLocaleString('vi-VN')} VND`;
}

interface TemplateCopy {
  subject: string;
  heading: string;
  body: string;
  ctaLabel?: string;
  footerNote?: string;
}

function buildCopy(
  key: EmailTemplateKey,
  vars: EmailTemplateVariables,
  lang: 'vi' | 'en'
): TemplateCopy {
  const name = (vars.recipientName || (lang === 'vi' ? 'bạn' : 'there')).trim().slice(0, 120);
  const org = (vars.organizationName || 'NESTRA Partner').trim().slice(0, 120);
  const ref = (vars.referenceCode || '—').trim().slice(0, 80);
  const note = (vars.note || '').trim().slice(0, 600);
  const sched = (vars.scheduledAt || '').trim().slice(0, 100);
  const evt = (vars.eventSummary || '').trim().slice(0, 300);

  if (lang === 'en') {
    switch (key) {
      case 'welcome':
        return {
          subject: 'Welcome to NESTRA — Transparent Smart Housing',
          heading: `Welcome, ${name}`,
          body: 'Your NESTRA account has been created. You can browse verified listings, compare real monthly living costs, and manage viewing journeys.',
          ctaLabel: 'Explore NESTRA',
        };
      case 'email_verification':
        return {
          subject: 'Verify your NESTRA email address',
          heading: `Verify your email, ${name}`,
          body: 'Please confirm your email address to activate full account features and protect your NESTRA profile.',
          ctaLabel: 'Verify Email',
        };
      case 'password_reset':
        return {
          subject: 'Reset your NESTRA password',
          heading: 'Password reset request',
          body: `Hi ${name}, we received a request to reset your password. If you did not make this request, you can safely ignore this email.`,
          ctaLabel: 'Reset Password',
        };
      case 'org_approved':
        return {
          subject: `Organization approved: ${org}`,
          heading: 'Organization Approved',
          body: `Great news, ${name}. Your organization request for ${org} has been approved.${note ? ` Reviewer note: ${note}` : ''}`,
          ctaLabel: 'Open Account Center',
        };
      case 'org_rejected':
        return {
          subject: `Update on organization request: ${org}`,
          heading: 'Organization Request Not Approved',
          body: `Hi ${name}, your request for ${org} could not be approved at this time.${note ? ` Reason: ${note}` : ''}`,
          ctaLabel: 'Review Request',
        };
      case 'booking_confirmed':
        return {
          subject: `Viewing confirmed (${ref})`,
          heading: 'Viewing Appointment Confirmed',
          body: `Hi ${name}, your viewing appointment ${ref}${sched ? ` scheduled for ${sched}` : ''} has been confirmed.${note ? ` Note: ${note}` : ''}`,
          ctaLabel: 'View Journey',
        };
      case 'booking_cancelled':
        return {
          subject: `Viewing cancelled (${ref})`,
          heading: 'Viewing Appointment Cancelled',
          body: `Hi ${name}, viewing appointment ${ref} has been cancelled.${note ? ` Reason: ${note}` : ''}`,
          ctaLabel: 'Browse Rooms',
        };
      case 'payment_confirmed':
        return {
          subject: `Payment verified (${ref})`,
          heading: 'Payment Confirmed',
          body: `Hi ${name}, your payment ${ref} for ${formatVnd(vars.amountVnd)} has been verified by our server.`,
          ctaLabel: 'View Receipt',
        };
      case 'payment_failed':
        return {
          subject: `Payment could not be completed (${ref})`,
          heading: 'Payment Unsuccessful',
          body: `Hi ${name}, your payment attempt ${ref} (${formatVnd(vars.amountVnd)}) did not complete.${note ? ` Detail: ${note}` : ''}`,
          ctaLabel: 'Check Payment Status',
        };
      case 'customer_support':
        return {
          subject: `NESTRA Support update (${ref})`,
          heading: 'Support Ticket Update',
          body: `Hi ${name}, our support team updated ticket ${ref}.${note ? ` Message: ${note}` : ''}`,
          ctaLabel: 'Open Support Center',
        };
      case 'security_alert':
        return {
          subject: 'NESTRA Security Alert',
          heading: 'Account Security Notice',
          body: `Hi ${name}, we detected an important security event on your account: ${evt || 'Recent account configuration or sign-in change.'}`,
          ctaLabel: 'Review Security Settings',
        };
    }
  }

  switch (key) {
    case 'welcome':
      return {
        subject: 'Chào mừng đến với NESTRA — Thuê nhà minh bạch chi phí',
        heading: `Chào mừng, ${name}`,
        body: 'Tài khoản NESTRA của bạn đã sẵn sàng. Bạn có thể tìm phòng minh bạch tổng chi phí thực tế, lưu yêu thích và lên lịch xem phòng thuận tiện.',
        ctaLabel: 'Khám phá NESTRA',
      };
    case 'email_verification':
      return {
        subject: 'Xác minh địa chỉ email tài khoản NESTRA',
        heading: `Xác minh email, ${name}`,
        body: 'Vui lòng nhấn nút bên dưới để xác minh địa chỉ email và bảo vệ tài khoản NESTRA của bạn.',
        ctaLabel: 'Xác minh ngay',
      };
    case 'password_reset':
      return {
        subject: 'Yêu cầu đặt lại mật khẩu NESTRA',
        heading: 'Đặt lại mật khẩu',
        body: `Chào ${name}, chúng tôi nhận được yêu cầu đặt lại mật khẩu. Nếu bạn không thực hiện thao tác này, hãy bỏ qua email.`,
        ctaLabel: 'Đặt lại mật khẩu',
      };
    case 'org_approved':
      return {
        subject: `Tổ chức đã được duyệt: ${org}`,
        heading: 'Yêu cầu tổ chức được chấp thuận',
        body: `Chào ${name}, yêu cầu đăng ký tổ chức ${org} đã được quản trị viên phê duyệt.${note ? ` Ghi chú: ${note}` : ''}`,
        ctaLabel: 'Mở Trung tâm tài khoản',
      };
    case 'org_rejected':
      return {
        subject: `Cập nhật yêu cầu tổ chức: ${org}`,
        heading: 'Yêu cầu tổ chức chưa được duyệt',
        body: `Chào ${name}, yêu cầu tổ chức ${org} chưa đáp ứng điều kiện tại thời điểm này.${note ? ` Lý do: ${note}` : ''}`,
        ctaLabel: 'Xem lại yêu cầu',
      };
    case 'booking_confirmed':
      return {
        subject: `Xác nhận lịch xem phòng (${ref})`,
        heading: 'Lịch xem phòng đã được xác nhận',
        body: `Chào ${name}, lịch hẹn ${ref}${sched ? ` vào lúc ${sched}` : ''} đã được xác nhận.${note ? ` Ghi chú: ${note}` : ''}`,
        ctaLabel: 'Xem hành trình',
      };
    case 'booking_cancelled':
      return {
        subject: `Đã hủy lịch xem phòng (${ref})`,
        heading: 'Lịch xem phòng đã hủy',
        body: `Chào ${name}, lịch hẹn ${ref} đã được hủy.${note ? ` Lý do: ${note}` : ''}`,
        ctaLabel: 'Tìm phòng khác',
      };
    case 'payment_confirmed':
      return {
        subject: `Xác nhận thanh toán thành công (${ref})`,
        heading: 'Thanh toán đã được xác minh',
        body: `Chào ${name}, giao dịch ${ref} với số tiền ${formatVnd(vars.amountVnd)} đã được hệ thống xác nhận thành công.`,
        ctaLabel: 'Xem chi tiết giao dịch',
      };
    case 'payment_failed':
      return {
        subject: `Thanh toán chưa thành công (${ref})`,
        heading: 'Giao dịch chưa hoàn tất',
        body: `Chào ${name}, giao dịch ${ref} (${formatVnd(vars.amountVnd)}) chưa hoàn tất.${note ? ` Chi tiết: ${note}` : ''}`,
        ctaLabel: 'Kiểm tra trạng thái',
      };
    case 'customer_support':
      return {
        subject: `Cập nhật yêu cầu hỗ trợ (${ref})`,
        heading: 'Phản hồi từ đội ngũ hỗ trợ',
        body: `Chào ${name}, yêu cầu hỗ trợ ${ref} của bạn đã có cập nhật mới.${note ? ` Nội dung: ${note}` : ''}`,
        ctaLabel: 'Mở Trung tâm hỗ trợ',
      };
    case 'security_alert':
      return {
        subject: 'Cảnh báo bảo mật tài khoản NESTRA',
        heading: 'Thông báo bảo mật quan trọng',
        body: `Chào ${name}, hệ thống ghi nhận thay đổi bảo mật trên tài khoản của bạn: ${evt || 'Hoạt động đăng nhập hoặc thay đổi cấu hình bảo mật.'}`,
        ctaLabel: 'Kiểm tra bảo mật',
      };
  }
}

export function renderEmailTemplate(
  key: EmailTemplateKey,
  vars: EmailTemplateVariables = {},
  lang: 'vi' | 'en' = 'vi'
): RenderedEmailTemplate {
  const copy = buildCopy(key, vars, lang);
  const safeUrl = sanitizeActionUrl(vars.actionUrl);
  const safeHeading = escapeHtml(copy.heading);
  const safeBody = escapeHtml(copy.body);
  const safeCta = copy.ctaLabel ? escapeHtml(copy.ctaLabel) : '';
  const footer =
    lang === 'en'
      ? 'NESTRA — Smart Rental & Living Platform · https://nestra.asia'
      : 'NESTRA — Nền tảng thuê nhà minh bạch chi phí · https://nestra.asia';

  const ctaHtml =
    safeUrl && safeCta
      ? `<p style="margin:24px 0 0;"><a href="${escapeHtml(safeUrl)}" style="display:inline-block;background:#123D35;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:8px;">${safeCta}</a></p>`
      : '';

  const html = `<!doctype html>
<html lang="${lang}">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:24px;background:#F7F6F2;font-family:Inter,Arial,sans-serif;color:#111827;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #E2E0D8;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="background:#123D35;padding:18px 24px;color:#ffffff;font-weight:700;font-size:16px;letter-spacing:0.02em;">NESTRA</td>
    </tr>
    <tr>
      <td style="padding:28px 24px;">
        <h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#123D35;">${safeHeading}</h1>
        <p style="margin:0;font-size:14px;line-height:1.6;color:#374151;">${safeBody}</p>
        ${ctaHtml}
      </td>
    </tr>
    <tr>
      <td style="padding:14px 24px;background:#F7F6F2;border-top:1px solid #E2E0D8;font-size:12px;color:#6B7280;">
        ${escapeHtml(footer)}
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `${copy.heading}\n\n${copy.body}${safeUrl ? `\n\n${copy.ctaLabel || 'Open'}: ${safeUrl}` : ''}\n\n-- ${footer}`;

  return {
    key,
    subject: copy.subject,
    html,
    text,
  };
}
