import type {
  BlogInputPayload,
  BlogStatus,
  LegalNewsInputPayload,
  NewsSourceLink,
  NewsStatus,
} from './publishingTypes';
import { sanitizeStorageFileName } from './editorialUtils';
import { CANONICAL_SITE_URL } from './seo';

export const MAX_FEATURED_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const FEATURED_IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp';
export const MAX_BLOG_CONTENT_CHARS = 120000;
export const MAX_NEWS_CONTENT_CHARS = 100000;
export const MAX_TAGS_COUNT = 12;
export const MAX_SOURCE_LINKS_COUNT = 8;

const ALLOWED_IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp']);
const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function getFileExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  if (idx < 0 || idx === filename.length - 1) return '';
  return filename.slice(idx + 1).toLowerCase();
}

export function resolveFeaturedImageMime(rawMimeType: string, filename: string): string {
  const trimmed = rawMimeType.trim().toLowerCase();
  if (trimmed && ALLOWED_IMAGE_MIME_TYPES.has(trimmed)) {
    return trimmed;
  }
  const ext = getFileExtension(filename);
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  return trimmed || 'application/octet-stream';
}

export function validateFeaturedImageFile(file: {
  name: string;
  type: string;
  size: number;
}): { ok: true; mimeType: string; extension: string } | { ok: false; error: string } {
  const trimmedName = file.name.trim();
  if (!trimmedName) {
    return { ok: false, error: 'Selected image must have a valid filename.' };
  }
  if (file.size <= 0) {
    return { ok: false, error: `"${trimmedName}" is empty (0 bytes).` };
  }
  if (file.size > MAX_FEATURED_IMAGE_SIZE_BYTES) {
    return {
      ok: false,
      error: `"${trimmedName}" exceeds the 5 MB maximum featured image limit.`,
    };
  }
  const ext = getFileExtension(trimmedName);
  const mimeType = resolveFeaturedImageMime(file.type || '', trimmedName);
  if (!ALLOWED_IMAGE_EXTENSIONS.has(ext) || !ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    return {
      ok: false,
      error: `Unsupported image format for "${trimmedName}". Upload a JPG, PNG, or WEBP image.`,
    };
  }
  return { ok: true, mimeType, extension: ext.toUpperCase() };
}

export function buildBlogId(): string {
  const year = new Date().getUTCFullYear();
  const token = Math.random().toString(36).slice(2, 8).toUpperCase();
  const timeToken = Date.now().toString(36).slice(-4).toUpperCase();
  return `AILR-BLG-${year}-${timeToken}${token}`;
}

export function buildNewsId(): string {
  const year = new Date().getUTCFullYear();
  const token = Math.random().toString(36).slice(2, 8).toUpperCase();
  const timeToken = Date.now().toString(36).slice(-4).toUpperCase();
  return `AILR-NWS-${year}-${timeToken}${token}`;
}

