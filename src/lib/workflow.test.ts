import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LEGAL_CATEGORIES,
  PLATFORM_ASSISTANCE_CATALOG,
} from './constants';
import {
  buildUpiPaymentLink,
  calculatePlatformSelectionFee,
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

test('platform assistance validates 6 individual services, 4 combined packages, and publisher-level Crossref Coming Soon', async () => {
  const {
    PLATFORM_INDIVIDUAL_SERVICES,
    PLATFORM_ASSISTANCE_PACKAGES,
    GOOGLE_SCHOLAR_ASSISTANCE,
  } = await import('./constants');
  const { resolvePlatformPackageSelection, getPackageSavingsInr } = await import('./workflow');

  // Empty selection shows ₹0
  assert.deepEqual(resolvePlatformPackageSelection({}), {
    selectionKind: null,
    packageId: null,
    packageName: null,
    selectedIndividualService: null,
    selectedPackage: null,
    selectedPlatforms: [],
    items: [],
    unknownPlatforms: [],
    platformCount: 0,
    totalAmountInr: 0,
    error: null,
  });

  // Verify exact 7 catalog entries in order
  assert.deepEqual(
    PLATFORM_ASSISTANCE_CATALOG.map((item) => item.name),
    ['SSRN', 'Google Scholar', 'Zenodo', 'Academia.edu', 'Scribd', 'Figshare', 'Crossref']
  );

  // Verify Google Scholar clarification wording
  assert.equal(GOOGLE_SCHOLAR_ASSISTANCE.title, 'Google Scholar Discoverability Guidance');
  assert.match(GOOGLE_SCHOLAR_ASSISTANCE.intro, /not a direct paper-upload or paid indexing service/i);
  assert.match(GOOGLE_SCHOLAR_ASSISTANCE.disclaimer, /not guaranteed indexing/i);

  // Verify all 6 individual platform services and exact INR prices
  assert.equal(PLATFORM_INDIVIDUAL_SERVICES.length, 6);
  const expectedIndividuals = [
    ['service-ssrn', 'SSRN Submission Assistance', 599],
    ['service-academia', 'Academia.edu Upload Assistance', 299],
    ['service-scribd', 'Scribd Upload Assistance', 249],
    ['service-zenodo', 'Zenodo Repository Assistance', 399],
    ['service-figshare', 'Figshare Repository Assistance', 399],
    ['service-google-scholar', 'Google Scholar Discoverability Guidance', 249],
  ] as const;

  for (const [id, name, price] of expectedIndividuals) {
    const resolved = resolvePlatformPackageSelection({ packageId: id });
    assert.equal(resolved.error, null);
    assert.equal(resolved.selectionKind, 'individual');
    assert.equal(resolved.packageId, id);
    assert.equal(resolved.packageName, name);
    assert.equal(resolved.totalAmountInr, price);
    assert.equal(resolved.platformCount, 1);
    assert.deepEqual(resolved.selectedPlatforms, [name]);
  }

  // Single-platform exact match resolves to the individual service price
  const singleSsrn = calculatePlatformSelectionFee(['SSRN']);
  assert.equal(singleSsrn.error, null);
  assert.equal(singleSsrn.selectionKind, 'individual');
  assert.equal(singleSsrn.packageId, 'service-ssrn');
  assert.equal(singleSsrn.totalAmountInr, 599);

  const singleGs = calculatePlatformSelectionFee(['Google Scholar']);
  assert.equal(singleGs.error, null);
  assert.equal(singleGs.selectionKind, 'individual');
  assert.equal(singleGs.packageId, 'service-google-scholar');
  assert.equal(singleGs.totalAmountInr, 249);

  // Verify all 4 combined visibility packages, exact prices, and savings
  assert.equal(PLATFORM_ASSISTANCE_PACKAGES.length, 4);

  const pkg1 = resolvePlatformPackageSelection({ packageId: 'academic-sharing' });
  assert.equal(pkg1.error, null);
  assert.equal(pkg1.selectionKind, 'package');
  assert.equal(pkg1.packageName, 'Academic Sharing Package');
  assert.equal(pkg1.totalAmountInr, 499);
  assert.deepEqual(pkg1.selectedPlatforms, ['Academia.edu', 'Scribd']);
  assert.equal(getPackageSavingsInr(pkg1.selectedPackage!), 49);

  const pkg2 = resolvePlatformPackageSelection({ packageId: 'research-repository' });
  assert.equal(pkg2.error, null);
  assert.equal(pkg2.selectionKind, 'package');
  assert.equal(pkg2.packageName, 'Research Repository Package');
  assert.equal(pkg2.totalAmountInr, 699);
  assert.deepEqual(pkg2.selectedPlatforms, ['Zenodo', 'Figshare']);
  assert.equal(getPackageSavingsInr(pkg2.selectedPackage!), 99);

  const pkg3 = resolvePlatformPackageSelection({ packageId: 'research-submission' });
  assert.equal(pkg3.error, null);
  assert.equal(pkg3.selectionKind, 'package');
  assert.equal(pkg3.packageName, 'Research Submission Package');
  assert.equal(pkg3.totalAmountInr, 1099);
  assert.deepEqual(pkg3.selectedPlatforms, ['SSRN', 'Zenodo', 'Figshare']);
  assert.equal(getPackageSavingsInr(pkg3.selectedPackage!), 298);

  // Legacy alias resolves seamlessly to Research Submission Package (₹1,099)
  const legacyPkg3 = resolvePlatformPackageSelection({ packageId: 'legal-research-submission' });
  assert.equal(legacyPkg3.error, null);
  assert.equal(legacyPkg3.packageId, 'research-submission');
  assert.equal(legacyPkg3.packageName, 'Research Submission Package');
  assert.equal(legacyPkg3.totalAmountInr, 1099);

  const pkg4 = resolvePlatformPackageSelection({ packageId: 'complete-research-visibility' });
  assert.equal(pkg4.error, null);
  assert.equal(pkg4.selectionKind, 'package');
  assert.equal(pkg4.packageName, 'Complete Research Visibility Package');
  assert.equal(pkg4.totalAmountInr, 1699);
  assert.equal(pkg4.selectedPackage?.recommended, true);
  assert.deepEqual(pkg4.selectedPlatforms, [
    'SSRN',
    'Academia.edu',
    'Scribd',
    'Zenodo',
    'Figshare',
    'Google Scholar Discoverability Guidance',
  ]);
  assert.equal(getPackageSavingsInr(pkg4.selectedPackage!), 495);

  // Backward-compatible exact-set match resolves official package price
  const matchedByPlatforms = calculatePlatformSelectionFee(['Zenodo', 'Figshare']);
  assert.equal(matchedByPlatforms.packageId, 'research-repository');
  assert.equal(matchedByPlatforms.totalAmountInr, 699);

  // Google Scholar short alias also matches Package 4
  const matchedPkg4ByAlias = calculatePlatformSelectionFee([
    'SSRN',
    'Google Scholar',
    'Zenodo',
    'Academia.edu',
    'Scribd',
    'Figshare',
  ]);
  assert.equal(matchedPkg4ByAlias.packageId, 'complete-research-visibility');
  assert.equal(matchedPkg4ByAlias.totalAmountInr, 1699);

  // Crossref is strictly Coming Soon, publisher-level, and excluded from every package
  const crossref = PLATFORM_ASSISTANCE_CATALOG.find((item) => item.name === 'Crossref');
  assert.ok(crossref);
  assert.equal(crossref.displayName, 'Crossref DOI Registration Assistance');
  assert.equal(crossref.comingSoon, true);
  assert.equal(crossref.comingSoonLabel, 'Coming Soon');
  assert.match(crossref.description, /publisher-level service, not an individual author upload service/i);
  assert.ok(!PLATFORM_ASSISTANCE_PACKAGES.some((p) => p.platforms.includes('Crossref')));
  const crossrefAttempt = resolvePlatformPackageSelection({
    packageId: 'research-submission',
    platforms: ['SSRN', 'Zenodo', 'Figshare', 'Crossref'],
  });
  assert.ok(crossrefAttempt.error);
  assert.equal(crossrefAttempt.totalAmountInr, 0);

  // Removed platforms are strictly rejected and cannot be purchased
  const removedPlatforms = [
    'Mendeley',
    'ResearchGate',
    'Semantic Scholar',
    'Web of Science Researcher Profile',
    'Elsevier Journal Submission Assistance',
  ];
  const removedAttempt = calculatePlatformSelectionFee(removedPlatforms);
  assert.ok(removedAttempt.error);
  assert.deepEqual(removedAttempt.unknownPlatforms, removedPlatforms);
  assert.equal(removedAttempt.totalAmountInr, 0);

  // Arbitrary non-package multi-platform combinations and bogus IDs are rejected
  const arbitraryAttempt = calculatePlatformSelectionFee(['SSRN', 'Scribd']);
  assert.ok(arbitraryAttempt.error);
  assert.equal(arbitraryAttempt.totalAmountInr, 0);
  const mismatchAttempt = resolvePlatformPackageSelection({
    packageId: 'service-ssrn',
    platforms: ['Academia.edu'],
  });
  assert.ok(mismatchAttempt.error);
  assert.equal(mismatchAttempt.totalAmountInr, 0);
  const badPkg = resolvePlatformPackageSelection({ packageId: 'fake-package' });
  assert.ok(badPkg.error);
  assert.equal(badPkg.totalAmountInr, 0);

  // Build UPI link for official service/package amount
  const link = buildUpiPaymentLink(1699, 'AILR Complete Research Visibility Package');
  assert.match(link, /^upi:\/\/pay\?/);
  assert.match(link, /pa=kunalgameing20050830%40oksbi/);
  assert.match(link, /am=1699/);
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

