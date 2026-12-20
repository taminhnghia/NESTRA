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

export function buildSitemapXml(paths: string[], baseUrl: string = BRAND.websiteUrl): string {
  const unique = Array.from(new Set(paths));
  const urls = unique
    .map(
      (p) => `  <url>\n    <loc>${baseUrl.replace(/\/$/, '')}${p.startsWith('/') ? p : `/${p}`}</loc>\n    <changefreq>daily</changefreq>\n  </url>`
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`;
}
