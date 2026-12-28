/**
 * Shared server-side Open Graph, canonical SEO, and JSON-LD meta tag injector
 * for Aequivara International Law Review Research Papers, Daily Blogs & Legal News pages.
 * Zero external dependencies — works identically on Vercel Serverless Functions,
 * Express server.ts, and Node unit tests.
 */

import {
  CANONICAL_SITE_URL,
  DEFAULT_FIREBASE_WEB_CONFIG,
  FOUNDING_EDITORIAL_ENTRY,
  sanitizePublicSlug,
} from './_sitemapCore.js';

export const DEFAULT_OG_IMAGE = `${CANONICAL_SITE_URL}/aequivara-logo.png`;
export const SITE_NAME = 'Aequivara International Law Review';

/**
 * Authentic built-in inaugural Founding Editorial Note matching STATIC_FALLBACK_BOOTSTRAP
 * in src/context/AppContext.tsx so the sitemap entry returns HTTP 200 with full scholarly
 * metadata and body content even when not duplicated as a Firestore document.
 */
export const FOUNDING_EDITORIAL_ARTICLE = {
  type: 'research',
  slug: FOUNDING_EDITORIAL_ENTRY.path.replace(/^\/research\//, ''),
  title:
    'Founding Editorial Note: Advancing Justice Through Knowledge at Aequivara International Law Review',
  description:
    'This inaugural editorial note introduces the institutional mission, editorial independence, double-blind peer-review commitment, and scholarly scope of Aequivara International Law Review (AILR), inspired by the Latin ideal of equality, fairness, and justice, published by Koko Legal Publications.',
  authorName: 'Kunal Koko',
  authorAffiliation: 'Founder & Publisher, Koko Legal Publications',
  coAuthors: [],
  category: 'Jurisprudence',
  keywords:
    'Aequivara International Law Review, AILR, Legal Scholarship, Jurisprudence, Editorial Independence, Open Legal Discourse',
  bodyText:
    'Aequivara International Law Review (AILR) is established by Koko Legal Publications as an international academic legal research journal dedicated to advancing justice through knowledge and critical jurisprudential inquiry. Its name draws from the Latin concept of equality, fairness, and justice.\n\nI. Institutional Purpose\n\nLegal systems evolve through sustained dialogue between constitutional principles, statutory interpretation, judicial reasoning, and contemporary societal change. Aequivara International Law Review seeks to provide a transparent, rigorous, and internationally presentable forum where scholars, legal practitioners, researchers, and law students may engage with pressing questions of law across domestic, comparative, and international domains.\n\nII. Commitment to Editorial Integrity\n\nEvery scholarly submission to Aequivara International Law Review undergoes structured editorial screening and double-blind peer review prior to final publication approval. Editorial decisions rest exclusively on originality, analytical depth, methodological clarity, and scholarly merit.\n\nIII. Invitation to the Legal Community\n\nWith Volume 1, Issue 1, Aequivara International Law Review formally opens its pages to original research papers, legal articles, legislative commentaries, and analytical legal blogs across fifteen foundational and emerging areas of law.',
  imageUrl: DEFAULT_OG_IMAGE,
  publishedAt: '2026-01-15T00:00:00.000Z',
  updatedAt: '2026-01-15T00:00:00.000Z',
  trackingId: 'AILR-2026-0001',
};

/**
 * Escapes text for safe insertion into HTML text nodes and double-quoted attributes.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Escapes JSON-LD script content so closing tags cannot break out of <script>.
 * @param {unknown} data
 * @returns {string}
 */
function safeJsonLd(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

/**
 * Reads a string or timestamp value from a Firestore REST document field map.
 * @param {Record<string, any> | undefined} fields
 * @param {string} key
 * @returns {string}
 */
function readField(fields, key) {
  const entry = fields?.[key];
  if (!entry || typeof entry !== 'object') return '';
  if (typeof entry.stringValue === 'string') return entry.stringValue;
  if (typeof entry.timestampValue === 'string') return entry.timestampValue;
  return '';
}

/**
 * Reads a string list from either a comma-separated stringValue or a Firestore arrayValue.
 * @param {Record<string, any> | undefined} fields
 * @param {string} key
 * @returns {string[]}
 */
function readStringList(fields, key) {
  const entry = fields?.[key];
  if (!entry || typeof entry !== 'object') return [];
  if (typeof entry.stringValue === 'string') {
    return entry.stringValue
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  const values = entry.arrayValue?.values;
  if (Array.isArray(values)) {
    return values
      .map((v) => (typeof v?.stringValue === 'string' ? v.stringValue.trim() : ''))
      .filter(Boolean);
  }
  return [];
}

/**
 * Truncates plain description text cleanly for meta tags.
 * @param {string} text
 * @param {number} [maxLen]
 * @returns {string}
 */
function truncateText(text, maxLen = 190) {
  const cleaned = String(text || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#*_>`~[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trimEnd()}…`;
}

/**
 * Accepts only HTTPS/HTTP image URLs for Open Graph images.
 * @param {string} raw
 * @returns {string}
 */
function sanitizeOgImageUrl(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return DEFAULT_OG_IMAGE;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Fallback to default logo image
  }
  return DEFAULT_OG_IMAGE;
}

/**
 * Accepts only genuine HTTPS PDF URLs for Google Scholar citation_pdf_url.
 * @param {string} raw
 * @returns {string}
 */
function sanitizePdfUrl(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    if (!/\.pdf(\?|$)/i.test(`${parsed.pathname}${parsed.search}`)) return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

/**
 * Accepts only safe http/https/mailto URLs inside sanitized initial article HTML.
 * @param {string} raw
 * @returns {string}
 */
function sanitizeHref(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('#') || (trimmed.startsWith('/') && !trimmed.startsWith('//'))) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

const ALLOWED_HTML_TAGS = new Set([
  'p',
  'br',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'sup',
  'sub',
  'blockquote',
  'ul',
  'ol',
  'li',
  'a',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'hr',
  'div',
  'span',
  'section',
]);

/**
 * Converts trusted-or-authored manuscript body HTML/plain text into strictly safe
 * semantic HTML for the initial server-rendered response inside <div id="root">.
 * Zero external dependencies. Strips scripts, styles, iframes, comments, inline
 * event handlers, and unsafe URL schemes while keeping headings, paragraphs, lists,
 * footnotes, references, and safe hyperlinks intact for Googlebot.
 *
 * @param {string} raw
 * @returns {string}
 */
export function sanitizeInitialBodyHtml(raw) {
  const input = String(raw || '').trim();
  if (!input) return '';

  // Plain text (no HTML element tags) -> semantic paragraphs
  if (!/<\/?(?:p|div|h[1-6]|br|ul|ol|li|blockquote|table|section|article|sup|a|strong|em)\b/i.test(input)) {
    return input
      .split(/\n{2,}/)
      .map((block) => block.trim())
      .filter(Boolean)
      .map((block) => {
        if (/^(?:[IVXLCDM]+\.\s+|\d+\.\s+)[A-Z]/.test(block) && block.length <= 120 && !block.includes('\n')) {
          return `<h2>${escapeHtml(block)}</h2>`;
        }
        return `<p>${escapeHtml(block).replace(/\n/g, '<br />')}</p>`;
      })
      .join('\n');
  }

  // Strip dangerous container elements completely (including their inner content)
  let cleaned = input
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<!\[if[\s\S]*?\]>/gi, '')
    .replace(/<!\[endif\]>/gi, '')
    .replace(/&lt;!\[if[\s\S]*?\]&gt;/gi, '')
    .replace(/&lt;!\[endif\]&gt;/gi, '')
    .replace(/<(script|style|iframe|object|embed|svg|math|form|input|button|textarea|select|noscript)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|style|iframe|object|embed|svg|math|form|input|button|textarea|select|meta|link|base)\b[^>]*\/?>/gi, '');

  // Rewrite tags through a strict allowlist (downgrade any h1 inside body to h2 so page has one H1)
  cleaned = cleaned.replace(/<\/?([a-zA-Z0-9]+)(\s[^>]*)?>/g, (match, rawTag, rawAttrs = '') => {
    const isClosing = match.startsWith('</');
    let tag = String(rawTag).toLowerCase();
    if (tag === 'h1') tag = 'h2';
    if (!ALLOWED_HTML_TAGS.has(tag)) return '';
    if (isClosing) return tag === 'br' || tag === 'hr' ? '' : `</${tag}>`;
    if (tag === 'br') return '<br />';
    if (tag === 'hr') return '<hr />';

    const safeAttrs = [];
    if (tag === 'a') {
      const hrefMatch = String(rawAttrs).match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i);
      const safeUrl = sanitizeHref(hrefMatch?.[1] || hrefMatch?.[2] || hrefMatch?.[3] || '');
      if (safeUrl) {
        safeAttrs.push(`href="${escapeHtml(safeUrl)}"`);
        if (/^https?:\/\//i.test(safeUrl)) {
          safeAttrs.push('rel="noopener noreferrer"');
        }
      }
    }
    const idMatch = String(rawAttrs).match(/\bid\s*=\s*(?:"([a-zA-Z0-9_-]{1,80})"|'([a-zA-Z0-9_-]{1,80})')/i);
    if (idMatch) {
      safeAttrs.push(`id="${escapeHtml(idMatch[1] || idMatch[2])}"`);
    }
    return safeAttrs.length > 0 ? `<${tag} ${safeAttrs.join(' ')}>` : `<${tag}>`;
  });

  return cleaned.trim();
}

/**
 * Formats an ISO date string into a concise human-readable date for initial HTML.
 * @param {string} raw
 * @returns {string}
 */
function formatReadableDate(raw) {
  if (!raw) return '';
  const datePart = String(raw).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return datePart;
  return datePart;
}

/**
 * Queries Firestore's public REST API for a single STRICTLY PUBLISHED research paper,
 * blog, or legal news item matching the requested slug. Falls back to the built-in
 * Founding Editorial Note when requested. Returns null for drafts, rejected/pending
 * manuscripts, missing slugs, or unsafe input.
 *
 * @param {object} options
 * @param {'blog' | 'news' | 'research'} options.type
 * @param {string} options.slug
 * @param {string} [options.projectId]
 * @param {string} [options.apiKey]
 * @param {string} [options.firestoreDatabaseId]
 * @param {typeof fetch} [options.fetchImpl]
 * @returns {Promise<{
 *   type: 'blog' | 'news' | 'research';
 *   slug: string;
 *   title: string;
 *   description: string;
 *   authorName: string;
 *   authorAffiliation?: string;
 *   coAuthors?: string[];
 *   category: string;
 *   keywords?: string;
 *   bodyText?: string;
 *   pdfUrl?: string;
 *   sourceName?: string;
 *   imageUrl: string;
 *   publishedAt: string;
 *   updatedAt: string;
 *   trackingId?: string;
 * } | null>}
 */
export async function fetchPublishedArticleMeta({
  type,
  slug: rawSlug,
  projectId = DEFAULT_FIREBASE_WEB_CONFIG.projectId,
  apiKey = DEFAULT_FIREBASE_WEB_CONFIG.apiKey,
  firestoreDatabaseId = DEFAULT_FIREBASE_WEB_CONFIG.firestoreDatabaseId,
  fetchImpl = fetch,
}) {
  const slug = sanitizePublicSlug(rawSlug);
  if (!slug || (type !== 'blog' && type !== 'news' && type !== 'research')) return null;

  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(firestoreDatabaseId)}/documents:runQuery?key=${encodeURIComponent(apiKey)}`;

  const queryCollection = async (collectionId, selectFields) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId }],
            where: {
              compositeFilter: {
                op: 'AND',
                filters: [
                  {
                    fieldFilter: {
                      field: { fieldPath: 'status' },
                      op: 'EQUAL',
                      value: { stringValue: 'published' },
                    },
                  },
                  {
                    fieldFilter: {
                      field: { fieldPath: 'slug' },
                      op: 'EQUAL',
                      value: { stringValue: slug },
                    },
                  },
                ],
              },
            },
            select: {
              fields: selectFields.map((fieldPath) => ({ fieldPath })),
            },
            limit: 1,
          },
        }),
      });
      if (!response.ok) return null;
      const rows = await response.json();
      if (!Array.isArray(rows)) return null;
      const doc = rows.find((row) => row && row.document)?.document;
      if (!doc?.fields) return null;
      // Defense in depth: strictly refuse non-published documents
      if (readField(doc.fields, 'status') !== 'published') return null;
      return doc.fields;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };

  if (type === 'research') {
    // Strictly public fields only — never select authorEmail, authorUid, assignedEditorUid, or authorFeedback
    const researchFields = [
      'slug',
      'status',
      'title',
      'abstract',
      'subtitle',
      'intro',
      'bodyText',
      'authorName',
      'institution',
      'authorAffiliation',
      'coAuthors',
      'category',
      'keywords',
      'featuredImageUrl',
      'documentDownloadURL',
      'publishedAt',
      'updatedAt',
      'trackingId',
      'manuscriptId',
    ];
    const fields =
      (await queryCollection('manuscripts', researchFields)) ||
      (await queryCollection('articles', researchFields));
    if (!fields) {
      if (slug === FOUNDING_EDITORIAL_ARTICLE.slug) {
        return { ...FOUNDING_EDITORIAL_ARTICLE };
      }
      return null;
    }

    const resolvedSlug = sanitizePublicSlug(readField(fields, 'slug') || slug) || slug;
    const title = readField(fields, 'title').trim() || 'Research Paper';
    const rawDesc =
      readField(fields, 'abstract') ||
      readField(fields, 'subtitle') ||
      readField(fields, 'intro');
    const description = truncateText(rawDesc, 220) || `Read "${title}" on ${SITE_NAME}.`;
    const authorName = readField(fields, 'authorName').trim() || `${SITE_NAME} Editorial Desk`;
    const authorAffiliation =
      readField(fields, 'authorAffiliation').trim() || readField(fields, 'institution').trim();
    const coAuthors = readStringList(fields, 'coAuthors');
    const category = readField(fields, 'category').trim() || 'Legal Research';
    const keywords = readField(fields, 'keywords').trim();
    const bodyText = readField(fields, 'bodyText').trim();
    const pdfUrl = sanitizePdfUrl(readField(fields, 'documentDownloadURL'));
    const imageUrl = sanitizeOgImageUrl(readField(fields, 'featuredImageUrl'));
    const publishedAt = readField(fields, 'publishedAt') || readField(fields, 'updatedAt');
    const updatedAt = readField(fields, 'updatedAt') || publishedAt;
    const trackingId = readField(fields, 'trackingId') || readField(fields, 'manuscriptId');

    return {
      type: 'research',
      slug: resolvedSlug,
      title,
      description,
      authorName,
      authorAffiliation,
      coAuthors,
      category,
      keywords,
      bodyText,
      pdfUrl,
      imageUrl,
      publishedAt,
      updatedAt,
      trackingId,
    };
  }

  // Strictly public fields only — never select authorEmail or authorUid
  const collectionId = type === 'blog' ? 'blogs' : 'legalNews';
  const fields = await queryCollection(collectionId, [
    'slug',
    'status',
    'title',
    'headline',
    'subtitle',
    'intro',
    'summary',
    'content',
    'authorName',
    'category',
    'tags',
    'sourceName',
    'featuredImageUrl',
    'publishedAt',
    'originalPublicationDate',
    'updatedAt',
  ]);
  if (!fields) return null;

  const resolvedSlug = sanitizePublicSlug(readField(fields, 'slug') || slug) || slug;
  const rawTitle =
    type === 'blog' ? readField(fields, 'title') : readField(fields, 'headline');
  const title = rawTitle.trim() || (type === 'blog' ? 'Daily Blog Article' : 'Legal News Report');
  const rawDesc =
    type === 'blog'
      ? readField(fields, 'intro') || readField(fields, 'subtitle')
      : readField(fields, 'summary');
  const description = truncateText(rawDesc) || `Read "${title}" on ${SITE_NAME}.`;
  const authorName = readField(fields, 'authorName').trim() || `${SITE_NAME} Editorial Desk`;
  const category =
    readField(fields, 'category').trim() ||
    (type === 'blog' ? 'Legal Commentary' : 'Legal News');
  const tagsList = readStringList(fields, 'tags');
  const keywords = tagsList.join(', ');
  const bodyText = readField(fields, 'content').trim();
  const sourceName = readField(fields, 'sourceName').trim();
  const imageUrl = sanitizeOgImageUrl(readField(fields, 'featuredImageUrl'));
  const publishedAt =
    (type === 'news' ? readField(fields, 'originalPublicationDate') : '') ||
    readField(fields, 'publishedAt') ||
    readField(fields, 'updatedAt');
  const updatedAt = readField(fields, 'updatedAt') || publishedAt;

  return {
    type,
    slug: resolvedSlug,
    title,
    description,
    authorName,
    category,
    keywords,
    bodyText,
    sourceName,
    imageUrl,
    publishedAt,
    updatedAt,
  };
}

/**
 * Builds the initial server-rendered semantic HTML placed inside <div id="root">
 * so Googlebot and other crawlers immediately see the full article H1, author,
 * metadata, abstract/summary, content, references/footnotes, and crawlable links.
 * React 19 createRoot().render() cleanly replaces #root on mount with zero visual change.
 */
function buildInitialRootHtml({ type, article, origin, prefix, sectionLabel }) {
  if (!article) {
    const missingLabel = type === 'research' ? 'Research Paper Not Found' : 'Article Not Found';
    return `<main style="max-width:760px;margin:0 auto;padding:48px 24px;font-family:Georgia,serif;color:#161B24;"><h1>${escapeHtml(missingLabel)}</h1><p>The requested publication could not be found or is not yet published on ${escapeHtml(SITE_NAME)}.</p><nav aria-label="Primary"><a href="/">Home</a> · <a href="${escapeHtml(prefix)}">${escapeHtml(sectionLabel)}</a> · <a href="/archive">Archive</a></nav></main>`;
  }

  const allAuthors = [article.authorName, ...(article.coAuthors || [])].filter(Boolean);
  const pubDate = formatReadableDate(article.publishedAt);
  const bodyHtml = sanitizeInitialBodyHtml(article.bodyText || '');

  const metaParts = [
    article.category ? `<span>${escapeHtml(article.category)}</span>` : '',
    article.trackingId ? `<span>ID: ${escapeHtml(article.trackingId)}</span>` : '',
    pubDate ? `<time datetime="${escapeHtml(pubDate)}">${escapeHtml(pubDate)}</time>` : '',
    article.sourceName ? `<span>Source: ${escapeHtml(article.sourceName)}</span>` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const authorLine = allAuthors.length
    ? `<p><strong>${allAuthors.map((n) => escapeHtml(n)).join(', ')}</strong>${
        article.authorAffiliation ? ` — ${escapeHtml(article.authorAffiliation)}` : ''
      }</p>`
    : '';

  const abstractHeading = type === 'research' ? 'Abstract' : 'Summary';
  const abstractBlock = article.description
    ? `<section aria-label="${abstractHeading}"><h2>${abstractHeading}</h2><p>${escapeHtml(article.description)}</p></section>`
    : '';

  const keywordsBlock = article.keywords
    ? `<p><strong>Keywords:</strong> ${escapeHtml(article.keywords)}</p>`
    : '';

  const pdfBlock = article.pdfUrl
    ? `<p><a href="${escapeHtml(article.pdfUrl)}" rel="noopener noreferrer">Download Manuscript PDF</a></p>`
    : '';

  const navLinks = [
    `<a href="/">Home</a>`,
    `<a href="/research">Research Papers</a>`,
    `<a href="/current-issue">Current Issue</a>`,
    `<a href="/archive">Archive</a>`,
    `<a href="/daily-blogs">Daily Blogs</a>`,
    `<a href="/legal-news">Legal News</a>`,
    `<a href="/editorial-board">Editorial Board</a>`,
    `<a href="/about">About</a>`,
  ].join(' · ');

  return `<main style="max-width:860px;margin:0 auto;padding:40px 24px;font-family:Georgia,serif;color:#161B24;line-height:1.7;">
      <nav aria-label="Breadcrumb" style="font-size:13px;margin-bottom:16px;"><a href="/">Home</a> &rsaquo; <a href="${escapeHtml(prefix)}">${escapeHtml(sectionLabel)}</a> &rsaquo; <span>${escapeHtml(article.title)}</span></nav>
      <article>
        <header>
          <p style="font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#5B6676;">${metaParts}</p>
          <h1>${escapeHtml(article.title)}</h1>
          ${authorLine}
          <p style="font-size:13px;color:#5B6676;">${escapeHtml(SITE_NAME)}</p>
        </header>
        ${abstractBlock}
        ${keywordsBlock}
        ${pdfBlock}
        ${bodyHtml ? `<section aria-label="Article Content">${bodyHtml}</section>` : ''}
      </article>
      <footer style="margin-top:40px;padding-top:16px;border-top:1px solid #E4DDD0;font-size:13px;">
        <nav aria-label="Journal Sections">${navLinks}</nav>
      </footer>
    </main>`.replace(/\s{2,}/g, ' ');
}

/**
 * Strips default meta/canonical/robots/title/json-ld tags from the SPA HTML shell
 * and injects article- or research-paper-specific SEO, Open Graph, BreadcrumbList JSON-LD,
 * and semantic initial body HTML inside <div id="root">.
 *
 * @param {string} baseHtml
 * @param {object} options
 * @param {'blog' | 'news' | 'research'} options.type
 * @param {string} options.slug
 * @param {{
 *   type: 'blog' | 'news' | 'research';
 *   slug: string;
 *   title: string;
 *   description: string;
 *   authorName: string;
 *   authorAffiliation?: string;
 *   coAuthors?: string[];
 *   category: string;
 *   keywords?: string;
 *   bodyText?: string;
 *   pdfUrl?: string;
 *   sourceName?: string;
 *   imageUrl: string;
 *   publishedAt: string;
 *   updatedAt: string;
 *   trackingId?: string;
 * } | null} options.article
 * @param {string} [options.siteUrl]
 * @returns {string}
 */
export function injectArticleMetaHtml(
  baseHtml,
  { type, slug, article, siteUrl = CANONICAL_SITE_URL }
) {
  const origin = String(siteUrl || CANONICAL_SITE_URL).replace(/\/+$/, '');
  const prefix =
    type === 'research' ? '/research' : type === 'blog' ? '/daily-blogs' : '/legal-news';
  const sectionLabel =
    type === 'research' ? 'Research Papers' : type === 'blog' ? 'Daily Blogs' : 'Legal News';
  const safeSlug = encodeURIComponent(article?.slug || slug || '');
  const canonicalUrl = `${origin}${prefix}/${safeSlug}`;

  // Rewrite relative icon links so nested article paths resolve them from site root
  let html = String(baseHtml || '')
    .replace(/href="\.\/favicon\.png"/g, 'href="/favicon.png"')
    .replace(/href="\.\/aequivara-logo-256\.png"/g, 'href="/aequivara-logo-256.png"');

  // Remove existing replaceable head tags
  html = html
    .replace(/<title>[\s\S]*?<\/title>\s*/gi, '')
    .replace(/<meta\s+name="description"[\s\S]*?\/>\s*/gi, '')
    .replace(/<meta\s+name="robots"[\s\S]*?\/>\s*/gi, '')
    .replace(/<link\s+rel="canonical"[\s\S]*?\/>\s*/gi, '')
    .replace(/<meta\s+property="og:[^"]+"[\s\S]*?\/>\s*/gi, '')
    .replace(/<meta\s+name="twitter:[^"]+"[\s\S]*?\/>\s*/gi, '')
    .replace(/<script\s+type="application\/ld\+json">[\s\S]*?<\/script>\s*/gi, '');

  const tags = [];

  if (!article) {
    const missingLabel = type === 'research' ? 'Research Paper Not Found' : 'Article Not Found';
    const missingTitle = `${missingLabel} — ${sectionLabel} | ${SITE_NAME}`;
    const missingDesc =
      type === 'research'
        ? `The requested research paper could not be found or is not yet published on ${SITE_NAME}.`
        : `The requested ${sectionLabel.toLowerCase()} article could not be found or is no longer published on ${SITE_NAME}.`;
    tags.push(`<title>${escapeHtml(missingTitle)}</title>`);
    tags.push(`<meta name="description" content="${escapeHtml(missingDesc)}" />`);
    tags.push(`<meta name="robots" content="noindex, nofollow" />`);
    tags.push(`<link rel="canonical" href="${escapeHtml(`${origin}${prefix}`)}" />`);
    tags.push(`<meta property="og:type" content="website" />`);
    tags.push(`<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />`);
    tags.push(`<meta property="og:title" content="${escapeHtml(missingTitle)}" />`);
    tags.push(`<meta property="og:description" content="${escapeHtml(missingDesc)}" />`);
    tags.push(`<meta property="og:url" content="${escapeHtml(`${origin}${prefix}`)}" />`);
    tags.push(`<meta property="og:image" content="${escapeHtml(DEFAULT_OG_IMAGE)}" />`);
    tags.push(`<meta name="twitter:card" content="summary_large_image" />`);
    tags.push(`<meta name="twitter:title" content="${escapeHtml(missingTitle)}" />`);
    tags.push(`<meta name="twitter:description" content="${escapeHtml(missingDesc)}" />`);
    tags.push(`<meta name="twitter:image" content="${escapeHtml(DEFAULT_OG_IMAGE)}" />`);
  } else {
    const fullTitle = `${article.title} — ${sectionLabel} | ${SITE_NAME}`;
    const allAuthors = [article.authorName, ...(article.coAuthors || [])].filter(Boolean);
    const articleNode =
      type === 'research'
        ? {
            '@type': 'ScholarlyArticle',
            '@id': `${canonicalUrl}#article`,
            headline: article.title,
            description: article.description,
            abstract: article.description,
            url: canonicalUrl,
            mainEntityOfPage: {
              '@type': 'WebPage',
              '@id': canonicalUrl,
            },
            image: [article.imageUrl],
            author: allAuthors.map((name) => ({ '@type': 'Person', name })),
            publisher: {
              '@type': 'Organization',
              '@id': `${origin}/#organization`,
              name: SITE_NAME,
              logo: {
                '@type': 'ImageObject',
                url: DEFAULT_OG_IMAGE,
              },
            },
            isPartOf: {
              '@type': 'Periodical',
              '@id': `${origin}/#periodical`,
              name: SITE_NAME,
            },
            inLanguage: 'en',
            isAccessibleForFree: true,
            articleSection: article.category,
            ...(article.keywords ? { keywords: article.keywords } : {}),
            ...(article.publishedAt ? { datePublished: article.publishedAt.slice(0, 10) } : {}),
            ...(article.updatedAt ? { dateModified: article.updatedAt.slice(0, 10) } : {}),
          }
        : {
            '@type': type === 'blog' ? 'BlogPosting' : 'NewsArticle',
            '@id': `${canonicalUrl}#article`,
            headline: article.title,
            description: article.description,
            url: canonicalUrl,
            mainEntityOfPage: {
              '@type': 'WebPage',
              '@id': canonicalUrl,
            },
            image: [article.imageUrl],
            author: {
              '@type': 'Person',
              name: article.authorName,
            },
            publisher: {
              '@type': 'Organization',
              '@id': `${origin}/#organization`,
              name: SITE_NAME,
              logo: {
                '@type': 'ImageObject',
                url: DEFAULT_OG_IMAGE,
              },
            },
            articleSection: article.category,
            ...(article.keywords ? { keywords: article.keywords } : {}),
            ...(article.publishedAt ? { datePublished: article.publishedAt } : {}),
            ...(article.updatedAt ? { dateModified: article.updatedAt } : {}),
          };

    const breadcrumbNode = {
      '@type': 'BreadcrumbList',
      '@id': `${canonicalUrl}#breadcrumb`,
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: `${origin}/`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: sectionLabel,
          item: `${origin}${prefix}`,
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: article.title,
          item: canonicalUrl,
        },
      ],
    };

    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [articleNode, breadcrumbNode],
    };

    tags.push(`<title>${escapeHtml(fullTitle)}</title>`);
    tags.push(`<meta name="description" content="${escapeHtml(article.description)}" />`);
    tags.push(`<meta name="robots" content="index, follow" />`);
    tags.push(`<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`);
    tags.push(`<meta property="og:type" content="article" />`);
    tags.push(`<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />`);
    tags.push(`<meta property="og:title" content="${escapeHtml(article.title)}" />`);
    tags.push(`<meta property="og:description" content="${escapeHtml(article.description)}" />`);
    tags.push(`<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`);
    tags.push(`<meta property="og:image" content="${escapeHtml(article.imageUrl)}" />`);
    if (article.publishedAt) {
      tags.push(`<meta property="article:published_time" content="${escapeHtml(article.publishedAt)}" />`);
    }
    if (article.updatedAt) {
      tags.push(`<meta property="article:modified_time" content="${escapeHtml(article.updatedAt)}" />`);
    }
    tags.push(`<meta property="article:section" content="${escapeHtml(article.category)}" />`);
    if (type === 'research') {
      tags.push(`<meta name="citation_title" content="${escapeHtml(article.title)}" />`);
      for (const author of allAuthors) {
        tags.push(`<meta name="citation_author" content="${escapeHtml(author)}" />`);
      }
      if (article.publishedAt) {
        const pubDate = article.publishedAt.slice(0, 10).replace(/-/g, '/');
        tags.push(`<meta name="citation_publication_date" content="${escapeHtml(pubDate)}" />`);
      }
      tags.push(`<meta name="citation_journal_title" content="${escapeHtml(SITE_NAME)}" />`);
      if (article.keywords) {
        tags.push(`<meta name="citation_keywords" content="${escapeHtml(article.keywords)}" />`);
      }
      if (article.pdfUrl) {
        tags.push(`<meta name="citation_pdf_url" content="${escapeHtml(article.pdfUrl)}" />`);
      }
    }
    tags.push(`<meta name="twitter:card" content="summary_large_image" />`);
    tags.push(`<meta name="twitter:title" content="${escapeHtml(article.title)}" />`);
    tags.push(`<meta name="twitter:description" content="${escapeHtml(article.description)}" />`);
    tags.push(`<meta name="twitter:image" content="${escapeHtml(article.imageUrl)}" />`);
    tags.push(`<script type="application/ld+json">${safeJsonLd(jsonLd)}</script>`);
  }

  const injected = `    ${tags.join('\n    ')}\n`;
  if (/<\/head>/i.test(html)) {
    html = html.replace(/<\/head>/i, `${injected}  </head>`);
  } else {
    html = `${injected}${html}`;
  }

  const rootHtml = buildInitialRootHtml({ type, article, origin, prefix, sectionLabel });
  html = html.replace(/<div\s+id="root">[\s\S]*?<\/div>/i, () => `<div id="root">${rootHtml}</div>`);

  return html;
}
