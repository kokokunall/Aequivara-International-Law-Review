import {
  EDITORIAL_BOARD_POSITIONS,
  EDITORIAL_BOARD_POSITION_HEADINGS,
  LEGAL_CATEGORIES,
  type EditorialBoardPosition,
} from './constants';
import { extractManuscriptPlainText } from './manuscriptHtml';
import type {
  CvExperienceEntry,
  CvPublicationEntry,
  CvQualificationEntry,
  EditorialBoardProfile,
  EditorialBoardProfileStatus,
  EditorApplicationStatus,
  FirestoreEditorApplication,
} from './editorialTypes';

export const MIN_MANUSCRIPT_CONTENT_CHARS = 100;
export const MAX_MANUSCRIPT_CONTENT_CHARS = 180000;
export const MAX_MANUSCRIPT_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_EDITOR_CV_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MANUSCRIPT_DOC_ACCEPT = '.pdf,.doc,.docx';
export const EDITOR_CV_ACCEPT = '.pdf,.doc,.docx';

const ALLOWED_EDITORIAL_EXTENSIONS = new Set(['pdf', 'doc', 'docx']);
const ALLOWED_EDITORIAL_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

function getEditorialExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  if (idx < 0 || idx === filename.length - 1) return '';
  return filename.slice(idx + 1).toLowerCase();
}

export function sanitizeStorageFileName(originalFileName: string, fallback = 'document'): string {
  return (
    originalFileName
      .trim()
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/\.{2,}/g, '.')
      .slice(0, 140) || fallback
  );
}

