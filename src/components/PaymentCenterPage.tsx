import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Printer,
  QrCode,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { getCurrentSupabaseSession } from '../services/supabaseService';
import { getOperatingMode } from '../config/runtimeConfig';

export type PaymentViewMode = 'checkout' | 'return' | 'cancel' | 'history';

interface OrderStatusResponse {
  orderCode: number;
  skuCode?: string;
  amountVnd?: number;
  currency?: string;
  status: string;
  paidConfirmed?: boolean;
  paidAt?: string | null;
  cancelledAt?: string | null;
  createdAt?: string | null;
  message?: string;
  error?: string;
  code?: string;
}

const PLATFORM_SKUS = [
  { skuCode: 'LISTING_FEE_STANDARD', labelVi: 'Phí đăng tin tiêu chuẩn', labelEn: 'Standard Listing Fee', priceVnd: 20000 },
  { skuCode: 'FEATURED_LISTING_7D', labelVi: 'Tin nổi bật 7 ngày (nhãn Tài trợ)', labelEn: 'Featured Listing (7 days)', priceVnd: 79000 },
  { skuCode: 'ADVERTISING_SLOT_7D', labelVi: 'Quảng cáo khu vực 7 ngày', labelEn: 'Area Advertising Slot (7 days)', priceVnd: 199000 },
  { skuCode: 'PRO_LANDLORD_MONTHLY', labelVi: 'Gói Chủ nhà Chuyên nghiệp (1 tháng)', labelEn: 'Pro Landlord (1 month)', priceVnd: 299000 },
  { skuCode: 'PRO_BROKER_MONTHLY', labelVi: 'Gói Môi giới Chuyên nghiệp (1 tháng)', labelEn: 'Pro Broker (1 month)', priceVnd: 399000 },
  { skuCode: 'OPERATOR_SUITE_MONTHLY', labelVi: 'Gói Đơn vị Vận hành (1 tháng)', labelEn: 'Operator Suite (1 month)', priceVnd: 999000 },
  { skuCode: 'LIVING_SERVICE_BOOKING_FEE', labelVi: 'Phí đặt dịch vụ đời sống', labelEn: 'Living Service Booking Fee', priceVnd: 49000 },
  { skuCode: 'LIVING_PRODUCT_ORDER_FEE', labelVi: 'Phí xử lý đơn sản phẩm đời sống', labelEn: 'Living Product Order Fee', priceVnd: 29000 },
  { skuCode: 'PARTNER_SERVICE_FEE', labelVi: 'Phí dịch vụ đối tác', labelEn: 'Partner Service Fee', priceVnd: 149000 },
] as const;

