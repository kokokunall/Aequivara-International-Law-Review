import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LEGAL_CATEGORIES,
  PLATFORM_ASSISTANCE_CATALOG,
  RECOMMENDED_PLATFORM_COMBO,
} from './constants';
import {
  buildUpiPaymentLink,
  calculatePlatformSelectionFee,
  calculateVisibilityFee,
  canAuthorDeleteDraft,
  canAuthorEditSubmission,
  canEditorHandleContentType,
  canRoleSetStatus,
  canUserAccessFounderDashboard,
  formatOrderReference,
  formatTrackingId,
  generateAcademicCitations,
  generateSlug,
  isPubliclyVisibleStatus,
  isValidCategory,
  isValidEmail,
  sanitizeExternalUrl,
  validatePasswordStrength,
} from './workflow';

test('all 15 legal research categories are configured and validated', () => {
  assert.equal(LEGAL_CATEGORIES.length, 15);
  assert.equal(isValidCategory('Constitutional Law'), true);
  assert.equal(isValidCategory('Civil and Criminal Procedure'), true);
  assert.equal(isValidCategory('Unrecognized Law'), false);
});

test('tracking IDs, order references, and permanent slugs use AILR identity', () => {
  assert.equal(formatTrackingId(2026, 7), 'AILR-2026-0007');
  assert.equal(formatOrderReference('VIS', 2026, 12), 'AILR-VIS-2026-0012');
  assert.equal(formatOrderReference('ED', 2026, 3), 'AILR-ED-2026-0003');
  assert.equal(
    generateSlug('Constitutional Morality & Judicial Review in 2026!'),
    'constitutional-morality-judicial-review-in-2026'
  );
});

test('strict RBAC enforces Founder-only final publication and editorial boundaries', () => {
  assert.equal(canUserAccessFounderDashboard('founder'), true);
  assert.equal(canUserAccessFounderDashboard('managing_editor'), false);
  assert.equal(canUserAccessFounderDashboard('editor'), false);
  assert.equal(canUserAccessFounderDashboard('author'), false);

  // Editors cannot directly publish or reject without Founder approval
  assert.equal(canRoleSetStatus('editor', 'published'), false);
  assert.equal(canRoleSetStatus('editor', 'rejected'), false);
  assert.equal(canRoleSetStatus('editor', 'approved_scheduled'), false);
  assert.equal(canRoleSetStatus('editor', 'editor_recommended'), true);
  assert.equal(canRoleSetStatus('editor', 'revision_required'), true);

  // Founder has full override authority
  assert.equal(canRoleSetStatus('founder', 'published'), true);
  assert.equal(canRoleSetStatus('founder', 'approved_scheduled'), true);
  assert.equal(canRoleSetStatus('founder', 'rejected'), true);

  // Granular section editor permissions
  assert.equal(canEditorHandleContentType('editor', ['blog_editor'], 'legal_blog'), true);
  assert.equal(canEditorHandleContentType('editor', ['blog_editor'], 'research_paper'), false);
  assert.equal(canEditorHandleContentType('managing_editor', [], 'research_paper'), true);

  // Authors can only edit drafts or when revision is required
  assert.equal(canAuthorEditSubmission('draft'), true);
  assert.equal(canAuthorEditSubmission('revision_required'), true);
  assert.equal(canAuthorEditSubmission('under_review'), false);
  assert.equal(canAuthorEditSubmission('published'), false);

  assert.equal(canAuthorDeleteDraft('draft'), true);
  assert.equal(canAuthorDeleteDraft('submitted'), false);
  assert.equal(canAuthorDeleteDraft('pending_review'), false);
  assert.equal(canAuthorDeleteDraft('under_review'), false);
  assert.equal(canAuthorDeleteDraft('revision_required'), false);
  assert.equal(canAuthorDeleteDraft('published'), false);
  assert.equal(canAuthorDeleteDraft('rejected'), false);

  // Only published status is publicly visible
  assert.equal(isPubliclyVisibleStatus('published'), true);
  assert.equal(isPubliclyVisibleStatus('approved_scheduled'), false);
  assert.equal(isPubliclyVisibleStatus('draft'), false);
});

test('email, password, and external URL validation block unsafe inputs', () => {
  assert.equal(isValidEmail('author@lawreview.org'), true);
  assert.equal(isValidEmail('invalid-email'), false);
  assert.equal(validatePasswordStrength('short1'), 'Password must be at least 8 characters long.');
  assert.equal(validatePasswordStrength('onlyletters'), 'Password must include both letters and numbers.');
  assert.equal(validatePasswordStrength('Aequivara2026'), null);

  assert.equal(sanitizeExternalUrl('https://www.ssrn.com/'), 'https://www.ssrn.com/');
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('data:text/html,hi'), null);
});

test('academic citations format cleanly with Aequivara International Law Review branding', () => {
  const cites = generateAcademicCitations({
    authorName: 'A. Sharma',
    coAuthors: ['R. Verma'],
    title: 'Digital Privacy and Constitutional Guarantees',
    volume: 1,
    issueNumber: 1,
    year: 2026,
    contentType: 'research_paper',
    url: 'https://aequivaralawreview.org/paper/digital-privacy',
  });
  assert.match(cites.bluebook, /Aequivara International Law Review \(AILR\)/);
  assert.match(cites.oscola, /Vol\. 1, Issue 1/);
  assert.match(cites.apa, /A\. Sharma & R\. Verma/);
});

