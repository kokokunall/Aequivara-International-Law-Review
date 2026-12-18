import { BRAND, CONTENT_TYPE_LABELS, type ContentType } from './constants';

export const OFFICIAL_ARTICLE_ID_REGEX = /^AILR-\d{4}-\d{3,}$/i;
export const OFFICIAL_CERTIFICATE_ID_REGEX = /^AILR-CERT-\d{4}-\d{3,}$/i;
export const LEGACY_JOURNAL_TRACKING_ID_REGEX = /^AILR-\d{4}-\d{4}$/i;

export interface JournalPublicationSettings {
  currentVolume: number;
  currentIssue: number;
  publicationYear: number;
  issueTitle: string;
  seasonYear: string;
  updatedAt?: string;
}

export interface PublicationCertificateRecord {
  certificateId: string;
  articleId: string;
  title: string;
  authorName: string;
  coAuthors: string[];
  institution: string;
  category: string;
  contentType: ContentType;
  volumeNumber: number;
  issueNumber: number;
  publicationYear: number;
  publishedAt: string;
  canonicalPath: string;
  canonicalUrl: string;
  journalName: string;
  publisherName: string;
  status: 'verified';
}

export interface PublicationResult {
  manuscriptId: string;
  articleId: string;
  certificateId: string;
  articleNumber: number;
  publicationYear: number;
  volumeNumber: number;
  issueNumber: number;
  canonicalPath: string;
  canonicalUrl: string;
  publishedAt: string;
  title: string;
  authorName: string;
  alreadyAssigned: boolean;
}

export const DEFAULT_PUBLICATION_SETTINGS: JournalPublicationSettings = {
  currentVolume: 1,
  currentIssue: 1,
  publicationYear: 2026,
  issueTitle: 'Inaugural Issue — Foundations of Contemporary Legal Scholarship',
  seasonYear: '2026 · Volume I',
};

export function formatArticleId(year: number, articleNumber: number): string {
  const safeYear = Math.max(2000, Math.min(2999, Math.floor(year)));
  const safeNum = Math.max(1, Math.floor(articleNumber));
  const padded = String(safeNum).padStart(3, '0');
  return `${BRAND.abbreviation}-${safeYear}-${padded}`;
}

export function formatCertificateId(year: number, articleNumber: number): string {
  const safeYear = Math.max(2000, Math.min(2999, Math.floor(year)));
  const safeNum = Math.max(1, Math.floor(articleNumber));
  const padded = String(safeNum).padStart(3, '0');
  return `${BRAND.abbreviation}-CERT-${safeYear}-${padded}`;
}

export function isOfficialArticleId(value: string | undefined | null): boolean {
  if (!value || typeof value !== 'string') return false;
  return OFFICIAL_ARTICLE_ID_REGEX.test(value.trim());
}

export function isOfficialCertificateId(value: string | undefined | null): boolean {
  if (!value || typeof value !== 'string') return false;
  return OFFICIAL_CERTIFICATE_ID_REGEX.test(value.trim());
}

export function normalizeArticleId(value: string | undefined | null): string {
  if (!value || typeof value !== 'string') return '';
  const trimmed = value.trim().toUpperCase();
  return OFFICIAL_ARTICLE_ID_REGEX.test(trimmed) ? trimmed : '';
}

export function normalizeCertificateId(value: string | undefined | null): string {
  if (!value || typeof value !== 'string') return '';
  const trimmed = value.trim().toUpperCase();
  return OFFICIAL_CERTIFICATE_ID_REGEX.test(trimmed) ? trimmed : '';
}

export function isFirebaseLikeRandomId(value: string | undefined | null): boolean {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (/^AILR-/i.test(trimmed)) return false;
  return /^[A-Za-z0-9]{15,32}$/.test(trimmed);
}

/**
 * Returns ONLY a verified academic Article ID (AILR-YYYY-NNN) or legacy formatted journal ID.
 * Never returns a raw random Firebase Firestore document ID on public pages, certificates, or citations.
 */
