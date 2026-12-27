import {
  BRAND,
  CONTENT_TYPE_LABELS,
  LEGAL_CATEGORIES,
  PLATFORM_ASSISTANCE_CATALOG,
  PLATFORM_ASSISTANCE_PACKAGES,
  PLATFORM_INDIVIDUAL_SERVICES,
  type ContentType,
  type EditorialPermission,
  type PlatformAssistanceItem,
  type PlatformAssistancePackage,
  type PlatformIndividualService,
  type PlatformPackageId,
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
  selectionKind: 'individual' | 'package' | null;
  packageId: PlatformPackageId | null;
  packageName: string | null;
  selectedIndividualService: PlatformIndividualService | null;
  selectedPackage: PlatformAssistancePackage | null;
  selectedPlatforms: string[];
  items: PlatformAssistanceItem[];
  unknownPlatforms: string[];
  platformCount: number;
  totalAmountInr: number;
  error: string | null;
}

const INDIVIDUAL_SERVICE_BY_ID = new Map<string, PlatformIndividualService>(
  PLATFORM_INDIVIDUAL_SERVICES.map((svc) => [svc.id.toLowerCase(), svc])
);

const INDIVIDUAL_SERVICE_BY_PLATFORM = new Map<string, PlatformIndividualService>(
  PLATFORM_INDIVIDUAL_SERVICES.map((svc) => [svc.platformName.toLowerCase(), svc])
);

const PACKAGE_BY_ID = new Map<string, PlatformAssistancePackage>(
  PLATFORM_ASSISTANCE_PACKAGES.map((pkg) => [pkg.id.toLowerCase(), pkg])
);

const LEGACY_PACKAGE_ID_ALIASES: Record<string, string> = {
  'legal-research-submission': 'research-submission',
};

const ACTIVE_PLATFORM_BY_NAME = new Map<string, PlatformAssistanceItem>(
  PLATFORM_ASSISTANCE_CATALOG.filter((item) => !item.comingSoon).map((item) => [
    item.name.toLowerCase(),
    item,
  ])
);

function normalizePlatformAlias(rawName: string): string {
  const lower = rawName.trim().toLowerCase();
  if (
    lower === 'google scholar discoverability guidance' ||
    lower === 'google scholar discoverability assistance'
  ) {
    return 'google scholar';
  }
  return lower;
}

function getPackageItems(pkg: PlatformAssistancePackage): PlatformAssistanceItem[] {
  const resolved: PlatformAssistanceItem[] = [];
  for (const label of pkg.platforms) {
    const item = ACTIVE_PLATFORM_BY_NAME.get(normalizePlatformAlias(label));
    if (item) resolved.push(item);
  }
  return resolved;
}

export function getPackageSavingsInr(pkg: PlatformAssistancePackage): number {
  const individualSum = pkg.platforms.reduce((sum, label) => {
    const svc = INDIVIDUAL_SERVICE_BY_PLATFORM.get(normalizePlatformAlias(label));
    return sum + (svc ? svc.priceInr : 0);
  }, 0);
  return Math.max(0, individualSum - pkg.priceInr);
}

function buildEmptyPricing(error: string | null = null, unknownPlatforms: string[] = []): PlatformSelectionPricing {
  return {
    selectionKind: null,
    packageId: null,
    packageName: null,
    selectedIndividualService: null,
    selectedPackage: null,
    selectedPlatforms: [],
    items: [],
    unknownPlatforms,
    platformCount: 0,
    totalAmountInr: 0,
    error,
  };
}

function buildIndividualPricing(svc: PlatformIndividualService): PlatformSelectionPricing {
  const item = ACTIVE_PLATFORM_BY_NAME.get(normalizePlatformAlias(svc.platformName));
  return {
    selectionKind: 'individual',
    packageId: svc.id,
    packageName: svc.name,
    selectedIndividualService: svc,
    selectedPackage: null,
    selectedPlatforms: [svc.name],
    items: item ? [item] : [],
    unknownPlatforms: [],
    platformCount: 1,
    totalAmountInr: svc.priceInr,
    error: null,
  };
}

function buildCombinedPackagePricing(pkg: PlatformAssistancePackage): PlatformSelectionPricing {
  return {
    selectionKind: 'package',
    packageId: pkg.id,
    packageName: pkg.name,
    selectedIndividualService: null,
    selectedPackage: pkg,
    selectedPlatforms: [...pkg.platforms],
    items: getPackageItems(pkg),
    unknownPlatforms: [],
    platformCount: pkg.platforms.length,
    totalAmountInr: pkg.priceInr,
    error: null,
  };
}

/**
 * Authoritatively validates and resolves a Platform Assistance selection.
 * Accepts either one of the 6 individual platform services OR one of the 4 combined packages.
 * Rejects removed platforms, Crossref (Coming Soon, publisher-level service), and mismatched lists.
 */
