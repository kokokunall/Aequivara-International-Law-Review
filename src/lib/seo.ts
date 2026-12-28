import { BRAND } from './constants';

export const CANONICAL_SITE_URL = 'https://aequivara-international-law-review.vercel.app';
const DEFAULT_OG_IMAGE = `${CANONICAL_SITE_URL}/aequivara-logo.png`;

export interface SeoConfig {
  title: string;
  description: string;
  path?: string;
  type?: 'website' | 'article';
  noIndex?: boolean;
  ogImage?: string;
  scholarMeta?: {
    title: string;
    authors: string[];
    publicationDate: string;
    volume?: number;
    issue?: number;
    keywords?: string;
    pdfUrl?: string;
  };
  jsonLd?: Record<string, unknown>;
}

function normalizeCanonicalPath(rawPath: string): string {
  const withoutHash = rawPath.split('#')[0];
  const withoutQuery = withoutHash.split('?')[0].trim();
  if (!withoutQuery || withoutQuery === '/') return '/';
  const withLeading = withoutQuery.startsWith('/') ? withoutQuery : `/${withoutQuery}`;
  return withLeading.replace(/\/{2,}/g, '/').replace(/\/+$/, '') || '/';
}

export function buildCanonicalUrl(rawPath?: string): string {
  const path = normalizeCanonicalPath(
    rawPath || (typeof window !== 'undefined' ? window.location.pathname : '/')
  );
  return path === '/' ? `${CANONICAL_SITE_URL}/` : `${CANONICAL_SITE_URL}${path}`;
}

function upsertMeta(selector: string, attrs: Record<string, string>): void {
  let el = document.head.querySelector(selector) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    document.head.appendChild(el);
  }
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, v);
  }
}

export function applySeoMetadata(config: SeoConfig): void {
  const fullTitle = config.title.includes(BRAND.fullName)
    ? config.title
    : `${config.title} — ${BRAND.fullName} (${BRAND.abbreviation})`;

  document.title = fullTitle;

  const canonicalUrl = buildCanonicalUrl(config.path);
  const ogImage = config.ogImage && /^https:\/\//i.test(config.ogImage) ? config.ogImage : DEFAULT_OG_IMAGE;

  upsertMeta('meta[name="description"]', { name: 'description', content: config.description });
  upsertMeta('meta[name="robots"]', {
    name: 'robots',
    content: config.noIndex ? 'noindex, nofollow' : 'index, follow',
  });
  upsertMeta('meta[property="og:title"]', { property: 'og:title', content: fullTitle });
  upsertMeta('meta[property="og:description"]', { property: 'og:description', content: config.description });
  upsertMeta('meta[property="og:type"]', { property: 'og:type', content: config.type || 'website' });
  upsertMeta('meta[property="og:url"]', { property: 'og:url', content: canonicalUrl });
  upsertMeta('meta[property="og:image"]', { property: 'og:image', content: ogImage });
  upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title', content: fullTitle });
  upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description', content: config.description });
  upsertMeta('meta[name="twitter:image"]', { name: 'twitter:image', content: ogImage });

  let canonical = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.rel = 'canonical';
    document.head.appendChild(canonical);
  }
  canonical.href = canonicalUrl;

  // Clear previous dynamic Scholar citation tags
  document.head.querySelectorAll('meta[data-ailr-scholar="true"]').forEach((n) => n.remove());
  if (config.scholarMeta) {
    const addCitation = (name: string, content: string) => {
      if (!content) return;
      const m = document.createElement('meta');
      m.name = name;
      m.content = content;
      m.setAttribute('data-ailr-scholar', 'true');
      document.head.appendChild(m);
    };
    addCitation('citation_journal_title', BRAND.fullName);
    addCitation('citation_publisher', BRAND.publisher);
    addCitation('citation_title', config.scholarMeta.title);
    for (const author of config.scholarMeta.authors) {
      addCitation('citation_author', author);
    }
    addCitation('citation_publication_date', config.scholarMeta.publicationDate);
    if (config.scholarMeta.volume) addCitation('citation_volume', String(config.scholarMeta.volume));
    if (config.scholarMeta.issue) addCitation('citation_issue', String(config.scholarMeta.issue));
    if (config.scholarMeta.keywords) addCitation('citation_keywords', config.scholarMeta.keywords);
    if (config.scholarMeta.pdfUrl) addCitation('citation_pdf_url', config.scholarMeta.pdfUrl);
  }

  // Dynamic JSON-LD block (replace any stale static/previous JSON-LD when supplying a page-specific graph)
  if (config.jsonLd) {
    document.head
      .querySelectorAll('script[type="application/ld+json"]')
      .forEach((n) => n.remove());
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-ailr-ld', 'true');
    script.textContent = JSON.stringify(config.jsonLd);
    document.head.appendChild(script);
  } else {
    document.head.querySelectorAll('script[data-ailr-ld="true"]').forEach((n) => n.remove());
  }
}
