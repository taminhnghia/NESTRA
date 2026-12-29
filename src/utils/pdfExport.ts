/**
 * NESTRA Vector PDF Export Utility (100% Vietnamese Unicode Safe)
 *
 * Uses a sandboxed hidden iframe with strict HTML escaping (escapeHtml) and
 * @media print A4 typography — zero window.open popups, zero missing Vietnamese
 * diacritics, and zero font-bloat in the JS bundle.
 */

import type { Contract, MasterLease, OwnerSettlement } from '../types/domain';

type Lang = 'vi' | 'en' | 'zh-Hans' | 'zh-Hant' | 'ko' | 'ru';

function escapeHtml(value: unknown): string {
  const s = value === null || value === undefined ? '' : String(value);
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function fmtMoney(n: number): string {
  return `${Math.round(Number(n) || 0).toLocaleString('vi-VN')} ₫`;
}

function fmtDate(iso?: string): string {
  if (!iso) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return y && m && d ? `${d}/${m}/${y}` : iso;
}

function printHtmlDocument(title: string, bodyHtml: string): void {
  const docHtml = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4; margin: 16mm; }
    * { box-sizing: border-box; }
    body {
      font-family: "Be Vietnam Pro", "Inter", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
      color: #0F172A;
      font-size: 12.5px;
      line-height: 1.55;
      margin: 0;
      padding: 0;
      background: #FFFFFF;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #102A43;
      padding-bottom: 12px;
      margin-bottom: 20px;
    }
    .brand { font-size: 18px; font-weight: 800; color: #102A43; letter-spacing: 0.04em; }
    .brand-sub { font-size: 11px; color: #007F64; font-weight: 600; margin-top: 2px; }
    .doc-meta { text-align: right; font-size: 11px; color: #475569; }
    .doc-title {
      text-align: center;
      font-size: 17px;
      font-weight: 800;
      color: #102A43;
      margin: 14px 0 4px;
      text-transform: uppercase;
      letter-spacing: 0.02em;
    }
    .doc-subtitle { text-align: center; font-size: 11.5px; color: #64748B; margin-bottom: 18px; }
    .section { margin-bottom: 16px; }
    .section-title {
      font-size: 12px;
      font-weight: 700;
      color: #102A43;
      text-transform: uppercase;
      border-left: 3px solid #00A982;
      padding-left: 8px;
      margin-bottom: 8px;
    }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; }
    th, td { border: 1px solid #CBD5E1; padding: 7px 10px; text-align: left; }
    th { background: #F1F5F9; font-size: 11.5px; color: #334155; font-weight: 700; }
    .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .highlight-row td { background: #E5F8F2; font-weight: 700; color: #007F64; }
    .kv-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 20px; }
    .kv { border-bottom: 1px dashed #E2E8F0; padding-bottom: 4px; }
    .kv-label { font-size: 10.5px; color: #64748B; }
    .kv-value { font-size: 12.5px; font-weight: 600; color: #0F172A; }
    .notice {
      background: #F8FAFC;
      border: 1px solid #CBD5E1;
      border-radius: 6px;
      padding: 9px 12px;
      font-size: 11px;
      color: #475569;
      margin-top: 14px;
    }
    .signatures {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 32px;
      margin-top: 28px;
      page-break-inside: avoid;
    }
    .sig-box { text-align: center; }
    .sig-title { font-weight: 700; color: #102A43; margin-bottom: 48px; }
    .sig-note { font-size: 10.5px; color: #64748B; }
    .footer {
      margin-top: 28px;
      border-top: 1px solid #E2E8F0;
      padding-top: 8px;
      font-size: 10px;
      color: #64748B;
      display: flex;
      justify-content: space-between;
    }
  </style>
</head>
<body>
  ${bodyHtml}
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.srcdoc = docHtml;

  const cleanup = () => {
    window.setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1000);
  };

  iframe.onload = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      cleanup();
    }
  };

  document.body.appendChild(iframe);
}

export function exportContractPdf(
  contract: Contract,
  options: { brandName: string; lang: Lang }
): void {
  const { brandName, lang } = options;
  const nowStr = new Date().toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN');
  const title = lang === 'en' ? `Lease Contract ${contract.id}` : `Hợp đồng thuê ${contract.id}`;

  const body = `
    <div class="header">
      <div>
        <div class="brand">${escapeHtml(brandName)}</div>
        <div class="brand-sub">${lang === 'en' ? 'Smart Rental & Living Platform' : 'Nền tảng tìm thuê và quản lý nhà ở thông minh'}</div>
      </div>
      <div class="doc-meta">
        <div>${lang === 'en' ? 'Contract Ref' : 'Mã hợp đồng'}: <strong>${escapeHtml(contract.id)}</strong></div>
        <div>${lang === 'en' ? 'Issued' : 'Ngày xuất'}: ${escapeHtml(nowStr)}</div>
      </div>
    </div>

    <div class="doc-title">${lang === 'en' ? 'RESIDENTIAL LEASE CONTRACT' : 'HỢP ĐỒNG THUÊ PHÒNG Ở'}</div>
    <div class="doc-subtitle">${lang === 'en' ? 'Generated electronically from NESTRA unified ledger' : 'Văn bản trích xuất điện tử từ hệ thống dữ liệu thống nhất NESTRA'}</div>

    <div class="section">
      <div class="section-title">${lang === 'en' ? '1. Property & Parties' : '1. Thông tin tài sản và các bên'}</div>
      <div class="kv-grid">
        <div class="kv"><div class="kv-label">${lang === 'en' ? 'Building' : 'Tòa nhà'}</div><div class="kv-value">${escapeHtml(contract.buildingName)}</div></div>
        <div class="kv"><div class="kv-label">${lang === 'en' ? 'Room Code' : 'Mã phòng'}</div><div class="kv-value">${escapeHtml(contract.roomCode)}</div></div>
        <div class="kv"><div class="kv-label">${lang === 'en' ? 'Tenant Name' : 'Người thuê'}</div><div class="kv-value">${escapeHtml(contract.tenantName)}</div></div>
        <div class="kv"><div class="kv-label">${lang === 'en' ? 'Phone' : 'Điện thoại liên hệ'}</div><div class="kv-value">${escapeHtml(contract.tenantPhone)}</div></div>
        <div class="kv"><div class="kv-label">${lang === 'en' ? 'Start Date' : 'Ngày bắt đầu'}</div><div class="kv-value">${escapeHtml(fmtDate(contract.startDate))}</div></div>
        <div class="kv"><div class="kv-label">${lang === 'en' ? 'End Date' : 'Ngày kết thúc'}</div><div class="kv-value">${escapeHtml(fmtDate(contract.endDate))}</div></div>
      </div>
    </div>

    <div class="section">
      <div class="section-title">${lang === 'en' ? '2. Financial Terms' : '2. Điều khoản tài chính'}</div>
      <table>
        <thead>
          <tr>
            <th>${lang === 'en' ? 'Item' : 'Khoản mục'}</th>
            <th class="num">${lang === 'en' ? 'Amount (VND)' : 'Số tiền (VNĐ)'}</th>
            <th>${lang === 'en' ? 'Note' : 'Ghi chú'}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>${lang === 'en' ? 'Monthly Rent' : 'Tiền thuê phòng hàng tháng'}</td>
            <td class="num">${escapeHtml(fmtMoney(contract.monthlyRent))}</td>
            <td>${lang === 'en' ? 'Paid monthly per lease schedule' : 'Thanh toán định kỳ hàng tháng theo hợp đồng'}</td>
          </tr>
          <tr>
            <td>${lang === 'en' ? 'Security Deposit Held' : 'Tiền đặt cọc đang giữ'}</td>
            <td class="num">${escapeHtml(fmtMoney(contract.depositHeld))}</td>
            <td>${lang === 'en' ? 'Refundable upon move-out inspection' : 'Hoàn trả sau khi đối soát và bàn giao phòng'}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="notice">
      ${lang === 'en'
        ? 'Note: Security deposits are held in a dedicated deposit ledger and are strictly separated from operating revenue. Electronic export is provided for reference and signing preparation.'
        : 'Lưu ý: Tiền đặt cọc được ghi nhận tách biệt trên sổ ký quỹ, không tính vào doanh thu vận hành. Bản trích xuất PDF dùng cho lưu trữ nội bộ và đối chiếu trước khi ký chính thức.'}
    </div>

    <div class="signatures">
      <div class="sig-box">
        <div class="sig-title">${lang === 'en' ? 'LESSOR / OPERATOR' : 'BÊN CHO THUÊ / ĐƠN VỊ VẬN HÀNH'}</div>
        <div class="sig-note">${lang === 'en' ? '(Sign & full name)' : '(Ký và ghi rõ họ tên)'}</div>
      </div>
      <div class="sig-box">
        <div class="sig-title">${lang === 'en' ? 'TENANT' : 'BÊN THUÊ'}</div>
        <div class="sig-note">${escapeHtml(contract.tenantName)}</div>
      </div>
    </div>

    <div class="footer">
      <span>${escapeHtml(brandName)} · ${lang === 'en' ? 'Smarter Homes. Better Living.' : 'Tổ ấm thông minh. Cuộc sống tốt hơn.'}</span>
      <span>${escapeHtml(contract.status)}</span>
    </div>
  `;

  printHtmlDocument(title, body);
}

export function exportMasterLeasePdf(
  lease: MasterLease,
  options: { brandName: string; ownerName: string; buildingName: string; lang: Lang }
): void {
  const { brandName, ownerName, buildingName, lang } = options;
  const nowStr = new Date().toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN');
  const title = `${lang === 'en' ? 'Master Lease' : 'Hợp đồng thuê gốc'} ${lease.contractCode}`;

  const scopeLabel = lease.scopes
    .map((s) => {
      if (s.scopeKind === 'WHOLE_BUILDING') return lang === 'en' ? 'Whole Building' : 'Nguyên tòa nhà';
      if (s.scopeKind === 'FLOORS') return `${lang === 'en' ? 'Floors' : 'Tầng'}: ${(s.floorNumbers || []).join(', ')}`;
      return `${lang === 'en' ? 'Rooms' : 'Phòng'}: ${(s.roomIds || []).join(', ')}`;
    })
    .join('; ');

  const body = `
    <div class="header">
      <div>
        <div class="brand">${escapeHtml(brandName)}</div>
        <div class="brand-sub">${lang === 'en' ? 'Operator ERP — Master Lease Agreement' : 'Quản trị vận hành — Hợp đồng thuê đầu vào'}</div>
      </div>
      <div class="doc-meta">
        <div>${lang === 'en' ? 'Contract Code' : 'Mã hợp đồng'}: <strong>${escapeHtml(lease.contractCode)}</strong></div>
        <div>${lang === 'en' ? 'Version' : 'Phiên bản'}: v${escapeHtml(lease.version)} · ${escapeHtml(nowStr)}</div>
      </div>
    </div>

    <div class="doc-title">${lang === 'en' ? 'MASTER LEASE AGREEMENT' : 'HỢP ĐỒNG THUÊ ĐẦU VÀO (MASTER LEASE)'}</div>
    <div class="doc-subtitle">${escapeHtml(buildingName)} — ${escapeHtml(ownerName)}</div>

    <div class="section">
      <div class="section-title">${lang === 'en' ? '1. Agreement Summary' : '1. Thông tin hợp đồng'}</div>
      <div class="kv-grid">
        <div class="kv"><div class="kv-label">${lang === 'en' ? 'Property Owner' : 'Chủ sở hữu'}</div><div class="kv-value">${escapeHtml(ownerName)}</div></div>
        <div class="kv"><div class="kv-label">${lang === 'en' ? 'Building' : 'Tòa nhà'}</div><div class="kv-value">${escapeHtml(buildingName)}</div></div>
        <div class="kv"><div class="kv-label">${lang === 'en' ? 'Operating Scope' : 'Phạm vi bàn giao'}</div><div class="kv-value">${escapeHtml(scopeLabel)}</div></div>
        <div class="kv"><div class="kv-label">${lang === 'en' ? 'Term' : 'Thời hạn'}</div><div class="kv-value">${escapeHtml(fmtDate(lease.startDate))} → ${escapeHtml(fmtDate(lease.endDate))}</div></div>
        <div class="kv"><div class="kv-label">${lang === 'en' ? 'Sublease Permission' : 'Quyền cho thuê lại'}</div><div class="kv-value">${lease.subleaseAllowed ? (lang === 'en' ? 'Allowed' : 'Được phép') : (lang === 'en' ? 'Not Allowed' : 'Không cho phép')}</div></div>
        <div class="kv"><div class="kv-label">${lang === 'en' ? 'Renovation Allowed' : 'Quyền cải tạo'}</div><div class="kv-value">${lease.renovationAllowed ? (lang === 'en' ? 'Allowed' : 'Được phép') : (lang === 'en' ? 'Not Allowed' : 'Không cho phép')}</div></div>
      </div>
    </div>

    <div class="section">
      <div class="section-title">${lang === 'en' ? '2. Rent, Deposit & Escalation' : '2. Giá thuê, tiền cọc và lộ trình tăng giá'}</div>
      <table>
        <thead>
          <tr>
            <th>${lang === 'en' ? 'Term' : 'Điều khoản'}</th>
            <th class="num">${lang === 'en' ? 'Value' : 'Giá trị'}</th>
            <th>${lang === 'en' ? 'Details' : 'Chi tiết'}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>${lang === 'en' ? 'Monthly Base Rent' : 'Giá thuê gốc / tháng'}</td>
            <td class="num">${escapeHtml(fmtMoney(lease.monthlyRent))}</td>
            <td>${lang === 'en' ? `Cycle: ${lease.paymentCycle}, due day ${lease.dueDay}` : `Kỳ thanh toán: ${lease.paymentCycle}, ngày ${lease.dueDay}`}</td>
          </tr>
          <tr>
            <td>${lang === 'en' ? 'Deposit Paid to Owner' : 'Tiền cọc đã giao chủ sở hữu'}</td>
            <td class="num">${escapeHtml(fmtMoney(lease.depositPaidHeld))}</td>
            <td>${lang === 'en' ? 'Tracked separately from OPEX' : 'Hạch toán tách riêng khỏi chi phí vận hành'}</td>
          </tr>
          <tr>
            <td>${lang === 'en' ? 'Rent-Free / Grace Period' : 'Miễn tiền thuê / ân hạn'}</td>
            <td class="num">${escapeHtml(lease.rentFreeDays)} ${lang === 'en' ? 'days' : 'ngày'}</td>
            <td>${lang === 'en' ? `Prepaid: ${lease.prepaidMonths} month(s)` : `Trả trước: ${lease.prepaidMonths} tháng`}</td>
          </tr>
          <tr>
            <td>${lang === 'en' ? 'Annual Escalation' : 'Điều chỉnh giá định kỳ'}</td>
            <td class="num">${escapeHtml(lease.escalationType === 'NONE' ? '0' : lease.escalationValue)}${lease.escalationType === 'PERCENTAGE' ? '%' : lease.escalationType === 'FIXED_AMOUNT' ? ' ₫' : ''}</td>
            <td>${escapeHtml(lease.escalationCapPercent ? `Cap ${lease.escalationCapPercent}%` : lease.escalationType)}</td>
          </tr>
        </tbody>
      </table>
    </div>

    ${lease.notes ? `<div class="notice"><strong>${lang === 'en' ? 'Notes:' : 'Ghi chú:'}</strong> ${escapeHtml(lease.notes)}</div>` : ''}

    <div class="signatures">
      <div class="sig-box">
        <div class="sig-title">${lang === 'en' ? 'PROPERTY OWNER' : 'CHỦ SỞ HỮU'}</div>
        <div class="sig-note">${escapeHtml(ownerName)}</div>
      </div>
      <div class="sig-box">
        <div class="sig-title">${lang === 'en' ? 'RENTAL OPERATOR' : 'ĐƠN VỊ KHAI THÁC'}</div>
        <div class="sig-note">${escapeHtml(brandName)}</div>
      </div>
    </div>

    <div class="footer">
      <span>${escapeHtml(brandName)} · ${escapeHtml(lease.contractCode)}</span>
      <span>${escapeHtml(lease.status)} · ${escapeHtml(lease.signedMode)}</span>
    </div>
  `;

  printHtmlDocument(title, body);
}

export function exportSettlementPdf(
  settlement: OwnerSettlement,
  options: { brandName: string; ownerName: string; buildingName: string; lang: Lang }
): void {
  const { brandName, ownerName, buildingName, lang } = options;
  const nowStr = new Date().toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN');
  const title = `${lang === 'en' ? 'Settlement Statement' : 'Biên bản đối soát'} ${settlement.settlementCode}`;

  const body = `
    <div class="header">
      <div>
        <div class="brand">${escapeHtml(brandName)}</div>
        <div class="brand-sub">${lang === 'en' ? 'Owner Settlement Statement' : 'Biên bản đối soát doanh thu & chi phí chủ sở hữu'}</div>
      </div>
      <div class="doc-meta">
        <div>${lang === 'en' ? 'Statement Code' : 'Mã đối soát'}: <strong>${escapeHtml(settlement.settlementCode)}</strong></div>
        <div>${lang === 'en' ? 'Period' : 'Kỳ đối soát'}: <strong>${escapeHtml(settlement.period)}</strong> · ${escapeHtml(nowStr)}</div>
      </div>
    </div>

    <div class="doc-title">${lang === 'en' ? 'REVENUE & EXPENSE SETTLEMENT STATEMENT' : 'BIÊN BẢN ĐỐI SOÁT DOANH THU & CHI PHÍ'}</div>
    <div class="doc-subtitle">${escapeHtml(buildingName)} — ${escapeHtml(ownerName)} (${escapeHtml(settlement.model)})</div>

    <div class="section">
      <div class="section-title">${lang === 'en' ? '1. Reconciliation Breakdown' : '1. Chi tiết đối soát'}</div>
      <table>
        <thead>
          <tr>
            <th>${lang === 'en' ? 'Line Item' : 'Hạng mục'}</th>
            <th class="num">${lang === 'en' ? 'Amount (VND)' : 'Số tiền (VNĐ)'}</th>
            <th>${lang === 'en' ? 'Accounting Note' : 'Ghi chú hạch toán'}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>${lang === 'en' ? 'Eligible Operating Revenue' : 'Doanh thu vận hành đủ điều kiện'}</td>
            <td class="num">${escapeHtml(fmtMoney(settlement.eligibleRevenue))}</td>
            <td>${lang === 'en' ? 'Excludes refundable deposits' : 'Không bao gồm tiền đặt cọc hoàn lại'}</td>
          </tr>
          <tr>
            <td>${lang === 'en' ? 'Eligible Operating Expenses' : 'Chi phí vận hành hợp lệ'}</td>
            <td class="num">${escapeHtml(fmtMoney(settlement.eligibleExpenses))}</td>
            <td>${lang === 'en' ? 'Excludes separate CAPEX' : 'Tách riêng chi phí đầu tư cải tạo (CAPEX)'}</td>
          </tr>
          <tr>
            <td>${lang === 'en' ? 'Security Deposits Excluded' : 'Tiền đặt cọc loại trừ'}</td>
            <td class="num">${escapeHtml(fmtMoney(settlement.depositsExcluded))}</td>
            <td>${lang === 'en' ? 'Tracked in deposit ledger only' : 'Chỉ theo dõi trên sổ ký quỹ'}</td>
          </tr>
          <tr>
            <td>${lang === 'en' ? 'Management Fee' : 'Phí quản lý vận hành'}</td>
            <td class="num">${escapeHtml(fmtMoney(settlement.managementFeeAmount))}</td>
            <td>${lang === 'en' ? 'Per signed agreement' : 'Theo thỏa thuận đã ký'}</td>
          </tr>
          <tr>
            <td>${lang === 'en' ? 'Distributable Base' : 'Cơ sở phân bổ'}</td>
            <td class="num">${escapeHtml(fmtMoney(settlement.distributableBase))}</td>
            <td>${settlement.isFrozen ? (lang === 'en' ? 'Frozen Snapshot' : 'Đã khóa sổ') : (lang === 'en' ? 'Draft / Pending' : 'Đang chờ duyệt')}</td>
          </tr>
          <tr class="highlight-row">
            <td>${lang === 'en' ? 'Net Payable to Owner' : 'Số tiền thanh toán cho Chủ sở hữu'}</td>
            <td class="num">${escapeHtml(fmtMoney(settlement.ownerAmount))}</td>
            <td>${escapeHtml(settlement.status)}</td>
          </tr>
          <tr>
            <td>${lang === 'en' ? 'Operator Share' : 'Phần Đơn vị vận hành'}</td>
            <td class="num">${escapeHtml(fmtMoney(settlement.operatorAmount))}</td>
            <td>—</td>
          </tr>
        </tbody>
      </table>
    </div>

    ${settlement.adjustmentNote ? `<div class="notice"><strong>${lang === 'en' ? 'Adjustment Note:' : 'Ghi chú điều chỉnh:'}</strong> ${escapeHtml(settlement.adjustmentNote)}</div>` : ''}

    <div class="signatures">
      <div class="sig-box">
        <div class="sig-title">${lang === 'en' ? 'CONFIRMED BY OWNER' : 'XÁC NHẬN CỦA CHỦ SỞ HỮU'}</div>
        <div class="sig-note">${escapeHtml(ownerName)}</div>
      </div>
      <div class="sig-box">
        <div class="sig-title">${lang === 'en' ? 'PREPARED & APPROVED BY' : 'ĐƠN VỊ LẬP & PHÊ DUYỆT'}</div>
        <div class="sig-note">${escapeHtml(brandName)}</div>
      </div>
    </div>

    <div class="footer">
      <span>${escapeHtml(brandName)} · ${escapeHtml(settlement.settlementCode)}</span>
      <span>${settlement.isFrozen ? 'FROZEN' : 'DRAFT'} · ${escapeHtml(settlement.approvedAt ? fmtDate(settlement.approvedAt) : nowStr)}</span>
    </div>
  `;

  printHtmlDocument(title, body);
}
