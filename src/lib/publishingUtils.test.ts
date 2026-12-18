import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildBlogId,
  buildBlogImageStoragePath,
  buildContentSlug,
  buildNewsId,
  buildNewsImageStoragePath,
  calculateReadingTimeMinutes,
  parseTagsInput,
  sanitizeExternalUrl,
  sanitizeHttpsImageUrl,
  sanitizeNewsSourceLinks,
  validateBlogInput,
  validateFeaturedImageFile,
  validateLegalNewsInput,
} from './publishingUtils.ts';

test('validateFeaturedImageFile accepts valid JPEG/PNG/WEBP images and rejects invalid files', () => {
  assert.deepEqual(
    validateFeaturedImageFile({ name: 'hero.jpg', type: 'image/jpeg', size: 250_000 }),
    { ok: true, mimeType: 'image/jpeg', extension: 'JPG' }
  );
  assert.deepEqual(
    validateFeaturedImageFile({ name: 'court.png', type: 'image/png', size: 500_000 }),
    { ok: true, mimeType: 'image/png', extension: 'PNG' }
  );
  assert.deepEqual(
    validateFeaturedImageFile({ name: 'news.webp', type: '', size: 120_000 }),
    { ok: true, mimeType: 'image/webp', extension: 'WEBP' }
  );

  const svg = validateFeaturedImageFile({ name: 'xss.svg', type: 'image/svg+xml', size: 1000 });
  assert.equal(svg.ok, false);

  const pdf = validateFeaturedImageFile({ name: 'doc.pdf', type: 'application/pdf', size: 1000 });
  assert.equal(pdf.ok, false);

  const empty = validateFeaturedImageFile({ name: 'empty.png', type: 'image/png', size: 0 });
  assert.equal(empty.ok, false);

  const tooBig = validateFeaturedImageFile({
    name: 'huge.jpg',
    type: 'image/jpeg',
    size: 6 * 1024 * 1024,
  });
  assert.equal(tooBig.ok, false);
});

test('storage path and ID builders keep blogs and legalNews isolated with safe filenames', () => {
  const bId = buildBlogId();
  const nId = buildNewsId();
  assert.match(bId, /^AILR-BLG-\d{4}-[A-Z0-9]+$/);
  assert.match(nId, /^AILR-NWS-\d{4}-[A-Z0-9]+$/);

  assert.equal(
    buildBlogImageStoragePath('uid123', bId, 'my cover (final).png'),
    `blogs/uid123/${bId}/my_cover__final_.png`
  );
  assert.equal(
    buildNewsImageStoragePath('uid123', nId, 'sc order?.webp'),
    `legalNews/uid123/${nId}/sc_order_.webp`
  );

  const slug = buildContentSlug('Constitutional Review & AI!', bId);
  assert.match(slug, /^constitutional-review-ai-/);
});

test('parseTagsInput deduplicates, trims, and caps at 12 tags', () => {
  const tags = parseTagsInput('  Constitutional Law, AI, ai , Privacy , , Tax  ');
  assert.deepEqual(tags, ['Constitutional Law', 'AI', 'Privacy', 'Tax']);

  const many = parseTagsInput(Array.from({ length: 20 }, (_, i) => `tag${i}`).join(', '));
  assert.equal(many.length, 12);
});

test('calculateReadingTimeMinutes returns at least 1 minute and scales with word count', () => {
  assert.equal(calculateReadingTimeMinutes(''), 1);
  assert.equal(calculateReadingTimeMinutes('short legal note'), 1);
  const longText = Array.from({ length: 630 }, () => 'jurisprudence').join(' ');
  assert.equal(calculateReadingTimeMinutes(longText), 3);
});

test('sanitizeExternalUrl and sanitizeHttpsImageUrl block dangerous URL schemes', () => {
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(sanitizeExternalUrl('ftp://example.com/file'), null);
  assert.equal(
    sanitizeExternalUrl('https://sci.gov.in/judgment/123'),
    'https://sci.gov.in/judgment/123'
  );
  assert.equal(
    sanitizeExternalUrl('http://indiankanoon.org/doc/1/'),
    'http://indiankanoon.org/doc/1/'
  );

  assert.equal(sanitizeHttpsImageUrl('http://insecure.example/img.png'), '');
  assert.equal(sanitizeHttpsImageUrl('javascript:alert(1)'), '');
  assert.equal(
    sanitizeHttpsImageUrl('https://firebasestorage.googleapis.com/v0/b/test/o/a.jpg'),
    'https://firebasestorage.googleapis.com/v0/b/test/o/a.jpg'
  );
});

