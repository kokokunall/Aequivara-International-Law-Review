import assert from 'node:assert/strict';
import test from 'node:test';
import {
  convertPlainTextToManuscriptHtml,
  extractManuscriptPlainText,
  formatPastedManuscriptContent,
  parseManuscriptNodes,
  sanitizeLinkUrl,
  sanitizeManuscriptHtml,
} from './manuscriptHtml';
import { countManuscriptMetrics } from './editorialUtils';

test('sanitizeLinkUrl validates schemes, normalizes www and DOI links, and blocks unsafe protocols', () => {
  assert.equal(sanitizeLinkUrl('https://doi.org/10.1093/ojls/gqaa001'), 'https://doi.org/10.1093/ojls/gqaa001');
  assert.equal(sanitizeLinkUrl('http://indiankanoon.org/doc/12345/'), 'http://indiankanoon.org/doc/12345/');
  assert.equal(sanitizeLinkUrl('www.supremecourt.gov/opinions'), 'https://www.supremecourt.gov/opinions');
  assert.equal(sanitizeLinkUrl('doi:10.1093/ojls/gqaa001'), 'https://doi.org/10.1093/ojls/gqaa001');
  assert.equal(sanitizeLinkUrl('mailto:editor@aequivara.org'), 'mailto:editor@aequivara.org');

  assert.equal(sanitizeLinkUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeLinkUrl('java\tscript:alert(1)'), '');
  assert.equal(sanitizeLinkUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeLinkUrl('vbscript:msgbox(1)'), '');
  assert.equal(sanitizeLinkUrl('not-a-url'), '');
});

test('sanitizeManuscriptHtml strips scripts, event handlers, styles, and Word junk while preserving structure and links', () => {
  const dirtyWord = `
    <!--[if gte mso 9]><xml><w:WordDocument></w:WordDocument></xml><![endif]-->
    <style>.MsoNormal { color: red; }</style>
    <script>alert("xss")</script>
    <p class="MsoHeading1" style="text-align:center;">1. Introduction<o:p></o:p></p>
    <p class="MsoNormal" onclick="evil()">In <i>Maneka Gandhi v. Union of India</i><sup>1</sup>, see <a href="https://indiankanoon.org/doc/1766147/" style="color:blue">full judgment</a> and <img src="x" onerror="alert(1)" />.</p>
    <p class="MsoNormal"><a href="javascript:alert(9)">Malicious Click</a></p>
    <p class="MsoListParagraph"><span style="mso-list:Ignore">• </span>First statutory point</p>
    <p class="MsoListParagraph"><span style="mso-list:Ignore">• </span>Second statutory point</p>
    <iframe src="https://evil.example"></iframe>
    <svg onload="alert(2)"></svg>
  `;

  const clean = sanitizeManuscriptHtml(dirtyWord);
  assert.ok(!clean.includes('<script'));
  assert.ok(!clean.includes('<style'));
  assert.ok(!clean.includes('<iframe'));
  assert.ok(!clean.includes('<svg'));
  assert.ok(!clean.includes('<img'));
  assert.ok(!clean.includes('onclick'));
  assert.ok(!clean.includes('javascript:'));
  assert.ok(!clean.includes('<o:p'));

  assert.match(clean, /<h1 data-align="center">1\. Introduction<\/h1>/);
  assert.match(clean, /<em>Maneka Gandhi v\. Union of India<\/em>/);
  assert.match(clean, /<sup>1<\/sup>/);
  assert.match(
    clean,
    /<a href="https:\/\/indiankanoon\.org\/doc\/1766147\/" target="_blank" rel="noopener noreferrer">full judgment<\/a>/
  );
  assert.ok(clean.includes('Malicious Click')); // text preserved, unsafe link stripped
  assert.match(clean, /<ul><li>First statutory point<\/li><li>Second statutory point<\/li><\/ul>/);
});

