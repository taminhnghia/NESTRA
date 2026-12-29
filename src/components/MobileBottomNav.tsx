import { Compass, MapPin, Sparkles, Heart, User, Building2, Briefcase, ShieldCheck, Home, Handshake } from 'lucide-react';
import type { RouteName } from '../utils/router';
import { useLanguage } from '../contexts/LanguageContext';

export interface MobileNavItemSpec {
  key: string;
  label: string;
  path: string;
  active: boolean;
  icon: typeof Compass;
  badgeCount?: number;
}

/**
 * Pure helper exported for unit testing: guarantees max 5 primary bottom nav items per role.
 */
export function buildRoleMobileNavItems(
  currentRoute: RouteName,
  savedCount: number,
  labels: {
    explore: string;
    map: string;
    saved: string;
    account: string;
    host: string;
    owner: string;
    broker: string;
    tenant: string;
    admin: string;
    partner: string;
  }
): MobileNavItemSpec[] {
  if (currentRoute === 'host' || currentRoute === 'host_sub') {
    return [
      { key: 'host', label: labels.host, path: '/host', active: currentRoute === 'host', icon: Building2 },
      { key: 'erp', label: 'ERP', path: '/host/executive', active: currentRoute === 'host_sub', icon: Briefcase },
      { key: 'map', label: labels.map, path: '/ban-do', active: false, icon: MapPin },
      { key: 'saved', label: labels.saved, path: '/da-luu', active: false, icon: Heart, badgeCount: savedCount },
      { key: 'account', label: labels.account, path: '/account', active: false, icon: User },
    ];
  }
  if (currentRoute === 'owner') {
    return [
      { key: 'owner', label: labels.owner, path: '/owner/dashboard', active: true, icon: Home },
      { key: 'explore', label: labels.explore, path: '/', active: false, icon: Compass },
      { key: 'map', label: labels.map, path: '/ban-do', active: false, icon: MapPin },
      { key: 'saved', label: labels.saved, path: '/da-luu', active: false, icon: Heart, badgeCount: savedCount },
      { key: 'account', label: labels.account, path: '/account', active: false, icon: User },
    ];
  }
  if (currentRoute === 'broker') {
    return [
      { key: 'broker', label: labels.broker, path: '/broker/dashboard', active: true, icon: Briefcase },
      { key: 'explore', label: labels.explore, path: '/', active: false, icon: Compass },
      { key: 'map', label: labels.map, path: '/ban-do', active: false, icon: MapPin },
      { key: 'saved', label: labels.saved, path: '/da-luu', active: false, icon: Heart, badgeCount: savedCount },
      { key: 'account', label: labels.account, path: '/account', active: false, icon: User },
    ];
  }
  if (currentRoute === 'tenant') {
    return [
      { key: 'tenant', label: labels.tenant, path: '/tenant', active: true, icon: Home },
      { key: 'explore', label: labels.explore, path: '/', active: false, icon: Compass },
      { key: 'map', label: labels.map, path: '/ban-do', active: false, icon: MapPin },
      { key: 'saved', label: labels.saved, path: '/da-luu', active: false, icon: Heart, badgeCount: savedCount },
      { key: 'account', label: labels.account, path: '/account', active: false, icon: User },
    ];
  }
  if (currentRoute === 'partners') {
    return [
      { key: 'partner', label: labels.partner, path: '/partner', active: true, icon: Handshake },
      { key: 'explore', label: labels.explore, path: '/', active: false, icon: Compass },
      { key: 'map', label: labels.map, path: '/ban-do', active: false, icon: MapPin },
      { key: 'saved', label: labels.saved, path: '/da-luu', active: false, icon: Heart, badgeCount: savedCount },
      { key: 'account', label: labels.account, path: '/account', active: false, icon: User },
    ];
  }
  if (currentRoute === 'admin') {
    return [
      { key: 'admin', label: labels.admin, path: '/admin', active: true, icon: ShieldCheck },
      { key: 'host', label: labels.host, path: '/host', active: false, icon: Building2 },
      { key: 'explore', label: labels.explore, path: '/', active: false, icon: Compass },
      { key: 'partner', label: labels.partner, path: '/partner', active: false, icon: Handshake },
      { key: 'account', label: labels.account, path: '/account', active: false, icon: User },
    ];
  }
  return [
    { key: 'explore', label: labels.explore, path: '/', active: currentRoute === 'home' || currentRoute === 'search', icon: Compass },
    { key: 'map', label: labels.map, path: '/ban-do', active: currentRoute === 'map', icon: MapPin },
    { key: 'ai', label: 'NESTRA AI', path: '/tim-bang-ai', active: currentRoute === 'ai', icon: Sparkles },
    { key: 'saved', label: labels.saved, path: '/da-luu', active: currentRoute === 'saved', icon: Heart, badgeCount: savedCount },
    {
      key: 'account',
      label: labels.account,
      path: '/account',
      active:
        currentRoute === 'account' ||
        currentRoute === 'auth_login' ||
        currentRoute === 'auth_register' ||
        currentRoute === 'onboarding',
      icon: User,
    },
  ];
}

