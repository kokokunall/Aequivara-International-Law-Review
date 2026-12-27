/**
 * Pure TypeScript rich-text manuscript parser, allowlist sanitizer, intelligent
 * paste normalizer (Microsoft Word / Google Docs / Web / Plain Text), and
 * auto-linker. Zero DOM dependency so it runs identically in browser and Node tests.
 */

import {
  DEFAULT_DOCUMENT_LAYOUT,
  parseDocumentLayoutAttr,
  serializeDocumentLayoutAttr,
  toRomanLower,
  type DocumentPageLayout,
} from './pagination';

export type TextAlignment = 'left' | 'center' | 'right' | 'justify';
export type ManuscriptBlockRole = 'title' | 'abstract' | 'keywords' | 'footnotes' | 'references';
export type NoteKind = 'footnote' | 'endnote';

export interface ManuscriptNote {
  id: string;
  kind: NoteKind;
  number: number;
  text: string;
  /** Sanitized inline HTML preserving hyperlinks, bold, italic, underline, etc. */
  html?: string;
}

export interface ManuscriptDocumentState {
  bodyHtml: string;
  footnotes: ManuscriptNote[];
  endnotes: ManuscriptNote[];
  layout: DocumentPageLayout;
}

export const ALLOWED_FONT_FAMILIES: readonly string[] = [
  'Times New Roman',
  'Georgia',
  'Garamond',
  'Liberation Serif',
  'Arial',
  'Calibri',
] as const;

export const ALLOWED_FONT_SIZES_PT: readonly number[] = [
  9, 10, 10.5, 11, 11.5, 12, 13, 14, 16, 18, 19, 20, 24,
] as const;

export const ALLOWED_LINE_SPACINGS: readonly string[] = ['1.0', '1.15', '1.5', '2.0'] as const;

const ALLOWED_BLOCK_ROLES = new Set<ManuscriptBlockRole>([
  'title',
  'abstract',
  'keywords',
  'footnotes',
  'references',
]);

export interface ManuscriptSectionTemplate {
  label: string;
  level: 'h1' | 'h2';
}

/**
 * Optional academic research paper structure headings authors can insert at will.
 * Never forced or automatically injected.
 */
export const ACADEMIC_SECTION_TEMPLATES: readonly ManuscriptSectionTemplate[] = [
  { label: 'Research Paper Title', level: 'h1' },
  { label: 'Author Information', level: 'h2' },
  { label: 'Abstract', level: 'h1' },
  { label: 'Keywords', level: 'h2' },
  { label: 'Introduction', level: 'h1' },
  { label: 'Research Objectives', level: 'h2' },
  { label: 'Research Questions', level: 'h2' },
  { label: 'Research Methodology', level: 'h1' },
  { label: 'Legal Analysis and Discussion', level: 'h1' },
  { label: 'Case Laws and Statutory References', level: 'h1' },
  { label: 'Findings', level: 'h1' },
  { label: 'Conclusion', level: 'h1' },
  { label: 'References / Bibliography', level: 'h1' },
] as const;

const RECOGNIZED_HEADING_PATTERNS: readonly RegExp[] = [
  /^abstract$/i,
  /^executive\s+summary$/i,
  /^summary$/i,
  /^keywords?\b\s*:?$/i,
  /^author\s+(?:information|details)$/i,
  /^introduction$/i,
  /^overview$/i,
  /^preliminar(?:y|ies)$/i,
  /^background(?:\s+and\s+context|\s+of\s+the\s+study)?$/i,
  /^historical\s+(?:background|context|evolution|perspective)$/i,
  /^literature\s+review$/i,
  /^review\s+of\s+(?:the\s+)?literature$/i,
  /^theoretical\s+framework$/i,
  /^conceptual\s+framework$/i,
  /^statement\s+of\s+(?:the\s+)?problem$/i,
  /^research\s+objectives?$/i,
  /^objectives?(?:\s+of\s+the\s+study)?$/i,
  /^aims?\s+and\s+objectives?$/i,
  /^research\s+questions?$/i,
  /^hypothesis$/i,
  /^research\s+methodology$/i,
  /^methodology$/i,
  /^scope\s+and\s+limitations?$/i,
  /^limitations?\s+of\s+the\s+study$/i,
  /^legal\s+framework$/i,
  /^statutory\s+(?:framework|provisions?|regime|analysis)$/i,
  /^regulatory\s+framework$/i,
  /^institutional\s+framework$/i,
  /^constitutional\s+(?:framework|perspective|position|provisions?|analysis)$/i,
  /^international\s+(?:perspective|framework|standards?|instruments?)$/i,
  /^legal\s+analysis(?:\s+and\s+discussion)?$/i,
  /^analysis\s+and\s+discussion$/i,
  /^critical\s+analysis$/i,
  /^comparative\s+(?:analysis|study|perspective|jurisprudence)$/i,
  /^empirical\s+(?:analysis|findings|study)$/i,
  /^case\s+(?:laws?|studies|study)(?:\s+and\s+statutory\s+references|\s+analysis)?$/i,
  /^statutory\s+references?$/i,
  /^statutes?\s+referred$/i,
  /^cases?\s+cited$/i,
  /^table\s+of\s+(?:cases|statutes|authorities)$/i,
  /^judicial\s+(?:precedents?|response|interpretation|trends?)$/i,
  /^emerging\s+(?:challenges?|issues?|trends?)$/i,
  /^challenges?\s+and\s+(?:issues?|opportunities|prospects)$/i,
  /^discussion$/i,
  /^findings(?:\s+and\s+(?:observations|analysis|discussion))?$/i,
  /^(?:key|major|research)\s+(?:findings|observations)$/i,
  /^observations?$/i,
  /^recommendations?(?:\s+and\s+suggestions)?$/i,
  /^policy\s+recommendations?$/i,
  /^suggestions?(?:\s+and\s+recommendations)?$/i,
  /^future\s+(?:scope|directions?)$/i,
  /^conclusion(?:\s+and\s+(?:recommendations|suggestions|way\s+forward))?$/i,
  /^concluding\s+remarks?$/i,
  /^way\s+forward$/i,
  /^references?(?:\s*(?:\/|and|&)\s*bibliography)?$/i,
  /^bibliography$/i,
  /^primary\s+sources?$/i,
  /^secondary\s+sources?$/i,
  /^list\s+of\s+(?:abbreviations|references|cases|statutes)$/i,
  /^abbreviations?$/i,
  /^footnotes?$/i,
  /^endnotes?$/i,
  /^notes?$/i,
  /^acknowledgements?$/i,
  /^acknowledgments?$/i,
  /^annexure(?:\s+[a-z0-9]+)?$/i,
  /^appendix(?:\s+[a-z0-9]+)?$/i,
];

const VOID_TAGS = new Set(['br', 'hr', 'img', 'meta', 'link', 'input', 'col', 'area', 'base', 'wbr']);
const DROP_CONTENT_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'form',
  'button',
  'textarea',
  'select',
  'option',
  'svg',
  'math',
  'noscript',
  'title',
  'head',
  'xml',
  'template',
]);
const BLOCK_TAGS = new Set([
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'div',
  'section',
  'article',
  'header',
  'footer',
  'main',
  'aside',
  'blockquote',
  'ul',
  'ol',
  'li',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'pre',
  'hr',
  'figure',
  'figcaption',
]);

// ============================================================================
// Entity Encoding / Decoding & Safe URL Validation
// ============================================================================

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeAttr(input: string): string {
  return escapeHtml(input);
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '\u2013',
  mdash: '\u2014',
  lsquo: '\u2018',
  rsquo: '\u2019',
  ldquo: '\u201C',
  rdquo: '\u201D',
  hellip: '\u2026',
  copy: '\u00A9',
  reg: '\u00AE',
  trade: '\u2122',
  sect: '\u00A7',
  para: '\u00B6',
  bull: '\u2022',
  middot: '\u00B7',
  deg: '\u00B0',
  times: '\u00D7',
  divide: '\u00F7',
  laquo: '\u00AB',
  raquo: '\u00BB',
  ensp: ' ',
  emsp: ' ',
  thinsp: ' ',
};

export function decodeHtmlEntities(input: string): string {
  return input.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    const lower = entity.toLowerCase();
    if (lower.startsWith('#x')) {
      const code = parseInt(lower.slice(2), 16);
      if (Number.isFinite(code) && code > 0 && code <= 0x10ffff) {
        return String.fromCodePoint(code);
      }
      return match;
    }
    if (lower.startsWith('#')) {
      const code = parseInt(lower.slice(1), 10);
      if (Number.isFinite(code) && code > 0 && code <= 0x10ffff) {
        return String.fromCodePoint(code);
      }
      return match;
    }
    return Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, lower)
      ? NAMED_ENTITIES[lower]
      : match;
  });
}

/**
 * Validates and normalizes user-supplied or pasted URLs.
 * Only allows http:, https:, and mailto: schemes.
 * Returns empty string for invalid or unsafe URLs (e.g. javascript:, data:, vbscript:).
 */
export function sanitizeLinkUrl(rawUrl: string): string {
  if (!rawUrl) return '';
  let candidate = decodeHtmlEntities(rawUrl).trim();
  // Strip control characters and whitespace tricks (e.g. java\tscript:)
  candidate = candidate.replace(/[\u0000-\u001F\u007F]+/g, '');
  if (!candidate) return '';

  // Support DOI references: doi:10.1234/abcd or bare 10.1234/abcd
  const doiMatch = candidate.match(/^(?:doi\s*:\s*)?(10\.\d{4,9}\/[^\s"<>]+)$/i);
  if (doiMatch) {
    return `https://doi.org/${doiMatch[1]}`;
  }

  // Support bare www. domains
  if (/^www\.[a-z0-9-]+(?:\.[a-z0-9-]+)+/i.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  // Block protocol-relative or dangerous schemes
  if (/^(javascript|vbscript|data|file|blob):/i.test(candidate)) {
    return '';
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      if (!parsed.hostname || !parsed.hostname.includes('.')) return '';
      return parsed.href;
    }
    if (parsed.protocol === 'mailto:') {
      return parsed.pathname && parsed.pathname.includes('@') ? parsed.href : '';
    }
    return '';
  } catch {
    return '';
  }
}

/**
 * Strips trailing sentence punctuation from auto-detected URLs while preserving
 * balanced parentheses (common in legal citations / Wikipedia links).
 */
function trimAutoUrl(raw: string): { url: string; trailing: string } {
  let url = raw;
  let trailing = '';

  while (url.length > 0) {
    const last = url[url.length - 1];
    if (last === '.' || last === ',' || last === ';' || last === ':' || last === '!' || last === '?') {
      trailing = last + trailing;
      url = url.slice(0, -1);
      continue;
    }
    if (last === ')' || last === ']') {
      const openChar = last === ')' ? '(' : '[';
      let openCount = 0;
      let closeCount = 0;
      for (const ch of url) {
        if (ch === openChar) openCount++;
        else if (ch === last) closeCount++;
      }
      if (closeCount > openCount) {
        trailing = last + trailing;
        url = url.slice(0, -1);
        continue;
      }
    }
    break;
  }

  return { url, trailing };
}

const AUTO_LINK_REGEX =
  /(https?:\/\/[^\s<>"']+|www\.[a-z0-9-]+(?:\.[a-z0-9-]+)+[^\s<>"']*|doi\s*:\s*10\.\d{4,9}\/[^\s<>"']+|(^|[^\w/])10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+)/gi;

/**
 * Converts plain-text URLs and DOI references into safe clickable anchor HTML.
 */
function autolinkPlainTextToHtml(text: string): string {
  AUTO_LINK_REGEX.lastIndex = 0;
  let out = '';
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = AUTO_LINK_REGEX.exec(text)) !== null) {
    // When the bare-DOI branch matches, group 2 captures any non-word/non-slash leading char.
    const leadingPrefix = match[2] || '';
    const matchStart = match.index + leadingPrefix.length;
    const rawMatched = leadingPrefix ? match[0].slice(leadingPrefix.length) : match[0];

    if (matchStart > lastIndex) {
      out += escapeHtml(text.slice(lastIndex, matchStart));
    }
    const { url: rawCandidate, trailing } = trimAutoUrl(rawMatched);
    const safeHref = sanitizeLinkUrl(rawCandidate);
    if (safeHref) {
      out += `<a href="${escapeAttr(safeHref)}" target="_blank" rel="noopener noreferrer">${escapeHtml(rawCandidate)}</a>`;
      if (trailing) out += escapeHtml(trailing);
    } else {
      out += escapeHtml(rawMatched);
    }
    lastIndex = matchStart + rawMatched.length;
  }

  if (lastIndex < text.length) {
    out += escapeHtml(text.slice(lastIndex));
  }
  return out;
}

// ============================================================================
// Pure-TS HTML Tokenizer & Tree Builder (No DOM Dependency)
// ============================================================================

interface RawNode {
  type: 'element' | 'text';
  tag?: string;
  attrs?: Record<string, string>;
  children?: RawNode[];
  text?: string;
}

function parseAttributes(attrString: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex = /([a-zA-Z_:][\w:.-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(attrString)) !== null) {
    const key = match[1].toLowerCase();
    const val = match[2] ?? match[3] ?? match[4] ?? '';
    attrs[key] = decodeHtmlEntities(val);
  }
  return attrs;
}

function parseStyleDeclarations(styleAttr: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!styleAttr) return result;
  for (const part of styleAttr.split(';')) {
    const colonIdx = part.indexOf(':');
    if (colonIdx === -1) continue;
    const key = part.slice(0, colonIdx).trim().toLowerCase();
    const val = part.slice(colonIdx + 1).trim().toLowerCase();
    if (key && val) result[key] = val;
  }
  return result;
}