export function resolveEditorialDocumentMime(rawMimeType: string, filename: string): string {
  const trimmed = rawMimeType.trim().toLowerCase();
  if (trimmed && ALLOWED_EDITORIAL_MIME_TYPES.has(trimmed)) {
    return trimmed;
  }
  const ext = getEditorialExtension(filename);
  if (ext === 'pdf') return 'application/pdf';
  if (ext === 'doc') return 'application/msword';
  if (ext === 'docx') {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  return trimmed || 'application/octet-stream';
}

export function validateManuscriptDocumentFile(file: {
  name: string;
  type: string;
  size: number;
}): { ok: true; mimeType: string; extension: string } | { ok: false; error: string } {
  const trimmedName = file.name.trim();
  if (!trimmedName) {
    return { ok: false, error: 'Selected manuscript file must have a valid filename.' };
  }
  if (file.size <= 0) {
    return { ok: false, error: `"${trimmedName}" is empty (0 bytes).` };
  }
  if (file.size > MAX_MANUSCRIPT_FILE_SIZE_BYTES) {
    return {
      ok: false,
      error: `"${trimmedName}" exceeds the 15 MB maximum manuscript document limit.`,
    };
  }
  const ext = getEditorialExtension(trimmedName);
  const mimeType = resolveEditorialDocumentMime(file.type || '', trimmedName);
  if (!ALLOWED_EDITORIAL_EXTENSIONS.has(ext) || !ALLOWED_EDITORIAL_MIME_TYPES.has(mimeType)) {
    return {
      ok: false,
      error: `Unsupported format for "${trimmedName}". Only PDF, DOC, and DOCX manuscripts are accepted.`,
    };
  }
  return { ok: true, mimeType, extension: ext.toUpperCase() };
}

export function validateEditorCvFile(file: {
  name: string;
  type: string;
  size: number;
}): { ok: true; mimeType: string; extension: string } | { ok: false; error: string } {
  const trimmedName = file.name.trim();
  if (!trimmedName) {
    return { ok: false, error: 'Selected CV file must have a valid filename.' };
  }
  if (file.size <= 0) {
    return { ok: false, error: `"${trimmedName}" is empty (0 bytes).` };
  }
  if (file.size > MAX_EDITOR_CV_FILE_SIZE_BYTES) {
    return {
      ok: false,
      error: `"${trimmedName}" exceeds the 10 MB maximum CV size limit.`,
    };
  }
  const ext = getEditorialExtension(trimmedName);
  const mimeType = resolveEditorialDocumentMime(file.type || '', trimmedName);
  if (!ALLOWED_EDITORIAL_EXTENSIONS.has(ext) || !ALLOWED_EDITORIAL_MIME_TYPES.has(mimeType)) {
    return {
      ok: false,
      error: `Unsupported CV format for "${trimmedName}". Upload a PDF, DOC, or DOCX file.`,
    };
  }
  return { ok: true, mimeType, extension: ext.toUpperCase() };
}

export function buildManuscriptStoragePath(
  uid: string,
  manuscriptId: string,
  originalFileName: string
): string {
  return `manuscripts/${uid}/${manuscriptId}/${sanitizeStorageFileName(originalFileName, 'manuscript.pdf')}`;
}

export function buildEditorCvStoragePath(
  uid: string,
  applicationId: string,
  originalFileName: string
): string {
  return `editorApplications/${uid}/${applicationId}/${sanitizeStorageFileName(originalFileName, 'cv.pdf')}`;
}

export function generateUniqueManuscriptId(now = new Date()): string {
  const year = now.getFullYear();
  const suffix = `${Date.now().toString().slice(-4)}${Math.random()
    .toString(36)
    .slice(2, 5)
    .toUpperCase()}`;
  return `AILR-MS-${year}-${suffix}`;
}

export function generateUniqueApplicationId(now = new Date()): string {
  const year = now.getFullYear();
  const suffix = `${Date.now().toString().slice(-4)}${Math.random()
    .toString(36)
    .slice(2, 5)
    .toUpperCase()}`;
  return `AILR-ED-${year}-${suffix}`;
}

export function buildManuscriptSlug(title: string, idOrTracking: string): string {
  const base = (title || 'manuscript')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  const suffix = (idOrTracking || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(-8);
  if (!base && !suffix) return 'published-manuscript';
  if (!suffix) return base;
  return base ? `${base}-${suffix}` : `paper-${suffix}`;
}

export function mergePublishedPapers<
  T extends {
    slug: string;
    tracking_id: string;
    published_at: string | null;
  },
>(basePapers: T[], firestorePapers: T[]): T[] {
  const bySlug = new Map<string, T>();
  const seenTracking = new Set<string>();

  for (const paper of firestorePapers) {
    const slugKey = paper.slug.trim().toLowerCase();
    const trackKey = paper.tracking_id.trim().toLowerCase();
    if (slugKey) bySlug.set(slugKey, paper);
    if (trackKey) seenTracking.add(trackKey);
  }

  for (const paper of basePapers) {
    const slugKey = paper.slug.trim().toLowerCase();
    const trackKey = paper.tracking_id.trim().toLowerCase();
    if (slugKey && bySlug.has(slugKey)) continue;
    if (trackKey && seenTracking.has(trackKey)) continue;
    if (slugKey) bySlug.set(slugKey, paper);
    if (trackKey) seenTracking.add(trackKey);
  }

  return Array.from(bySlug.values()).sort((a, b) => {
    const tA = a.published_at ? new Date(a.published_at).getTime() : 0;
    const tB = b.published_at ? new Date(b.published_at).getTime() : 0;
    return tB - tA;
  });
}

export function countManuscriptMetrics(content: string): {
  wordCount: number;
  characterCount: number;
  readingMinutes: number;
} {
  const plain = extractManuscriptPlainText(content);
  const words = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
  const characterCount = plain.length;
  const readingMinutes = words === 0 ? 0 : Math.max(1, Math.ceil(words / 220));
  return {
    wordCount: words,
    characterCount,
    readingMinutes,
  };
}

export type InlineSegment =
  | { type: 'text'; text: string }
  | { type: 'bold'; text: string }
  | { type: 'italic'; text: string }
  | { type: 'underline'; text: string };

export function parseInlineFormatting(line: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  const pattern = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(line)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', text: line.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      segments.push({ type: 'bold', text: token.slice(2, -2) });
    } else if (token.startsWith('__') && token.endsWith('__') && token.length > 4) {
      segments.push({ type: 'underline', text: token.slice(2, -2) });
    } else if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      segments.push({ type: 'italic', text: token.slice(1, -1) });
    } else {
      segments.push({ type: 'text', text: token });
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < line.length) {
    segments.push({ type: 'text', text: line.slice(lastIndex) });
  }

  return segments.length > 0 ? segments : [{ type: 'text', text: line }];
}

