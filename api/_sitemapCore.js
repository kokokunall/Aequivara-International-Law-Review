/**
 * Shared dynamic XML sitemap & robots.txt generator for Aequivara International Law Review.
 * Zero external dependencies — runs identically on Vercel Serverless Functions (Node ESM),
 * Express server.ts, and Node unit tests.
 */

export const CANONICAL_SITE_URL = 'https://aequivara-international-law-review.vercel.app';

export const DEFAULT_FIREBASE_WEB_CONFIG = {
  projectId: 'jurisnova-law-review',
  apiKey: 'AIzaSyDKdyNgrYn-kXkZ1RYlEu8ZQegjG3UDhII',
  firestoreDatabaseId: 'ai-studio-jurisnovalawrevi-9bcea8f7-7588-41c5-8d16-a8e09a55c2cb',
};

/**
 * Genuine public static routes matching src/App.tsx (excludes all auth,
 * dashboard, submission, activation, founder, and API routes).
 */
export const PUBLIC_STATIC_ROUTES = [
  { path: '/', changefreq: 'daily', priority: '1.0' },
  { path: '/current-issue', changefreq: 'weekly', priority: '0.9' },
  { path: '/research', changefreq: 'daily', priority: '0.9' },
  { path: '/archive', changefreq: 'daily', priority: '0.9' },
  { path: '/articles', changefreq: 'daily', priority: '0.8' },
  { path: '/daily-blogs', changefreq: 'daily', priority: '0.8' },
  { path: '/legal-news', changefreq: 'daily', priority: '0.8' },
  { path: '/previous-issues', changefreq: 'monthly', priority: '0.8' },
  { path: '/about', changefreq: 'monthly', priority: '0.7' },
  { path: '/aims-and-scope', changefreq: 'monthly', priority: '0.7' },
  { path: '/editorial-board', changefreq: 'monthly', priority: '0.7' },
  { path: '/author-guidelines', changefreq: 'monthly', priority: '0.7' },
  { path: '/apply-editor', changefreq: 'monthly', priority: '0.6' },
  { path: '/visibility-assistance', changefreq: 'monthly', priority: '0.6' },
  { path: '/publication-charges', changefreq: 'monthly', priority: '0.6' },
  { path: '/founder', changefreq: 'monthly', priority: '0.6' },
  { path: '/contact', changefreq: 'monthly', priority: '0.6' },
  { path: '/internships', changefreq: 'monthly', priority: '0.5' },
  { path: '/peer-review-policy', changefreq: 'yearly', priority: '0.5' },
  { path: '/publication-ethics', changefreq: 'yearly', priority: '0.5' },
  { path: '/plagiarism-policy', changefreq: 'yearly', priority: '0.5' },
  { path: '/copyright-policy', changefreq: 'yearly', priority: '0.5' },
  { path: '/retraction-policy', changefreq: 'yearly', priority: '0.5' },
  { path: '/privacy-policy', changefreq: 'yearly', priority: '0.4' },
  { path: '/terms', changefreq: 'yearly', priority: '0.4' },
];

/**
 * Private / authenticated / system paths kept out of search indexing.
 */
export const DISALLOWED_PATHS = [
  '/api/',
  '/auth',
  '/login',
  '/register',
  '/dashboard',
  '/founder-console',
  '/founder-activation',
  '/activate-editor',
  '/submit',
  '/submit-manuscript',
];

/**
 * Built-in inaugural founding editorial note published on the journal archive.
 */
export const FOUNDING_EDITORIAL_ENTRY = {
  path: '/research/founding-editorial-note-aequivara-international-law-review',
  lastmod: '2026-01-15',
  changefreq: 'yearly',
  priority: '0.8',
};

/**
 * Escapes characters required by the XML 1.0 specification.
 * @param {string} value
 * @returns {string}
 */
export function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Normalizes a route path so canonical URLs never contain duplicates, query strings,
 * hash fragments, or inconsistent trailing slashes.
 * @param {string} rawPath
 * @returns {string}
 */
export function normalizeCanonicalPath(rawPath) {
  const withoutHash = String(rawPath || '/').split('#')[0];
  const withoutQuery = withoutHash.split('?')[0].trim();
  if (!withoutQuery || withoutQuery === '/') return '/';
  const withLeading = withoutQuery.startsWith('/') ? withoutQuery : `/${withoutQuery}`;
  const cleaned = withLeading.replace(/\/{2,}/g, '/').replace(/\/+$/, '');
  return cleaned || '/';
}