function parseRawHtml(html: string): RawNode[] {
  // Strip HTML comments (including Word conditional comments like <!--[if gte mso 9]>...<![endif]-->)
  const cleaned = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '')
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!DOCTYPE[^>]*>/gi, '');

  const root: RawNode = { type: 'element', tag: '#root', children: [] };
  const stack: RawNode[] = [root];
  const tagRegex = /<\/?([a-zA-Z][a-zA-Z0-9:-]*)(\s(?:"[^"]*"|'[^']*'|[^>"'])*)?\/?>/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tagRegex.exec(cleaned)) !== null) {
    const current = stack[stack.length - 1];
    if (match.index > lastIndex) {
      const rawText = cleaned.slice(lastIndex, match.index);
      const decoded = decodeHtmlEntities(rawText);
      if (decoded) {
        current.children!.push({ type: 'text', text: decoded });
      }
    }

    const fullMatch = match[0];
    const isClosing = fullMatch.startsWith('</');
    const isSelfClosing = fullMatch.endsWith('/>');
    const tag = match[1].toLowerCase().replace(/^.*:/, ''); // Strip XML namespaces like o:p -> p

    // Special skip for dropped tags (script/style/etc.): advance past matching closing tag
    if (!isClosing && DROP_CONTENT_TAGS.has(tag)) {
      const closeRe = new RegExp(`</(?:[a-zA-Z0-9-]+:)?${tag}\\s*>`, 'gi');
      closeRe.lastIndex = tagRegex.lastIndex;
      const closeMatch = closeRe.exec(cleaned);
      if (closeMatch) {
        tagRegex.lastIndex = closeMatch.index + closeMatch[0].length;
        lastIndex = tagRegex.lastIndex;
        continue;
      }
      // No closing tag found — skip rest safely
      lastIndex = cleaned.length;
      break;
    }

    if (isClosing) {
      // Pop until matching tag (avoiding popping root)
      for (let i = stack.length - 1; i >= 1; i--) {
        if (stack[i].tag === tag) {
          stack.length = i;
          break;
        }
      }
      lastIndex = tagRegex.lastIndex;
      continue;
    }

    const attrs = parseAttributes(match[2] || '');
    const node: RawNode = { type: 'element', tag, attrs, children: [] };

    // Auto-close implicit siblings (e.g. consecutive <p>, <li>, <tr>, <td>, <th>)
    const parent = stack[stack.length - 1];
    if (tag === 'p' && parent.tag === 'p') {
      stack.pop();
    } else if (tag === 'li' && parent.tag === 'li') {
      stack.pop();
    } else if ((tag === 'td' || tag === 'th') && (parent.tag === 'td' || parent.tag === 'th')) {
      stack.pop();
    } else if (tag === 'tr' && (parent.tag === 'td' || parent.tag === 'th' || parent.tag === 'tr')) {
      while (
        stack.length > 1 &&
        (stack[stack.length - 1].tag === 'td' ||
          stack[stack.length - 1].tag === 'th' ||
          stack[stack.length - 1].tag === 'tr')
      ) {
        stack.pop();
      }
    }

    stack[stack.length - 1].children!.push(node);

    if (!VOID_TAGS.has(tag) && !isSelfClosing) {
      stack.push(node);
    }

    lastIndex = tagRegex.lastIndex;
  }

  if (lastIndex < cleaned.length) {
    const decoded = decodeHtmlEntities(cleaned.slice(lastIndex));
    if (decoded) {
      stack[stack.length - 1].children!.push({ type: 'text', text: decoded });
    }
  }

  return root.children || [];
}

function getRawTextContent(node: RawNode): string {
  if (node.type === 'text') return node.text || '';
  if (node.tag === 'br') return '\n';
  return (node.children || []).map(getRawTextContent).join('');
}

function isWhitespaceOnlyText(text: string): boolean {
  return text.replace(/\u00A0/g, ' ').trim().length === 0;
}

function extractAlignFromNode(node: RawNode): TextAlignment | undefined {
  const dataAlign = (node.attrs?.['data-align'] || node.attrs?.align || '').toLowerCase();
  if (dataAlign === 'left' || dataAlign === 'center' || dataAlign === 'right' || dataAlign === 'justify') {
    return dataAlign;
  }
  const styles = parseStyleDeclarations(node.attrs?.style);
  const ta = (styles['text-align'] || '').toLowerCase();
  if (ta === 'left' || ta === 'center' || ta === 'right' || ta === 'justify') {
    return ta;
  }
  return undefined;
}

function extractRoleFromNode(node: RawNode): ManuscriptBlockRole | undefined {
  const raw = (node.attrs?.['data-role'] || '').toLowerCase() as ManuscriptBlockRole;
  return ALLOWED_BLOCK_ROLES.has(raw) ? raw : undefined;
}

function roleAttrString(role?: ManuscriptBlockRole): string {
  if (!role || !ALLOWED_BLOCK_ROLES.has(role)) return '';
  return ` data-role="${role}"`;
}

function alignAttrString(align?: TextAlignment): string {
  if (!align || align === 'left') return '';
  return ` data-align="${align}"`;
}

function blockAttrsString(align?: TextAlignment, role?: ManuscriptBlockRole): string {
  return `${roleAttrString(role)}${alignAttrString(align)}`;
}

function detectWordHeadingLevel(node: RawNode): 'h1' | 'h2' | 'h3' | null {
  const cls = (node.attrs?.class || '').toLowerCase();
  if (/\bmsotitle\b|\bmsoheading1\b/.test(cls)) return 'h1';
  if (/\bmsosubtitle\b|\bmsoheading2\b/.test(cls)) return 'h2';
  if (/\bmsoheading3\b|\bmsoheading4\b|\bmsoheading5\b|\bmsoheading6\b/.test(cls)) return 'h3';

  if (node.attrs?.role?.toLowerCase() === 'heading') {
    const level = parseInt(node.attrs['aria-level'] || '2', 10);
    if (level <= 1) return 'h1';
    if (level === 2) return 'h2';
    return 'h3';
  }
  return null;
}

function isWordListParagraph(node: RawNode): boolean {
  const cls = (node.attrs?.class || '').toLowerCase();
  const style = (node.attrs?.style || '').toLowerCase();
  return cls.includes('msolistparagraph') || style.includes('mso-list:');
}

function classifyWordListItem(text: string): { kind: 'ol' | 'ul'; cleanedPrefix: RegExp } | null {
  const trimmed = text.replace(/\u00A0/g, ' ').trimStart();
  if (/^(?:\d+[.)]|[a-zA-Z][.)]|\([a-zA-Z0-9]+\)|[ivxIVX]+[.)])\s+/.test(trimmed)) {
    return {
      kind: 'ol',
      cleanedPrefix: /^\s*(?:\d+[.)]|[a-zA-Z][.)]|\([a-zA-Z0-9]+\)|[ivxIVX]+[.)])\s+/,
    };
  }
  if (/^[•·▪◦‣⁃–—\-*o]\s+/.test(trimmed)) {
    return {
      kind: 'ul',
      cleanedPrefix: /^\s*[•·▪◦‣⁃–—\-*o]\s+/,
    };
  }
  return null;
}

function stripLeadingListMarker(nodes: RawNode[], prefixRegex: RegExp): RawNode[] {
  let stripped = false;
  const walk = (arr: RawNode[]): RawNode[] => {
    const out: RawNode[] = [];
    for (const child of arr) {
      if (stripped) {
        out.push(child);
        continue;
      }
      if (child.type === 'text') {
        const txt = child.text || '';
        const replaced = txt.replace(prefixRegex, '');
        if (replaced !== txt) {
          stripped = true;
          if (replaced) out.push({ type: 'text', text: replaced });
        } else if (!isWhitespaceOnlyText(txt)) {
          stripped = true;
          out.push(child);
        }
      } else {
        const style = (child.attrs?.style || '').toLowerCase();
        // Drop Word's mso-list:Ignore bullet/number marker span completely
        if (style.includes('mso-list:ignore')) {
          stripped = true;
          continue;
        }
        const nextChildren = walk(child.children || []);
        if (nextChildren.length > 0) {
          out.push({ ...child, children: nextChildren });
        }
      }
    }
    return out;
  };
  return walk(nodes);
}

// ============================================================================
// Sanitized HTML Serialization (Allowlist-Only)
// ============================================================================

function serializeInlineChildren(nodes: RawNode[], inLink: boolean): string {
  let html = '';
  for (const node of nodes) {
    html += serializeInlineNode(node, inLink);
  }
  return html;
}

function sanitizeImageUrl(rawUrl: string): string {
  if (!rawUrl) return '';
  let candidate = decodeHtmlEntities(rawUrl).trim();
  candidate = candidate.replace(/[\u0000-\u001F\u007F]+/g, '');
  if (!candidate) return '';
  if (/^(javascript|vbscript|data|file|blob):/i.test(candidate)) return '';
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    if (!parsed.hostname || !parsed.hostname.includes('.')) return '';
    return parsed.href;
  } catch {
    return '';
  }
}

export function sanitizeColorHex(rawColor: string | undefined): string {
  if (!rawColor) return '';
  const c = rawColor.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(c)) return c;
  if (/^#[0-9a-f]{3}$/.test(c)) {
    return `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}`;
  }
  const rgbMatch = c.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*[\d.]+)?\s*\)$/);
  if (rgbMatch) {
    const toHex = (n: string) => Math.max(0, Math.min(255, parseInt(n, 10))).toString(16).padStart(2, '0');
    return `#${toHex(rgbMatch[1])}${toHex(rgbMatch[2])}${toHex(rgbMatch[3])}`;
  }
  return '';
}

