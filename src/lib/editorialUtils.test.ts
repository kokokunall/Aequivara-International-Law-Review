import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildEditorCvStoragePath,
  buildManuscriptSlug,
  buildManuscriptStoragePath,
  countManuscriptMetrics,
  findBlockingDuplicateApplication,
  generateUniqueApplicationId,
  generateUniqueManuscriptId,
  mergePublishedPapers,
  parseInlineFormatting,
  parseManuscriptBlocks,
  sanitizeExperiences,
  sanitizePublications,
  sanitizeQualifications,
  summarizeQualifications,
  validateEditorCvFile,
  validateManuscriptDocumentFile,
  validateStructuredCvApplicationInput,
  validateTextManuscriptInput,
} from './editorialUtils';

test('unique manuscript and application IDs follow expected Aequivara format', () => {
  const msId = generateUniqueManuscriptId(new Date('2026-06-15T00:00:00Z'));
  const appId = generateUniqueApplicationId(new Date('2026-06-15T00:00:00Z'));
  assert.match(msId, /^AILR-MS-2026-[A-Z0-9]+$/);
  assert.match(appId, /^AILR-ED-2026-[A-Z0-9]+$/);
});

test('countManuscriptMetrics computes word count, character count, and reading time excluding markdown tokens', () => {
  const metrics = countManuscriptMetrics(
    '# Constitutional Guarantees\n\nThis **critical** study examines *algorithmic* __due process__.\n\n> Judicial review remains essential.\n\n- Safeguard one\n- Safeguard two'
  );
  assert.equal(metrics.wordCount, 17);
  assert.ok(metrics.characterCount > 100);
  assert.equal(metrics.readingMinutes, 1);

  const empty = countManuscriptMetrics('   \n  ');
  assert.deepEqual(empty, { wordCount: 0, characterCount: 0, readingMinutes: 0 });
});

test('parseManuscriptBlocks and parseInlineFormatting parse headings, quotes, lists, bold, italics, and underline safely', () => {
  const blocks = parseManuscriptBlocks(
    '# Section I\n\n## Background\n\n### Subpoint\n\nFirst paragraph with **bold**, *italic*, and __underline__.\n\n> Precedent quote\n\n- Bullet A\n- Bullet B\n\n1. Step one\n2. Step two'
  );
  assert.deepEqual(
    blocks.map((b) => b.type),
    ['h1', 'h2', 'h3', 'p', 'quote', 'ul', 'ol']
  );

  const inline = parseInlineFormatting('Plain **strong** middle *emphasis* and __underlined__ end');
  assert.deepEqual(inline, [
    { type: 'text', text: 'Plain ' },
    { type: 'bold', text: 'strong' },
    { type: 'text', text: ' middle ' },
    { type: 'italic', text: 'emphasis' },
    { type: 'text', text: ' and ' },
    { type: 'underline', text: 'underlined' },
    { type: 'text', text: ' end' },
  ]);
});