export function resolvePlatformPackageSelection(input: {
  packageId?: string | null;
  platforms?: readonly string[];
}): PlatformSelectionPricing {
  const rawPackageId = typeof input.packageId === 'string' ? input.packageId.trim().toLowerCase() : '';
  const canonicalId = LEGACY_PACKAGE_ID_ALIASES[rawPackageId] || rawPackageId;
  const rawPlatforms = Array.isArray(input.platforms)
    ? input.platforms.filter((entry): entry is string => typeof entry === 'string' && entry.trim().length > 0)
    : [];

  const unknownPlatforms: string[] = [];
  const normalizedKeys = new Set<string>();
  const dedupedRaw: string[] = [];

  for (const entry of rawPlatforms) {
    const trimmed = entry.trim();
    // Accept full individual service names (e.g. "SSRN Submission Assistance") as aliases
    const matchedIndividual = PLATFORM_INDIVIDUAL_SERVICES.find(
      (svc) => svc.name.toLowerCase() === trimmed.toLowerCase()
    );
    const key = matchedIndividual
      ? normalizePlatformAlias(matchedIndividual.platformName)
      : normalizePlatformAlias(trimmed);
    if (normalizedKeys.has(key)) continue;
    normalizedKeys.add(key);
    dedupedRaw.push(trimmed);
    if (!ACTIVE_PLATFORM_BY_NAME.has(key)) {
      unknownPlatforms.push(trimmed);
    }
  }

  if (canonicalId) {
    const svc = INDIVIDUAL_SERVICE_BY_ID.get(canonicalId);
    if (svc) {
      if (unknownPlatforms.length > 0) {
        return buildEmptyPricing(
          `Unrecognized or unavailable platform selection: ${unknownPlatforms.join(', ')}.`,
          unknownPlatforms
        );
      }
      const allowedKey = normalizePlatformAlias(svc.platformName);
      const unexpected = [...normalizedKeys].filter((key) => key !== allowedKey);
      if (unexpected.length > 0) {
        return buildEmptyPricing(
          `Selected platforms do not match ${svc.name}.`,
          dedupedRaw
        );
      }
      return buildIndividualPricing(svc);
    }

    const pkg = PACKAGE_BY_ID.get(canonicalId);
    if (!pkg) {
      return buildEmptyPricing(
        `Unrecognized or unavailable selection: ${input.packageId?.trim()}. Please choose an individual platform service or a combined package.`,
        unknownPlatforms
      );
    }
    if (unknownPlatforms.length > 0) {
      return buildEmptyPricing(
        `Unrecognized or unavailable platform selection: ${unknownPlatforms.join(', ')}.`,
        unknownPlatforms
      );
    }
    const allowedKeys = new Set(pkg.platforms.map(normalizePlatformAlias));
    const unexpected = dedupedRaw.filter((entry) => {
      const matchedIndividual = PLATFORM_INDIVIDUAL_SERVICES.find(
        (s) => s.name.toLowerCase() === entry.toLowerCase()
      );
      const key = matchedIndividual
        ? normalizePlatformAlias(matchedIndividual.platformName)
        : normalizePlatformAlias(entry);
      return !allowedKeys.has(key);
    });
    if (unexpected.length > 0) {
      return buildEmptyPricing(
        `Selected platforms (${unexpected.join(', ')}) do not belong to ${pkg.name}.`,
        unexpected
      );
    }
    return buildCombinedPackagePricing(pkg);
  }

  if (dedupedRaw.length === 0) {
    return buildEmptyPricing(null, []);
  }

  if (unknownPlatforms.length > 0) {
    return buildEmptyPricing(
      `Unrecognized or unavailable platform selection: ${unknownPlatforms.join(', ')}.`,
      unknownPlatforms
    );
  }

  // Exact single-platform match resolves the corresponding individual service
  if (normalizedKeys.size === 1) {
    const onlyKey = [...normalizedKeys][0];
    const svc = INDIVIDUAL_SERVICE_BY_PLATFORM.get(onlyKey);
    if (svc) {
      return buildIndividualPricing(svc);
    }
  }

  // Exact-set match against the 4 official combined packages
  const matchedPkg = PLATFORM_ASSISTANCE_PACKAGES.find((pkg) => {
    const pkgKeys = new Set(pkg.platforms.map(normalizePlatformAlias));
    if (pkgKeys.size !== normalizedKeys.size) return false;
    for (const key of normalizedKeys) {
      if (!pkgKeys.has(key)) return false;
    }
    return true;
  });

  if (!matchedPkg) {
    return buildEmptyPricing(
      'Please select either an individual platform service or one of our four combined visibility packages.',
      dedupedRaw
    );
  }

  return buildCombinedPackagePricing(matchedPkg);
}

/**
 * Convenience wrapper matching a platform list against either an individual service
 * or one of the 4 combined visibility packages.
 */
export function calculatePlatformSelectionFee(rawPlatforms: readonly string[]): PlatformSelectionPricing {
  return resolvePlatformPackageSelection({ platforms: rawPlatforms });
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