function sanitizeFontFamily(rawFamily: string | undefined): string {
  if (!rawFamily) return '';
  const cleaned = rawFamily.replace(/['"]/g, '').split(',')[0]?.trim().toLowerCase();
  if (!cleaned) return '';
  const match = ALLOWED_FONT_FAMILIES.find((f) => f.toLowerCase() === cleaned);
  return match || '';
}

function sanitizeFontSizePt(rawSize: string | undefined): number | undefined {
  if (!rawSize) return undefined;
  const ptMatch = rawSize.trim().toLowerCase().match(/^(\d+(?:\.\d+)?)\s*pt$/);
  if (ptMatch) {
    const val = parseFloat(ptMatch[1]);
    if (Number.isFinite(val) && val >= 8 && val <= 36) return Math.round(val * 2) / 2;
  }
  return undefined;
}

function sanitizeNoteId(rawId: string | undefined): string {
  if (!rawId) return '';
  const cleaned = rawId.trim();
  return /^[a-zA-Z0-9_-]{2,48}$/.test(cleaned) ? cleaned : '';
}

function extractInlineStyleAttrs(node: RawNode): {
  color?: string;
  backgroundColor?: string;
  fontFamily?: string;
  fontSizePt?: number;
} {
  const styles = parseStyleDeclarations(node.attrs?.style);
  const color = sanitizeColorHex(node.attrs?.['data-color'] || styles['color']);
  const bg = sanitizeColorHex(node.attrs?.['data-bg'] || styles['background-color']);
  const fontFamily = sanitizeFontFamily(node.attrs?.['data-font'] || styles['font-family']);
  const fontSizePt = sanitizeFontSizePt(
    node.attrs?.['data-size'] ? `${node.attrs['data-size']}pt` : styles['font-size']
  );
  // Ignore default black/white browser echo styles during Word/Docs paste
  const result: { color?: string; backgroundColor?: string; fontFamily?: string; fontSizePt?: number } = {};
  if (color && color !== '#000000' && color !== '#1a1a1a' && node.attrs?.['data-color']) {
    result.color = color;
  }
  if (bg && bg !== '#ffffff' && node.attrs?.['data-bg']) {
    result.backgroundColor = bg;
  }
  if (fontFamily && node.attrs?.['data-font']) {
    result.fontFamily = fontFamily;
  }
  if (fontSizePt && node.attrs?.['data-size']) {
    result.fontSizePt = fontSizePt;
  }
  return result;
}

function buildInlineSpanAttrs(st: {
  color?: string;
  backgroundColor?: string;
  fontFamily?: string;
  fontSizePt?: number;
}): string {
  const attrs: string[] = [];
  const css: string[] = [];
  if (st.color) {
    attrs.push(`data-color="${st.color}"`);
    css.push(`color:${st.color}`);
  }
  if (st.backgroundColor) {
    attrs.push(`data-bg="${st.backgroundColor}"`);
    css.push(`background-color:${st.backgroundColor}`);
  }
  if (st.fontFamily) {
    attrs.push(`data-font="${escapeAttr(st.fontFamily)}"`);
    css.push(`font-family:'${st.fontFamily}',serif`);
  }
  if (st.fontSizePt) {
    attrs.push(`data-size="${st.fontSizePt}"`);
    css.push(`font-size:${st.fontSizePt}pt`);
  }
  if (attrs.length === 0) return '';
  return ` ${attrs.join(' ')} style="${escapeAttr(css.join(';'))}"`;
}

function extractLineSpacing(node: RawNode): string | undefined {
  const raw = (node.attrs?.['data-line-spacing'] || '').trim();
  return ALLOWED_LINE_SPACINGS.includes(raw) ? raw : undefined;
}

function extractIndentLevel(node: RawNode): number | undefined {
  const raw = parseInt(node.attrs?.['data-indent'] || '', 10);
  if (Number.isFinite(raw) && raw >= 1 && raw <= 5) return raw;
  return undefined;
}

function extendedBlockAttrsString(
  align?: TextAlignment,
  role?: ManuscriptBlockRole,
  lineSpacing?: string,
  indent?: number
): string {
  let out = blockAttrsString(align, role);
  if (lineSpacing && ALLOWED_LINE_SPACINGS.includes(lineSpacing)) {
    out += ` data-line-spacing="${lineSpacing}"`;
  }
  if (indent && indent >= 1 && indent <= 5) {
    out += ` data-indent="${indent}"`;
  }
  return out;
}

function serializeInlineNode(node: RawNode, inLink: boolean): string {
  if (node.type === 'text') {
    const txt = (node.text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    if (!txt) return '';
    // Keep spaces clean but preserve line breaks if any inside inline text
    const collapsed = txt.replace(/\u00A0/g, ' ').replace(/[ \t]{2,}/g, ' ');
    return inLink ? escapeHtml(collapsed) : autolinkPlainTextToHtml(collapsed);
  }

  const tag = node.tag || '';
  const children = node.children || [];
  const styles = parseStyleDeclarations(node.attrs?.style);

  if (tag === 'br') return '<br />';

  if (tag === 'img') {
    const safeSrc = sanitizeImageUrl(node.attrs?.src || '');
    if (!safeSrc) return '';
    const alt = (node.attrs?.alt || '').trim().slice(0, 200);
    return `<img src="${escapeAttr(safeSrc)}" alt="${escapeAttr(alt)}" />`;
  }

  if (tag === 'a' && !inLink) {
    const href = sanitizeLinkUrl(node.attrs?.href || '');
    const inner = serializeInlineChildren(children, true);
    if (!inner.trim()) return '';
    if (!href) return inner;
    return `<a href="${escapeAttr(href)}" target="_blank" rel="noopener noreferrer">${inner}</a>`;
  }

  // Preserve footnote / endnote superscript reference markers intact
  if (tag === 'sup') {
    const fnId = sanitizeNoteId(node.attrs?.['data-footnote-id']);
    if (fnId) {
      const noteType: NoteKind = node.attrs?.['data-note-type'] === 'endnote' ? 'endnote' : 'footnote';
      const label = escapeHtml(getRawTextContent(node).trim() || (noteType === 'endnote' ? 'i' : '1'));
      return `<sup data-footnote-id="${escapeAttr(fnId)}" data-note-type="${noteType}">${label}</sup>`;
    }
  }

  // Handle Google Docs quirk: <b style="font-weight:normal"> is a neutral wrapper!
  const fw = styles['font-weight'] || '';
  const explicitlyNormalWeight =
    fw === 'normal' || fw === '400' || fw === '300' || fw === '200' || fw === '100';
  const styleBold =
    fw === 'bold' || fw === 'bolder' || fw === '600' || fw === '700' || fw === '800' || fw === '900';

  const fs = styles['font-style'] || '';
  const styleItalic = fs === 'italic' || fs === 'oblique';

  const td = styles['text-decoration'] || styles['text-decoration-line'] || '';
  const styleUnderline = td.includes('underline');
  const styleStrike = td.includes('line-through');

  let inner = serializeInlineChildren(children, inLink);
  if (!inner) return '';

  // Apply semantic inline wrappers without redundant nesting
  const isBold = ((tag === 'strong' || tag === 'b') && !explicitlyNormalWeight) || styleBold;
  const isItalic = tag === 'em' || tag === 'i' || styleItalic;
  const isUnderline = tag === 'u' || styleUnderline;
  const isStrike = tag === 's' || tag === 'strike' || tag === 'del' || styleStrike;

  if (tag === 'span' || tag === 'font') {
    const spanStyle = extractInlineStyleAttrs(node);
    const spanAttrs = buildInlineSpanAttrs(spanStyle);
    if (spanAttrs) {
      inner = `<span${spanAttrs}>${inner}</span>`;
    }
  }

  if (tag === 'sup') return `<sup>${inner}</sup>`;
  if (tag === 'sub') return `<sub>${inner}</sub>`;
  if (tag === 'code') return `<code>${inner}</code>`;

  if (isBold && !inner.startsWith('<strong>')) inner = `<strong>${inner}</strong>`;
  if (isItalic && !inner.startsWith('<em>')) inner = `<em>${inner}</em>`;
  if (isUnderline && !inner.startsWith('<u>')) inner = `<u>${inner}</u>`;
  if (isStrike && !inner.startsWith('<s>')) inner = `<s>${inner}</s>`;

  return inner;
}

function serializeTableCell(node: RawNode): string {
  const tag = node.tag === 'th' ? 'th' : 'td';
  const align = extractAlignFromNode(node);
  const colspanRaw = parseInt(node.attrs?.colspan || '1', 10);
  const rowspanRaw = parseInt(node.attrs?.rowspan || '1', 10);
  const colspan = Number.isFinite(colspanRaw) && colspanRaw > 1 ? Math.min(20, colspanRaw) : 1;
  const rowspan = Number.isFinite(rowspanRaw) && rowspanRaw > 1 ? Math.min(20, rowspanRaw) : 1;

  const attrParts: string[] = [];
  if (align && align !== 'left') attrParts.push(`data-align="${align}"`);
  if (colspan > 1) attrParts.push(`colspan="${colspan}"`);
  if (rowspan > 1) attrParts.push(`rowspan="${rowspan}"`);

  // Join multi-paragraph table cells cleanly with <br />
  const children = node.children || [];
  const hasBlocks = children.some((c) => c.type === 'element' && BLOCK_TAGS.has(c.tag || ''));
  let inner = '';
  if (hasBlocks) {
    const pieces: string[] = [];
    for (const c of children) {
      if (c.type === 'element' && (c.tag === 'p' || c.tag === 'div')) {
        const piece = serializeInlineChildren(c.children || [], false).trim();
        if (piece) pieces.push(piece);
      } else {
        const piece = serializeInlineNode(c, false).trim();
        if (piece) pieces.push(piece);
      }
    }
    inner = pieces.join('<br />');
  } else {
    inner = serializeInlineChildren(children, false).trim();
  }

  return `<${tag}${attrParts.length ? ` ${attrParts.join(' ')}` : ''}>${inner}</${tag}>`;
}

function serializeTable(node: RawNode): string {
  const headRows: string[] = [];
  const bodyRows: string[] = [];

  const collectRows = (container: RawNode, section: 'head' | 'body') => {
    for (const child of container.children || []) {
      if (child.type !== 'element') continue;
      if (child.tag === 'thead') {
        collectRows(child, 'head');
      } else if (child.tag === 'tbody' || child.tag === 'tfoot') {
        collectRows(child, 'body');
      } else if (child.tag === 'tr') {
        const cells = (child.children || [])
          .filter((c) => c.type === 'element' && (c.tag === 'td' || c.tag === 'th'))
          .map(serializeTableCell);
        if (cells.length > 0) {
          const rowHtml = `<tr>${cells.join('')}</tr>`;
          if (section === 'head') headRows.push(rowHtml);
          else bodyRows.push(rowHtml);
        }
      }
    }
  };

  collectRows(node, 'body');
  if (headRows.length === 0 && bodyRows.length === 0) return '';

  const thead = headRows.length > 0 ? `<thead>${headRows.join('')}</thead>` : '';
  const tbody = bodyRows.length > 0 ? `<tbody>${bodyRows.join('')}</tbody>` : '';
  return `<table>${thead}${tbody}</table>`;
}

function serializeList(node: RawNode): string {
  const listTag = node.tag === 'ol' ? 'ol' : 'ul';
  const items: string[] = [];

  for (const child of node.children || []) {
    if (child.type !== 'element') continue;
    if (child.tag === 'li') {
      const align = extractAlignFromNode(child);
      const inlineParts: RawNode[] = [];
      const nestedLists: string[] = [];

      for (const grand of child.children || []) {
        if (grand.type === 'element' && (grand.tag === 'ul' || grand.tag === 'ol')) {
          const nestedHtml = serializeList(grand);
          if (nestedHtml) nestedLists.push(nestedHtml);
        } else if (grand.type === 'element' && (grand.tag === 'p' || grand.tag === 'div')) {
          inlineParts.push(...(grand.children || []));
          inlineParts.push({ type: 'text', text: ' ' });
        } else {
          inlineParts.push(grand);
        }
      }

      const content = serializeInlineChildren(inlineParts, false).replace(/\s+/g, ' ').trim();
      const combined = `${content}${nestedLists.join('')}`;
      if (combined) {
        items.push(`<li${alignAttrString(align)}>${combined}</li>`);
      }
    } else if (child.tag === 'ul' || child.tag === 'ol') {
      // Nested list directly inside ul/ol — append safely
      const nested = serializeList(child);
      if (nested && items.length > 0) {
        const last = items[items.length - 1];
        items[items.length - 1] = last.replace(/<\/li>$/, `${nested}</li>`);
      } else if (nested) {
        items.push(`<li>${nested}</li>`);
      }
    }
  }

  return items.length > 0 ? `<${listTag}>${items.join('')}</${listTag}>` : '';
}

function isOnlyBoldFormatting(node: RawNode): boolean {
  const children = (node.children || []).filter(
    (c) => !(c.type === 'text' && isWhitespaceOnlyText(c.text || ''))
  );
  if (children.length === 0) return false;
  return children.every((c) => {
    if (c.type !== 'element') return false;
    const styles = parseStyleDeclarations(c.attrs?.style);
    const fw = styles['font-weight'] || '';
    const isBold =
      ((c.tag === 'strong' || c.tag === 'b') && fw !== 'normal' && fw !== '400') ||
      fw === 'bold' ||
      fw === '700' ||
      fw === '600' ||
      fw === '800';
    return isBold;
  });
}

const SENTENCE_VERB_REGEX =
  /\b(?:is|are|was|were|be|been|being|has|have|had|will|shall|must|can|may|might|should|would|could|held|states?|argues?|suggests?|shows?|found|proves?|requires?|remains?|provides?)\b/i;

function isLikelyPlainSentence(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  if (/[.!?;,]$/.test(trimmed)) return true;
  if (/https?:\/\/|www\.|doi\s*:|@/i.test(trimmed)) return true;
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length > 14) return true;
  // Uppercase long declarative sentences must never become headings
  if (words.length >= 6 && SENTENCE_VERB_REGEX.test(trimmed)) return true;
  return false;
}

/**
 * Checks whether a single standalone line is clearly an academic heading
 * (recognized section heading OR structurally valid numbered heading like
 * "1. Background", "1.1 Historical Context", "2.1.3 Scope", "II. Legal Regime").
 * Strict non-sentence guards prevent capitalized or declarative sentences from
 * being misclassified as headings.
 */
export function matchAcademicHeading(
  rawLine: string,
  options?: { allowGeneralNumbered?: boolean }
): { isHeading: boolean; level: 'h1' | 'h2' | 'h3' } {
  const trimmed = rawLine.replace(/\u00A0/g, ' ').trim();
  if (!trimmed || trimmed.length > 110) return { isHeading: false, level: 'h2' };
  // Never classify sentences ending in punctuation or containing URLs/emails as headings
  if (/[.!?;,]$/.test(trimmed) || /https?:\/\/|www\.|doi\s*:|@/i.test(trimmed)) {
    return { isHeading: false, level: 'h2' };
  }

  // Strip leading section numbering (e.g. "I. ", "II. ", "1. ", "1.2 ", "2.1.3 ", "A. ")
  const numberedDeep = trimmed.match(/^(\d+\.\d+\.\d+(?:\.\d+)*)[.)]?\s+(.+)$/);
  const numberedSub = !numberedDeep ? trimmed.match(/^(\d+\.\d+)[.)]?\s+(.+)$/) : null;
  const numberedMain = !numberedDeep && !numberedSub ? trimmed.match(/^(?:([IVXLC]+|\d+|[A-Z])[.)])\s+(.+)$/) : null;
  const core = (numberedDeep?.[2] || numberedSub?.[2] || numberedMain?.[2] || trimmed)
    .replace(/:$/, '')
    .trim();

  if (RECOGNIZED_HEADING_PATTERNS.some((re) => re.test(core))) {
    if (numberedDeep) return { isHeading: true, level: 'h3' };
    if (numberedSub) return { isHeading: true, level: 'h2' };
    if (
      /^(abstract|executive\s+summary|introduction|background|historical|literature\s+review|review\s+of|theoretical|conceptual|statement\s+of|research\s+methodology|methodology|legal\s+framework|statutory\s+framework|constitutional|legal\s+analysis|analysis\s+and|critical\s+analysis|comparative|case\s+laws?|statutory\s+references?|judicial|discussion|findings|key\s+findings|recommendations?|policy\s+recommendations?|suggestions?|conclusion|concluding|way\s+forward|references?|bibliography|footnotes?|endnotes?|acknowledg|annexure|appendix)/i.test(
        core
      )
    ) {
      return { isHeading: true, level: 'h1' };
    }
    return { isHeading: true, level: 'h2' };
  }

  if (options?.allowGeneralNumbered !== false) {
    // Deep numbered subheading: "1.1.1 Scope of Review"
    if (numberedDeep && core.length >= 2 && core.length <= 95 && /^[A-Za-z]/.test(core) && !isLikelyPlainSentence(core)) {
      return { isHeading: true, level: 'h3' };
    }
    // Second-level numbered subheading: "1.1 Evolution of Privacy"
    if (numberedSub && core.length >= 2 && core.length <= 95 && /^[A-Za-z]/.test(core) && !isLikelyPlainSentence(core)) {
      return { isHeading: true, level: 'h2' };
    }
    // Main numbered heading (Roman numeral or Arabic): "I. Historical Context" or "2. Constitutional Position"
    if (numberedMain && core.length >= 3 && core.length <= 85 && /^[A-Za-z]/.test(core)) {
      const marker = numberedMain[1];
      const isRoman = /^[IVXLC]+$/.test(marker);
      const isSingleLetterUpper = /^[A-Z]$/.test(marker);
      const words = core.split(/\s+/).filter(Boolean);
      const looksLikeHeadingCase =
        core === core.toUpperCase() ||
        /^[A-Z]/.test(core);
      if (
        looksLikeHeadingCase &&
        words.length <= 12 &&
        !isLikelyPlainSentence(core) &&
        !/\(\d{4}\)/.test(core) &&
        !/\bSCC\b|\bAIR\b|\bSCR\b|\bF\.?\d+d\b|\bU\.S\.\b/.test(core)
      ) {
        return { isHeading: true, level: isSingleLetterUpper ? 'h2' : isRoman ? 'h1' : 'h1' };
      }
    }
  }

  return { isHeading: false, level: 'h2' };
}