export function PaymentCenterPage({
  mode,
  query = '',
  onNavigate,
}: {
  mode: PaymentViewMode;
  query?: string;
  onNavigate: (path: string) => void;
}) {
  const { lang, tr } = useLanguage();
  const op = getOperatingMode();
  const params = new URLSearchParams(query);
  const queryOrderCode = params.get('orderCode') || '';

  const [selectedSku, setSelectedSku] = useState<string>('PRO_LANDLORD_MONTHLY');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [disabledNotice, setDisabledNotice] = useState(op.COMMERCIAL_MODE !== 'ENABLED');
  const [checkoutData, setCheckoutData] = useState<{
    orderCode: number;
    amountVnd: number;
    status: string;
    checkoutUrl?: string;
    qrCode?: string;
    expiresAt?: string;
  } | null>(null);
  const [statusData, setStatusData] = useState<OrderStatusResponse | null>(null);

  const checkOrderStatus = async (orderCode: string) => {
    if (!orderCode) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const session = await getCurrentSupabaseSession();
      const headers: Record<string, string> = {};
      if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`;
      const res = await fetch(`/api/payment/status?orderCode=${encodeURIComponent(orderCode)}`, { headers });
      const data = (await res.json()) as OrderStatusResponse;
      if (res.status === 503) {
        setDisabledNotice(true);
        setStatusData({ orderCode: Number(orderCode), status: 'PENDING_SERVER_VERIFICATION', paidConfirmed: false, message: data.message || data.error });
        return;
      }
      if (!res.ok) {
        setErrorMsg(data.error || tr('Không thể xác minh trạng thái đơn hàng.', 'Unable to verify order status.'));
        return;
      }
      setStatusData(data);
    } catch {
      setErrorMsg(tr('Mất kết nối mạng khi kiểm tra trạng thái. Vui lòng thử lại.', 'Network error while verifying order status.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (mode === 'return' && queryOrderCode) {
      void checkOrderStatus(queryOrderCode);
    }
  }, [mode, queryOrderCode]);

  const handleCreateCheckout = async () => {
    setLoading(true);
    setErrorMsg('');
    setCheckoutData(null);
    try {
      const session = await getCurrentSupabaseSession();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`;
      const idempotencyKey = `ui-${selectedSku}-${Date.now()}`;
      const res = await fetch('/api/payment/create', {
        method: 'POST',
        headers,
        body: JSON.stringify({ skuCode: selectedSku, idempotencyKey }),
      });
      const data = (await res.json()) as {
        orderCode?: number;
        amountVnd?: number;
        status?: string;
        checkoutUrl?: string;
        qrCode?: string;
        expiresAt?: string;
        error?: string;
        code?: string;
      };
      if (res.status === 503) {
        setDisabledNotice(true);
        setErrorMsg(data.error || tr('Thanh toán thật đang TẮT trên hệ thống.', 'Real payments are currently DISABLED.'));
        return;
      }
      if (!res.ok || !data.orderCode) {
        setErrorMsg(data.error || tr('Không thể tạo liên kết thanh toán.', 'Unable to create payment link.'));
        return;
      }
      setCheckoutData({
        orderCode: data.orderCode,
        amountVnd: Number(data.amountVnd || 0),
        status: data.status || 'PENDING',
        checkoutUrl: data.checkoutUrl,
        qrCode: data.qrCode,
        expiresAt: data.expiresAt,
      });
    } catch {
      setErrorMsg(tr('Lỗi mạng khi kết nối /api/payment/create.', 'Network error calling payment API.'));
    } finally {
      setLoading(false);
    }
  };

  const renderStatusBanner = (st: string) => {
    switch (st) {
      case 'PAID_VERIFIED':
        return (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex items-start gap-3 text-emerald-900">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600" />
            <div className="text-sm">
              <div className="font-bold">{tr('Đã xác minh thanh toán qua webhook máy chủ', 'Verified via Server Webhook')}</div>
              <div className="text-xs mt-0.5">{tr('Giao dịch đã đối soát khớp số tiền VND và mã đơn hàng.', 'Order amount and code reconciled successfully.')}</div>
            </div>
          </div>
        );
      case 'AMOUNT_MISMATCH':
      case 'MANUAL_REVIEW':
        return (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 flex items-start gap-3 text-rose-900">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
            <div className="text-sm">
              <div className="font-bold">{tr('Sai lệch số tiền — chờ đối soát thủ công', 'Amount Mismatch — Pending Reconciliation')}</div>
              <div className="text-xs mt-0.5">{tr('Hệ thống KHÔNG tự kích hoạt dịch vụ khi số tiền webhook không khớp.', 'Service activation is blocked until manual reconciliation completes.')}</div>
            </div>
          </div>
        );
      case 'EXPIRED':
        return (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3 text-amber-900">
            <Clock className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
            <div className="text-sm">
              <div className="font-bold">{tr('Mã QR / Đơn thanh toán đã hết hạn', 'Payment QR Expired')}</div>
              <div className="text-xs mt-0.5">{tr('Vui lòng tạo giao dịch mới nếu bạn chưa chuyển khoản.', 'Please initiate a new payment request if you have not paid.')}</div>
            </div>
          </div>
        );
      case 'CANCELLED':
        return (
          <div className="rounded-xl border border-slate-300 bg-slate-100 p-4 flex items-start gap-3 text-slate-800">
            <XCircle className="w-5 h-5 shrink-0 mt-0.5 text-slate-500" />
            <div className="text-sm">
              <div className="font-bold">{tr('Giao dịch đã hủy', 'Payment Cancelled')}</div>
              <div className="text-xs mt-0.5">{tr('Không có khoản tiền nào được xác nhận thu.', 'No payment was confirmed.')}</div>
            </div>
          </div>
        );
      default:
        return (
          <div className="rounded-xl border border-[#BFDBFE] bg-[#EEF4FC] p-4 flex items-start gap-3 text-[#102A43]">
            <Clock className="w-5 h-5 shrink-0 mt-0.5 text-[#0057C2]" />
            <div className="text-sm">
              <div className="font-bold">{tr('Đang chờ xác minh từ webhook payOS', 'Pending Server Webhook Verification')}</div>
              <div className="text-xs mt-0.5">{tr('Hệ thống KHÔNG bao giờ đánh dấu PAID chỉ dựa trên đường dẫn trả về (returnUrl).', 'NESTRA never marks orders PAID from browser returnUrl alone.')}</div>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="bg-[#F6F8FB] min-h-[calc(100vh-4rem)] py-8 md:py-10">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#64748B]">payOS Ready · Server-Verified VND</div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
              {mode === 'history'
                ? tr('Lịch sử thanh toán & Biên nhận', 'Payment History & Receipts')
                : mode === 'return'
                ? tr('Kiểm tra trạng thái thanh toán', 'Payment Verification Status')
                : mode === 'cancel'
                ? tr('Đã hủy phiên thanh toán', 'Payment Cancelled')
                : tr('Trung tâm Thanh toán NESTRA', 'NESTRA Payment Center')}
            </h1>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold">
            <button
              type="button"
              onClick={() => onNavigate('/thanh-toan')}
              className={`px-3 py-1.5 rounded-lg border cursor-pointer ${mode === 'checkout' ? 'bg-[#102A43] text-white border-[#102A43]' : 'bg-white text-[#334155] border-[#E2E8F0]'}`}
            >
              {tr('Thanh toán', 'Checkout')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/lich-su-thanh-toan')}
              className={`px-3 py-1.5 rounded-lg border cursor-pointer ${mode === 'history' ? 'bg-[#102A43] text-white border-[#102A43]' : 'bg-white text-[#334155] border-[#E2E8F0]'}`}
            >
              {tr('Lịch sử', 'History')}
            </button>
          </div>
        </div>

        {disabledNotice && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex items-start gap-3 text-amber-900">
            <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-amber-700" />
            <div className="text-xs sm:text-sm space-y-1">
              <div className="font-bold">
                {tr('Chế độ thanh toán thật đang TẮT (PAYMENT_MODE=DISABLED / COMMERCIAL_MODE=DISABLED)', 'Real payments are DISABLED (COMMERCIAL_MODE=DISABLED)')}
              </div>
              <p>
                {tr(
                  'Không có giao dịch thật nào được khởi tạo. Các khoản thanh toán mô phỏng trong bản Beta không được hiển thị như thanh toán thật đã xác minh.',
                  'No live charges are initiated. Demo/simulated entries are strictly separated from verified real payments.'
                )}
              </p>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs sm:text-sm text-rose-800">
            {errorMsg}
          </div>
        )}

        {mode === 'checkout' && (
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-5">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0F172A]">
                {tr('Chọn dịch vụ nền tảng (Giá xác thực phía server)', 'Select Platform Service (Server-Side Pricing)')}
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                {tr(
                  'Không thu hộ tiền thuê nhà, tiền cọc, điện/nước của bên thứ ba vào tài khoản nền tảng. Không escrow / không auto-split.',
                  'Third-party rent, deposits, and utility funds are excluded by default (no escrow or auto-split).'
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PLATFORM_SKUS.map((sku) => (
                <button
                  key={sku.skuCode}
                  type="button"
                  onClick={() => setSelectedSku(sku.skuCode)}
                  className={`text-left p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    selectedSku === sku.skuCode
                      ? 'border-[#0057C2] bg-[#EEF4FC]'
                      : 'border-[#E2E8F0] hover:border-[#CBD5E1] bg-white'
                  }`}
                >
                  <div className="text-sm font-semibold text-[#0F172A]">{lang === 'en' ? sku.labelEn : sku.labelVi}</div>
                  <div className="text-xs font-mono text-[#0057C2] mt-1">{sku.priceVnd.toLocaleString('vi-VN')} đ</div>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleCreateCheckout()}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0057C2] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#00449E] disabled:opacity-60 cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
                {loading ? tr('Đang tạo mã thanh toán...', 'Creating payment link...') : tr('Tạo yêu cầu thanh toán payOS', 'Create payOS Payment Request')}
              </button>
            </div>

            {checkoutData && (
              <div className="border-t border-[#E2E8F0] pt-5 space-y-4">
                {renderStatusBanner(checkoutData.status)}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-1">
                    <div className="text-xs text-[#64748B]">{tr('Mã đơn hàng', 'Order Code')}</div>
                    <div className="font-mono font-bold text-[#0F172A]">{checkoutData.orderCode}</div>
                    <div className="text-xs text-[#64748B] pt-2">{tr('Số tiền (server xác định)', 'Amount (server authoritative)')}</div>
                    <div className="font-mono font-bold text-[#0057C2]">{checkoutData.amountVnd.toLocaleString('vi-VN')} VND</div>
                    {checkoutData.expiresAt && (
                      <div className="text-[11px] text-[#64748B] pt-2">
                        {tr('Hết hạn lúc', 'Expires at')}: {checkoutData.expiresAt}
                      </div>
                    )}
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-2 flex flex-col justify-center">
                    {checkoutData.qrCode && (
                      <div className="text-[11px] font-mono break-all text-[#334155] bg-white p-2 rounded border border-[#E2E8F0]">
                        {checkoutData.qrCode}
                      </div>
                    )}
                    {checkoutData.checkoutUrl && (
                      <a
                        href={checkoutData.checkoutUrl}
                        rel="noopener noreferrer"
                        className="inline-flex justify-center rounded-lg bg-[#00A982] px-4 py-2 text-xs font-semibold text-white hover:bg-[#008F6E]"
                      >
                        {tr('Mở trang thanh toán payOS', 'Open payOS Checkout')}
                      </a>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {mode === 'return' && (
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
            {renderStatusBanner(statusData?.status || 'PENDING_SERVER_VERIFICATION')}
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <div className="font-mono text-[#334155]">
                {tr('Mã đơn', 'Order')}: <strong>{queryOrderCode || '—'}</strong>
              </div>
              <button
                type="button"
                disabled={loading || !queryOrderCode}
                onClick={() => void checkOrderStatus(queryOrderCode)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                {tr('Kiểm tra lại trạng thái', 'Refresh Status')}
              </button>
            </div>
            {statusData?.paidConfirmed && (
              <div className="rounded-xl border border-emerald-200 bg-[#F8FAFC] p-4 space-y-2 text-xs">
                <div className="font-bold text-[#0F172A]">{tr('Biên nhận thanh toán đã xác minh', 'Verified Payment Receipt')}</div>
                <div>SKU: <span className="font-mono">{statusData.skuCode}</span></div>
                <div>{tr('Số tiền', 'Amount')}: <span className="font-mono">{statusData.amountVnd?.toLocaleString('vi-VN')} VND</span></div>
                <div>{tr('Xác minh lúc', 'Verified at')}: <span className="font-mono">{statusData.paidAt}</span></div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#102A43] px-3 py-1.5 text-white cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  {tr('In biên nhận', 'Print Receipt')}
                </button>
              </div>
            )}
          </div>
        )}

        {mode === 'cancel' && (
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
            {renderStatusBanner('CANCELLED')}
            <div className="text-xs font-mono text-[#64748B]">
              {tr('Mã đơn hàng', 'Order Code')}: {queryOrderCode || '—'}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/thanh-toan')}
              className="rounded-xl bg-[#0057C2] px-4 py-2 text-sm font-semibold text-white cursor-pointer"
            >
              {tr('Quay lại trang thanh toán', 'Return to Checkout')}
            </button>
          </div>
        )}

        {mode === 'history' && (
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">
                {tr('Giao dịch đã xác minh (payOS / Supabase)', 'Verified Transactions (payOS / Supabase)')}
              </h2>
              <span className="text-[11px] font-mono text-[#64748B]">
                {tr('Tách biệt hoàn toàn với dữ liệu mô phỏng Beta', 'Strictly separated from Beta Demo data')}
              </span>
            </div>
            <div className="rounded-xl border border-dashed border-[#CBD5E1] p-8 text-center text-sm text-[#64748B]">
              {tr(
                'Chưa có giao dịch payOS thật nào được xác minh. Khi kích hoạt CONNECTED_SUPABASE và thanh toán thương mại, lịch sử giao dịch và biên nhận chính thức sẽ hiển thị tại đây.',
                'No verified live payOS transactions yet. Once connected and enabled, verified receipts will appear here.'
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default PaymentCenterPage;
