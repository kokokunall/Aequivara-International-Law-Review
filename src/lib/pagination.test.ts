import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_DOCUMENT_LAYOUT,
  calculateDocumentPagination,
  getPageGeometryPx,
  parseDocumentLayoutAttr,
  serializeDocumentLayoutAttr,
  toRomanLower,
} from './pagination';
import {
  composeDocumentHtml,
  extractDocumentState,
  extractNotePlainText,
  parseNoteInlineNodes,
  renumberManuscriptNotes,
  sanitizeManuscriptHtml,
  sanitizeNoteHtml,
} from './manuscriptHtml';

test('getPageGeometryPx computes exact A4 Portrait and Landscape pixel dimensions', () => {
  const portrait = getPageGeometryPx(DEFAULT_DOCUMENT_LAYOUT);
  assert.equal(portrait.pageWidth, 794);
  assert.equal(portrait.pageHeight, 1123);
  assert.ok(portrait.marginTop >= 95 && portrait.marginTop <= 97);
  assert.ok(portrait.contentWidth > 580);

  const landscape = getPageGeometryPx({ ...DEFAULT_DOCUMENT_LAYOUT, orientation: 'landscape' });
  assert.equal(landscape.pageWidth, 1123);
  assert.equal(landscape.pageHeight, 794);
});

test('calculateDocumentPagination flows overflowing blocks, honors manual page breaks, keeps headings with next paragraph, and allocates footnotes per page', () => {
  const geometry = getPageGeometryPx(DEFAULT_DOCUMENT_LAYOUT);
  const blocks = [
    { index: 0, kind: 'heading' as const, heightPx: 30, marginTopPx: 0, marginBottomPx: 10, footnoteIds: [] },
    { index: 1, kind: 'block' as const, heightPx: 820, marginTopPx: 0, marginBottomPx: 10, footnoteIds: ['fn-1'] },
    // Heading near bottom of page 0 — should NOT be orphaned! Keep-with-next moves it to page 1.
    { index: 2, kind: 'heading' as const, heightPx: 32, marginTopPx: 20, marginBottomPx: 8, footnoteIds: [] },
    { index: 3, kind: 'block' as const, heightPx: 140, marginTopPx: 0, marginBottomPx: 10, footnoteIds: ['fn-2'] },
    // Explicit manual page break forces next block to page 2
    { index: 4, kind: 'pageBreak' as const, heightPx: 20, marginTopPx: 10, marginBottomPx: 10, footnoteIds: [] },
    { index: 5, kind: 'block' as const, heightPx: 120, marginTopPx: 0, marginBottomPx: 10, footnoteIds: [] },
  ];

  const fnTexts = {
    'fn-1': 'Justice K.S. Puttaswamy v. Union of India, (2017) 10 SCC 1.',
    'fn-2': 'Constitution of India, Article 21.',
  };

  const plan = calculateDocumentPagination(blocks, geometry, fnTexts);
  assert.equal(plan.pageCount, 3);
  // First block & long paragraph stay on page 0 along with fn-1
  assert.equal(plan.placements[0].pageIndex, 0);
  assert.equal(plan.placements[1].pageIndex, 0);
  assert.equal(plan.footnotePageMap['fn-1'], 0);
  // Heading 2 pushed cleanly to page 1 with its opening paragraph and fn-2
  assert.equal(plan.placements[2].pageIndex, 1);
  assert.equal(plan.placements[3].pageIndex, 1);
  assert.equal(plan.footnotePageMap['fn-2'], 1);
  assert.ok(plan.placements[2].extraTopPushPx > 0);
  // Block after manual page break lands on page 2
  assert.equal(plan.placements[5].pageIndex, 2);
});

test('calculateDocumentPagination chains keep-with-next across heading and subheading pairs', () => {
  const geometry = getPageGeometryPx(DEFAULT_DOCUMENT_LAYOUT);
  const blocks = [
    { index: 0, kind: 'block' as const, heightPx: 815, marginTopPx: 0, marginBottomPx: 10, footnoteIds: [] },
    // Major heading fits barely, subheading barely fits, opening paragraph does NOT -> both move together!
    { index: 1, kind: 'heading' as const, heightPx: 32, marginTopPx: 18, marginBottomPx: 8, footnoteIds: [] },
    { index: 2, kind: 'heading' as const, heightPx: 26, marginTopPx: 14, marginBottomPx: 6, footnoteIds: [] },
    { index: 3, kind: 'block' as const, heightPx: 120, marginTopPx: 0, marginBottomPx: 10, footnoteIds: [] },
  ];
  const plan = calculateDocumentPagination(blocks, geometry, {});
  assert.equal(plan.pageCount, 2);
  assert.equal(plan.placements[1].pageIndex, 1);
  assert.equal(plan.placements[2].pageIndex, 1);
  assert.equal(plan.placements[3].pageIndex, 1);
});

