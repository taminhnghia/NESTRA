export type RouteName =
  | 'home'
  | 'search'
  | 'map'
  | 'listing_detail'
  | 'building_detail'
  | 'landlord_profile'
  | 'broker_profile'
  | 'operator_profile'
  | 'agency_profile'
  | 'partners'
  | 'plans'
  | 'collection_detail'
  | 'area_detail'
  | 'university_detail'
  | 'saved'
  | 'compare'
  | 'bookings'
  | 'tour_planner'
  | 'rental_requests'
  | 'roommates'
  | 'living_services'
  | 'chat'
  | 'offers'
  | 'tour_v15'
  | 'passport'
  | 'move_in'
  | 'journey'
  | 'notifications'
  | 'ai'
  | 'guide'
  | 'guide_detail'
  | 'host'
  | 'host_sub'
  | 'owner'
  | 'broker'
  | 'tenant'
  | 'admin'
  | 'housing_student'
  | 'housing_worker'
  | 'housing_corporate'
  | 'group_rental'
  | 'decision_center'
  | 'support_center'
  | 'payment_checkout'
  | 'payment_return'
  | 'payment_cancel'
  | 'payment_history'
  | 'auth_login'
  | 'auth_register'
  | 'auth_forgot_password'
  | 'auth_callback'
  | 'auth_reset_password'
  | 'onboarding'
  | 'account'
  | 'not_found';

export interface ParsedRoute {
  name: RouteName;
  slug?: string;
  section?: string;
  query?: string;
  path: string;
}