function hasBlockDescendant(node: RawNode): boolean {
  if (node.type !== 'element') return false;
  for (const child of node.children || []) {
    if (child.type === 'element') {
      if (BLOCK_TAGS.has(child.tag || '') || hasBlockDescendant(child)) {
        return true;
      }
    }
  }
  return false;
}

function serializeBlocks(nodes: RawNode[]): string {
  const blocks: string[] = [];
  let inlineBuffer: RawNode[] = [];
  let wordListBuffer: { kind: 'ul' | 'ol'; items: string[] } | null = null;

  const flushInlineBuffer = () => {
    if (inlineBuffer.length === 0) return;
    const rawCombined = inlineBuffer.map(getRawTextContent).join('');
    if (!isWhitespaceOnlyText(rawCombined)) {
      const inner = serializeInlineChildren(inlineBuffer, false).trim();
      if (inner) blocks.push(`<p>${inner}</p>`);
    }
    inlineBuffer = [];
  };

  const flushWordList = () => {
    if (!wordListBuffer || wordListBuffer.items.length === 0) return;
    blocks.push(
      `<${wordListBuffer.kind}>${wordListBuffer.items.map((item) => `<li>${item}</li>`).join('')}</${wordListBuffer.kind}>`
    );
    wordListBuffer = null;
  };

  for (const node of nodes) {
    if (node.type === 'text') {
      inlineBuffer.push(node);
      continue;
    }

    const tag = node.tag || '';

    // Google Docs wraps entire pasted docs (including h1/h2/p/table/ul) inside <b style="font-weight:normal">
    if (!BLOCK_TAGS.has(tag)) {
      if (hasBlockDescendant(node)) {
        flushInlineBuffer();
        flushWordList();
        const nested = serializeBlocks(node.children || []);
        if (nested) blocks.push(nested);
      } else {
        inlineBuffer.push(node);
      }
      continue;
    }

    flushInlineBuffer();

    if (tag === 'hr') {
      flushWordList();
      const isPageBreak = node.attrs?.['data-page-break'] === 'true';
      blocks.push(isPageBreak ? '<hr data-page-break="true" />' : '<hr />');
      continue;
    }

    // Preserve document layout metadata container without adding visible text
    if (tag === 'div' && node.attrs?.['data-doc-layout']) {
      flushWordList();
      const layout = parseDocumentLayoutAttr(node.attrs['data-doc-layout']);
      blocks.push(`<div data-doc-layout="${escapeAttr(serializeDocumentLayoutAttr(layout))}"></div>`);
      continue;
    }

    // Preserve stored footnote / endnote definition sections cleanly
    if (tag === 'section' && (node.attrs?.['data-notes'] === 'footnotes' || node.attrs?.['data-notes'] === 'endnotes')) {
      flushWordList();
      const notesKind: NoteKind = node.attrs['data-notes'] === 'endnotes' ? 'endnote' : 'footnote';
      const items: string[] = [];
      for (const child of node.children || []) {
        if (child.type !== 'element') continue;
        const noteId = sanitizeNoteId(child.attrs?.['data-note-id']);
        if (!noteId) continue;
        const noteText = serializeInlineChildren(child.children || [], false).trim();
        items.push(
          `<p data-note-id="${escapeAttr(noteId)}" data-note-type="${notesKind}">${noteText}</p>`
        );
      }
      if (items.length > 0) {
        blocks.push(`<section data-notes="${notesKind === 'endnote' ? 'endnotes' : 'footnotes'}">${items.join('')}</section>`);
      }
      continue;
    }

    // Safe images wrapped in figure (only valid http/https URLs)
    if (tag === 'figure') {
      flushWordList();
      const imgNode = (node.children || []).find((c) => c.type === 'element' && c.tag === 'img');
      if (imgNode) {
        const safeSrc = sanitizeImageUrl(imgNode.attrs?.src || '');
        if (safeSrc) {
          const alt = (imgNode.attrs?.alt || '').trim().slice(0, 200);
          const capNode = (node.children || []).find((c) => c.type === 'element' && c.tag === 'figcaption');
          const capHtml = capNode ? serializeInlineChildren(capNode.children || [], false).trim() : '';
          const align = extractAlignFromNode(node);
          blocks.push(
            `<figure${alignAttrString(align)}><img src="${escapeAttr(safeSrc)}" alt="${escapeAttr(alt)}" />${
              capHtml ? `<figcaption>${capHtml}</figcaption>` : ''
            }</figure>`
          );
        }
      }
      continue;
    }

    if (tag === 'table') {
      flushWordList();
      const tbl = serializeTable(node);
      if (tbl) blocks.push(tbl);
      continue;
    }

    if (tag === 'ul' || tag === 'ol') {
      flushWordList();
      const list = serializeList(node);
      if (list) blocks.push(list);
      continue;
    }

    if (tag === 'blockquote') {
      flushWordList();
      const align = extractAlignFromNode(node);
      const lineSpacing = extractLineSpacing(node);
      const indent = extractIndentLevel(node);
      const innerBlocks = node.children || [];
      const hasNestedBlocks = innerBlocks.some(
        (c) => c.type === 'element' && (c.tag === 'p' || c.tag === 'div' || c.tag === 'br')
      );
      let inner = '';
      if (hasNestedBlocks) {
        const parts: string[] = [];
        for (const c of innerBlocks) {
          if (c.type === 'element' && (c.tag === 'p' || c.tag === 'div')) {
            const pText = serializeInlineChildren(c.children || [], false).trim();
            if (pText) parts.push(pText);
          } else {
            const t = serializeInlineNode(c, false).trim();
            if (t) parts.push(t);
          }
        }
        inner = parts.join('<br />');
      } else {
        inner = serializeInlineChildren(innerBlocks, false).trim();
      }
      if (inner) {
        blocks.push(
          `<blockquote${extendedBlockAttrsString(align, undefined, lineSpacing, indent)}>${inner}</blockquote>`
        );
      }
      continue;
    }

    if (tag === 'pre') {
      flushWordList();
      const txt = getRawTextContent(node).trim();
      if (txt) blocks.push(`<pre>${escapeHtml(txt)}</pre>`);
      continue;
    }

    // Explicit HTML headings
    if (/^h[1-6]$/.test(tag)) {
      flushWordList();
      const mapped = tag === 'h1' ? 'h1' : tag === 'h2' ? 'h2' : 'h3';
      const align = extractAlignFromNode(node);
      const role = extractRoleFromNode(node);
      const lineSpacing = extractLineSpacing(node);
      const indent = extractIndentLevel(node);
      const inner = serializeInlineChildren(node.children || [], false).trim();
      if (inner) {
        blocks.push(
          `<${mapped}${extendedBlockAttrsString(align, role, lineSpacing, indent)}>${inner}</${mapped}>`
        );
      }
      continue;
    }

    // Word heading classes or ARIA headings
    const wordHeading = detectWordHeadingLevel(node);
    if (wordHeading) {
      flushWordList();
      const align = extractAlignFromNode(node);
      const role = extractRoleFromNode(node);
      const inner = serializeInlineChildren(node.children || [], false).trim();
      if (inner) blocks.push(`<${wordHeading}${blockAttrsString(align, role)}>${inner}</${wordHeading}>`);
      continue;
    }

    // Microsoft Word MsoListParagraph conversion
    if (isWordListParagraph(node)) {
      const fullText = getRawTextContent(node);
      const classified = classifyWordListItem(fullText);
      const kind: 'ol' | 'ul' = classified?.kind || 'ul';
      const strippedNodes = classified
        ? stripLeadingListMarker(node.children || [], classified.cleanedPrefix)
        : stripLeadingListMarker(node.children || [], /^\s*[•·▪◦‣⁃–—\-*o]\s+/);
      const inner = serializeInlineChildren(strippedNodes, false).trim();
      if (inner) {
        if (!wordListBuffer || wordListBuffer.kind !== kind) {
          flushWordList();
          wordListBuffer = { kind, items: [] };
        }
        wordListBuffer.items.push(inner);
      }
      continue;
    }

    flushWordList();

    // Generic containers (div, section, article, etc.) with block children recurse cleanly
    const children = node.children || [];
    const hasBlockChild = children.some((c) => c.type === 'element' && BLOCK_TAGS.has(c.tag || ''));
    if (tag !== 'p' && hasBlockChild) {
      const nested = serializeBlocks(children);
      if (nested) blocks.push(nested);
      continue;
    }

    // Standard paragraph (or leaf div/li)
    const align = extractAlignFromNode(node);
    const role = extractRoleFromNode(node);
    const lineSpacing = extractLineSpacing(node);
    const indent = extractIndentLevel(node);
    const plainText = getRawTextContent(node).replace(/\u00A0/g, ' ').trim();
    const hasImg = children.some((c) => c.type === 'element' && c.tag === 'img');
    if (!plainText && !hasImg) continue;

    // Detect bold-only academic heading paragraphs pasted from Word/Docs
    const headingCheck = matchAcademicHeading(plainText, { allowGeneralNumbered: false });
    if (headingCheck.isHeading && (isOnlyBoldFormatting(node) || plainText.length <= 55)) {
      const inner = serializeInlineChildren(node.children || [], false)
        .replace(/^<strong>([\s\S]*)<\/strong>$/, '$1')
        .trim();
      if (inner) {
        blocks.push(
          `<${headingCheck.level}${extendedBlockAttrsString(align, role, lineSpacing, indent)}>${inner}</${headingCheck.level}>`
        );
        continue;
      }
    }

    const inner = serializeInlineChildren(children, false).trim();
    if (inner) {
      blocks.push(`<p${extendedBlockAttrsString(align, role, lineSpacing, indent)}>${inner}</p>`);
    }
  }

  flushInlineBuffer();
  flushWordList();
  return blocks.join('\n');
}

