import { useState } from 'react';
import { FlaskConical, RotateCcw, Users, X, ShieldAlert, Briefcase } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import { defaultRouteForWorkspace } from '../services/workspaceService';
import { isDemoModeAllowed } from '../config/runtimeConfig';

export function DemoCenterModal({
  open,
  onClose,
  onNavigate,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate: (path: string) => void;
}) {
  const {
    db,
    currentUser,
    activeWorkspace,
    availableWorkspaces,
    switchWorkspace,
    switchDemoUser,
    resetDemoData,
    showToast,
  } = useAppStore();
  const { lang, tr } = useLanguage();
  const [confirmReset, setConfirmReset] = useState(false);

  if (!open || !isDemoModeAllowed()) return null;

  const scenarios = [
    {
      title: tr('1. Người thuê: Hành trình & Pipeline V1.6', '1. Renter: Connected Pipeline'),
      userId: 'usr-seeker-1',
      path: '/hanh-trinh-thue',
    },
    {
      title: tr('2. Chat 2 phía (Người thuê ↔ Chủ nhà)', '2. Two-way Chat'),
      userId: 'usr-seeker-1',
      path: '/tin-nhan',
    },
    {
      title: tr('3. Thương lượng giá (Offer)', '3. Rental Offers'),
      userId: 'usr-landlord-1',
      path: '/de-nghi-gia',
    },
    {
      title: tr('4. Hành trình xem phòng thống nhất', '4. Unified Tour Planner'),
      userId: 'usr-seeker-1',
      path: '/hanh-trinh-xem-phong',
    },
    {
      title: tr('5. Tìm bạn ở ghép & chia hóa đơn', '5. Roommates & Bill Split'),
      userId: 'usr-seeker-1',
      path: '/o-ghep',
    },
    {
      title: tr('6. Dịch vụ sinh hoạt (Quote → Review)', '6. Living Services Workflow'),
      userId: 'usr-seeker-1',
      path: '/dich-vu',
    },
    {
      title: tr('7. Rental Passport (audit & quyền xem)', '7. Rental Passport & Audit'),
      userId: 'usr-seeker-1',
      path: '/ho-so-thue',
    },
    {
      title: tr('8. Checklist chuyển nhà 12 nhóm', '8. Move-In Checklist'),
      userId: 'usr-seeker-1',
      path: '/chuyen-nha',
    },
  ];

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-amber-600" />
            <h2 className="text-lg font-extrabold text-slate-900">NESTRA Demo Center</h2>
            <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">V1.6 DEMO</span>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 hover:bg-slate-100 cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            {tr(
              'Demo Center chỉ phục vụ trải nghiệm Functional Demo cục bộ. KHÔNG sử dụng cơ chế đổi vai trò này làm xác thực hoặc phân quyền production.',
              'Demo Center is strictly for local Functional Demo exploration. NEVER use this role switcher as production auth/RBAC.'
            )}
          </p>
        </div>

        {/* Universal Account Workspace Switcher (same identity, multiple authorized workspaces) */}
        <div className="mt-4">
          <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-500">
            <Briefcase className="h-3.5 w-3.5" /> {tr('Không gian làm việc (cùng 1 tài khoản)', 'Authorized Workspaces (same identity)')}
          </h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {availableWorkspaces.map((ws) => {
              const active = ws.id === activeWorkspace.id;
              return (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => {
                    const res = switchWorkspace(ws.id);
                    if (res.ok) {
                      onNavigate(defaultRouteForWorkspace(ws.kind));
                      onClose();
                    }
                  }}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs cursor-pointer ${
                    active
                      ? 'border-brand-primary bg-brand-primary-light font-bold text-brand-primary'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span className="truncate">{lang === 'en' ? ws.labelEn : ws.labelVi}</span>
                  <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                    {ws.kind}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4">
          <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-500">
            <Users className="h-3.5 w-3.5" /> {tr('Chuyển tài khoản mẫu', 'Switch demo account')}
          </h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {db.users.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => {
                  switchDemoUser(u.id);
                  showToast(tr(`Đã chuyển sang ${u.fullName} (${u.role})`, `Switched to ${u.fullName} (${u.role})`));
                }}
                className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs cursor-pointer ${
                  currentUser.id === u.id
                    ? 'border-brand-primary bg-brand-primary-light font-bold text-brand-primary'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span className="truncate">{u.fullName}</span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">{u.role}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            {tr('Kịch bản trải nghiệm nhanh V1.6', 'Quick V1.6 demo scenarios')}
          </h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {scenarios.map((s) => (
              <button
                key={s.path}
                type="button"
                onClick={() => {
                  switchDemoUser(s.userId);
                  onNavigate(s.path);
                  onClose();
                }}
                className="rounded-xl border border-slate-200 px-3 py-2 text-left text-xs font-semibold text-slate-800 hover:border-brand-primary hover:bg-brand-primary-light cursor-pointer"
              >
                {s.title}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
            >
              <RotateCcw className="h-3.5 w-3.5" /> {tr('Khôi phục dữ liệu mẫu', 'Reset demo data')}
            </button>
          ) : (
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-rose-700">{tr('Xác nhận xóa dữ liệu cục bộ?', 'Confirm local reset?')}</span>
              <button
                type="button"
                onClick={async () => {
                  await resetDemoData();
                  setConfirmReset(false);
                  onClose();
                }}
                className="rounded-lg bg-rose-600 px-3 py-1 font-bold text-white"
              >
                {tr('Xác nhận', 'Confirm')}
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border px-2.5 py-1 font-semibold"
              >
                {tr('Hủy', 'Cancel')}
              </button>
            </div>
          )}
          <div className="flex items-center gap-2">
            <a
              href="https://nestra.asia/register"
              className="rounded-xl border border-[#C9DBD2] px-3.5 py-2 text-xs font-bold text-[#123D35] hover:bg-[#E4EEE9]"
            >
              {tr('Đăng ký tài khoản thật', 'Register OFFICIAL')}
            </a>
            <button type="button" onClick={onClose} className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white cursor-pointer">
              {tr('Đóng', 'Close')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
