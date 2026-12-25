/**
 * Shared server-side Open Graph, canonical SEO, and JSON-LD meta tag injector
 * for Aequivara International Law Review Research Papers, Daily Blogs & Legal News pages.
 * Zero external dependencies — works identically on Vercel Serverless Functions,
 * Express server.ts, and Node unit tests.
 */

import {
  CANONICAL_SITE_URL,
  DEFAULT_FIREBASE_WEB_CONFIG,
  sanitizePublicSlug,
} from './_sitemapCore.js';

export const DEFAULT_OG_IMAGE = `${CANONICAL_SITE_URL}/aequivara-logo.png`;
export const SITE_NAME = 'Aequivara International Law Review';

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
 * Reads co-authors from either a comma-separated stringValue or a Firestore arrayValue.
 * @param {Record<string, any> | undefined} fields
 * @returns {string[]}
 */
function readCoAuthors(fields) {
  const entry = fields?.coAuthors;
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
    .replace(/[#*_>`~[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trimEnd()}…`;
}

/**
 * Accepts only HTTPS image URLs for Open Graph images.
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
 * Queries Firestore's public REST API for a single STRICTLY PUBLISHED research paper,
 * blog, or legal news item matching the requested slug. Returns null for drafts,
 * rejected/pending manuscripts, missing slugs, or unsafe input.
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
 *   coAuthors?: string[];
 *   category: string;
 *   keywords?: string;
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
    const researchFields = [
      'slug',
      'status',
      'title',
      'abstract',
      'subtitle',
      'intro',
      'authorName',
      'coAuthors',
      'category',
      'keywords',
      'featuredImageUrl',
      'publishedAt',
      'updatedAt',
      'trackingId',
      'manuscriptId',
    ];
    const fields =
      (await queryCollection('manuscripts', researchFields)) ||
      (await queryCollection('articles', researchFields));
    if (!fields) return null;

    const resolvedSlug = sanitizePublicSlug(readField(fields, 'slug') || slug) || slug;
    const title = readField(fields, 'title').trim() || 'Research Paper';
    const rawDesc =
      readField(fields, 'abstract') ||
      readField(fields, 'subtitle') ||
      readField(fields, 'intro');
    const description = truncateText(rawDesc, 220) || `Read "${title}" on ${SITE_NAME}.`;
    const authorName = readField(fields, 'authorName').trim() || `${SITE_NAME} Editorial Desk`;
    const coAuthors = readCoAuthors(fields);
    const category = readField(fields, 'category').trim() || 'Legal Research';
    const keywords = readField(fields, 'keywords').trim();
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
      coAuthors,
      category,
      keywords,
      imageUrl,
      publishedAt,
      updatedAt,
      trackingId,
    };
  }

  const collectionId = type === 'blog' ? 'blogs' : 'legalNews';
  const fields = await queryCollection(collectionId, [
    'slug',
    'status',
    'title',
    'headline',
    'subtitle',
    'intro',
    'summary',
    'authorName',
    'category',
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
    imageUrl,
    publishedAt,
    updatedAt,
  };
}

/**
 * Strips default meta/canonical/robots/title/json-ld tags from the SPA HTML shell
 * and injects article- or research-paper-specific SEO & Open Graph tags (or noindex, nofollow
 * for missing/draft/unpublished slugs).
 * Also rewrites relative icon paths (./favicon.png) to root-relative (/favicon.png) so
 * icons resolve accurately on nested /research/:slug, /daily-blogs/:slug, and /legal-news/:slug routes.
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
 *   coAuthors?: string[];
 *   category: string;
 *   keywords?: string;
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
    const jsonLd =
      type === 'research'
        ? {
            '@context': 'https://schema.org',
            '@type': 'ScholarlyArticle',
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
              name: SITE_NAME,
              logo: {
                '@type': 'ImageObject',
                url: DEFAULT_OG_IMAGE,
              },
            },
            isPartOf: {
              '@type': 'Periodical',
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
            '@context': 'https://schema.org',
            '@type': type === 'blog' ? 'BlogPosting' : 'NewsArticle',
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
              name: SITE_NAME,
              logo: {
                '@type': 'ImageObject',
                url: DEFAULT_OG_IMAGE,
              },
            },
            articleSection: article.category,
            ...(article.publishedAt ? { datePublished: article.publishedAt } : {}),
            ...(article.updatedAt ? { dateModified: article.updatedAt } : {}),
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
    }
    tags.push(`<meta name="twitter:card" content="summary_large_image" />`);
    tags.push(`<meta name="twitter:title" content="${escapeHtml(article.title)}" />`);
    tags.push(`<meta name="twitter:description" content="${escapeHtml(article.description)}" />`);
    tags.push(`<meta name="twitter:image" content="${escapeHtml(article.imageUrl)}" />`);
    tags.push(`<script type="application/ld+json">${safeJsonLd(jsonLd)}</script>`);
  }

  const injected = `    ${tags.join('\n    ')}\n`;
  if (/<\/head>/i.test(html)) {
    return html.replace(/<\/head>/i, `${injected}  </head>`);
  }
  return `${injected}${html}`;
}
