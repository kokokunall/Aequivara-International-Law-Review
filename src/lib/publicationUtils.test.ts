import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildArticleShareLinks,
  buildCanonicalArticlePath,
  buildFullCanonicalUrl,
  buildVerifyCertificatePath,
  formatArticleId,
  formatCertificateId,
  generateAcademicCitationsClean,
  getPublicArticleDisplayId,
  getPublicArticlePath,
  isFirebaseLikeRandomId,
  isOfficialArticleId,
  isOfficialCertificateId,
  normalizeArticleId,
  normalizeCertificateId,
  validatePublicationSettings,
} from './publicationUtils';

test('formatArticleId and formatCertificateId produce sequential AILR-YYYY-NNN formats', () => {
  assert.equal(formatArticleId(2026, 1), 'AILR-2026-001');
  assert.equal(formatArticleId(2026, 2), 'AILR-2026-002');
  assert.equal(formatArticleId(2026, 42), 'AILR-2026-042');
  assert.equal(formatArticleId(2026, 999), 'AILR-2026-999');
  assert.equal(formatArticleId(2027, 1005), 'AILR-2027-1005');

  assert.equal(formatCertificateId(2026, 1), 'AILR-CERT-2026-001');
  assert.equal(formatCertificateId(2026, 15), 'AILR-CERT-2026-015');
});

test('ID validation and normalization accept case-insensitive official IDs and reject random Firebase IDs', () => {
  assert.equal(isOfficialArticleId('AILR-2026-001'), true);
  assert.equal(isOfficialArticleId('ailr-2026-003'), true);
  assert.equal(isOfficialArticleId('x7Kp9Q2mL8rT3vW1yZ'), false);
  assert.equal(normalizeArticleId(' ailr-2026-007 '), 'AILR-2026-007');
  assert.equal(normalizeArticleId('randomDocId12345678'), '');

  assert.equal(isOfficialCertificateId('AILR-CERT-2026-001'), true);
  assert.equal(isOfficialCertificateId('ailr-cert-2026-009'), true);
  assert.equal(normalizeCertificateId(' ailr-cert-2026-009 '), 'AILR-CERT-2026-009');
  assert.equal(isOfficialCertificateId('AILR-2026-001'), false);

  assert.equal(isFirebaseLikeRandomId('x7Kp9Q2mL8rT3vW1yZ'), true);
  assert.equal(isFirebaseLikeRandomId('AILR-2026-001'), false);
});

test('getPublicArticleDisplayId never exposes random Firebase document IDs', () => {
  assert.equal(
    getPublicArticleDisplayId({ articleId: 'AILR-2026-001', trackingId: 'x7Kp9Q2mL8rT3vW1yZ' }),
    'AILR-2026-001'
  );
  assert.equal(
    getPublicArticleDisplayId({ tracking_id: 'x7Kp9Q2mL8rT3vW1yZ' }),
    ''
  );
  assert.equal(
    getPublicArticleDisplayId({ tracking_id: 'AILR-2026-0001' }),
    'AILR-2026-0001'
  );
});

test('canonical article and certificate verification paths are lowercase and permanent', () => {
  assert.equal(buildCanonicalArticlePath('AILR-2026-001'), '/research/ailr-2026-001');
  assert.equal(
    buildFullCanonicalUrl('AILR-2026-002', 'https://aequivaralawreview.org/'),
    'https://aequivaralawreview.org/research/ailr-2026-002'
  );
  assert.equal(buildVerifyCertificatePath('AILR-CERT-2026-001'), '/verify/ailr-cert-2026-001');
  assert.equal(
    getPublicArticlePath({ article_id: 'AILR-2026-003', slug: 'old-slug' }),
    '/research/ailr-2026-003'
  );
  assert.equal(
    getPublicArticlePath({ slug: 'founding-editorial-note' }),
    '/paper/founding-editorial-note'
  );
});

test('generateAcademicCitationsClean includes Article ID, Vol/Issue, URL and omits fake ISSN/DOI', () => {
  const cites = generateAcademicCitationsClean({
    authorName: 'Aarav Sharma',
    coAuthors: ['Meera Iyer'],
    title: 'Constitutional Safeguards in Algorithmic Adjudication',
    volume: 1,
    issueNumber: 2,
    articleId: 'AILR-2026-004',
    year: 2026,
    contentType: 'research_paper',
    url: 'https://aequivara.org/research/ailr-2026-004',
  });

  for (const text of [cites.recommended, cites.bluebook, cites.oscola, cites.apa]) {
    assert.ok(text.includes('Aarav Sharma & Meera Iyer'));
    assert.ok(text.includes('Constitutional Safeguards in Algorithmic Adjudication'));
    assert.ok(text.includes('Aequivara International Law Review'));
    assert.ok(text.includes('AILR-2026-004'));
    assert.ok(text.includes('https://aequivara.org/research/ailr-2026-004'));
    assert.ok(!/ISSN/i.test(text), `Unexpected ISSN in citation: ${text}`);
    assert.ok(!/DOI/i.test(text), `Unexpected fake DOI in citation: ${text}`);
    assert.ok(!/To be assigned/i.test(text));
  }
  assert.ok(cites.recommended.includes('Vol. 1, Issue 2'));
});

test('buildArticleShareLinks encodes WhatsApp, LinkedIn, X/Twitter and Email links safely', () => {
  const links = buildArticleShareLinks({
    title: 'Digital Privacy & Article 21',
    articleId: 'AILR-2026-005',
    url: 'https://aequivara.org/research/ailr-2026-005',
  });
  assert.ok(links.whatsapp.startsWith('https://wa.me/?text='));
  assert.ok(links.whatsapp.includes('AILR-2026-005'));
  assert.ok(links.linkedin.startsWith('https://www.linkedin.com/sharing/share-offsite/?url='));
  assert.ok(links.twitter.startsWith('https://twitter.com/intent/tweet?text='));
  assert.ok(links.email.startsWith('mailto:?subject='));
});

test('validatePublicationSettings enforces sane volume, issue, and year values', () => {
  const valid = validatePublicationSettings({
    currentVolume: 2,
    currentIssue: 3,
    publicationYear: 2026,
    issueTitle: 'Special Issue on Constitutional AI',
    seasonYear: '2026 · Volume II',
  });
  assert.equal(valid.ok, true);

  const badVol = validatePublicationSettings({
    currentVolume: 0,
    currentIssue: 1,
    publicationYear: 2026,
  });
  assert.equal(badVol.ok, false);

  const badYear = validatePublicationSettings({
    currentVolume: 1,
    currentIssue: 1,
    publicationYear: 1999,
  });
  assert.equal(badYear.ok, false);
});