export function getPublicArticleDisplayId(record: {
  article_id?: string | null;
  articleId?: string | null;
  tracking_id?: string | null;
  trackingId?: string | null;
}): string {
  const explicit = normalizeArticleId(record.article_id || record.articleId);
  if (explicit) return explicit;
  const tracking = (record.tracking_id || record.trackingId || '').trim().toUpperCase();
  if (OFFICIAL_ARTICLE_ID_REGEX.test(tracking) || LEGACY_JOURNAL_TRACKING_ID_REGEX.test(tracking)) {
    return tracking;
  }
  return '';
}

export function buildCanonicalArticlePath(articleId: string): string {
  const normalized = normalizeArticleId(articleId);
  if (normalized) {
    return `/research/${normalized.toLowerCase()}`;
  }
  return '/research';
}

export function buildFullCanonicalUrl(articleId: string, origin?: string): string {
  const baseOrigin = (origin || (typeof window !== 'undefined' ? window.location.origin : '')).replace(
    /\/+$/,
    ''
  );
  return `${baseOrigin}${buildCanonicalArticlePath(articleId)}`;
}

export function buildVerifyCertificatePath(certificateId: string): string {
  const normalized = normalizeCertificateId(certificateId);
  if (normalized) {
    return `/verify/${normalized.toLowerCase()}`;
  }
  return '/verify';
}

export function buildFullVerifyUrl(certificateId: string, origin?: string): string {
  const baseOrigin = (origin || (typeof window !== 'undefined' ? window.location.origin : '')).replace(
    /\/+$/,
    ''
  );
  return `${baseOrigin}${buildVerifyCertificatePath(certificateId)}`;
}

/**
 * Returns the permanent public route path for a published paper.
 * Uses /research/ailr-yyyy-nnn whenever an official Article ID exists.
 */
export function getPublicArticlePath(record: {
  article_id?: string | null;
  articleId?: string | null;
  tracking_id?: string | null;
  trackingId?: string | null;
  slug?: string | null;
}): string {
  const official = normalizeArticleId(record.article_id || record.articleId);
  if (official) {
    return `/research/${official.toLowerCase()}`;
  }
  const tracking = (record.tracking_id || record.trackingId || '').trim();
  if (OFFICIAL_ARTICLE_ID_REGEX.test(tracking)) {
    return `/research/${tracking.toLowerCase()}`;
  }
  const slug = (record.slug || '').trim();
  return slug ? `/paper/${encodeURIComponent(slug)}` : '/research';
}

export function getPublicArticleUrl(
  record: {
    article_id?: string | null;
    articleId?: string | null;
    tracking_id?: string | null;
    trackingId?: string | null;
    slug?: string | null;
  },
  origin?: string
): string {
  const baseOrigin = (origin || (typeof window !== 'undefined' ? window.location.origin : '')).replace(
    /\/+$/,
    ''
  );
  return `${baseOrigin}${getPublicArticlePath(record)}`;
}