test('Google Docs paste strips normal-weight wrapper <b> while preserving real bold, italic, underline, tables, and hyperlinks', () => {
  const gdocsHtml = `
    <b style="font-weight:normal;" id="docs-internal-guid-123">
      <h2 style="text-align:left;"><span style="font-weight:700;">Research Methodology</span></h2>
      <p style="text-align:justify;">
        <span style="font-weight:400;">This doctrinal study analyzes </span>
        <span style="font-weight:700;">constitutional precedent</span>
        <span style="font-weight:400;">, </span>
        <span style="font-style:italic;">proportionality review</span>
        <span style="font-weight:400;">, and </span>
        <span style="text-decoration:underline;">remedial discretion</span>
        <span style="font-weight:400;"> (see https://doi.org/10.1093/icon/moad001).</span>
      </p>
      <table>
        <thead><tr><th>Case Name</th><th>Citation</th></tr></thead>
        <tbody><tr><td><em>Puttaswamy v. Union of India</em></td><td colspan="1">(2017) 10 SCC 1</td></tr></tbody>
      </table>
    </b>
  `;

  const clean = sanitizeManuscriptHtml(gdocsHtml);
  assert.ok(!clean.includes('docs-internal-guid'));
  assert.ok(!clean.includes('font-weight:normal'));
  assert.match(clean, /<h2><strong>Research Methodology<\/strong><\/h2>/);
  assert.match(clean, /<p data-align="justify">/);
  assert.match(clean, /<strong>constitutional precedent<\/strong>/);
  assert.match(clean, /<em>proportionality review<\/em>/);
  assert.match(clean, /<u>remedial discretion<\/u>/);
  // Balanced trailing parenthesis stays outside href!
  assert.match(
    clean,
    /<a href="https:\/\/doi\.org\/10\.1093\/icon\/moad001" target="_blank" rel="noopener noreferrer">https:\/\/doi\.org\/10\.1093\/icon\/moad001<\/a>\)/
  );
  assert.match(clean, /<table><thead><tr><th>Case Name<\/th><th>Citation<\/th><\/tr><\/thead><tbody>/);
});

test('convertPlainTextToManuscriptHtml structures academic headings, lists, blockquotes, tables, and auto-links without altering wording', () => {
  const plainPaper = [
    'Introduction',
    'Digital constitutionalism raises urgent questions about automated adjudication.',
    'Research Objectives',
    '1. Examine judicial oversight of algorithmic scoring.',
    '2. Evaluate statutory safeguards under data protection law.',
    'Legal Analysis and Discussion',
    '> Proportionality requires legality, legitimate aim, necessity, and balancing.',
    'Case | Year | Court',
    '--- | --- | ---',
    'K.S. Puttaswamy | 2017 | Supreme Court',
    'References / Bibliography',
    'Primary Source: https://www.sci.gov.in/judgments and doi:10.1017/S000819732400001X.',
  ].join('\n');

  const html = convertPlainTextToManuscriptHtml(plainPaper);
  assert.match(html, /<h1>Introduction<\/h1>/);
  assert.match(html, /<p>Digital constitutionalism raises urgent questions about automated adjudication\.<\/p>/);
  assert.match(html, /<h2>Research Objectives<\/h2>/);
  assert.match(html, /<ol><li>Examine judicial oversight of algorithmic scoring\.<\/li><li>Evaluate statutory safeguards under data protection law\.<\/li><\/ol>/);
  assert.match(html, /<h1>Legal Analysis and Discussion<\/h1>/);
  assert.match(html, /<blockquote>Proportionality requires legality, legitimate aim, necessity, and balancing\.<\/blockquote>/);
  assert.match(html, /<table><thead><tr><th>Case<\/th><th>Year<\/th><th>Court<\/th><\/tr><\/thead>/);
  assert.match(html, /<h1>References \/ Bibliography<\/h1>/);
  assert.match(
    html,
    /<a href="https:\/\/www\.sci\.gov\.in\/judgments" target="_blank" rel="noopener noreferrer">https:\/\/www\.sci\.gov\.in\/judgments<\/a>/
  );
  assert.match(
    html,
    /<a href="https:\/\/doi\.org\/10\.1017\/S000819732400001X" target="_blank" rel="noopener noreferrer">doi:10\.1017\/S000819732400001X<\/a>\./
  );

  // Confirm author's wording stays intact in plain text extraction
  const extracted = extractManuscriptPlainText(html);
  assert.ok(extracted.includes('Digital constitutionalism raises urgent questions about automated adjudication.'));
  assert.ok(extracted.includes('K.S. Puttaswamy'));
});

