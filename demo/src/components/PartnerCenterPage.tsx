import { useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  CreditCard,
  Gift,
  Building2,
  Send,
  AlertTriangle,
  Copy,
  Check,
} from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import type { PartnerCategory } from '../types/v22';
import { createPartnerApplication } from '../services/partnerService';
import {
  createSandboxOrderAndPay,
  getActiveSubscriptionForUser,
  summarizeCommercialRevenue,
} from '../services/monetizationService';
import { submitNestraProReferralLead } from '../services/nestraProSyncService';
import { formatVND } from '../utils/format';

interface PartnerCenterPageProps {
  initialSection?: string;
  onNavigate: (path: string) => void;
}

export default function PartnerCenterPage({ initialSection = 'overview', onNavigate }: PartnerCenterPageProps) {
  const { db, currentUser, commitDbState, showToast } = useAppStore();
  const { lang } = useLanguage();
  const [tab, setTab] = useState<'overview' | 'register' | 'dashboard' | 'plans' | 'affiliate' | 'pro'>(
    initialSection === 'register'
      ? 'register'
      : initialSection === 'dashboard'
      ? 'dashboard'
      : initialSection === 'plans'
      ? 'plans'
      : 'overview'
  );

  // Registration form
  const [bizName, setBizName] = useState('');
  const [category, setCategory] = useState<PartnerCategory>('OPERATOR');
  const [city, setCity] = useState('TP. Hồ Chí Minh');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [description, setDescription] = useState('');

  // Affiliate referral input on sandbox checkout
  const [referralInput, setReferralInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  // NESTRA Pro referral lead
  const [proOrg, setProOrg] = useState('');
  const [proPhone, setProPhone] = useState('');
  const [proEmail, setProEmail] = useState('');
  const [proRooms, setProRooms] = useState(20);
  const [proConsent, setProConsent] = useState(false);

  const activeSub = getActiveSubscriptionForUser(db, currentUser.id);
  const plans = db.subscriptionPlans || [];
  const revenue = summarizeCommercialRevenue(db);
  const myAffiliate = (db.affiliatePartners || []).find((a) => a.userId === currentUser.id) || (db.affiliatePartners || [])[0];
  const affiliateEvents = (db.affiliateReferrals || []).filter(
    (e) => myAffiliate && e.affiliatePartnerId === myAffiliate.id
  );
  const grants = db.distributionGrants || [];
  const applications = db.partnerApplications || [];
  const operators = db.operatorProfiles || [];

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createPartnerApplication(db, {
      applicantUserId: currentUser.id,
      applicantName: currentUser.fullName,
      businessName: bizName,
      category,
      city,
      phone,
      email,
      description,
      submitNow: true,
    });
    if (!res.ok) {
      showToast(res.error, 'info');
      return;
    }
    commitDbState(res.nextState, lang === 'en' ? 'Partner application submitted (Demo).' : 'Đã gửi hồ sơ đối tác (Demo).');
    setBizName('');
    setPhone('');
    setEmail('');
    setDescription('');
    setTab('dashboard');
  };

  const handleSandboxCheckout = (planId: string, cycle: 'MONTHLY' | 'ANNUAL') => {
    const res = createSandboxOrderAndPay(db, {
      buyerUserId: currentUser.id,
      organizationId: currentUser.organizationIds[0],
      planId,
      billingCycle: cycle,
      idempotencyKey: `ui-sandbox-${currentUser.id}-${planId}-${cycle}-${Date.now()}`,
      referralCode: referralInput.trim() || undefined,
    });
    if (!res.ok) {
      showToast(res.error, 'info');
      return;
    }
    commitDbState(
      res.nextState,
      lang === 'en'
        ? 'Demo sandbox order completed (NO real money charged).'
        : 'Đơn hàng DEMO SANDBOX hoàn tất (KHÔNG thu tiền thật).'
    );
  };

  const handleProReferral = (e: React.FormEvent) => {
    e.preventDefault();
    const res = submitNestraProReferralLead(db, {
      submittedByUserId: currentUser.id,
      organizationName: proOrg,
      contactName: currentUser.fullName,
      phone: proPhone,
      email: proEmail,
      estimatedRooms: proRooms,
      city,
      consentToContact: proConsent,
    });
    if (!res.ok) {
      showToast(res.error, 'info');
      return;
    }
    commitDbState(
      res.nextState,
      lang === 'en'
        ? 'NESTRA Pro referral saved in Demo mode (NOT sent externally).'
        : 'Đã ghi nhận yêu cầu tư vấn NESTRA Pro ở chế độ Demo (chưa gửi ra hệ thống ngoài).'
    );
    setProOrg('');
    setProPhone('');
    setProEmail('');
    setProConsent(false);
  };

  const copyRefCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => undefined);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const tabs = [
    { id: 'overview' as const, labelVi: 'Tổng quan đối tác', labelEn: 'Overview' },
    { id: 'register' as const, labelVi: 'Đăng ký đối tác', labelEn: 'Register' },
    { id: 'dashboard' as const, labelVi: 'Hồ sơ & Ủy quyền', labelEn: 'Applications & Grants' },
    { id: 'plans' as const, labelVi: 'Gói dịch vụ (Demo)', labelEn: 'Plans (Demo)' },
    { id: 'affiliate' as const, labelVi: 'Affiliate (Demo)', labelEn: 'Affiliate (Demo)' },
    { id: 'pro' as const, labelVi: 'Kết nối NESTRA Pro', labelEn: 'NESTRA Pro Bridge' },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
      {/* Header */}
      <div className="bg-[#102A43] text-white rounded-2xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-white/10 text-[#E5F8F2]">
            <Briefcase className="w-3.5 h-3.5" />
            {lang === 'en' ? 'NESTRA Partner Center' : 'Trung tâm Đối tác NESTRA'}
          </div>
          <h1 className="text-2xl font-bold">
            {lang === 'en'
              ? 'Operators, Agencies, Plans & Living Ecosystem'
              : 'Đơn vị vận hành, Sàn môi giới, Gói dịch vụ & Đối tác'}
          </h1>
          <p className="text-sm text-slate-300">
            {lang === 'en'
              ? 'DEMO SANDBOX mode — prices, orders, affiliate commissions, and NESTRA Pro bridge are local simulations.'
              : 'Chế độ DEMO SANDBOX — bảng giá, đơn hàng, hoa hồng affiliate và cầu nối NESTRA Pro chỉ mô phỏng cục bộ.'}
          </p>
        </div>
        <div className="bg-white/10 rounded-xl px-4 py-3 text-xs space-y-1 shrink-0">
          <p className="text-slate-300">{lang === 'en' ? 'Current plan' : 'Gói hiện tại'}</p>
          <p className="text-base font-bold text-[#E5F8F2]">{activeSub?.planTier || 'FREE'} (Demo)</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-xl text-sm font-medium transition ${
              tab === t.id
                ? 'bg-[#00A982] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:border-[#00A982]'
            }`}
          >
            {lang === 'en' ? t.labelEn : t.labelVi}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-xs text-slate-500">{lang === 'en' ? 'Operators' : 'Đơn vị vận hành'}</p>
              <p className="text-2xl font-bold text-[#102A43] mt-1">{operators.length}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-xs text-slate-500">{lang === 'en' ? 'Active Grants' : 'Ủy quyền còn hiệu lực'}</p>
              <p className="text-2xl font-bold text-[#007F64] mt-1">
                {grants.filter((g) => g.status === 'ACTIVE').length}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-xs text-slate-500">{lang === 'en' ? 'Demo Sandbox Revenue' : 'Doanh thu Demo Sandbox'}</p>
              <p className="text-xl font-bold text-amber-700 mt-1">{formatVND(revenue.demoSandboxRevenueVnd)}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <p className="text-xs text-slate-500">{lang === 'en' ? 'Verified Real Revenue' : 'Doanh thu thực đã xác thực'}</p>
              <p className="text-xl font-bold text-[#102A43] mt-1">{formatVND(revenue.verifiedRealRevenueVnd)}</p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-bold text-[#102A43] flex items-center gap-2">
              <Building2 className="w-5 h-5 text-[#00A982]" />
              {lang === 'en' ? 'Featured Operators (Demo)' : 'Đơn vị vận hành mẫu'}
            </h2>
            <div className="grid md:grid-cols-2 gap-4">
              {operators.map((op) => (
                <button
                  key={op.id}
                  onClick={() => onNavigate(`/don-vi-van-hanh/${op.slug}`)}
                  className="text-left border border-slate-200 rounded-xl p-4 hover:border-[#00A982] transition space-y-1"
                >
                  <p className="font-bold text-[#102A43]">{op.name}</p>
                  <p className="text-xs text-[#007F64]">{lang === 'en' ? op.taglineEn : op.taglineVi}</p>
                  <p className="text-xs text-slate-500">{op.city}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'register' && (
        <form onSubmit={handleRegister} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 max-w-2xl">
          <h2 className="text-lg font-bold text-[#102A43]">
            {lang === 'en' ? 'Partner Application (Demo)' : 'Đăng ký trở thành đối tác (Demo)'}
          </h2>
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
            {lang === 'en'
              ? 'Approving a partner application NEVER automatically grants an identity verification badge.'
              : 'Duyệt hồ sơ đối tác KHÔNG tự động cấp huy hiệu xác minh danh tính pháp lý.'}
          </p>
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              required
              value={bizName}
              onChange={(e) => setBizName(e.target.value)}
              placeholder={lang === 'en' ? 'Business / team name' : 'Tên đơn vị / đội ngũ'}
              className="border border-slate-200 rounded-xl px-3 py-2 text-sm"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as PartnerCategory)}
              className="border border-slate-200 rounded-xl px-3 py-2 text-sm"
            >
              <option value="OPERATOR">{lang === 'en' ? 'Rental Operator' : 'Đơn vị vận hành'}</option>
              <option value="AGENCY">{lang === 'en' ? 'Broker Agency' : 'Sàn môi giới'}</option>
              <option value="BROKER">{lang === 'en' ? 'Independent Broker' : 'Môi giới cá nhân'}</option>
              <option value="MOVING_PROVIDER">{lang === 'en' ? 'Moving Service' : 'Dịch vụ chuyển nhà'}</option>
              <option value="CLEANING_PROVIDER">{lang === 'en' ? 'Cleaning Service' : 'Dịch vụ vệ sinh'}</option>
              <option value="INTERNET_PROVIDER">{lang === 'en' ? 'Internet Provider' : 'Nhà cung cấp Internet'}</option>
            </select>
            <input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={lang === 'en' ? 'Phone' : 'Số điện thoại'}
              className="border border-slate-200 rounded-xl px-3 py-2 text-sm"
            />
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              className="border border-slate-200 rounded-xl px-3 py-2 text-sm"
            />
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder={lang === 'en' ? 'City' : 'Thành phố'}
              className="border border-slate-200 rounded-xl px-3 py-2 text-sm sm:col-span-2"
            />
          </div>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            placeholder={lang === 'en' ? 'Scope of buildings / services' : 'Mô tả quy mô tòa nhà hoặc dịch vụ'}
            className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#00A982] text-white text-sm font-semibold hover:bg-[#007F64]"
          >
            <Send className="w-4 h-4" />
            {lang === 'en' ? 'Submit application' : 'Gửi hồ sơ đối tác'}
          </button>
        </form>
      )}

      {tab === 'dashboard' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-bold text-[#102A43]">
              {lang === 'en' ? 'Partner Applications' : 'Danh sách hồ sơ đối tác'}
            </h2>
            {applications.map((a) => (
              <div key={a.id} className="border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                <div>
                  <p className="font-semibold text-[#102A43]">{a.businessName}</p>
                  <p className="text-xs text-slate-500">
                    {a.category} · {a.city} · {a.email}
                  </p>
                </div>
                <span className="self-start sm:self-center text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                  {a.status}
                </span>
              </div>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-bold text-[#102A43]">
              {lang === 'en' ? 'Listing Distribution Grants' : 'Ủy quyền phân phối tin đăng'}
            </h2>
            {grants.map((g) => (
              <div key={g.id} className="border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                <div>
                  <p className="font-semibold text-[#102A43]">
                    {g.granteeName} ← {g.grantorOwnerName}
                  </p>
                  <p className="text-xs text-slate-500">
                    {g.effectiveFrom} → {g.expiresAt} · {g.scope.join(', ')}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1 self-start sm:self-center text-xs font-semibold px-2.5 py-1 rounded-full ${
                    g.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
                  }`}
                >
                  {g.status === 'ACTIVE' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                  {g.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'plans' && (
        <div className="space-y-4">
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span>
              {lang === 'en'
                ? 'DEMO SANDBOX ONLY: No real card data is collected and no real charge occurs. Production payments require verified webhook events.'
                : 'CHỈ LÀ DEMO SANDBOX: Không thu thập thẻ, không trừ tiền thật. Thanh toán thật bắt buộc xác thực webhook phía server.'}
            </span>
            <input
              value={referralInput}
              onChange={(e) => setReferralInput(e.target.value)}
              placeholder={lang === 'en' ? 'Referral code (optional)' : 'Mã giới thiệu (tùy chọn)'}
              className="bg-white border border-amber-300 rounded-lg px-2.5 py-1 text-xs"
            />
          </div>

          <div className="grid md:grid-cols-3 lg:grid-cols-5 gap-4">
            {plans.map((p) => {
              const isCurrent = activeSub?.planId === p.id;
              return (
                <div
                  key={p.id}
                  className={`bg-white border rounded-2xl p-4 flex flex-col justify-between gap-4 ${
                    isCurrent ? 'border-[#00A982] ring-1 ring-[#00A982]' : 'border-slate-200'
                  }`}
                >
                  <div className="space-y-2">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      {p.tier}
                    </span>
                    <h3 className="font-bold text-[#102A43] text-sm">{lang === 'en' ? p.nameEn : p.nameVi}</h3>
                    <p className="text-lg font-extrabold text-[#007F64]">
                      {p.monthlyPriceVnd === 0 ? (lang === 'en' ? 'Free' : 'Miễn phí') : `${formatVND(p.monthlyPriceVnd)}/th`}
                    </p>
                    <ul className="text-xs text-slate-600 space-y-1">
                      <li>• {p.limits.maxActiveListings} {lang === 'en' ? 'listings' : 'tin hoạt động'}</li>
                      <li>• {p.limits.maxFeaturedSlots} {lang === 'en' ? 'featured slots' : 'suất nổi bật'}</li>
                      <li>• {p.limits.maxMonthlyBoosts} {lang === 'en' ? 'boosts/mo' : 'lượt đẩy tin/th'}</li>
                      <li>• {p.limits.maxTeamSeats} {lang === 'en' ? 'team seats' : 'thành viên'}</li>
                    </ul>
                  </div>
                  <button
                    onClick={() => handleSandboxCheckout(p.id, 'MONTHLY')}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold bg-[#102A43] text-white hover:bg-[#00A982] transition"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    {isCurrent
                      ? lang === 'en' ? 'Renew (Demo)' : 'Gia hạn (Demo)'
                      : lang === 'en' ? 'Try Demo Order' : 'Chọn gói (Demo)'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'affiliate' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#102A43] flex items-center gap-2">
                <Gift className="w-5 h-5 text-[#00A982]" />
                {lang === 'en' ? 'Affiliate Referral Program (Demo)' : 'Chương trình Giới thiệu Affiliate (Demo)'}
              </h2>
              <p className="text-xs text-slate-500">
                {lang === 'en'
                  ? 'No commission for clicks or signups alone. Paid orders only — no automatic real payouts.'
                  : 'Không tính hoa hồng chỉ từ click/đăng ký. Chỉ ghi nhận đơn trả phí hợp lệ — không tự động chi tiền thật.'}
              </p>
            </div>
            {myAffiliate && (
              <button
                onClick={() => copyRefCode(myAffiliate.referralCode)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E5F8F2] text-[#007F64] font-bold text-sm"
              >
                {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {myAffiliate.referralCode} ({myAffiliate.commissionRatePercent}%)
              </button>
            )}
          </div>

          <div className="space-y-2">
            {affiliateEvents.map((ev) => (
              <div key={ev.id} className="border border-slate-200 rounded-xl p-3 flex items-center justify-between text-sm">
                <div>
                  <p className="font-medium text-[#102A43]">
                    {ev.eventType} {ev.orderId ? `· ${ev.orderId}` : ''}
                  </p>
                  <p className="text-xs text-slate-500">Dedupe: {ev.dedupeKey}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-[#007F64]">{formatVND(ev.commissionAmountVnd)}</p>
                  <p className="text-[11px] text-slate-500">{ev.commissionStatus}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'pro' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 max-w-2xl">
          <div className="space-y-1">
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
              DECOUPLED_INTERFACE_ONLY · Not Connected
            </span>
            <h2 className="text-lg font-bold text-[#102A43] pt-1">
              {lang === 'en' ? 'Request NESTRA Pro Consultation' : 'Đăng ký tư vấn NESTRA Pro'}
            </h2>
            <p className="text-xs text-slate-600">
              {lang === 'en'
                ? 'NESTRA Pro is a separate professional property management product. Submitting this form requires explicit consent and NEVER auto-creates an account.'
                : 'NESTRA Pro là sản phẩm quản trị vận hành độc lập. Form này cần sự đồng ý rõ ràng và KHÔNG tự động tạo tài khoản bên hệ thống khác.'}
            </p>
          </div>
          <form onSubmit={handleProReferral} className="space-y-3">
            <input
              required
              value={proOrg}
              onChange={(e) => setProOrg(e.target.value)}
              placeholder={lang === 'en' ? 'Organization / building name' : 'Tên tổ chức / hệ thống tòa nhà'}
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm"
            />
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                required
                value={proPhone}
                onChange={(e) => setProPhone(e.target.value)}
                placeholder={lang === 'en' ? 'Phone' : 'Số điện thoại'}
                className="border border-slate-200 rounded-xl px-3 py-2 text-sm"
              />
              <input
                required
                type="email"
                value={proEmail}
                onChange={(e) => setProEmail(e.target.value)}
                placeholder="Email"
                className="border border-slate-200 rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <input
              type="number"
              min={1}
              value={proRooms}
              onChange={(e) => setProRooms(Number(e.target.value))}
              placeholder={lang === 'en' ? 'Estimated room count' : 'Số phòng dự kiến'}
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm"
            />
            <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={proConsent}
                onChange={(e) => setProConsent(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                {lang === 'en'
                  ? 'I agree to share this contact information for NESTRA Pro consultation.'
                  : 'Tôi đồng ý chia sẻ thông tin liên hệ này để đội ngũ NESTRA Pro tư vấn.'}
              </span>
            </label>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#102A43] text-white text-sm font-semibold hover:bg-[#00A982]"
            >
              {lang === 'en' ? 'Submit referral lead (Demo)' : 'Gửi yêu cầu tư vấn (Demo)'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
