/**
 * Pure TypeScript, DOM-free academic A4 PDF generator built on `pdf-lib`.
 * Runs identically in Node.js (Express server) and in the browser so Free and
 * Paid written manuscripts always produce the exact same typeset A4 PDF with
 * selectable vector text, justified 1.5-spaced Times New Roman body copy,
 * bottom-of-page 10pt footnotes, formatted tables, and clickable hyperlinks.
 */

import {
  PDFArray,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFString,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from 'pdf-lib';
import { BRAND, CONTENT_TYPE_LABELS, type ContentType } from './constants';
import {
  extractDocumentState,
  parseManuscriptNodes,
  sanitizeLinkUrl,
  type ManuscriptNote,
  type RichBlockNode,
  type RichInlineNode,
  type RichListItemNode,
  type RichTableRowNode,
  type TextAlignment,
} from './manuscriptHtml';
import { toRomanLower } from './pagination';
import { generateAcademicCitations } from './workflow';

// Brand & academic ink palette
const NAVY = rgb(11 / 255, 25 / 255, 44 / 255);
const GOLD = rgb(184 / 255, 146 / 255, 66 / 255);
const CHARCOAL = rgb(26 / 255, 32 / 255, 42 / 255);
const MUTED = rgb(88 / 255, 98 / 255, 114 / 255);
const IVORY = rgb(250 / 255, 248 / 255, 243 / 255);
const TABLE_HEAD_BG = rgb(241 / 255, 236 / 255, 224 / 255);
const RULE = rgb(214 / 255, 206 / 255, 192 / 255);
const LINK_BLUE = rgb(24 / 255, 68 / 255, 152 / 255);
const WHITE = rgb(1, 1, 1);

// Standard A4 dimensions (210 × 297 mm) in PDF points (72 pt = 1 inch)
export const A4_PAGE_WIDTH = 595.28;
export const A4_PAGE_HEIGHT = 841.89;
const MARGIN_LEFT = 64;
const MARGIN_RIGHT = 64;
const MARGIN_TOP = 68;
const MARGIN_BOTTOM = 60;
const CONTENT_WIDTH = A4_PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT;

// Academic typography specification
const TITLE_SIZE = 19; // 18-20 pt bold
const H1_SIZE = 14; // 14 pt bold
const H2_SIZE = 12; // 12 pt bold
const H3_SIZE = 12; // 12 pt bold italic
const BODY_SIZE = 12; // 12 pt Times New Roman
const BODY_LEADING = 18; // 1.5 line spacing (12 * 1.5)
const FOOTNOTE_SIZE = 10; // 10 pt
const FOOTNOTE_LEADING = 13.5;
const TABLE_SIZE = 10;
const TABLE_LEADING = 13.5;

export interface AcademicPdfInput {
  manuscriptId?: string;
  trackingId: string;
  slug: string;
  title: string;
  authorName: string;
  authorAffiliation?: string;
  authorBio?: string;
  coAuthors?: string[];
  contentType: ContentType;
  category: string;
  abstract: string;
  keywords?: string;
  manuscriptContent: string;
  volume?: number;
  issueNumber?: number;
  publishedAt?: string | null;
  editorialEmail?: string;
  baseUrl?: string;
  publicationTier?: string;
}

export interface GeneratedAcademicPdfResult {
  bytes: Uint8Array;
  pageCount: number;
  contentHash: string;
  linkCount: number;
  footnoteCount: number;
}

interface FontBundle {
  serif: PDFFont;
  serifBold: PDFFont;
  serifItalic: PDFFont;
  serifBoldItalic: PDFFont;
  sans: PDFFont;
  sansBold: PDFFont;
  mono: PDFFont;
}

interface StyledRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  sup?: boolean;
  sub?: boolean;
  code?: boolean;
  href?: string;
  footnoteId?: string;
  noteType?: 'footnote' | 'endnote';
  isWhitespace?: boolean;
}

interface LaidOutToken {
  text: string;
  font: PDFFont;
  size: number;
  yShift: number;
  width: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  href?: string;
  footnoteId?: string;
  noteType?: 'footnote' | 'endnote';
  isSpace: boolean;
  color: ReturnType<typeof rgb>;
}

interface LaidOutLine {
  tokens: LaidOutToken[];
  width: number;
  isHardBreak: boolean;
  isLastLine: boolean;
  footnoteIds: string[];
}

/**
 * Normalizes text so standard WinAnsi PDF fonts encode every glyph cleanly
 * without losing punctuation, legal symbols, or throwing encoding errors.
 */
export function sanitizeWinAnsiText(input: string): string {
  return (input || '')
    .replace(/\u00A0/g, ' ')
    .replace(/[\u2018\u2019\u201A\u2032]/g, "'")
    .replace(/[\u201C\u201D\u201E\u2033]/g, '"')
    .replace(/[\u2013\u2012]/g, '-')
    .replace(/\u2014/g, '--')
    .replace(/\u2026/g, '...')
    .replace(/\u20B9/g, 'INR ')
    .replace(/\u20AC/g, 'EUR ')
    .replace(/\u2022/g, '-')
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-')
    .replace(/\u2264/g, '<=')
    .replace(/\u2265/g, '>=')
    .replace(/\u2260/g, '!=')
    .replace(/\u00D7/g, 'x')
    .replace(/\t/g, '  ')
    // Keep printable ASCII + Latin-1 characters (includes §, ¶, ©, ®, °, accented chars, etc.)
    .replace(/[^\x0A\x20-\x7E\xA1-\xFF]/g, '');
}