test('document layout metadata round-trips safely and renumbering keeps footnotes and endnotes sequential', () => {
  const layout = {
    ...DEFAULT_DOCUMENT_LAYOUT,
    orientation: 'landscape' as const,
    marginLeftMm: 30,
    headerText: 'Aequivara Draft',
    footerText: 'Confidential Review',
    differentFirstPage: true,
    firstPageHeaderText: 'Title Page',
  };
  const parsed = parseDocumentLayoutAttr(serializeDocumentLayoutAttr(layout));
  assert.deepEqual(parsed, layout);

  const rawBody =
    '<h1>Title</h1><p>First claim<sup data-footnote-id="fn-b" data-note-type="footnote">9</sup> and endnote<sup data-footnote-id="en-x" data-note-type="endnote">iv</sup>.</p>' +
    '<p>Second claim<sup data-footnote-id="fn-a" data-note-type="footnote">1</sup>.</p>';
  const composed = composeDocumentHtml({
    bodyHtml: rawBody,
    footnotes: [
      { id: 'fn-a', kind: 'footnote', number: 1, text: 'Alpha citation' },
      { id: 'fn-b', kind: 'footnote', number: 2, text: 'Beta citation' },
      { id: 'fn-orphan', kind: 'footnote', number: 3, text: 'Deleted marker note' },
    ],
    endnotes: [{ id: 'en-x', kind: 'endnote', number: 1, text: 'Endnote text' }],
    layout,
  });

  const restored = extractDocumentState(composed);
  assert.equal(restored.layout.orientation, 'landscape');
  assert.equal(restored.layout.marginLeftMm, 30);
  assert.equal(restored.footnotes.length, 2);
  // Sequential renumbering matches DOM order (fn-b appears before fn-a!)
  assert.equal(restored.footnotes[0].id, 'fn-b');
  assert.equal(restored.footnotes[0].number, 1);
  assert.equal(restored.footnotes[1].id, 'fn-a');
  assert.equal(restored.footnotes[1].number, 2);
  assert.equal(restored.endnotes.length, 1);
  assert.equal(toRomanLower(restored.endnotes[0].number), 'i');

  // Removing a marker automatically drops its note and renumbers the remaining one
  const afterDelete = renumberManuscriptNotes(
    restored.bodyHtml.replace(/<sup[^>]*data-footnote-id="fn-b"[^>]*>.*?<\/sup>/, ''),
    restored.footnotes,
    restored.endnotes
  );
  assert.equal(afterDelete.footnotes.length, 1);
  assert.equal(afterDelete.footnotes[0].id, 'fn-a');
  assert.equal(afterDelete.footnotes[0].number, 1);
  assert.match(afterDelete.bodyHtml, /data-footnote-id="fn-a" data-note-type="footnote">1<\/sup>/);
});

test('sanitizeManuscriptHtml allows safe https image figures and rejects unsafe image/style vectors', () => {
  const mixed =
    '<figure><img src="https://example.org/chart.png" alt="Figure 1" onerror="alert(1)" /><figcaption>Chart</figcaption></figure>' +
    '<figure><img src="javascript:alert(1)" alt="Bad" /></figure>' +
    '<figure><img src="data:image/svg+xml,<svg onload=alert(1)>" alt="Bad2" /></figure>' +
    '<p><span data-color="#1e3a8a" data-bg="#fef08a" style="color:#1e3a8a;background-color:#fef08a">Styled</span></p>' +
    '<hr data-page-break="true" />';

  const clean = sanitizeManuscriptHtml(mixed);
  assert.match(clean, /<figure><img src="https:\/\/example\.org\/chart\.png" alt="Figure 1" \/><figcaption>Chart<\/figcaption><\/figure>/);
  assert.ok(!clean.includes('javascript:'));
  assert.ok(!clean.includes('data:image/svg+xml'));
  assert.ok(!clean.includes('onerror'));
  assert.match(clean, /data-color="#1e3a8a"/);
  assert.match(clean, /data-bg="#fef08a"/);
  assert.match(clean, /<hr data-page-break="true" \/>/);
});

