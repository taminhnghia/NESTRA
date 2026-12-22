import { BRAND } from '../config/brand';

export interface PageMetaInput {
  title: string;
  description?: string;
  canonicalPath?: string;
  ogType?: 'website' | 'article';
}

/**
 * Updates client-side document metadata for SPA routes.
 * Note: For social crawlers that do not execute JS, prerendering or SSR metadata is required in production.
 */
export function applyPageSeoMeta(input: PageMetaInput): void {
  if (typeof document === 'undefined') return;

  const fullTitle = input.title.includes(BRAND.name)
    ? input.title
    : `${input.title} | ${BRAND.name}`;
  document.title = fullTitle;

  const description = input.description || BRAND.seoDescription;

  const setMeta = (selector: string, attr: 'name' | 'property', key: string, content: string) => {
    let el = document.head.querySelector(selector) as HTMLMetaElement | null;
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attr, key);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  setMeta('meta[name="description"]', 'name', 'description', description);
  setMeta('meta[property="og:title"]', 'property', 'og:title', fullTitle);
  setMeta('meta[property="og:description"]', 'property', 'og:description', description);
  setMeta('meta[property="og:type"]', 'property', 'og:type', input.ogType || 'website');
  setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', fullTitle);
  setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description);

  const canonicalHref =
    typeof window !== 'undefined'
      ? `${window.location.origin}${input.canonicalPath ?? window.location.pathname}`
      : `${BRAND.websiteUrl}${input.canonicalPath || '/'}`;
  let canonical = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.appendChild(canonical);
  }
  canonical.setAttribute('href', canonicalHref);
}

export const NON_INDEXABLE_PREFIXES = [
  '/admin',
  '/host',
  '/owner',
  '/broker',
  '/tenant',
  '/tin-nhan',
  '/ho-so-thue',
  '/thong-bao',
  '/de-nghi-gia',
  '/doi-tac/dashboard',
  '/auth',
  '/thanh-toan',
  '/payment',
  '/lich-su-thanh-toan',
];

export function isPublicIndexablePath(path: string): boolean {
  const clean = path.split('?')[0] || '/';
  return !NON_INDEXABLE_PREFIXES.some((prefix) => clean === prefix || clean.startsWith(`${prefix}/`));
}

export function buildSitemapXml(paths: string[], baseUrl: string = BRAND.websiteUrl): string {
  const unique = Array.from(new Set(paths)).filter(isPublicIndexablePath);
  const urls = unique
    .map(
      (p) => `  <url>\n    <loc>${baseUrl.replace(/\/$/, '')}${p.startsWith('/') ? p : `/${p}`}</loc>\n    <changefreq>daily</changefreq>\n  </url>`
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`;
}

export function buildRobotsTxt(baseUrl: string = BRAND.websiteUrl, allowIndexing: boolean = false): string {
  const base = baseUrl.replace(/\/$/, '');
  if (!allowIndexing) {
    return `User-agent: *\nDisallow: /\n# Indexing disabled in DEMO / PREVIEW environment\nSitemap: ${base}/sitemap.xml\n`;
  }
  const disallows = NON_INDEXABLE_PREFIXES.map((p) => `Disallow: ${p}`).join('\n');
  return `User-agent: *\nAllow: /\n${disallows}\nSitemap: ${base}/sitemap.xml\n`;
}

/**
 * Generates Schema.org JSON-LD for a listing ONLY when it is NOT a demo listing.
 */
export function buildListingJsonLd(listing: {
  id: string;
  slug: string;
  title: string;
  description: string;
  price: number;
  city: string;
  isDemo?: boolean;
}, baseUrl: string = BRAND.websiteUrl): Record<string, unknown> | null {
  if (listing.isDemo) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'Offer',
    name: listing.title,
    description: listing.description,
    price: listing.price,
    priceCurrency: 'VND',
    url: `${baseUrl.replace(/\/$/, '')}/phong/${listing.slug}`,
    areaServed: { '@type': 'City', name: listing.city },
  };
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; path: string }>,
  baseUrl: string = BRAND.websiteUrl
): Record<string, unknown> {
  const base = baseUrl.replace(/\/$/, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: `${base}${item.path.startsWith('/') ? item.path : `/${item.path}`}`,
    })),
  };
}