/**
 * Sanitizes any HTML string (from Word, Google Docs, web paste, or saved editor state)
 * into clean, strictly allowlisted semantic academic HTML with safe clickable links.
 */
export function sanitizeManuscriptHtml(rawHtml: string): string {
  if (!rawHtml || !rawHtml.trim()) return '';
  const nodes = parseRawHtml(rawHtml);
  return serializeBlocks(nodes);
}

// ============================================================================
// Plain-Text & Legacy Markdown Intelligent Conversion
// ============================================================================

function convertInlineMarkdownToHtml(text: string): string {
  // Handle explicit markdown links [label](url), bold **text**, underline __text__, italic *text*
  const tokenRegex =
    /(\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|__([^_]+)__|\*([^*]+)\*)/g;
  let out = '';
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      out += autolinkPlainTextToHtml(text.slice(lastIndex, match.index));
    }

    if (match[2] && match[3]) {
      const safeHref = sanitizeLinkUrl(match[3]);
      if (safeHref) {
        out += `<a href="${escapeAttr(safeHref)}" target="_blank" rel="noopener noreferrer">${escapeHtml(match[2])}</a>`;
      } else {
        out += escapeHtml(match[2]);
      }
    } else if (match[4]) {
      out += `<strong>${autolinkPlainTextToHtml(match[4])}</strong>`;
    } else if (match[5]) {
      out += `<u>${autolinkPlainTextToHtml(match[5])}</u>`;
    } else if (match[6]) {
      out += `<em>${autolinkPlainTextToHtml(match[6])}</em>`;
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    out += autolinkPlainTextToHtml(text.slice(lastIndex));
  }
  return out;
}

function isPipeTableRow(line: string): boolean {
  const t = line.trim();
  return t.includes('|') && t.replace(/^\|/, '').replace(/\|$/, '').split('|').length >= 2;
}

function isPipeSeparatorRow(line: string): boolean {
  const cells = line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|');
  return cells.length >= 2 && cells.every((c) => /^\s*:?-{2,}:?\s*$/.test(c));
}

function parsePipeCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

/**
 * Converts plain text (including legacy markdown and tab/pipe-delimited tables)
 * into clean academic HTML while strictly preserving the author's original wording.
 */
export function convertPlainTextToManuscriptHtml(rawText: string): string {
  const lines = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const blocks: string[] = [];

  let i = 0;
  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(?:---|\*\*\*|___)$/.test(trimmed)) {
      blocks.push('<hr />');
      i++;
      continue;
    }

    // Pipe table (markdown table)
    if (isPipeTableRow(lines[i]) && i + 1 < lines.length && isPipeTableRow(lines[i + 1])) {
      const tableLines: string[] = [];
      let j = i;
      while (j < lines.length && lines[j].trim() && isPipeTableRow(lines[j])) {
        tableLines.push(lines[j]);
        j++;
      }
      const hasSeparator = tableLines.length >= 2 && isPipeSeparatorRow(tableLines[1]);
      if (hasSeparator) {
        const headCells = parsePipeCells(tableLines[0]).map(
          (c) => `<th>${convertInlineMarkdownToHtml(c)}</th>`
        );
        const bodyRows = tableLines.slice(2).map((row) => {
          const cells = parsePipeCells(row).map(
            (c) => `<td>${convertInlineMarkdownToHtml(c)}</td>`
          );
          return `<tr>${cells.join('')}</tr>`;
        });
        blocks.push(
          `<table><thead><tr>${headCells.join('')}</tr></thead><tbody>${bodyRows.join('')}</tbody></table>`
        );
      } else {
        const rows = tableLines.map((row) => {
          const cells = parsePipeCells(row).map(
            (c) => `<td>${convertInlineMarkdownToHtml(c)}</td>`
          );
          return `<tr>${cells.join('')}</tr>`;
        });
        blocks.push(`<table><tbody>${rows.join('')}</tbody></table>`);
      }
      i = j;
      continue;
    }

    // Tab-separated table (2+ consecutive lines with tabs)
    if (lines[i].includes('\t') && i + 1 < lines.length && lines[i + 1].includes('\t')) {
      const rows: string[] = [];
      let j = i;
      while (j < lines.length && lines[j].trim() && lines[j].includes('\t')) {
        const cells = lines[j]
          .split('\t')
          .map((c) => `<td>${convertInlineMarkdownToHtml(c.trim())}</td>`);
        rows.push(`<tr>${cells.join('')}</tr>`);
        j++;
      }
      blocks.push(`<table><tbody>${rows.join('')}</tbody></table>`);
      i = j;
      continue;
    }

    // Explicit markdown headings
    if (trimmed.startsWith('### ')) {
      blocks.push(`<h3>${convertInlineMarkdownToHtml(trimmed.slice(4).trim())}</h3>`);
      i++;
      continue;
    }
    if (trimmed.startsWith('## ')) {
      blocks.push(`<h2>${convertInlineMarkdownToHtml(trimmed.slice(3).trim())}</h2>`);
      i++;
      continue;
    }
    if (trimmed.startsWith('# ')) {
      blocks.push(`<h1>${convertInlineMarkdownToHtml(trimmed.slice(2).trim())}</h1>`);
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(convertInlineMarkdownToHtml(lines[i].trim().slice(2).trim()));
        i++;
      }
      blocks.push(`<blockquote>${quoteLines.join('<br />')}</blockquote>`);
      continue;
    }

    // Bulleted list
    if (/^(?:[-*•◦▪‣⁃])\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^(?:[-*•◦▪‣⁃])\s+/.test(lines[i].trim())) {
        items.push(
          `<li>${convertInlineMarkdownToHtml(lines[i].trim().replace(/^(?:[-*•◦▪‣⁃])\s+/, ''))}</li>`
        );
        i++;
      }
      blocks.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    // Numbered list vs isolated numbered heading ("1. Introduction" / "1.1 Background")
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const isNextNumbered =
        i + 1 < lines.length &&
        /^\d+[.)]\s+/.test(lines[i + 1].trim()) &&
        !matchAcademicHeading(lines[i + 1].trim(), { allowGeneralNumbered: false }).isHeading;
      const isPrevNumbered =
        i > 0 &&
        /^\d+[.)]\s+/.test(lines[i - 1].trim()) &&
        !matchAcademicHeading(lines[i - 1].trim(), { allowGeneralNumbered: false }).isHeading;
      const strictSectionMatch = matchAcademicHeading(trimmed, { allowGeneralNumbered: false });

      if (!strictSectionMatch.isHeading && (isNextNumbered || isPrevNumbered)) {
        const items: string[] = [];
        while (
          i < lines.length &&
          /^\d+[.)]\s+/.test(lines[i].trim()) &&
          !matchAcademicHeading(lines[i].trim(), { allowGeneralNumbered: false }).isHeading
        ) {
          items.push(
            `<li>${convertInlineMarkdownToHtml(lines[i].trim().replace(/^\d+[.)]\s+/, ''))}</li>`
          );
          i++;
        }
        blocks.push(`<ol>${items.join('')}</ol>`);
        continue;
      }
    }

    // Intelligently recognize clear academic & isolated numbered headings without modifying author wording
    const headingMatch = matchAcademicHeading(trimmed, { allowGeneralNumbered: true });
    if (headingMatch.isHeading) {
      blocks.push(`<${headingMatch.level}>${convertInlineMarkdownToHtml(trimmed)}</${headingMatch.level}>`);
      i++;
      continue;
    }

    // Regular paragraph — preserve distinct lines as separate paragraphs so copied papers never merge into a giant wall of text
    blocks.push(`<p>${convertInlineMarkdownToHtml(trimmed)}</p>`);
    i++;
  }

  return blocks.join('\n');
}

/**
 * Returns true if the stored manuscript string uses structured HTML tags.
 */
export function isHtmlManuscript(content: string): boolean {
  if (!content) return false;
  return /<(?:h[1-6]|p|div|blockquote|ul|ol|li|table|thead|tbody|tr|th|td|strong|em|u|a|br|hr|sup|sub)\b[^>]*>/i.test(
    content
  );
}

/**
 * Normalizes any stored manuscript (HTML, Markdown, or Plain Text) into clean,
 * sanitized rich HTML for editing or structured rendering.
 */