test('validateTextManuscriptInput supports partial drafts and enforces full text + declaration on submission', () => {
  const emptyDraft = validateTextManuscriptInput({
    title: '',
    authorName: '',
    authorEmail: '',
    abstract: '',
    keywords: '',
    category: 'Constitutional Law',
    institution: '',
    manuscriptContent: '',
    declarationAccepted: false,
    isDraft: true,
  });
  assert.equal(emptyDraft.ok, false);

  const partialDraft = validateTextManuscriptInput({
    title: 'Draft Working Title',
    authorName: 'A. Verma',
    authorEmail: 'author@law.edu',
    abstract: '',
    keywords: '',
    category: 'Constitutional Law',
    institution: '',
    manuscriptContent: '',
    declarationAccepted: false,
    isDraft: true,
  });
  assert.equal(partialDraft.ok, true);

  const missingDecl = validateTextManuscriptInput({
    title: 'Constitutional Guarantees in Digital Adjudication',
    authorName: 'A. Verma',
    authorEmail: 'author@law.edu',
    abstract: 'This paper examines algorithmic due process in constitutional courts.',
    keywords: 'Constitutional Law, Due Process',
    category: 'Constitutional Law',
    institution: 'National Law University',
    manuscriptContent: 'A'.repeat(140),
    declarationAccepted: false,
  });
  assert.equal(missingDecl.ok, false);

  const shortBody = validateTextManuscriptInput({
    title: 'Constitutional Guarantees in Digital Adjudication',
    authorName: 'A. Verma',
    authorEmail: 'author@law.edu',
    abstract: 'This paper examines algorithmic due process in constitutional courts.',
    keywords: 'Constitutional Law, Due Process',
    category: 'Constitutional Law',
    institution: 'National Law University',
    manuscriptContent: 'Too short.',
    declarationAccepted: true,
  });
  assert.equal(shortBody.ok, false);

  const valid = validateTextManuscriptInput({
    title: 'Constitutional Guarantees in Digital Adjudication',
    authorName: 'A. Verma',
    authorEmail: 'author@law.edu',
    abstract: 'This paper examines algorithmic due process in constitutional courts.',
    keywords: 'Constitutional Law, Due Process',
    category: 'Constitutional Law',
    institution: 'National Law University',
    manuscriptContent:
      '# Introduction\n\nThis scholarly study examines **constitutional due process** and *procedural fairness* in automated public adjudication systems across India and comparative jurisdictions.',
    declarationAccepted: true,
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.ok(valid.wordCount >= 20);
  }

  const validFileOnly = validateTextManuscriptInput({
    title: 'Constitutional Guarantees in Digital Adjudication',
    authorName: 'A. Verma',
    authorEmail: 'author@law.edu',
    abstract: 'This paper examines algorithmic due process in constitutional courts.',
    keywords: 'Constitutional Law, Due Process',
    category: 'Constitutional Law',
    institution: 'National Law University',
    manuscriptContent: '',
    declarationAccepted: true,
    hasUploadedDocument: true,
  });
  assert.equal(validFileOnly.ok, true);
});

test('validateManuscriptDocumentFile and validateEditorCvFile accept PDF, DOC, and DOCX within size caps', () => {
  const pdfCheck = validateManuscriptDocumentFile({
    name: 'Constitutional Paper (Final).pdf',
    type: 'application/pdf',
    size: 2048,
  });
  assert.equal(pdfCheck.ok, true);

  const docxCheck = validateManuscriptDocumentFile({
    name: 'Article.docx',
    type: '',
    size: 4096,
  });
  assert.equal(docxCheck.ok, true);
  if (docxCheck.ok) {
    assert.equal(
      docxCheck.mimeType,
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    assert.equal(docxCheck.extension, 'DOCX');
  }

  const badType = validateManuscriptDocumentFile({
    name: 'script.exe',
    type: 'application/octet-stream',
    size: 1024,
  });
  assert.equal(badType.ok, false);

  const oversizedMs = validateManuscriptDocumentFile({
    name: 'huge.pdf',
    type: 'application/pdf',
    size: 16 * 1024 * 1024,
  });
  assert.equal(oversizedMs.ok, false);

  const cvDoc = validateEditorCvFile({
    name: 'Academic_CV.doc',
    type: 'application/msword',
    size: 51200,
  });
  assert.equal(cvDoc.ok, true);

  const oversizedCv = validateEditorCvFile({
    name: 'Academic_CV.pdf',
    type: 'application/pdf',
    size: 11 * 1024 * 1024,
  });
  assert.equal(oversizedCv.ok, false);

  assert.equal(
    buildManuscriptStoragePath('uid-1', 'ms-9', 'My Paper?.docx'),
    'manuscripts/uid-1/ms-9/My_Paper_.docx'
  );
  assert.equal(
    buildEditorCvStoragePath('uid-2', 'app-5', 'CV 2026.pdf'),
    'editorApplications/uid-2/app-5/CV_2026.pdf'
  );
});

test('structured CV builder validation, sanitization, and duplicate detection ignore draft records', () => {
  const cleanQuals = sanitizeQualifications([
    { degree: 'Ph.D. in Law', institution: 'Delhi Law Faculty', year: '2021', field: 'Arbitration' },
    { degree: '', institution: '', year: '', field: '' },
  ]);
  assert.equal(cleanQuals.length, 1);
  assert.match(summarizeQualifications(cleanQuals), /Ph\.D\. in Law/);

  const cleanExp = sanitizeExperiences([
    {
      organization: 'Delhi Law Faculty',
      position: 'Associate Professor',
      duration: '2021–Present',
      description: 'Teaching commercial arbitration and supervising LL.M. dissertations.',
    },
  ]);
  const cleanPubs = sanitizePublications([
    {
      title: 'Interim Measures in International Commercial Arbitration',
      journalOrPublisher: 'Indian Journal of Arbitration Law',
      year: '2024',
      citationOrUrl: 'https://example.org/ijal-2024',
    },
  ]);

  const partialDraft = validateStructuredCvApplicationInput({
    applicantName: '',
    email: '',
    phone: '',
    location: '',
    qualifications: [],
    institution: 'Delhi Law Faculty',
    designation: '',
    specialization: '',
    experience: [],
    researchInterests: '',
    publishedPapers: 0,
    publications: [],
    achievements: '',
    orcid: '',
    linkedin: '',
    biography: '',
    motivation: '',
    isDraft: true,
  });
  assert.equal(partialDraft.ok, true);

  const badOrcid = validateStructuredCvApplicationInput({
    applicantName: 'Dr. R. Sen',
    email: 'rsen@university.edu',
    phone: '+91 98111 22333',
    location: 'New Delhi, India',
    qualifications: cleanQuals,
    institution: 'Delhi Law Faculty',
    designation: 'Associate Professor',
    specialization: 'Arbitration',
    experience: cleanExp,
    researchInterests: 'Commercial Arbitration, International Treaties',
    publishedPapers: 12,
    publications: cleanPubs,
    achievements: 'Best Research Paper Award 2024',
    orcid: 'invalid-orcid',
    linkedin: 'https://www.linkedin.com/in/rsen-law',
    biography: 'Legal scholar specializing in commercial arbitration and comparative private law.',
    motivation: 'Committed to fostering rigorous peer review across commercial arbitration scholarship.',
  });
  assert.equal(badOrcid.ok, false);

  const valid = validateStructuredCvApplicationInput({
    applicantName: 'Dr. R. Sen',
    email: 'rsen@university.edu',
    phone: '+91 98111 22333',
    location: 'New Delhi, India',
    qualifications: cleanQuals,
    institution: 'Delhi Law Faculty',
    designation: 'Associate Professor',
    specialization: 'Arbitration',
    experience: cleanExp,
    researchInterests: 'Commercial Arbitration, International Treaties',
    publishedPapers: 12,
    publications: cleanPubs,
    achievements: 'Best Research Paper Award 2024',
    orcid: '0000-0002-1825-0097',
    linkedin: 'https://www.linkedin.com/in/rsen-law',
    biography: 'Legal scholar specializing in commercial arbitration and comparative private law.',
    motivation: 'Committed to fostering rigorous peer review across commercial arbitration scholarship.',
  });
  assert.equal(valid.ok, true);

  const validWithUploadedCvOnly = validateStructuredCvApplicationInput({
    applicantName: 'Dr. R. Sen',
    email: 'rsen@university.edu',
    phone: '',
    location: '',
    qualifications: [],
    institution: 'Delhi Law Faculty',
    designation: 'Associate Professor',
    specialization: 'Arbitration',
    experience: [],
    researchInterests: '',
    publishedPapers: 0,
    publications: [],
    achievements: '',
    orcid: '',
    linkedin: '',
    biography: '',
    motivation: '',
    hasUploadedCv: true,
  });
  assert.equal(validWithUploadedCvOnly.ok, true);

  assert.equal(
    findBlockingDuplicateApplication(
      [{ applicationId: 'AILR-ED-2026-DRAFT', status: 'draft', email: 'RSen@university.edu' }],
      'rsen@university.edu'
    ),
    null
  );
  assert.equal(
    findBlockingDuplicateApplication(
      [{ applicationId: 'AILR-ED-2026-1001', status: 'pending', email: 'RSen@university.edu' }],
      'rsen@university.edu'
    ),
    'AILR-ED-2026-1001'
  );
  assert.equal(
    findBlockingDuplicateApplication(
      [{ applicationId: 'AILR-ED-2026-1001', status: 'rejected', email: 'rsen@university.edu' }],
      'rsen@university.edu'
    ),
    null
  );
});

test('buildManuscriptSlug and mergePublishedPapers normalize slugs and deduplicate published entries', () => {
  const slug = buildManuscriptSlug('Constitutional Review & AI Adjudication!', 'AILR-MS-2026-ABC12345');
  assert.equal(slug, 'constitutional-review-ai-adjudication-abc12345');

  const merged = mergePublishedPapers(
    [
      { slug: 'local-paper-1', tracking_id: 'AILR-001', published_at: '2026-01-10T00:00:00Z', title: 'Old' },
      { slug: 'seed-only', tracking_id: 'AILR-002', published_at: '2026-01-05T00:00:00Z', title: 'Seed' },
    ],
    [
      { slug: 'local-paper-1', tracking_id: 'AILR-001', published_at: '2026-02-01T00:00:00Z', title: 'Firestore Updated' },
      { slug: 'fs-new-paper', tracking_id: 'AILR-003', published_at: '2026-03-01T00:00:00Z', title: 'Firestore New' },
    ]
  );

  assert.equal(merged.length, 3);
  assert.deepEqual(
    merged.map((p) => p.title),
    ['Firestore New', 'Firestore Updated', 'Seed']
  );
});