test('visibility pricing calculates ₹399 per every 7 academic platforms and builds UPI link', () => {
  assert.deepEqual(calculateVisibilityFee(1), { platformCount: 1, batchCount: 1, amountInr: 399 });
  assert.deepEqual(calculateVisibilityFee(7), { platformCount: 7, batchCount: 1, amountInr: 399 });
  assert.deepEqual(calculateVisibilityFee(8), { platformCount: 8, batchCount: 2, amountInr: 798 });
  assert.deepEqual(calculateVisibilityFee(14), { platformCount: 14, batchCount: 2, amountInr: 798 });
  assert.deepEqual(calculateVisibilityFee(21), { platformCount: 21, batchCount: 3, amountInr: 1197 });

  const link = buildUpiPaymentLink(399, 'AILR Visibility');
  assert.match(link, /^upi:\/\/pay\?/);
  assert.match(link, /pa=kunalgameing20050830%40oksbi/);
  assert.match(link, /am=399/);
});

test('dynamic platform selection pricing sums exact individual charges without discounts or duplicates', () => {
  // Empty selection shows ₹0
  assert.deepEqual(calculatePlatformSelectionFee([]), {
    selectedPlatforms: [],
    items: [],
    unknownPlatforms: [],
    platformCount: 0,
    totalAmountInr: 0,
  });

  // Verify all 10 catalog entries and exact individual service fees
  assert.equal(PLATFORM_ASSISTANCE_CATALOG.length, 10);
  const expectedFees: Record<string, number> = {
    'Academia.edu': 399,
    SSRN: 599,
    Zenodo: 399,
    ResearchGate: 399,
    'Google Scholar': 499,
    'Semantic Scholar': 399,
    'Web of Science Researcher Profile': 599,
    Mendeley: 299,
    Scribd: 299,
    'Elsevier Journal Submission Assistance': 999,
  };
  for (const [name, fee] of Object.entries(expectedFees)) {
    const result = calculatePlatformSelectionFee([name]);
    assert.equal(result.platformCount, 1);
    assert.equal(result.totalAmountInr, fee);
    assert.deepEqual(result.unknownPlatforms, []);
  }

  // Special Researcher Combination: Google Scholar (₹499) + SSRN (₹599) = ₹1,098
  const combo = calculatePlatformSelectionFee(RECOMMENDED_PLATFORM_COMBO.platforms);
  assert.equal(combo.platformCount, 2);
  assert.equal(combo.totalAmountInr, 1098);

  // Example: Google Scholar (₹499) + SSRN (₹599) + Elsevier (₹999) = ₹2,097
  const triple = calculatePlatformSelectionFee([
    'Google Scholar',
    'SSRN',
    'Elsevier Journal Submission Assistance',
  ]);
  assert.equal(triple.platformCount, 3);
  assert.equal(triple.totalAmountInr, 2097);

  // Duplicate case-insensitive inputs never double charge
  const deduped = calculatePlatformSelectionFee([
    'SSRN',
    'ssrn',
    'Google Scholar',
    '  google scholar  ',
  ]);
  assert.equal(deduped.platformCount, 2);
  assert.equal(deduped.totalAmountInr, 1098);

  // Unknown platforms are flagged and excluded from the payable total
  const withUnknown = calculatePlatformSelectionFee(['Zenodo', 'Fake Platform']);
  assert.deepEqual(withUnknown.selectedPlatforms, ['Zenodo']);
  assert.deepEqual(withUnknown.unknownPlatforms, ['Fake Platform']);
  assert.equal(withUnknown.platformCount, 1);
  assert.equal(withUnknown.totalAmountInr, 399);
});

test('formatted journal PDF handles long author lists, long URLs, newlines/tabs, and long bio pagination cleanly', async () => {
  const { buildFormattedJournalPdf } = await import('../../server/pdf');
  const bytes = await buildFormattedJournalPdf({
    trackingId: 'AILR-2026-0099',
    slug: 'very-long-jurisprudential-and-constitutional-analysis-of-federalism-and-comparative-public-law',
    title: 'Constitutional Morality, Algorithmic Governance, and Comparative Public Law Remedies Across Post-Colonial Democracies in 2026',
    authorName: 'Dr. A. Sharma\t\nLL.D.',
    authorAffiliation: 'School of Law, National Law University',
    authorBio: 'Author bio line '.repeat(45),
    coAuthors: ['Prof. R. Verma', 'Dr. S. Subramanian', 'M. Chatterjee', 'N. Krishnan', 'P. Deshmukh'],
    contentType: 'research_paper',
    category: 'Constitutional Law',
    abstract: 'Detailed scholarly abstract '.repeat(55),
    keywords: 'Constitutional Law, Algorithmic Governance, Public Law, Comparative Remedies',
    bodyText: 'I. Introduction\n\nThis article examines constitutional doctrine.\n\nII. Conclusion\n\nSummary findings.',
    originalFileName: 'manuscript-draft.docx',
    volume: 1,
    issueNumber: 1,
    publishedAt: '2026-02-01T00:00:00.000Z',
    editorialEmail: 'editor.aequivara@gmail.com',
    baseUrl: 'https://aequivaralawreview.example.org/extremely-long-repository-subpath',
  });
  assert.ok(bytes instanceof Uint8Array);
  assert.ok(bytes.byteLength > 2000);
});