test('formatPastedManuscriptContent handles tab-separated tables and preserves balanced URL parentheses', () => {
  const tsv = 'Statute\tSection\nConstitution of India\tArticle 21\nDPDP Act\tSection 8';
  const html = formatPastedManuscriptContent('', tsv);
  assert.match(html, /<table><tbody><tr><td>Statute<\/td><td>Section<\/td><\/tr>/);
  assert.match(html, /<td>Article 21<\/td>/);

  const wiki = formatPastedManuscriptContent(
    '',
    'See https://en.wikipedia.org/wiki/Rule_of_law_(India) for background.'
  );
  assert.match(
    wiki,
    /href="https:\/\/en\.wikipedia\.org\/wiki\/Rule_of_law_\(India\)"/
  );
});

test('parseManuscriptNodes and countManuscriptMetrics support HTML manuscripts and legacy markdown equally', () => {
  const richHtml =
    '<h1>1. Introduction</h1><p>This study reviews <strong>judicial</strong> doctrine and <a href="https://example.org/case" target="_blank" rel="noopener noreferrer">Case Ref</a>.</p><table><thead><tr><th>Term</th><th>Value</th></tr></thead><tbody><tr><td>Year</td><td>2026</td></tr></tbody></table>';
  const nodes = parseManuscriptNodes(richHtml);
  assert.deepEqual(
    nodes.map((n) => n.type),
    ['h1', 'p', 'table']
  );

  const metrics = countManuscriptMetrics(richHtml);
  assert.equal(metrics.wordCount, 14);
  assert.ok(metrics.characterCount > 50);

  // Legacy markdown still parses identically into safe AST
  const legacyNodes = parseManuscriptNodes('# Legacy Heading\n\nSome **bold** [link](https://example.org).');
  assert.deepEqual(
    legacyNodes.map((n) => n.type),
    ['h1', 'p']
  );
});