export type ManuscriptBlock =
  | { type: 'h1'; text: string }
  | { type: 'h2'; text: string }
  | { type: 'h3'; text: string }
  | { type: 'quote'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'p'; text: string };

export function parseManuscriptBlocks(content: string): ManuscriptBlock[] {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: ManuscriptBlock[] = [];
  let paragraphLines: string[] = [];
  let ulItems: string[] = [];
  let olItems: string[] = [];

  const flushParagraph = () => {
    if (paragraphLines.length > 0) {
      blocks.push({ type: 'p', text: paragraphLines.join(' ').trim() });
      paragraphLines = [];
    }
  };
  const flushUl = () => {
    if (ulItems.length > 0) {
      blocks.push({ type: 'ul', items: ulItems });
      ulItems = [];
    }
  };
  const flushOl = () => {
    if (olItems.length > 0) {
      blocks.push({ type: 'ol', items: olItems });
      olItems = [];
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushParagraph();
      flushUl();
      flushOl();
      continue;
    }

    if (trimmed.startsWith('### ')) {
      flushParagraph();
      flushUl();
      flushOl();
      blocks.push({ type: 'h3', text: trimmed.slice(4).trim() });
      continue;
    }
    if (trimmed.startsWith('## ')) {
      flushParagraph();
      flushUl();
      flushOl();
      blocks.push({ type: 'h2', text: trimmed.slice(3).trim() });
      continue;
    }
    if (trimmed.startsWith('# ')) {
      flushParagraph();
      flushUl();
      flushOl();
      blocks.push({ type: 'h1', text: trimmed.slice(2).trim() });
      continue;
    }
    if (trimmed.startsWith('> ')) {
      flushParagraph();
      flushUl();
      flushOl();
      blocks.push({ type: 'quote', text: trimmed.slice(2).trim() });
      continue;
    }
    if (/^[-*]\s+/.test(trimmed)) {
      flushParagraph();
      flushOl();
      ulItems.push(trimmed.replace(/^[-*]\s+/, '').trim());
      continue;
    }
    if (/^\d+\.\s+/.test(trimmed)) {
      flushParagraph();
      flushUl();
      olItems.push(trimmed.replace(/^\d+\.\s+/, '').trim());
      continue;
    }

    flushUl();
    flushOl();
    paragraphLines.push(trimmed);
  }

  flushParagraph();
  flushUl();
  flushOl();

  return blocks;
}