export function sanitizeSingleLine(input: string): string {
  return sanitizeWinAnsiText(input).replace(/[\r\n]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
}

/**
 * Computes a fast deterministic content fingerprint for cache invalidation
 * across both browser and Node.js runtimes.
 */
export function computeManuscriptPdfHash(input: AcademicPdfInput): string {
  const payload = JSON.stringify({
    v: 'ailr-pdf-v1',
    id: input.manuscriptId || input.trackingId,
    title: input.title.trim(),
    authorName: input.authorName.trim(),
    coAuthors: (input.coAuthors || []).map((a) => a.trim()).filter(Boolean),
    affiliation: (input.authorAffiliation || '').trim(),
    bio: (input.authorBio || '').trim(),
    category: input.category.trim(),
    contentType: input.contentType,
    abstract: input.abstract.trim(),
    keywords: (input.keywords || '').trim(),
    content: input.manuscriptContent,
    volume: input.volume || 0,
    issueNumber: input.issueNumber || 0,
    publishedAt: input.publishedAt ? input.publishedAt.slice(0, 10) : '',
  });
  // Two independent 32-bit FNV-1a passes for low collision risk (64-bit hex)
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + ((h1 >>> 0) & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * Attaches a real clickable URI link annotation to a PDF page using low-level
 * PDF dictionary objects (supported by all PDF viewers including pdfjs-dist,
 * Adobe Acrobat, Chrome, and Apple Preview).
 */
function addUriLinkAnnotation(
  pdfDoc: PDFDocument,
  page: PDFPage,
  rect: { x: number; y: number; width: number; height: number },
  rawUrl: string
): boolean {
  const safeHref = sanitizeLinkUrl(rawUrl);
  if (!safeHref) return false;
  if (!/^(https?:\/\/|mailto:)/i.test(safeHref)) return false;

  const linkAnnot = pdfDoc.context.obj({
    Type: PDFName.of('Annot'),
    Subtype: PDFName.of('Link'),
    Rect: [
      PDFNumber.of(rect.x),
      PDFNumber.of(rect.y),
      PDFNumber.of(rect.x + rect.width),
      PDFNumber.of(rect.y + rect.height),
    ],
    Border: [PDFNumber.of(0), PDFNumber.of(0), PDFNumber.of(0)],
    A: pdfDoc.context.obj({
      Type: PDFName.of('Action'),
      S: PDFName.of('URI'),
      URI: PDFString.of(safeHref),
    }),
  });
  const ref = pdfDoc.context.register(linkAnnot);
  const existing = page.node.lookupMaybe(PDFName.of('Annots'), PDFArray);
  if (existing) {
    existing.push(ref);
  } else {
    page.node.set(PDFName.of('Annots'), pdfDoc.context.obj([ref]));
  }
  return true;
}

/**
 * Auto-detects plain URLs and DOIs inside plain text runs (such as footnotes
 * or references pasted without <a> tags) so they remain clickable in the PDF.
 */
function splitPlainTextWithAutoLinks(text: string): Array<{ text: string; href?: string }> {
  const pattern = /(https?:\/\/[^\s<>()"']+|\b10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+)/g;
  const parts: Array<{ text: string; href?: string }> = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push({ text: text.slice(lastIdx, match.index) });
    }
    let raw = match[0];
    // Strip trailing sentence punctuation cleanly
    let trailing = '';
    while (/[.,;:!?)\]]$/.test(raw)) {
      trailing = raw.slice(-1) + trailing;
      raw = raw.slice(0, -1);
    }
    if (raw) {
      const candidate = raw.startsWith('10.') ? `https://doi.org/${raw}` : raw;
      const safe = sanitizeLinkUrl(candidate);
      parts.push(safe ? { text: raw, href: safe } : { text: raw });
    }
    if (trailing) parts.push({ text: trailing });
    lastIdx = match.index + match[0].length;
  }
  if (lastIdx < text.length) {
    parts.push({ text: text.slice(lastIdx) });
  }
  return parts;
}

function flattenInlineNodes(
  nodes: RichInlineNode[],
  inherited: Partial<StyledRun> = {}
): StyledRun[] {
  const out: StyledRun[] = [];
  for (const node of nodes) {
    switch (node.type) {
      case 'text': {
        if (!node.text) break;
        if (inherited.href) {
          out.push({ ...inherited, text: node.text });
        } else {
          for (const seg of splitPlainTextWithAutoLinks(node.text)) {
            out.push({ ...inherited, text: seg.text, href: seg.href });
          }
        }
        break;
      }
      case 'br':
        out.push({ ...inherited, text: '\n' });
        break;
      case 'strong':
        out.push(...flattenInlineNodes(node.children, { ...inherited, bold: true }));
        break;
      case 'em':
        out.push(...flattenInlineNodes(node.children, { ...inherited, italic: true }));
        break;
      case 'u':
        out.push(...flattenInlineNodes(node.children, { ...inherited, underline: true }));
        break;
      case 's':
        out.push(...flattenInlineNodes(node.children, { ...inherited, strike: true }));
        break;
      case 'sup':
        out.push(...flattenInlineNodes(node.children, { ...inherited, sup: true }));
        break;
      case 'sub':
        out.push(...flattenInlineNodes(node.children, { ...inherited, sub: true }));
        break;
      case 'code':
        out.push(...flattenInlineNodes(node.children, { ...inherited, code: true }));
        break;
      case 'span':
        out.push(...flattenInlineNodes(node.children, inherited));
        break;
      case 'a': {
        const safeHref = sanitizeLinkUrl(node.href);
        out.push(
          ...flattenInlineNodes(
            node.children,
            safeHref ? { ...inherited, href: safeHref, underline: true } : inherited
          )
        );
        break;
      }
      case 'footnoteRef':
        out.push({
          text: node.label || (node.noteType === 'endnote' ? 'i' : '1'),
          bold: true,
          italic: node.noteType === 'endnote',
          sup: true,
          footnoteId: node.id,
          noteType: node.noteType,
        });
        break;
      default:
        break;
    }
  }
  return out;
}

function getFontForRun(fonts: FontBundle, run: StyledRun): PDFFont {
  if (run.code) return fonts.mono;
  if (run.bold && run.italic) return fonts.serifBoldItalic;
  if (run.bold) return fonts.serifBold;
  if (run.italic) return fonts.serifItalic;
  return fonts.serif;
}

function measureWidth(font: PDFFont, text: string, size: number): number {
  if (!text) return 0;
  return font.widthOfTextAtSize(text, size);
}

function breakLongWord(word: string, font: PDFFont, size: number, maxWidth: number): string[] {
  if (measureWidth(font, word, size) <= maxWidth) return [word];
  const chunks: string[] = [];
  let current = '';
  for (const ch of word) {
    const candidate = current + ch;
    if (measureWidth(font, candidate, size) <= maxWidth || !current) {
      current = candidate;
    } else {
      chunks.push(current);
      current = ch;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function layoutRunsIntoLines(
  runs: StyledRun[],
  fonts: FontBundle,
  baseSize: number,
  maxWidth: number,
  baseColor: ReturnType<typeof rgb>,
  firstLineIndent = 0
): LaidOutLine[] {
  // Expand runs into atomic word & space tokens while respecting hard newlines
  const atomicLines: LaidOutToken[][] = [[]];

  for (const run of runs) {
    const raw = sanitizeWinAnsiText(run.text).replace(/\r/g, '');
    if (!raw) continue;

    const font = getFontForRun(fonts, run);
    const isScript = Boolean(run.sup || run.sub);
    const size = isScript ? Math.max(7, baseSize * 0.66) : run.code ? baseSize * 0.9 : baseSize;
    const yShift = run.sup ? baseSize * 0.34 : run.sub ? -baseSize * 0.16 : 0;
    const color = run.footnoteId
      ? LINK_BLUE
      : run.href
        ? LINK_BLUE
        : baseColor;

    const segments = raw.split('\n');
    segments.forEach((seg, segIdx) => {
      if (segIdx > 0) {
        atomicLines.push([]);
      }
      if (!seg) return;
      const parts = seg.split(/(\s+)/);
      for (const part of parts) {
        if (!part) continue;
        if (/^\s+$/.test(part)) {
          const spaceText = ' ';
          atomicLines[atomicLines.length - 1].push({
            text: spaceText,
            font,
            size,
            yShift,
            width: measureWidth(font, spaceText, size),
            bold: run.bold,
            italic: run.italic,
            underline: run.underline,
            strike: run.strike,
            href: run.href,
            footnoteId: run.footnoteId,
            noteType: run.noteType,
            isSpace: true,
            color,
          });
        } else {
          const chunks = breakLongWord(part, font, size, Math.max(40, maxWidth - 4));
          for (const chunk of chunks) {
            atomicLines[atomicLines.length - 1].push({
              text: chunk,
              font,
              size,
              yShift,
              width: measureWidth(font, chunk, size),
              bold: run.bold,
              italic: run.italic,
              underline: run.underline,
              strike: run.strike,
              href: run.href,
              footnoteId: run.footnoteId,
              noteType: run.noteType,
              isSpace: false,
              color,
            });
          }
        }
      }
    });
  }

  const outLines: LaidOutLine[] = [];

  for (let pIdx = 0; pIdx < atomicLines.length; pIdx++) {
    const tokens = atomicLines[pIdx];
    const isFinalHardSeg = pIdx === atomicLines.length - 1;
    let currentLine: LaidOutToken[] = [];
    let currentW = 0;
    let isFirstLineInPara = pIdx === 0;
    const lineLimit = () => (isFirstLineInPara ? Math.max(40, maxWidth - firstLineIndent) : maxWidth);

    const flush = (hardBreak: boolean) => {
      // Trim trailing whitespace tokens
      while (currentLine.length > 0 && currentLine[currentLine.length - 1].isSpace) {
        const popped = currentLine.pop()!;
        currentW -= popped.width;
      }
      const fnIds: string[] = [];
      for (const tok of currentLine) {
        if (tok.footnoteId && tok.noteType === 'footnote' && !fnIds.includes(tok.footnoteId)) {
          fnIds.push(tok.footnoteId);
        }
      }
      outLines.push({
        tokens: currentLine,
        width: Math.max(0, currentW),
        isHardBreak: hardBreak,
        isLastLine: hardBreak && isFinalHardSeg,
        footnoteIds: fnIds,
      });
      currentLine = [];
      currentW = 0;
      isFirstLineInPara = false;
    };

    for (const tok of tokens) {
      if (currentLine.length === 0 && tok.isSpace) continue;
      if (currentLine.length > 0 && currentW + tok.width > lineLimit() && !tok.isSpace) {
        flush(false);
      }
      currentLine.push(tok);
      currentW += tok.width;
    }

    if (currentLine.length > 0 || tokens.length === 0) {
      flush(true);
    }
  }

  return outLines;
}

function getInlinePlainText(nodes: RichInlineNode[]): string {
  return nodes
    .map((n) => {
      if (n.type === 'text') return n.text;
      if (n.type === 'br') return '\n';
      if (n.type === 'footnoteRef') return n.label;
      if ('children' in n) return getInlinePlainText(n.children);
      return '';
    })
    .join('');
}

function wrapPlainTextSimple(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number
): string[] {
  const clean = sanitizeWinAnsiText(text).replace(/\r/g, '');
  const out: string[] = [];
  for (const para of clean.split('\n')) {
    const trimmed = para.trim();
    if (!trimmed) {
      out.push('');
      continue;
    }
    const words = trimmed
      .split(/\s+/)
      .flatMap((w) => breakLongWord(w, font, size, Math.max(24, maxWidth)));
    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (measureWidth(font, candidate, size) <= maxWidth) {
        line = candidate;
      } else {
        if (line) out.push(line);
        line = word;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

export async function generateManuscriptPdfBytes(
  input: AcademicPdfInput
): Promise<GeneratedAcademicPdfResult> {
  const pdfDoc = await PDFDocument.create();
  const contentHash = computeManuscriptPdfHash(input);
  const editorialEmail = input.editorialEmail || BRAND.defaultEditorialEmail;
  const baseUrl = (input.baseUrl || 'https://aequivara.org').replace(/\/+$/, '');
  const paperUrl = `${baseUrl}/research/${encodeURIComponent(input.slug || input.trackingId)}`;

  pdfDoc.setTitle(sanitizeSingleLine(`${input.title} - ${BRAND.fullName}`));
  pdfDoc.setAuthor(sanitizeSingleLine([input.authorName, ...(input.coAuthors || [])].join(', ')));
  pdfDoc.setSubject(
    sanitizeSingleLine(`${input.category} | ${BRAND.fullName} (${BRAND.abbreviation})`)
  );
  pdfDoc.setKeywords([
    sanitizeSingleLine(input.keywords || ''),
    BRAND.fullName,
    input.category,
  ].filter(Boolean));
  pdfDoc.setCreator(`${BRAND.fullName} (${BRAND.publisher})`);
  pdfDoc.setProducer(`AILR Academic PDF Engine (${contentHash})`);

  const fonts: FontBundle = {
    serif: await pdfDoc.embedFont(StandardFonts.TimesRoman),
    serifBold: await pdfDoc.embedFont(StandardFonts.TimesRomanBold),
    serifItalic: await pdfDoc.embedFont(StandardFonts.TimesRomanItalic),
    serifBoldItalic: await pdfDoc.embedFont(StandardFonts.TimesRomanBoldItalic),
    sans: await pdfDoc.embedFont(StandardFonts.Helvetica),
    sansBold: await pdfDoc.embedFont(StandardFonts.HelveticaBold),
    mono: await pdfDoc.embedFont(StandardFonts.Courier),
  };

  const docState = extractDocumentState(input.manuscriptContent || '');
  const blocks = parseManuscriptNodes(docState.bodyHtml);
  const footnoteById = new Map<string, ManuscriptNote>();
  for (const fn of docState.footnotes) {
    footnoteById.set(fn.id, fn);
  }

  let linkCount = 0;
  const renderedFootnoteIds = new Set<string>();

  // Active page state with bottom-of-page footnote reservation
  let activePage: PDFPage = pdfDoc.addPage([A4_PAGE_WIDTH, A4_PAGE_HEIGHT]);
  let cursorY = A4_PAGE_HEIGHT - MARGIN_TOP;
  let activePageFootnotes: ManuscriptNote[] = [];
  let activePageFootnoteIds = new Set<string>();
  let activePageFootnoteLines = new Map<string, LaidOutLine[]>();

  const footnoteBlockHeight = (notes: ManuscriptNote[], linesMap: Map<string, LaidOutLine[]>): number => {
    if (notes.length === 0) return 0;
    let totalLines = 0;
    for (const n of notes) {
      totalLines += (linesMap.get(n.id) || []).length;
    }
    return 24 + totalLines * FOOTNOTE_LEADING + 6;
  };

  const buildFootnoteLines = (note: ManuscriptNote): LaidOutLine[] => {
    const labelPrefix = `${note.number}. `;
    const runs: StyledRun[] = [
      { text: labelPrefix, bold: true, sup: true },
      ...splitPlainTextWithAutoLinks(note.text).map((seg) => ({
        text: seg.text,
        href: seg.href,
        underline: Boolean(seg.href),
      })),
    ];
    return layoutRunsIntoLines(runs, fonts, FOOTNOTE_SIZE, CONTENT_WIDTH - 4, CHARCOAL, 0);
  };

  const flushActivePageFootnotes = () => {
    if (activePageFootnotes.length === 0) return;
    const totalH = footnoteBlockHeight(activePageFootnotes, activePageFootnoteLines);
    const ruleY = MARGIN_BOTTOM + totalH - 6;
    activePage.drawLine({
      start: { x: MARGIN_LEFT, y: ruleY },
      end: { x: MARGIN_LEFT + 138, y: ruleY },
      thickness: 0.6,
      color: MUTED,
    });
    let fy = ruleY - 17;
    for (const note of activePageFootnotes) {
      const fnLines = activePageFootnoteLines.get(note.id) || [];
      for (const fl of fnLines) {
        drawLineTokens(activePage, fl, MARGIN_LEFT, fy, CONTENT_WIDTH - 4, 'left', FOOTNOTE_SIZE);
        fy -= FOOTNOTE_LEADING;
      }
      renderedFootnoteIds.add(note.id);
    }
    activePageFootnotes = [];
    activePageFootnoteIds = new Set<string>();
    activePageFootnoteLines = new Map<string, LaidOutLine[]>();
  };

  const startNewPage = () => {
    flushActivePageFootnotes();
    activePage = pdfDoc.addPage([A4_PAGE_WIDTH, A4_PAGE_HEIGHT]);
    cursorY = A4_PAGE_HEIGHT - MARGIN_TOP;
  };

  const currentMinY = (): number => MARGIN_BOTTOM + footnoteBlockHeight(activePageFootnotes, activePageFootnoteLines);

  const drawLineTokens = (
    page: PDFPage,
    line: LaidOutLine,
    startX: number,
    y: number,
    boxWidth: number,
    align: TextAlignment,
    baseSize: number
  ) => {
    if (line.tokens.length === 0) return;
    const spaceTokens = line.tokens.filter((t) => t.isSpace);
    const shouldJustify = align === 'justify' && !line.isHardBreak && !line.isLastLine && spaceTokens.length > 0;

    let extraPerSpace = 0;
    let x = startX;
    if (shouldJustify) {
      const slack = boxWidth - line.width;
      // Avoid ugly rivers when a line has only 1-2 short words
      if (slack > 0 && slack < boxWidth * 0.35) {
        extraPerSpace = slack / spaceTokens.length;
      }
    } else if (align === 'center') {
      x = startX + Math.max(0, (boxWidth - line.width) / 2);
    } else if (align === 'right') {
      x = startX + Math.max(0, boxWidth - line.width);
    }

    // Track contiguous href spans so each link gets one crisp clickable rect per line
    let activeHref: string | null = null;
    let hrefStartX = 0;
    let hrefEndX = 0;

    const flushHref = () => {
      if (activeHref && hrefEndX > hrefStartX) {
        const added = addUriLinkAnnotation(
          pdfDoc,
          page,
          {
            x: hrefStartX,
            y: y - 2.5,
            width: hrefEndX - hrefStartX,
            height: baseSize + 3.5,
          },
          activeHref
        );
        if (added) linkCount += 1;
      }
      activeHref = null;
    };

    for (const tok of line.tokens) {
      const drawW = tok.width + (tok.isSpace ? extraPerSpace : 0);
      if (!tok.isSpace && tok.text) {
        page.drawText(tok.text, {
          x,
          y: y + tok.yShift,
          size: tok.size,
          font: tok.font,
          color: tok.color,
        });
      }
      if (tok.underline && !tok.isSpace) {
        page.drawLine({
          start: { x, y: y + tok.yShift - 1.5 },
          end: { x: x + tok.width, y: y + tok.yShift - 1.5 },
          thickness: 0.55,
          color: tok.color,
        });
      }
      if (tok.strike && !tok.isSpace) {
        page.drawLine({
          start: { x, y: y + tok.yShift + tok.size * 0.32 },
          end: { x: x + tok.width, y: y + tok.yShift + tok.size * 0.32 },
          thickness: 0.55,
          color: tok.color,
        });
      }

      if (tok.href) {
        if (activeHref === tok.href) {
          hrefEndX = x + drawW;
        } else {
          flushHref();
          activeHref = tok.href;
          hrefStartX = x;
          hrefEndX = x + drawW;
        }
      } else if (activeHref) {
        flushHref();
      }

      x += drawW;
    }
    flushHref();
  };

  const reserveFootnotesIfPossible = (fnIds: string[]): number => {
    let addedHeight = 0;
    for (const fnId of fnIds) {
      if (activePageFootnoteIds.has(fnId)) continue;
      const note = footnoteById.get(fnId);
      if (!note) continue;
      const lines = buildFootnoteLines(note);
      const prevH = footnoteBlockHeight(activePageFootnotes, activePageFootnoteLines);
      const nextNotes = [...activePageFootnotes, note];
      const nextMap = new Map(activePageFootnoteLines);
      nextMap.set(fnId, lines);
      const nextH = footnoteBlockHeight(nextNotes, nextMap);
      addedHeight += nextH - prevH;
    }
    return addedHeight;
  };

  const attachFootnotes = (fnIds: string[]) => {
    for (const fnId of fnIds) {
      if (activePageFootnoteIds.has(fnId)) continue;
      const note = footnoteById.get(fnId);
      if (!note) continue;
      activePageFootnoteIds.add(fnId);
      activePageFootnotes.push(note);
      activePageFootnoteLines.set(fnId, buildFootnoteLines(note));
    }
  };

  const drawStyledLines = (
    lines: LaidOutLine[],
    opts: {
      x: number;
      width: number;
      fontSize: number;
      lineHeight: number;
      align: TextAlignment;
      firstLineIndent?: number;
      keepWithNextHeight?: number;
      leftAccentColor?: ReturnType<typeof rgb>;
    }
  ) => {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const isFirst = i === 0;
      const indent = isFirst ? opts.firstLineIndent || 0 : 0;
      const pendingFnExtra = reserveFootnotesIfPossible(line.footnoteIds);
      const neededBottom =
        opts.lineHeight + pendingFnExtra + (isFirst && opts.keepWithNextHeight ? opts.keepWithNextHeight : 0);

      if (cursorY - neededBottom < currentMinY()) {
        // Avoid infinite loop if a single line + huge footnote exceeds an empty page
        const isAtTopOfFreshPage = cursorY >= A4_PAGE_HEIGHT - MARGIN_TOP - 2;
        if (!isAtTopOfFreshPage) {
          startNewPage();
        }
      }

      if (line.footnoteIds.length > 0) {
        attachFootnotes(line.footnoteIds);
      }

      if (opts.leftAccentColor) {
        activePage.drawLine({
          start: { x: opts.x - 10, y: cursorY + opts.fontSize * 0.85 },
          end: { x: opts.x - 10, y: cursorY - opts.lineHeight * 0.45 },
          thickness: 2,
          color: opts.leftAccentColor,
        });
      }

      drawLineTokens(
        activePage,
        line,
        opts.x + indent,
        cursorY,
        opts.width - indent,
        opts.align,
        opts.fontSize
      );
      cursorY -= opts.lineHeight;
    }
  };

  // =========================================================================
  // PAGE 1: Academic Journal Masthead, Title, Author Info, Abstract, Keywords
  // =========================================================================
  const pubYear = input.publishedAt ? new Date(input.publishedAt).getFullYear() : new Date().getFullYear();
  const pubDateStr = input.publishedAt ? input.publishedAt.slice(0, 10) : new Date().toISOString().slice(0, 10);
  const volLabel =
    input.volume && input.issueNumber
      ? `Volume ${input.volume}, Issue ${input.issueNumber}`
      : 'Online First Publication';

  // Navy Masthead Band (compact & scholarly so the paper begins on Page 1!)
  const bannerH = 86;
  activePage.drawRectangle({
    x: 0,
    y: A4_PAGE_HEIGHT - bannerH,
    width: A4_PAGE_WIDTH,
    height: bannerH,
    color: NAVY,
  });
  activePage.drawRectangle({
    x: 0,
    y: A4_PAGE_HEIGHT - bannerH - 2.5,
    width: A4_PAGE_WIDTH,
    height: 2.5,
    color: GOLD,
  });

  // Emblem Monogram Box ("AILR")
  activePage.drawRectangle({
    x: MARGIN_LEFT,
    y: A4_PAGE_HEIGHT - 64,
    width: 44,
    height: 44,
    borderColor: GOLD,
    borderWidth: 1.1,
    color: NAVY,
  });
  activePage.drawText(BRAND.abbreviation, {
    x: MARGIN_LEFT + 7,
    y: A4_PAGE_HEIGHT - 47,
    size: 13.5,
    font: fonts.serifBold,
    color: IVORY,
  });

  activePage.drawText(sanitizeSingleLine(BRAND.publisher.toUpperCase()), {
    x: MARGIN_LEFT + 56,
    y: A4_PAGE_HEIGHT - 30,
    size: 8,
    font: fonts.sansBold,
    color: GOLD,
  });
  activePage.drawText(sanitizeSingleLine(`${BRAND.fullName.toUpperCase()}`), {
    x: MARGIN_LEFT + 56,
    y: A4_PAGE_HEIGHT - 47,
    size: 13.5,
    font: fonts.serifBold,
    color: IVORY,
  });
  activePage.drawText(sanitizeSingleLine(`${BRAND.tagline}  |  ISSN: ${BRAND.issn}`), {
    x: MARGIN_LEFT + 56,
    y: A4_PAGE_HEIGHT - 61,
    size: 8.5,
    font: fonts.serifItalic,
    color: rgb(232 / 255, 217 / 255, 181 / 255),
  });

  cursorY = A4_PAGE_HEIGHT - bannerH - 22;

  // Publication metadata line
  const metaTop = `${volLabel.toUpperCase()}  |  ${CONTENT_TYPE_LABELS[input.contentType].toUpperCase()}  |  ${input.category.toUpperCase()}`;
  const metaTopLines = wrapPlainTextSimple(metaTop, fonts.sansBold, 7.8, CONTENT_WIDTH);
  for (const ml of metaTopLines) {
    activePage.drawText(ml, {
      x: MARGIN_LEFT,
      y: cursorY,
      size: 7.8,
      font: fonts.sansBold,
      color: GOLD,
    });
    cursorY -= 11;
  }
  activePage.drawText(
    sanitizeSingleLine(`Manuscript ID: ${input.trackingId}   |   Published: ${pubDateStr}`),
    { x: MARGIN_LEFT, y: cursorY, size: 8.2, font: fonts.sans, color: MUTED }
  );
  cursorY -= 10;
  activePage.drawLine({
    start: { x: MARGIN_LEFT, y: cursorY },
    end: { x: A4_PAGE_WIDTH - MARGIN_RIGHT, y: cursorY },
    thickness: 0.7,
    color: RULE,
  });
  cursorY -= 26;

  // Research Paper Title (19 pt Bold, centered academic style)
  const titleLines = layoutRunsIntoLines(
    [{ text: input.title || 'Untitled Manuscript', bold: true }],
    fonts,
    TITLE_SIZE,
    CONTENT_WIDTH,
    NAVY
  );
  for (const tl of titleLines) {
    if (cursorY - 26 < currentMinY()) startNewPage();
    drawLineTokens(activePage, tl, MARGIN_LEFT, cursorY, CONTENT_WIDTH, 'center', TITLE_SIZE);
    cursorY -= 25;
  }

  // Author Name & Affiliation (12 pt bold, centered)
  cursorY -= 6;
  const authorDisplay = [input.authorName, ...(input.coAuthors || []).filter(Boolean)].join(', ');
  const authorLines = wrapPlainTextSimple(authorDisplay, fonts.serifBold, 12, CONTENT_WIDTH);
  for (const al of authorLines) {
    const w = measureWidth(fonts.serifBold, al, 12);
    activePage.drawText(al, {
      x: MARGIN_LEFT + Math.max(0, (CONTENT_WIDTH - w) / 2),
      y: cursorY,
      size: 12,
      font: fonts.serifBold,
      color: CHARCOAL,
    });
    cursorY -= 16;
  }
  if (input.authorAffiliation?.trim()) {
    const affLines = wrapPlainTextSimple(input.authorAffiliation, fonts.serifItalic, 10.5, CONTENT_WIDTH);
    for (const al of affLines) {
      const w = measureWidth(fonts.serifItalic, al, 10.5);
      activePage.drawText(al, {
        x: MARGIN_LEFT + Math.max(0, (CONTENT_WIDTH - w) / 2),
        y: cursorY,
        size: 10.5,
        font: fonts.serifItalic,
        color: MUTED,
      });
      cursorY -= 14;
    }
  }

  // Abstract Panel (clean bordered ivory block, justified)
  if (input.abstract?.trim()) {
    cursorY -= 12;
    const absTextRuns = flattenInlineNodes([{ type: 'text', text: input.abstract.trim() }]);
    const absLines = layoutRunsIntoLines(absTextRuns, fonts, 11.2, CONTENT_WIDTH - 28, CHARCOAL);
    const absTotalH = 30 + absLines.length * 16 + 10;
    if (cursorY - Math.min(absTotalH, 120) < currentMinY()) {
      startNewPage();
    }

    // Draw full box when it fits on one page, otherwise stream cleanly
    if (cursorY - absTotalH >= currentMinY()) {
      activePage.drawRectangle({
        x: MARGIN_LEFT,
        y: cursorY - absTotalH,
        width: CONTENT_WIDTH,
        height: absTotalH,
        color: IVORY,
        borderColor: RULE,
        borderWidth: 0.75,
      });
      activePage.drawRectangle({
        x: MARGIN_LEFT,
        y: cursorY - absTotalH,
        width: 3,
        height: absTotalH,
        color: GOLD,
      });
      activePage.drawText('ABSTRACT', {
        x: MARGIN_LEFT + 14,
        y: cursorY - 19,
        size: 9.5,
        font: fonts.sansBold,
        color: NAVY,
      });
      let ay = cursorY - 35;
      for (const al of absLines) {
        drawLineTokens(activePage, al, MARGIN_LEFT + 14, ay, CONTENT_WIDTH - 28, 'justify', 11.2);
        ay -= 16;
      }
      cursorY -= absTotalH + 14;
    } else {
      activePage.drawText('ABSTRACT', {
        x: MARGIN_LEFT,
        y: cursorY,
        size: 11,
        font: fonts.sansBold,
        color: NAVY,
      });
      cursorY -= 18;
      drawStyledLines(absLines, {
        x: MARGIN_LEFT,
        width: CONTENT_WIDTH,
        fontSize: 11.5,
        lineHeight: 16.5,
        align: 'justify',
      });
      cursorY -= 10;
    }
  }

  // Keywords
  if (input.keywords?.trim()) {
    const kwRuns: StyledRun[] = [
      { text: 'Keywords: ', bold: true },
      { text: input.keywords.trim(), italic: true },
    ];
    const kwLines = layoutRunsIntoLines(kwRuns, fonts, 11, CONTENT_WIDTH, CHARCOAL);
    drawStyledLines(kwLines, {
      x: MARGIN_LEFT,
      width: CONTENT_WIDTH,
      fontSize: 11,
      lineHeight: 15.5,
      align: 'left',
    });
    cursorY -= 6;
  }

  activePage.drawLine({
    start: { x: MARGIN_LEFT, y: cursorY },
    end: { x: A4_PAGE_WIDTH - MARGIN_RIGHT, y: cursorY },
    thickness: 0.9,
    color: NAVY,
  });
  cursorY -= 22;

  // =========================================================================
  // BODY CONTENT — Rich Academic AST (12 pt Times New Roman, 1.5 spacing)
  // =========================================================================
  const renderTable = (head: RichTableRowNode[], body: RichTableRowNode[]) => {
    const allRows = [...head, ...body];
    if (allRows.length === 0) return;
    const colCount = Math.max(
      1,
      ...allRows.map((row) =>
        row.cells.reduce((sum, cell) => sum + Math.max(1, cell.colspan || 1), 0)
      )
    );
    const colW = CONTENT_WIDTH / colCount;
    const padX = 6;
    const padY = 5;

    const drawTableRow = (row: RichTableRowNode, isHeader: boolean) => {
      // Compute cell lines & row height
      const prepared = row.cells.map((cell) => {
        const span = Math.max(1, cell.colspan || 1);
        const w = colW * span;
        const runs = flattenInlineNodes(cell.children, { bold: isHeader || cell.tag === 'th' });
        const lines = layoutRunsIntoLines(
          runs,
          fonts,
          TABLE_SIZE,
          Math.max(20, w - padX * 2),
          isHeader ? NAVY : CHARCOAL
        );
        return { cell, w, lines };
      });
      const maxLines = Math.max(1, ...prepared.map((p) => p.lines.length));
      const rowH = maxLines * TABLE_LEADING + padY * 2;

      if (cursorY - rowH < currentMinY()) {
        startNewPage();
        // Repeat table header row cleanly when continuing across pages
        if (!isHeader && head.length > 0) {
          for (const hr of head) {
            drawTableRow(hr, true);
          }
        }
      }

      let cx = MARGIN_LEFT;
      for (const item of prepared) {
        activePage.drawRectangle({
          x: cx,
          y: cursorY - rowH,
          width: item.w,
          height: rowH,
          color: isHeader || item.cell.tag === 'th' ? TABLE_HEAD_BG : WHITE,
          borderColor: RULE,
          borderWidth: 0.65,
        });
        let cy = cursorY - padY - TABLE_SIZE;
        for (const cl of item.lines) {
          drawLineTokens(
            activePage,
            cl,
            cx + padX,
            cy,
            Math.max(20, item.w - padX * 2),
            item.cell.align || 'left',
            TABLE_SIZE
          );
          cy -= TABLE_LEADING;
        }
        cx += item.w;
      }
      cursorY -= rowH;
    };

    cursorY -= 6;
    for (const hr of head) drawTableRow(hr, true);
    for (const br of body) drawTableRow(br, false);
    cursorY -= 14;
  };

  const renderListItems = (items: RichListItemNode[], ordered: boolean, depth: number) => {
    const indentPx = 22 + depth * 18;
    const textX = MARGIN_LEFT + indentPx;
    const textW = Math.max(120, CONTENT_WIDTH - indentPx);

    items.forEach((item, idx) => {
      const marker = ordered ? `${idx + 1}.` : '-';
      const markerW = measureWidth(fonts.serifBold, marker, BODY_SIZE);
      const runs = flattenInlineNodes(item.children);
      const lines = layoutRunsIntoLines(runs, fonts, BODY_SIZE, textW, CHARCOAL);
      if (lines.length > 0) {
        const firstLineFnExtra = reserveFootnotesIfPossible(lines[0].footnoteIds);
        if (cursorY - (BODY_LEADING + firstLineFnExtra) < currentMinY()) {
          startNewPage();
        }
        if (ordered) {
          activePage.drawText(marker, {
            x: textX - Math.max(14, markerW + 6),
            y: cursorY,
            size: BODY_SIZE,
            font: fonts.serifBold,
            color: NAVY,
          });
        } else {
          activePage.drawCircle({
            x: textX - 9,
            y: cursorY + 3.8,
            size: 1.9,
            color: NAVY,
          });
        }
        drawStyledLines(lines, {
          x: textX,
          width: textW,
          fontSize: BODY_SIZE,
          lineHeight: BODY_LEADING,
          align: item.align || 'justify',
        });
        cursorY -= 3;
      }
      if (item.nestedLists.length > 0) {
        for (const nested of item.nestedLists) {
          if (nested.type === 'ul' || nested.type === 'ol') {
            renderListItems(nested.items, nested.type === 'ol', depth + 1);
          }
        }
      }
    });
  };

  // Skip duplicating a title block if the author typed the exact same title as their first H1
  const normalizedTitle = input.title.trim().toLowerCase();

  const renderBlock = (block: RichBlockNode, blockIdx: number) => {
    switch (block.type) {
      case 'pageBreak': {
        startNewPage();
        break;
      }
      case 'hr': {
        if (cursorY - 20 < currentMinY()) startNewPage();
        cursorY -= 8;
        activePage.drawLine({
          start: { x: MARGIN_LEFT, y: cursorY },
          end: { x: A4_PAGE_WIDTH - MARGIN_RIGHT, y: cursorY },
          thickness: 0.6,
          color: RULE,
        });
        cursorY -= 14;
        break;
      }
      case 'h1': {
        const plain = getInlinePlainText(block.children).trim();
        if (
          blockIdx === 0 &&
          plain &&
          (block.role === 'title' || plain.toLowerCase() === normalizedTitle)
        ) {
          return;
        }
        cursorY -= blockIdx === 0 ? 2 : 12;
        const runs = flattenInlineNodes(block.children, { bold: true });
        const lines = layoutRunsIntoLines(runs, fonts, H1_SIZE, CONTENT_WIDTH, NAVY);
        drawStyledLines(lines, {
          x: MARGIN_LEFT,
          width: CONTENT_WIDTH,
          fontSize: H1_SIZE,
          lineHeight: 20,
          align: block.align || 'left',
          keepWithNextHeight: 42,
        });
        // Subtle scholarly gold underline below main section headings
        activePage.drawLine({
          start: { x: MARGIN_LEFT, y: cursorY + 12 },
          end: { x: MARGIN_LEFT + 54, y: cursorY + 12 },
          thickness: 0.9,
          color: GOLD,
        });
        cursorY -= 2;
        break;
      }
      case 'h2': {
        cursorY -= 8;
        const runs = flattenInlineNodes(block.children, { bold: true });
        const lines = layoutRunsIntoLines(runs, fonts, H2_SIZE, CONTENT_WIDTH, NAVY);
        drawStyledLines(lines, {
          x: MARGIN_LEFT,
          width: CONTENT_WIDTH,
          fontSize: H2_SIZE,
          lineHeight: 18,
          align: block.align || 'left',
          keepWithNextHeight: 36,
        });
        cursorY -= 2;
        break;
      }
      case 'h3': {
        cursorY -= 6;
        const runs = flattenInlineNodes(block.children, { bold: true, italic: true });
        const lines = layoutRunsIntoLines(runs, fonts, H3_SIZE, CONTENT_WIDTH, CHARCOAL);
        drawStyledLines(lines, {
          x: MARGIN_LEFT,
          width: CONTENT_WIDTH,
          fontSize: H3_SIZE,
          lineHeight: 17.5,
          align: block.align || 'left',
          keepWithNextHeight: 32,
        });
        cursorY -= 1;
        break;
      }
      case 'blockquote': {
        cursorY -= 4;
        const runs = flattenInlineNodes(block.children);
        const qX = MARGIN_LEFT + 28;
        const qW = CONTENT_WIDTH - 46;
        const lines = layoutRunsIntoLines(runs, fonts, 11.5, qW, CHARCOAL);
        drawStyledLines(lines, {
          x: qX,
          width: qW,
          fontSize: 11.5,
          lineHeight: 16.5,
          align: block.align || 'justify',
          leftAccentColor: GOLD,
        });
        cursorY -= 8;
        break;
      }
      case 'ul':
      case 'ol': {
        cursorY -= 2;
        renderListItems(block.items, block.type === 'ol', 0);
        cursorY -= 8;
        break;
      }
      case 'table': {
        renderTable(block.head, block.body);
        break;
      }
      case 'pre': {
        cursorY -= 4;
        const preLines = wrapPlainTextSimple(block.text, fonts.mono, 9.5, CONTENT_WIDTH - 20);
        const boxH = preLines.length * 13 + 16;
        if (cursorY - Math.min(boxH, 80) < currentMinY()) startNewPage();
        for (const pl of preLines) {
          if (cursorY - 14 < currentMinY()) startNewPage();
          activePage.drawRectangle({
            x: MARGIN_LEFT,
            y: cursorY - 3,
            width: CONTENT_WIDTH,
            height: 13.5,
            color: IVORY,
          });
          activePage.drawText(pl, {
            x: MARGIN_LEFT + 10,
            y: cursorY,
            size: 9.5,
            font: fonts.mono,
            color: CHARCOAL,
          });
          cursorY -= 13;
        }
        cursorY -= 10;
        break;
      }
      case 'figure': {
        if (block.caption.length > 0) {
          const capRuns = flattenInlineNodes(block.caption, { italic: true });
          const capLines = layoutRunsIntoLines(capRuns, fonts, 10, CONTENT_WIDTH, MUTED);
          drawStyledLines(capLines, {
            x: MARGIN_LEFT,
            width: CONTENT_WIDTH,
            fontSize: 10,
            lineHeight: 14,
            align: 'center',
          });
          cursorY -= 8;
        }
        break;
      }
      case 'p':
      default: {
        const runs = flattenInlineNodes(block.children);
        const plain = runs.map((r) => r.text).join('').trim();
        if (!plain) {
          cursorY -= 8;
          return;
        }
        const isReferences = block.role === 'references';
        const lineSpacing =
          block.lineSpacing === '1.0'
            ? BODY_SIZE * 1.15
            : block.lineSpacing === '1.15'
              ? BODY_SIZE * 1.25
              : block.lineSpacing === '2.0'
                ? BODY_SIZE * 2.0
                : BODY_LEADING; // default 1.5 line spacing
        const indentPt = Math.max(0, (block.indent || 0) * 18);
        const x = MARGIN_LEFT + indentPt + (isReferences ? 20 : 0);
        const w = Math.max(120, CONTENT_WIDTH - indentPt - (isReferences ? 20 : 0));
        const lines = layoutRunsIntoLines(runs, fonts, BODY_SIZE, w, CHARCOAL);
        drawStyledLines(lines, {
          x,
          width: w,
          fontSize: BODY_SIZE,
          lineHeight: lineSpacing,
          align: block.align || 'justify',
          firstLineIndent: isReferences ? -20 : 0,
        });
        cursorY -= 8;
        break;
      }
    }
  };

  blocks.forEach((block, idx) => renderBlock(block, idx));

  // Render any Endnotes cleanly after body content
  if (docState.endnotes.length > 0) {
    cursorY -= 12;
    const endnoteHeading = layoutRunsIntoLines(
      [{ text: 'Endnotes', bold: true }],
      fonts,
      H1_SIZE,
      CONTENT_WIDTH,
      NAVY
    );
    drawStyledLines(endnoteHeading, {
      x: MARGIN_LEFT,
      width: CONTENT_WIDTH,
      fontSize: H1_SIZE,
      lineHeight: 20,
      align: 'left',
      keepWithNextHeight: 36,
    });
    cursorY -= 4;
    for (const en of docState.endnotes) {
      const enRuns: StyledRun[] = [
        { text: `${toRomanLower(en.number)}. `, bold: true, italic: true, sup: true },
        ...splitPlainTextWithAutoLinks(en.text).map((seg) => ({
          text: seg.text,
          href: seg.href,
          underline: Boolean(seg.href),
        })),
      ];
      const enLines = layoutRunsIntoLines(enRuns, fonts, FOOTNOTE_SIZE, CONTENT_WIDTH, CHARCOAL);
      drawStyledLines(enLines, {
        x: MARGIN_LEFT,
        width: CONTENT_WIDTH,
        fontSize: FOOTNOTE_SIZE,
        lineHeight: FOOTNOTE_LEADING,
        align: 'justify',
      });
      cursorY -= 4;
    }
  }

  // Flush any remaining page footnotes BEFORE checking for genuinely unplaced footnotes
  flushActivePageFootnotes();

  // Fallback for footnotes present in metadata whose inline marker was removed
  const orphanFootnotes = docState.footnotes.filter((fn) => !renderedFootnoteIds.has(fn.id));
  if (orphanFootnotes.length > 0) {
    cursorY -= 10;
    const fnHead = layoutRunsIntoLines([{ text: 'Notes', bold: true }], fonts, H1_SIZE, CONTENT_WIDTH, NAVY);
    drawStyledLines(fnHead, {
      x: MARGIN_LEFT,
      width: CONTENT_WIDTH,
      fontSize: H1_SIZE,
      lineHeight: 20,
      align: 'left',
      keepWithNextHeight: 32,
    });
    for (const fn of orphanFootnotes) {
      const fnLines = buildFootnoteLines(fn);
      drawStyledLines(fnLines, {
        x: MARGIN_LEFT,
        width: CONTENT_WIDTH,
        fontSize: FOOTNOTE_SIZE,
        lineHeight: FOOTNOTE_LEADING,
        align: 'justify',
      });
      renderedFootnoteIds.add(fn.id);
    }
  }

  // =========================================================================
  // RECOMMENDED ACADEMIC CITATIONS & ABOUT THE AUTHOR (Scholarly Colophon)
  // =========================================================================
  const citations = generateAcademicCitations({
    authorName: input.authorName,
    coAuthors: input.coAuthors || [],
    title: input.title,
    volume: input.volume,
    issueNumber: input.issueNumber,
    year: pubYear,
    contentType: input.contentType,
    url: paperUrl,
  });

  const bioLines = input.authorBio?.trim()
    ? layoutRunsIntoLines(
        flattenInlineNodes([{ type: 'text', text: input.authorBio.trim() }]),
        fonts,
        10.5,
        CONTENT_WIDTH,
        CHARCOAL
      )
    : [];
  const bluebookLines = layoutRunsIntoLines(
    [{ text: 'Bluebook: ', bold: true }, ...splitPlainTextWithAutoLinks(citations.bluebook)],
    fonts,
    9.8,
    CONTENT_WIDTH - 22,
    CHARCOAL
  );
  const oscolaLines = layoutRunsIntoLines(
    [{ text: 'OSCOLA: ', bold: true }, ...splitPlainTextWithAutoLinks(citations.oscola)],
    fonts,
    9.8,
    CONTENT_WIDTH - 22,
    CHARCOAL
  );
  const citeBoxH = 30 + (bluebookLines.length + oscolaLines.length) * 13.5 + 14;
  const bioEstH = bioLines.length > 0 ? 32 + bioLines.length * 14.5 + 14 : 0;

  if (cursorY - (citeBoxH + Math.min(bioEstH, 80)) < MARGIN_BOTTOM) {
    startNewPage();
  } else {
    cursorY -= 16;
  }

  if (bioLines.length > 0) {
    activePage.drawLine({
      start: { x: MARGIN_LEFT, y: cursorY },
      end: { x: A4_PAGE_WIDTH - MARGIN_RIGHT, y: cursorY },
      thickness: 0.7,
      color: RULE,
    });
    cursorY -= 16;
    activePage.drawText('ABOUT THE AUTHOR', {
      x: MARGIN_LEFT,
      y: cursorY,
      size: 9.5,
      font: fonts.sansBold,
      color: NAVY,
    });
    cursorY -= 15;
    drawStyledLines(bioLines, {
      x: MARGIN_LEFT,
      width: CONTENT_WIDTH,
      fontSize: 10.5,
      lineHeight: 14.5,
      align: 'justify',
    });
    cursorY -= 12;
  }

  if (cursorY - citeBoxH < MARGIN_BOTTOM) {
    startNewPage();
  }
  activePage.drawRectangle({
    x: MARGIN_LEFT,
    y: cursorY - citeBoxH,
    width: CONTENT_WIDTH,
    height: citeBoxH,
    color: IVORY,
    borderColor: RULE,
    borderWidth: 0.75,
  });
  activePage.drawRectangle({
    x: MARGIN_LEFT,
    y: cursorY - citeBoxH,
    width: 3,
    height: citeBoxH,
    color: NAVY,
  });
  activePage.drawText('RECOMMENDED ACADEMIC CITATION', {
    x: MARGIN_LEFT + 12,
    y: cursorY - 17,
    size: 8.8,
    font: fonts.sansBold,
    color: NAVY,
  });
  let cy = cursorY - 32;
  for (const bl of bluebookLines) {
    drawLineTokens(activePage, bl, MARGIN_LEFT + 12, cy, CONTENT_WIDTH - 22, 'left', 9.8);
    cy -= 13.5;
  }
  cy -= 3;
  for (const ol of oscolaLines) {
    drawLineTokens(activePage, ol, MARGIN_LEFT + 12, cy, CONTENT_WIDTH - 22, 'left', 9.8);
    cy -= 13.5;
  }
  cursorY -= citeBoxH + 14;

  // Footer colophon line on last page
  if (cursorY - 16 >= MARGIN_BOTTOM) {
    activePage.drawText(
      sanitizeSingleLine(
        `Published by ${BRAND.publisher} | Founder & Publisher: ${BRAND.founder} | Editorial: ${editorialEmail}`
      ),
      { x: MARGIN_LEFT, y: cursorY, size: 8, font: fonts.sans, color: MUTED }
    );
  }

  // =========================================================================
  // RUNNING HEADERS & FOOTERS (Page X of Y across all pages)
  // =========================================================================
  const allPages = pdfDoc.getPages();
  const totalPages = allPages.length;
  const shortHeaderTitle = sanitizeSingleLine(input.title).slice(0, 62);

  for (let i = 0; i < totalPages; i++) {
    const p = allPages[i];
    if (i > 0) {
      p.drawText(
        sanitizeSingleLine(`${BRAND.fullName.toUpperCase()} (${BRAND.abbreviation})`),
        { x: MARGIN_LEFT, y: A4_PAGE_HEIGHT - 30, size: 7.5, font: fonts.sansBold, color: NAVY }
      );
      const rightText = shortHeaderTitle || input.trackingId;
      const rw = measureWidth(fonts.serifItalic, rightText, 8);
      p.drawText(rightText, {
        x: Math.max(MARGIN_LEFT + 200, A4_PAGE_WIDTH - MARGIN_RIGHT - rw),
        y: A4_PAGE_HEIGHT - 30,
        size: 8,
        font: fonts.serifItalic,
        color: MUTED,
      });
      p.drawLine({
        start: { x: MARGIN_LEFT, y: A4_PAGE_HEIGHT - 37 },
        end: { x: A4_PAGE_WIDTH - MARGIN_RIGHT, y: A4_PAGE_HEIGHT - 37 },
        thickness: 0.6,
        color: GOLD,
      });
    }

    p.drawLine({
      start: { x: MARGIN_LEFT, y: 40 },
      end: { x: A4_PAGE_WIDTH - MARGIN_RIGHT, y: 40 },
      thickness: 0.5,
      color: RULE,
    });
    p.drawText(
      sanitizeSingleLine(`${BRAND.fullName} (${BRAND.abbreviation}) | ${BRAND.publisher} | ISSN: ${BRAND.issn}`),
      { x: MARGIN_LEFT, y: 26, size: 7.5, font: fonts.serifItalic, color: MUTED }
    );
    const pgLabel = `Page ${i + 1} of ${totalPages}`;
    const pgW = measureWidth(fonts.sans, pgLabel, 8);
    p.drawText(pgLabel, {
      x: A4_PAGE_WIDTH - MARGIN_RIGHT - pgW,
      y: 26,
      size: 8,
      font: fonts.sans,
      color: NAVY,
    });
  }

  const bytes = await pdfDoc.save();
  return {
    bytes,
    pageCount: totalPages,
    contentHash,
    linkCount,
    footnoteCount: renderedFootnoteIds.size,
  };
}
