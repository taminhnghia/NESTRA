import { Compass, MapPin, Sparkles, Heart, User } from 'lucide-react';
import type { RouteName } from '../utils/router';
import { useLanguage } from '../contexts/LanguageContext';

interface MobileBottomNavProps {
  currentRoute: RouteName;
  savedCount: number;
  onNavigate: (path: string) => void;
}

export function MobileBottomNav({ currentRoute, savedCount, onNavigate }: MobileBottomNavProps) {
  const { t, tr } = useLanguage();
  const items = [
    { label: t.navExplore, path: '/', active: currentRoute === 'home' || currentRoute === 'search', icon: Compass },
    { label: t.navMap, path: '/ban-do', active: currentRoute === 'map', icon: MapPin },
    { label: 'NESTRA AI', path: '/tim-bang-ai', active: currentRoute === 'ai', icon: Sparkles },
    {
      label: savedCount > 0 ? `${t.navSaved} (${savedCount})` : t.navSaved,
      path: '/da-luu',
      active: currentRoute === 'saved',
      icon: Heart,
    },
    {
      label: t.navAccount,
      path: '/account',
      active:
        currentRoute === 'account' ||
        currentRoute === 'auth_login' ||
        currentRoute === 'auth_register' ||
        currentRoute === 'onboarding' ||
        currentRoute === 'tenant' ||
        currentRoute === 'host' ||
        currentRoute === 'admin',
      icon: User,
    },
  ];

  return (
    <nav
      aria-label={tr('Điều hướng di động', 'Mobile navigation')}
      className="md:hidden fixed inset-x-0 bottom-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2E8F0] grid grid-cols-5 h-14 pb-[env(safe-area-inset-bottom)]"
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.path}
            type="button"
            onClick={() => onNavigate(item.path)}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer transition-colors min-w-0 ${
              item.active ? 'text-[#007F64] font-semibold' : 'text-[#64748B]'
            }`}
          >
            <Icon className="w-[18px] h-[18px] shrink-0" />
            <span className="truncate max-w-full px-0.5">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
