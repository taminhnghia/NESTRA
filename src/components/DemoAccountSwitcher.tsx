import { useEffect, useRef, useState } from 'react';
import { ChevronDown, UserCheck } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import { getLocalizedRoleLabel } from '../i18n/content';
import { isDemoModeAllowed } from '../config/runtimeConfig';

export function DemoAccountSwitcher({ compact = false }: { compact?: boolean }) {
  const { db, currentUser, switchDemoUser } = useAppStore();
  const { lang } = useLanguage();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  if (!isDemoModeAllowed() || !db.featureFlags.ENABLE_DEMO_MODE) return null;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={lang === 'en' ? 'Switch demo account' : 'Chuyển tài khoản thử nghiệm'}
        className={`inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] transition-colors cursor-pointer ${
          compact ? 'h-9 px-2.5 text-xs' : 'h-10 px-3 text-xs font-medium text-[#0F172A]'
        }`}
      >
        <span className="w-6 h-6 rounded-full bg-[#0057C2] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
          {currentUser.avatarInitials}
        </span>
        {!compact && (
          <span className="max-w-[120px] truncate hidden 2xl:inline">
            {getLocalizedRoleLabel(currentUser.role, lang)}
          </span>
        )}
        <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
      </button>

      {open && (
        <div className="fixed sm:absolute right-3 sm:right-0 left-3 sm:left-auto top-[68px] sm:top-12 sm:w-80 bg-white border border-[#E2E8F0] rounded-2xl shadow-xl z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC]">
            <div className="text-xs font-bold text-[#0F172A]">
              {lang === 'en' ? 'Switch Demo Account' : 'Chuyển tài khoản thử nghiệm'}
            </div>
            <div className="text-[11px] text-[#64748B] mt-0.5">
              {lang === 'en'
                ? 'Test role-based permissions and organization data isolation.'
                : 'Kiểm thử phân quyền và cô lập dữ liệu theo vai trò hoặc tổ chức.'}
            </div>
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-[#F1F5F9]">
            {db.users.map((u) => {
              const active = u.id === currentUser.id;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => {
                    switchDemoUser(u.id);
                    setOpen(false);
                  }}
                  className={`w-full text-left px-4 py-2.5 flex items-start gap-2.5 hover:bg-[#F8FAFC] transition-colors cursor-pointer ${
                    active ? 'bg-[#EEF4FC]' : ''
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                      active ? 'bg-[#0057C2] text-white' : 'bg-[#F1F5F9] text-[#334155]'
                    }`}
                  >
                    {u.avatarInitials}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#0F172A] truncate">
                        {u.fullName}
                      </span>
                      {active && <UserCheck className="w-3.5 h-3.5 text-[#0057C2] shrink-0" />}
                    </div>
                    <div className="text-[11px] font-medium text-[#0057C2]">
                      {getLocalizedRoleLabel(u.role, lang)}
                    </div>
                    <div className="text-[11px] text-[#64748B] line-clamp-1">
                      {lang === 'en'
                        ? getLocalizedRoleLabel(u.role, 'en')
                        : u.description}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