export function normalizeManuscriptToHtml(content: string): string {
  if (!content || !content.trim()) return '';
  if (isHtmlManuscript(content)) {
    return sanitizeManuscriptHtml(content);
  }
  return convertPlainTextToManuscriptHtml(content);
}

/**
 * Determines whether a first block of a pasted manuscript looks like the paper's main title.
 * Strict guards prevent opening prose sentences or section headings from being promoted.
 */
function looksLikeManuscriptTitle(plainText: string, hasCenterAlign: boolean, hasExplicitHeading: boolean): boolean {
  const trimmed = plainText.replace(/\u00A0/g, ' ').trim();
  if (!trimmed || trimmed.length < 8 || trimmed.length > 200) return false;
  if (matchAcademicHeading(trimmed, { allowGeneralNumbered: true }).isHeading) return false;
  if (/^(?:abstract|keywords?|author|by|email|doi|http|www|note|volume|vol\.|issue)\b/i.test(trimmed)) return false;
  if (/^[\d•\-*]+\s/.test(trimmed)) return false;
  if (/[.!;,]$/.test(trimmed)) return false;
  if (/https?:\/\/|www\.|@/i.test(trimmed)) return false;
  // Reject multi-sentence paragraphs (ignore short acronyms like U.S. or Art.)
  if (/[a-z0-9]{3}\.\s+[A-Z]/.test(trimmed)) return false;
  if (hasExplicitHeading || hasCenterAlign) return true;
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length >= 2 && words.length <= 24) {
    return true;
  }
  return false;
}

/**
 * Splits `<p>` nodes containing double `<br />` sequences (common in Word/PDF pastes)
 * into separate paragraphs so paragraphs never merge into one giant wall of text.
 */
function splitParagraphBreaks(nodes: RawNode[]): RawNode[] {
  const out: RawNode[] = [];
  for (const node of nodes) {
    if (node.type === 'element' && node.tag === 'p') {
      const children = node.children || [];
      const segments: RawNode[][] = [[]];
      for (let i = 0; i < children.length; i++) {
        const c = children[i];
        const next = children[i + 1];
        if (c.type === 'element' && c.tag === 'br' && next?.type === 'element' && next.tag === 'br') {
          segments.push([]);
          // Skip all consecutive <br /> tags
          while (i + 1 < children.length && children[i + 1].type === 'element' && children[i + 1].tag === 'br') {
            i++;
          }
          continue;
        }
        segments[segments.length - 1].push(c);
      }
      if (segments.length > 1) {
        const align = extractAlignFromNode(node);
        const role = extractRoleFromNode(node);
        for (const seg of segments) {
          const text = seg.map(getRawTextContent).join('').trim();
          if (!text) continue;
          const attrs: Record<string, string> = {};
          if (align) attrs['data-align'] = align;
          if (role) attrs['data-role'] = role;
          out.push({ type: 'element', tag: 'p', attrs, children: seg });
        }
        continue;
      }
    }
    out.push(node);
  }
  return out;
}

/**
 * Splits single `<br />` lines inside references/footnotes paragraphs into separate
 * block entries so hanging indents and compact footnote spacing apply cleanly per item.
 */
function splitSingleBrEntries(node: RawNode, role: 'references' | 'footnotes'): string[] {
  const children = node.children || [];
  const segments: RawNode[][] = [[]];
  for (const c of children) {
    if (c.type === 'element' && c.tag === 'br') {
      segments.push([]);
      continue;
    }
    segments[segments.length - 1].push(c);
  }
  const results: string[] = [];
  for (const seg of segments) {
    const plain = seg.map(getRawTextContent).join('').replace(/\u00A0/g, ' ').trim();
    if (!plain) continue;
    const inner = serializeInlineChildren(seg, false).trim();
    if (inner) results.push(`<p data-role="${role}">${inner}</p>`);
  }
  return results;
}

function classifySectionRoleFromHeading(plainHeading: string): ManuscriptBlockRole | null {
  const core = plainHeading
    .replace(/\u00A0/g, ' ')
    .replace(/^(?:[IVXLC]+|\d+(?:\.\d+)*|[A-Z])[.)]?\s+/, '')
    .replace(/:$/, '')
    .trim();
  if (/^abstract$/i.test(core)) return 'abstract';
  if (/^keywords?$/i.test(core)) return 'keywords';
  if (/^(?:references?(?:\s*(?:\/|and|&)\s*bibliography)?|bibliography|primary\s+sources?|secondary\s+sources?|cases?\s+cited|statutes?\s+referred)$/i.test(core)) {
    return 'references';
  }
  if (/^(?:footnotes?|endnotes?)$/i.test(core)) return 'footnotes';
  return null;
}

/**
 * Runs a deterministic, wording-preserving academic formatting pass over sanitized HTML:
 * - Promotes the opening research paper title to `<h1 data-role="title">` (19pt bold)
 * - Recognizes standard section headings (INTRODUCTION, CONCLUSION, etc.) and isolated
 *   numbered headings (1., 1.1, 2., 2.1, I., II.) without converting ordinary sentences
 * - Tags Abstract, Keywords, Footnotes, and References sections with `data-role` so
 *   both the editor and published article apply exact academic journal typography
 */
export function autoFormatAcademicManuscriptHtml(rawHtml: string): string {
  const clean = sanitizeManuscriptHtml(rawHtml);
  if (!clean) return '';

  const parsed = splitParagraphBreaks(parseRawHtml(clean)).filter(
    (n) => !(n.type === 'text' && isWhitespaceOnlyText(n.text || ''))
  );
  if (parsed.length === 0) return clean;

  const hasMultipleBlocks = parsed.length >= 2;
  const hasExplicitTitleRole = parsed.some(
    (n) => n.type === 'element' && n.attrs?.['data-role'] === 'title'
  );

  let activeSection: ManuscriptBlockRole | null = null;
  let titleAssigned = hasExplicitTitleRole;
  const out: string[] = [];

  for (let i = 0; i < parsed.length; i++) {
    const node = parsed[i];
    if (node.type !== 'element') {
      const txt = (node.text || '').trim();
      if (txt) out.push(`<p>${autolinkPlainTextToHtml(txt)}</p>`);
      continue;
    }

    const tag = node.tag || '';
    const align = extractAlignFromNode(node);
    const existingRole = extractRoleFromNode(node);
    const plain = getRawTextContent(node).replace(/\u00A0/g, ' ').trim();

    if (tag === 'hr') {
      out.push('<hr />');
      continue;
    }
    if (tag === 'table') {
      const tbl = serializeTable(node);
      if (tbl) out.push(tbl);
      continue;
    }
    if (tag === 'ul' || tag === 'ol') {
      const list = serializeList(node);
      if (list) out.push(list);
      continue;
    }
    if (tag === 'blockquote') {
      const inner = serializeInlineChildren(node.children || [], false).trim();
      if (inner) out.push(`<blockquote${alignAttrString(align)}>${inner}</blockquote>`);
      continue;
    }
    if (tag === 'pre') {
      const txt = getRawTextContent(node).trim();
      if (txt) out.push(`<pre>${escapeHtml(txt)}</pre>`);
      continue;
    }

    // Existing headings: keep hierarchy, detect title on first block, track active section role
    if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
      const sectionFromHeading = classifySectionRoleFromHeading(plain);
      let role: ManuscriptBlockRole | undefined = existingRole;
      let outTag: 'h1' | 'h2' | 'h3' = tag;

      if (
        !titleAssigned &&
        i === 0 &&
        hasMultipleBlocks &&
        !sectionFromHeading &&
        !matchAcademicHeading(plain, { allowGeneralNumbered: true }).isHeading &&
        looksLikeManuscriptTitle(plain, align === 'center', true)
      ) {
        role = 'title';
        outTag = 'h1';
        titleAssigned = true;
      } else if (sectionFromHeading) {
        activeSection = sectionFromHeading;
        if (sectionFromHeading === 'abstract' || sectionFromHeading === 'references' || sectionFromHeading === 'footnotes') {
          outTag = 'h1';
        }
      } else {
        // Any new non-special heading ends abstract/keywords/references/footnotes context
        activeSection = null;
      }

      const inner = serializeInlineChildren(node.children || [], false)
        .replace(/^<strong>([\s\S]*)<\/strong>$/, '$1')
        .trim();
      if (inner) {
        out.push(`<${outTag}${blockAttrsString(role === 'title' ? 'center' : align, role)}>${inner}</${outTag}>`);
      }
      continue;
    }

    // Leaf paragraph handling
    if (!plain) continue;

    // 1. Check inline "Keywords: ..." prefix (always 10.5pt, clean label)
    if (/^keywords?\s*:\s*\S+/i.test(plain)) {
      const inner = serializeInlineChildren(node.children || [], false).trim();
      const formatted = /^<strong>/i.test(inner)
        ? inner
        : inner.replace(/^(keywords?\s*:)/i, '<strong>$1</strong>');
      out.push(`<p data-role="keywords">${formatted}</p>`);
      if (activeSection === 'abstract' || activeSection === 'keywords') activeSection = null;
      continue;
    }

    // 2. Check inline "Abstract: ..." prefix (11.5pt)
    if (/^abstract\s*:\s*\S+/i.test(plain)) {
      const inner = serializeInlineChildren(node.children || [], false).trim();
      const formatted = /^<strong>/i.test(inner)
        ? inner
        : inner.replace(/^(abstract\s*:)/i, '<strong>$1</strong>');
      out.push(`<p data-role="abstract">${formatted}</p>`);
      activeSection = 'abstract';
      continue;
    }

    // 3. Detect main research paper title on first standalone block
    if (!titleAssigned && i === 0 && hasMultipleBlocks && looksLikeManuscriptTitle(plain, align === 'center', false)) {
      const inner = serializeInlineChildren(node.children || [], false)
        .replace(/^<strong>([\s\S]*)<\/strong>$/, '$1')
        .trim();
      if (inner) {
        out.push(`<h1 data-role="title" data-align="center">${inner}</h1>`);
        titleAssigned = true;
        continue;
      }
    }

    // 4. Promote recognized academic or isolated numbered headings (never inside references/footnotes!)
    if (activeSection !== 'references' && activeSection !== 'footnotes') {
      const headingMatch = matchAcademicHeading(plain, { allowGeneralNumbered: true });
      if (headingMatch.isHeading) {
        const inner = serializeInlineChildren(node.children || [], false)
          .replace(/^<strong>([\s\S]*)<\/strong>$/, '$1')
          .trim();
        const sectionFromHeading = classifySectionRoleFromHeading(plain);
        if (sectionFromHeading) activeSection = sectionFromHeading;
        else activeSection = null;
        if (inner) {
          out.push(`<${headingMatch.level}${alignAttrString(align)}>${inner}</${headingMatch.level}>`);
          continue;
        }
      }

      // Bold-only short standalone subheading (e.g. from Word/Google Docs)
      if (
        isOnlyBoldFormatting(node) &&
        plain.length >= 3 &&
        plain.length <= 80 &&
        !isLikelyPlainSentence(plain)
      ) {
        const inner = serializeInlineChildren(node.children || [], false)
          .replace(/^<strong>([\s\S]*)<\/strong>$/, '$1')
          .trim();
        if (inner) {
          out.push(`<h2${alignAttrString(align)}>${inner}</h2>`);
          activeSection = null;
          continue;
        }
      }
    } else if (/^(?:footnotes?|endnotes?|references?|bibliography|acknowledg)/i.test(plain) && plain.length <= 40 && !/[.!?;]$/.test(plain)) {
      // Allow switching between References and Footnotes sections cleanly
      const nextRole = classifySectionRoleFromHeading(plain);
      if (nextRole) {
        activeSection = nextRole;
        const inner = serializeInlineChildren(node.children || [], false)
          .replace(/^<strong>([\s\S]*)<\/strong>$/, '$1')
          .trim();
        if (inner) {
          out.push(`<h1${alignAttrString(align)}>${inner}</h1>`);
          continue;
        }
      }
    }

    // 5. Assign section role formatting for References / Footnotes / Abstract paragraphs
    const effectiveRole: ManuscriptBlockRole | undefined =
      existingRole ||
      (activeSection === 'references' || activeSection === 'footnotes' || activeSection === 'abstract'
        ? activeSection
        : undefined);

    if (effectiveRole === 'references' || effectiveRole === 'footnotes') {
      const splitEntries = splitSingleBrEntries(node, effectiveRole);
      if (splitEntries.length > 0) {
        out.push(...splitEntries);
        continue;
      }
    }

    const inner = serializeInlineChildren(node.children || [], false).trim();
    if (inner) {
      out.push(`<p${blockAttrsString(align, effectiveRole)}>${inner}</p>`);
    }
  }

  return out.join('\n');
}

