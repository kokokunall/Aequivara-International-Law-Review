import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFString } from 'pdf-lib';
import {
  A4_PAGE_HEIGHT,
  A4_PAGE_WIDTH,
  computeManuscriptPdfHash,
  generateManuscriptPdfBytes,
  sanitizeWinAnsiText,
} from './academicPdf';
import { composeDocumentHtml } from './manuscriptHtml';

function buildSampleManuscriptHtml(tierLabel: string, fillerParagraphs = 14): string {
  const repeated = Array.from({ length: fillerParagraphs }, (_, i) => {
    return `<p>Section analysis paragraph ${i + 1} (${tierLabel}): Constitutional morality operates as a principled safeguard against legislative overreach while requiring courts to ground proportionality analysis in text, history, and precedent. Comparative doctrine demonstrates consistent attention to institutional integrity, federalism, and access to justice across jurisdictions.</p>`;
  }).join('\n');

  const bodyHtml = `
    <h1>1. INTRODUCTION</h1>
    <p>This ${tierLabel} manuscript examines constitutional review and digital governance. See the comparative monograph at <a href="https://doi.org/10.4159/harvard.9780674736061">Harvard University Press DOI</a> and judicial commentary at https://www.supremecourt.gov/opinions/opinions.aspx.<sup data-footnote-id="fn-1" data-note-type="footnote">1</sup></p>
    <h2>1.1 Research Scope and Questions</h2>
    <p>Primary statutory references include Article 14, Article 19, and Article 21 of the Constitution, alongside comparative principles cited in <em>Navtej Singh Johar v. Union of India</em>.<sup data-footnote-id="fn-2" data-note-type="footnote">2</sup></p>
    <blockquote>"Constitutional morality is not a natural sentiment. It has to be cultivated." — Dr. B. R. Ambedkar, Constituent Assembly Debates.</blockquote>
    <ul>
      <li>Doctrinal synthesis of landmark appellate jurisprudence.</li>
      <li>Comparative table of statutory safeguards across jurisdictions.</li>
    </ul>
    <table>
      <thead>
        <tr><th>Jurisdiction</th><th>Key Principle</th><th>Citation</th></tr>
      </thead>
      <tbody>
        <tr><td>India</td><td>Basic Structure Doctrine</td><td>Kesavananda Bharati (1973)</td></tr>
        <tr><td>South Africa</td><td>Transformative Constitutionalism</td><td>Makwanyane (1995)</td></tr>
      </tbody>
    </table>
    <h1>2. LEGAL ANALYSIS AND DISCUSSION</h1>
    ${repeated}
    <h1>3. CONCLUSION</h1>
    <p>A rigorous academic framework preserves both democratic legitimacy and fundamental rights protection over time.</p>
  `;

  return composeDocumentHtml({
    bodyHtml,
    footnotes: [
      { id: 'fn-1', kind: 'footnote', number: 1, text: 'Kesavananda Bharati v. State of Kerala, (1973) 4 SCC 225. See https://doi.org/10.1093/law/9780198806240.001.0001' },
      { id: 'fn-2', kind: 'footnote', number: 2, text: 'Navtej Singh Johar v. Union of India, (2018) 10 SCC 1, para. 121.' },
    ],
    endnotes: [
      { id: 'en-1', kind: 'endnote', number: 1, text: 'Comparative archival source note preserved as an endnote.' },
    ],
    layout: {
      paperSize: 'A4',
      orientation: 'portrait',
      marginTopMm: 25.4,
      marginBottomMm: 25.4,
      marginLeftMm: 25.4,
      marginRightMm: 25.4,
      showPageNumbers: true,
      headerText: '',
      footerText: '',
      differentFirstPage: true,
      firstPageHeaderText: '',
      defaultLineSpacing: '1.5',
    },
  });
}

