import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  BookMarked,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  FilePlus2,
  FileText,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Image as ImageIcon,
  IndentDecrease,
  IndentIncrease,
  Italic,
  LayoutTemplate,
  Link2,
  List,
  ListOrdered,
  Palette,
  PanelLeft,
  Pilcrow,
  Plus,
  Quote,
  Redo2,
  RefreshCw,
  StickyNote,
  Table as TableIcon,
  Trash2,
  Underline,
  Undo2,
  Unlink,
} from 'lucide-react';
import { countManuscriptMetrics } from '../../lib/editorialUtils';
import {
  ACADEMIC_SECTION_TEMPLATES,
  ALLOWED_FONT_FAMILIES,
  ALLOWED_FONT_SIZES_PT,
  ALLOWED_LINE_SPACINGS,
  autoFormatAcademicManuscriptHtml,
  composeDocumentHtml,
  extractDocumentState,
  extractManuscriptPlainText,
  extractNotePlainText,
  formatPastedManuscriptContent,
  renumberManuscriptNotes,
  sanitizeColorHex,
  sanitizeLinkUrl,
  sanitizeManuscriptHtml,
  sanitizeNoteHtml,
  type ManuscriptNote,
  type NoteKind,
  type TextAlignment,
} from '../../lib/manuscriptHtml';
import {
  calculateDocumentPagination,
  getPageGeometryPx,
  toRomanLower,
  type BlockMeasureInput,
  type DocumentPageLayout,
  type PaginationResult,
} from '../../lib/pagination';
import { DashboardModal } from '../dashboard/DashboardModal';
import { InlineNoteContent } from './FormattedManuscriptRenderer';
import { PageLayoutPanel } from './PageLayoutPanel';
import { PrintLayoutPreview } from './PrintLayoutPreview';

export type DraftAutoSaveState = 'idle' | 'saving' | 'saved' | 'error';

interface ManuscriptEditorProps {
  id?: string;
  label?: string;
  value: string;
  onChange: (nextValue: string) => void;
  titleForPreview?: string;
  authorForPreview?: string;
  coAuthorsForPreview?: string;
  institutionForPreview?: string;
  categoryForPreview?: string;
  abstractForPreview?: string;
  keywordsForPreview?: string;
  autoSaveState?: DraftAutoSaveState;
  lastSavedAtLabel?: string;
  placeholder?: string;
  minHeightClass?: string;
  required?: boolean;
}

interface OutlineItem {
  index: number;
  level: 'title' | 'h1' | 'h2' | 'h3';
  text: string;
  pageNumber: number;
}

const MAX_HISTORY = 60;
const BLOCK_SELECTOR = 'h1, h2, h3, p, blockquote, li, td, th';

const TEXT_COLOR_SWATCHES = [
  { label: 'Default Black', hex: '#1a1a1a' },
  { label: 'Charcoal', hex: '#374151' },
  { label: 'Academic Navy', hex: '#0b192c' },
  { label: 'Royal Blue', hex: '#1e3a8a' },
  { label: 'Burgundy', hex: '#7f1d1d' },
  { label: 'Forest Green', hex: '#14532d' },
  { label: 'Antique Gold', hex: '#854d0e' },
  { label: 'Muted Slate', hex: '#475569' },
] as const;

const HIGHLIGHT_SWATCHES = [
  { label: 'None', hex: '' },
  { label: 'Soft Yellow', hex: '#fef08a' },
  { label: 'Soft Mint', hex: '#bbf7d0' },
  { label: 'Soft Blue', hex: '#bfdbfe' },
  { label: 'Soft Rose', hex: '#fecdd3' },
  { label: 'Soft Grey', hex: '#e5e7eb' },
] as const;

function generateNoteId(kind: NoteKind): string {
  const prefix = kind === 'endnote' ? 'en' : 'fn';
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function closestElement(node: Node | null, selector: string, boundary: HTMLElement): HTMLElement | null {
  let curr: Node | null = node;
  while (curr && curr !== boundary) {
    if (curr.nodeType === Node.ELEMENT_NODE) {
      const el = curr as HTMLElement;
      if (el.matches(selector)) return el;
    }
    curr = curr.parentNode;
  }
  return null;
}

function cloneSafeRange(editor: HTMLElement): Range | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);
  if (!editor.contains(range.commonAncestorContainer)) return null;
  return range.cloneRange();
}

function restoreRange(editor: HTMLElement, saved: Range | null): Range | null {
  editor.focus();
  const sel = window.getSelection();
  if (!sel) return null;
  if (saved) {
    sel.removeAllRanges();
    sel.addRange(saved);
    return saved;
  }
  const range = document.createRange();
  range.selectNodeContents(editor);
  range.collapse(false);
  sel.removeAllRanges();
  sel.addRange(range);
  return range;
}

function buildHtmlFragment(html: string): DocumentFragment {
  const template = document.createElement('template');
  template.innerHTML = html;
  return template.content;
}

function isValidImageUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && parsed.hostname.includes('.');
  } catch {
    return false;
  }
}

/**
 * Finds a plain-text URL immediately before the caret and converts it into a
 * live clickable <a> element inside the contentEditable editor.
 */
function autolinkBeforeCaret(editor: HTMLElement): boolean {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) return false;
  const range = sel.getRangeAt(0);
  if (!editor.contains(range.startContainer)) return false;
  if (range.startContainer.nodeType !== Node.TEXT_NODE) return false;
  if (closestElement(range.startContainer, 'a', editor)) return false;

  const textNode = range.startContainer as Text;
  const textBefore = textNode.data.slice(0, range.startOffset);
  const match = textBefore.match(
    /(?:^|[\s(])((?:https?:\/\/[^\s<>"']+|www\.[a-z0-9-]+(?:\.[a-z0-9-]+)+[^\s<>"']*|doi\s*:\s*10\.\d{4,9}\/[^\s<>"']+|10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+))$/i
  );
  if (!match) return false;

  let rawUrl = match[1];
  let trailing = '';
  while (rawUrl.length > 0 && /[.,;:!?)]/.test(rawUrl[rawUrl.length - 1])) {
    const ch = rawUrl[rawUrl.length - 1];
    if (ch === ')') {
      const opens = (rawUrl.match(/\(/g) || []).length;
      const closes = (rawUrl.match(/\)/g) || []).length;
      if (closes <= opens) break;
    }
    trailing = ch + trailing;
    rawUrl = rawUrl.slice(0, -1);
  }

  const safeHref = sanitizeLinkUrl(rawUrl);
  if (!safeHref) return false;

  const startOffset = range.startOffset - match[1].length;
  const endOffset = startOffset + rawUrl.length;
  const urlRange = document.createRange();
  urlRange.setStart(textNode, startOffset);
  urlRange.setEnd(textNode, endOffset);

  const anchor = document.createElement('a');
  anchor.href = safeHref;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.textContent = rawUrl;

  urlRange.deleteContents();
  urlRange.insertNode(anchor);

  const afterNode = anchor.nextSibling;
  const nextRange = document.createRange();
  if (afterNode && afterNode.nodeType === Node.TEXT_NODE) {
    nextRange.setStart(afterNode, trailing.length);
  } else {
    nextRange.setStartAfter(anchor);
  }
  nextRange.collapse(true);
  sel.removeAllRanges();
  sel.addRange(nextRange);
  return true;
}

/**
 * Updates footnote/endnote superscript labels in the live DOM in document order
 * WITHOUT rewriting editor.innerHTML (preserves user caret & undo stability).
 */
function syncSuperscriptLabelsInDom(editor: HTMLElement, notes: ManuscriptNote[]): void {
  const fnLookup = new Set(notes.filter((n) => n.kind === 'footnote').map((n) => n.id));
  let fnIdx = 0;
  let enIdx = 0;
  const markers = Array.from(editor.querySelectorAll<HTMLElement>('sup[data-footnote-id]'));
  for (const el of markers) {
    const id = el.getAttribute('data-footnote-id') || '';
    const isEndnote = el.getAttribute('data-note-type') === 'endnote' && !fnLookup.has(id);
    if (isEndnote) {
      enIdx += 1;
      const desired = toRomanLower(enIdx);
      if (el.textContent !== desired) el.textContent = desired;
    } else {
      fnIdx += 1;
      const desired = String(fnIdx);
      if (el.textContent !== desired) el.textContent = desired;
    }
  }
}

