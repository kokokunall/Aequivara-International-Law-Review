import assert from 'node:assert/strict';
import test from 'node:test';
import { PDFDocument } from 'pdf-lib';
import type { PaperSummary } from './api';
import {
  buildCertificateFileName,
  formatCertificateDate,
  generateCertificatePdfBytes,
  sanitizePdfText,
} from './certificatePdf';

const samplePaper: PaperSummary = {
  id: 1,
  tracking_id: 'AILR-2026-0001',
  slug: 'constitutional-safeguards-in-algorithmic-governance',
  author_name: 'Aarav Sharma',
  author_affiliation: 'National Law School of India University',
  co_authors: ['Meera Iyer'],
  content_type: 'research_paper',
  category: 'Constitutional Law',
  title: 'Constitutional Safeguards in “Algorithmic” Governance — A Comparative Study',
  abstract: 'Sample abstract',
  keywords: 'constitutional law, ai',
  file_id: null,
  file_name: '',
  issue_id: 1,
  published_at: '2026-12-18T10:00:00.000Z',
  volume: 1,
  issue_number: 1,
};

test('sanitizePdfText normalizes smart punctuation and removes unsupported glyphs', () => {
  assert.equal(sanitizePdfText('“Justice” — Equity · 2026'), '"Justice" - Equity | 2026');
  assert.equal(sanitizePdfText('Kunal’s Paper…'), "Kunal's Paper...");
  assert.equal(sanitizePdfText('₹399 fee'), '399 fee');
});

test('buildCertificateFileName generates clean PDF filename from tracking_id', () => {
  assert.equal(
    buildCertificateFileName({ tracking_id: 'AILR-2026-0001', slug: 'fallback' }),
    'Aequivara-Certificate-AILR-2026-0001.pdf'
  );
  assert.equal(
    buildCertificateFileName({ tracking_id: 'x7Kp 9Q/2m', slug: 'fallback' }),
    'Aequivara-Certificate-x7Kp-9Q-2m.pdf'
  );
});

test('formatCertificateDate formats ISO dates and falls back cleanly', () => {
  assert.ok(formatCertificateDate('2026-12-18T10:00:00.000Z').includes('2026'));
  assert.equal(formatCertificateDate(null), '2026');
});

test('generateCertificatePdfBytes produces a valid A4 landscape PDF with no ISSN', async () => {
  const bytes = await generateCertificatePdfBytes(samplePaper);
  const header = new TextDecoder().decode(bytes.slice(0, 5));
  assert.equal(header, '%PDF-');
  assert.ok(bytes.byteLength > 2000, `Expected substantial PDF output, got ${bytes.byteLength} bytes`);

  const loaded = await PDFDocument.load(bytes);
  assert.equal(loaded.getPageCount(), 1);
  const { width, height } = loaded.getPage(0).getSize();
  assert.ok(width > height, `Expected landscape page, got ${width}x${height}`);

  // Confirm raw uncompressed metadata / streams contain no ISSN label
  const latin1 = new TextDecoder('latin1').decode(bytes);
  assert.equal(/ISSN/i.test(latin1), false, 'Certificate PDF must not contain ISSN');
});
