import { useState } from 'react';
import { ShieldCheck, RotateCcw, Download } from 'lucide-react';
import type { RentalListing } from '../types/rental';
import type { BrandOverrides, DemoDatabaseState, FeatureFlags } from '../types/saas';
import { INTEGRATION_REGISTRY } from '../data/demoDatabase';
import { ECOSYSTEM_MODULES } from '../config/brand';

interface AdminPortalPageProps {
  brandOverrides: BrandOverrides;
  listings: RentalListing[];
  db: DemoDatabaseState;
  onToggleFeatureFlag: (flag: keyof FeatureFlags) => void;
  onToggleListingVerify: (listingId: string) => void;
  onSaveBrandOverrides: (next: BrandOverrides) => void;
  onResetBrandOverrides: () => void;
  onResetAllDemoData: () => void;
  onExportBackup: () => void;
}

type AdminTab = 'system' | 'verify' | 'brand' | 'data';

const FLAG_LABELS: Record<keyof FeatureFlags, string> = {
  ENABLE_AI: 'NESTRA AI (Tìm phòng hội thoại)',
  ENABLE_MAPS: 'Bản đồ & khám phá khu vực',
  ENABLE_PAYMENTS: 'Thanh toán hóa đơn (Demo)',
  ENABLE_VIDEO: 'NESTRA Reels (Video review)',
  ENABLE_ROOMMATE: 'Tìm người ở ghép',
  ENABLE_SERVICES: 'Dịch vụ sinh hoạt',
  ENABLE_DEMO_MODE: 'Chế độ dữ liệu DEMO',
};