/**
 * Converts an ISO timestamp, SQLite datetime ("YYYY-MM-DD HH:MM:SS"), or date string
 * into the W3C Datetime YYYY-MM-DD format accepted by Google Search Console.
 * @param {unknown} raw
 * @returns {string | null}
 */
export function normalizeLastMod(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const parsed = new Date(`${trimmed}T00:00:00.000Z`);
    return Number.isNaN(parsed.getTime()) ? null : trimmed;
  }
  const isoCandidate = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(trimmed)
    ? `${trimmed.replace(' ', 'T')}Z`
    : trimmed;
  const parsed = new Date(isoCandidate);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

/**
 * Ensures a slug is safe to appear in a public URL path segment.
 * @param {unknown} rawSlug
 * @returns {string | null}
 */
export function sanitizePublicSlug(rawSlug) {
  if (typeof rawSlug !== 'string') return null;
  const trimmed = rawSlug.trim();
  if (!trimmed || trimmed.length > 220) return null;
  if (/[?#\r\n\t\\]/.test(trimmed) || trimmed.includes('..') || trimmed.includes('/')) {
    return null;
  }
  return trimmed;
}

/**
 * Reads a string or timestamp value from a Firestore REST document field map.
 * @param {Record<string, any> | undefined} fields
 * @param {string} key
 * @returns {string | null}
 */
function readFirestoreField(fields, key) {
  const entry = fields?.[key];
  if (!entry || typeof entry !== 'object') return null;
  if (typeof entry.stringValue === 'string') return entry.stringValue;
  if (typeof entry.timestampValue === 'string') return entry.timestampValue;
  return null;
}

/**
 * Queries Firestore's public REST API for ONLY published documents in a collection,
 * selecting strictly non-private metadata fields (slug, status, updatedAt, publishedAt).
 * Supports both Free Version and Paid Version published manuscripts identically.
 *
 * @param {object} options
 * @param {string} options.projectId
 * @param {string} options.apiKey
 * @param {string} options.firestoreDatabaseId
 * @param {string} options.collectionId
 * @param {number} [options.maxDocs]
 * @param {typeof fetch} [options.fetchImpl]
 * @returns {Promise<Array<{ slug: string; lastmod: string | null }>>}
 */
async function queryPublishedCollection({
  projectId,
  apiKey,
  firestoreDatabaseId,
  collectionId,
  maxDocs = 1000,
  fetchImpl = fetch,
}) {
  const pageSize = 200;
  const results = [];
  let offset = 0;
  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(firestoreDatabaseId)}/documents:runQuery?key=${encodeURIComponent(apiKey)}`;

  while (results.length < maxDocs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    let rows;
    try {
      const response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'status' },
                op: 'EQUAL',
                value: { stringValue: 'published' },
              },
            },
            select: {
              fields: [
                { fieldPath: 'slug' },
                { fieldPath: 'status' },
                { fieldPath: 'updatedAt' },
                { fieldPath: 'publishedAt' },
              ],
            },
            limit: pageSize,
            offset,
          },
        }),
      });
      if (!response.ok) break;
      rows = await response.json();
    } catch {
      break;
    } finally {
      clearTimeout(timer);
    }

    if (!Array.isArray(rows)) break;
    const docs = rows.filter((row) => row && row.document);
    if (docs.length === 0) break;

    for (const row of docs) {
      const fields = row.document.fields || {};
      const status = readFirestoreField(fields, 'status');
      // Defense in depth: strictly exclude drafts, pending, rejected, or unpublished records
      if (status !== 'published') continue;

      const docId = String(row.document.name || '').split('/').pop() || '';
      const rawSlug = readFirestoreField(fields, 'slug') || docId;
      const slug = sanitizePublicSlug(rawSlug);
      if (!slug) continue;

      const updatedAt = readFirestoreField(fields, 'updatedAt');
      const publishedAt = readFirestoreField(fields, 'publishedAt');
      const lastmod = normalizeLastMod(updatedAt) || normalizeLastMod(publishedAt);
      results.push({ slug, lastmod });
    }

    if (docs.length < pageSize) break;
    offset += docs.length;
  }

  return results;
}

/**
 * Fetches all publicly published manuscripts, articles, daily blogs, and legal news
 * entries from Firestore using strictly public read queries.
 *
 * @param {object} [config]
 * @param {string} [config.projectId]
 * @param {string} [config.apiKey]
 * @param {string} [config.firestoreDatabaseId]
 * @param {typeof fetch} [config.fetchImpl]
 * @returns {Promise<Array<{ path: string; lastmod: string | null; changefreq: string; priority: string }>>}
 */
export async function fetchPublishedFirestoreSitemapEntries(config = {}) {
  const projectId = config.projectId || DEFAULT_FIREBASE_WEB_CONFIG.projectId;
  const apiKey = config.apiKey || DEFAULT_FIREBASE_WEB_CONFIG.apiKey;
  const firestoreDatabaseId =
    config.firestoreDatabaseId || DEFAULT_FIREBASE_WEB_CONFIG.firestoreDatabaseId;
  const fetchImpl = config.fetchImpl || fetch;

  const collections = [
    { id: 'manuscripts', prefix: '/research/', changefreq: 'monthly', priority: '0.9' },
    { id: 'articles', prefix: '/research/', changefreq: 'monthly', priority: '0.9' },
    { id: 'blogs', prefix: '/daily-blogs/', changefreq: 'monthly', priority: '0.7' },
    { id: 'legalNews', prefix: '/legal-news/', changefreq: 'weekly', priority: '0.7' },
  ];

  const settled = await Promise.all(
    collections.map(async (col) => {
      const items = await queryPublishedCollection({
        projectId,
        apiKey,
        firestoreDatabaseId,
        collectionId: col.id,
        fetchImpl,
      });
      return items.map((item) => ({
        path: `${col.prefix}${encodeURIComponent(item.slug)}`,
        lastmod: item.lastmod,
        changefreq: col.changefreq,
        priority: col.priority,
      }));
    })
  );

  return settled.flat();
}

/**
 * Builds a standards-compliant Google XML Sitemap document from route entries.
 * Deduplicates identical canonical URLs and retains the newest valid lastmod date.
 *
 * @param {Array<{ path: string; lastmod?: string | null; changefreq?: string; priority?: string }>} entries
 * @param {string} [siteUrl]
 * @returns {string}
 */
export function buildSitemapXml(entries, siteUrl = CANONICAL_SITE_URL) {
  const baseOrigin = String(siteUrl || CANONICAL_SITE_URL).replace(/\/+$/, '');
  /** @type {Map<string, { loc: string; lastmod: string | null; changefreq: string; priority: string }>} */
  const byLoc = new Map();

  for (const entry of entries || []) {
    if (!entry || typeof entry.path !== 'string') continue;
    const normalizedPath = normalizeCanonicalPath(entry.path);
    // Double-check private routes can never leak into the sitemap
    if (
      DISALLOWED_PATHS.some(
        (prefix) =>
          normalizedPath === prefix ||
          normalizedPath.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`)
      )
    ) {
      continue;
    }

    const loc = normalizedPath === '/' ? `${baseOrigin}/` : `${baseOrigin}${normalizedPath}`;
    const lastmod = normalizeLastMod(entry.lastmod);
    const changefreq = entry.changefreq || 'monthly';
    const priority = entry.priority || '0.5';

    const existing = byLoc.get(loc);
    if (!existing) {
      byLoc.set(loc, { loc, lastmod, changefreq, priority });
    } else if (lastmod && (!existing.lastmod || lastmod > existing.lastmod)) {
      existing.lastmod = lastmod;
    }
  }

  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];

  for (const item of byLoc.values()) {
    lines.push('  <url>');
    lines.push(`    <loc>${escapeXml(item.loc)}</loc>`);
    if (item.lastmod) {
      lines.push(`    <lastmod>${escapeXml(item.lastmod)}</lastmod>`);
    }
    if (item.changefreq) {
      lines.push(`    <changefreq>${escapeXml(item.changefreq)}</changefreq>`);
    }
    if (item.priority) {
      lines.push(`    <priority>${escapeXml(item.priority)}</priority>`);
    }
    lines.push('  </url>');
  }

  lines.push('</urlset>');
  return `${lines.join('\n')}\n`;
}

/**
 * Generates robots.txt allowing crawlers full access to public journal content
 * while excluding auth, dashboard, founder, submission, and API endpoints.
 *
 * @param {string} [siteUrl]
 * @returns {string}
 */
export function buildRobotsTxt(siteUrl = CANONICAL_SITE_URL) {
  const baseOrigin = String(siteUrl || CANONICAL_SITE_URL).replace(/\/+$/, '');
  const lines = ['User-agent: *', 'Allow: /'];
  for (const blocked of DISALLOWED_PATHS) {
    lines.push(`Disallow: ${blocked}`);
  }
  lines.push('');
  lines.push(`Sitemap: ${baseOrigin}/sitemap.xml`);
  return `${lines.join('\n')}\n`;
}
