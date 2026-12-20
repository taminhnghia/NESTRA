import { useMemo, useRef, useState } from 'react';
import { ShieldCheck, RotateCcw, Download, Upload, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { runDatabaseIntegrityCheck } from '../services/integrityService';
import { INTEGRATION_REGISTRY } from '../data/demoDatabase';
import { ECOSYSTEM_MODULES } from '../config/brand';
import type { BrandOverrides, FeatureFlags } from '../types/saas';

type AdminTab = 'system' | 'verify' | 'integrity' | 'brand' | 'data';

const FLAG_LABELS: Record<keyof FeatureFlags, string> = {
  ENABLE_AI: 'NESTRA AI (Tìm phòng hội thoại)',
  ENABLE_MAPS: 'Bản đồ & khám phá khu vực',
  ENABLE_PAYMENTS: 'Thanh toán hóa đơn (Demo)',
  ENABLE_VIDEO: 'NESTRA Reels (Video review)',
  ENABLE_ROOMMATE: 'Tìm người ở ghép',
  ENABLE_SERVICES: 'Dịch vụ sinh hoạt',
  ENABLE_DEMO_MODE: 'Chế độ dữ liệu DEMO & đổi vai trò',
};

export function AdminPortalPage() {
  const {
    db,
    storageBackend,
    allListingsIncludingStale,
    toggleFeatureFlag,
    toggleVerify,
    saveBrandSettings,
    resetBrandSettings,
    exportBackupJson,
    importBackupJson,
    resetDemoData,
  } = useAppStore();

  const [tab, setTab] = useState<AdminTab>('system');
  const [draftBrand, setDraftBrand] = useState<BrandOverrides>(db.brandSettings);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [importError, setImportError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const integrityIssues = useMemo(() => runDatabaseIntegrityCheck(db), [db]);

  const handleSaveBrand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftBrand.name.trim()) return;
    saveBrandSettings({ ...draftBrand, name: draftBrand.name.trim() });
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importBackupJson(String(reader.result || ''));
      setImportError(res.ok ? '' : res.error || 'Không thể nhập tệp JSON.');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="bg-[#F6F8FB] min-h-[calc(100vh-4rem)] py-8 md:py-10">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-6">
        <div>
          <div className="text-xs font-medium text-[#64748B] mb-1">
            {db.brandSettings.name} Super Admin · Lưu trữ cục bộ: {storageBackend.toUpperCase()} · Schema v{db.schemaVersion}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
            Quản trị hệ thống & dữ liệu thống nhất
          </h1>
        </div>

        {/* Navigation tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[#E2E8F0]">
          {(
            [
              { id: 'system', label: 'Tính năng & Tích hợp' },
              { id: 'verify', label: 'Kiểm duyệt NESTRA Verify' },
              { id: 'integrity', label: `Toàn vẹn dữ liệu (${integrityIssues.length})` },
              { id: 'brand', label: 'Cấu hình thương hiệu' },
              { id: 'data', label: 'Sao lưu & Migration' },
            ] as { id: AdminTab; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-4 py-2.5 text-sm font-medium rounded-t-lg border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id
                  ? 'border-[#0057C2] text-[#0057C2] bg-white font-semibold'
                  : 'border-transparent text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Platform KPIs strictly derived live from state */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
            <div className="text-xs text-[#64748B]">Tổ chức / Tòa nhà</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#0F172A] tabular-nums">
              {db.organizations.length} / {db.buildings.length}
            </div>
          </div>
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
            <div className="text-xs text-[#64748B]">Tổng số phòng</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#0F172A] tabular-nums">
              {db.rooms.length}
            </div>
          </div>
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
            <div className="text-xs text-[#64748B]">Hợp đồng</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#0F172A] tabular-nums">
              {db.contracts.length}
            </div>
          </div>
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
            <div className="text-xs text-[#64748B]">Tin đã Verify</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#0057C2] tabular-nums">
              {allListingsIncludingStale.filter((l) => l.verified).length}/{allListingsIncludingStale.length}
            </div>
          </div>
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
            <div className="text-xs text-[#64748B]">Giao dịch Payment</div>
            <div className="mt-1 font-display text-2xl font-bold text-emerald-700 tabular-nums">
              {db.payments.length}
            </div>
          </div>
        </div>

        {/* SYSTEM TAB */}
        {tab === 'system' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">Feature Flags</h2>
              <div className="divide-y divide-[#F1F5F9]">
                {(Object.keys(db.featureFlags) as (keyof FeatureFlags)[]).map((key) => {
                  const enabled = db.featureFlags[key];
                  return (
                    <div key={key} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#0F172A]">{FLAG_LABELS[key]}</div>
                        <div className="text-[11px] font-mono text-[#64748B]">{key}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleFeatureFlag(key)}
                        className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer shrink-0 ${
                          enabled
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-[#F1F5F9] text-[#64748B] border border-[#CBD5E1]'
                        }`}
                      >
                        {enabled ? 'Đang bật' : 'Đã tắt'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden">
              <div className="p-5 border-b border-[#E2E8F0]">
                <h2 className="font-display text-lg font-bold text-[#0F172A]">Tình trạng tích hợp dịch vụ</h2>
                <p className="text-xs text-[#64748B] mt-0.5">Trạng thái trung thực — không giả lập Connected khi chưa có API keys.</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] text-sm">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs text-[#64748B]">
                    <tr>
                      <th className="text-left px-5 py-3 font-semibold">Dịch vụ</th>
                      <th className="text-left px-5 py-3 font-semibold">Biến môi trường</th>
                      <th className="text-left px-5 py-3 font-semibold">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {INTEGRATION_REGISTRY.map((item) => (
                      <tr key={item.name}>
                        <td className="px-5 py-3">
                          <div className="font-medium text-[#0F172A]">{item.name}</div>
                          <div className="text-xs text-[#64748B]">{item.purpose}</div>
                        </td>
                        <td className="px-5 py-3 text-xs font-mono text-[#475569]">{item.envVar}</td>
                        <td className="px-5 py-3">
                          <span className={`text-xs font-semibold px-2.5 py-1 rounded-md whitespace-nowrap ${
                            item.status === 'Demo' ? 'bg-[#EEF4FC] text-[#0057C2]' : 'bg-[#F1F5F9] text-[#64748B]'
                          }`}>
                            {item.status === 'Demo' ? 'Demo' : 'Chưa cấu hình'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="lg:col-span-12 bg-white border border-[#E2E8F0] rounded-2xl p-6">
              <h2 className="font-display text-lg font-bold text-[#0F172A] mb-4">Hệ sinh thái {db.brandSettings.name}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {ECOSYSTEM_MODULES.map((mod) => (
                  <div key={mod.key} className="p-3.5 border border-[#E2E8F0] rounded-xl">
                    <div className="text-sm font-semibold text-[#0F172A]">{mod.name}</div>
                    <div className="text-xs text-[#64748B] mt-1">{mod.description}</div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* VERIFY TAB */}
        {tab === 'verify' && (
          <section className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-[#E2E8F0]">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">Kiểm duyệt nhãn xác thực NESTRA Verify</h2>
            </div>
            <div className="divide-y divide-[#F1F5F9]">
              {allListingsIncludingStale.map((item) => (
                <div key={item.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#0F172A] truncate">{item.title}</div>
                    <div className="text-xs text-[#64748B]">
                      {item.roomCode} · {item.district}, {item.city} · {item.isStaleHidden ? 'Đang tạm ẩn (>7 ngày)' : item.roomStatus}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleVerify(item.id)}
                    className={`h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
                      item.verified
                        ? 'bg-[#EEF4FC] text-[#0057C2] border border-[#BFDBFE] hover:bg-red-50 hover:text-red-700'
                        : 'bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1] hover:bg-[#0057C2] hover:text-white'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {item.verified ? 'Đã xác thực (Thu hồi)' : 'Cấp xác thực Verify'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* INTEGRITY TAB */}
        {tab === 'integrity' && (
          <div className="space-y-4">
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2">
                {integrityIssues.length === 0 ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                )}
                <h2 className="font-display text-lg font-bold text-[#0F172A]">
                  {integrityIssues.length === 0
                    ? 'Tất cả liên kết dữ liệu hợp lệ (0 lỗi)'
                    : `Phát hiện ${integrityIssues.length} vấn đề toàn vẹn dữ liệu`}
                </h2>
              </div>
              {integrityIssues.length === 0 ? (
                <p className="text-sm text-[#475569]">
                  Mọi phòng OCCUPIED đều có hợp đồng hiệu lực, không có hợp đồng chồng lấn, không có hóa đơn trùng kỳ và sổ cái thanh toán khớp hoàn toàn.
                </p>
              ) : (
                <ul className="divide-y divide-[#F1F5F9] text-sm">
                  {integrityIssues.map((iss) => (
                    <li key={iss.id} className="py-2.5 flex items-start gap-2.5">
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded shrink-0 ${iss.severity === 'error' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}>
                        {iss.category}
                      </span>
                      <span className="text-[#334155]">{iss.message}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-3">
              <h3 className="font-display text-base font-bold text-[#0F172A]">Nhật ký hệ thống gần nhất (Audit Log)</h3>
              <ul className="divide-y divide-[#F1F5F9] text-xs">
                {db.auditLogs.slice(0, 12).map((log) => (
                  <li key={log.id} className="py-2.5 flex flex-wrap justify-between gap-2">
                    <span>
                      <strong className="text-[#0F172A]">{log.actorName}</strong> · {log.summary}
                    </span>
                    <span className="text-[#94A3B8] tabular-nums">{log.createdAt.slice(0, 16).replace('T', ' ')}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}

        {/* BRAND TAB */}
        {tab === 'brand' && (
          <section className="max-w-2xl bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-[#0F172A]">Cấu hình nhận diện thương hiệu</h2>
            <form onSubmit={handleSaveBrand} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">Tên thương hiệu</label>
                <input type="text" value={draftBrand.name} onChange={(e) => setDraftBrand((p) => ({ ...p, name: e.target.value }))} className="w-full h-11 px-3.5 border border-[#E2E8F0] rounded-xl text-sm" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">Tagline VI</label>
                  <input type="text" value={draftBrand.taglineVi} onChange={(e) => setDraftBrand((p) => ({ ...p, taglineVi: e.target.value }))} className="w-full h-11 px-3.5 border border-[#E2E8F0] rounded-xl text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">Tagline EN</label>
                  <input type="text" value={draftBrand.taglineEn} onChange={(e) => setDraftBrand((p) => ({ ...p, taglineEn: e.target.value }))} className="w-full h-11 px-3.5 border border-[#E2E8F0] rounded-xl text-sm" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">Email hỗ trợ</label>
                  <input type="email" value={draftBrand.supportEmail} onChange={(e) => setDraftBrand((p) => ({ ...p, supportEmail: e.target.value }))} className="w-full h-11 px-3.5 border border-[#E2E8F0] rounded-xl text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">Hotline</label>
                  <input type="text" value={draftBrand.hotline} onChange={(e) => setDraftBrand((p) => ({ ...p, hotline: e.target.value }))} className="w-full h-11 px-3.5 border border-[#E2E8F0] rounded-xl text-sm tabular-nums" />
                </div>
              </div>
              <div className="pt-2 flex flex-wrap gap-3">
                <button type="submit" className="h-10 px-5 rounded-lg bg-[#0057C2] hover:bg-[#004299] text-white text-sm font-semibold cursor-pointer">
                  Lưu thay đổi
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetBrandSettings();
                    setDraftBrand({
                      name: 'NESTRA',
                      taglineVi: 'Tổ ấm thông minh. Cuộc sống tốt hơn.',
                      taglineEn: 'Smarter Homes. Better Living.',
                      supportEmail: 'hotro@nestra.vn',
                      hotline: '1900 6868',
                    });
                  }}
                  className="h-10 px-4 rounded-lg border border-[#E2E8F0] text-sm text-[#475569] cursor-pointer"
                >
                  Khôi phục mặc định
                </button>
              </div>
            </form>
          </section>
        )}

        {/* DATA BACKUP & MIGRATION TAB */}
        {tab === 'data' && (
          <div className="space-y-5 max-w-2xl">
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">Sao lưu, Khôi phục & Reset Demo</h2>
              <p className="text-sm text-[#475569] leading-relaxed">
                Dữ liệu Demo V1.1 được lưu trong <strong>{storageBackend.toUpperCase()}</strong> (namespace <code>nestra_v2</code>). Các key V1.0 cũ vẫn được giữ nguyên để đảm bảo an toàn khi migration.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={exportBackupJson} className="h-10 px-4 rounded-lg bg-[#0057C2] hover:bg-[#004299] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer">
                  <Download className="w-4 h-4" />
                  Xuất JSON sao lưu
                </button>
                <button type="button" onClick={() => fileInputRef.current?.click()} className="h-10 px-4 rounded-lg border border-[#E2E8F0] hover:bg-[#F8FAFC] text-[#334155] text-sm font-medium inline-flex items-center gap-2 cursor-pointer">
                  <Upload className="w-4 h-4" />
                  Nhập & Khôi phục JSON
                </button>
                <input ref={fileInputRef} type="file" accept=".json,application/json" onChange={handleImportFile} className="hidden" />

                {!confirmResetOpen ? (
                  <button type="button" onClick={() => setConfirmResetOpen(true)} className="h-10 px-4 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 text-sm font-medium inline-flex items-center gap-2 cursor-pointer">
                    <RotateCcw className="w-4 h-4" />
                    Reset dữ liệu Demo
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        resetDemoData();
                        setConfirmResetOpen(false);
                      }}
                      className="h-10 px-4 rounded-lg bg-red-600 text-white text-sm font-semibold cursor-pointer"
                    >
                      Xác nhận Reset
                    </button>
                    <button type="button" onClick={() => setConfirmResetOpen(false)} className="h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm cursor-pointer">
                      Hủy
                    </button>
                  </div>
                )}
              </div>
              {importError && <p className="text-xs text-red-600">{importError}</p>}
            </section>

            {db.migrationReport && (
              <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-2 text-xs">
                <h3 className="font-display text-base font-bold text-[#0F172A]">Báo cáo Migration từ V1.0</h3>
                <p className="text-[#475569]">
                  Tìm thấy {db.migrationReport.sourceKeysFound.length} key cũ · Bỏ qua {db.migrationReport.skippedDuplicates} trùng lặp · Lỗi: {db.migrationReport.errors.length}.
                </p>
                <div className="font-mono text-[#64748B]">
                  {db.migrationReport.sourceKeysFound.join(', ')}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