export function ManuscriptEditor({
  id = 'manuscript-content-editor',
  label = 'Full Manuscript Content *',
  value,
  onChange,
  titleForPreview,
  authorForPreview,
  coAuthorsForPreview,
  institutionForPreview,
  categoryForPreview,
  abstractForPreview,
  keywordsForPreview,
  autoSaveState = 'idle',
  lastSavedAtLabel,
  placeholder = 'Write or paste your complete research paper here. Content automatically flows across A4 pages with footnotes, headings, tables, and clickable links preserved...',
}: ManuscriptEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const lastEmittedRef = useRef<string | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const paginationRafRef = useRef<number | null>(null);

  const sectionMenuRef = useRef<HTMLDivElement | null>(null);
  const colorMenuRef = useRef<HTMLDivElement | null>(null);
  const highlightMenuRef = useRef<HTMLDivElement | null>(null);

  const initialParsed = useMemo(() => extractDocumentState(value), []); // eslint-disable-line react-hooks/exhaustive-deps

  const [footnotes, setFootnotes] = useState<ManuscriptNote[]>(initialParsed.footnotes);
  const [endnotes, setEndnotes] = useState<ManuscriptNote[]>(initialParsed.endnotes);
  const [layout, setLayout] = useState<DocumentPageLayout>(initialParsed.layout);

  const footnotesRef = useRef<ManuscriptNote[]>(initialParsed.footnotes);
  const endnotesRef = useRef<ManuscriptNote[]>(initialParsed.endnotes);
  const layoutRef = useRef<DocumentPageLayout>(initialParsed.layout);
  footnotesRef.current = footnotes;
  endnotesRef.current = endnotes;
  layoutRef.current = layout;

  const historyRef = useRef<{ stack: string[]; index: number }>({
    stack: [composeDocumentHtml(initialParsed)],
    index: 0,
  });

  const [historyMeta, setHistoryMeta] = useState({ canUndo: false, canRedo: false });
  const [previewOpen, setPreviewOpen] = useState(false);
  const [layoutPanelOpen, setLayoutPanelOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [sectionMenuOpen, setSectionMenuOpen] = useState(false);
  const [colorMenuOpen, setColorMenuOpen] = useState(false);
  const [highlightMenuOpen, setHighlightMenuOpen] = useState(false);

  // Zoom / Fit mode so full A4 pages remain comfortably visible inside split layouts
  const [zoomMode, setZoomMode] = useState<'fit' | '75' | '100'>('fit');
  const [workspaceWidth, setWorkspaceWidth] = useState(840);

  // Live Pagination & Navigation State
  const [pagination, setPagination] = useState<PaginationResult>({
    pageCount: 1,
    placements: [],
    pages: [{ pageIndex: 0, footnoteIds: [], footnoteAreaHeightPx: 0, usedHeightPx: 0 }],
    footnotePageMap: {},
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [outline, setOutline] = useState<OutlineItem[]>([]);

  // Contextual active states
  const [activeBlockTag, setActiveBlockTag] = useState<string>('p');
  const [activeFormats, setActiveFormats] = useState({ bold: false, italic: false, underline: false });
  const [activeAlign, setActiveAlign] = useState<TextAlignment>('justify');
  const [activeLineSpacing, setActiveLineSpacing] = useState<string>('1.5');
  const [activeFontFamily, setActiveFontFamily] = useState<string>('Times New Roman');
  const [activeFontSizePt, setActiveFontSizePt] = useState<string>('12');
  const [activeLink, setActiveLink] = useState<{ el: HTMLAnchorElement; href: string; text: string } | null>(null);
  const [inTable, setInTable] = useState(false);

  // Link modal state
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkUrlInput, setLinkUrlInput] = useState('');
  const [linkTextInput, setLinkTextInput] = useState('');
  const [linkError, setLinkError] = useState('');
  const editingLinkElRef = useRef<HTMLAnchorElement | null>(null);

  // Table modal state
  const [tableModalOpen, setTableModalOpen] = useState(false);
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);
  const [tableIncludeHeader, setTableIncludeHeader] = useState(true);

  // Image modal state (safe HTTPS/HTTP URL only — no file upload picker!)
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [imageAltInput, setImageAltInput] = useState('');
  const [imageCaptionInput, setImageCaptionInput] = useState('');
  const [imageError, setImageError] = useState('');

  // Footnote / Endnote modal state (mini rich-text editor with hyperlink support)
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [noteModalKind, setNoteModalKind] = useState<NoteKind>('footnote');
  const [noteModalEditingId, setNoteModalEditingId] = useState<string | null>(null);
  const [noteModalInitialHtml, setNoteModalInitialHtml] = useState('');
  const [noteError, setNoteError] = useState('');
  const [noteActiveFormats, setNoteActiveFormats] = useState({
    bold: false,
    italic: false,
    underline: false,
  });
  const [noteActiveLink, setNoteActiveLink] = useState<{
    el: HTMLAnchorElement;
    href: string;
    text: string;
  } | null>(null);
  const [noteLinkBarOpen, setNoteLinkBarOpen] = useState(false);
  const [noteLinkTextInput, setNoteLinkTextInput] = useState('');
  const [noteLinkUrlInput, setNoteLinkUrlInput] = useState('');
  const [noteLinkError, setNoteLinkError] = useState('');
  const noteEditorRef = useRef<HTMLDivElement | null>(null);
  const savedNoteRangeRef = useRef<Range | null>(null);
  const editingNoteLinkElRef = useRef<HTMLAnchorElement | null>(null);

  const metrics = useMemo(() => countManuscriptMetrics(value), [value]);
  const geometry = useMemo(() => getPageGeometryPx(layout), [layout]);

  const effectiveZoom = useMemo(() => {
    if (zoomMode === '100') return 1;
    if (zoomMode === '75') return 0.75;
    const avail = Math.max(300, workspaceWidth - 40);
    if (avail >= geometry.pageWidth) return 1;
    return Math.max(0.34, Math.min(1, avail / geometry.pageWidth));
  }, [zoomMode, workspaceWidth, geometry.pageWidth]);

  // Measure workspace width for clean Fit scaling
  useEffect(() => {
    const ws = workspaceRef.current;
    if (!ws) return;
    const updateWidth = () => setWorkspaceWidth(ws.clientWidth || 840);
    updateWidth();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateWidth);
      return () => window.removeEventListener('resize', updateWidth);
    }
    const ro = new ResizeObserver(updateWidth);
    ro.observe(ws);
    return () => ro.disconnect();
  }, []);

  const updateHistoryMeta = useCallback(() => {
    const { stack, index } = historyRef.current;
    setHistoryMeta({
      canUndo: index > 0,
      canRedo: index < stack.length - 1,
    });
  }, []);

  const pushHistory = useCallback(
    (snapshot: string) => {
      const h = historyRef.current;
      if (h.stack[h.index] === snapshot) return;
      const sliced = h.stack.slice(0, h.index + 1);
      sliced.push(snapshot);
      if (sliced.length > MAX_HISTORY) sliced.shift();
      historyRef.current = { stack: sliced, index: sliced.length - 1 };
      updateHistoryMeta();
    },
    [updateHistoryMeta]
  );

  // Core dynamic A4 pagination pass — measures real rendered heights, applies
  // non-destructive marginTop offsets, allocates footnotes to exact pages, and builds Outline!
  const runPagination = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;

    const children = Array.from(editor.children) as HTMLElement[];
    // Reset previous pagination offsets so measurements reflect true content height
    for (const child of children) {
      if (child.dataset.pagePushed === 'true') {
        child.style.marginTop = '';
        delete child.dataset.pagePushed;
      }
    }

    const fnTextMap: Record<string, string> = {};
    for (const n of footnotesRef.current) fnTextMap[n.id] = n.text;

    const inputs: BlockMeasureInput[] = children.map((el, index) => {
      const st = getComputedStyle(el);
      const isPageBreak = el.tagName === 'HR' && el.getAttribute('data-page-break') === 'true';
      const isHeading = el.tagName === 'H1' || el.tagName === 'H2' || el.tagName === 'H3';
      const fnIds: string[] = [];
      if (el.matches('sup[data-footnote-id]') && el.getAttribute('data-note-type') !== 'endnote') {
        const ownId = el.getAttribute('data-footnote-id') || '';
        if (ownId) fnIds.push(ownId);
      }
      for (const s of Array.from(el.querySelectorAll('sup[data-footnote-id]'))) {
        if (s.getAttribute('data-note-type') !== 'endnote') {
          const sid = s.getAttribute('data-footnote-id') || '';
          if (sid && !fnIds.includes(sid)) fnIds.push(sid);
        }
      }

      return {
        index,
        kind: isPageBreak ? 'pageBreak' : isHeading ? 'heading' : 'block',
        heightPx: el.getBoundingClientRect().height / (effectiveZoom || 1),
        marginTopPx: parseFloat(st.marginTop) || 0,
        marginBottomPx: parseFloat(st.marginBottom) || 0,
        footnoteIds: fnIds,
      };
    });

    const plan = calculateDocumentPagination(inputs, geometry, fnTextMap);
    const nextOutline: OutlineItem[] = [];

    for (const placement of plan.placements) {
      const el = children[placement.index];
      if (!el) continue;
      if (placement.extraTopPushPx > 0) {
        el.style.marginTop = `${placement.extraTopPushPx}px`;
        el.dataset.pagePushed = 'true';
      }
      if (el.tagName === 'H1' || el.tagName === 'H2' || el.tagName === 'H3') {
        const text = (el.textContent || '').trim();
        if (text) {
          const level =
            el.getAttribute('data-role') === 'title'
              ? 'title'
              : (el.tagName.toLowerCase() as 'h1' | 'h2' | 'h3');
          nextOutline.push({
            index: placement.index,
            level,
            text,
            pageNumber: placement.pageIndex + 1,
          });
        }
      }
    }

    setPagination(plan);
    setOutline(nextOutline);
    setCurrentPage((prev) => Math.max(1, Math.min(plan.pageCount, prev)));
  }, [geometry, effectiveZoom]);

  const schedulePagination = useCallback(() => {
    if (paginationRafRef.current !== null) {
      window.cancelAnimationFrame(paginationRafRef.current);
    }
    paginationRafRef.current = window.requestAnimationFrame(() => {
      paginationRafRef.current = null;
      runPagination();
    });
  }, [runPagination]);

  useLayoutEffect(() => {
    schedulePagination();
  }, [geometry, footnotes, endnotes, effectiveZoom, schedulePagination]);

  const emitFullDocument = useCallback(
    (
      nextNotes?: { footnotes?: ManuscriptNote[]; endnotes?: ManuscriptNote[]; layout?: DocumentPageLayout },
      recordImmediate = false
    ) => {
      const editor = editorRef.current;
      if (!editor) return;

      const raw = editor.innerHTML;
      const hasStructural = Boolean(editor.querySelector('table, hr, figure, sup[data-footnote-id]'));
      const plain = extractManuscriptPlainText(raw);
      const cleanBody = !plain && !hasStructural ? '' : sanitizeManuscriptHtml(raw);

      if (!cleanBody && (editor.innerHTML === '<br>' || editor.innerHTML === '<p><br></p>')) {
        editor.innerHTML = '';
      }

      const fnList = nextNotes?.footnotes ?? footnotesRef.current;
      const enList = nextNotes?.endnotes ?? endnotesRef.current;
      const lay = nextNotes?.layout ?? layoutRef.current;

      const synced = renumberManuscriptNotes(cleanBody, fnList, enList);
      footnotesRef.current = synced.footnotes;
      endnotesRef.current = synced.endnotes;
      layoutRef.current = lay;
      setFootnotes(synced.footnotes);
      setEndnotes(synced.endnotes);
      syncSuperscriptLabelsInDom(editor, [...synced.footnotes, ...synced.endnotes]);

      const composed =
        !cleanBody && synced.footnotes.length === 0 && synced.endnotes.length === 0
          ? ''
          : composeDocumentHtml({
              bodyHtml: synced.bodyHtml,
              footnotes: synced.footnotes,
              endnotes: synced.endnotes,
              layout: lay,
            });

      lastEmittedRef.current = composed;
      onChange(composed);

      if (recordImmediate) {
        if (typingTimerRef.current !== null) {
          window.clearTimeout(typingTimerRef.current);
          typingTimerRef.current = null;
        }
        pushHistory(composed);
      } else {
        if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
        typingTimerRef.current = window.setTimeout(() => {
          pushHistory(composed);
          typingTimerRef.current = null;
        }, 450);
      }

      schedulePagination();
    },
    [onChange, pushHistory, schedulePagination]
  );

  // Sync external value changes (initial load, draft resume, revision load)
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    if (value === lastEmittedRef.current) return;

    const extracted = extractDocumentState(value);
    if (editor.innerHTML !== extracted.bodyHtml) {
      editor.innerHTML = extracted.bodyHtml;
    }
    setFootnotes(extracted.footnotes);
    setEndnotes(extracted.endnotes);
    setLayout(extracted.layout);
    footnotesRef.current = extracted.footnotes;
    endnotesRef.current = extracted.endnotes;
    layoutRef.current = extracted.layout;
    lastEmittedRef.current = value;
    historyRef.current = { stack: [composeDocumentHtml(extracted)], index: 0 };
    updateHistoryMeta();
    setActiveLink(null);
    setInTable(false);
    schedulePagination();
  }, [value, updateHistoryMeta, schedulePagination]);

  const refreshToolbarState = useCallback(() => {
    const editor = editorRef.current;
    const sel = window.getSelection();
    if (!editor || !sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (!editor.contains(range.commonAncestorContainer)) return;

    const anchorNode = sel.anchorNode;
    const block = closestElement(anchorNode, 'h1, h2, h3, blockquote, p', editor);
    setActiveBlockTag(block ? block.tagName.toLowerCase() : 'p');

    const alignTarget = closestElement(anchorNode, BLOCK_SELECTOR, editor);
    const alignVal = alignTarget?.getAttribute('data-align') || alignTarget?.style.textAlign || 'justify';
    setActiveAlign(
      alignVal === 'center' || alignVal === 'right' || alignVal === 'left' ? alignVal : 'justify'
    );

    const ls = alignTarget?.getAttribute('data-line-spacing') || layoutRef.current.defaultLineSpacing || '1.5';
    setActiveLineSpacing(ls);

    const styledSpan = closestElement(anchorNode, 'span[data-font], span[data-size]', editor);
    setActiveFontFamily(styledSpan?.getAttribute('data-font') || 'Times New Roman');
    setActiveFontSizePt(styledSpan?.getAttribute('data-size') || '12');

    const linkEl = closestElement(anchorNode, 'a', editor) as HTMLAnchorElement | null;
    if (linkEl && linkEl.getAttribute('href')) {
      setActiveLink({
        el: linkEl,
        href: sanitizeLinkUrl(linkEl.getAttribute('href') || '') || linkEl.getAttribute('href') || '',
        text: linkEl.textContent || '',
      });
    } else {
      setActiveLink(null);
    }

    setInTable(Boolean(closestElement(anchorNode, 'td, th', editor)));

    try {
      setActiveFormats({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
      });
    } catch {
      // Ignore unsupported environments
    }
  }, []);

  useEffect(() => {
    const handleSelectionChange = () => refreshToolbarState();
    document.addEventListener('selectionchange', handleSelectionChange);
    return () => {
      document.removeEventListener('selectionchange', handleSelectionChange);
      if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
      if (paginationRafRef.current !== null) window.cancelAnimationFrame(paginationRafRef.current);
    };
  }, [refreshToolbarState]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (sectionMenuRef.current && !sectionMenuRef.current.contains(target)) setSectionMenuOpen(false);
      if (colorMenuRef.current && !colorMenuRef.current.contains(target)) setColorMenuOpen(false);
      if (highlightMenuRef.current && !highlightMenuRef.current.contains(target)) setHighlightMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Track current page from vertical scroll position
  const handleWorkspaceScroll = () => {
    const ws = workspaceRef.current;
    if (!ws) return;
    const approxY = ws.scrollTop / (effectiveZoom || 1);
    const pageIdx = Math.floor((approxY + geometry.pageHeight * 0.25) / geometry.stride);
    setCurrentPage(Math.max(1, Math.min(pagination.pageCount, pageIdx + 1)));
  };

  const jumpToPage = (pageNum: number) => {
    const ws = workspaceRef.current;
    if (!ws) return;
    const clamped = Math.max(1, Math.min(pagination.pageCount, pageNum));
    const targetY = (clamped - 1) * geometry.stride * effectiveZoom;
    ws.scrollTo({ top: Math.max(0, targetY), behavior: 'smooth' });
    setCurrentPage(clamped);
  };

  const jumpToOutlineItem = (item: OutlineItem) => {
    const editor = editorRef.current;
    if (!editor) return;
    const el = editor.children[item.index] as HTMLElement | undefined;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setCurrentPage(item.pageNumber);
    } else {
      jumpToPage(item.pageNumber);
    }
  };

  const applySnapshot = useCallback(
    (snapshot: string) => {
      const editor = editorRef.current;
      if (!editor) return;
      const extracted = extractDocumentState(snapshot);
      editor.innerHTML = extracted.bodyHtml;
      setFootnotes(extracted.footnotes);
      setEndnotes(extracted.endnotes);
      setLayout(extracted.layout);
      footnotesRef.current = extracted.footnotes;
      endnotesRef.current = extracted.endnotes;
      layoutRef.current = extracted.layout;
      lastEmittedRef.current = snapshot;
      onChange(snapshot);
      updateHistoryMeta();
      editor.focus();
      refreshToolbarState();
      schedulePagination();
    },
    [onChange, updateHistoryMeta, refreshToolbarState, schedulePagination]
  );

  const handleUndo = useCallback(() => {
    const h = historyRef.current;
    if (h.index <= 0) return;
    h.index -= 1;
    applySnapshot(h.stack[h.index]);
  }, [applySnapshot]);

  const handleRedo = useCallback(() => {
    const h = historyRef.current;
    if (h.index >= h.stack.length - 1) return;
    h.index += 1;
    applySnapshot(h.stack[h.index]);
  }, [applySnapshot]);

  const ensureParagraphSeparator = () => {
    try {
      document.execCommand('defaultParagraphSeparator', false, 'p');
    } catch {
      // Ignore
    }
  };

  const runExecFormat = (command: string, val?: string) => {
    const editor = editorRef.current;
    if (!editor) return;
    restoreRange(editor, cloneSafeRange(editor) || savedRangeRef.current);
    ensureParagraphSeparator();
    try {
      document.execCommand(command, false, val);
    } catch {
      // Ignore
    }
    emitFullDocument(undefined, true);
    refreshToolbarState();
  };

  const applyInlineSpanStyle = (patch: {
    color?: string;
    backgroundColor?: string;
    fontFamily?: string;
    fontSizePt?: number;
  }) => {
    const editor = editorRef.current;
    if (!editor) return;
    const range = restoreRange(editor, cloneSafeRange(editor) || savedRangeRef.current);
    if (!range) return;

    const span = document.createElement('span');
    if (patch.color) {
      const hex = sanitizeColorHex(patch.color);
      if (hex) {
        span.setAttribute('data-color', hex);
        span.style.color = hex;
      }
    }
    if (patch.backgroundColor) {
      const hex = sanitizeColorHex(patch.backgroundColor);
      if (hex) {
        span.setAttribute('data-bg', hex);
        span.style.backgroundColor = hex;
      }
    }
    if (patch.fontFamily) {
      span.setAttribute('data-font', patch.fontFamily);
      span.style.fontFamily = `'${patch.fontFamily}', serif`;
    }
    if (patch.fontSizePt) {
      span.setAttribute('data-size', String(patch.fontSizePt));
      span.style.fontSize = `${patch.fontSizePt}pt`;
    }

    if (range.collapsed) {
      // Apply to nearest existing span or unwrap nicely around a word placeholder
      const targetBlock = closestElement(range.startContainer, BLOCK_SELECTOR, editor);
      if (targetBlock && (patch.fontFamily || patch.fontSizePt)) {
        const inner = targetBlock.innerHTML;
        if (inner && inner !== '<br>') {
          span.innerHTML = inner;
          targetBlock.innerHTML = '';
          targetBlock.appendChild(span);
        }
      }
    } else {
      try {
        const extracted = range.extractContents();
        span.appendChild(extracted);
        range.insertNode(span);
        const nextRange = document.createRange();
        nextRange.selectNodeContents(span);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(nextRange);
      } catch {
        // Ignore complex cross-block wrap errors gracefully
      }
    }

    emitFullDocument(undefined, true);
    refreshToolbarState();
  };

  const applyBlockTag = (targetTag: 'h1' | 'h2' | 'h3' | 'p' | 'blockquote') => {
    const editor = editorRef.current;
    if (!editor) return;
    const range = restoreRange(editor, cloneSafeRange(editor) || savedRangeRef.current);
    if (!range) return;

    ensureParagraphSeparator();
    if (editor.innerHTML.trim() === '') {
      const el = document.createElement(targetTag);
      el.innerHTML = '<br />';
      editor.appendChild(el);
      const next = document.createRange();
      next.setStart(el, 0);
      next.collapse(true);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(next);
      emitFullDocument(undefined, true);
      refreshToolbarState();
      return;
    }

    try {
      document.execCommand('formatBlock', false, `<${targetTag}>`);
    } catch {
      try {
        document.execCommand('formatBlock', false, targetTag);
      } catch {
        // Ignore
      }
    }
    emitFullDocument(undefined, true);
    refreshToolbarState();
  };

  const applyAlignment = (align: TextAlignment) => {
    const editor = editorRef.current;
    if (!editor) return;
    const range = restoreRange(editor, cloneSafeRange(editor) || savedRangeRef.current);
    if (!range) return;

    const blocks = Array.from(editor.querySelectorAll<HTMLElement>(BLOCK_SELECTOR)).filter((el) =>
      range.intersectsNode(el)
    );
    const targets = blocks.length > 0 ? blocks : [closestElement(range.startContainer, BLOCK_SELECTOR, editor)].filter(Boolean) as HTMLElement[];

    for (const el of targets) {
      if (align === 'left') el.setAttribute('data-align', 'left');
      else el.setAttribute('data-align', align);
    }

    setActiveAlign(align);
    emitFullDocument(undefined, true);
    refreshToolbarState();
  };

  const applyLineSpacing = (spacing: string) => {
    const editor = editorRef.current;
    if (!editor) return;
    const range = restoreRange(editor, cloneSafeRange(editor) || savedRangeRef.current);
    if (!range) return;

    const blocks = Array.from(editor.querySelectorAll<HTMLElement>(BLOCK_SELECTOR)).filter((el) =>
      range.intersectsNode(el)
    );
    const targets = blocks.length > 0 ? blocks : [closestElement(range.startContainer, BLOCK_SELECTOR, editor)].filter(Boolean) as HTMLElement[];

    if (targets.length === 0) {
      const nextLayout: DocumentPageLayout = {
        ...layoutRef.current,
        defaultLineSpacing: spacing as DocumentPageLayout['defaultLineSpacing'],
      };
      setLayout(nextLayout);
      emitFullDocument({ layout: nextLayout }, true);
    } else {
      for (const el of targets) {
        el.setAttribute('data-line-spacing', spacing);
      }
      setActiveLineSpacing(spacing);
      emitFullDocument(undefined, true);
    }
    refreshToolbarState();
  };

  const applyIndentDelta = (delta: 1 | -1) => {
    const editor = editorRef.current;
    if (!editor) return;
    const range = restoreRange(editor, cloneSafeRange(editor) || savedRangeRef.current);
    if (!range) return;

    const blocks = Array.from(editor.querySelectorAll<HTMLElement>(BLOCK_SELECTOR)).filter((el) =>
      range.intersectsNode(el)
    );
    const targets = blocks.length > 0 ? blocks : [closestElement(range.startContainer, BLOCK_SELECTOR, editor)].filter(Boolean) as HTMLElement[];

    for (const el of targets) {
      const current = parseInt(el.getAttribute('data-indent') || '0', 10) || 0;
      const next = Math.max(0, Math.min(5, current + delta));
      if (next === 0) el.removeAttribute('data-indent');
      else el.setAttribute('data-indent', String(next));
    }

    emitFullDocument(undefined, true);
    refreshToolbarState();
  };

  const insertPageBreak = () => {
    const editor = editorRef.current;
    if (!editor) return;
    const range = restoreRange(editor, cloneSafeRange(editor) || savedRangeRef.current);
    const brEl = document.createElement('hr');
    brEl.setAttribute('data-page-break', 'true');
    const nextPara = document.createElement('p');
    nextPara.innerHTML = '<br />';

    const currentBlock = range
      ? closestElement(range.startContainer, 'h1, h2, h3, p, blockquote, ul, ol, table, figure', editor)
      : null;

    if (currentBlock && currentBlock.parentElement === editor) {
      currentBlock.insertAdjacentElement('afterend', brEl);
    } else {
      editor.appendChild(brEl);
    }
    brEl.insertAdjacentElement('afterend', nextPara);

    const sel = window.getSelection();
    const next = document.createRange();
    next.setStart(nextPara, 0);
    next.collapse(true);
    sel?.removeAllRanges();
    sel?.addRange(next);

    emitFullDocument(undefined, true);
    refreshToolbarState();
  };

  const insertAcademicSection = (headingLabel: string, level: 'h1' | 'h2') => {
    const editor = editorRef.current;
    if (!editor) return;
    const range = restoreRange(editor, savedRangeRef.current || cloneSafeRange(editor));
    const heading = document.createElement(level);
    heading.textContent = headingLabel;
    const bodyPara = document.createElement('p');
    bodyPara.innerHTML = '<br />';

    if (range) {
      const currentBlock = closestElement(range.startContainer, 'h1, h2, h3, p, blockquote, ul, ol, table', editor);
      if (currentBlock && currentBlock.parentElement === editor) {
        currentBlock.insertAdjacentElement('afterend', heading);
      } else {
        editor.appendChild(heading);
      }
    } else {
      editor.appendChild(heading);
    }
    heading.insertAdjacentElement('afterend', bodyPara);

    const nextRange = document.createRange();
    nextRange.setStart(bodyPara, 0);
    nextRange.collapse(true);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(nextRange);

    setSectionMenuOpen(false);
    emitFullDocument(undefined, true);
    refreshToolbarState();
  };

  // Intelligent Paste Handler (Word / Google Docs / Web / Plain Text)
  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const editor = editorRef.current;
    if (!editor) return;

    const clipboardHtml = e.clipboardData?.getData('text/html') || '';
    const clipboardText = e.clipboardData?.getData('text/plain') || '';
    if (!clipboardHtml && !clipboardText) return;

    e.preventDefault();
    const cleanHtml = formatPastedManuscriptContent(clipboardHtml, clipboardText);
    if (!cleanHtml) return;

    const existingPlain = extractManuscriptPlainText(editor.innerHTML).trim();
    const isRichMultiBlock = /<(?:h[1-3]|ul|ol|table|blockquote|pre|hr|figure)\b/i.test(cleanHtml);

    if (!existingPlain && isRichMultiBlock) {
      editor.innerHTML = cleanHtml;
      const nextRange = document.createRange();
      nextRange.selectNodeContents(editor);
      nextRange.collapse(false);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(nextRange);
      emitFullDocument(undefined, true);
      refreshToolbarState();
      return;
    }

    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) {
      editor.appendChild(buildHtmlFragment(cleanHtml));
    } else {
      const range = sel.getRangeAt(0);
      range.deleteContents();

      const isSingleSimpleParagraph =
        /^<p>([\s\S]*)<\/p>$/i.test(cleanHtml.trim()) &&
        !/<(?:h[1-6]|ul|ol|table|blockquote|hr|pre|figure)\b/i.test(cleanHtml) &&
        Boolean(closestElement(range.startContainer, 'p, h1, h2, h3, li, td, th, blockquote', editor));

      const htmlToInsert = isSingleSimpleParagraph
        ? cleanHtml.trim().replace(/^<p>([\s\S]*)<\/p>$/i, '$1')
        : cleanHtml;

      const fragment = buildHtmlFragment(htmlToInsert);
      const lastInserted = fragment.lastChild;
      range.insertNode(fragment);

      if (lastInserted) {
        const nextRange = document.createRange();
        nextRange.setStartAfter(lastInserted);
        nextRange.collapse(true);
        sel.removeAllRanges();
        sel.addRange(nextRange);
      }
    }

    emitFullDocument(undefined, true);
    refreshToolbarState();
  };

  const handleAutoFormatPaper = () => {
    const editor = editorRef.current;
    if (!editor) return;
    const raw = editor.innerHTML;
    if (!extractManuscriptPlainText(raw).trim()) return;
    const formatted = autoFormatAcademicManuscriptHtml(raw);
    if (!formatted || formatted === sanitizeManuscriptHtml(raw)) return;
    editor.innerHTML = formatted;
    emitFullDocument(undefined, true);
    refreshToolbarState();
  };

  const handleLayoutChange = (nextLayout: DocumentPageLayout) => {
    setLayout(nextLayout);
    layoutRef.current = nextLayout;
    emitFullDocument({ layout: nextLayout }, true);
  };

  // Click handler inside editor: inspect existing footnote/endnote markers!
  const handleEditorClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const fnMarker = target.closest?.('sup[data-footnote-id]') as HTMLElement | null;
    if (fnMarker) {
      e.preventDefault();
      const noteId = fnMarker.getAttribute('data-footnote-id') || '';
      const existing =
        footnotesRef.current.find((n) => n.id === noteId) ||
        endnotesRef.current.find((n) => n.id === noteId);
      if (existing) {
        openEditNoteModal(existing);
        return;
      }
    }
    refreshToolbarState();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) handleRedo();
      else handleUndo();
      return;
    }
    if (mod && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      handleRedo();
      return;
    }
    if (mod && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openLinkModal();
      return;
    }
    if (e.key === ' ' || e.key === 'Enter') {
      const editor = editorRef.current;
      if (editor && autolinkBeforeCaret(editor)) {
        emitFullDocument(undefined, true);
      }
    }
  };

  // Footnote & Endnote Controls (Rich Editor with Clickable Hyperlinks)
  const refreshNoteToolbarState = useCallback(() => {
    const noteEl = noteEditorRef.current;
    if (!noteEl) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) {
      setNoteActiveFormats({ bold: false, italic: false, underline: false });
      setNoteActiveLink(null);
      return;
    }
    const anchor = sel.anchorNode;
    if (!anchor || !noteEl.contains(anchor)) return;
    try {
      setNoteActiveFormats({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
      });
    } catch {
      // ignore unsupported command query in test envs
    }
    const linkEl = closestElement(anchor, 'a', noteEl) as HTMLAnchorElement | null;
    if (linkEl) {
      setNoteActiveLink({
        el: linkEl,
        href: linkEl.getAttribute('href') || '',
        text: linkEl.textContent || '',
      });
    } else {
      setNoteActiveLink(null);
    }
  }, []);

  useEffect(() => {
    if (!noteModalOpen) return;
    const raf = requestAnimationFrame(() => {
      const noteEl = noteEditorRef.current;
      if (!noteEl) return;
      noteEl.innerHTML = noteModalInitialHtml;
      noteEl.focus();
      const range = document.createRange();
      range.selectNodeContents(noteEl);
      range.collapse(false);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      savedNoteRangeRef.current = range.cloneRange();
      refreshNoteToolbarState();
    });
    return () => cancelAnimationFrame(raf);
  }, [noteModalOpen, noteModalEditingId, noteModalInitialHtml, refreshNoteToolbarState]);

  const openNewNoteModal = (kind: NoteKind) => {
    const editor = editorRef.current;
    if (editor) savedRangeRef.current = cloneSafeRange(editor);
    setNoteModalKind(kind);
    setNoteModalEditingId(null);
    setNoteModalInitialHtml('');
    setNoteError('');
    setNoteLinkBarOpen(false);
    setNoteLinkTextInput('');
    setNoteLinkUrlInput('');
    setNoteLinkError('');
    setNoteActiveLink(null);
    setNoteActiveFormats({ bold: false, italic: false, underline: false });
    editingNoteLinkElRef.current = null;
    savedNoteRangeRef.current = null;
    setNoteModalOpen(true);
  };

  const openEditNoteModal = (note: ManuscriptNote) => {
    setNoteModalKind(note.kind);
    setNoteModalEditingId(note.id);
    setNoteModalInitialHtml(sanitizeNoteHtml(note.html || note.text));
    setNoteError('');
    setNoteLinkBarOpen(false);
    setNoteLinkTextInput('');
    setNoteLinkUrlInput('');
    setNoteLinkError('');
    setNoteActiveLink(null);
    setNoteActiveFormats({ bold: false, italic: false, underline: false });
    editingNoteLinkElRef.current = null;
    savedNoteRangeRef.current = null;
    setNoteModalOpen(true);
  };

  const execNoteFormat = (command: 'bold' | 'italic' | 'underline') => {
    const noteEl = noteEditorRef.current;
    if (!noteEl) return;
    noteEl.focus();
    restoreRange(noteEl, savedNoteRangeRef.current);
    document.execCommand(command, false);
    savedNoteRangeRef.current = cloneSafeRange(noteEl);
    refreshNoteToolbarState();
  };

  const openNoteLinkBar = (targetLinkEl?: HTMLAnchorElement | null) => {
    const noteEl = noteEditorRef.current;
    if (!noteEl) return;
    setNoteLinkError('');
    const currentRange = cloneSafeRange(noteEl);
    savedNoteRangeRef.current = currentRange;

    const existing =
      targetLinkEl ||
      (currentRange
        ? (closestElement(currentRange.commonAncestorContainer, 'a', noteEl) as HTMLAnchorElement | null)
        : null);

    if (existing && noteEl.contains(existing)) {
      editingNoteLinkElRef.current = existing;
      setNoteLinkUrlInput(existing.getAttribute('href') || '');
      setNoteLinkTextInput(existing.textContent || '');
    } else {
      editingNoteLinkElRef.current = null;
      const selectedText = currentRange ? currentRange.toString() : '';
      const maybeUrl = sanitizeLinkUrl(selectedText);
      setNoteLinkTextInput(selectedText);
      setNoteLinkUrlInput(maybeUrl || '');
    }
    setNoteLinkBarOpen(true);
  };

  const handleApplyNoteLink = () => {
    const noteEl = noteEditorRef.current;
    if (!noteEl) return;

    const safeHref = sanitizeLinkUrl(noteLinkUrlInput);
    if (!safeHref) {
      setNoteLinkError(
        'Enter a valid URL starting with https://, http://, www., doi:, a bare DOI (10.xxxx/...), or mailto:.'
      );
      return;
    }

    const displayLabel = noteLinkTextInput.trim() || noteLinkUrlInput.trim();
    const editingEl = editingNoteLinkElRef.current;
    if (editingEl && noteEl.contains(editingEl)) {
      editingEl.href = safeHref;
      editingEl.target = '_blank';
      editingEl.rel = 'noopener noreferrer';
      editingEl.textContent = displayLabel;
      const nextRange = document.createRange();
      nextRange.setStartAfter(editingEl);
      nextRange.collapse(true);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(nextRange);
      savedNoteRangeRef.current = nextRange.cloneRange();
    } else {
      noteEl.focus();
      const range = restoreRange(noteEl, savedNoteRangeRef.current);
      if (range) {
        range.deleteContents();
        const anchor = document.createElement('a');
        anchor.href = safeHref;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        anchor.textContent = displayLabel;
        range.insertNode(anchor);

        const nextRange = document.createRange();
        nextRange.setStartAfter(anchor);
        nextRange.collapse(true);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(nextRange);
        savedNoteRangeRef.current = nextRange.cloneRange();
      }
    }

    editingNoteLinkElRef.current = null;
    setNoteLinkBarOpen(false);
    setNoteLinkError('');
    setNoteError('');
    refreshNoteToolbarState();
  };

  const handleRemoveNoteLink = (targetEl?: HTMLAnchorElement | null) => {
    const noteEl = noteEditorRef.current;
    const el = targetEl || editingNoteLinkElRef.current || noteActiveLink?.el;
    if (!noteEl || !el || !noteEl.contains(el)) return;
    const textNode = document.createTextNode(el.textContent || '');
    el.replaceWith(textNode);
    editingNoteLinkElRef.current = null;
    setNoteActiveLink(null);
    setNoteLinkBarOpen(false);
    setNoteLinkError('');
    const nextRange = document.createRange();
    nextRange.setStartAfter(textNode);
    nextRange.collapse(true);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(nextRange);
    savedNoteRangeRef.current = nextRange.cloneRange();
    refreshNoteToolbarState();
  };

  const handleNoteEditorPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const noteEl = noteEditorRef.current;
    if (!noteEl) return;
    const htmlData = e.clipboardData.getData('text/html');
    const plainData = e.clipboardData.getData('text/plain');
    if (!htmlData && !plainData) return;

    e.preventDefault();
    const cleanHtml = sanitizeNoteHtml(htmlData || plainData);
    if (!cleanHtml) return;
    const range = restoreRange(noteEl, savedNoteRangeRef.current);
    if (range) {
      range.deleteContents();
      const frag = buildHtmlFragment(cleanHtml);
      const lastNode = frag.lastChild;
      range.insertNode(frag);
      if (lastNode) {
        const nextRange = document.createRange();
        nextRange.setStartAfter(lastNode);
        nextRange.collapse(true);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(nextRange);
        savedNoteRangeRef.current = nextRange.cloneRange();
      }
    }
    setNoteError('');
    refreshNoteToolbarState();
  };

  const handleNoteEditorKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const noteEl = noteEditorRef.current;
    if (!noteEl) return;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openNoteLinkBar();
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      autolinkBeforeCaret(noteEl);
      document.execCommand('insertLineBreak', false);
      savedNoteRangeRef.current = cloneSafeRange(noteEl);
      refreshNoteToolbarState();
      return;
    }
    if (e.key === ' ') {
      if (autolinkBeforeCaret(noteEl)) {
        savedNoteRangeRef.current = cloneSafeRange(noteEl);
        refreshNoteToolbarState();
      }
    }
  };

  const handleNoteEditorClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const noteEl = noteEditorRef.current;
    if (!noteEl) return;
    savedNoteRangeRef.current = cloneSafeRange(noteEl);
    refreshNoteToolbarState();
    const target = e.target as HTMLElement | null;
    const linkEl = target?.closest('a') as HTMLAnchorElement | null;
    if (linkEl && noteEl.contains(linkEl) && (e.ctrlKey || e.metaKey)) {
      const safeHref = sanitizeLinkUrl(linkEl.getAttribute('href') || '');
      if (safeHref) {
        window.open(safeHref, '_blank', 'noopener,noreferrer');
      }
    }
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    const noteEl = noteEditorRef.current;
    const rawHtml = noteEl?.innerHTML || '';
    const cleanHtml = sanitizeNoteHtml(rawHtml);
    const text = extractNotePlainText(cleanHtml);
    if (!text) {
      setNoteError('Please enter citation or reference text.');
      noteEl?.focus();
      return;
    }

    const editor = editorRef.current;
    if (!editor) return;

    if (noteModalEditingId) {
      const nextFn = footnotesRef.current.map((n) =>
        n.id === noteModalEditingId ? { ...n, text, html: cleanHtml } : n
      );
      const nextEn = endnotesRef.current.map((n) =>
        n.id === noteModalEditingId ? { ...n, text, html: cleanHtml } : n
      );
      setNoteModalOpen(false);
      emitFullDocument({ footnotes: nextFn, endnotes: nextEn }, true);
      return;
    }

    const newId = generateNoteId(noteModalKind);
    const sup = document.createElement('sup');
    sup.setAttribute('data-footnote-id', newId);
    sup.setAttribute('data-note-type', noteModalKind);
    sup.textContent = noteModalKind === 'endnote' ? 'i' : '1';

    const range = restoreRange(editor, savedRangeRef.current);
    if (range) {
      range.collapse(false);
      range.insertNode(sup);
      const nextRange = document.createRange();
      nextRange.setStartAfter(sup);
      nextRange.collapse(true);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(nextRange);
    }

    const newNote: ManuscriptNote = {
      id: newId,
      kind: noteModalKind,
      number: 0,
      text,
      html: cleanHtml,
    };
    const nextFn = noteModalKind === 'footnote' ? [...footnotesRef.current, newNote] : footnotesRef.current;
    const nextEn = noteModalKind === 'endnote' ? [...endnotesRef.current, newNote] : endnotesRef.current;

    setNoteModalOpen(false);
    emitFullDocument({ footnotes: nextFn, endnotes: nextEn }, true);
    refreshToolbarState();
  };

  const handleDeleteNote = (noteId: string) => {
    const editor = editorRef.current;
    if (editor) {
      const markers = Array.from(editor.querySelectorAll(`sup[data-footnote-id="${CSS.escape(noteId)}"]`));
      for (const m of markers) m.remove();
    }
    const nextFn = footnotesRef.current.filter((n) => n.id !== noteId);
    const nextEn = endnotesRef.current.filter((n) => n.id !== noteId);
    setNoteModalOpen(false);
    emitFullDocument({ footnotes: nextFn, endnotes: nextEn }, true);
    refreshToolbarState();
  };

  // Hyperlink Modal Controls
  const openLinkModal = (targetLinkEl?: HTMLAnchorElement | null) => {
    const editor = editorRef.current;
    if (!editor) return;
    setLinkError('');

    const currentSelection = cloneSafeRange(editor);
    savedRangeRef.current = currentSelection;

    const existing =
      targetLinkEl ||
      (currentSelection
        ? (closestElement(currentSelection.commonAncestorContainer, 'a', editor) as HTMLAnchorElement | null)
        : null);

    if (existing) {
      editingLinkElRef.current = existing;
      setLinkUrlInput(existing.getAttribute('href') || '');
      setLinkTextInput(existing.textContent || '');
    } else {
      editingLinkElRef.current = null;
      const selectedText = currentSelection ? currentSelection.toString() : '';
      const maybeUrl = sanitizeLinkUrl(selectedText);
      setLinkTextInput(selectedText);
      setLinkUrlInput(maybeUrl || '');
    }
    setLinkModalOpen(true);
  };

  const handleSaveLink = (e: React.FormEvent) => {
    e.preventDefault();
    const editor = editorRef.current;
    if (!editor) return;

    const safeHref = sanitizeLinkUrl(linkUrlInput);
    if (!safeHref) {
      setLinkError('Enter a valid URL starting with https://, http://, www., doi:, or mailto:.');
      return;
    }
    const labelText = linkTextInput.trim() || linkUrlInput.trim();

    const editingEl = editingLinkElRef.current;
    if (editingEl && editor.contains(editingEl)) {
      editingEl.href = safeHref;
      editingEl.target = '_blank';
      editingEl.rel = 'noopener noreferrer';
      editingEl.textContent = labelText;
    } else {
      const range = restoreRange(editor, savedRangeRef.current);
      if (range) {
        range.deleteContents();
        const anchor = document.createElement('a');
        anchor.href = safeHref;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        anchor.textContent = labelText;
        range.insertNode(anchor);

        const space = document.createTextNode(' ');
        anchor.after(space);
        const nextRange = document.createRange();
        nextRange.setStartAfter(space);
        nextRange.collapse(true);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(nextRange);
      }
    }

    editingLinkElRef.current = null;
    setLinkModalOpen(false);
    emitFullDocument(undefined, true);
    refreshToolbarState();
  };

  const handleRemoveLink = (targetEl?: HTMLAnchorElement | null) => {
    const editor = editorRef.current;
    const el = targetEl || editingLinkElRef.current || activeLink?.el;
    if (!editor || !el || !editor.contains(el)) return;
    const textNode = document.createTextNode(el.textContent || '');
    el.replaceWith(textNode);
    editingLinkElRef.current = null;
    setActiveLink(null);
    setLinkModalOpen(false);
    emitFullDocument(undefined, true);
    refreshToolbarState();
  };

  // Safe Image Insert Controls (HTTPS/HTTP URL only — NO file upload picker)
  const openImageModal = () => {
    const editor = editorRef.current;
    if (editor) savedRangeRef.current = cloneSafeRange(editor);
    setImageUrlInput('');
    setImageAltInput('');
    setImageCaptionInput('');
    setImageError('');
    setImageModalOpen(true);
  };

  const handleInsertImage = (e: React.FormEvent) => {
    e.preventDefault();
    const editor = editorRef.current;
    if (!editor) return;

    const url = imageUrlInput.trim();
    if (!isValidImageUrl(url)) {
      setImageError('Please enter a valid public image URL starting with https:// or http://.');
      return;
    }

    const fig = document.createElement('figure');
    const img = document.createElement('img');
    img.src = url;
    img.alt = imageAltInput.trim() || 'Figure';
    fig.appendChild(img);
    if (imageCaptionInput.trim()) {
      const cap = document.createElement('figcaption');
      cap.textContent = imageCaptionInput.trim();
      fig.appendChild(cap);
    }
    const trailingPara = document.createElement('p');
    trailingPara.innerHTML = '<br />';

    const range = restoreRange(editor, savedRangeRef.current);
    const currentBlock = range
      ? closestElement(range.startContainer, 'h1, h2, h3, p, blockquote, ul, ol, table', editor)
      : null;

    if (currentBlock && currentBlock.parentElement === editor) {
      currentBlock.insertAdjacentElement('afterend', fig);
    } else {
      editor.appendChild(fig);
    }
    fig.insertAdjacentElement('afterend', trailingPara);

    setImageModalOpen(false);
    emitFullDocument(undefined, true);
    refreshToolbarState();
  };

  // Table Insert & Contextual Editing Controls
  const openTableModal = () => {
    const editor = editorRef.current;
    if (editor) savedRangeRef.current = cloneSafeRange(editor);
    setTableRows(3);
    setTableCols(3);
    setTableIncludeHeader(true);
    setTableModalOpen(true);
  };

  const handleInsertTable = (e: React.FormEvent) => {
    e.preventDefault();
    const editor = editorRef.current;
    if (!editor) return;

    const rCount = Math.max(1, Math.min(20, Math.round(tableRows)));
    const cCount = Math.max(1, Math.min(10, Math.round(tableCols)));

    const table = document.createElement('table');
    if (tableIncludeHeader) {
      const thead = document.createElement('thead');
      const tr = document.createElement('tr');
      for (let c = 0; c < cCount; c++) {
        const th = document.createElement('th');
        th.textContent = `Column ${c + 1}`;
        tr.appendChild(th);
      }
      thead.appendChild(tr);
      table.appendChild(thead);
    }

    const tbody = document.createElement('tbody');
    const bodyRowsCount = tableIncludeHeader ? Math.max(1, rCount - 1) : rCount;
    for (let r = 0; r < bodyRowsCount; r++) {
      const tr = document.createElement('tr');
      for (let c = 0; c < cCount; c++) {
        const td = document.createElement('td');
        td.innerHTML = '<br />';
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);

    const trailingPara = document.createElement('p');
    trailingPara.innerHTML = '<br />';

    const range = restoreRange(editor, savedRangeRef.current);
    const currentBlock = range
      ? closestElement(range.startContainer, 'h1, h2, h3, p, blockquote, ul, ol, table', editor)
      : null;

    if (currentBlock && currentBlock.parentElement === editor) {
      currentBlock.insertAdjacentElement('afterend', table);
    } else {
      editor.appendChild(table);
    }
    table.insertAdjacentElement('afterend', trailingPara);

    const firstCell = table.querySelector('th, td');
    if (firstCell) {
      const sel = window.getSelection();
      const next = document.createRange();
      next.selectNodeContents(firstCell);
      sel?.removeAllRanges();
      sel?.addRange(next);
    }

    setTableModalOpen(false);
    emitFullDocument(undefined, true);
    refreshToolbarState();
  };

  const getActiveTableCell = () => {
    const editor = editorRef.current;
    const sel = window.getSelection();
    if (!editor || !sel || sel.rangeCount === 0) return null;
    const cell = closestElement(sel.anchorNode, 'td, th', editor) as HTMLTableCellElement | null;
    const row = cell?.closest('tr') as HTMLTableRowElement | null;
    const table = cell?.closest('table') as HTMLTableElement | null;
    if (!cell || !row || !table || !editor.contains(table)) return null;
    return { table, row, cell };
  };

  const handleAddTableRow = () => {
    const ctx = getActiveTableCell();
    if (!ctx) return;
    const newRow = document.createElement('tr');
    for (let i = 0; i < Math.max(1, ctx.row.cells.length); i++) {
      const td = document.createElement('td');
      td.innerHTML = '<br />';
      newRow.appendChild(td);
    }
    const targetSection = ctx.table.tBodies[0] || ctx.table;
    if (ctx.row.parentElement?.tagName === 'THEAD') targetSection.insertBefore(newRow, targetSection.firstChild);
    else ctx.row.insertAdjacentElement('afterend', newRow);
    emitFullDocument(undefined, true);
  };

  const handleDeleteTableRow = () => {
    const ctx = getActiveTableCell();
    if (!ctx) return;
    if (ctx.table.querySelectorAll('tr').length <= 1) ctx.table.remove();
    else ctx.row.remove();
    emitFullDocument(undefined, true);
    refreshToolbarState();
  };

  const handleAddTableColumn = () => {
    const ctx = getActiveTableCell();
    if (!ctx) return;
    const colIndex = ctx.cell.cellIndex;
    for (const r of Array.from(ctx.table.querySelectorAll('tr'))) {
      const isHeader = r.parentElement?.tagName === 'THEAD';
      const newCell = document.createElement(isHeader ? 'th' : 'td');
      newCell.innerHTML = isHeader ? 'Header' : '<br />';
      const refCell = r.cells[colIndex];
      if (refCell) refCell.insertAdjacentElement('afterend', newCell);
      else r.appendChild(newCell);
    }
    emitFullDocument(undefined, true);
  };

  const handleDeleteTableColumn = () => {
    const ctx = getActiveTableCell();
    if (!ctx) return;
    const colIndex = ctx.cell.cellIndex;
    if (ctx.row.cells.length <= 1) ctx.table.remove();
    else {
      for (const r of Array.from(ctx.table.querySelectorAll('tr'))) {
        if (r.cells[colIndex]) r.cells[colIndex].remove();
      }
    }
    emitFullDocument(undefined, true);
    refreshToolbarState();
  };

  const handleDeleteTable = () => {
    const ctx = getActiveTableCell();
    if (!ctx) return;
    ctx.table.remove();
    setInTable(false);
    emitFullDocument(undefined, true);
    refreshToolbarState();
  };

  const footnoteById = useMemo(() => {
    const map = new Map<string, ManuscriptNote>();
    for (const n of footnotes) map.set(n.id, n);
    return map;
  }, [footnotes]);

  const pageCount = Math.max(1, pagination.pageCount);
  const totalCanvasHeight = pageCount * geometry.pageHeight + (pageCount - 1) * geometry.gap;

  const toolBtn = (active: boolean) =>
    `inline-flex items-center justify-center h-[27px] min-w-[27px] px-1.5 border transition-colors cursor-pointer ${
      active
        ? 'bg-[#0B192C] text-[#FAF8F3] border-[#0B192C]'
        : 'text-[#0B192C] bg-white border-[#E2DDD0] hover:border-[#0B192C]'
    }`;

  return (
    <div className="space-y-2">
      {/* Label & Live Metrics Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="block text-xs font-medium text-[#0B192C]">
          {label}
        </label>
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono tabular-nums">
          {autoSaveState === 'saving' && (
            <span className="inline-flex items-center gap-1 text-[#9C7932]">
              <RefreshCw size={11} className="animate-spin" />
              <span>Saving draft...</span>
            </span>
          )}
          {autoSaveState === 'saved' && (
            <span className="inline-flex items-center gap-1 text-[#065F46]">
              <CheckCircle2 size={11} />
              <span>Draft saved{lastSavedAtLabel ? ` · ${lastSavedAtLabel}` : ''}</span>
            </span>
          )}
          {autoSaveState === 'error' && (
            <span className="text-[#991B1B]">Auto-save paused — sign in or check connection</span>
          )}
          <span className="text-[#0B192C] font-semibold" data-testid="manuscript-page-count">
            Page {currentPage} of {pageCount}
          </span>
          <span className="text-[#5B6676]" data-testid="manuscript-word-count">
            {metrics.wordCount.toLocaleString()} words
          </span>
          <span className="text-[#5B6676]" data-testid="manuscript-char-count">
            {metrics.characterCount.toLocaleString()} chars
          </span>
        </div>
      </div>

      {/* Main Word-Style A4 Document Editor Shell */}
      <div className="border border-[#C9C3B4] bg-white focus-within:border-[#0B192C] transition-colors">
        {/* Compact Microsoft Word-Style Formatting Toolbar */}
        <div
          role="toolbar"
          aria-label="Manuscript formatting controls"
          className="bg-[#FAF8F3] border-b border-[#DCD7CB] px-2.5 py-1.5 space-y-1.5"
        >
          {/* Row 1: History, Font, Size, Headings, Inline Emphasis & Color */}
          <div className="flex flex-wrap items-center gap-1">
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleUndo}
                disabled={!historyMeta.canUndo}
                title="Undo (Ctrl+Z)"
                aria-label="Undo"
                className="inline-flex items-center justify-center h-[27px] w-[27px] text-[#0B192C] bg-white border border-[#E2DDD0] hover:border-[#0B192C] disabled:opacity-40 cursor-pointer"
              >
                <Undo2 size={13} />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleRedo}
                disabled={!historyMeta.canRedo}
                title="Redo (Ctrl+Y)"
                aria-label="Redo"
                className="inline-flex items-center justify-center h-[27px] w-[27px] text-[#0B192C] bg-white border border-[#E2DDD0] hover:border-[#0B192C] disabled:opacity-40 cursor-pointer"
              >
                <Redo2 size={13} />
              </button>
            </div>

            <span className="h-4 w-px bg-[#D8D0C1] mx-0.5" aria-hidden="true" />

            {/* Font Family & Size */}
            <select
              aria-label="Font family"
              value={activeFontFamily}
              onMouseDown={() => {
                const editor = editorRef.current;
                if (editor) savedRangeRef.current = cloneSafeRange(editor);
              }}
              onChange={(e) => applyInlineSpanStyle({ fontFamily: e.target.value })}
              className="h-[27px] px-1.5 text-[11px] bg-white border border-[#E2DDD0] text-[#0B192C] hover:border-[#0B192C] cursor-pointer w-[142px]"
            >
              {ALLOWED_FONT_FAMILIES.map((font) => (
                <option key={font} value={font}>
                  {font}
                </option>
              ))}
            </select>
            <select
              aria-label="Font size (pt)"
              value={activeFontSizePt}
              onMouseDown={() => {
                const editor = editorRef.current;
                if (editor) savedRangeRef.current = cloneSafeRange(editor);
              }}
              onChange={(e) => applyInlineSpanStyle({ fontSizePt: Number(e.target.value) })}
              className="h-[27px] px-1.5 text-[11px] bg-white border border-[#E2DDD0] text-[#0B192C] hover:border-[#0B192C] cursor-pointer w-[54px] font-mono"
            >
              {ALLOWED_FONT_SIZES_PT.map((sz) => (
                <option key={sz} value={String(sz)}>
                  {sz}
                </option>
              ))}
            </select>

            <span className="h-4 w-px bg-[#D8D0C1] mx-0.5" aria-hidden="true" />

            {/* Headings & Normal Paragraph */}
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyBlockTag('h1')}
                title="Heading 1 (14pt Bold)"
                aria-label="Heading 1"
                className={toolBtn(activeBlockTag === 'h1')}
              >
                <Heading1 size={13} />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyBlockTag('h2')}
                title="Heading 2 (12pt Bold)"
                aria-label="Heading 2"
                className={toolBtn(activeBlockTag === 'h2')}
              >
                <Heading2 size={13} />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyBlockTag('h3')}
                title="Heading 3 (12pt Bold Italic)"
                aria-label="Heading 3"
                className={toolBtn(activeBlockTag === 'h3')}
              >
                <Heading3 size={13} />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyBlockTag('p')}
                title="Normal Paragraph (12pt)"
                aria-label="Normal Paragraph"
                className={`${toolBtn(activeBlockTag === 'p')} gap-1 text-[11px] font-medium px-2`}
              >
                <Pilcrow size={11} />
                <span className="hidden sm:inline">Text</span>
              </button>
            </div>

            <span className="h-4 w-px bg-[#D8D0C1] mx-0.5" aria-hidden="true" />

            {/* Bold / Italic / Underline */}
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => runExecFormat('bold')}
                title="Bold (Ctrl+B)"
                aria-label="Bold"
                className={toolBtn(activeFormats.bold)}
              >
                <Bold size={13} />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => runExecFormat('italic')}
                title="Italic (Ctrl+I)"
                aria-label="Italic"
                className={toolBtn(activeFormats.italic)}
              >
                <Italic size={13} />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => runExecFormat('underline')}
                title="Underline (Ctrl+U)"
                aria-label="Underline"
                className={toolBtn(activeFormats.underline)}
              >
                <Underline size={13} />
              </button>
            </div>

            {/* Text Color & Highlight */}
            <div className="relative" ref={colorMenuRef}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  const editor = editorRef.current;
                  if (editor) savedRangeRef.current = cloneSafeRange(editor);
                }}
                onClick={() => {
                  setColorMenuOpen((v) => !v);
                  setHighlightMenuOpen(false);
                }}
                title="Text Color"
                aria-label="Text Color"
                className={toolBtn(colorMenuOpen)}
              >
                <Palette size={13} />
              </button>
              {colorMenuOpen && (
                <div className="absolute left-0 top-full mt-1 z-30 bg-white border border-[#C8A45D] shadow-lg p-2 grid grid-cols-4 gap-1.5 w-[144px]">
                  {TEXT_COLOR_SWATCHES.map((sw) => (
                    <button
                      key={sw.hex}
                      type="button"
                      title={sw.label}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        applyInlineSpanStyle({ color: sw.hex });
                        setColorMenuOpen(false);
                      }}
                      className="w-6 h-6 border border-[#D8D0C1] hover:scale-105 cursor-pointer"
                      style={{ backgroundColor: sw.hex }}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="relative" ref={highlightMenuRef}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  const editor = editorRef.current;
                  if (editor) savedRangeRef.current = cloneSafeRange(editor);
                }}
                onClick={() => {
                  setHighlightMenuOpen((v) => !v);
                  setColorMenuOpen(false);
                }}
                title="Highlight Color"
                aria-label="Highlight Color"
                className={toolBtn(highlightMenuOpen)}
              >
                <Highlighter size={13} />
              </button>
              {highlightMenuOpen && (
                <div className="absolute left-0 top-full mt-1 z-30 bg-white border border-[#C8A45D] shadow-lg p-2 grid grid-cols-3 gap-1.5 w-[112px]">
                  {HIGHLIGHT_SWATCHES.map((sw) => (
                    <button
                      key={sw.label}
                      type="button"
                      title={sw.label}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        if (sw.hex) applyInlineSpanStyle({ backgroundColor: sw.hex });
                        else runExecFormat('removeFormat');
                        setHighlightMenuOpen(false);
                      }}
                      className="w-7 h-6 border border-[#D8D0C1] text-[9px] font-mono text-[#5B6676] cursor-pointer"
                      style={{ backgroundColor: sw.hex || '#ffffff' }}
                    >
                      {!sw.hex ? '✕' : ''}
                    </button>
                  ))}
                </div>
              )}
            </div>

          </div>

          {/* Row 2: Alignment, Spacing, Indent, Lists, Quote & Inserts */}
          <div className="flex flex-wrap items-center gap-1">
            {/* Alignment */}
            <div className="flex items-center gap-0.5">
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => applyAlignment('left')} title="Align Left" aria-label="Align Left" className={toolBtn(activeAlign === 'left')}>
                <AlignLeft size={12} />
              </button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => applyAlignment('center')} title="Align Center" aria-label="Align Center" className={toolBtn(activeAlign === 'center')}>
                <AlignCenter size={12} />
              </button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => applyAlignment('right')} title="Align Right" aria-label="Align Right" className={toolBtn(activeAlign === 'right')}>
                <AlignRight size={12} />
              </button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => applyAlignment('justify')} title="Justify Text" aria-label="Justify Text" className={toolBtn(activeAlign === 'justify')}>
                <AlignJustify size={12} />
              </button>
            </div>

            {/* Line Spacing & Indentation */}
            <select
              aria-label="Line spacing"
              value={activeLineSpacing}
              onMouseDown={() => {
                const editor = editorRef.current;
                if (editor) savedRangeRef.current = cloneSafeRange(editor);
              }}
              onChange={(e) => applyLineSpacing(e.target.value)}
              className="h-[27px] px-1 text-[11px] bg-white border border-[#E2DDD0] text-[#0B192C] font-mono cursor-pointer"
              title="Line Spacing"
            >
              {ALLOWED_LINE_SPACINGS.map((ls) => (
                <option key={ls} value={ls}>
                  ↕ {ls}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-0.5">
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => applyIndentDelta(-1)} title="Decrease Indent" aria-label="Decrease Indent" className={toolBtn(false)}>
                <IndentDecrease size={12} />
              </button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => applyIndentDelta(1)} title="Increase Indent" aria-label="Increase Indent" className={toolBtn(false)}>
                <IndentIncrease size={12} />
              </button>
            </div>

            <span className="h-4 w-px bg-[#D8D0C1] mx-0.5" aria-hidden="true" />

            {/* Lists & Blockquote */}
            <div className="flex items-center gap-0.5">
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => runExecFormat('insertUnorderedList')} title="Bulleted List" aria-label="Bulleted List" className={toolBtn(false)}>
                <List size={12} />
              </button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => runExecFormat('insertOrderedList')} title="Numbered List" aria-label="Numbered List" className={toolBtn(false)}>
                <ListOrdered size={12} />
              </button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => applyBlockTag(activeBlockTag === 'blockquote' ? 'p' : 'blockquote')} title="Block Quote" aria-label="Block Quote" className={toolBtn(activeBlockTag === 'blockquote')}>
                <Quote size={12} />
              </button>
            </div>

            <span className="h-4 w-px bg-[#D8D0C1] mx-0.5" aria-hidden="true" />

            {/* Inserts: Table, Link, Image, Page Break, Footnote, Endnote */}
            <div className="flex flex-wrap items-center gap-0.5">
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={openTableModal} title="Insert Table" aria-label="Insert Table" className={`${toolBtn(inTable)} gap-1 text-[11px] font-medium px-1.5`}>
                <TableIcon size={12} />
                <span className="hidden sm:inline">Table</span>
              </button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => openLinkModal()} title="Insert Hyperlink (Ctrl+K)" aria-label="Insert Hyperlink" className={`${toolBtn(Boolean(activeLink))} gap-1 text-[11px] font-medium px-1.5`}>
                <Link2 size={12} />
                <span className="hidden sm:inline">Link</span>
              </button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={openImageModal} title="Insert Image by URL" aria-label="Insert Image" className={`${toolBtn(false)} gap-1 text-[11px] font-medium px-1.5`}>
                <ImageIcon size={12} />
                <span className="hidden sm:inline">Image</span>
              </button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={insertPageBreak} title="Insert Page Break" aria-label="Insert Page Break" className={`${toolBtn(false)} gap-1 text-[11px] font-medium px-1.5`}>
                <FilePlus2 size={12} />
                <span className="hidden md:inline">Break</span>
              </button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => openNewNoteModal('footnote')} title="Insert Footnote at cursor" aria-label="Insert Footnote" className={`${toolBtn(false)} gap-1 text-[11px] font-medium px-1.5`}>
                <StickyNote size={12} />
                <span className="hidden sm:inline">Footnote</span>
              </button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => openNewNoteModal('endnote')} title="Insert Endnote at cursor" aria-label="Insert Endnote" className={`${toolBtn(false)} gap-1 text-[11px] font-medium px-1.5`}>
                <BookMarked size={12} />
                <span className="hidden md:inline">Endnote</span>
              </button>
            </div>
          </div>

          {/* Row 3: Slim Document Action Bar (Academic Helpers left · Views & Layout right) */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#EAE5DA]">
            <div className="flex items-center gap-1">
              <div className="relative" ref={sectionMenuRef}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    const editor = editorRef.current;
                    if (editor) savedRangeRef.current = cloneSafeRange(editor);
                  }}
                  onClick={() => setSectionMenuOpen((open) => !open)}
                  title="Insert optional academic section heading"
                  aria-expanded={sectionMenuOpen}
                  className={`${toolBtn(sectionMenuOpen)} gap-1 text-[11px] font-medium px-2`}
                >
                  <Plus size={11} />
                  <span>Section</span>
                  <ChevronDown size={10} />
                </button>
                {sectionMenuOpen && (
                  <div className="absolute left-0 top-full mt-1 z-30 w-60 max-h-72 overflow-y-auto bg-white border border-[#C8A45D] shadow-lg py-1">
                    <div className="px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider text-[#9C7932] border-b border-[#EFECE2]">
                      Optional Paper Headings
                    </div>
                    {ACADEMIC_SECTION_TEMPLATES.map((sec) => (
                      <button
                        key={sec.label}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => insertAcademicSection(sec.label, sec.level)}
                        className="w-full text-left px-3 py-1.5 text-xs text-[#0B192C] hover:bg-[#FAF8F3] flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span>{sec.label}</span>
                        <span className="font-mono text-[10px] text-[#5B6676] uppercase">{sec.level}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleAutoFormatPaper}
                disabled={metrics.wordCount === 0}
                title="Auto-format research title, headings, paragraphs, abstract, footnotes, and references"
                className="inline-flex items-center gap-1 px-2 h-[27px] text-[11px] font-medium bg-white border border-[#E2DDD0] text-[#0B192C] hover:border-[#0B192C] disabled:opacity-40 cursor-pointer"
              >
                <FileText size={11} />
                <span>Format Paper</span>
              </button>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setNavOpen((v) => !v)}
                title="Document Navigation & Outline"
                aria-label="Toggle Document Navigation"
                className={`${toolBtn(navOpen)} gap-1 text-[11px] font-medium px-2`}
              >
                <PanelLeft size={12} />
                <span>Outline</span>
              </button>
              <button
                type="button"
                onClick={() => setLayoutPanelOpen((v) => !v)}
                title="Page Layout (A4 Orientation, Margins, Headers & Footers)"
                className={`${toolBtn(layoutPanelOpen)} gap-1 text-[11px] font-medium px-2`}
              >
                <LayoutTemplate size={12} />
                <span>Layout</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 h-[27px] text-[11px] font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
              >
                <Eye size={12} />
                <span>Print Layout</span>
              </button>
            </div>
          </div>
        </div>

        {/* Dedicated Page Layout Menu Panel */}
        {layoutPanelOpen && (
          <PageLayoutPanel
            layout={layout}
            pageCount={pageCount}
            onChange={handleLayoutChange}
            onInsertPageBreak={insertPageBreak}
            onClose={() => setLayoutPanelOpen(false)}
          />
        )}

        {/* Contextual Link Inspector Bar */}
        {activeLink && (
          <div className="px-3 py-1.5 bg-[#FAF8F3] border-b border-[#E5DFD3] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Link2 size={13} className="text-[#9C7932] shrink-0" />
              <a
                href={activeLink.href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#1D3A61] underline truncate max-w-[340px] hover:text-[#9C7932]"
              >
                {activeLink.href}
              </a>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href={activeLink.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] bg-white border border-[#D8D0C1] text-[#0B192C] hover:border-[#0B192C]"
              >
                <ExternalLink size={11} />
                <span>Open Link</span>
              </a>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => openLinkModal(activeLink.el)} className="px-2 py-0.5 text-[11px] bg-white border border-[#D8D0C1] text-[#0B192C] cursor-pointer">
                Edit
              </button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => handleRemoveLink(activeLink.el)} className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] bg-white border border-[#E5DFD3] text-[#991B1B] cursor-pointer">
                <Unlink size={11} />
                <span>Remove</span>
              </button>
            </div>
          </div>
        )}

        {/* Contextual Table Editing Bar */}
        {inTable && (
          <div className="px-3 py-1.5 bg-[#F2EDE2] border-b border-[#E5DFD3] flex flex-wrap items-center gap-2 text-[11px]">
            <span className="font-mono uppercase tracking-wider text-[#9C7932] font-semibold mr-1">
              Table:
            </span>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={handleAddTableRow} className="px-2 py-0.5 bg-white border border-[#D8D0C1] cursor-pointer">+ Row</button>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={handleDeleteTableRow} className="px-2 py-0.5 bg-white border border-[#D8D0C1] cursor-pointer">− Row</button>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={handleAddTableColumn} className="px-2 py-0.5 bg-white border border-[#D8D0C1] cursor-pointer">+ Column</button>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={handleDeleteTableColumn} className="px-2 py-0.5 bg-white border border-[#D8D0C1] cursor-pointer">− Column</button>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={handleDeleteTable} className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-[#E5DFD3] text-[#991B1B] cursor-pointer ml-auto">
              <Trash2 size={11} />
              <span>Delete Table</span>
            </button>
          </div>
        )}

        {/* Main Body: Optional Navigation Sidebar + Paginated A4 Workspace */}
        <div className="flex flex-col md:flex-row">
          {navOpen && (
            <aside
              aria-label="Document Navigation"
              className="w-full md:w-56 shrink-0 bg-[#FAF8F3] border-b md:border-b-0 md:border-r border-[#DCD7CB] p-3 space-y-4 max-h-[260px] md:max-h-[760px] overflow-y-auto"
            >
              {/* Page Counter & Prev/Next */}
              <div className="space-y-2 pb-3 border-b border-[#E5DFD3]">
                <div className="flex items-center justify-between text-[11px] font-mono text-[#0B192C]">
                  <span className="font-semibold">Page {currentPage} / {pageCount}</span>
                  <span className="text-[#5B6676]">{metrics.wordCount.toLocaleString()} w</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => jumpToPage(currentPage - 1)}
                    className="flex-1 inline-flex items-center justify-center gap-1 py-1 text-[11px] bg-white border border-[#D8D0C1] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft size={12} /> Prev
                  </button>
                  <button
                    type="button"
                    disabled={currentPage >= pageCount}
                    onClick={() => jumpToPage(currentPage + 1)}
                    className="flex-1 inline-flex items-center justify-center gap-1 py-1 text-[11px] bg-white border border-[#D8D0C1] disabled:opacity-40 cursor-pointer"
                  >
                    Next <ChevronRight size={12} />
                  </button>
                </div>
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {Array.from({ length: pageCount }).map((_, idx) => {
                    const pNum = idx + 1;
                    const fnCount = pagination.pages[idx]?.footnoteIds.length || 0;
                    return (
                      <button
                        key={pNum}
                        type="button"
                        onClick={() => jumpToPage(pNum)}
                        className={`px-2 py-0.5 text-[10px] font-mono border cursor-pointer ${
                          currentPage === pNum
                            ? 'bg-[#0B192C] text-[#FAF8F3] border-[#0B192C]'
                            : 'bg-white text-[#333D4B] border-[#D8D0C1] hover:border-[#0B192C]'
                        }`}
                        title={fnCount > 0 ? `Page ${pNum} (${fnCount} footnotes)` : `Page ${pNum}`}
                      >
                        {pNum}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Live Document Outline from Headings */}
              <div className="space-y-1.5">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#9C7932] font-semibold">
                  Document Outline
                </div>
                {outline.length === 0 ? (
                  <p className="text-[11px] text-[#5B6676] italic">
                    Add headings (H1–H3) or paste a paper to populate the outline.
                  </p>
                ) : (
                  <ul className="space-y-1">
                    {outline.map((item) => (
                      <li key={`${item.index}-${item.text}`}>
                        <button
                          type="button"
                          onClick={() => jumpToOutlineItem(item)}
                          className={`w-full text-left flex items-start justify-between gap-1.5 py-1 px-1.5 text-[11px] hover:bg-white border border-transparent hover:border-[#E5DFD3] cursor-pointer ${
                            item.level === 'title'
                              ? 'font-bold text-[#0B192C]'
                              : item.level === 'h1'
                              ? 'font-semibold text-[#0B192C]'
                              : item.level === 'h2'
                              ? 'pl-3 text-[#333D4B]'
                              : 'pl-5 italic text-[#5B6676]'
                          }`}
                        >
                          <span className="truncate">{item.text}</span>
                          <span className="font-mono text-[9px] text-[#5B6676] shrink-0 pt-0.5">
                            p.{item.pageNumber}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </aside>
          )}

          {/* Scrollable Light-Grey A4 Editing Workspace */}
          <div
            ref={workspaceRef}
            onScroll={handleWorkspaceScroll}
            className="a4-workspace flex-1 max-h-[820px] py-5 sm:py-7 px-3 sm:px-5"
          >
            <div
              className="mx-auto relative"
              style={{
                width: `${geometry.pageWidth}px`,
                minHeight: `${totalCanvasHeight}px`,
                zoom: effectiveZoom,
              }}
            >
              {/* Separate Realistic White A4 Page Sheets Backdrop */}
              <div className="absolute inset-0 pointer-events-none">
                {Array.from({ length: pageCount }).map((_, pageIdx) => {
                  const isFirst = pageIdx === 0;
                  const headerStr =
                    isFirst && layout.differentFirstPage ? layout.firstPageHeaderText : layout.headerText;

                  return (
                    <div
                      key={pageIdx}
                      className="a4-page-sheet"
                      data-a4-page={pageIdx + 1}
                      style={{
                        width: `${geometry.pageWidth}px`,
                        height: `${geometry.pageHeight}px`,
                        marginBottom: pageIdx < pageCount - 1 ? `${geometry.gap}px` : 0,
                      }}
                    >
                      {/* Running Header */}
                      {headerStr && (
                        <div
                          className="absolute top-0 left-0 right-0 flex items-end justify-between text-[9pt] text-[#6b7280] font-[Times_New_Roman,Times,Georgia,serif]"
                          style={{
                            height: `${Math.max(24, geometry.marginTop - 12)}px`,
                            paddingLeft: `${geometry.marginLeft}px`,
                            paddingRight: `${geometry.marginRight}px`,
                          }}
                        >
                          <span className="truncate">{headerStr}</span>
                        </div>
                      )}

                      {/* Subtle Academic Margin Corner Marks */}
                      <span
                        aria-hidden="true"
                        className="absolute w-2.5 h-2.5 border-t border-l border-[#e5e7eb]"
                        style={{ top: `${geometry.marginTop - 10}px`, left: `${geometry.marginLeft - 10}px` }}
                      />
                      <span
                        aria-hidden="true"
                        className="absolute w-2.5 h-2.5 border-t border-r border-[#e5e7eb]"
                        style={{ top: `${geometry.marginTop - 10}px`, right: `${geometry.marginRight - 10}px` }}
                      />

                      {/* Running Footer & Sequential Page Number */}
                      {(layout.footerText || layout.showPageNumbers) && (
                        <div
                          className="absolute bottom-0 left-0 right-0 flex items-center justify-between text-[9.5pt] text-[#4b5563] font-[Times_New_Roman,Times,Georgia,serif]"
                          style={{
                            height: `${Math.max(28, geometry.marginBottom - 6)}px`,
                            paddingLeft: `${geometry.marginLeft}px`,
                            paddingRight: `${geometry.marginRight}px`,
                          }}
                        >
                          <span className="truncate">{layout.footerText}</span>
                          {layout.showPageNumbers && (
                            <span className="ml-auto shrink-0 tabular-nums">
                              Page {pageIdx + 1} of {pageCount}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Single Continuous Editable Layer (Zero Content Loss Across Page Flow) */}
              <div
                ref={editorRef}
                id={id}
                role="textbox"
                aria-multiline="true"
                aria-label={label}
                contentEditable
                suppressContentEditableWarning
                data-placeholder={placeholder}
                onInput={() => emitFullDocument(undefined, false)}
                onPaste={handlePaste}
                onKeyDown={handleKeyDown}
                onClick={handleEditorClick}
                onKeyUp={refreshToolbarState}
                onFocus={refreshToolbarState}
                onBlur={() => emitFullDocument(undefined, true)}
                className="academic-manuscript relative z-10 w-full outline-none"
                style={{
                  minHeight: `${geometry.pageHeight}px`,
                  paddingTop: `${geometry.marginTop}px`,
                  paddingBottom: `${geometry.marginBottom}px`,
                  paddingLeft: `${geometry.marginLeft}px`,
                  paddingRight: `${geometry.marginRight}px`,
                  lineHeight: layout.defaultLineSpacing,
                }}
              />

              {/* Bottom-of-Page Interactive Footnotes Overlay (above editor layer so links are directly clickable) */}
              <div className="absolute inset-0 pointer-events-none z-20">
                {Array.from({ length: pageCount }).map((_, pageIdx) => {
                  const pageFootnotes = (pagination.pages[pageIdx]?.footnoteIds || [])
                    .map((fnId) => footnoteById.get(fnId))
                    .filter((n): n is ManuscriptNote => Boolean(n));
                  if (pageFootnotes.length === 0) return null;
                  const pageTopPx = pageIdx * (geometry.pageHeight + geometry.gap);
                  return (
                    <div
                      key={pageIdx}
                      className="absolute left-0 right-0"
                      style={{
                        top: `${pageTopPx}px`,
                        height: `${geometry.pageHeight}px`,
                      }}
                    >
                      <div
                        className="a4-page-footnotes pointer-events-auto"
                        style={{
                          bottom: `${geometry.marginBottom}px`,
                          paddingLeft: `${geometry.marginLeft}px`,
                          paddingRight: `${geometry.marginRight}px`,
                        }}
                      >
                        <div className="a4-page-footnotes-rule" />
                        {pageFootnotes.map((fn) => (
                          <div
                            key={fn.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => openEditNoteModal(fn)}
                            onKeyDown={(e) => {
                              if (e.target !== e.currentTarget) return;
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                openEditNoteModal(fn);
                              }
                            }}
                            title="Click text to edit or remove footnote · Click links to open source"
                            className="w-full text-left m-0 mb-0.5 leading-[1.3] hover:bg-[#eff6ff] px-0.5 -mx-0.5 rounded-[2px] cursor-pointer block focus:outline-none focus:ring-1 focus:ring-[#1e3a8a]/40"
                          >
                            <sup className="font-bold text-[#1e3a8a] mr-1">{fn.number}</sup>
                            <InlineNoteContent
                              note={fn}
                              onLinkClick={(e) => e.stopPropagation()}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Optional Endnotes Management Strip beneath pages */}
            {endnotes.length > 0 && (
              <div
                className="mx-auto mt-6 bg-white border border-[#cfcdc6] shadow-xs p-5"
                style={{ maxWidth: `${geometry.pageWidth}px`, zoom: effectiveZoom }}
              >
                <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-[#d1d5db]">
                  <span className="font-[Times_New_Roman,Times,Georgia,serif] text-[13pt] font-bold text-[#111827]">
                    Endnotes
                  </span>
                  <span className="font-mono text-[10px] text-[#5B6676]">
                    Collected at end of manuscript
                  </span>
                </div>
                <div className="space-y-1.5 font-[Times_New_Roman,Times,Georgia,serif] text-[10pt]">
                  {endnotes.map((en) => (
                    <div
                      key={en.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => openEditNoteModal(en)}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return;
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openEditNoteModal(en);
                        }
                      }}
                      title="Click text to edit or remove endnote · Click links to open source"
                      className="w-full text-left px-1.5 py-1 hover:bg-[#f3f4f6] cursor-pointer block focus:outline-none focus:ring-1 focus:ring-[#0B192C]/40"
                    >
                      <sup className="font-bold italic text-[#4b5563] mr-1.5">
                        {toRomanLower(en.number)}
                      </sup>
                      <InlineNoteContent
                        note={en}
                        onLinkClick={(e) => e.stopPropagation()}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Status Bar: Page Info, Notes Count, Zoom Controls & Word Count */}
        <div className="px-3 py-1.5 bg-[#FAF8F3] border-t border-[#DCD7CB] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5B6676]">
          <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
            <span className="text-[#0B192C] font-semibold">
              Page {currentPage} of {pageCount}
            </span>
            <span>A4 {layout.orientation === 'landscape' ? 'Landscape' : 'Portrait'}</span>
            {footnotes.length > 0 && <span>{footnotes.length} fn</span>}
            {endnotes.length > 0 && <span>{endnotes.length} en</span>}
            <span>{metrics.wordCount.toLocaleString()} Words</span>
          </div>

          <div className="flex items-center gap-1">
            <span className="text-[10px] font-mono mr-1">Zoom:</span>
            {(['fit', '75', '100'] as const).map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setZoomMode(z)}
                className={`px-1.5 py-0.5 text-[10px] font-mono border cursor-pointer ${
                  zoomMode === z
                    ? 'bg-[#0B192C] text-[#FAF8F3] border-[#0B192C]'
                    : 'bg-white text-[#333D4B] border-[#D8D0C1] hover:border-[#0B192C]'
                }`}
              >
                {z === 'fit' ? 'Fit' : `${z}%`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Insert / Edit Footnote or Endnote Modal (Rich Formatting + Hyperlink Toolbar) */}
      <DashboardModal
        open={noteModalOpen}
        title={
          noteModalEditingId
            ? `Edit ${noteModalKind === 'endnote' ? 'Endnote' : 'Footnote'}`
            : `Insert ${noteModalKind === 'endnote' ? 'Endnote' : 'Footnote'}`
        }
        subtitle={
          noteModalKind === 'endnote'
            ? 'Collected sequentially at the end of the manuscript'
            : 'Appears at the bottom of the page containing its reference marker'
        }
        onClose={() => setNoteModalOpen(false)}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSaveNote} className="space-y-3.5">
          {noteError && (
            <div className="p-2.5 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
              {noteError}
            </div>
          )}

          <div>
            <label htmlFor="ms-note-editor" className="block text-xs font-medium text-[#0B192C] mb-1.5">
              Citation / Reference Text *
            </label>

            <div className="border border-[#D8D0C1] bg-white focus-within:border-[#0B192C]">
              {/* Footnote Mini Toolbar */}
              <div className="flex flex-wrap items-center gap-1 px-2 py-1.5 bg-[#FAF8F3] border-b border-[#E5DFD3]">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => execNoteFormat('bold')}
                  title="Bold (Ctrl+B)"
                  aria-label="Bold footnote text"
                  className={toolBtn(noteActiveFormats.bold)}
                >
                  <Bold size={13} />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => execNoteFormat('italic')}
                  title="Italic (Ctrl+I)"
                  aria-label="Italic footnote text"
                  className={toolBtn(noteActiveFormats.italic)}
                >
                  <Italic size={13} />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => execNoteFormat('underline')}
                  title="Underline (Ctrl+U)"
                  aria-label="Underline footnote text"
                  className={toolBtn(noteActiveFormats.underline)}
                >
                  <Underline size={13} />
                </button>

                <span className="w-px h-4 bg-[#D8D0C1] mx-1" aria-hidden="true" />

                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => openNoteLinkBar()}
                  title="Insert or edit hyperlink (Ctrl+K)"
                  aria-label={noteActiveLink ? 'Edit Link' : 'Insert Link'}
                  className={`${toolBtn(noteLinkBarOpen || Boolean(noteActiveLink))} gap-1 px-2 text-[11px] font-medium`}
                >
                  <Link2 size={13} />
                  <span>{noteActiveLink ? 'Edit Link' : 'Insert Link'}</span>
                </button>

                {noteActiveLink && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleRemoveNoteLink()}
                    title="Remove hyperlink"
                    aria-label="Remove Link"
                    className="inline-flex items-center gap-1 h-7 px-2 text-[11px] font-medium border border-[#E5DFD3] bg-white text-[#991B1B] hover:border-[#991B1B] cursor-pointer"
                  >
                    <Unlink size={12} />
                    <span>Remove Link</span>
                  </button>
                )}

                <span className="ml-auto hidden sm:inline font-mono text-[10px] text-[#5B6676]">
                  Ctrl+K
                </span>
              </div>

              {/* Inline Insert / Edit Link Bar inside Footnote Editor */}
              {noteLinkBarOpen && (
                <div className="p-2.5 bg-[#F4F1EA] border-b border-[#D8D0C1] space-y-2">
                  {noteLinkError && (
                    <div className="px-2 py-1.5 bg-[#FEF2F2] border border-[#991B1B] text-[11px] text-[#991B1B]">
                      {noteLinkError}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="ms-note-link-text" className="block text-[10px] font-medium text-[#0B192C] mb-0.5">
                        Display Text
                      </label>
                      <input
                        id="ms-note-link-text"
                        type="text"
                        value={noteLinkTextInput}
                        onChange={(e) => setNoteLinkTextInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleApplyNoteLink();
                          }
                        }}
                        placeholder="e.g. Supreme Court of India"
                        className="w-full px-2 py-1 text-xs border border-[#D8D0C1] bg-white focus:outline-none focus:border-[#0B192C]"
                      />
                    </div>
                    <div>
                      <label htmlFor="ms-note-link-url" className="block text-[10px] font-medium text-[#0B192C] mb-0.5">
                        URL *
                      </label>
                      <input
                        id="ms-note-link-url"
                        type="text"
                        autoFocus
                        value={noteLinkUrlInput}
                        onChange={(e) => {
                          setNoteLinkUrlInput(e.target.value);
                          setNoteLinkError('');
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleApplyNoteLink();
                          }
                        }}
                        placeholder="https://main.sci.gov.in/... or doi:10.xxxx/..."
                        className="w-full px-2 py-1 text-xs border border-[#D8D0C1] bg-white focus:outline-none focus:border-[#0B192C]"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    {editingNoteLinkElRef.current ? (
                      <button
                        type="button"
                        onClick={() => handleRemoveNoteLink()}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-[#991B1B] border border-[#E5DFD3] bg-white hover:border-[#991B1B] cursor-pointer"
                      >
                        <Unlink size={11} />
                        <span>Remove Link</span>
                      </button>
                    ) : (
                      <span className="text-[10px] text-[#5B6676]">Opens in a new tab</span>
                    )}
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setNoteLinkBarOpen(false);
                          setNoteLinkError('');
                          editingNoteLinkElRef.current = null;
                        }}
                        className="px-2.5 py-1 text-[11px] border border-[#D8D0C1] bg-white text-[#333D4B] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleApplyNoteLink}
                        className="px-3 py-1 text-[11px] font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
                      >
                        {editingNoteLinkElRef.current ? 'Update Link' : 'Apply Link'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Rich Footnote ContentEditable Area */}
              <div
                ref={noteEditorRef}
                id="ms-note-editor"
                role="textbox"
                aria-multiline="true"
                aria-label="Citation or reference text"
                contentEditable
                suppressContentEditableWarning
                data-placeholder="e.g. See Article 21 of the Constitution of India. Read the full judgment at Supreme Court of India."
                onInput={() => {
                  setNoteError('');
                  const noteEl = noteEditorRef.current;
                  if (noteEl) savedNoteRangeRef.current = cloneSafeRange(noteEl);
                  refreshNoteToolbarState();
                }}
                onPaste={handleNoteEditorPaste}
                onKeyDown={handleNoteEditorKeyDown}
                onKeyUp={() => {
                  const noteEl = noteEditorRef.current;
                  if (noteEl) savedNoteRangeRef.current = cloneSafeRange(noteEl);
                  refreshNoteToolbarState();
                }}
                onMouseUp={() => {
                  const noteEl = noteEditorRef.current;
                  if (noteEl) savedNoteRangeRef.current = cloneSafeRange(noteEl);
                  refreshNoteToolbarState();
                }}
                onClick={handleNoteEditorClick}
                className="note-rich-editor min-h-[112px] max-h-[240px] overflow-y-auto px-3 py-2 text-[11pt] leading-[1.45] font-[Times_New_Roman,Times,Georgia,serif] text-[#1a1a1a] bg-[#FAF8F3] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Active Link Quick Actions Chip */}
            {noteActiveLink && !noteLinkBarOpen && (
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 bg-[#eff6ff] border border-[#bfdbfe] text-[11px]">
                <span className="truncate max-w-[240px] text-[#1e3a8a] font-mono">
                  {noteActiveLink.href}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={sanitizeLinkUrl(noteActiveLink.href) || undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-[#1e3a8a] hover:underline font-medium"
                  >
                    <ExternalLink size={11} />
                    <span>Open</span>
                  </a>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => openNoteLinkBar(noteActiveLink.el)}
                    className="text-[#0B192C] hover:underline font-medium cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleRemoveNoteLink(noteActiveLink.el)}
                    className="text-[#991B1B] hover:underline font-medium cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              </div>
            )}

            <p className="text-[11px] text-[#5B6676] mt-1.5">
              URLs and DOIs (e.g. https://..., www., doi:10.1093/...) are auto-linked. Select text and click <strong>Insert Link</strong> to attach a custom hyperlink.
            </p>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            {noteModalEditingId ? (
              <button
                type="button"
                onClick={() => handleDeleteNote(noteModalEditingId)}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs text-[#991B1B] border border-[#E5DFD3] hover:border-[#991B1B] cursor-pointer"
              >
                <Trash2 size={13} />
                <span>Remove</span>
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setNoteModalOpen(false)}
                className="px-4 py-2 text-xs border border-[#D8D0C1] text-[#333D4B] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
              >
                {noteModalEditingId ? 'Save Changes' : `Insert ${noteModalKind === 'endnote' ? 'Endnote' : 'Footnote'}`}
              </button>
            </div>
          </div>
        </form>
      </DashboardModal>

      {/* Insert Image by URL Modal (No File Upload Picker) */}
      <DashboardModal
        open={imageModalOpen}
        title="Insert Figure / Image"
        subtitle="Embed a diagram, chart, or legal illustration via public HTTPS/HTTP URL"
        onClose={() => setImageModalOpen(false)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleInsertImage} className="space-y-3.5">
          {imageError && (
            <div className="p-2.5 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
              {imageError}
            </div>
          )}
          <div>
            <label htmlFor="ms-img-url" className="block text-xs font-medium text-[#0B192C] mb-1">
              Image URL (https://...) *
            </label>
            <input
              id="ms-img-url"
              required
              autoFocus
              value={imageUrlInput}
              onChange={(e) => {
                setImageUrlInput(e.target.value);
                setImageError('');
              }}
              placeholder="https://example.org/diagram.png"
              className="w-full px-3 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
          <div>
            <label htmlFor="ms-img-alt" className="block text-xs font-medium text-[#0B192C] mb-1">
              Alt Text
            </label>
            <input
              id="ms-img-alt"
              value={imageAltInput}
              onChange={(e) => setImageAltInput(e.target.value)}
              placeholder="Brief description of the figure"
              className="w-full px-3 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
          <div>
            <label htmlFor="ms-img-caption" className="block text-xs font-medium text-[#0B192C] mb-1">
              Caption (optional)
            </label>
            <input
              id="ms-img-caption"
              value={imageCaptionInput}
              onChange={(e) => setImageCaptionInput(e.target.value)}
              placeholder="e.g. Figure 1: Institutional oversight framework"
              className="w-full px-3 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setImageModalOpen(false)} className="px-4 py-2 text-xs border border-[#D8D0C1] text-[#333D4B] cursor-pointer">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer">
              Insert Image
            </button>
          </div>
        </form>
      </DashboardModal>

      {/* Insert / Edit Hyperlink Modal */}
      <DashboardModal
        open={linkModalOpen}
        title={editingLinkElRef.current ? 'Edit Hyperlink' : 'Insert Hyperlink'}
        subtitle="External links open safely in a new tab"
        onClose={() => {
          setLinkModalOpen(false);
          editingLinkElRef.current = null;
        }}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveLink} className="space-y-4">
          {linkError && (
            <div className="p-2.5 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
              {linkError}
            </div>
          )}
          <div>
            <label htmlFor="ms-link-text" className="block text-xs font-medium text-[#0B192C] mb-1">
              Display Text
            </label>
            <input
              id="ms-link-text"
              value={linkTextInput}
              onChange={(e) => setLinkTextInput(e.target.value)}
              placeholder="e.g. Supreme Court Judgment (2024)"
              className="w-full px-3 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
          <div>
            <label htmlFor="ms-link-url" className="block text-xs font-medium text-[#0B192C] mb-1">
              URL / DOI / Email *
            </label>
            <input
              id="ms-link-url"
              required
              autoFocus
              value={linkUrlInput}
              onChange={(e) => {
                setLinkUrlInput(e.target.value);
                setLinkError('');
              }}
              placeholder="https://doi.org/10.xxxx/example"
              className="w-full px-3 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
          <div className="flex items-center justify-between gap-3 pt-2">
            {editingLinkElRef.current ? (
              <button
                type="button"
                onClick={() => handleRemoveLink(editingLinkElRef.current)}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-[#991B1B] border border-[#E5DFD3] hover:border-[#991B1B] cursor-pointer"
              >
                <Unlink size={13} />
                <span>Remove Link</span>
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setLinkModalOpen(false);
                  editingLinkElRef.current = null;
                }}
                className="px-4 py-2 text-xs border border-[#D8D0C1] text-[#333D4B] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
              >
                {editingLinkElRef.current ? 'Update Link' : 'Insert Link'}
              </button>
            </div>
          </div>
        </form>
      </DashboardModal>

      {/* Insert Table Modal */}
      <DashboardModal
        open={tableModalOpen}
        title="Insert Academic Table"
        subtitle="Structured tabular data for cases, statutes, or comparative analysis"
        onClose={() => setTableModalOpen(false)}
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleInsertTable} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ms-table-rows" className="block text-xs font-medium text-[#0B192C] mb-1">
                Rows
              </label>
              <input
                id="ms-table-rows"
                type="number"
                min={1}
                max={20}
                value={tableRows}
                onChange={(e) => setTableRows(Number(e.target.value) || 2)}
                className="w-full px-3 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white"
              />
            </div>
            <div>
              <label htmlFor="ms-table-cols" className="block text-xs font-medium text-[#0B192C] mb-1">
                Columns
              </label>
              <input
                id="ms-table-cols"
                type="number"
                min={1}
                max={10}
                value={tableCols}
                onChange={(e) => setTableCols(Number(e.target.value) || 2)}
                className="w-full px-3 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-[#333D4B] cursor-pointer">
            <input
              type="checkbox"
              checked={tableIncludeHeader}
              onChange={(e) => setTableIncludeHeader(e.target.checked)}
              className="accent-[#0B192C]"
            />
            <span>Include styled header row</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setTableModalOpen(false)}
              className="px-4 py-2 text-xs border border-[#D8D0C1] text-[#333D4B] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
            >
              Insert Table
            </button>
          </div>
        </form>
      </DashboardModal>

      {/* Realistic Paginated A4 Print Layout Preview */}
      <PrintLayoutPreview
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        content={value}
        titleForPreview={titleForPreview}
        authorForPreview={authorForPreview}
        institutionForPreview={institutionForPreview}
        categoryForPreview={categoryForPreview}
        wordCount={metrics.wordCount}
      />
    </div>
  );
}
