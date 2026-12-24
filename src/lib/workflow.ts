import {
  BRAND,
  CONTENT_TYPE_LABELS,
  LEGAL_CATEGORIES,
  PLATFORM_ASSISTANCE_CATALOG,
  type ContentType,
  type EditorialPermission,
  type PlatformAssistanceItem,
  type SubmissionStatus,
  type UserRole,
} from './constants';

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed) && trimmed.length <= 254;
}

export function validatePasswordStrength(password: string): string | null {
  if (!password || password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (password.length > 128) {
    return 'Password cannot exceed 128 characters.';
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must include both letters and numbers.';
  }
  return null;
}

export function generateSlug(title: string, suffix?: string): string {
  const base = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  const safeBase = base || 'manuscript';
  return suffix ? `${safeBase}-${suffix.toLowerCase()}` : safeBase;
}

export function formatTrackingId(year: number, sequenceNumber: number): string {
  const padded = String(Math.max(1, sequenceNumber)).padStart(4, '0');
  return `${BRAND.abbreviation}-${year}-${padded}`;
}

export function formatOrderReference(
  prefix: 'VIS' | 'ED',
  year: number,
  sequenceNumber: number
): string {
  const padded = String(Math.max(1, sequenceNumber)).padStart(4, '0');
  return `${BRAND.abbreviation}-${prefix}-${year}-${padded}`;
}

export function isValidCategory(category: string): boolean {
  return (LEGAL_CATEGORIES as readonly string[]).includes(category);
}

export function canUserAccessFounderDashboard(role: UserRole): boolean {
  return role === 'founder';
}

export function canUserAccessEditorDashboard(role: UserRole): boolean {
  return role === 'founder' || role === 'managing_editor' || role === 'editor' || role === 'reviewer';
}

export function canEditorHandleContentType(
  role: UserRole,
  permissions: EditorialPermission[],
  contentType: ContentType
): boolean {
  if (role === 'founder' || role === 'managing_editor') return true;
  if (permissions.includes('managing_editor')) return true;
  if (contentType === 'research_paper') {
    return permissions.includes('research_paper_editor') || permissions.includes('reviewer');
  }
  if (contentType === 'legal_article') {
    return permissions.includes('legal_article_editor');
  }
  if (contentType === 'legal_blog') {
    return permissions.includes('blog_editor');
  }
  return false;
}

export function canAuthorEditSubmission(status: SubmissionStatus): boolean {
  return status === 'draft' || status === 'revision_required';
}

export function canAuthorDeleteDraft(status: SubmissionStatus): boolean {
  return status === 'draft';
}

export function getWorkflowStages(contentType: ContentType): string[] {
  if (contentType === 'research_paper') {
    return [
      'Author Submission',
      'Initial Screening',
      'Editor Review',
      'Founder Final Approval',
      'Publication',
    ];
  }
  if (contentType === 'legal_article') {
    return [
      'Author Submission',
      'Editor Review',
      'Founder Final Approval',
      'Publication',
    ];
  }
  return [
    'Draft Submission',
    'Blog Editor Review',
    'Founder Final Approval',
    'Publication',
  ];
}

export function canRoleSetStatus(
  role: UserRole,
  nextStatus: SubmissionStatus
): boolean {
  if (role === 'founder') {
    return true;
  }
  if (role === 'managing_editor' || role === 'editor' || role === 'reviewer') {
    // Editors and reviewers may never directly publish, schedule publication, or override Founder final approval.
    return (
      nextStatus === 'initial_screening' ||
      nextStatus === 'under_review' ||
      nextStatus === 'revision_required' ||
      nextStatus === 'editor_recommended'
    );
  }
  if (role === 'author') {
    return nextStatus === 'draft' || nextStatus === 'submitted';
  }
  return false;
}

export function isPubliclyVisibleStatus(status: SubmissionStatus): boolean {
  return status === 'published';
}

export interface CitationInput {
  authorName: string;
  coAuthors?: string[];
  title: string;
  volume?: number;
  issueNumber?: number;
  year: number;
  contentType: ContentType;
  url: string;
}

export function generateAcademicCitations(input: CitationInput) {
  const allAuthors = [input.authorName, ...(input.coAuthors || []).filter(Boolean)];
  const authorList =
    allAuthors.length > 2
      ? `${allAuthors[0]} et al.`
      : allAuthors.join(' & ');
  const volIssue =
    input.volume && input.issueNumber
      ? `Vol. ${input.volume}, Issue ${input.issueNumber}`
      : 'Online Publication';

  const bluebook = `${authorList}, ${input.title}, ${input.volume ? `${input.volume} ` : ''}${BRAND.fullName} (${BRAND.abbreviation}) (${input.year}), ${input.url}.`;
  const oscola = `${authorList}, '${input.title}' (${input.year}) ${volIssue} ${BRAND.fullName} <${input.url}>.`;
  const apa = `${authorList} (${input.year}). ${input.title}. ${BRAND.fullName} (${BRAND.abbreviation}), ${volIssue} [${CONTENT_TYPE_LABELS[input.contentType]}]. ${input.url}`;

  return { bluebook, oscola, apa };
}

export function sanitizeExternalUrl(url: string): string | null {
  if (!url || !url.trim()) return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function calculateVisibilityFee(platformCount: number): {
  platformCount: number;
  batchCount: number;
  amountInr: number;
} {
  const count = Math.max(0, Math.min(21, Math.floor(platformCount)));
  const batchCount = count === 0 ? 1 : Math.ceil(count / BRAND.visibilityPlatformsPerBatch);
  return {
    platformCount: count,
    batchCount,
    amountInr: batchCount * BRAND.visibilityFeeInr,
  };
}

export interface PlatformSelectionPricing {
  selectedPlatforms: string[];
  items: PlatformAssistanceItem[];
  unknownPlatforms: string[];
  platformCount: number;
  totalAmountInr: number;
}

const PLATFORM_LOOKUP = new Map<string, PlatformAssistanceItem>(
  PLATFORM_ASSISTANCE_CATALOG.map((item) => [item.name.toLowerCase(), item])
);

/**
 * Authoritatively calculates dynamic Platform Assistance pricing strictly by summing
 * individual catalog charges for each unique valid platform selected.
 * Never applies fixed combo pricing, automatic discounts, or duplicate charges.
 */
export function calculatePlatformSelectionFee(rawPlatforms: readonly string[]): PlatformSelectionPricing {
  const seen = new Set<string>();
  const items: PlatformAssistanceItem[] = [];
  const unknownPlatforms: string[] = [];

  for (const entry of rawPlatforms || []) {
    if (typeof entry !== 'string') continue;
    const trimmed = entry.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const matched = PLATFORM_LOOKUP.get(key);
    if (matched) {
      items.push(matched);
    } else {
      unknownPlatforms.push(trimmed);
    }
  }

  const totalAmountInr = items.reduce((sum, item) => sum + item.priceInr, 0);
  return {
    selectedPlatforms: items.map((item) => item.name),
    items,
    unknownPlatforms,
    platformCount: items.length,
    totalAmountInr,
  };
}

export function buildUpiPaymentLink(amountInr: number, note: string): string {
  const safeAmount = Math.max(1, Math.round(amountInr));
  const params = new URLSearchParams({
    pa: BRAND.upiId,
    pn: BRAND.upiPayeeName,
    am: String(safeAmount),
    cu: 'INR',
    tn: note.slice(0, 60),
  });
  return `upi://pay?${params.toString()}`;
}
