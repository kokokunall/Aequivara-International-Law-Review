import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import {
  generateManuscriptPdfBytes,
  type AcademicPdfInput,
} from '../src/lib/academicPdf';
import { BRAND, CONTENT_TYPE_LABELS, type ContentType } from '../src/lib/constants';
import { generateAcademicCitations } from '../src/lib/workflow';
import { db, UPLOADS_DIR } from './db';

const NAVY = rgb(11 / 255, 25 / 255, 44 / 255);
const GOLD = rgb(184 / 255, 146 / 255, 66 / 255);
const CHARCOAL = rgb(28 / 255, 34 / 255, 44 / 255);
const MUTED = rgb(91 / 255, 102 / 255, 118 / 255);
const IVORY = rgb(250 / 255, 248 / 255, 243 / 255);
const RULE = rgb(220 / 255, 212 / 255, 198 / 255);

export interface FormattedPdfInput {
  trackingId: string;
  slug: string;
  title: string;
  authorName: string;
  authorAffiliation: string;
  authorBio: string;
  coAuthors: string[];
  contentType: ContentType;
  category: string;
  abstract: string;
  keywords: string;
  bodyText: string;
  originalFileName?: string;
  volume?: number;
  issueNumber?: number;
  publishedAt?: string | null;
  editorialEmail: string;
  baseUrl: string;
  existingPdfBytes?: Uint8Array | null;
}

function sanitizePdfText(text: string): string {
  // Standard PDF WinAnsi fonts cannot encode certain Unicode punctuation/symbols directly
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022|\u00B7/g, ' - ')
    .replace(/\u20B9/g, 'INR ')
    .replace(/\u00A0/g, ' ')
    .replace(/\t/g, ' ')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA1-\xFF]/g, '');
}

