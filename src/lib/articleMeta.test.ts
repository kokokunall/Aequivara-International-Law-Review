import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_OG_IMAGE,
  FOUNDING_EDITORIAL_ARTICLE,
  escapeHtml,
  fetchPublishedArticleMeta,
  injectArticleMetaHtml,
  sanitizeInitialBodyHtml,
} from '../../api/_articleMetaCore.js';
import { CANONICAL_SITE_URL } from '../../api/_sitemapCore.js';

const BASE_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/png" sizes="64x64" href="./favicon.png" />
    <link rel="apple-touch-icon" href="./aequivara-logo-256.png" />
    <title>Default Title</title>
    <meta name="description" content="Default desc" />
    <meta name="robots" content="index, follow" />
    <link rel="canonical" href="https://aequivara-international-law-review.vercel.app/" />
    <meta property="og:title" content="Default OG" />
    <meta property="og:type" content="website" />
    <meta name="twitter:title" content="Default Twitter" />
    <script type="application/ld+json">{"@type":"WebSite"}</script>
  </head>
  <body><div id="root"></div></body>
</html>`;

test('escapeHtml neutralizes HTML special characters', () => {
  assert.equal(
    escapeHtml('<script>alert("x" & \'y\')</script>'),
    '&lt;script&gt;alert(&quot;x&quot; &amp; &#39;y&#39;)&lt;/script&gt;'
  );
});

test('injectArticleMetaHtml injects BlogPosting metadata, canonical URL, OG tags, and root-relative icons', () => {
  const html = injectArticleMetaHtml(BASE_HTML, {
    type: 'blog',
    slug: 'ai-governance-and-article-21',
    article: {
      type: 'blog',
      slug: 'ai-governance-and-article-21',
      title: 'AI Governance & "Article 21"',
      description: 'Constitutional safeguards for automated decision systems.',
      authorName: 'Kunal Koko',
      category: 'Constitutional Commentary',
      imageUrl: 'https://example.com/cover.jpg',
      publishedAt: '2026-12-20T09:00:00.000Z',
      updatedAt: '2026-12-21T10:00:00.000Z',
    },
  });

  assert.ok(html.includes('href="/favicon.png"'));
  assert.ok(html.includes('href="/aequivara-logo-256.png"'));
  assert.ok(!html.includes('Default Title'));
  assert.ok(html.includes('<meta name="robots" content="index, follow" />'));
  assert.ok(
    html.includes(
      `<link rel="canonical" href="${CANONICAL_SITE_URL}/daily-blogs/ai-governance-and-article-21" />`
    )
  );
  assert.ok(html.includes('<meta property="og:type" content="article" />'));
  assert.ok(
    html.includes('<meta property="og:title" content="AI Governance &amp; &quot;Article 21&quot;" />')
  );
  assert.ok(html.includes('<meta property="og:image" content="https://example.com/cover.jpg" />'));
  assert.ok(html.includes('"@type":"BlogPosting"'));
  assert.ok(html.includes('article:published_time'));
});

test('injectArticleMetaHtml injects NewsArticle metadata for legal news', () => {
  const html = injectArticleMetaHtml(BASE_HTML, {
    type: 'news',
    slug: 'supreme-court-evidence-ruling',
    article: {
      type: 'news',
      slug: 'supreme-court-evidence-ruling',
      title: 'Supreme Court Issues Electronic Evidence Ruling',
      description: 'New procedural safeguards clarified by a three-judge bench.',
      authorName: 'Legal Desk',
      category: 'Supreme Court Updates',
      imageUrl: DEFAULT_OG_IMAGE,
      publishedAt: '2026-12-22',
      updatedAt: '2026-12-22T12:00:00.000Z',
    },
  });

  assert.ok(
    html.includes(
      `<link rel="canonical" href="${CANONICAL_SITE_URL}/legal-news/supreme-court-evidence-ruling" />`
    )
  );
  assert.ok(html.includes('"@type":"NewsArticle"'));
  assert.ok(html.includes(DEFAULT_OG_IMAGE));
});

test('injectArticleMetaHtml sets noindex, nofollow for missing or draft slugs', () => {
  const html = injectArticleMetaHtml(BASE_HTML, {
    type: 'news',
    slug: 'draft-secret-story',
    article: null,
  });

  assert.ok(html.includes('<meta name="robots" content="noindex, nofollow" />'));
  assert.ok(html.includes('Article Not Found'));
  assert.ok(!html.includes('draft-secret-story" />'));
  assert.ok(html.includes('href="/favicon.png"'));
});

test('fetchPublishedArticleMeta strictly rejects draft documents and unsafe slugs', async () => {
  const unsafe = await fetchPublishedArticleMeta({
    type: 'blog',
    slug: '../etc/passwd',
    fetchImpl: (async () => {
      throw new Error('should not fetch');
    }) as unknown as typeof fetch,
  });
  assert.equal(unsafe, null);

  const draftRes = await fetchPublishedArticleMeta({
    type: 'news',
    slug: 'unpublished-draft',
    fetchImpl: (async () => ({
      ok: true,
      json: async () => [
        {
          document: {
            fields: {
              slug: { stringValue: 'unpublished-draft' },
              status: { stringValue: 'draft' },
              headline: { stringValue: 'Secret Draft' },
            },
          },
        },
      ],
    })) as unknown as typeof fetch,
  });
  assert.equal(draftRes, null);

  const pubRes = await fetchPublishedArticleMeta({
    type: 'news',
    slug: 'public-ruling',
    fetchImpl: (async () => ({
      ok: true,
      json: async () => [
        {
          document: {
            fields: {
              slug: { stringValue: 'public-ruling' },
              status: { stringValue: 'published' },
              headline: { stringValue: 'Public Ruling' },
              summary: { stringValue: 'Bench summary here.' },
              authorName: { stringValue: 'Correspondent' },
              category: { stringValue: 'Supreme Court Updates' },
              originalPublicationDate: { stringValue: '2026-12-23' },
            },
          },
        },
      ],
    })) as unknown as typeof fetch,
  });
  assert.ok(pubRes);
  assert.equal(pubRes?.title, 'Public Ruling');
  assert.equal(pubRes?.slug, 'public-ruling');
  assert.equal(pubRes?.imageUrl, DEFAULT_OG_IMAGE);
});

test('injectArticleMetaHtml injects ScholarlyArticle JSON-LD and citation_* tags for research papers', () => {
  const html = injectArticleMetaHtml(BASE_HTML, {
    type: 'research',
    slug: 'constitutional-validity-of-personal-laws',
    article: {
      type: 'research',
      slug: 'constitutional-validity-of-personal-laws',
      title: 'Constitutional Validity of Personal Laws',
      description: 'Examines equality guarantees and religious freedom under Indian constitutional doctrine.',
      authorName: 'Aarav Sharma',
      coAuthors: ['Meera Nair'],
      category: 'Constitutional Law',
      keywords: 'Personal Laws, Article 14, Article 25',
      imageUrl: DEFAULT_OG_IMAGE,
      publishedAt: '2026-12-24T08:00:00.000Z',
      updatedAt: '2026-12-24T10:00:00.000Z',
      trackingId: 'AILR-2026-0042',
    },
  });

  assert.ok(html.includes('<meta name="robots" content="index, follow" />'));
  assert.ok(
    html.includes(
      `<link rel="canonical" href="${CANONICAL_SITE_URL}/research/constitutional-validity-of-personal-laws" />`
    )
  );
  assert.ok(html.includes('"@type":"ScholarlyArticle"'));
  assert.ok(html.includes('<meta name="citation_title" content="Constitutional Validity of Personal Laws" />'));
  assert.ok(html.includes('<meta name="citation_author" content="Aarav Sharma" />'));
  assert.ok(html.includes('<meta name="citation_author" content="Meera Nair" />'));
  assert.ok(html.includes('<meta name="citation_publication_date" content="2026/12/24" />'));
  assert.ok(
    html.includes('<meta name="citation_journal_title" content="Aequivara International Law Review" />')
  );
  assert.ok(html.includes('<meta name="citation_keywords" content="Personal Laws, Article 14, Article 25" />'));
});

test('injectArticleMetaHtml sets noindex, nofollow for missing research papers', () => {
  const html = injectArticleMetaHtml(BASE_HTML, {
    type: 'research',
    slug: 'draft-private-manuscript',
    article: null,
  });

  assert.ok(html.includes('<meta name="robots" content="noindex, nofollow" />'));
  assert.ok(html.includes('Research Paper Not Found'));
  assert.ok(html.includes(`<link rel="canonical" href="${CANONICAL_SITE_URL}/research" />`));
});

test('fetchPublishedArticleMeta queries manuscripts then falls back to articles strictly for published status', async () => {
  const calls: string[] = [];
  const res = await fetchPublishedArticleMeta({
    type: 'research',
    slug: 'published-fallback-paper',
    fetchImpl: (async (_url: unknown, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body || '{}'));
      const collectionId = body?.structuredQuery?.from?.[0]?.collectionId;
      calls.push(collectionId);
      if (collectionId === 'manuscripts') {
        return { ok: true, json: async () => [] };
      }
      return {
        ok: true,
        json: async () => [
          {
            document: {
              fields: {
                slug: { stringValue: 'published-fallback-paper' },
                status: { stringValue: 'published' },
                title: { stringValue: 'Fallback Research Paper' },
                abstract: { stringValue: 'Abstract text for scholarly indexing.' },
                authorName: { stringValue: 'Dr. Priya Rao' },
                coAuthors: { stringValue: 'Rohan Mehta, Kavya Iyer' },
                keywords: { stringValue: 'Arbitration, India' },
                category: { stringValue: 'Arbitration Law' },
                publishedAt: { timestampValue: '2026-12-20T09:00:00.000Z' },
              },
            },
          },
        ],
      };
    }) as unknown as typeof fetch,
  });

  assert.deepEqual(calls, ['manuscripts', 'articles']);
  assert.ok(res);
  assert.equal(res?.title, 'Fallback Research Paper');
  assert.deepEqual(res?.coAuthors, ['Rohan Mehta', 'Kavya Iyer']);
  assert.equal(res?.keywords, 'Arbitration, India');

  const draftRes = await fetchPublishedArticleMeta({
    type: 'research',
    slug: 'draft-ms',
    fetchImpl: (async () => ({
      ok: true,
      json: async () => [
        {
          document: {
            fields: {
              slug: { stringValue: 'draft-ms' },
              status: { stringValue: 'pending_review' },
              title: { stringValue: 'Should Stay Private' },
            },
          },
        },
      ],
    })) as unknown as typeof fetch,
  });
  assert.equal(draftRes, null);
});

test('fetchPublishedArticleMeta serves built-in Founding Editorial Note with HTTP-200-ready metadata and body', async () => {
  const res = await fetchPublishedArticleMeta({
    type: 'research',
    slug: FOUNDING_EDITORIAL_ARTICLE.slug,
    fetchImpl: (async () => ({ ok: true, json: async () => [] })) as unknown as typeof fetch,
  });

  assert.ok(res);
  assert.equal(res?.slug, FOUNDING_EDITORIAL_ARTICLE.slug);
  assert.equal(res?.authorName, 'Kunal Koko');
  assert.ok((res?.bodyText || '').includes('I. Institutional Purpose'));

  const html = injectArticleMetaHtml(BASE_HTML, {
    type: 'research',
    slug: FOUNDING_EDITORIAL_ARTICLE.slug,
    article: res,
  });
  assert.ok(html.includes('<meta name="robots" content="index, follow" />'));
  assert.ok(!html.includes('noindex, nofollow'));
  assert.ok(
    html.includes(
      `<link rel="canonical" href="${CANONICAL_SITE_URL}/research/${FOUNDING_EDITORIAL_ARTICLE.slug}" />`
    )
  );
  assert.ok(html.includes('"@type":"ScholarlyArticle"'));
  assert.ok(html.includes('"@type":"BreadcrumbList"'));
  assert.ok(html.includes('<h1>Founding Editorial Note:'));
  assert.ok(html.includes('<h2>I. Institutional Purpose</h2>'));
  assert.ok(html.includes('<a href="/research">Research Papers</a>'));
});

test('sanitizeInitialBodyHtml keeps scholarly markup and safe links while stripping dangerous content and MS Word markers', () => {
  const raw = [
    '<h1>Section Title</h1>',
    '<p onclick="evil()">Body with <strong>bold</strong>, <sup>1</sup>, and <a href="https://example.org/case" onmouseover="x()">case link</a>.</p>',
    '<p><a href="javascript:alert(1)">bad link</a></p>',
    '<script>alert("xss")</script>',
    '<style>body{display:none}</style>',
    '<!-- comment -->&lt;![if !supportFootnotes]&gt;<p>Footnote 1: Official judgment citation.</p>&lt;![endif]&gt;',
  ].join('\n');

  const safe = sanitizeInitialBodyHtml(raw);
  assert.ok(safe.includes('<h2>Section Title</h2>'));
  assert.ok(!safe.includes('<h1>'));
  assert.ok(safe.includes('<strong>bold</strong>'));
  assert.ok(safe.includes('<sup>1</sup>'));
  assert.ok(safe.includes('<a href="https://example.org/case" rel="noopener noreferrer">case link</a>'));
  assert.ok(!safe.includes('javascript:'));
  assert.ok(!safe.includes('onclick'));
  assert.ok(!safe.includes('onmouseover'));
  assert.ok(!safe.includes('<script'));
  assert.ok(!safe.includes('<style'));
  assert.ok(!safe.includes('comment'));
  assert.ok(!safe.includes('supportFootnotes'));
  assert.ok(safe.includes('Footnote 1: Official judgment citation.'));
});

test('fetchPublishedArticleMeta never selects private author fields and validates citation_pdf_url strictly', async () => {
  let requestedFields: string[] = [];
  const res = await fetchPublishedArticleMeta({
    type: 'research',
    slug: 'pen-names-study',
    fetchImpl: (async (_url: unknown, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body || '{}'));
      requestedFields = (body?.structuredQuery?.select?.fields || []).map(
        (f: { fieldPath: string }) => f.fieldPath
      );
      return {
        ok: true,
        json: async () => [
          {
            document: {
              fields: {
                slug: { stringValue: 'pen-names-study' },
                status: { stringValue: 'published' },
                title: { stringValue: 'Pen Names Under Indian Law' },
                abstract: { stringValue: 'Study abstract.' },
                bodyText: { stringValue: '<p>Full manuscript text here.</p>' },
                authorName: { stringValue: 'Ananya Verma' },
                institution: { stringValue: 'National Law University' },
                category: { stringValue: 'Intellectual Property' },
                documentDownloadURL: { stringValue: 'https://firebasestorage.googleapis.com/v0/b/x/o/paper.pdf?alt=media' },
                updatedAt: { timestampValue: '2026-12-20T22:54:54.701Z' },
              },
            },
          },
        ],
      };
    }) as unknown as typeof fetch,
  });

  assert.ok(res);
  for (const forbidden of ['authorEmail', 'authorUid', 'assignedEditorUid', 'authorFeedback']) {
    assert.ok(!requestedFields.includes(forbidden), `Private field selected: ${forbidden}`);
  }
  assert.equal(res?.authorAffiliation, 'National Law University');
  assert.ok(res?.pdfUrl?.endsWith('paper.pdf?alt=media'));

  const html = injectArticleMetaHtml(BASE_HTML, {
    type: 'research',
    slug: 'pen-names-study',
    article: res,
  });
  assert.ok(html.includes('<meta name="citation_pdf_url" content="https://firebasestorage.googleapis.com/v0/b/x/o/paper.pdf?alt=media" />'));
  assert.ok(html.includes('Full manuscript text here.'));
  assert.ok(html.includes('National Law University'));
});