interface MobileBottomNavProps {
  provider?: boolean;
  currentRoute: RouteName;
  savedCount: number;
  onNavigate: (path: string) => void;
}

export function MobileBottomNav({ provider, currentRoute, savedCount, onNavigate }: MobileBottomNavProps) {
  const { t, tr, lang } = useLanguage();
  const localized = {
    'zh-Hans': ['合作伙伴', '移动导航'],
    'zh-Hant': ['合作夥伴', '行動導覽'],
    ko: ['파트너', '모바일 탐색'],
    ru: ['Партнёры', 'Мобильная навигация'],
    vi: [tr('Đối tác', 'Partners'), tr('Điều hướng di động', 'Mobile navigation')],
    en: [tr('Đối tác', 'Partners'), tr('Điều hướng di động', 'Mobile navigation')],
  }[lang];
  const items = buildRoleMobileNavItems(currentRoute, savedCount, {
    explore: t.navExplore,
    map: t.navMap,
    saved: t.navSaved,
    account: t.navAccount,
    host: t.navHost,
    owner: t.navOwner,
    broker: t.navBroker,
    tenant: t.navTenant,
    admin: t.navAdmin,
    partner: localized[0],
  });

  if (provider && currentRoute === 'partners') {
    items[0] = {
      key: 'provider', path: '/provider', icon: Briefcase, active: true,
      label: { vi: 'Công việc', en: 'My jobs', ru: 'Задания', ko: '작업', 'zh-Hans': '任务', 'zh-Hant': '任務' }[lang],
    };
  }

  return (
    <nav
      aria-label={localized[1]}
      className="md:hidden fixed inset-x-0 bottom-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2E8F0] grid grid-cols-5 pt-0 pb-[env(safe-area-inset-bottom)] print:hidden"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const count = item.badgeCount ?? 0;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onNavigate(item.path)}
            aria-current={item.active ? 'page' : undefined}
            className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[60px] min-w-0 text-[10px] font-medium cursor-pointer transition-colors duration-150 motion-safe:active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#00A982] ${
              item.active ? 'text-[#007F64] font-semibold' : 'text-[#64748B]'
            }`}
          >
            <span
              aria-hidden="true"
              className={`absolute top-0 inset-x-4 h-[2px] rounded-b-full transition-opacity duration-150 ${
                item.active ? 'bg-[#00A982] opacity-100' : 'opacity-0'
              }`}
            />
            <span className="relative flex items-center justify-center">
              <Icon className="w-5 h-5 shrink-0" />
              {count > 0 && (
                <span className="absolute -top-1.5 -right-2.5 text-[10px] font-mono font-bold tabular-nums leading-none px-1 py-0.5 rounded-full bg-[#102A43] text-white">
                  {count > 99 ? '99+' : count}
                </span>
              )}
            </span>
            <span className="max-w-full px-0.5 leading-3 [overflow-wrap:anywhere]">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