test('sanitizeNewsSourceLinks extracts valid links and flags unsafe ones', () => {
  const result = sanitizeNewsSourceLinks([
    { label: 'Supreme Court Order', url: 'https://sci.gov.in/order' },
    { label: 'Bad Script', url: 'javascript:alert(1)' },
    { label: '', url: 'https://www.livelaw.in/top-stories' },
    { label: '', url: '' },
  ]);
  assert.equal(result.valid.length, 2);
  assert.equal(result.valid[1].label, 'livelaw.in');
  assert.deepEqual(result.invalidUrls, ['javascript:alert(1)']);
});

test('validateBlogInput allows minimal drafts and enforces fields on publish', () => {
  const draft = validateBlogInput(
    {
      title: 'Work in Progress',
      subtitle: '',
      category: '',
      intro: '',
      content: '',
      authorName: '',
      authorProfile: '',
      tagsInput: '',
    },
    'draft'
  );
  assert.equal(draft.ok, true);

  const badPublish = validateBlogInput(
    {
      title: 'Short',
      subtitle: '',
      category: 'Constitutional Commentary',
      intro: 'Too short',
      content: 'Also too short',
      authorName: 'A. Sharma',
      authorProfile: '',
      tagsInput: '',
    },
    'published'
  );
  assert.equal(badPublish.ok, false);

  const goodPublish = validateBlogInput(
    {
      title: 'Digital Personal Data Rules in Practice',
      subtitle: 'Key compliance obligations for legal teams',
      category: 'Tech, AI & Data Governance',
      intro: 'India has moved closer to operationalizing consent management and data fiduciary duties.',
      content:
        'Under the Digital Personal Data Protection framework, fiduciaries must adopt transparent notice mechanisms, enforceable grievance redressal workflows, and strict purpose limitation rules across enterprise software pipelines.',
      authorName: 'Adv. Meera Rao',
      authorProfile: 'Technology Policy Counsel and Researcher',
      tagsInput: 'DPDP Act, Privacy, Compliance',
    },
    'published'
  );
  assert.equal(goodPublish.ok, true);
});

test('validateLegalNewsInput enforces valid source links, date, summary, and article content on publish', () => {
  const blockedScheme = validateLegalNewsInput(
    {
      headline: 'Supreme Court Issues Guidelines on Digital Evidence',
      summary: 'A three-judge bench outlined verification standards for electronic records.',
      category: 'Supreme Court Updates',
      content:
        'The Supreme Court today issued binding procedural directions clarifying certification and hash verification for digital evidence admitted in criminal and civil trials across India.',
      sourceName: 'Supreme Court of India',
      sourceLinks: [{ label: 'Malicious', url: 'javascript:alert(1)' }],
      originalPublicationDate: '2026-12-18',
      authorName: 'Rohan Verma',
      reporterDesignation: 'Legal Correspondent',
      tagsInput: 'Supreme Court, Evidence',
    },
    'published'
  );
  assert.equal(blockedScheme.ok, false);

  const valid = validateLegalNewsInput(
    {
      headline: 'Supreme Court Issues Guidelines on Digital Evidence',
      summary: 'A three-judge bench outlined verification standards for electronic records.',
      category: 'Supreme Court Updates',
      content:
        'The Supreme Court today issued binding procedural directions clarifying certification and hash verification for digital evidence admitted in criminal and civil trials across India.',
      sourceName: 'Supreme Court of India',
      sourceLinks: [{ label: 'Official Order', url: 'https://sci.gov.in/order-2026' }],
      originalPublicationDate: '2026-12-18',
      authorName: 'Rohan Verma',
      reporterDesignation: 'Legal Correspondent',
      tagsInput: 'Supreme Court, Evidence, BSA',
    },
    'published'
  );
  assert.equal(valid.ok, true);
});