export function AdminPortalPage({
  brandOverrides,
  listings,
  db,
  onToggleFeatureFlag,
  onToggleListingVerify,
  onSaveBrandOverrides,
  onResetBrandOverrides,
  onResetAllDemoData,
  onExportBackup,
}: AdminPortalPageProps) {
  const [tab, setTab] = useState<AdminTab>('system');
  const [draftBrand, setDraftBrand] = useState<BrandOverrides>(brandOverrides);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const handleSaveBrand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftBrand.name.trim()) return;
    onSaveBrandOverrides({
      ...draftBrand,
      name: draftBrand.name.trim(),
    });
  };

  return (
    <div className="bg-[#F6F8FB] min-h-[calc(100vh-4rem)] py-8 md:py-10">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-6">
        <div>
          <div className="text-xs font-medium text-[#64748B] mb-1">
            {brandOverrides.name} Super Admin · Chế độ Demo
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
            Quản trị hệ thống & thương hiệu
          </h1>
        </div>

        {/* Navigation tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[#E2E8F0]">
          {(
            [
              { id: 'system', label: 'Tính năng & Tích hợp' },
              { id: 'verify', label: 'Kiểm duyệt NESTRA Verify' },
              { id: 'brand', label: 'Cấu hình thương hiệu' },
              { id: 'data', label: 'Sao lưu & Reset Demo' },
            ] as { id: AdminTab; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-4 py-2.5 text-sm font-medium rounded-t-lg border-b-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                tab === item.id
                  ? 'border-[#0057C2] text-[#0057C2] bg-white font-semibold'
                  : 'border-transparent text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* System metrics summary */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
            <div className="text-xs text-[#64748B]">Tổng tin đăng</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#0F172A] tabular-nums">
              {listings.length}
            </div>
          </div>
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
            <div className="text-xs text-[#64748B]">Đã xác thực Verify</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#0057C2] tabular-nums">
              {listings.filter((l) => l.verified).length}
            </div>
          </div>
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
            <div className="text-xs text-[#64748B]">Phòng quản lý</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#0F172A] tabular-nums">
              {db.rooms.length}
            </div>
          </div>
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
            <div className="text-xs text-[#64748B]">Hợp đồng đang mở</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#0F172A] tabular-nums">
              {db.contracts.length}
            </div>
          </div>
        </div>

        {/* TAB 1: Feature Flags & Integrations */}
        {tab === 'system' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">
                Feature Flags
              </h2>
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
                        onClick={() => onToggleFeatureFlag(key)}
                        className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors shrink-0 ${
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
                <h2 className="font-display text-lg font-bold text-[#0F172A]">
                  Tình trạng tích hợp dịch vụ
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Hiển thị trung thực trạng thái thực tế — không đánh dấu Connected khi chưa cấu hình.
                </p>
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
                        <td className="px-5 py-3 text-xs font-mono text-[#475569]">
                          {item.envVar}
                        </td>
                        <td className="px-5 py-3">
                          <span
                            className={`text-xs font-semibold px-2.5 py-1 rounded-md whitespace-nowrap ${
                              item.status === 'Demo'
                                ? 'bg-[#EEF4FC] text-[#0057C2]'
                                : 'bg-[#F1F5F9] text-[#64748B]'
                            }`}
                          >
                            {item.status === 'Demo' ? 'Demo' : 'Chưa cấu hình'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Ecosystem directory */}
            <section className="lg:col-span-12 bg-white border border-[#E2E8F0] rounded-2xl p-6">
              <h2 className="font-display text-lg font-bold text-[#0F172A] mb-4">
                Hệ sinh thái {brandOverrides.name}
              </h2>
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

        {/* TAB 2: Verify Moderation */}
        {tab === 'verify' && (
          <section className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-[#E2E8F0]">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">
                Kiểm duyệt nhãn xác thực NESTRA Verify
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Cấp hoặc thu hồi trạng thái xác thực độc lập với việc mua quảng cáo.
              </p>
            </div>
            <div className="divide-y divide-[#F1F5F9]">
              {listings.map((item) => (
                <div
                  key={item.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#0F172A] truncate">
                      {item.title}
                    </div>
                    <div className="text-xs text-[#64748B]">
                      {item.district}, {item.city} · Chủ nhà: {item.landlordName}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleListingVerify(item.id)}
                    className={`h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                      item.verified
                        ? 'bg-[#EEF4FC] text-[#0057C2] border border-[#BFDBFE] hover:bg-red-50 hover:text-red-700 hover:border-red-200'
                        : 'bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1] hover:bg-[#0057C2] hover:text-white'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    {item.verified ? 'Đã xác thực (Bấm thu hồi)' : 'Cấp xác thực Verify'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* TAB 3: Brand Settings */}
        {tab === 'brand' && (
          <section className="max-w-2xl bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-5">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0F172A]">
                Cấu hình nhận diện thương hiệu tập trung
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Thay đổi tại đây cập nhật ngay Header, Footer và tiêu đề trên toàn bộ ứng dụng.
              </p>
            </div>
            <form onSubmit={handleSaveBrand} className="space-y-4">
              <div>
                <label htmlFor="br-name" className="block text-xs font-medium text-[#475569] mb-1">
                  Tên thương hiệu
                </label>
                <input
                  id="br-name"
                  type="text"
                  value={draftBrand.name}
                  onChange={(e) => setDraftBrand((p) => ({ ...p, name: e.target.value }))}
                  className="w-full h-11 px-3.5 border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:border-[#0057C2]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="br-vi" className="block text-xs font-medium text-[#475569] mb-1">
                    Tagline tiếng Việt
                  </label>
                  <input
                    id="br-vi"
                    type="text"
                    value={draftBrand.taglineVi}
                    onChange={(e) => setDraftBrand((p) => ({ ...p, taglineVi: e.target.value }))}
                    className="w-full h-11 px-3.5 border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:border-[#0057C2]"
                  />
                </div>
                <div>
                  <label htmlFor="br-en" className="block text-xs font-medium text-[#475569] mb-1">
                    Tagline tiếng Anh
                  </label>
                  <input
                    id="br-en"
                    type="text"
                    value={draftBrand.taglineEn}
                    onChange={(e) => setDraftBrand((p) => ({ ...p, taglineEn: e.target.value }))}
                    className="w-full h-11 px-3.5 border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:border-[#0057C2]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="br-email" className="block text-xs font-medium text-[#475569] mb-1">
                    Email hỗ trợ
                  </label>
                  <input
                    id="br-email"
                    type="email"
                    value={draftBrand.supportEmail}
                    onChange={(e) => setDraftBrand((p) => ({ ...p, supportEmail: e.target.value }))}
                    className="w-full h-11 px-3.5 border border-[#E2E8F0] rounded-xl text-sm focus:outline-none focus:border-[#0057C2]"
                  />
                </div>
                <div>
                  <label htmlFor="br-phone" className="block text-xs font-medium text-[#475569] mb-1">
                    Hotline
                  </label>
                  <input
                    id="br-phone"
                    type="text"
                    value={draftBrand.hotline}
                    onChange={(e) => setDraftBrand((p) => ({ ...p, hotline: e.target.value }))}
                    className="w-full h-11 px-3.5 border border-[#E2E8F0] rounded-xl text-sm tabular-nums focus:outline-none focus:border-[#0057C2]"
                  />
                </div>
              </div>
              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  className="h-10 px-5 rounded-lg bg-[#0057C2] hover:bg-[#004299] text-white text-sm font-semibold cursor-pointer"
                >
                  Lưu thay đổi
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetBrandOverrides();
                    setDraftBrand({
                      name: 'NESTRA',
                      taglineVi: 'Tổ ấm thông minh. Cuộc sống tốt hơn.',
                      taglineEn: 'Smarter Homes. Better Living.',
                      supportEmail: 'hotro@nestra.vn',
                      hotline: '1900 6868',
                    });
                  }}
                  className="h-10 px-4 rounded-lg border border-[#E2E8F0] hover:bg-[#F8FAFC] text-sm font-medium text-[#475569] cursor-pointer"
                >
                  Khôi phục mặc định
                </button>
              </div>
            </form>
          </section>
        )}

        {/* TAB 4: Data Backup & Reset */}
        {tab === 'data' && (
          <section className="max-w-2xl bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-5">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0F172A]">
                Quản lý dữ liệu Demo cục bộ
              </h2>
              <p className="text-sm text-[#475569] mt-1 leading-relaxed">
                Xuất bản sao lưu JSON toàn bộ dữ liệu Demo hoặc khôi phục lại trạng thái hạt giống (seed) ban đầu. Thao tác khôi phục không ảnh hưởng đến server production.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onExportBackup}
                className="h-10 px-4 rounded-lg bg-[#0057C2] hover:bg-[#004299] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Xuất JSON sao lưu
              </button>

              {!confirmResetOpen ? (
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(true)}
                  className="h-10 px-4 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Reset dữ liệu Demo
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetAllDemoData();
                      setConfirmResetOpen(false);
                    }}
                    className="h-10 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold cursor-pointer"
                  >
                    Xác nhận xóa & Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetOpen(false)}
                    className="h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm text-[#475569] cursor-pointer"
                  >
                    Hủy
                  </button>
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
