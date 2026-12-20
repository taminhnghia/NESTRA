export type RouteName =
  | 'home'
  | 'search'
  | 'map'
  | 'listing_detail'
  | 'building_detail'
  | 'landlord_profile'
  | 'collection_detail'
  | 'area_detail'
  | 'university_detail'
  | 'saved'
  | 'compare'
  | 'bookings'
  | 'tour_planner'
  | 'ai'
  | 'guide'
  | 'guide_detail'
  | 'host'
  | 'tenant'
  | 'admin'
  | 'not_found';

export interface ParsedRoute {
  name: RouteName;
  slug?: string;
  query?: string;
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
    case '#ban-do':
      return '/ban-do';
    default:
      return null;
  }
}

export function parsePathname(pathname: string, search = ''): ParsedRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const query = search.startsWith('?') ? search.slice(1) : search;

  if (clean === '/') return { name: 'home', query, path: '/' };
  if (clean === '/tim-kiem') return { name: 'search', query, path: '/tim-kiem' };
  if (clean === '/ban-do') return { name: 'map', query, path: '/ban-do' };
  if (clean === '/da-luu') return { name: 'saved', path: '/da-luu' };
  if (clean === '/so-sanh') return { name: 'compare', path: '/so-sanh' };
  if (clean === '/lich-xem') return { name: 'bookings', path: '/lich-xem' };
  if (clean === '/lich-xem/ke-hoach') return { name: 'tour_planner', path: '/lich-xem/ke-hoach' };
  if (clean === '/tim-bang-ai' || clean === '/ai') return { name: 'ai', path: '/tim-bang-ai' };
  if (clean === '/huong-dan' || clean === '/cam-nang') return { name: 'guide', path: '/huong-dan' };
  if (clean === '/host' || clean === '/chu-nha') return { name: 'host', path: '/host' };
  if (clean === '/tenant' || clean === '/nguoi-thue') return { name: 'tenant', path: '/tenant' };
  if (clean === '/admin') return { name: 'admin', path: '/admin' };

  const prefixes: { prefix: string; name: RouteName }[] = [
    { prefix: '/phong/', name: 'listing_detail' },
    { prefix: '/toa-nha/', name: 'building_detail' },
    { prefix: '/chu-nha/', name: 'landlord_profile' },
    { prefix: '/bo-suu-tap/', name: 'collection_detail' },
    { prefix: '/khu-vuc/', name: 'area_detail' },
    { prefix: '/gan-truong/', name: 'university_detail' },
    { prefix: '/cam-nang/', name: 'guide_detail' },
  ];

  for (const { prefix, name } of prefixes) {
    if (clean.startsWith(prefix)) {
      const slug = decodeURIComponent(clean.slice(prefix.length));
      if (slug) return { name, slug, query, path: clean };
    }
  }

  return { name: 'not_found', path: clean };
}
