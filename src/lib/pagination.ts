/**
 * Pure TypeScript A4 pagination, page layout, and footnote/endnote math module.
 * Zero DOM dependency so layout & pagination logic are cleanly unit-testable via node:test.
 */

export type PageOrientation = 'portrait' | 'landscape';

export interface DocumentPageLayout {
  paperSize: 'A4';
  orientation: PageOrientation;
  marginTopMm: number;
  marginBottomMm: number;
  marginLeftMm: number;
  marginRightMm: number;
  showPageNumbers: boolean;
  headerText: string;
  footerText: string;
  differentFirstPage: boolean;
  firstPageHeaderText: string;
  defaultLineSpacing: '1.0' | '1.15' | '1.5' | '2.0';
}

export const DEFAULT_DOCUMENT_LAYOUT: DocumentPageLayout = {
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
};

export interface MarginPreset {
  id: string;
  label: string;
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export const MARGIN_PRESETS: readonly MarginPreset[] = [
  { id: 'normal', label: 'Normal (25.4 mm / 1")', top: 25.4, bottom: 25.4, left: 25.4, right: 25.4 },
  { id: 'law-review', label: 'Law Review (25 / 25 / 30 / 25 mm)', top: 25, bottom: 25, left: 30, right: 25 },
  { id: 'narrow', label: 'Narrow (15 mm)', top: 15, bottom: 15, left: 15, right: 15 },
  { id: 'wide', label: 'Wide (30 mm)', top: 30, bottom: 30, left: 30, right: 30 },
] as const;

export const A4_MM = {
  width: 210,
  height: 297,
} as const;

/** Standard CSS reference DPI conversion: 96px = 25.4mm */
export function mmToPx(mm: number): number {
  return (mm * 96) / 25.4;
}

export interface PageGeometryPx {
  pageWidth: number;
  pageHeight: number;
  marginTop: number;
  marginBottom: number;
  marginLeft: number;
  marginRight: number;
  contentWidth: number;
  baseContentHeight: number;
  gap: number;
  stride: number;
}

export const PAGE_GAP_PX = 28;

export function getPageGeometryPx(layout: DocumentPageLayout): PageGeometryPx {
  const isLandscape = layout.orientation === 'landscape';
  const widthMm = isLandscape ? A4_MM.height : A4_MM.width;
  const heightMm = isLandscape ? A4_MM.width : A4_MM.height;

  const pageWidth = Math.round(mmToPx(widthMm)); // 794px portrait, 1123px landscape
  const pageHeight = Math.round(mmToPx(heightMm)); // 1123px portrait, 794px landscape

  const marginTop = Math.round(mmToPx(clampMargin(layout.marginTopMm)));
  const marginBottom = Math.round(mmToPx(clampMargin(layout.marginBottomMm)));
  const marginLeft = Math.round(mmToPx(clampMargin(layout.marginLeftMm)));
  const marginRight = Math.round(mmToPx(clampMargin(layout.marginRightMm)));

  const contentWidth = Math.max(200, pageWidth - marginLeft - marginRight);
  const baseContentHeight = Math.max(200, pageHeight - marginTop - marginBottom);

  return {
    pageWidth,
    pageHeight,
    marginTop,
    marginBottom,
    marginLeft,
    marginRight,
    contentWidth,
    baseContentHeight,
    gap: PAGE_GAP_PX,
    stride: pageHeight + PAGE_GAP_PX,
  };
}

export function clampMargin(mm: number): number {
  if (!Number.isFinite(mm)) return 25.4;
  return Math.max(10, Math.min(55, Math.round(mm * 10) / 10));
}

export function normalizeDocumentLayout(raw?: Partial<DocumentPageLayout> | null): DocumentPageLayout {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_DOCUMENT_LAYOUT };
  const spacing =
    raw.defaultLineSpacing === '1.0' ||
    raw.defaultLineSpacing === '1.15' ||
    raw.defaultLineSpacing === '1.5' ||
    raw.defaultLineSpacing === '2.0'
      ? raw.defaultLineSpacing
      : DEFAULT_DOCUMENT_LAYOUT.defaultLineSpacing;