test('generates valid multi-page A4 PDF identically for Free and Paid written manuscripts', async () => {
  const freeResult = await generateManuscriptPdfBytes({
    manuscriptId: 'ms-free-001',
    trackingId: 'AILR-FREE-001',
    slug: 'constitutional-morality-free',
    title: 'Constitutional Morality and Judicial Restraint in Federal Democracies',
    authorName: 'Dr. R. Sharma',
    authorAffiliation: 'National Law University',
    authorBio: 'Scholar of constitutional law and judicial institutions.',
    coAuthors: ['A. Nair'],
    contentType: 'research_paper',
    category: 'Constitutional Law',
    abstract: 'This research paper investigates constitutional morality and judicial restraint through comparative common-law jurisprudence.',
    keywords: 'Constitutional Morality, Judicial Review, Federalism',
    manuscriptContent: buildSampleManuscriptHtml('Free Version', 14),
    publishedAt: '2026-12-22T00:00:00.000Z',
    publicationTier: 'free_website',
  });

  const paidResult = await generateManuscriptPdfBytes({
    manuscriptId: 'ms-paid-001',
    trackingId: 'AILR-PAID-001',
    slug: 'constitutional-morality-paid',
    title: 'Constitutional Morality and Judicial Restraint in Federal Democracies',
    authorName: 'Dr. R. Sharma',
    authorAffiliation: 'National Law University',
    authorBio: 'Scholar of constitutional law and judicial institutions.',
    coAuthors: ['A. Nair'],
    contentType: 'research_paper',
    category: 'Constitutional Law',
    abstract: 'This research paper investigates constitutional morality and judicial restraint through comparative common-law jurisprudence.',
    keywords: 'Constitutional Morality, Judicial Review, Federalism',
    manuscriptContent: buildSampleManuscriptHtml('Paid Version', 14),
    publishedAt: '2026-12-22T00:00:00.000Z',
    publicationTier: 'paid_visibility',
  });

  // Both must produce valid %PDF- documents with identical multi-page A4 pagination
  assert.equal(Buffer.from(freeResult.bytes.subarray(0, 5)).toString('ascii'), '%PDF-');
  assert.equal(Buffer.from(paidResult.bytes.subarray(0, 5)).toString('ascii'), '%PDF-');
  assert.ok(freeResult.pageCount >= 2, `Expected multi-page Free PDF, got ${freeResult.pageCount}`);
  assert.equal(freeResult.pageCount, paidResult.pageCount, 'Free and Paid PDFs should paginate identically');
  assert.ok(freeResult.linkCount >= 2, `Expected clickable DOI/URL links, got ${freeResult.linkCount}`);
  assert.ok(paidResult.linkCount >= 2, `Expected clickable DOI/URL links, got ${paidResult.linkCount}`);
  assert.equal(freeResult.footnoteCount, 2, 'Expected both footnotes placed');
  assert.equal(paidResult.footnoteCount, 2, 'Expected both footnotes placed');

  // Verify A4 dimensions and real PDF /Link URI annotations via pdf-lib parser
  const loadedFree = await PDFDocument.load(freeResult.bytes);
  const loadedPaid = await PDFDocument.load(paidResult.bytes);
  assert.equal(loadedFree.getPageCount(), freeResult.pageCount);
  assert.equal(loadedPaid.getPageCount(), paidResult.pageCount);

  for (const page of loadedFree.getPages()) {
    const { width, height } = page.getSize();
    assert.ok(Math.abs(width - A4_PAGE_WIDTH) < 0.5, `Expected A4 width, got ${width}`);
    assert.ok(Math.abs(height - A4_PAGE_HEIGHT) < 0.5, `Expected A4 height, got ${height}`);
  }

  // Count Link annotations on Page 1
  const page1Annots = loadedFree.getPage(0).node.get(PDFName.of('Annots'));
  assert.ok(page1Annots, 'Expected clickable URI annotations on Page 1');
});

test('content hash changes deterministically when manuscript is edited and republished', () => {
  const base = {
    manuscriptId: 'ms-hash-1',
    trackingId: 'AILR-HASH-1',
    slug: 'hash-test',
    title: 'Original Title',
    authorName: 'Author One',
    contentType: 'research_paper' as const,
    category: 'Constitutional Law',
    abstract: 'Original abstract text for hashing verification.',
    manuscriptContent: '<p>Original content body paragraph.</p>',
  };

  const h1 = computeManuscriptPdfHash(base);
  const h2 = computeManuscriptPdfHash({ ...base });
  const h3 = computeManuscriptPdfHash({ ...base, manuscriptContent: '<p>Revised content body paragraph.</p>' });
  const h4 = computeManuscriptPdfHash({ ...base, title: 'Updated Title' });

  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
  assert.notEqual(h1, h4);
});