export function buildSeoSlug(title: string, fallback = 'article'): string {
  const normalized = (title || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
  if (normalized) return normalized;
  const safeFallback = (fallback || 'article')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return safeFallback || 'article';
}

export function resolveUniqueSlug(
  candidate: string,
  takenSlugs: Iterable<string>,
  fallbackSuffix = ''
): string {
  const base = buildSeoSlug(candidate);
  const taken = new Set<string>();
  for (const s of takenSlugs) {
    if (s && typeof s === 'string') {
      taken.add(s.trim().toLowerCase());
    }
  }
  if (!taken.has(base)) return base;

  for (let i = 2; i <= 100; i += 1) {
    const suffix = `-${i}`;
    const trimmedBase = base.slice(0, Math.max(1, 130 - suffix.length)).replace(/-+$/g, '');
    const attempt = `${trimmedBase}${suffix}`;
    if (!taken.has(attempt)) return attempt;
  }

  const cleanSuffix = fallbackSuffix
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(-10) || Math.random().toString(36).slice(2, 8);
  return `${base.slice(0, Math.max(1, 130 - cleanSuffix.length - 1)).replace(/-+$/g, '')}-${cleanSuffix}`;
}

export function buildContentSlug(title: string, id: string): string {
  const base = buildSeoSlug(title, 'post').slice(0, 72).replace(/-+$/g, '');
  const suffix = id
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(-10);
  return base ? `${base}-${suffix}` : `post-${suffix}`;
}

export function buildResearchPublicPath(slug: string): string {
  return `/research/${encodeURIComponent(slug)}`;
}

export function buildBlogPublicPath(slug: string): string {
  return `/daily-blogs/${encodeURIComponent(slug)}`;
}

export function buildNewsPublicPath(slug: string): string {
  return `/legal-news/${encodeURIComponent(slug)}`;
}

export function buildPublicResearchUrl(slug: string): string {
  return `${CANONICAL_SITE_URL}${buildResearchPublicPath(slug)}`;
}

export function buildPublicArticleUrl(kind: 'blog' | 'news' | 'research', slug: string): string {
  const path =
    kind === 'research'
      ? buildResearchPublicPath(slug)
      : kind === 'blog'
        ? buildBlogPublicPath(slug)
        : buildNewsPublicPath(slug);
  return `${CANONICAL_SITE_URL}${path}`;
}

/**
 * Generates a deterministic Certificate Verification ID derived from the manuscript's
 * authoritative tracking ID without inventing or claiming any DOI registration.
 */
export function buildCertificateVerificationId(trackingOrManuscriptId: string): string {
  const clean = String(trackingOrManuscriptId || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  if (!clean) return 'AILR-CERT-PENDING';
  if (clean.startsWith('AILR-CERT-')) return clean;
  if (clean.startsWith('AILR-')) return `AILR-CERT-${clean.slice('AILR-'.length)}`;
  return `AILR-CERT-${clean}`;
}

export function buildBlogImageStoragePath(
  uid: string,
  blogId: string,
  originalFileName: string
): string {
  return `blogs/${uid}/${blogId}/${sanitizeStorageFileName(originalFileName, 'cover.jpg')}`;
}

export function buildNewsImageStoragePath(
  uid: string,
  newsId: string,
  originalFileName: string
): string {
  return `legalNews/${uid}/${newsId}/${sanitizeStorageFileName(originalFileName, 'cover.jpg')}`;
}

export function countContentWords(text: string): number {
  const trimmed = (text || '').trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export function calculateReadingTimeMinutes(text: string, wordsPerMinute = 210): number {
  const words = countContentWords(text);
  if (words === 0) return 1;
  return Math.max(1, Math.ceil(words / wordsPerMinute));
}

export function parseTagsInput(raw: string): string[] {
  if (!raw || !raw.trim()) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(',')) {
    const cleaned = part.trim().replace(/\s+/g, ' ').slice(0, 40);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= MAX_TAGS_COUNT) break;
  }
  return out;
}

export function sanitizeExternalUrl(rawUrl: string): string | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;
  if (trimmed.length > 1000) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function sanitizeHttpsImageUrl(rawUrl?: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  if (trimmed.length > 2000) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

export function sanitizeNewsSourceLinks(
  links: NewsSourceLink[]
): { valid: NewsSourceLink[]; invalidUrls: string[] } {
  const valid: NewsSourceLink[] = [];
  const invalidUrls: string[] = [];
  for (const entry of links || []) {
    const rawUrl = (entry.url || '').trim();
    const label = (entry.label || '').trim().slice(0, 140);
    if (!rawUrl && !label) continue;
    const safeUrl = sanitizeExternalUrl(rawUrl);
    if (!safeUrl) {
      invalidUrls.push(rawUrl || label || 'empty link');
      continue;
    }
    let resolvedLabel = label;
    if (!resolvedLabel) {
      try {
        resolvedLabel = new URL(safeUrl).hostname.replace(/^www\./, '');
      } catch {
        resolvedLabel = 'Reference Link';
      }
    }
    valid.push({ label: resolvedLabel, url: safeUrl });
    if (valid.length >= MAX_SOURCE_LINKS_COUNT) break;
  }
  return { valid, invalidUrls };
}

export function validateBlogInput(
  input: BlogInputPayload,
  targetStatus: BlogStatus
):
  | { ok: true; wordCount: number; readingTimeMinutes: number; tags: string[]; featuredImageUrl: string }
  | { ok: false; error: string } {
  const title = input.title.trim();
  const intro = input.intro.trim();
  const content = input.content.trim();
  const authorName = input.authorName.trim();
  const category = input.category.trim();
  const subtitle = input.subtitle.trim();

  if (title.length > 200) {
    return { ok: false, error: 'Blog title must be 200 characters or fewer.' };
  }
  if (subtitle.length > 280) {
    return { ok: false, error: 'Blog subtitle must be 280 characters or fewer.' };
  }
  if (content.length > MAX_BLOG_CONTENT_CHARS) {
    return { ok: false, error: 'Blog content exceeds the maximum supported length.' };
  }
  if (input.featuredImageUrl && !sanitizeHttpsImageUrl(input.featuredImageUrl)) {
    return { ok: false, error: 'Featured image URL must use a valid HTTPS address.' };
  }

  if (targetStatus === 'draft') {
    if (!title && !content && !intro) {
      return { ok: false, error: 'Add at least a title, introduction, or content before saving a draft.' };
    }
  } else {
    if (title.length < 6) {
      return { ok: false, error: 'Enter a blog title of at least 6 characters to publish.' };
    }
    if (!category) {
      return { ok: false, error: 'Select a blog category before publishing.' };
    }
    if (!authorName) {
      return { ok: false, error: 'Enter the author name before publishing.' };
    }
    if (intro.length < 25) {
      return {
        ok: false,
        error: 'Provide a short introduction (at least 25 characters) before publishing.',
      };
    }
    if (content.length < 120) {
      return {
        ok: false,
        error: 'Write at least 120 characters of blog content before publishing.',
      };
    }
  }

  const wordCount = countContentWords(`${intro}\n\n${content}`);
  const readingTimeMinutes = calculateReadingTimeMinutes(`${intro}\n\n${content}`);
  const tags = parseTagsInput(input.tagsInput);
  const featuredImageUrl = sanitizeHttpsImageUrl(input.featuredImageUrl);

  return { ok: true, wordCount, readingTimeMinutes, tags, featuredImageUrl };
}

export function validateLegalNewsInput(
  input: LegalNewsInputPayload,
  targetStatus: NewsStatus
):
  | {
      ok: true;
      wordCount: number;
      tags: string[];
      sourceLinks: NewsSourceLink[];
      featuredImageUrl: string;
    }
  | { ok: false; error: string } {
  const headline = input.headline.trim();
  const summary = input.summary.trim();
  const content = input.content.trim();
  const category = input.category.trim();
  const authorName = input.authorName.trim();
  const sourceName = input.sourceName.trim();
  const originalDate = input.originalPublicationDate.trim();

  if (headline.length > 220) {
    return { ok: false, error: 'News headline must be 220 characters or fewer.' };
  }
  if (summary.length > 600) {
    return { ok: false, error: 'Short news summary must be 600 characters or fewer.' };
  }
  if (content.length > MAX_NEWS_CONTENT_CHARS) {
    return { ok: false, error: 'News article exceeds the maximum supported length.' };
  }
  if (input.featuredImageUrl && !sanitizeHttpsImageUrl(input.featuredImageUrl)) {
    return { ok: false, error: 'Featured news image URL must use a valid HTTPS address.' };
  }

  const { valid: sourceLinks, invalidUrls } = sanitizeNewsSourceLinks(input.sourceLinks);
  if (invalidUrls.length > 0) {
    return {
      ok: false,
      error: `Invalid source link URL (${invalidUrls[0]}). Only http:// and https:// URLs are permitted.`,
    };
  }

  if (targetStatus === 'draft') {
    if (!headline && !summary && !content) {
      return { ok: false, error: 'Add at least a headline, summary, or article text before saving a draft.' };
    }
  } else {
    if (headline.length < 8) {
      return { ok: false, error: 'Enter a news headline of at least 8 characters to publish.' };
    }
    if (summary.length < 25) {
      return {
        ok: false,
        error: 'Provide a short news summary (at least 25 characters) before publishing.',
      };
    }
    if (!category) {
      return { ok: false, error: 'Select a news category before publishing.' };
    }
    if (!authorName) {
      return { ok: false, error: 'Enter the author / reporter name before publishing.' };
    }
    if (!sourceName && sourceLinks.length === 0) {
      return {
        ok: false,
        error: 'Specify a news source name or add at least one valid reference link.',
      };
    }
    if (!originalDate || !/^\d{4}-\d{2}-\d{2}$/.test(originalDate)) {
      return {
        ok: false,
        error: 'Select a valid original publication date (YYYY-MM-DD).',
      };
    }
    if (content.length < 100) {
      return {
        ok: false,
        error: 'Write at least 100 characters of news article content before publishing.',
      };
    }
  }

  const wordCount = countContentWords(`${summary}\n\n${content}`);
  const tags = parseTagsInput(input.tagsInput);
  const featuredImageUrl = sanitizeHttpsImageUrl(input.featuredImageUrl);

  return { ok: true, wordCount, tags, sourceLinks, featuredImageUrl };
}

export function formatPublicationDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T00:00:00Z`) : new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getPublishingStatusBadge(status: BlogStatus | NewsStatus): string {
  return status === 'published'
    ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]'
    : 'bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]';
}

export function getShareLinks(title: string, url: string) {
  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);
  return {
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
    twitter: `https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`,
    whatsapp: `https://wa.me/?text=${encodeURIComponent(`${title} — ${url}`)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
  };
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy copy fallback
    }
  }
  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export async function shareOrCopyArticleLink(params: {
  title: string;
  text?: string;
  url: string;
}): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: params.title,
        text: params.text || params.title,
        url: params.url,
      });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'cancelled';
      }
      // Fall back to copying link if native sharing is blocked or unsupported for this payload
    }
  }
  const copied = await copyTextToClipboard(params.url);
  return copied ? 'copied' : 'failed';
}