test('footnote hyperlinks preserve custom display text, formatting, multiple links, auto-linked DOIs/URLs, and block unsafe schemes', () => {
  const rawNote =
    'See <em>Article 21</em> of the <strong>Constitution of India</strong>. ' +
    'Read the full judgment at <a href="https://main.sci.gov.in/judgments" onclick="alert(1)">Supreme Court of India</a>, ' +
    'statutory text at www.indiacode.nic.in, DOI 10.1093/ojls/gqaa001, ' +
    'and <a href="javascript:alert(1)">unsafe link</a>.<script>alert(2)</script>';

  const clean = sanitizeNoteHtml(rawNote);
  assert.match(clean, /<em>Article 21<\/em>/);
  assert.match(clean, /<strong>Constitution of India<\/strong>/);
  assert.match(
    clean,
    /<a href="https:\/\/main\.sci\.gov\.in\/judgments" target="_blank" rel="noopener noreferrer">Supreme Court of India<\/a>/
  );
  assert.match(
    clean,
    /<a href="https:\/\/www\.indiacode\.nic\.in\/" target="_blank" rel="noopener noreferrer">www\.indiacode\.nic\.in<\/a>/
  );
  assert.match(
    clean,
    /<a href="https:\/\/doi\.org\/10\.1093\/ojls\/gqaa001" target="_blank" rel="noopener noreferrer">10\.1093\/ojls\/gqaa001<\/a>/
  );
  assert.ok(!clean.includes('javascript:'));
  assert.ok(!clean.includes('onclick'));
  assert.ok(!clean.includes('<script'));
  assert.ok(clean.includes('unsafe link'));

  const plain = extractNotePlainText(clean);
  assert.ok(plain.includes('See Article 21 of the Constitution of India.'));
  assert.ok(plain.includes('Supreme Court of India'));

  // Round-trip save -> extract -> renumber keeps links and sequential superscripts intact
  const composed = composeDocumentHtml({
    bodyHtml: '<p>Fundamental rights claim.<sup data-footnote-id="fn-1" data-note-type="footnote">1</sup></p>',
    footnotes: [
      { id: 'fn-1', kind: 'footnote', number: 1, text: plain, html: clean },
    ],
    endnotes: [
      {
        id: 'en-1',
        kind: 'endnote',
        number: 1,
        text: 'Legacy plain text note https://example.org/statute',
      },
    ],
    layout: DEFAULT_DOCUMENT_LAYOUT,
  });

  const restored = extractDocumentState(composed);
  assert.equal(restored.footnotes.length, 1);
  assert.equal(restored.footnotes[0].number, 1);
  assert.match(
    restored.footnotes[0].html || '',
    /<a href="https:\/\/main\.sci\.gov\.in\/judgments" target="_blank" rel="noopener noreferrer">Supreme Court of India<\/a>/
  );
  assert.match(restored.footnotes[0].html || '', /<em>Article 21<\/em>/);

  const inlineNodes = parseNoteInlineNodes(restored.footnotes[0]);
  const linkNodes = inlineNodes.filter((n) => n.type === 'a');
  assert.equal(linkNodes.length, 3, 'Expected 3 clickable links in the single footnote');

  // Legacy plain-text note without explicit html auto-links cleanly
  const legacyParsed = parseNoteInlineNodes({
    text: 'Plain citation at https://example.org/case and doi:10.1000/xyz123',
  });
  const legacyLinks = legacyParsed.filter((n) => n.type === 'a');
  assert.equal(legacyLinks.length, 2);
});

test('sanitizeNoteHtml unwraps pasted block elements without creating nested blocks', () => {
  const pasted = '<div>First line</div><p>Second line <a href="https://doi.org/10.1234/test">Source</a></p>';
  const clean = sanitizeNoteHtml(pasted);
  assert.ok(!clean.includes('<div'));
  assert.ok(!clean.includes('<p'));
  assert.equal(
    clean,
    'First line<br />Second line <a href="https://doi.org/10.1234/test" target="_blank" rel="noopener noreferrer">Source</a>'
  );
});