/**
 * Smart clipboard paste entry point: prefers sanitized HTML when rich formatting
 * exists (Microsoft Word, Google Docs, web pages), otherwise applies intelligent
 * plain-text academic formatting. Then runs academic structure auto-formatting
 * for multi-block manuscripts while preserving every word, citation, and link.
 */
export function formatPastedManuscriptContent(clipboardHtml: string, clipboardText: string): string {
  let formatted = '';
  if (clipboardHtml && clipboardHtml.trim()) {
    const sanitized = sanitizeManuscriptHtml(clipboardHtml);
    if (sanitized && extractManuscriptPlainText(sanitized).trim().length > 0) {
      formatted = sanitized;
    }
  }
  if (!formatted && clipboardText && clipboardText.trim()) {
    formatted = convertPlainTextToManuscriptHtml(clipboardText);
  }
  if (!formatted) return '';

  // Run full academic title/heading/section formatting on multi-block pastes
  // so pasting a single inline phrase mid-paragraph stays untouched.
  const blockCount = (formatted.match(/<(?:h[1-3]|p|ul|ol|table|blockquote|pre|hr)\b/gi) || []).length;
  if (blockCount >= 2 || /\b(?:abstract|keywords?|references?|bibliography|footnotes?)\b/i.test(formatted.slice(0, 80))) {
    return autoFormatAcademicManuscriptHtml(formatted);
  }
  return formatted;
}

/**
 * Extracts readable plain text from HTML, Markdown, or plain text content for
 * accurate word count, character count, and validation metrics.
 */
