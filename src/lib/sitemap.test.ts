import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CANONICAL_SITE_URL,
  DISALLOWED_PATHS,
  PUBLIC_STATIC_ROUTES,
  buildRobotsTxt,
  buildSitemapXml,
  escapeXml,
  fetchPublishedFirestoreSitemapEntries,
  normalizeCanonicalPath,
  normalizeLastMod,
  sanitizePublicSlug,
} from '../../api/_sitemapCore.js';

test('buildSitemapXml emits valid XML 1.0 with canonical URLs, deduplication, and private-route exclusion', () => {
  const xml = buildSitemapXml([
    ...PUBLIC_STATIC_ROUTES,
    { path: '/research/free-test-paper', lastmod: '2026-12-10T12:00:00.000Z', changefreq: 'monthly', priority: '0.9' },
    { path: '/research/free-test-paper/', lastmod: '2026-12-20T09:00:00.000Z', changefreq: 'monthly', priority: '0.9' },
    { path: '/research/paid-test-paper', lastmod: '2026-12-19 08:30:00', changefreq: 'monthly', priority: '0.9' },
    { path: '/daily-blogs/test-legal-blog', lastmod: '2026-12-18T17:21:59.822Z', changefreq: 'monthly', priority: '0.7' },
    { path: '/legal-news/test-legal-news', lastmod: '2026-12-21', changefreq: 'weekly', priority: '0.7' },
    // Private routes must NEVER appear even if mistakenly passed
    { path: '/auth', lastmod: '2026-12-20' },
    { path: '/login', lastmod: '2026-12-20' },
    { path: '/dashboard/author', lastmod: '2026-12-20' },
    { path: '/dashboard/editor', lastmod: '2026-12-20' },
    { path: '/founder-console', lastmod: '2026-12-20' },
    { path: '/submit', lastmod: '2026-12-20' },
    { path: '/api/public/bootstrap', lastmod: '2026-12-20' },
  ]);

  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(xml.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
  assert.ok(xml.trim().endsWith('</urlset>'));
  assert.ok(xml.includes(`<loc>${CANONICAL_SITE_URL}/</loc>`));
  assert.ok(xml.includes(`<loc>${CANONICAL_SITE_URL}/research</loc>`));
  assert.ok(xml.includes(`<loc>${CANONICAL_SITE_URL}/research/free-test-paper</loc>`));
  assert.ok(xml.includes(`<loc>${CANONICAL_SITE_URL}/research/paid-test-paper</loc>`));
  assert.ok(xml.includes(`<loc>${CANONICAL_SITE_URL}/daily-blogs/test-legal-blog</loc>`));
  assert.ok(xml.includes(`<loc>${CANONICAL_SITE_URL}/legal-news/test-legal-news</loc>`));

  // Deduplicated and kept newest lastmod
  const matches = xml.match(/<loc>https:\/\/aequivara-international-law-review\.vercel\.app\/research\/free-test-paper<\/loc>/g) || [];
  assert.equal(matches.length, 1);
  assert.ok(xml.includes('<lastmod>2026-12-20</lastmod>'));
  assert.ok(xml.includes('<lastmod>2026-12-19</lastmod>'));

  // Zero private routes leaked (exact <loc> match so /author-guidelines is allowed)
  for (const blocked of ['/auth', '/login', '/dashboard/author', '/dashboard/editor', '/founder-console', '/submit', '/api/public/bootstrap']) {
    assert.ok(
      !xml.includes(`<loc>${CANONICAL_SITE_URL}${blocked}</loc>`),
      `Private route leaked: ${blocked}`
    );
  }
});

test('XML escaping, canonical path normalization, slug validation, and lastmod normalization work strictly', () => {
  assert.equal(escapeXml('a & b < c > d "e" \'f\''), 'a &amp; b &lt; c &gt; d &quot;e&quot; &apos;f&apos;');
  assert.equal(normalizeCanonicalPath('/paper/foo/?utm=1#top'), '/paper/foo');
  assert.equal(normalizeCanonicalPath('///'), '/');
  assert.equal(normalizeLastMod('2026-12-22 14:00:00'), '2026-12-22');
  assert.equal(normalizeLastMod('not-a-date'), null);
  assert.equal(sanitizePublicSlug('valid-paper-slug-2026'), 'valid-paper-slug-2026');
  assert.equal(sanitizePublicSlug('../secret'), null);
  assert.equal(sanitizePublicSlug('bad/slug'), null);
});

test('buildRobotsTxt permits public crawling, blocks private routes, and links canonical sitemap', () => {
  const txt = buildRobotsTxt(CANONICAL_SITE_URL);
  assert.ok(txt.includes('User-agent: *'));
  assert.ok(txt.includes('Allow: /'));
  for (const path of DISALLOWED_PATHS) {
    assert.ok(txt.includes(`Disallow: ${path}`));
  }
  assert.ok(txt.includes(`Sitemap: ${CANONICAL_SITE_URL}/sitemap.xml`));
  assert.ok(!txt.includes('Disallow: /paper'));
  assert.ok(!txt.includes('Disallow: /blogs'));
  assert.ok(!txt.includes('Disallow: /news'));
});

test('fetchPublishedFirestoreSitemapEntries excludes drafts/unpublished docs and supports Free & Paid manuscripts', async () => {
  const mockFetch = async (_url: unknown, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body || '{}'));
    const collectionId = body?.structuredQuery?.from?.[0]?.collectionId;
    if (collectionId === 'manuscripts') {
      return {
        ok: true,
        json: async () => [
          {
            document: {
              name: 'projects/p/databases/d/documents/manuscripts/ms-free',
              fields: {
                slug: { stringValue: 'free-published-paper' },
                status: { stringValue: 'published' },
                updatedAt: { timestampValue: '2026-12-22T10:00:00.000Z' },
              },
            },
          },
          {
            document: {
              name: 'projects/p/databases/d/documents/manuscripts/ms-paid',
              fields: {
                slug: { stringValue: 'paid-published-paper' },
                status: { stringValue: 'published' },
                updatedAt: { timestampValue: '2026-12-23T08:00:00.000Z' },
              },
            },
          },
          {
            document: {
              name: 'projects/p/databases/d/documents/manuscripts/ms-draft',
              fields: {
                slug: { stringValue: 'secret-draft-paper' },
                status: { stringValue: 'draft' },
                updatedAt: { timestampValue: '2026-12-23T08:00:00.000Z' },
              },
            },
          },
        ],
      };
    }
    if (collectionId === 'blogs') {
      return {
        ok: true,
        json: async () => [
          {
            document: {
              name: 'projects/p/databases/d/documents/blogs/blog-1',
              fields: {
                slug: { stringValue: 'published-blog' },
                status: { stringValue: 'published' },
                publishedAt: { timestampValue: '2026-12-18T17:21:59.822Z' },
              },
            },
          },
        ],
      };
    }
    return { ok: true, json: async () => [] };
  };

  const entries = await fetchPublishedFirestoreSitemapEntries({
    projectId: 'test',
    apiKey: 'test',
    firestoreDatabaseId: 'test',
    fetchImpl: mockFetch as unknown as typeof fetch,
  });

  const paths = entries.map((e) => e.path);
  assert.ok(paths.includes('/research/free-published-paper'));
  assert.ok(paths.includes('/research/paid-published-paper'));
  assert.ok(paths.includes('/daily-blogs/published-blog'));
  assert.ok(!paths.includes('/research/secret-draft-paper'));
});