test('sanitizes WinAnsi punctuation and legal characters cleanly without dropping section symbols', () => {
  const cleaned = sanitizeWinAnsiText('“Section § 14” — ₹500 • café ¶ 12');
  assert.ok(cleaned.includes('Section'));
  assert.ok(cleaned.includes('§'));
  assert.ok(cleaned.includes('¶'));
  assert.ok(cleaned.includes('INR 500'));
  assert.ok(!cleaned.includes('“'));
  assert.ok(!cleaned.includes('₹'));
});

test('preserves custom display-text footnote hyperlinks and rich formatting as real clickable PDF URI annotations', async () => {
  const footnoteHtml =
    'See <em>Article 21</em> of the <strong>Constitution of India</strong>. ' +
    'Read the full judgment at <a href="https://main.sci.gov.in/judgments" target="_blank" rel="noopener noreferrer">Supreme Court of India</a> ' +
    'and statute at <a href="https://www.indiacode.nic.in/" target="_blank" rel="noopener noreferrer">India Code</a>.';

  const content = composeDocumentHtml({
    bodyHtml:
      '<h1>1. CONSTITUTIONAL ANALYSIS</h1>' +
      '<p>Right to life and personal liberty encompasses dignity.<sup data-footnote-id="fn-art21" data-note-type="footnote">1</sup> Further comparative commentary is noted.<sup data-footnote-id="en-ref1" data-note-type="endnote">i</sup></p>',
    footnotes: [
      {
        id: 'fn-art21',
        kind: 'footnote',
        number: 1,
        text: 'See Article 21 of the Constitution of India. Read the full judgment at Supreme Court of India and statute at India Code.',
        html: footnoteHtml,
      },
    ],
    endnotes: [
      {
        id: 'en-ref1',
        kind: 'endnote',
        number: 1,
        text: 'Archival commentary at Oxford Journal.',
        html: 'Archival commentary at <a href="https://doi.org/10.1093/ojls/gqaa001" target="_blank" rel="noopener noreferrer">Oxford Journal</a>.',
      },
    ],
    layout: {
      paperSize: 'A4',
      orientation: 'portrait',
      marginTopMm: 25.4,
      marginBottomMm: 25.4,
      marginLeftMm: 25.4,
      marginRightMm: 25.4,
      showPageNumbers: true,
      headerText: '',
      footerText: '',
      differentFirstPage: true,
      firstPageHeaderText: '',
      defaultLineSpacing: '1.5',
    },
  });

  const result = await generateManuscriptPdfBytes({
    manuscriptId: 'ms-fn-links',
    trackingId: 'AILR-FN-001',
    slug: 'footnote-hyperlinks-test',
    title: 'Hyperlinks in Footnotes Verification',
    authorName: 'A. Scholar',
    contentType: 'research_paper',
    category: 'Constitutional Law',
    abstract: 'Verification of clickable footnote and endnote hyperlinks in exported PDF.',
    manuscriptContent: content,
    publishedAt: '2026-12-26T00:00:00.000Z',
  });

  assert.equal(result.footnoteCount, 1);
  assert.ok(result.linkCount >= 3, `Expected at least 3 clickable URI links in PDF, got ${result.linkCount}`);

  const loaded = await PDFDocument.load(result.bytes);
  const foundUris = new Set<string>();
  for (const page of loaded.getPages()) {
    const annots = page.node.lookupMaybe(PDFName.of('Annots'), PDFArray);
    if (!annots) continue;
    for (let i = 0; i < annots.size(); i++) {
      const annot = annots.lookupMaybe(i, PDFDict);
      if (!annot) continue;
      const subtype = annot.get(PDFName.of('Subtype'));
      if (subtype?.toString() !== '/Link') continue;
      const action = annot.lookupMaybe(PDFName.of('A'), PDFDict);
      const uriObj = action?.lookupMaybe(PDFName.of('URI'), PDFString);
      if (uriObj) foundUris.add(uriObj.decodeText());
    }
  }
  assert.ok(foundUris.has('https://main.sci.gov.in/judgments'), `Expected judgment URI in PDF annotations, found: ${[...foundUris].join(', ')}`);
  assert.ok(foundUris.has('https://www.indiacode.nic.in/'), `Expected legislation URI in PDF annotations, found: ${[...foundUris].join(', ')}`);
  assert.ok(foundUris.has('https://doi.org/10.1093/ojls/gqaa001'), `Expected DOI endnote URI in PDF annotations, found: ${[...foundUris].join(', ')}`);
  assert.ok(loaded.getPageCount() >= 1);
});
