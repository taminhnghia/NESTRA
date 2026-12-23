import { useState } from 'react';
import { FlaskConical, Heart, Menu, MessageSquare, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { NotificationCenter } from './NotificationCenter';
import { DemoAccountSwitcher } from './DemoAccountSwitcher';
import { CloudAccountButton } from './CloudAccountButton';
import { LanguageToggle } from './LanguageToggle';
import { BRAND } from '../config/brand';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import { hasPermission, hasRole } from '../services/authService';
import { getOperatingMode, isDemoModeAllowed } from '../config/runtimeConfig';

export type AppView =
  | 'home'
  | 'map'
  | 'ai'
  | 'rental_requests'
  | 'roommates'
  | 'living_services'
  | 'host'
  | 'owner'
  | 'broker'
  | 'tenant'
  | 'guide'
  | 'admin'
  | 'bookings'
  | 'tour_planner'
  | 'saved';

interface HeaderProps {
  currentView: AppView;
  brandName?: string;
  onNavigate: (view: AppView) => void;
  onNavigatePath: (path: string) => void;
  onQuickCategory?: (category: 'o-ghep' | 'video') => void;
  onOpenPostModal: () => void;
  onResetHome: () => void;
  onOpenDemoCenter?: () => void;
}

export function Header({
  currentView,
  brandName = BRAND.name,
  onNavigate,
  onNavigatePath,
  onQuickCategory,
  onOpenPostModal,
  onResetHome,
  onOpenDemoCenter,
}: HeaderProps) {
  const { db, currentUser } = useAppStore();
  const { lang, t } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const canAccessAdmin = hasPermission(currentUser, 'admin:access');
  const canAccessOwner = hasRole(currentUser, ['property_owner', 'landlord', 'admin', 'super_admin']);
  const canAccessBroker = hasRole(currentUser, ['broker', 'agency_owner', 'admin', 'super_admin']);

  const navBtn = (active: boolean) =>
    `text-[13px] 2xl:text-[14px] font-medium whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 transition-colors ${
      active
        ? 'text-[#123D35] border-[#20A47B] font-semibold'
        : 'text-[#58666E] border-transparent hover:text-[#123D35] hover:border-[#20A47B]'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-[#FCFBF8]/95 backdrop-blur-md border-b border-[#E2E0D8]">
      <div className="max-w-[1360px] mx-auto px-3 sm:px-4 xl:px-5 h-14 sm:h-16 flex items-center justify-between gap-2 xl:gap-4 min-w-0">
        {/* Zone 1: Flat geometric logo */}
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onResetHome();
          }}
          className="whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20A47B] rounded-md px-1 -ml-1"
          aria-label={lang === 'en' ? `${brandName} home` : `Trang chủ ${brandName}`}
        >
          <BrandLogo variant="light" label={brandName} />
        </button>

        {/* Zone 2: Clean public navigation (inline from xl/1280px to prevent 1024px overflow) */}
        <nav aria-label={lang === 'en' ? 'Primary navigation' : 'Điều hướng chính'} className="hidden xl:flex items-center gap-2.5 2xl:gap-4 min-w-0 overflow-x-auto no-scrollbar">
          <button type="button" onClick={() => onNavigate('home')} className={navBtn(currentView === 'home')}>
            {t.navFind}
          </button>
          <button type="button" onClick={() => onNavigate('map')} className={navBtn(currentView === 'map')}>
            {t.navMap}
          </button>
          <button type="button" onClick={() => onNavigate('roommates')} className={navBtn(currentView === 'roommates')}>
            {t.navRoommate}
          </button>
          <button type="button" onClick={() => onNavigate('rental_requests')} className={navBtn(currentView === 'rental_requests')}>
            {lang === 'en' ? 'Requests' : 'Yêu cầu thuê'}
          </button>
          <button type="button" onClick={() => onNavigate('living_services')} className={navBtn(currentView === 'living_services')}>
            {lang === 'en' ? 'Services' : 'Dịch vụ'}
          </button>
          <button type="button" onClick={() => onNavigate('guide')} className={navBtn(currentView === 'guide')}>
            {t.navGuide}
          </button>
          <button type="button" onClick={() => onNavigate('host')} className={navBtn(currentView === 'host')}>
            {t.navHost}
          </button>
          {canAccessOwner && (
            <button type="button" onClick={() => onNavigate('owner')} className={navBtn(currentView === 'owner')}>
              {t.navOwner}
            </button>
          )}
          {canAccessBroker && (
            <button type="button" onClick={() => onNavigate('broker')} className={navBtn(currentView === 'broker')}>
              {t.navBroker}
            </button>
          )}
        </nav>

        {/* Zone 3: Saved, Notifications, Account & CTA */}
        <div className="flex items-center gap-1.5 2xl:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('saved')}
            aria-label={t.navSaved}
            className="hidden sm:inline-flex relative items-center justify-center w-9 h-9 rounded-lg text-[#202C33] hover:bg-[#E4EEE9] hover:text-[#123D35] transition-colors cursor-pointer"
          >
            <Heart className={`w-4 h-4 ${currentView === 'saved' ? 'fill-[#D9644A] text-[#D9644A]' : ''}`} />
            {db.savedListingIds.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#D9644A] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {db.savedListingIds.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigatePath('/tin-nhan')}
            aria-label={lang === 'en' ? 'Messages' : 'Tin nhắn'}
            title={lang === 'en' ? 'Messages' : 'Tin nhắn'}
            className="hidden sm:inline-flex relative items-center justify-center w-9 h-9 rounded-lg text-[#202C33] hover:bg-[#E4EEE9] hover:text-[#123D35] transition-colors cursor-pointer"
          >
            <MessageSquare className="w-4 h-4" />
          </button>

          {onOpenDemoCenter && isDemoModeAllowed() && (
            <button
              type="button"
              onClick={onOpenDemoCenter}
              aria-label="Demo Center"
              title="Demo Center"
              className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-lg text-amber-700 bg-amber-50 hover:bg-amber-100 transition-colors cursor-pointer"
            >
              <FlaskConical className="w-4 h-4" />
            </button>
          )}

          <NotificationCenter onNavigatePath={onNavigatePath} />

          <div className="hidden sm:block">
            <LanguageToggle />
          </div>

          {isDemoModeAllowed() ? (
            <div className="hidden md:block">
              <DemoAccountSwitcher />
            </div>
          ) : getOperatingMode().AUTH_MODE === 'SUPABASE' ? (
            <div className="hidden md:block">
              <CloudAccountButton onNavigatePath={onNavigatePath} />
            </div>
          ) : null}

          <button
            type="button"
            onClick={onOpenPostModal}
            className="hidden sm:inline-flex px-3 2xl:px-3.5 py-2 text-[13px] 2xl:text-sm font-semibold text-white bg-[#123D35] hover:bg-[#167F5E] active:scale-[0.98] rounded-xl transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.ctaPostListing}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="xl:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-[#202C33] hover:bg-[#E4EEE9] transition-colors cursor-pointer"
            aria-label={mobileMenuOpen ? t.menuClose : t.menuOpen}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile / tablet navigation drawer */}
      {mobileMenuOpen && (
        <div className="xl:hidden border-t border-[#E2E0D8] bg-[#FCFBF8] px-4 py-3 space-y-1">
          <div className="pb-2.5 mb-2 border-b border-[#E2E0D8] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {isDemoModeAllowed() ? (
                <DemoAccountSwitcher compact />
              ) : getOperatingMode().AUTH_MODE === 'SUPABASE' ? (
                <CloudAccountButton
                  onNavigatePath={(path) => {
                    setMobileMenuOpen(false);
                    onNavigatePath(path);
                  }}
                />
              ) : null}
              <LanguageToggle compact />
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenPostModal();
              }}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-[#123D35] hover:bg-[#167F5E] rounded-lg cursor-pointer whitespace-nowrap"
            >
              {t.ctaPostListing}
            </button>
          </div>
          {[
            { label: t.navFind, action: () => onNavigate('home'), active: currentView === 'home' },
            { label: t.navMap, action: () => onNavigate('map'), active: currentView === 'map' },
            { label: lang === 'en' ? 'Account Center 360' : 'Tài khoản 360', action: () => onNavigatePath('/account'), active: false },
            { label: t.navRoommate, action: () => onNavigate('roommates'), active: currentView === 'roommates' },
            { label: lang === 'en' ? 'My Journey (6 steps)' : 'Hành trình thuê (6 bước)', action: () => onNavigatePath('/hanh-trinh-thue'), active: false },
            { label: lang === 'en' ? 'Messages' : 'Tin nhắn', action: () => onNavigatePath('/tin-nhan'), active: false },
            { label: lang === 'en' ? 'Rental Offers' : 'Đề nghị giá thuê', action: () => onNavigatePath('/de-nghi-gia'), active: false },
            { label: lang === 'en' ? 'Multi-stop Tour' : 'Hành trình xem phòng', action: () => onNavigatePath('/hanh-trinh-xem-phong'), active: false },
            { label: lang === 'en' ? 'Rental Passport' : 'Hồ sơ thuê (Passport)', action: () => onNavigatePath('/ho-so-thue'), active: false },
            { label: lang === 'en' ? 'Move-In Checklist' : 'Checklist chuyển nhà', action: () => onNavigatePath('/chuyen-nha'), active: false },
            { label: lang === 'en' ? 'Rental Requests' : 'Yêu cầu thuê', action: () => onNavigate('rental_requests'), active: currentView === 'rental_requests' },
            { label: lang === 'en' ? 'Living Services' : 'Dịch vụ đời sống', action: () => onNavigate('living_services'), active: currentView === 'living_services' },
            { label: `${brandName} AI`, action: () => onNavigate('ai'), active: currentView === 'ai' },
            { label: t.navHost, action: () => onNavigate('host'), active: currentView === 'host' },
            ...(canAccessOwner
              ? [{ label: t.navOwner, action: () => onNavigate('owner'), active: currentView === 'owner' }]
              : []),
            ...(canAccessBroker
              ? [{ label: t.navBroker, action: () => onNavigate('broker'), active: currentView === 'broker' }]
              : []),
            { label: t.navTenant, action: () => onNavigate('tenant'), active: currentView === 'tenant' },
            { label: t.navBookings, action: () => onNavigate('bookings'), active: currentView === 'bookings' },
            { label: t.navTourPlanner, action: () => onNavigate('tour_planner'), active: currentView === 'tour_planner' },
            { label: t.navGuide, action: () => onNavigate('guide'), active: currentView === 'guide' },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                item.action();
              }}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-[15px] font-medium transition-colors cursor-pointer ${
                item.active ? 'bg-[#E4EEE9] text-[#123D35] font-semibold' : 'text-[#202C33] hover:bg-[#F7F6F2]'
              }`}
            >
              {item.label}
            </button>
          ))}
          {canAccessAdmin && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('admin');
              }}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-[15px] font-medium transition-colors cursor-pointer ${
                currentView === 'admin' ? 'bg-[#E4EEE9] text-[#123D35] font-semibold' : 'text-[#58666E]'
              }`}
            >
              {t.navAdmin}
            </button>
          )}
        </div>
      )}
    </header>
  );
}