export function resolveLegacyHash(hash: string): string | null {
  switch (hash) {
    case '#ai':
      return '/tim-bang-ai';
    case '#chu-nha':
      return '/host';
    case '#owner':
      return '/owner/dashboard';
    case '#broker':
      return '/broker/dashboard';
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
  if (clean === '/so-sanh') return { name: 'compare', query, path: '/so-sanh' };
  if (clean === '/lich-xem') return { name: 'bookings', path: '/lich-xem' };
  if (clean === '/lich-xem/ke-hoach') return { name: 'tour_planner', section: 'unified_alias', path: '/hanh-trinh-xem-phong' };
  if (clean === '/yeu-cau-thue') return { name: 'rental_requests', query, path: '/yeu-cau-thue' };
  if (clean === '/o-ghep') return { name: 'roommates', query, path: '/o-ghep' };
  if (clean === '/o-ghep/loi-moi') return { name: 'roommates', section: 'INVITES_RECEIVED', query, path: clean };
  if (clean === '/o-ghep/ket-noi') return { name: 'roommates', section: 'CONNECTIONS', query, path: clean };
  if (clean === '/dich-vu') return { name: 'living_services', query, path: '/dich-vu' };
  if (clean === '/dich-vu/yeu-cau-cua-toi') return { name: 'living_services', section: 'MY_REQUESTS', query, path: clean };
  if (clean.startsWith('/dich-vu/')) {
    const slug = decodeURIComponent(clean.slice('/dich-vu/'.length));
    return { name: 'living_services', slug, query, path: clean };
  }
  if (clean === '/tin-nhan') return { name: 'chat', query, path: clean };
  if (clean.startsWith('/tin-nhan/')) {
    const slug = decodeURIComponent(clean.slice('/tin-nhan/'.length));
    return { name: 'chat', slug, query, path: clean };
  }
  if (clean === '/de-nghi-gia') return { name: 'offers', query, path: clean };
  if (clean.startsWith('/de-nghi-gia/')) {
    const slug = decodeURIComponent(clean.slice('/de-nghi-gia/'.length));
    return { name: 'offers', slug, query, path: clean };
  }
  if (clean === '/hanh-trinh-xem-phong') return { name: 'tour_v15', query, path: clean };
  if (clean.startsWith('/hanh-trinh-xem-phong/')) {
    const slug = decodeURIComponent(clean.slice('/hanh-trinh-xem-phong/'.length));
    return { name: 'tour_v15', slug, query, path: clean };
  }
  if (clean === '/ho-so-thue') return { name: 'passport', query, path: clean };
  if (clean === '/chuyen-nha') return { name: 'move_in', query, path: clean };
  if (clean === '/hanh-trinh-thue') return { name: 'journey', query, path: clean };
  if (clean === '/thong-bao') return { name: 'notifications', query, path: clean };
  if (clean === '/tim-bang-ai' || clean === '/ai') return { name: 'ai', path: '/tim-bang-ai' };
  if (clean === '/huong-dan' || clean === '/cam-nang') return { name: 'guide', path: '/huong-dan' };
  if (clean === '/host' || clean === '/chu-nha') return { name: 'host', section: 'dashboard', path: '/host' };
  if (clean === '/tenant' || clean === '/nguoi-thue') return { name: 'tenant', path: '/tenant' };
  if (clean === '/admin') return { name: 'admin', path: '/admin' };
  if (clean === '/doi-tac') return { name: 'partners', section: 'overview', path: '/doi-tac' };
  if (clean === '/doi-tac/dang-ky') return { name: 'partners', section: 'register', path: '/doi-tac/dang-ky' };
  if (clean === '/doi-tac/dashboard') return { name: 'partners', section: 'dashboard', path: '/doi-tac/dashboard' };
  if (clean === '/goi-dich-vu') return { name: 'plans', path: '/goi-dich-vu' };
  if (clean === '/phong-tro-sinh-vien') return { name: 'housing_student', path: clean };
  if (clean === '/nha-o-cong-nhan') return { name: 'housing_worker', path: clean };
  if (clean === '/nha-o-doanh-nghiep') return { name: 'housing_corporate', path: clean };
  if (clean === '/nhom-tim-nha') return { name: 'group_rental', path: clean };
  if (clean === '/quyet-dinh-thue') return { name: 'decision_center', path: clean };
  if (clean === '/ho-tro') return { name: 'support_center', path: clean };
  if (clean === '/thanh-toan') return { name: 'payment_checkout', query, path: clean };
  if (clean === '/payment/return') return { name: 'payment_return', query, path: clean };
  if (clean === '/payment/cancel') return { name: 'payment_cancel', query, path: clean };
  if (clean === '/lich-su-thanh-toan') return { name: 'payment_history', query, path: clean };
  if (clean === '/login' || clean === '/dang-nhap') return { name: 'auth_login', query, path: '/login' };
  if (clean === '/register' || clean === '/dang-ky') return { name: 'auth_register', query, path: '/register' };
  if (clean === '/forgot-password' || clean === '/quen-mat-khau') return { name: 'auth_forgot_password', query, path: '/forgot-password' };
  if (clean === '/auth/callback') return { name: 'auth_callback', query, path: clean };
  if (clean === '/auth/reset-password') return { name: 'auth_reset_password', query, path: clean };
  if (clean === '/onboarding' || clean === '/bat-dau') return { name: 'onboarding', query, path: '/onboarding' };
  if (clean === '/account' || clean === '/tai-khoan') return { name: 'account', section: 'profile', query, path: '/account' };
  if (clean === '/account/roles') return { name: 'account', section: 'roles', query, path: clean };
  if (clean === '/account/security') return { name: 'account', section: 'security', query, path: clean };
  if (clean === '/account/notifications') return { name: 'account', section: 'notifications', query, path: clean };
  if (clean === '/account/organizations') return { name: 'account', section: 'organizations', query, path: clean };
  if (clean === '/account/activity') return { name: 'account', section: 'activity', query, path: clean };

  // V4 Unified aliases ported from NESTRA-Pro (preserve deep-links & category filters)
  if (clean === '/phong-tro') return { name: 'search', query: query || 'category=phong-tro', path: clean };
  if (clean === '/studio') return { name: 'search', query: query || 'category=can-ho', path: clean };
  if (clean === '/can-ho') return { name: 'search', query: query || 'category=can-ho', path: clean };
  if (clean === '/duplex') return { name: 'search', query: query || 'category=can-ho', path: clean };
  if (clean === '/ky-tuc-xa') return { name: 'search', query: query || 'category=o-ghep', path: clean };
  if (clean === '/co-living') return { name: 'search', query: query || 'category=o-ghep', path: clean };
  if (clean === '/nha-nguyen-can') return { name: 'search', query: query || 'category=nha-nguyen-can', path: clean };
  if (clean === '/video') return { name: 'search', query: query || 'hasVideo=1', path: clean };
  if (clean === '/bang-gia-thue' || clean === '/bang-gia') return { name: 'plans', query, path: clean };
  if (clean === '/dang-tin') return { name: 'host', section: 'post', query, path: clean };
  if (clean === '/auth') return { name: 'auth_login', query, path: '/login' };
  if (clean === '/partner' || clean.startsWith('/partner/')) {
    const rest = clean === '/partner' ? ['dashboard'] : clean.slice('/partner/'.length).split('/');
    return { name: 'partners', section: rest[0] || 'dashboard', slug: rest[1], query, path: clean };
  }
  if (clean === '/provider' || clean.startsWith('/provider/')) {
    const rest = clean === '/provider' ? ['dashboard'] : clean.slice('/provider/'.length).split('/');
    return { name: 'partners', section: 'provider', slug: rest[1] || rest[0], query, path: clean };
  }
  if (clean.startsWith('/qr/')) {
    const slug = decodeURIComponent(clean.slice('/qr/'.length));
    return { name: 'listing_detail', slug, section: 'qr', query, path: clean };
  }
  if (clean === '/tools/rental-business-simulator') {
    return { name: 'decision_center', section: 'simulator', query, path: clean };
  }

  // V1.3 Owner Portal routes
  if (clean === '/owner' || clean === '/owner/dashboard') {
    return { name: 'owner', section: 'dashboard', path: clean };
  }
  if (clean.startsWith('/owner/')) {
    const rest = clean.slice('/owner/'.length).split('/');
    return { name: 'owner', section: rest[0] || 'dashboard', slug: rest[1], path: clean };
  }

  // V1.3 Broker Portal routes
  if (clean === '/broker' || clean === '/broker/dashboard') {
    return { name: 'broker', section: 'dashboard', path: clean };
  }
  if (clean.startsWith('/broker/')) {
    const rest = clean.slice('/broker/'.length).split('/');
    return { name: 'broker', section: rest[0] || 'dashboard', slug: rest[1], path: clean };
  }

  // V1.3 Host ERP sub-routes (/host/owners, /host/master-leases, /host/payables, /host/brokers, /host/crm, /host/reports...)
  if (clean.startsWith('/host/')) {
    const rest = clean.slice('/host/'.length).split('/');
    return { name: 'host_sub', section: rest[0], slug: rest[1], query, path: clean };
  }

  // V4 tenant/admin deep sub-routes
  if (clean.startsWith('/tenant/')) {
    const rest = clean.slice('/tenant/'.length).split('/');
    return { name: 'tenant', section: rest[0] || 'dashboard', slug: rest[1], query, path: clean };
  }
  if (clean.startsWith('/admin/')) {
    const rest = clean.slice('/admin/'.length).split('/');
    return { name: 'admin', section: rest[0] || 'dashboard', slug: rest[1], query, path: clean };
  }

  const prefixes: { prefix: string; name: RouteName }[] = [
    { prefix: '/phong/', name: 'listing_detail' },
    { prefix: '/toa-nha/', name: 'building_detail' },
    { prefix: '/chu-nha/', name: 'landlord_profile' },
    { prefix: '/moi-gioi/', name: 'broker_profile' },
    { prefix: '/don-vi-van-hanh/', name: 'operator_profile' },
    { prefix: '/cong-ty-moi-gioi/', name: 'agency_profile' },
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