test('formatPastedManuscriptContent auto-formats full research paper structure without altering wording or turning capitalized sentences into headings', () => {
  const rawPaper = [
    'CONSTITUTIONAL SAFEGUARDS FOR ALGORITHMIC GOVERNANCE IN INDIA',
    'ABSTRACT',
    'This paper examines how constitutional doctrine applies to automated state decision-making.',
    'Keywords: Algorithmic Governance, Article 21, Proportionality, Administrative Law',
    'INTRODUCTION',
    'Automated systems increasingly assist public agencies across regulatory domains.',
    'THE SUPREME COURT HELD THAT PRIVACY IS A FUNDAMENTAL RIGHT GUARANTEED UNDER ARTICLE 21',
    '1. Constitutional Foundation',
    'Fundamental rights constrain executive discretion even when mediated by software.',
    '1.1 Informational Privacy',
    'Judicial precedent recognizes informational self-determination as integral to dignity.',
    '1.2 Procedural Fairness',
    'Affected individuals require meaningful notice and explanation.',
    '2. Legal Analysis',
    'Existing statutory protections remain fragmented across sectoral enactments.',
    'Key observations:',
    '1. Lack of algorithmic audit mandates',
    '2. Limited judicial remedies for automated denial',
    'LITERATURE REVIEW',
    'Prior scholarship underscores transparency deficits in public procurement.',
    'RESEARCH METHODOLOGY',
    'This study adopts a doctrinal and comparative legal research method.',
    'FINDINGS',
    'Clear statutory standards reduce arbitrary enforcement risks.',
    'CONCLUSION',
    'Codified due-process safeguards are essential for democratic accountability.',
    'FOOTNOTES',
    '1. Justice K.S. Puttaswamy v. Union of India, (2017) 10 SCC 1.',
    'REFERENCES',
    'Crawford, J. Principles of Public International Law. doi:10.1093/ojls/gqaa001',
    'Supreme Court of India Portal: https://www.sci.gov.in/judgments',
  ].join('\n');

  const formatted = formatPastedManuscriptContent('', rawPaper);

  // Title promoted cleanly
  assert.match(formatted, /<h1 data-role="title" data-align="center">CONSTITUTIONAL SAFEGUARDS FOR ALGORITHMIC GOVERNANCE IN INDIA<\/h1>/);

  // Major ALL-CAPS academic headings promoted to H1
  assert.match(formatted, /<h1>ABSTRACT<\/h1>/);
  assert.match(formatted, /<h1>INTRODUCTION<\/h1>/);
  assert.match(formatted, /<h1>LITERATURE REVIEW<\/h1>/);
  assert.match(formatted, /<h1>RESEARCH METHODOLOGY<\/h1>/);
  assert.match(formatted, /<h1>FINDINGS<\/h1>/);
  assert.match(formatted, /<h1>CONCLUSION<\/h1>/);
  assert.match(formatted, /<h1>FOOTNOTES<\/h1>/);
  assert.match(formatted, /<h1>REFERENCES<\/h1>/);

  // Numbered headings promoted cleanly to H1/H2
  assert.match(formatted, /<h1>1\. Constitutional Foundation<\/h1>/);
  assert.match(formatted, /<h2>1\.1 Informational Privacy<\/h2>/);
  assert.match(formatted, /<h2>1\.2 Procedural Fairness<\/h2>/);
  assert.match(formatted, /<h1>2\. Legal Analysis<\/h1>/);

  // Uppercase declarative sentence MUST stay a paragraph, NOT a heading!
  assert.match(
    formatted,
    /<p>THE SUPREME COURT HELD THAT PRIVACY IS A FUNDAMENTAL RIGHT GUARANTEED UNDER ARTICLE 21<\/p>/
  );

  // Consecutive numbered list items stay an <ol>, NOT headings!
  assert.match(
    formatted,
    /<ol><li>Lack of algorithmic audit mandates<\/li><li>Limited judicial remedies for automated denial<\/li><\/ol>/
  );

  // Semantic roles tagged accurately
  assert.match(formatted, /<p data-role="abstract">This paper examines how constitutional doctrine applies to automated state decision-making\.<\/p>/);
  assert.match(formatted, /<p data-role="keywords"><strong>Keywords:<\/strong> Algorithmic Governance, Article 21, Proportionality, Administrative Law<\/p>/);
  assert.match(formatted, /<p data-role="footnotes">1\. Justice K\.S\. Puttaswamy v\. Union of India, \(2017\) 10 SCC 1\.<\/p>/);
  assert.match(
    formatted,
    /<p data-role="references">Crawford, J\. Principles of Public International Law\. <a href="https:\/\/doi\.org\/10\.1093\/ojls\/gqaa001" target="_blank" rel="noopener noreferrer">doi:10\.1093\/ojls\/gqaa001<\/a><\/p>/
  );
  assert.match(
    formatted,
    /<p data-role="references">Supreme Court of India Portal: <a href="https:\/\/www\.sci\.gov\.in\/judgments" target="_blank" rel="noopener noreferrer">https:\/\/www\.sci\.gov\.in\/judgments<\/a><\/p>/
  );

  // AST preserves roles identically for published renderer
  const nodes = parseManuscriptNodes(formatted);
  assert.equal(nodes[0].type, 'h1');
  if (nodes[0].type === 'h1') assert.equal(nodes[0].role, 'title');
  assert.ok(nodes.some((n) => n.type === 'p' && n.role === 'abstract'));
  assert.ok(nodes.some((n) => n.type === 'p' && n.role === 'keywords'));
  assert.ok(nodes.some((n) => n.type === 'p' && n.role === 'footnotes'));
  assert.ok(nodes.some((n) => n.type === 'p' && n.role === 'references'));
});