export function extractManuscriptPlainText(content: string): string {
  if (!content) return '';
  if (!isHtmlManuscript(content)) {
    return content
      .replace(/\r\n/g, '\n')
      .replace(/^#{1,3}\s+/gm, '')
      .replace(/^>\s+/gm, '')
      .replace(/^[-*]\s+/gm, '')
      .replace(/^\d+\.\s+/gm, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/__(.*?)__/g, '$1')
      .replace(/\*(.*?)\*/g, '$1')
      .trim();
  }

  const spaced = content
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(?:script|style)[^>]*>[\s\S]*?<\/(?:script|style)>/gi, ' ')
    .replace(/<\/(?:p|div|h[1-6]|li|tr|blockquote|pre)>/gi, '\n')
    .replace(/<(?:br|hr)\s*\/?>/gi, '\n')
    .replace(/<\/(?:td|th)>/gi, ' ')
    .replace(/<[^>]+>/g, '');

  return decodeHtmlEntities(spaced).replace(/\u00A0/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

// ============================================================================
// Pure-TS Rich AST for Safe React Rendering (Zero dangerouslySetInnerHTML!)
// ============================================================================

export interface InlineTextStyle {
  color?: string;
  backgroundColor?: string;
  fontFamily?: string;
  fontSizePt?: number;
}

export type RichInlineNode =
  | { type: 'text'; text: string }
  | { type: 'br' }
  | { type: 'strong'; children: RichInlineNode[] }
  | { type: 'em'; children: RichInlineNode[] }
  | { type: 'u'; children: RichInlineNode[] }
  | { type: 's'; children: RichInlineNode[] }
  | { type: 'sup'; children: RichInlineNode[] }
  | { type: 'sub'; children: RichInlineNode[] }
  | { type: 'code'; children: RichInlineNode[] }
  | { type: 'span'; style: InlineTextStyle; children: RichInlineNode[] }
  | { type: 'footnoteRef'; id: string; noteType: NoteKind; label: string }
  | { type: 'img'; src: string; alt: string }
  | { type: 'a'; href: string; children: RichInlineNode[] };

export interface RichTableCellNode {
  tag: 'th' | 'td';
  align?: TextAlignment;
  colspan?: number;
  rowspan?: number;
  children: RichInlineNode[];
}

export interface RichTableRowNode {
  cells: RichTableCellNode[];
}

export interface RichListItemNode {
  align?: TextAlignment;
  children: RichInlineNode[];
  nestedLists: RichBlockNode[];
}

export type RichBlockNode =
  | {
      type: 'h1' | 'h2' | 'h3';
      align?: TextAlignment;
      role?: ManuscriptBlockRole;
      lineSpacing?: string;
      indent?: number;
      children: RichInlineNode[];
    }
  | {
      type: 'p';
      align?: TextAlignment;
      role?: ManuscriptBlockRole;
      lineSpacing?: string;
      indent?: number;
      children: RichInlineNode[];
    }
  | {
      type: 'blockquote';
      align?: TextAlignment;
      lineSpacing?: string;
      indent?: number;
      children: RichInlineNode[];
    }
  | { type: 'figure'; align?: TextAlignment; src: string; alt: string; caption: RichInlineNode[] }
  | { type: 'pre'; text: string }
  | { type: 'hr' }
  | { type: 'pageBreak' }
  | { type: 'ul' | 'ol'; items: RichListItemNode[] }
  | { type: 'table'; head: RichTableRowNode[]; body: RichTableRowNode[] };

function rawToInlineNodes(nodes: RawNode[]): RichInlineNode[] {
  const out: RichInlineNode[] = [];
  for (const node of nodes) {
    if (node.type === 'text') {
      if (node.text) out.push({ type: 'text', text: node.text });
      continue;
    }
    const tag = node.tag || '';
    if (tag === 'br') {
      out.push({ type: 'br' });
      continue;
    }
    if (tag === 'img') {
      const safeSrc = sanitizeImageUrl(node.attrs?.src || '');
      if (safeSrc) {
        out.push({ type: 'img', src: safeSrc, alt: (node.attrs?.alt || '').trim().slice(0, 200) });
      }
      continue;
    }
    const children = rawToInlineNodes(node.children || []);
    if (tag === 'a') {
      const safeHref = sanitizeLinkUrl(node.attrs?.href || '');
      if (safeHref) {
        out.push({ type: 'a', href: safeHref, children });
      } else {
        out.push(...children);
      }
      continue;
    }
    if (tag === 'sup') {
      const fnId = sanitizeNoteId(node.attrs?.['data-footnote-id']);
      if (fnId) {
        const noteType: NoteKind = node.attrs?.['data-note-type'] === 'endnote' ? 'endnote' : 'footnote';
        const label = getRawTextContent(node).trim() || (noteType === 'endnote' ? 'i' : '1');
        out.push({ type: 'footnoteRef', id: fnId, noteType, label });
        continue;
      }
    }
    if (tag === 'span') {
      const st = extractInlineStyleAttrs(node);
      if (st.color || st.backgroundColor || st.fontFamily || st.fontSizePt) {
        out.push({ type: 'span', style: st, children });
        continue;
      }
      out.push(...children);
      continue;
    }
    if (
      tag === 'strong' ||
      tag === 'em' ||
      tag === 'u' ||
      tag === 's' ||
      tag === 'sup' ||
      tag === 'sub' ||
      tag === 'code'
    ) {
      out.push({ type: tag, children });
      continue;
    }
    out.push(...children);
  }
  return out;
}

function rawToListNode(node: RawNode): RichBlockNode {
  const listType = node.tag === 'ol' ? 'ol' : 'ul';
  const items: RichListItemNode[] = [];

  for (const child of node.children || []) {
    if (child.type !== 'element' || child.tag !== 'li') continue;
    const inlineRaw: RawNode[] = [];
    const nestedLists: RichBlockNode[] = [];
    for (const grand of child.children || []) {
      if (grand.type === 'element' && (grand.tag === 'ul' || grand.tag === 'ol')) {
        nestedLists.push(rawToListNode(grand));
      } else {
        inlineRaw.push(grand);
      }
    }
    items.push({
      align: extractAlignFromNode(child),
      children: rawToInlineNodes(inlineRaw),
      nestedLists,
    });
  }

  return { type: listType, items };
}

function rawToTableNode(node: RawNode): RichBlockNode {
  const head: RichTableRowNode[] = [];
  const body: RichTableRowNode[] = [];

  const readSection = (container: RawNode, target: RichTableRowNode[]) => {
    for (const child of container.children || []) {
      if (child.type !== 'element' || child.tag !== 'tr') continue;
      const cells: RichTableCellNode[] = (child.children || [])
        .filter((c) => c.type === 'element' && (c.tag === 'th' || c.tag === 'td'))
        .map((c) => {
          const colspan = parseInt(c.attrs?.colspan || '1', 10);
          const rowspan = parseInt(c.attrs?.rowspan || '1', 10);
          return {
            tag: c.tag === 'th' ? 'th' : 'td',
            align: extractAlignFromNode(c),
            colspan: Number.isFinite(colspan) && colspan > 1 ? Math.min(20, colspan) : undefined,
            rowspan: Number.isFinite(rowspan) && rowspan > 1 ? Math.min(20, rowspan) : undefined,
            children: rawToInlineNodes(c.children || []),
          };
        });
      if (cells.length > 0) target.push({ cells });
    }
  };

  for (const child of node.children || []) {
    if (child.type !== 'element') continue;
    if (child.tag === 'thead') readSection(child, head);
    else if (child.tag === 'tbody' || child.tag === 'tfoot') readSection(child, body);
    else if (child.tag === 'tr') readSection({ type: 'element', tag: 'tbody', children: [child] }, body);
  }

  return { type: 'table', head, body };
}

/**
 * Parses any manuscript string (HTML, Markdown, or plain text) into a safe,
 * typed block AST for pure React JSX rendering with zero raw HTML injection.
 */
export function parseManuscriptNodes(content: string): RichBlockNode[] {
  const cleanHtml = normalizeManuscriptToHtml(content);
  if (!cleanHtml) return [];
  const rawNodes = parseRawHtml(cleanHtml);
  const blocks: RichBlockNode[] = [];

  for (const node of rawNodes) {
    if (node.type === 'text') {
      if (node.text && !isWhitespaceOnlyText(node.text)) {
        blocks.push({ type: 'p', children: [{ type: 'text', text: node.text.trim() }] });
      }
      continue;
    }

    const tag = node.tag || '';
    // Skip invisible metadata & note definitions (handled separately by extractDocumentState)
    if (tag === 'div' && node.attrs?.['data-doc-layout']) continue;
    if (tag === 'section' && (node.attrs?.['data-notes'] === 'footnotes' || node.attrs?.['data-notes'] === 'endnotes')) {
      continue;
    }

    if (tag === 'hr') {
      blocks.push(node.attrs?.['data-page-break'] === 'true' ? { type: 'pageBreak' } : { type: 'hr' });
    } else if (tag === 'figure') {
      const imgNode = (node.children || []).find((c) => c.type === 'element' && c.tag === 'img');
      const safeSrc = imgNode ? sanitizeImageUrl(imgNode.attrs?.src || '') : '';
      if (safeSrc) {
        const capNode = (node.children || []).find((c) => c.type === 'element' && c.tag === 'figcaption');
        blocks.push({
          type: 'figure',
          align: extractAlignFromNode(node),
          src: safeSrc,
          alt: (imgNode?.attrs?.alt || '').trim().slice(0, 200),
          caption: capNode ? rawToInlineNodes(capNode.children || []) : [],
        });
      }
    } else if (tag === 'pre') {
      blocks.push({ type: 'pre', text: getRawTextContent(node) });
    } else if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
      blocks.push({
        type: tag,
        align: extractAlignFromNode(node),
        role: extractRoleFromNode(node),
        lineSpacing: extractLineSpacing(node),
        indent: extractIndentLevel(node),
        children: rawToInlineNodes(node.children || []),
      });
    } else if (tag === 'blockquote') {
      blocks.push({
        type: 'blockquote',
        align: extractAlignFromNode(node),
        lineSpacing: extractLineSpacing(node),
        indent: extractIndentLevel(node),
        children: rawToInlineNodes(node.children || []),
      });
    } else if (tag === 'ul' || tag === 'ol') {
      blocks.push(rawToListNode(node));
    } else if (tag === 'table') {
      blocks.push(rawToTableNode(node));
    } else {
      blocks.push({
        type: 'p',
        align: extractAlignFromNode(node),
        role: extractRoleFromNode(node),
        lineSpacing: extractLineSpacing(node),
        indent: extractIndentLevel(node),
        children: rawToInlineNodes(node.children || []),
      });
    }
  }

  return blocks;
}

/**
 * Sanitizes rich inline footnote / endnote HTML (preserving clickable safe links,
 * bold, italic, underline, strikethrough, sup, sub, code, line breaks, and
 * auto-linked URLs/DOIs). Unwraps any pasted block elements cleanly so notes stay
 * valid inline content inside <p data-note-id="...">.
 */
export function sanitizeNoteHtml(rawHtmlOrText: string): string {
  if (!rawHtmlOrText) return '';
  const rawNodes = parseRawHtml(rawHtmlOrText);
  const parts: string[] = [];

  const collect = (nodes: RawNode[]) => {
    for (const node of nodes) {
      if (node.type === 'text') {
        const piece = serializeInlineNode(node, false);
        if (piece) parts.push(piece);
        continue;
      }
      const tag = node.tag || '';
      if (tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'iframe' || tag === 'object' || tag === 'embed' || tag === 'svg') {
        continue;
      }
      if (BLOCK_TAGS.has(tag)) {
        const blockInner = sanitizeNoteNodes(node.children || []).trim();
        if (blockInner) {
          if (parts.length > 0 && !parts[parts.length - 1].endsWith('<br />')) {
            parts.push('<br />');
          }
          parts.push(blockInner);
        }
        continue;
      }
      const inline = serializeInlineNode(node, false);
      if (inline) parts.push(inline);
    }
  };

  const sanitizeNoteNodes = (nodes: RawNode[]): string => {
    const local: string[] = [];
    for (const node of nodes) {
      if (node.type === 'text') {
        const piece = serializeInlineNode(node, false);
        if (piece) local.push(piece);
        continue;
      }
      const tag = node.tag || '';
      if (tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'iframe' || tag === 'object' || tag === 'embed' || tag === 'svg') {
        continue;
      }
      if (BLOCK_TAGS.has(tag)) {
        const inner = sanitizeNoteNodes(node.children || []).trim();
        if (inner) {
          if (local.length > 0 && !local[local.length - 1].endsWith('<br />')) {
            local.push('<br />');
          }
          local.push(inner);
        }
        continue;
      }
      const inline = serializeInlineNode(node, false);
      if (inline) local.push(inline);
    }
    return local.join('');
  };

  collect(rawNodes);
  return parts
    .join('')
    .replace(/^(?:\s*<br\s*\/?>\s*)+/gi, '')
    .replace(/(?:\s*<br\s*\/?>\s*)+$/gi, '')
    .replace(/(?:<br\s*\/?>\s*){3,}/gi, '<br /><br />')
    .trim();
}

/**
 * Extracts clean plain text from footnote/endnote HTML or plain text.
 * Used for pagination height estimation, accessibility labels, and fallback text.
 */
export function extractNotePlainText(htmlOrText: string): string {
  if (!htmlOrText) return '';
  const cleaned = sanitizeNoteHtml(htmlOrText);
  if (!cleaned) return '';
  const nodes = parseRawHtml(cleaned);
  return nodes
    .map((n) => (n.type === 'text' ? n.text || '' : getRawTextContent(n)))
    .join('')
    .replace(/\u00A0/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s*\n\s*/g, ' ')
    .trim();
}

/**
 * Parses a footnote or endnote into safe RichInlineNode[] (preserving hyperlinks,
 * auto-linked URLs/DOIs, bold, italic, underline, sup, sub, and code) with zero
 * DOM dependency. Fully backwards compatible with legacy plain-text notes.
 */
export function parseNoteInlineNodes(
  note: Pick<ManuscriptNote, 'text' | 'html'>
): RichInlineNode[] {
  const source = note.html ? sanitizeNoteHtml(note.html) : autolinkPlainTextToHtml(note.text || '');
  if (!source) return [];
  return rawToInlineNodes(parseRawHtml(source));
}

/**
 * Extracts body HTML, footnotes, endnotes, and page layout configuration from
 * any saved manuscript string. Fully backwards-compatible with plain-text,
 * markdown, and legacy HTML manuscripts.
 */
export function extractDocumentState(rawContent: string): ManuscriptDocumentState {
  const normalized = normalizeManuscriptToHtml(rawContent);
  if (!normalized) {
    return {
      bodyHtml: '',
      footnotes: [],
      endnotes: [],
      layout: { ...DEFAULT_DOCUMENT_LAYOUT },
    };
  }

  const rawNodes = parseRawHtml(normalized);
  let layout: DocumentPageLayout = { ...DEFAULT_DOCUMENT_LAYOUT };
  const rawNotesById = new Map<string, { kind: NoteKind; text: string; html: string }>();
  const bodyChunks: string[] = [];

  for (const node of rawNodes) {
    if (node.type === 'text') {
      if (node.text && !isWhitespaceOnlyText(node.text)) {
        bodyChunks.push(`<p>${escapeHtml(node.text.trim())}</p>`);
      }
      continue;
    }
    const tag = node.tag || '';
    if (tag === 'div' && node.attrs?.['data-doc-layout']) {
      layout = parseDocumentLayoutAttr(node.attrs['data-doc-layout']);
      continue;
    }
    if (tag === 'section' && (node.attrs?.['data-notes'] === 'footnotes' || node.attrs?.['data-notes'] === 'endnotes')) {
      const kind: NoteKind = node.attrs['data-notes'] === 'endnotes' ? 'endnote' : 'footnote';
      for (const child of node.children || []) {
        if (child.type !== 'element') continue;
        const id = sanitizeNoteId(child.attrs?.['data-note-id']);
        if (!id) continue;
        const serializedInline = serializeInlineChildren(child.children || [], false).trim();
        const html = sanitizeNoteHtml(serializedInline);
        const text = extractNotePlainText(html) || getRawTextContent(child).trim();
        rawNotesById.set(id, { kind, text, html });
      }
      continue;
    }
    const serialized = serializeBlocks([node]);
    if (serialized) bodyChunks.push(serialized);
  }

  const rawBodyHtml = bodyChunks.join('\n');
  const existingFootnotes: ManuscriptNote[] = [];
  const existingEndnotes: ManuscriptNote[] = [];
  rawNotesById.forEach((entry, id) => {
    const note: ManuscriptNote = {
      id,
      kind: entry.kind,
      number: 0,
      text: entry.text,
      ...(entry.html ? { html: entry.html } : {}),
    };
    if (entry.kind === 'endnote') existingEndnotes.push(note);
    else existingFootnotes.push(note);
  });

  const synced = renumberManuscriptNotes(rawBodyHtml, existingFootnotes, existingEndnotes);
  return {
    bodyHtml: synced.bodyHtml,
    footnotes: synced.footnotes,
    endnotes: synced.endnotes,
    layout,
  };
}

/**
 * Walks superscript markers inside bodyHtml in exact document order, sequentially
 * renumbers footnotes (1, 2, 3...) and endnotes (i, ii, iii...), and drops
 * definitions whose markers were deleted from the text.
 */
export function renumberManuscriptNotes(
  bodyHtml: string,
  footnotes: ManuscriptNote[],
  endnotes: ManuscriptNote[]
): { bodyHtml: string; footnotes: ManuscriptNote[]; endnotes: ManuscriptNote[] } {
  const fnLookup = new Map(footnotes.map((n) => [n.id, n]));
  const enLookup = new Map(endnotes.map((n) => [n.id, n]));

  let fnCount = 0;
  let enCount = 0;
  const orderedFootnotes: ManuscriptNote[] = [];
  const orderedEndnotes: ManuscriptNote[] = [];
  const seenIds = new Set<string>();

  const markerRegex = /<sup\b([^>]*)>([\s\S]*?)<\/sup>/gi;
  const updatedBody = bodyHtml.replace(markerRegex, (fullMatch, attrStr: string) => {
    const attrs = parseAttributes(attrStr || '');
    const id = sanitizeNoteId(attrs['data-footnote-id']);
    if (!id) return fullMatch;
    const isEndnote = attrs['data-note-type'] === 'endnote' || (!fnLookup.has(id) && enLookup.has(id));
    if (isEndnote) {
      enCount += 1;
      const numLabel = toRomanLower(enCount);
      if (!seenIds.has(id)) {
        seenIds.add(id);
        const existing = enLookup.get(id);
        const html = existing?.html ? sanitizeNoteHtml(existing.html) : undefined;
        orderedEndnotes.push({
          id,
          kind: 'endnote',
          number: enCount,
          text: existing?.text || (html ? extractNotePlainText(html) : ''),
          ...(html ? { html } : {}),
        });
      }
      return `<sup data-footnote-id="${escapeAttr(id)}" data-note-type="endnote">${numLabel}</sup>`;
    }
    fnCount += 1;
    if (!seenIds.has(id)) {
      seenIds.add(id);
      const existing = fnLookup.get(id);
      const html = existing?.html ? sanitizeNoteHtml(existing.html) : undefined;
      orderedFootnotes.push({
        id,
        kind: 'footnote',
        number: fnCount,
        text: existing?.text || (html ? extractNotePlainText(html) : ''),
        ...(html ? { html } : {}),
      });
    }
    return `<sup data-footnote-id="${escapeAttr(id)}" data-note-type="footnote">${fnCount}</sup>`;
  });

  return {
    bodyHtml: updatedBody,
    footnotes: orderedFootnotes,
    endnotes: orderedEndnotes,
  };
}

/**
 * Serializes body HTML + footnotes + endnotes + page layout settings cleanly into
 * one self-contained, sanitized HTML string compatible with existing Firestore storage.
 */
export function composeDocumentHtml(state: ManuscriptDocumentState): string {
  const cleanBody = sanitizeManuscriptHtml(state.bodyHtml);
  const synced = renumberManuscriptNotes(cleanBody, state.footnotes, state.endnotes);

  const parts: string[] = [];
  const isDefaultLayout =
    JSON.stringify(state.layout) === JSON.stringify(DEFAULT_DOCUMENT_LAYOUT);
  if (!isDefaultLayout) {
    parts.push(`<div data-doc-layout="${escapeAttr(serializeDocumentLayoutAttr(state.layout))}"></div>`);
  }
  if (synced.bodyHtml) {
    parts.push(synced.bodyHtml);
  }
  if (synced.footnotes.length > 0) {
    const items = synced.footnotes.map(
      (n) =>
        `<p data-note-id="${escapeAttr(n.id)}" data-note-type="footnote">${
          n.html ? sanitizeNoteHtml(n.html) : autolinkPlainTextToHtml(n.text)
        }</p>`
    );
    parts.push(`<section data-notes="footnotes">${items.join('')}</section>`);
  }
  if (synced.endnotes.length > 0) {
    const items = synced.endnotes.map(
      (n) =>
        `<p data-note-id="${escapeAttr(n.id)}" data-note-type="endnote">${
          n.html ? sanitizeNoteHtml(n.html) : autolinkPlainTextToHtml(n.text)
        }</p>`
    );
    parts.push(`<section data-notes="endnotes">${items.join('')}</section>`);
  }
  return parts.join('\n');
}