  return {
    paperSize: 'A4',
    orientation: raw.orientation === 'landscape' ? 'landscape' : 'portrait',
    marginTopMm: clampMargin(raw.marginTopMm ?? DEFAULT_DOCUMENT_LAYOUT.marginTopMm),
    marginBottomMm: clampMargin(raw.marginBottomMm ?? DEFAULT_DOCUMENT_LAYOUT.marginBottomMm),
    marginLeftMm: clampMargin(raw.marginLeftMm ?? DEFAULT_DOCUMENT_LAYOUT.marginLeftMm),
    marginRightMm: clampMargin(raw.marginRightMm ?? DEFAULT_DOCUMENT_LAYOUT.marginRightMm),
    showPageNumbers: raw.showPageNumbers !== false,
    headerText: typeof raw.headerText === 'string' ? raw.headerText.slice(0, 140) : '',
    footerText: typeof raw.footerText === 'string' ? raw.footerText.slice(0, 140) : '',
    differentFirstPage: raw.differentFirstPage !== false,
    firstPageHeaderText:
      typeof raw.firstPageHeaderText === 'string' ? raw.firstPageHeaderText.slice(0, 140) : '',
    defaultLineSpacing: spacing,
  };
}

export function serializeDocumentLayoutAttr(layout: DocumentPageLayout): string {
  const normalized = normalizeDocumentLayout(layout);
  return JSON.stringify(normalized);
}

export function parseDocumentLayoutAttr(rawAttr: string | undefined): DocumentPageLayout {
  if (!rawAttr) return { ...DEFAULT_DOCUMENT_LAYOUT };
  try {
    const parsed = JSON.parse(rawAttr) as Partial<DocumentPageLayout>;
    return normalizeDocumentLayout(parsed);
  } catch {
    return { ...DEFAULT_DOCUMENT_LAYOUT };
  }
}

export function toRomanLower(num: number): string {
  if (!Number.isFinite(num) || num < 1) return String(num);
  const map: Array<[number, string]> = [
    [1000, 'm'],
    [900, 'cm'],
    [500, 'd'],
    [400, 'cd'],
    [100, 'c'],
    [90, 'xc'],
    [50, 'l'],
    [40, 'xl'],
    [10, 'x'],
    [9, 'ix'],
    [5, 'v'],
    [4, 'iv'],
    [1, 'i'],
  ];
  let n = Math.floor(num);
  let out = '';
  for (const [val, sym] of map) {
    while (n >= val) {
      out += sym;
      n -= val;
    }
  }
  return out;
}

export interface FootnoteEstimateInput {
  id: string;
  number: number;
  text: string;
}

/**
 * Estimates rendered pixel height of a single 10pt Times New Roman footnote
 * inside the given content width (used before/alongside live layout so
 * page breaks reserve adequate space at the bottom of the relevant page).
 */
export function estimateFootnoteLineHeightPx(text: string, contentWidthPx: number): number {
  const safeWidth = Math.max(180, contentWidthPx - 22);
  // At 10pt Times New Roman, avg glyph width ~ 5.6px
  const charsPerLine = Math.max(24, Math.floor(safeWidth / 5.6));
  const lines = Math.max(1, Math.ceil((text.trim().length + 4) / charsPerLine));
  return lines * 18 + 3;
}

export const FOOTNOTE_SEPARATOR_RESERVE_PX = 20;

export interface BlockMeasureInput {
  index: number;
  kind: 'heading' | 'pageBreak' | 'block';
  /** Outer height including normal CSS bottom/top margin when flowing consecutively */
  heightPx: number;
  /** Top margin of the element in CSS (excluded when placed at very top of a fresh page) */
  marginTopPx: number;
  /** Bottom margin of the element */
  marginBottomPx: number;
  /** Minimum height of following content that should stay with this heading (keep-with-next) */
  footnoteIds: string[];
}