function sanitizePdfLine(text: string): string {
  return sanitizePdfText(text)
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function breakOversizedToken(token: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  if (font.widthOfTextAtSize(token, fontSize) <= maxWidth) return [token];
  const chunks: string[] = [];
  let current = '';
  for (const ch of token) {
    const candidate = current + ch;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth || !current) {
      current = candidate;
    } else {
      chunks.push(current);
      current = ch;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function wrapText(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const clean = sanitizePdfText(text).replace(/\r/g, '');
  const paragraphs = clean.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }
    const rawWords = trimmed.split(/\s+/);
    const words = rawWords.flatMap((w) => breakOversizedToken(w, font, fontSize, maxWidth));
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawJournalHeaderFooter(
  page: PDFPage,
  sans: PDFFont,
  italicSerif: PDFFont,
  headerLeft: string,
  headerRight: string,
  pageNumber: number,
  totalPages: number,
  maskMargins = false
): void {
  const { width, height } = page.getSize();
  const margin = 52;

  if (maskMargins) {
    page.drawRectangle({
      x: 0,
      y: height - 42,
      width,
      height: 42,
      color: rgb(1, 1, 1),
    });
    page.drawRectangle({
      x: 0,
      y: 0,
      width,
      height: 44,
      color: rgb(1, 1, 1),
    });
  }

  // Running Header
  const safeLeft = sanitizePdfLine(headerLeft);
  const safeRight = sanitizePdfLine(headerRight);
  page.drawText(safeLeft, {
    x: margin,
    y: height - 28,
    size: 8,
    font: sans,
    color: MUTED,
  });
  const rightW = sans.widthOfTextAtSize(safeRight, 8);
  page.drawText(safeRight, {
    x: Math.max(margin, width - margin - rightW),
    y: height - 28,
    size: 8,
    font: sans,
    color: MUTED,
  });
  page.drawLine({
    start: { x: margin, y: height - 35 },
    end: { x: width - margin, y: height - 35 },
    thickness: 0.6,
    color: GOLD,
  });

  // Running Footer
  page.drawLine({
    start: { x: margin, y: 40 },
    end: { x: width - margin, y: 40 },
    thickness: 0.5,
    color: RULE,
  });
  page.drawText(
    sanitizePdfLine(`${BRAND.fullName} (${BRAND.abbreviation}) | ${BRAND.publisher} | ${BRAND.tagline}`),
    {
      x: margin,
      y: 25,
      size: 7.5,
      font: italicSerif,
      color: MUTED,
    }
  );
  const pgLabel = `Page ${pageNumber} of ${totalPages}`;
  const pgW = sans.widthOfTextAtSize(pgLabel, 8);
  page.drawText(pgLabel, {
    x: width - margin - pgW,
    y: 25,
    size: 8,
    font: sans,
    color: NAVY,
  });
}

export async function buildFormattedJournalPdf(input: FormattedPdfInput): Promise<Uint8Array> {
  // For written manuscripts (no uploaded PDF bytes to wrap), use the shared
  // professional A4 academic PDF engine so Free, Paid, and server downloads match 100%.
  if ((!input.existingPdfBytes || input.existingPdfBytes.length === 0) && input.bodyText.trim()) {
    const result = await generateManuscriptPdfBytes({
      trackingId: input.trackingId,
      slug: input.slug,
      title: input.title,
      authorName: input.authorName,
      authorAffiliation: input.authorAffiliation,
      authorBio: input.authorBio,
      coAuthors: input.coAuthors,
      contentType: input.contentType,
      category: input.category,
      abstract: input.abstract,
      keywords: input.keywords,
      manuscriptContent: input.bodyText,
      volume: input.volume,
      issueNumber: input.issueNumber,
      publishedAt: input.publishedAt,
      editorialEmail: input.editorialEmail,
      baseUrl: input.baseUrl,
    });
    return result.bytes;
  }

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(sanitizePdfLine(`${input.title} — ${BRAND.fullName}`));
  pdfDoc.setAuthor(sanitizePdfLine([input.authorName, ...input.coAuthors].join(', ')));
  pdfDoc.setSubject(sanitizePdfLine(`${input.category} — ${BRAND.fullName} (${BRAND.abbreviation})`));
  pdfDoc.setCreator(sanitizePdfLine(`${BRAND.fullName} (${BRAND.publisher})`));

  const serif = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const serifBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const serifItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
  const sans = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const sansBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const PAGE_W = 595.28; // A4 width
  const PAGE_H = 841.89; // A4 height
  const MARGIN = 52;
  const CONTENT_W = PAGE_W - MARGIN * 2;
  const SAFE_BOTTOM_Y = 74;

  const pubYear = input.publishedAt ? new Date(input.publishedAt).getFullYear() : 2026;
  const pubDateFormatted = input.publishedAt ? input.publishedAt.slice(0, 10) : '2026';
  const volLabel =
    input.volume && input.issueNumber
      ? `Volume ${input.volume}, Issue ${input.issueNumber}`
      : 'Online Academic Publication';
  const paperUrl = `${input.baseUrl.replace(/\/+$/, '')}/research/${encodeURIComponent(input.slug)}`;
  const citations = generateAcademicCitations({
    authorName: input.authorName,
    coAuthors: input.coAuthors,
    title: input.title,
    volume: input.volume,
    issueNumber: input.issueNumber,
    year: pubYear,
    contentType: input.contentType,
    url: paperUrl,
  });

  // PAGE 1: Formal Academic Journal Cover & Bibliographic Masthead Page
  const cover = pdfDoc.addPage([PAGE_W, PAGE_H]);

  // Deep Midnight Navy Masthead Banner
  cover.drawRectangle({
    x: 0,
    y: PAGE_H - 122,
    width: PAGE_W,
    height: 122,
    color: NAVY,
  });
  cover.drawRectangle({
    x: 0,
    y: PAGE_H - 125,
    width: PAGE_W,
    height: 3,
    color: GOLD,
  });

  // Monogram Emblem Box inside Banner
  cover.drawRectangle({
    x: MARGIN,
    y: PAGE_H - 94,
    width: 46,
    height: 46,
    borderColor: GOLD,
    borderWidth: 1.2,
    color: NAVY,
  });
  cover.drawText(BRAND.abbreviation, {
    x: MARGIN + 7,
    y: PAGE_H - 76,
    size: 13.5,
    font: serifBold,
    color: IVORY,
  });

  cover.drawText(sanitizePdfLine(BRAND.publisher.toUpperCase()), {
    x: MARGIN + 60,
    y: PAGE_H - 54,
    size: 8.5,
    font: sansBold,
    color: GOLD,
  });
  cover.drawText(sanitizePdfLine(`${BRAND.fullName.toUpperCase()} (${BRAND.abbreviation})`), {
    x: MARGIN + 60,
    y: PAGE_H - 75,
    size: 18,
    font: serifBold,
    color: IVORY,
  });
  cover.drawText(sanitizePdfLine(`"${BRAND.tagline}"  |  ${BRAND.category}`), {
    x: MARGIN + 60,
    y: PAGE_H - 92,
    size: 9.5,
    font: serifItalic,
    color: rgb(232 / 255, 217 / 255, 181 / 255),
  });

  // Issue & Metadata Bar
  let y = PAGE_H - 150;
  cover.drawText(
    sanitizePdfLine(
      `${volLabel}  |  ${CONTENT_TYPE_LABELS[input.contentType].toUpperCase()}  |  ${input.category.toUpperCase()}`
    ),
    {
      x: MARGIN,
      y,
      size: 8.5,
      font: sansBold,
      color: GOLD,
    }
  );
  y -= 16;
  cover.drawText(
    sanitizePdfLine(
      `Tracking ID: ${input.trackingId}   |   Published: ${pubDateFormatted}   |   ISSN: ${BRAND.issn}`
    ),
    {
      x: MARGIN,
      y,
      size: 8.5,
      font: sans,
      color: MUTED,
    }
  );
  y -= 12;
  cover.drawLine({
    start: { x: MARGIN, y },
    end: { x: PAGE_W - MARGIN, y },
    thickness: 0.8,
    color: RULE,
  });

  // Paper Title
  y -= 28;
  const titleLines = wrapText(input.title, serifBold, 20, CONTENT_W);
  for (const line of titleLines) {
    if (y < SAFE_BOTTOM_Y + 140) break;
    cover.drawText(line, { x: MARGIN, y, size: 20, font: serifBold, color: NAVY });
    y -= 24;
  }

  // Authors & Affiliation (wrapped cleanly)
  y -= 4;
  const authorDisplay = [input.authorName, ...input.coAuthors.filter(Boolean)].join(', ');
  const authorLines = wrapText(`By ${authorDisplay}`, serifBold, 11.5, CONTENT_W);
  for (const line of authorLines) {
    cover.drawText(line, {
      x: MARGIN,
      y,
      size: 11.5,
      font: serifBold,
      color: CHARCOAL,
    });
    y -= 15;
  }
  if (input.authorAffiliation) {
    const affLines = wrapText(input.authorAffiliation, serifItalic, 10, CONTENT_W);
    for (const line of affLines) {
      cover.drawText(line, { x: MARGIN, y, size: 10, font: serifItalic, color: MUTED });
      y -= 13.5;
    }
  }

  // Compute remaining vertical budget before colophon so nothing overlaps
  const bluebookLines = wrapText(`Bluebook: ${citations.bluebook}`, serif, 8.8, CONTENT_W);
  const oscolaLines = wrapText(`OSCOLA: ${citations.oscola}`, serif, 8.8, CONTENT_W);
  const citeHeight = 36 + (bluebookLines.length + oscolaLines.length) * 12;
  const bioLinesAll = input.authorBio ? wrapText(input.authorBio, serif, 9.2, CONTENT_W) : [];
  const bioDisplayLines = bioLinesAll.slice(0, 4);
  const bioHeight = bioDisplayLines.length > 0 ? 34 + bioDisplayLines.length * 12.5 : 0;
  const kwLines = input.keywords ? wrapText(`Keywords: ${input.keywords}`, sans, 9, CONTENT_W) : [];
  const kwHeight = kwLines.length > 0 ? kwLines.length * 12.5 + 10 : 0;

  // Abstract Panel sized cleanly within remaining space on Page 1
  y -= 10;
  const maxAbsSpace = Math.max(78, y - SAFE_BOTTOM_Y - kwHeight - 28);
  const abstractLines = wrapText(input.abstract, serif, 10, CONTENT_W - 24);
  const idealAbsHeight = Math.max(66, abstractLines.length * 13.8 + 32);
  const absBoxHeight = Math.min(205, maxAbsSpace, idealAbsHeight);

  cover.drawRectangle({
    x: MARGIN,
    y: y - absBoxHeight,
    width: CONTENT_W,
    height: absBoxHeight,
    color: IVORY,
    borderColor: RULE,
    borderWidth: 0.8,
  });
  cover.drawText('ABSTRACT', {
    x: MARGIN + 12,
    y: y - 18,
    size: 8.5,
    font: sansBold,
    color: NAVY,
  });
  let ay = y - 33;
  for (const line of abstractLines) {
    if (ay < y - absBoxHeight + 10) break;
    cover.drawText(line, { x: MARGIN + 12, y: ay, size: 10, font: serif, color: CHARCOAL });
    ay -= 13.8;
  }
  y = y - absBoxHeight - 14;

  // Keywords
  if (kwLines.length > 0) {
    for (const line of kwLines) {
      if (y < SAFE_BOTTOM_Y) break;
      cover.drawText(line, { x: MARGIN, y, size: 9, font: sans, color: CHARCOAL });
      y -= 12.5;
    }
    y -= 6;
  }

  // Place Author Bio and Citations on Page 1 ONLY if they fit cleanly above SAFE_BOTTOM_Y;
  // otherwise move overflowing sections cleanly onto a continuation metadata page so there is zero overlap!
  let activePage: PDFPage = cover;
  const ensureSpace = (neededHeight: number) => {
    if (y - neededHeight < SAFE_BOTTOM_Y) {
      activePage = pdfDoc.addPage([PAGE_W, PAGE_H]);
      y = PAGE_H - 68;
    }
  };

  if (bioDisplayLines.length > 0) {
    ensureSpace(bioHeight);
    activePage.drawLine({
      start: { x: MARGIN, y },
      end: { x: PAGE_W - MARGIN, y },
      thickness: 0.6,
      color: RULE,
    });
    y -= 15;
    activePage.drawText('ABOUT THE AUTHOR', { x: MARGIN, y, size: 8.5, font: sansBold, color: NAVY });
    y -= 13;
    for (const line of bioDisplayLines) {
      activePage.drawText(line, { x: MARGIN, y, size: 9.2, font: serif, color: CHARCOAL });
      y -= 12.5;
    }
    y -= 8;
  }

  ensureSpace(citeHeight);
  activePage.drawLine({
    start: { x: MARGIN, y },
    end: { x: PAGE_W - MARGIN, y },
    thickness: 0.8,
    color: GOLD,
  });
  y -= 15;
  activePage.drawText('RECOMMENDED ACADEMIC CITATION', {
    x: MARGIN,
    y,
    size: 8.5,
    font: sansBold,
    color: NAVY,
  });
  y -= 13;
  for (const line of bluebookLines) {
    activePage.drawText(line, { x: MARGIN, y, size: 8.8, font: serif, color: CHARCOAL });
    y -= 12;
  }
  y -= 3;
  for (const line of oscolaLines) {
    activePage.drawText(line, { x: MARGIN, y, size: 8.8, font: serif, color: CHARCOAL });
    y -= 12;
  }

  // Cover Publication Colophon (pinned safely below SAFE_BOTTOM_Y at y=50)
  cover.drawText(
    sanitizePdfLine(
      `Published by ${BRAND.publisher} | Founder & Publisher: ${BRAND.founder} | Editorial Office: ${input.editorialEmail}`
    ),
    {
      x: MARGIN,
      y: 50,
      size: 8,
      font: sans,
      color: MUTED,
    }
  );

  // APPEND ACTUAL UPLOADED PDF PAGES (if uploaded!) OR TYPESET BODY TEXT
  let attachedOriginal = false;
  let coverPageCount = pdfDoc.getPageCount();
  if (input.existingPdfBytes && input.existingPdfBytes.length > 0) {
    try {
      const uploadedDoc = await PDFDocument.load(input.existingPdfBytes, {
        ignoreEncryption: true,
      });
      const indices = uploadedDoc.getPageIndices();
      const copiedPages = await pdfDoc.copyPages(uploadedDoc, indices);
      for (const p of copiedPages) {
        pdfDoc.addPage(p);
      }
      attachedOriginal = true;
    } catch {
      attachedOriginal = false;
    }
  }

  if (!attachedOriginal) {
    const textToTypeset = input.bodyText.trim()
      ? input.bodyText
      : input.originalFileName
        ? `The complete manuscript for this publication (${input.originalFileName}) was submitted as a word-processing document and is available for direct download on the publication page.`
        : '';

    if (textToTypeset) {
      let page = pdfDoc.addPage([PAGE_W, PAGE_H]);
      let py = PAGE_H - 68;
      const bodyLines = wrapText(textToTypeset, serif, 11.2, CONTENT_W);
      for (const line of bodyLines) {
        if (py < 68) {
          page = pdfDoc.addPage([PAGE_W, PAGE_H]);
          py = PAGE_H - 68;
        }
        if (!line) {
          py -= 10;
          continue;
        }
        const isSectionHeading = /^[IVXLC]+\.\s+/.test(line) || /^\d+\.\s+/.test(line);
        page.drawText(line, {
          x: MARGIN,
          y: py,
          size: isSectionHeading ? 12.5 : 11.2,
          font: isSectionHeading ? serifBold : serif,
          color: isSectionHeading ? NAVY : CHARCOAL,
        });
        py -= isSectionHeading ? 20 : 16.5;
      }
    }
  }

  // Stamp consistent academic running headers & page numbers across all pages
  const allPages = pdfDoc.getPages();
  const totalPages = allPages.length;
  for (let idx = 0; idx < totalPages; idx++) {
    const p = allPages[idx];
    if (idx === 0) {
      // Page 1 already has full masthead banner; only add bottom pagination
      const pgLabel = `Page 1 of ${totalPages}`;
      const pgW = sans.widthOfTextAtSize(pgLabel, 8);
      p.drawText(pgLabel, {
        x: p.getSize().width - MARGIN - pgW,
        y: 25,
        size: 8,
        font: sans,
        color: NAVY,
      });
    } else {
      const isAttachedOriginalPage = attachedOriginal && idx >= coverPageCount;
      drawJournalHeaderFooter(
        p,
        sans,
        serifItalic,
        `${BRAND.fullName} (${BRAND.abbreviation}) | ${volLabel}`,
        `${input.trackingId} | ${input.category}`,
        idx + 1,
        totalPages,
        isAttachedOriginalPage
      );
    }
  }

  return pdfDoc.save();
}

const MAX_GENERATED_PDF_BYTES = 15 * 1024 * 1024;

function sanitizeSafeToken(raw: string, maxLen = 80): string {
  return String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, maxLen);
}

export interface StoredGeneratedPdfRecord {
  manuscript_id: string;
  slug: string;
  content_hash: string;
  file_id: string;
  page_count: number;
  publication_tier: string;
  updated_at: string;
  stored_name: string;
  original_name: string;
  size_bytes: number;
}

export function getGeneratedManuscriptPdf(idOrSlug: string): {
  record: StoredGeneratedPdfRecord;
  resolvedPath: string;
} | null {
  const clean = String(idOrSlug || '').trim();
  if (!clean) return null;
  const record = db
    .prepare(
      `SELECT g.manuscript_id, g.slug, g.content_hash, g.file_id, g.page_count,
              g.publication_tier, g.updated_at, f.stored_name, f.original_name, f.size_bytes
       FROM generated_manuscript_pdfs g
       JOIN uploaded_files f ON f.id = g.file_id
       WHERE g.manuscript_id = ? OR g.slug = ?
       LIMIT 1`
    )
    .get(clean, clean) as StoredGeneratedPdfRecord | undefined;

  if (!record) return null;
  const resolvedPath = path.resolve(UPLOADS_DIR, record.stored_name);
  if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
    return null;
  }
  return { record, resolvedPath };
}

export function persistGeneratedManuscriptPdf(params: {
  manuscriptId: string;
  slug: string;
  pdfBytes: Uint8Array;
  contentHash: string;
  pageCount: number;
  publicationTier?: string;
}): {
  fileId: string;
  pdfUrl: string;
  contentHash: string;
  pageCount: number;
  sizeBytes: number;
} {
  const safeId = sanitizeSafeToken(params.manuscriptId, 96);
  const safeHash = sanitizeSafeToken(params.contentHash, 32);
  if (!safeId || !safeHash) {
    throw new Error('Invalid manuscript identifier for PDF persistence.');
  }
  if (params.pdfBytes.length < 100 || params.pdfBytes.length > MAX_GENERATED_PDF_BYTES) {
    throw new Error('Generated PDF size is outside allowed bounds.');
  }
  const header = Buffer.from(params.pdfBytes.subarray(0, 5)).toString('ascii');
  if (header !== '%PDF-') {
    throw new Error('Generated artifact is not a valid PDF document.');
  }

  const storedName = `pdf-${safeId}-${safeHash}.pdf`;
  const resolvedPath = path.resolve(UPLOADS_DIR, storedName);
  if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid PDF storage path.');
  }

  const existing = db
    .prepare(
      `SELECT g.file_id, f.stored_name
       FROM generated_manuscript_pdfs g
       LEFT JOIN uploaded_files f ON f.id = g.file_id
       WHERE g.manuscript_id = ?`
    )
    .get(params.manuscriptId) as { file_id: string; stored_name?: string } | undefined;

  fs.writeFileSync(resolvedPath, Buffer.from(params.pdfBytes));

  const fileId = crypto.randomUUID();
  const originalName = `AILR-${safeId.slice(0, 48)}.pdf`;
  const sizeBytes = params.pdfBytes.length;
  const tier = params.publicationTier === 'paid_visibility' ? 'paid_visibility' : 'free_website';

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO uploaded_files (id, stored_name, original_name, mime_type, size_bytes, owner_user_id, visibility)
       VALUES (?, ?, ?, 'application/pdf', ?, NULL, 'public_paper')
       ON CONFLICT(stored_name) DO UPDATE SET
         id = excluded.id,
         original_name = excluded.original_name,
         size_bytes = excluded.size_bytes,
         visibility = 'public_paper'`
    ).run(fileId, storedName, originalName, sizeBytes);

    const row = db
      .prepare('SELECT id FROM uploaded_files WHERE stored_name = ? LIMIT 1')
      .get(storedName) as { id: string };

    db.prepare(
      `INSERT INTO generated_manuscript_pdfs (manuscript_id, slug, content_hash, file_id, page_count, publication_tier, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(manuscript_id) DO UPDATE SET
         slug = excluded.slug,
         content_hash = excluded.content_hash,
         file_id = excluded.file_id,
         page_count = excluded.page_count,
         publication_tier = excluded.publication_tier,
         updated_at = datetime('now')`
    ).run(params.manuscriptId, params.slug || '', safeHash, row.id, Math.max(1, params.pageCount), tier);

    return row.id;
  });

  const savedFileId = tx();

  // Safely clean up superseded older generated PDF file (strictly confined to UPLOADS_DIR & pdf- prefix)
  if (
    existing?.stored_name &&
    existing.stored_name !== storedName &&
    existing.stored_name.startsWith('pdf-') &&
    existing.stored_name.endsWith('.pdf')
  ) {
    const oldPath = path.resolve(UPLOADS_DIR, existing.stored_name);
    if (oldPath.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(oldPath)) {
      try {
        fs.unlinkSync(oldPath);
      } catch {
        // Non-fatal cleanup error
      }
    }
    try {
      db.prepare('DELETE FROM uploaded_files WHERE id = ? AND stored_name = ?').run(
        existing.file_id,
        existing.stored_name
      );
    } catch {
      // Non-fatal cleanup error
    }
  }

  return {
    fileId: savedFileId,
    pdfUrl: `/api/public/manuscripts/${encodeURIComponent(params.manuscriptId)}/pdf`,
    contentHash: safeHash,
    pageCount: Math.max(1, params.pageCount),
    sizeBytes,
  };
}

export async function generateAndPersistManuscriptPdf(input: AcademicPdfInput & { manuscriptId: string }) {
  const generated = await generateManuscriptPdfBytes(input);
  const persisted = persistGeneratedManuscriptPdf({
    manuscriptId: input.manuscriptId,
    slug: input.slug,
    pdfBytes: generated.bytes,
    contentHash: generated.contentHash,
    pageCount: generated.pageCount,
    publicationTier: input.publicationTier,
  });
  return {
    ...persisted,
    linkCount: generated.linkCount,
    footnoteCount: generated.footnoteCount,
  };
}

