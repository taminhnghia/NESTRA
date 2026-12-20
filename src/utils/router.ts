export type RouteName =
  | 'home'
  | 'search'
  | 'listing_detail'
  | 'building_detail'
  | 'landlord_profile'
  | 'saved'
  | 'compare'
  | 'bookings'
  | 'ai'
  | 'guide'
  | 'host'
  | 'tenant'
  | 'admin'
  | 'not_found';

export interface ParsedRoute {
  name: RouteName;
  slug?: string;
  path: string;
}

export function resolveLegacyHash(hash: string): string | null {
  switch (hash) {
    case '#ai':
      return '/tim-bang-ai';
    case '#chu-nha':
      return '/host';
    case '#nguoi-thue':
      return '/tenant';
    case '#huong-dan':
      return '/huong-dan';
    case '#admin':
      return '/admin';
    default:
      return null;
  }
}

export function parsePathname(pathname: string): ParsedRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';

  if (clean === '/') return { name: 'home', path: '/' };
  if (clean === '/tim-kiem') return { name: 'search', path: '/tim-kiem' };
  if (clean === '/da-luu') return { name: 'saved', path: '/da-luu' };
  if (clean === '/so-sanh') return { name: 'compare', path: '/so-sanh' };
  if (clean === '/lich-xem') return { name: 'bookings', path: '/lich-xem' };
  if (clean === '/tim-bang-ai' || clean === '/ai') return { name: 'ai', path: '/tim-bang-ai' };
  if (clean === '/huong-dan') return { name: 'guide', path: '/huong-dan' };
  if (clean === '/host' || clean === '/chu-nha') return { name: 'host', path: '/host' };
  if (clean === '/tenant' || clean === '/nguoi-thue') return { name: 'tenant', path: '/tenant' };
  if (clean === '/admin') return { name: 'admin', path: '/admin' };

  if (clean.startsWith('/phong/')) {
    const slug = decodeURIComponent(clean.slice('/phong/'.length));
    if (slug) return { name: 'listing_detail', slug, path: clean };
  }
  if (clean.startsWith('/toa-nha/')) {
    const slug = decodeURIComponent(clean.slice('/toa-nha/'.length));
    if (slug) return { name: 'building_detail', slug, path: clean };
  }
  if (clean.startsWith('/chu-nha/')) {
    const slug = decodeURIComponent(clean.slice('/chu-nha/'.length));
    if (slug) return { name: 'landlord_profile', slug, path: clean };
  }

  return { name: 'not_found', path: clean };
}