export interface BlockPlacement {
  index: number;
  pageIndex: number;
  /** Extra margin-top (px) to add so the block sits cleanly at the top of its target page */
  extraTopPushPx: number;
}

export interface PageAllocation {
  pageIndex: number;
  footnoteIds: string[];
  footnoteAreaHeightPx: number;
  usedHeightPx: number;
}

export interface PaginationResult {
  pageCount: number;
  placements: BlockPlacement[];
  pages: PageAllocation[];
  footnotePageMap: Record<string, number>;
}

/**
 * Deterministic multi-page flow algorithm inspired by Microsoft Word:
 * - Honors explicit manual page breaks (`kind === 'pageBreak'`)
 * - Reserves space at the bottom of each page for footnotes referenced on that page
 * - Implements keep-with-next for headings (`h1`/`h2`/`h3`) so headings are never
 *   orphaned at the bottom of a page separated from their opening paragraph
 * - Never loses or clips blocks; pushes overflowing blocks cleanly to the top of the next page
 */
export function computePaginationPlan(
  blocks: BlockMeasureInput[],
  geometry: PageGeometryPx,
  footnoteTextById: Record<string, string>
): PaginationResult {
  if (blocks.length === 0) {
    return {
      pageCount: 1,
      placements: [],
      pages: [{ pageIndex: 0, footnoteIds: [], footnoteAreaHeightPx: 0, usedHeightPx: 0 }],
      footnotePageMap: {},
    };
  }

  const pages: PageAllocation[] = [
    { pageIndex: 0, footnoteIds: [], footnoteAreaHeightPx: 0, usedHeightPx: 0 },
  ];
  const placements: BlockPlacement[] = [];
  const footnotePageMap: Record<string, number> = {};

  let pageIndex = 0;
  let currentY = 0; // Offset within the current page's content box (0..baseContentHeight)
  let prevMarginBottom = 0;

  const ensurePage = (idx: number): PageAllocation => {
    while (pages.length <= idx) {
      pages.push({
        pageIndex: pages.length,
        footnoteIds: [],
        footnoteAreaHeightPx: 0,
        usedHeightPx: 0,
      });
    }
    return pages[idx];
  };

  const addedFootnoteHeightForPage = (page: PageAllocation, newIds: string[]): number => {
    let extra = 0;
    let count = page.footnoteIds.length;
    const seen = new Set(page.footnoteIds);
    for (const id of newIds) {
      if (seen.has(id)) continue;
      seen.add(id);
      if (count === 0) extra += FOOTNOTE_SEPARATOR_RESERVE_PX;
      extra += estimateFootnoteLineHeightPx(footnoteTextById[id] || '', geometry.contentWidth);
      count++;
    }
    return extra;
  };

  const pushToNextPage = (): number => {
    const remainingCurrentPage = Math.max(0, geometry.pageHeight - geometry.marginTop - currentY);
    const neededPush = remainingCurrentPage + geometry.gap + geometry.marginTop;
    pageIndex += 1;
    ensurePage(pageIndex);
    currentY = 0;
    prevMarginBottom = 0;
    return Math.max(0, Math.round(neededPush));
  };

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    const page = ensurePage(pageIndex);

    // Explicit manual page break: advance following block to a fresh page
    if (block.kind === 'pageBreak') {
      placements.push({ index: block.index, pageIndex, extraTopPushPx: 0 });
      const breakTotalHeight = currentY + Math.max(prevMarginBottom, block.marginTopPx) + block.heightPx;
      const remainingCurrentPage = Math.max(0, geometry.pageHeight - geometry.marginTop - breakTotalHeight);
      const breakPush = remainingCurrentPage + geometry.gap + geometry.marginTop;
      if (i < blocks.length - 1) {
        pageIndex += 1;
        ensurePage(pageIndex);
        currentY = 0;
        prevMarginBottom = 0;
        pendingManualBreakPush = Math.round(breakPush);
      }
      continue;
    }

    let extraTopPushPx = 0;
    if (pendingManualBreakPush > 0) {
      extraTopPushPx = Math.max(0, pendingManualBreakPush);
      pendingManualBreakPush = 0;
    } else {
      // Collapsed margin between previous block and this block when continuing on the same page
      const effectiveGap = currentY === 0 ? 0 : Math.max(prevMarginBottom, block.marginTopPx);
      const projectedTop = currentY + effectiveGap;
      const fnExtra = addedFootnoteHeightForPage(page, block.footnoteIds);
      const availableHeight = geometry.baseContentHeight - (page.footnoteAreaHeightPx + fnExtra);

      let shouldWrap = false;
      if (currentY > 0) {
        // Basic overflow check: does this block fit inside available page height?
        if (projectedTop + block.heightPx > availableHeight + 0.5) {
          shouldWrap = true;
        }
        // Keep-with-next rule for headings: don't orphan a heading (or heading+subheading pair) at the bottom of a page
        if (!shouldWrap && block.kind === 'heading' && i + 1 < blocks.length) {
          let lookaheadExtra = 0;
          let prevBottom = block.marginBottomPx;
          const lookaheadIds: string[] = [...block.footnoteIds];
          for (let j = i + 1; j < Math.min(blocks.length, i + 3); j++) {
            const next = blocks[j];
            if (next.kind === 'pageBreak') break;
            const nextGap = Math.max(prevBottom, next.marginTopPx);
            const slice = next.kind === 'heading' ? next.heightPx : Math.min(next.heightPx, 64);
            lookaheadExtra += nextGap + slice;
            lookaheadIds.push(...next.footnoteIds);
            prevBottom = next.marginBottomPx;
            if (next.kind !== 'heading') break;
          }
          if (lookaheadExtra > 0) {
            const nextFnExtra = addedFootnoteHeightForPage(page, lookaheadIds);
            const availWithNext = geometry.baseContentHeight - (page.footnoteAreaHeightPx + nextFnExtra);
            if (projectedTop + block.heightPx + lookaheadExtra > availWithNext + 0.5) {
              shouldWrap = true;
            }
          }
        }
      }

      if (shouldWrap) {
        extraTopPushPx = pushToNextPage();
      } else {
        currentY = projectedTop;
      }
    }

    // Record block on its final assigned page
    const assignedPage = ensurePage(pageIndex);
    for (const id of block.footnoteIds) {
      if (!assignedPage.footnoteIds.includes(id)) {
        const extra = addedFootnoteHeightForPage(assignedPage, [id]);
        assignedPage.footnoteIds.push(id);
        assignedPage.footnoteAreaHeightPx += extra;
        footnotePageMap[id] = pageIndex;
      }
    }

    placements.push({
      index: block.index,
      pageIndex,
      extraTopPushPx,
    });

    currentY += block.heightPx;
    prevMarginBottom = block.marginBottomPx;
    assignedPage.usedHeightPx = currentY;
  }

  return {
    pageCount: pages.length,
    placements,
    pages,
    footnotePageMap,
  };
}

// Local helper flag scoped safely per call using closure reset:
let pendingManualBreakPush = 0;

/**
 * Re-entry-safe wrapper around computePaginationPlan.
 */
export function calculateDocumentPagination(
  blocks: BlockMeasureInput[],
  geometry: PageGeometryPx,
  footnoteTextById: Record<string, string>
): PaginationResult {
  pendingManualBreakPush = 0;
  try {
    return computePaginationPlan(blocks, geometry, footnoteTextById);
  } finally {
    pendingManualBreakPush = 0;
  }
}
