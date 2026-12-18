import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from 'pdf-lib';
import type { PaperSummary } from './api';
import { BRAND } from './constants';

const NAVY = rgb(11 / 255, 25 / 255, 44 / 255); // #0B192C
const NAVY_DEEP = rgb(7 / 255, 17 / 255, 31 / 255); // #07111F
const GOLD = rgb(200 / 255, 164 / 255, 93 / 255); // #C8A45D
const GOLD_DEEP = rgb(156 / 255, 121 / 255, 50 / 255); // #9C7932
const IVORY = rgb(250 / 255, 248 / 255, 243 / 255); // #FAF8F3
const RULE_SOFT = rgb(229 / 255, 223 / 255, 211 / 255); // #E5DFD3
const INK_BODY = rgb(51 / 255, 61 / 255, 75 / 255); // #333D4B
const INK_MUTED = rgb(91 / 255, 102 / 255, 118 / 255); // #5B6676
const WHITE = rgb(1, 1, 1);

/**
 * Normalizes typography and strips characters outside WinAnsi so standard
 * PDF fonts never throw encoding errors for international titles or names.
 */
export function sanitizePdfText(input: string | undefined | null): string {
  if (!input) return '';
  return String(input)
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2013\u2014\u2015]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/\u00B7/g, '|')
    .replace(/[^\x20-\x7E\xA1-\xFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatCertificateDate(dateInput?: string | null): string {
  if (!dateInput) return '2026';
  const parsed = new Date(dateInput);
  if (Number.isNaN(parsed.getTime())) return sanitizePdfText(dateInput) || '2026';
  return sanitizePdfText(
    parsed.toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  );
}

export function buildCertificateFileName(paper: Pick<PaperSummary, 'tracking_id' | 'slug'>): string {
  const raw = sanitizePdfText(paper.tracking_id || paper.slug || 'publication');
  const slug = raw.replace(/[^A-Za-z0-9-_]+/g, '-').replace(/^-+|-+$/g, '') || 'publication';
  return `Aequivara-Certificate-${slug}.pdf`;
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function drawCenteredText(
  page: PDFPage,
  text: string,
  cx: number,
  y: number,
  font: PDFFont,
  size: number,
  color: ReturnType<typeof rgb>
) {
  const safe = sanitizePdfText(text);
  if (!safe) return;
  const w = font.widthOfTextAtSize(safe, size);
  page.drawText(safe, { x: cx - w / 2, y, font, size, color });
}

function drawTrackedCenteredText(
  page: PDFPage,
  text: string,
  cx: number,
  y: number,
  font: PDFFont,
  size: number,
  tracking: number,
  color: ReturnType<typeof rgb>
) {
  const safe = sanitizePdfText(text);
  if (!safe) return;
  const chars = Array.from(safe);
  let total = 0;
  for (let i = 0; i < chars.length; i += 1) {
    total += font.widthOfTextAtSize(chars[i], size);
    if (i < chars.length - 1) total += tracking;
  }
  let x = cx - total / 2;
  for (const ch of chars) {
    page.drawText(ch, { x, y, font, size, color });
    x += font.widthOfTextAtSize(ch, size) + tracking;
  }
}

function drawCornerBracket(
  page: PDFPage,
  x: number,
  y: number,
  dx: number,
  dy: number,
  arm: number
) {
  page.drawLine({
    start: { x, y },
    end: { x: x + dx * arm, y },
    thickness: 1.8,
    color: GOLD_DEEP,
  });
  page.drawLine({
    start: { x, y },
    end: { x, y: y + dy * arm },
    thickness: 1.8,
    color: GOLD_DEEP,
  });
  page.drawRectangle({
    x: x + (dx > 0 ? 3 : -6),
    y: y + (dy > 0 ? 3 : -6),
    width: 3,
    height: 3,
    color: GOLD,
  });
}

function drawAequivaraCrest(page: PDFPage, cx: number, cy: number, size: number) {
  const half = size / 2;
  // Outer navy rounded square badge approximated with crisp solid rect
  page.drawRectangle({
    x: cx - half,
    y: cy - half,
    width: size,
    height: size,
    color: NAVY_DEEP,
    borderColor: GOLD,
    borderWidth: 1.4,
  });
  // Inner hairline frame
  page.drawRectangle({
    x: cx - half + 3.5,
    y: cy - half + 3.5,
    width: size - 7,
    height: size - 7,
    borderColor: GOLD,
    borderWidth: 0.65,
    opacity: 0.75,
  });

  // Minimalist balanced Scales of Justice above monogram
  const scaleY = cy + half * 0.42;
  page.drawLine({
    start: { x: cx, y: cy + half * 0.68 },
    end: { x: cx, y: cy + half * 0.22 },
    thickness: 0.9,
    color: GOLD,
  });
  page.drawLine({
    start: { x: cx - half * 0.46, y: scaleY },
    end: { x: cx + half * 0.46, y: scaleY },
    thickness: 0.95,
    color: GOLD,
  });
  page.drawCircle({
    x: cx,
    y: cy + half * 0.68,
    size: 1.4,
    color: GOLD,
  });
  // Scale pans
  for (const dir of [-1, 1]) {
    const px = cx + dir * half * 0.46;
    page.drawLine({
      start: { x: px, y: scaleY },
      end: { x: px - 3.6, y: scaleY - 6.5 },
      thickness: 0.6,
      color: GOLD,
    });
    page.drawLine({
      start: { x: px, y: scaleY },
      end: { x: px + 3.6, y: scaleY - 6.5 },
      thickness: 0.6,
      color: GOLD,
    });
    page.drawLine({
      start: { x: px - 4.2, y: scaleY - 6.5 },
      end: { x: px + 4.2, y: scaleY - 6.5 },
      thickness: 1.0,
      color: GOLD,
    });
  }

  // Serif Monogram A
  const apexY = cy + half * 0.16;
  const baseY = cy - half * 0.52;
  page.drawLine({
    start: { x: cx - half * 0.42, y: baseY },
    end: { x: cx, y: apexY },
    thickness: 2.1,
    color: IVORY,
  });
  page.drawLine({
    start: { x: cx + half * 0.42, y: baseY },
    end: { x: cx, y: apexY },
    thickness: 2.1,
    color: IVORY,
  });
  page.drawLine({
    start: { x: cx - half * 0.25, y: baseY + half * 0.26 },
    end: { x: cx + half * 0.25, y: baseY + half * 0.26 },
    thickness: 1.4,
    color: GOLD,
  });
  // Pedestal rule
  page.drawLine({
    start: { x: cx - half * 0.56, y: baseY - 3.8 },
    end: { x: cx + half * 0.56, y: baseY - 3.8 },
    thickness: 0.9,
    color: GOLD,
  });
}

function drawEditorialSeal(
  page: PDFPage,
  cx: number,
  cy: number,
  serifBold: PDFFont,
  sansBold: PDFFont
) {
  page.drawCircle({ x: cx, y: cy, size: 34, color: IVORY, borderColor: GOLD_DEEP, borderWidth: 1.5 });
  page.drawCircle({ x: cx, y: cy, size: 29, borderColor: GOLD, borderWidth: 0.8 });
  page.drawCircle({ x: cx, y: cy, size: 21, color: NAVY });
  drawCenteredText(page, 'AILR', cx, cy - 4, serifBold, 11, GOLD);
  drawTrackedCenteredText(page, 'OFFICIAL', cx, cy + 22.8, sansBold, 4.3, 0.9, NAVY);
  drawTrackedCenteredText(page, 'SEAL', cx, cy - 26.8, sansBold, 4.3, 1.1, NAVY);
}

/**
 * Generates an archival A4 Landscape PDF Certificate of Publication.
 * Intentionally omits ISSN so certificates remain clean and accurate.
 */
export async function generateCertificatePdfBytes(paper: PaperSummary): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`Certificate of Publication — ${sanitizePdfText(paper.title)}`);
  pdfDoc.setAuthor(BRAND.fullName);
  pdfDoc.setSubject(`Official Publication Certificate (${sanitizePdfText(paper.tracking_id)})`);
  pdfDoc.setCreator(BRAND.fullName);

  // A4 Landscape (points)
  const W = 841.89;
  const H = 595.28;
  const cx = W / 2;
  const page = pdfDoc.addPage([W, H]);

  const serifBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const serifItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
  const serifRegular = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const sansBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const sansRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  // Subtle archival ivory page mat & crisp white inner sheet
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: IVORY });
  page.drawRectangle({
    x: 22,
    y: 22,
    width: W - 44,
    height: H - 44,
    color: WHITE,
    borderColor: NAVY,
    borderWidth: 2.8,
  });
  page.drawRectangle({
    x: 29,
    y: 29,
    width: W - 58,
    height: H - 58,
    borderColor: NAVY,
    borderWidth: 0.6,
    opacity: 0.55,
  });
  page.drawRectangle({
    x: 35,
    y: 35,
    width: W - 70,
    height: H - 70,
    borderColor: GOLD,
    borderWidth: 1.2,
  });

  // Architectural corner brackets
  drawCornerBracket(page, 43, 43, 1, 1, 16);
  drawCornerBracket(page, W - 43, 43, -1, 1, 16);
  drawCornerBracket(page, 43, H - 43, 1, -1, 16);
  drawCornerBracket(page, W - 43, H - 43, -1, -1, 16);

  // Top crest & masthead
  drawAequivaraCrest(page, cx, 502, 46);
  drawTrackedCenteredText(
    page,
    BRAND.publisher.toUpperCase(),
    cx,
    460,
    sansBold,
    8,
    2.4,
    GOLD_DEEP
  );
  drawTrackedCenteredText(
    page,
    BRAND.fullName.toUpperCase(),
    cx,
    430,
    serifBold,
    22,
    1.5,
    NAVY
  );
  drawCenteredText(
    page,
    `"${BRAND.tagline}"`,
    cx,
    409,
    serifItalic,
    10.5,
    INK_MUTED
  );

  // Ornamental divider framing "CERTIFICATE OF PUBLICATION"
  const headingText = 'CERTIFICATE OF PUBLICATION';
  drawTrackedCenteredText(page, headingText, cx, 370, serifBold, 15.5, 2.2, NAVY);
  page.drawLine({ start: { x: 112, y: 375 }, end: { x: 256, y: 375 }, thickness: 0.9, color: GOLD });
  page.drawLine({ start: { x: W - 256, y: 375 }, end: { x: W - 112, y: 375 }, thickness: 0.9, color: GOLD });
  page.drawRectangle({ x: 256, y: 373, width: 4, height: 4, color: GOLD_DEEP });
  page.drawRectangle({ x: W - 260, y: 373, width: 4, height: 4, color: GOLD_DEEP });

  // Citation & certification prose
  drawCenteredText(
    page,
    'This is to certify that the scholarly contribution titled',
    cx,
    338,
    sansRegular,
    10.5,
    INK_BODY
  );

  const safeTitle = `"${sanitizePdfText(paper.title)}"`;
  const titleFontSize = safeTitle.length > 105 ? 15 : safeTitle.length > 70 ? 17.5 : 20;
  const titleLines = wrapText(safeTitle, serifBold, titleFontSize, 620).slice(0, 3);
  const titleLineHeight = titleFontSize * 1.28;
  let cursorY = 307;
  for (const line of titleLines) {
    drawCenteredText(page, line, cx, cursorY, serifBold, titleFontSize, NAVY);
    cursorY -= titleLineHeight;
  }

  const authors = [paper.author_name, ...(paper.co_authors || [])]
    .map((a) => sanitizePdfText(a))
    .filter(Boolean)
    .join(', ');
  const affiliation = sanitizePdfText(paper.author_affiliation);
  const volIssueText =
    paper.volume && paper.issue_number
      ? `Volume ${paper.volume}, Issue ${paper.issue_number}`
      : paper.volume
        ? `Volume ${paper.volume}`
        : '';
  const bodySentence =
    `authored by ${authors || 'Author'}${affiliation ? ` (${affiliation})` : ''}, ` +
    `has undergone editorial review and has been formally published in ${BRAND.fullName}` +
    `${volIssueText ? ` (${volIssueText})` : ''}.`;
  const bodyLines = wrapText(bodySentence, serifRegular, 12, 600).slice(0, 3);
  cursorY -= 8;
  for (const line of bodyLines) {
    drawCenteredText(page, line, cx, cursorY, serifRegular, 12, INK_BODY);
    cursorY -= 17.5;
  }

  // Credential bar (NO ISSN anywhere!)
  const stripTop = 198;
  const stripBottom = 146;
  const stripLeft = 96;
  const stripRight = W - 96;
  page.drawRectangle({
    x: stripLeft,
    y: stripBottom,
    width: stripRight - stripLeft,
    height: stripTop - stripBottom,
    color: IVORY,
    borderColor: RULE_SOFT,
    borderWidth: 0.9,
  });
  page.drawLine({
    start: { x: stripLeft, y: stripTop },
    end: { x: stripRight, y: stripTop },
    thickness: 0.9,
    color: GOLD,
  });
  page.drawLine({
    start: { x: stripLeft, y: stripBottom },
    end: { x: stripRight, y: stripBottom },
    thickness: 0.9,
    color: GOLD,
  });

  const colW = (stripRight - stripLeft) / 3;
  const pubDate = formatCertificateDate(paper.published_at);
  const thirdLabel = volIssueText ? 'EDITION' : 'SUBJECT CATEGORY';
  const thirdValue = volIssueText || sanitizePdfText(paper.category) || 'Legal Research';
  const credentials = [
    ['TRACKING ID', sanitizePdfText(paper.tracking_id) || 'Published Record'],
    ['PUBLICATION DATE', pubDate],
    [thirdLabel, thirdValue],
  ] as const;

  credentials.forEach(([label, value], i) => {
    const colCx = stripLeft + colW * i + colW / 2;
    if (i > 0) {
      page.drawLine({
        start: { x: stripLeft + colW * i, y: stripBottom + 10 },
        end: { x: stripLeft + colW * i, y: stripTop - 10 },
        thickness: 0.7,
        color: RULE_SOFT,
      });
    }
    drawTrackedCenteredText(page, label, colCx, stripTop - 19, sansBold, 7.2, 1.3, GOLD_DEEP);
    const valSize = value.length > 26 ? 9 : 10.5;
    drawCenteredText(page, value, colCx, stripBottom + 14, serifBold, valSize, NAVY);
  });

  // Bottom authorization row
  // Left: Signature
  page.drawText(sanitizePdfText(BRAND.founder), {
    x: 96,
    y: 94,
    font: serifItalic,
    size: 21,
    color: NAVY,
  });
  page.drawLine({
    start: { x: 96, y: 88 },
    end: { x: 256, y: 88 },
    thickness: 0.9,
    color: NAVY,
  });
  page.drawText(sanitizePdfText(BRAND.founderTitle), {
    x: 96,
    y: 74,
    font: sansBold,
    size: 8.5,
    color: NAVY,
  });
  page.drawText(sanitizePdfText(BRAND.publisher), {
    x: 96,
    y: 62,
    font: sansRegular,
    size: 7.5,
    color: INK_MUTED,
  });

  // Center: Official Editorial Seal
  drawEditorialSeal(page, cx, 88, serifBold, sansBold);

  // Right: Journal imprint
  const rightX = W - 96;
  const line1 = sanitizePdfText(BRAND.fullName);
  const line2 = sanitizePdfText(BRAND.category);
  const line3 = `Published by ${sanitizePdfText(BRAND.publisher)}`;
  page.drawText(line1, {
    x: rightX - serifBold.widthOfTextAtSize(line1, 10.5),
    y: 94,
    font: serifBold,
    size: 10.5,
    color: NAVY,
  });
  page.drawText(line2, {
    x: rightX - sansRegular.widthOfTextAtSize(line2, 7.5),
    y: 80,
    font: sansRegular,
    size: 7.5,
    color: INK_MUTED,
  });
  page.drawText(line3, {
    x: rightX - sansBold.widthOfTextAtSize(line3, 7.2),
    y: 67,
    font: sansBold,
    size: 7.2,
    color: GOLD_DEEP,
  });

  return pdfDoc.save();
}

export async function downloadCertificatePdf(paper: PaperSummary): Promise<string> {
  const bytes = await generateCertificatePdfBytes(paper);
  const fileName = buildCertificateFileName(paper);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return fileName;
}
