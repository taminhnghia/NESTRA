import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { NotificationCenter } from './NotificationCenter';
import { DemoAccountSwitcher } from './DemoAccountSwitcher';
import { BRAND } from '../config/brand';

export type AppView = 'home' | 'ai' | 'host' | 'tenant' | 'guide' | 'admin' | 'bookings' | 'saved';

interface HeaderProps {
  currentView: AppView;
  brandName?: string;
  onNavigate: (view: AppView) => void;
  onNavigatePath: (path: string) => void;
  onOpenPostModal: () => void;
  onResetHome: () => void;
}

const NAV_ITEMS: { view: AppView; label: string }[] = [
  { view: 'home', label: 'Tìm thuê' },
  { view: 'ai', label: 'NESTRA AI' },
  { view: 'host', label: 'Chủ nhà' },
  { view: 'tenant', label: 'Người thuê' },
  { view: 'guide', label: 'Hướng dẫn' },
];

export function Header({
  currentView,
  brandName = BRAND.name,
  onNavigate,
  onNavigatePath,
  onOpenPostModal,
  onResetHome,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (view: AppView) => {
    setMobileMenuOpen(false);
    onNavigate(view);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Clean single flat geometric wordmark */}
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onResetHome();
          }}
          className="whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0057C2] rounded-md px-1 -ml-1"
          aria-label={`Trang chủ ${brandName}`}
        >
          <BrandLogo variant="light" label={brandName} />
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav
          aria-label="Điều hướng chính"
          className="hidden md:flex items-center gap-6 lg:gap-7 text-[15px] font-medium text-[#334155]"
        >
          {NAV_ITEMS.map((item) => {
            const active = currentView === item.view;
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => handleNav(item.view)}
                className={`hover:text-[#0057C2] transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 ${
                  active
                    ? 'text-[#0057C2] border-[#0057C2] font-semibold'
                    : 'border-transparent hover:border-[#0057C2]'
                }`}
              >
                {item.view === 'ai' ? `${brandName} AI` : item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Notification bell + Account switcher + 1 primary CTA */}
        <div className="flex items-center gap-2 shrink-0">
          <NotificationCenter onNavigatePath={onNavigatePath} />
          <div className="hidden sm:block">
            <DemoAccountSwitcher />
          </div>
          <button
            type="button"
            onClick={onOpenPostModal}
            className="hidden sm:inline-flex px-4 py-2 text-sm font-semibold text-white bg-[#F25C05] hover:bg-[#D44E00] active:scale-[0.98] rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F25C05] focus-visible:ring-offset-2"
          >
            Đăng tin
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-[#334155] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
            aria-label={mobileMenuOpen ? 'Đóng menu' : 'Mở menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#E2E8F0] bg-white px-4 py-3 space-y-1">
          <div className="pb-2 mb-2 border-b border-[#F1F5F9] flex items-center justify-between gap-2">
            <DemoAccountSwitcher compact />
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenPostModal();
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#F25C05] rounded-lg cursor-pointer"
            >
              Đăng tin ngay
            </button>
          </div>
          {NAV_ITEMS.map((item) => {
            const active = currentView === item.view;
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => handleNav(item.view)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-[15px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#EEF4FC] text-[#0057C2] font-semibold'
                    : 'text-[#1E293B] hover:bg-[#EEF4FC] hover:text-[#0057C2]'
                }`}
              >
                {item.view === 'ai' ? `${brandName} AI` : item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => handleNav('bookings')}
            className={`w-full text-left px-3 py-2.5 rounded-lg text-[15px] font-medium transition-colors cursor-pointer ${
              currentView === 'bookings' ? 'bg-[#EEF4FC] text-[#0057C2] font-semibold' : 'text-[#475569]'
            }`}
          >
            Lịch xem của tôi
          </button>
          <button
            type="button"
            onClick={() => handleNav('admin')}
            className={`w-full text-left px-3 py-2.5 rounded-lg text-[15px] font-medium transition-colors cursor-pointer ${
              currentView === 'admin'
                ? 'bg-[#EEF4FC] text-[#0057C2] font-semibold'
                : 'text-[#64748B] hover:bg-[#EEF4FC] hover:text-[#0057C2]'
            }`}
          >
            Quản trị hệ thống
          </button>
        </div>
      )}
    </header>
  );
}
