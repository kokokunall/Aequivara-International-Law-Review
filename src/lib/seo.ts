import { BRAND } from './constants';

export interface SeoConfig {
  title: string;
  description: string;
  path?: string;
  type?: 'website' | 'article';
  scholarMeta?: {
    title: string;
    authors: string[];
    publicationDate: string;
    volume?: number;
    issue?: number;
    articleId?: string;
    keywords?: string;
    pdfUrl?: string;
  };
  jsonLd?: Record<string, unknown>;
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

  const canonicalUrl = `${window.location.origin}${config.path || window.location.pathname}`;

  upsertMeta('meta[name="description"]', { name: 'description', content: config.description });
  upsertMeta('meta[property="og:title"]', { property: 'og:title', content: fullTitle });
  upsertMeta('meta[property="og:description"]', { property: 'og:description', content: config.description });
  upsertMeta('meta[property="og:type"]', { property: 'og:type', content: config.type || 'website' });
  upsertMeta('meta[property="og:url"]', { property: 'og:url', content: canonicalUrl });
  upsertMeta('meta[property="og:site_name"]', { property: 'og:site_name', content: BRAND.fullName });
  upsertMeta('meta[name="twitter:card"]', { name: 'twitter:card', content: 'summary_large_image' });
  upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title', content: fullTitle });
  upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description', content: config.description });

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
    if (config.scholarMeta.articleId) addCitation('citation_firstpage', config.scholarMeta.articleId);
    if (config.scholarMeta.keywords) addCitation('citation_keywords', config.scholarMeta.keywords);
    if (config.scholarMeta.pdfUrl) addCitation('citation_pdf_url', config.scholarMeta.pdfUrl);
  }

  // Dynamic JSON-LD block
  const existingLd = document.head.querySelector('script[data-ailr-ld="true"]');
  if (existingLd) existingLd.remove();
  if (config.jsonLd) {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-ailr-ld', 'true');
    script.textContent = JSON.stringify(config.jsonLd);
    document.head.appendChild(script);
  }
}