export function validateTextManuscriptInput(input: {
  title: string;
  authorName: string;
  authorEmail: string;
  abstract: string;
  keywords: string;
  category: string;
  institution: string;
  manuscriptContent: string;
  declarationAccepted: boolean;
  hasUploadedDocument?: boolean;
  isDraft?: boolean;
}): { ok: true; wordCount: number; characterCount: number } | { ok: false; error: string } {
  const metrics = countManuscriptMetrics(input.manuscriptContent);

  if (input.isDraft) {
    const hasAnything =
      input.title.trim().length > 0 ||
      input.abstract.trim().length > 0 ||
      metrics.characterCount > 0 ||
      Boolean(input.hasUploadedDocument);
    if (!hasAnything) {
      return {
        ok: false,
        error: 'Enter a manuscript title, abstract, or body text before saving a draft.',
      };
    }
    if (metrics.characterCount > MAX_MANUSCRIPT_CONTENT_CHARS) {
      return {
        ok: false,
        error: `Manuscript content exceeds the ${MAX_MANUSCRIPT_CONTENT_CHARS.toLocaleString()} character limit.`,
      };
    }
    return {
      ok: true,
      wordCount: metrics.wordCount,
      characterCount: metrics.characterCount,
    };
  }

  if (input.title.trim().length < 5) {
    return { ok: false, error: 'Manuscript title must be at least 5 characters long.' };
  }
  if (input.authorName.trim().length < 2) {
    return { ok: false, error: 'Author full name is required.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(input.authorEmail.trim().toLowerCase())) {
    return { ok: false, error: 'A valid author email address is required.' };
  }
  if (input.institution.trim().length < 2) {
    return { ok: false, error: 'Institutional affiliation is required.' };
  }
  if (!(LEGAL_CATEGORIES as readonly string[]).includes(input.category)) {
    return { ok: false, error: 'Please choose a valid legal research category.' };
  }
  if (input.abstract.trim().length < 20) {
    return { ok: false, error: 'Abstract must be at least 20 characters long.' };
  }
  if (input.keywords.trim().length < 3) {
    return { ok: false, error: 'Please provide at least one keyword.' };
  }
  if (!input.hasUploadedDocument && metrics.characterCount < MIN_MANUSCRIPT_CONTENT_CHARS) {
    return {
      ok: false,
      error: `Write or paste at least ${MIN_MANUSCRIPT_CONTENT_CHARS} characters in the manuscript writing editor.`,
    };
  }
  if (metrics.characterCount > MAX_MANUSCRIPT_CONTENT_CHARS) {
    return {
      ok: false,
      error: `Full manuscript content must not exceed ${MAX_MANUSCRIPT_CONTENT_CHARS.toLocaleString()} characters.`,
    };
  }
  if (!input.declarationAccepted) {
    return {
      ok: false,
      error: 'You must confirm the Declaration of Originality before submitting.',
    };
  }

  return {
    ok: true,
    wordCount: metrics.wordCount,
    characterCount: metrics.characterCount,
  };
}

export function sanitizeQualifications(entries: CvQualificationEntry[]): CvQualificationEntry[] {
  return entries
    .map((q) => ({
      degree: (q.degree || '').trim().slice(0, 120),
      institution: (q.institution || '').trim().slice(0, 200),
      year: (q.year || '').trim().slice(0, 24),
      field: (q.field || '').trim().slice(0, 160),
    }))
    .filter((q) => q.degree || q.institution || q.year || q.field);
}

export function sanitizeExperiences(entries: CvExperienceEntry[]): CvExperienceEntry[] {
  return entries
    .map((e) => ({
      organization: (e.organization || '').trim().slice(0, 200),
      position: (e.position || '').trim().slice(0, 160),
      duration: (e.duration || '').trim().slice(0, 80),
      description: (e.description || '').trim().slice(0, 1200),
    }))
    .filter((e) => e.organization || e.position || e.duration || e.description);
}

export function sanitizePublications(entries: CvPublicationEntry[]): CvPublicationEntry[] {
  return entries
    .map((p) => ({
      title: (p.title || '').trim().slice(0, 300),
      journalOrPublisher: (p.journalOrPublisher || '').trim().slice(0, 200),
      year: (p.year || '').trim().slice(0, 24),
      citationOrUrl: (p.citationOrUrl || '').trim().slice(0, 300),
    }))
    .filter((p) => p.title || p.journalOrPublisher || p.year || p.citationOrUrl);
}

export function summarizeQualifications(
  qualifications: CvQualificationEntry[],
  fallback?: string
): string {
  const clean = sanitizeQualifications(qualifications);
  if (clean.length === 0) return (fallback || '').trim().slice(0, 300);
  return clean
    .map((q) => [q.degree, q.field ? `(${q.field})` : '', q.year].filter(Boolean).join(' '))
    .join('; ')
    .slice(0, 300);
}

export function validateStructuredCvApplicationInput(input: {
  applicantName: string;
  email: string;
  phone: string;
  location: string;
  qualifications: CvQualificationEntry[];
  institution: string;
  designation: string;
  specialization: string;
  experience: CvExperienceEntry[];
  researchInterests: string;
  publishedPapers: number;
  publications: CvPublicationEntry[];
  achievements: string;
  orcid?: string;
  linkedin?: string;
  googleScholar?: string;
  photoUrl?: string;
  appliedPosition?: string;
  biography: string;
  motivation: string;
  hasUploadedCv?: boolean;
  isDraft?: boolean;
}): { ok: true } | { ok: false; error: string } {
  const cleanQuals = sanitizeQualifications(input.qualifications);
  const cleanExp = sanitizeExperiences(input.experience);

  if (input.isDraft) {
    const hasAnyField =
      input.applicantName.trim().length > 0 ||
      input.email.trim().length > 0 ||
      input.designation.trim().length > 0 ||
      input.institution.trim().length > 0 ||
      cleanQuals.length > 0 ||
      cleanExp.length > 0 ||
      input.biography.trim().length > 0 ||
      input.motivation.trim().length > 0 ||
      Boolean(input.hasUploadedCv);
    if (!hasAnyField) {
      return { ok: false, error: 'Enter at least one CV field or upload a CV document before saving a draft.' };
    }
    return { ok: true };
  }

  if (input.applicantName.trim().length < 2) {
    return { ok: false, error: 'Applicant full name is required.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(input.email.trim().toLowerCase())) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (!input.designation.trim()) {
    return { ok: false, error: 'Current designation is required.' };
  }
  if (!input.institution.trim()) {
    return { ok: false, error: 'Current institution or organization is required.' };
  }
  if (!input.specialization.trim()) {
    return { ok: false, error: 'Area of specialization is required.' };
  }
  if (!Number.isFinite(input.publishedPapers) || input.publishedPapers < 0) {
    return { ok: false, error: 'Published papers count must be 0 or greater.' };
  }
  if (input.orcid && input.orcid.trim()) {
    const cleanOrcid = input.orcid.trim().replace(/^https?:\/\/orcid\.org\//i, '');
    if (!/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/i.test(cleanOrcid)) {
      return { ok: false, error: 'ORCID must match 0000-0000-0000-0000 format.' };
    }
  }
  if (input.linkedin && input.linkedin.trim()) {
    if (!isValidOptionalEditorialUrl(input.linkedin)) {
      return { ok: false, error: 'Please enter a valid LinkedIn or academic profile URL (http:// or https://).' };
    }
  }
  if (input.googleScholar && input.googleScholar.trim()) {
    if (!isValidOptionalEditorialUrl(input.googleScholar)) {
      return { ok: false, error: 'Please enter a valid Google Scholar profile URL (http:// or https://).' };
    }
  }
  if (input.photoUrl && input.photoUrl.trim()) {
    if (!isValidOptionalEditorialUrl(input.photoUrl, { httpsOnly: true })) {
      return { ok: false, error: 'Profile photograph URL must start with https://.' };
    }
  }

  if (!input.hasUploadedCv) {
    if (input.phone.trim().length < 7) {
      return { ok: false, error: 'Please provide a valid contact phone number (or upload your CV document).' };
    }
    if (input.location.trim().length < 2) {
      return { ok: false, error: 'City / Country location is required when applying without an uploaded CV.' };
    }
    if (cleanQuals.length === 0 || !cleanQuals[0].degree) {
      return { ok: false, error: 'Add at least one academic qualification or upload your CV document.' };
    }
    if (cleanExp.length === 0 || !cleanExp[0].organization || !cleanExp[0].position) {
      return {
        ok: false,
        error: 'Add at least one academic, legal, or editorial experience entry, or upload your CV document.',
      };
    }
    if (!input.researchInterests.trim()) {
      return { ok: false, error: 'Research interests are required when submitting the structured CV.' };
    }
    if (input.biography.trim().length < 20) {
      return { ok: false, error: 'Short professional biography must be at least 20 characters.' };
    }
    if (input.motivation.trim().length < 20) {
      return { ok: false, error: 'Motivation statement must be at least 20 characters (or upload a CV document).' };
    }
  }

  return { ok: true };
}

export function findBlockingDuplicateApplication(
  existingApps: Array<Pick<FirestoreEditorApplication, 'applicationId' | 'status' | 'email'>>,
  email: string
): FirestoreEditorApplication['applicationId'] | null {
  const cleanEmail = email.trim().toLowerCase();
  const match = existingApps.find((app) => {
    const activeStatus =
      app.status === 'pending' ||
      app.status === 'additional_info_required' ||
      app.status === 'accepted';
    return activeStatus && app.email.trim().toLowerCase() === cleanEmail;
  });
  return match ? match.applicationId : null;
}

export const EDITOR_APPLICATION_STATUS_LABELS: Record<EditorApplicationStatus, string> = {
  draft: 'Draft Saved',
  pending: 'Pending Review',
  additional_info_required: 'Additional Info Requested',
  accepted: 'Accepted — Editorial Board Member',
  rejected: 'Not Selected',
};

export function getEditorialStatusBadgeClasses(status: string): string {
  switch (status) {
    case 'published':
    case 'accepted':
      return 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]';
    case 'under_review':
    case 'editor_recommended':
      return 'bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]';
    case 'revision_required':
    case 'additional_info_required':
      return 'bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]';
    case 'rejected':
      return 'bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]';
    case 'draft':
      return 'bg-[#F3EFE6] text-[#5B6676] border border-[#D8D0C1]';
    case 'pending_review':
    case 'pending':
    case 'submitted':
    default:
      return 'bg-[#FAF8F3] text-[#0B192C] border border-[#D8D0C1]';
  }
}

export function formatEditorialTimestamp(value: string | null | undefined): string {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// ==========================================
// PUBLIC EDITORIAL BOARD PROFILE HELPERS
// ==========================================
export function isValidOptionalEditorialUrl(
  value: string | undefined | null,
  options?: { httpsOnly?: boolean }
): boolean {
  const trimmed = (value || '').trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    if (options?.httpsOnly) return parsed.protocol === 'https:';
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizeOrcidId(value: string | undefined | null): string {
  const raw = (value || '').trim();
  if (!raw) return '';
  return raw.replace(/^https?:\/\/orcid\.org\//i, '').slice(0, 64);
}

export function normalizeEditorialBoardPosition(
  raw: string | undefined | null,
  fallbackRole?: string | null
): EditorialBoardPosition {
  const candidate = (raw || '').trim();
  if ((EDITORIAL_BOARD_POSITIONS as readonly string[]).includes(candidate)) {
    return candidate as EditorialBoardPosition;
  }
  const lower = candidate.toLowerCase();
  if (lower.includes('chief')) return 'Editor-in-Chief';
  if (lower.includes('managing')) return 'Managing Editor';
  if (lower.includes('associate')) return 'Associate Editor';
  if (lower.includes('assistant')) return 'Assistant Editor';
  if (lower.includes('research editor')) return 'Legal Research Editor';
  if (lower.includes('reviewer')) return 'Academic Reviewer';
  if (lower.includes('board member')) return 'Editorial Board Member';

  const roleLower = (fallbackRole || '').trim().toLowerCase();
  if (roleLower === 'managing_editor') return 'Managing Editor';
  if (roleLower === 'reviewer') return 'Academic Reviewer';
  return 'Editorial Board Member';
}

export function buildPublicEditorialProfileMemberId(
  applicantUid: string | undefined | null,
  applicationId: string
): string {
  const safeUid = (applicantUid || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (safeUid) return safeUid.slice(0, 120);
  const safeAppId = (applicationId || 'member').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  return `app-${safeAppId}`.slice(0, 120);
}

export interface PublicEditorialBoardProfilePayload {
  memberId: string;
  sourceApplicationId: string;
  fullName: string;
  editorialDesignation: EditorialBoardPosition;
  academicQualifications: string;
  institution: string;
  specialization: string;
  biography: string;
  researchInterests: string;
  photoUrl: string;
  linkedinUrl: string;
  googleScholarUrl: string;
  orcidId: string;
  publicProfileConsent: boolean;
  photoConsent: boolean;
  status: EditorialBoardProfileStatus;
  displayOrder: number;
}

/**
 * Projects an approved application strictly onto public-safe fields.
 * Explicitly excludes cvPath, cvFileName, cvDownloadURL, email, phone, location, motivation, and internal notes.
 */
export function toPublicEditorialBoardProfilePayload(params: {
  memberId: string;
  sourceApplicationId: string;
  applicantName: string;
  editorialDesignation: string;
  qualification: string;
  institution: string;
  specialization: string;
  biography: string;
  researchInterests: string;
  photoUrl?: string;
  linkedin?: string;
  googleScholar?: string;
  orcid?: string;
  publicProfileConsent?: boolean;
  photoConsent?: boolean;
  fallbackRole?: string;
  publishIfConsented?: boolean;
}): PublicEditorialBoardProfilePayload {
  const position = normalizeEditorialBoardPosition(
    params.editorialDesignation,
    params.fallbackRole
  );
  const profileConsent = params.publicProfileConsent === true;
  const photoConsent = params.photoConsent === true && profileConsent;
  const cleanPhotoUrl =
    photoConsent && isValidOptionalEditorialUrl(params.photoUrl, { httpsOnly: true })
      ? (params.photoUrl || '').trim().slice(0, 1000)
      : '';
  const cleanLinkedin = isValidOptionalEditorialUrl(params.linkedin)
    ? (params.linkedin || '').trim().slice(0, 400)
    : '';
  const cleanScholar = isValidOptionalEditorialUrl(params.googleScholar)
    ? (params.googleScholar || '').trim().slice(0, 400)
    : '';
  const shouldPublish = params.publishIfConsented !== false && profileConsent;

  return {
    memberId: params.memberId.slice(0, 120),
    sourceApplicationId: params.sourceApplicationId.slice(0, 120),
    fullName: (params.applicantName || '').trim().slice(0, 120),
    editorialDesignation: position,
    academicQualifications: (params.qualification || '').trim().slice(0, 400),
    institution: (params.institution || '').trim().slice(0, 240),
    specialization: (params.specialization || '').trim().slice(0, 400),
    biography: (params.biography || '').trim().slice(0, 2500),
    researchInterests: (params.researchInterests || '').trim().slice(0, 800),
    photoUrl: cleanPhotoUrl,
    linkedinUrl: cleanLinkedin,
    googleScholarUrl: cleanScholar,
    orcidId: normalizeOrcidId(params.orcid),
    publicProfileConsent: profileConsent,
    photoConsent,
    status: shouldPublish ? 'published' : 'draft',
    displayOrder: EDITORIAL_BOARD_POSITIONS.indexOf(position),
  };
}

export function validateEditorialBoardProfileInput(input: {
  fullName: string;
  editorialDesignation: string;
  academicQualifications?: string;
  institution?: string;
  specialization?: string;
  biography?: string;
  researchInterests?: string;
  photoUrl?: string;
  linkedinUrl?: string;
  googleScholarUrl?: string;
  orcidId?: string;
}): { ok: true } | { ok: false; error: string } {
  if (!input.fullName.trim() || input.fullName.trim().length < 2) {
    return { ok: false, error: 'Full name is required (minimum 2 characters).' };
  }
  if (!(EDITORIAL_BOARD_POSITIONS as readonly string[]).includes(input.editorialDesignation)) {
    return { ok: false, error: 'Select a valid editorial board designation.' };
  }
  if (!isValidOptionalEditorialUrl(input.photoUrl, { httpsOnly: true })) {
    return { ok: false, error: 'Profile photograph URL must start with https://.' };
  }
  if (!isValidOptionalEditorialUrl(input.linkedinUrl)) {
    return { ok: false, error: 'LinkedIn profile URL must start with http:// or https://.' };
  }
  if (!isValidOptionalEditorialUrl(input.googleScholarUrl)) {
    return { ok: false, error: 'Google Scholar profile URL must start with http:// or https://.' };
  }
  if (input.orcidId && input.orcidId.trim()) {
    const clean = normalizeOrcidId(input.orcidId);
    if (!/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/i.test(clean)) {
      return { ok: false, error: 'ORCID iD must match 0000-0000-0000-0000 format.' };
    }
  }
  return { ok: true };
}

export interface EditorialBoardHierarchyGroup {
  position: EditorialBoardPosition;
  heading: string;
  members: EditorialBoardProfile[];
}

/**
 * Groups published and consented Editorial Board members in strict academic hierarchy order.
 */
export function groupEditorialBoardByHierarchy(
  profiles: EditorialBoardProfile[],
  options?: { includeUnpublished?: boolean }
): EditorialBoardHierarchyGroup[] {
  const visible = options?.includeUnpublished
    ? profiles
    : profiles.filter((p) => p.status === 'published' && p.publicProfileConsent === true);

  return EDITORIAL_BOARD_POSITIONS.map((position) => ({
    position,
    heading: EDITORIAL_BOARD_POSITION_HEADINGS[position],
    members: visible
      .filter((p) => normalizeEditorialBoardPosition(p.editorialDesignation) === position)
      .sort((a, b) => a.fullName.localeCompare(b.fullName)),
  })).filter((group) => group.members.length > 0);
}