export function formatPublicationDateLabel(dateInput?: string | null): string {
  if (!dateInput) return '';
  const parsed = new Date(dateInput);
  if (Number.isNaN(parsed.getTime())) return String(dateInput).slice(0, 10);
  return parsed.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export interface AcademicCitationInput {
  authorName: string;
  coAuthors?: string[];
  title: string;
  volume?: number;
  issueNumber?: number;
  articleId?: string;
  year: number;
  contentType: ContentType;
  url: string;
}

export function generateAcademicCitationsClean(input: AcademicCitationInput) {
  const allAuthors = [input.authorName, ...(input.coAuthors || [])]
    .map((name) => name.trim())
    .filter(Boolean);
  const authorList =
    allAuthors.length === 0
      ? 'Author'
      : allAuthors.length > 2
        ? `${allAuthors[0]} et al.`
        : allAuthors.join(' & ');

  const safeArticleId = normalizeArticleId(input.articleId);
  const volNum = input.volume && input.volume > 0 ? input.volume : undefined;
  const issNum = input.issueNumber && input.issueNumber > 0 ? input.issueNumber : undefined;
  const volIssue =
    volNum && issNum
      ? `Vol. ${volNum}, Issue ${issNum}`
      : volNum
        ? `Vol. ${volNum}`
        : 'Online Publication';
  const idSegment = safeArticleId ? `, Article ${safeArticleId}` : '';

  const recommended = `${authorList}, "${input.title}," ${BRAND.fullName} (${BRAND.abbreviation}), ${volIssue}${idSegment} (${input.year}). Available at: ${input.url}`;
  const bluebook = `${authorList}, ${input.title}, ${volNum ? `${volNum} ` : ''}${BRAND.fullName} (${BRAND.abbreviation})${issNum ? ` No. ${issNum}` : ''}${safeArticleId ? `, ${safeArticleId}` : ''} (${input.year}), ${input.url}.`;
  const oscola = `${authorList}, '${input.title}' (${input.year}) ${volIssue}${idSegment} ${BRAND.fullName} <${input.url}>.`;
  const apa = `${authorList} (${input.year}). ${input.title}. ${BRAND.fullName} (${BRAND.abbreviation}), ${volIssue}${safeArticleId ? `, ${safeArticleId}` : ''} [${CONTENT_TYPE_LABELS[input.contentType]}]. ${input.url}`;

  return { recommended, bluebook, oscola, apa };
}

export function buildArticleShareLinks(params: {
  title: string;
  articleId?: string;
  url: string;
}) {
  const cleanTitle = params.title.trim();
  const safeId = normalizeArticleId(params.articleId);
  const prefix = safeId ? `[${safeId}] ` : '';
  const message = `${prefix}${cleanTitle} — Published in ${BRAND.fullName} (${BRAND.abbreviation})`;
  const encodedText = encodeURIComponent(`${message}\n${params.url}`);
  const encodedUrl = encodeURIComponent(params.url);
  const encodedTitle = encodeURIComponent(`${prefix}${cleanTitle}`);

  return {
    whatsapp: `https://wa.me/?text=${encodedText}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
    twitter: `https://twitter.com/intent/tweet?text=${encodeURIComponent(message)}&url=${encodedUrl}`,
    email: `mailto:?subject=${encodedTitle}&body=${encodeURIComponent(`${message}\n\nRead full article:\n${params.url}`)}`,
  };
}

export function validatePublicationSettings(input: Partial<JournalPublicationSettings>): {
  ok: true;
  settings: JournalPublicationSettings;
} | {
  ok: false;
  error: string;
} {
  const volume = Number(input.currentVolume);
  const issue = Number(input.currentIssue);
  const year = Number(input.publicationYear);
  const issueTitle = String(input.issueTitle || '').trim();
  const seasonYear = String(input.seasonYear || '').trim();

  if (!Number.isInteger(volume) || volume < 1 || volume > 999) {
    return { ok: false, error: 'Current Volume must be a whole number between 1 and 999.' };
  }
  if (!Number.isInteger(issue) || issue < 1 || issue > 99) {
    return { ok: false, error: 'Current Issue must be a whole number between 1 and 99.' };
  }
  if (!Number.isInteger(year) || year < 2020 || year > 2100) {
    return { ok: false, error: 'Publication Year must be a valid 4-digit year (2020–2100).' };
  }
  if (issueTitle.length > 200) {
    return { ok: false, error: 'Issue title cannot exceed 200 characters.' };
  }

  return {
    ok: true,
    settings: {
      currentVolume: volume,
      currentIssue: issue,
      publicationYear: year,
      issueTitle: issueTitle || DEFAULT_PUBLICATION_SETTINGS.issueTitle,
      seasonYear: seasonYear || `${year} · Volume ${volume}`,
    },
  };
}
