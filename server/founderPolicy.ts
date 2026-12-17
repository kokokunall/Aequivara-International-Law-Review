import type { EditorialPermission } from '../src/lib/constants';

export const DESIGNATED_FOUNDER_EMAIL = 'kunal2005singhh@gmail.com';
export const DESIGNATED_FOUNDER_NAME = 'Kunal Koko';

export const ASSIGNABLE_USER_ROLES = [
  'author',
  'reviewer',
  'editor',
  'managing_editor',
] as const;

export type AssignableUserRole = (typeof ASSIGNABLE_USER_ROLES)[number];

export const VALID_EDITORIAL_PERMISSIONS: readonly EditorialPermission[] = [
  'research_paper_editor',
  'legal_article_editor',
  'blog_editor',
  'reviewer',
  'managing_editor',
] as const;

export const TEAM_ROLES = [
  'Managing Editor',
  'Section Editor',
  'Peer Reviewer',
  'Editorial Assistant',
] as const;

export type GovernanceTeamRole = (typeof TEAM_ROLES)[number];

export const MANUSCRIPT_STATUSES = [
  'draft',
  'submitted',
  'under_review',
  'revision_required',
  'accepted',
  'rejected',
  'published',
] as const;

export type GovernanceManuscriptStatus = (typeof MANUSCRIPT_STATUSES)[number];

export type ManuscriptAction =
  | 'review'
  | 'assign_editor'
  | 'request_revision'
  | 'accept'
  | 'reject'
  | 'publish'
  | 'unpublish';

export interface DecodedTokenClaimsLike {
  uid?: string;
  email?: string;
  email_verified?: boolean;
  founder?: unknown;
  role?: unknown;
  permissions?: unknown;
}

export function isDesignatedFounderEmail(email: string | null | undefined): boolean {
  return String(email || '').trim().toLowerCase() === DESIGNATED_FOUNDER_EMAIL;
}

export function isFounderIdentity(claims: DecodedTokenClaimsLike | null | undefined): boolean {
  if (!claims) return false;
  if (!isDesignatedFounderEmail(claims.email)) return false;
  if (claims.email_verified !== true) return false;
  return claims.founder === true;
}

export function sanitizePermissions(perms: unknown): EditorialPermission[] {
  if (!Array.isArray(perms)) return [];
  const valid = new Set<string>(VALID_EDITORIAL_PERMISSIONS);
  const out: EditorialPermission[] = [];
  for (const item of perms) {
    if (typeof item === 'string' && valid.has(item) && !out.includes(item as EditorialPermission)) {
      out.push(item as EditorialPermission);
    }
  }
  return out;
}

export function validateUserRoleUpdate(input: {
  targetEmail: string;
  nextRole: unknown;
  nextPermissions: unknown;
}):
  | { ok: true; role: AssignableUserRole; permissions: EditorialPermission[] }
  | { ok: false; error: string } {
  if (isDesignatedFounderEmail(input.targetEmail)) {
    return {
      ok: false,
      error: 'The designated Founder account cannot be demoted or reassigned through user management.',
    };
  }
  if (input.nextRole === 'founder' || input.nextRole === 'Owner' || input.nextRole === 'Admin') {
    return {
      ok: false,
      error: 'Founder privileges cannot be assigned through user management. Role escalation is blocked.',
    };
  }
  const roleStr = String(input.nextRole || '').trim();
  if (!(ASSIGNABLE_USER_ROLES as readonly string[]).includes(roleStr)) {
    return {
      ok: false,
      error: `Invalid role "${roleStr}". Allowed roles: ${ASSIGNABLE_USER_ROLES.join(', ')}.`,
    };
  }
  return {
    ok: true,
    role: roleStr as AssignableUserRole,
    permissions: sanitizePermissions(input.nextPermissions),
  };
}

export function validateUserStatusUpdate(input: {
  targetEmail: string;
  nextStatus: unknown;
}): { ok: true; status: 'active' | 'suspended' } | { ok: false; error: string } {
  if (isDesignatedFounderEmail(input.targetEmail)) {
    return { ok: false, error: 'The designated Founder account cannot be suspended.' };
  }
  const s = String(input.nextStatus || '').trim();
  if (s !== 'active' && s !== 'suspended') {
    return { ok: false, error: 'Account status must be "active" or "suspended".' };
  }
  return { ok: true, status: s };
}

export function validateUserDelete(input: {
  targetUid: string;
  targetEmail: string;
  actorUid: string;
}): { ok: true } | { ok: false; error: string } {
  if (isDesignatedFounderEmail(input.targetEmail)) {
    return { ok: false, error: 'The designated Founder account cannot be deleted.' };
  }
  if (input.targetUid === input.actorUid) {
    return { ok: false, error: 'You cannot delete the currently authenticated Founder account.' };
  }
  return { ok: true };
}

export function resolveManuscriptDecision(input: {
  currentStatus: GovernanceManuscriptStatus;
  action: ManuscriptAction;
  reviewNotes?: string;
}): {
  nextStatus: GovernanceManuscriptStatus;
  shouldPublishArticle: boolean;
  shouldUnpublishArticle: boolean;
  historySummary: string;
} {
  const noteSuffix = input.reviewNotes?.trim() ? ` — ${input.reviewNotes.trim().slice(0, 240)}` : '';
  switch (input.action) {
    case 'assign_editor':
      return {
        nextStatus: input.currentStatus === 'submitted' ? 'under_review' : input.currentStatus,
        shouldPublishArticle: false,
        shouldUnpublishArticle: false,
        historySummary: `Editor assigned${noteSuffix}`,
      };
    case 'review':
      return {
        nextStatus: 'under_review',
        shouldPublishArticle: false,
        shouldUnpublishArticle: false,
        historySummary: `Moved to editorial review${noteSuffix}`,
      };
    case 'request_revision':
      return {
        nextStatus: 'revision_required',
        shouldPublishArticle: false,
        shouldUnpublishArticle: false,
        historySummary: `Revisions requested${noteSuffix}`,
      };
    case 'accept':
      return {
        nextStatus: 'accepted',
        shouldPublishArticle: false,
        shouldUnpublishArticle: false,
        historySummary: `Manuscript accepted${noteSuffix}`,
      };
    case 'reject':
      return {
        nextStatus: 'rejected',
        shouldPublishArticle: false,
        shouldUnpublishArticle: true,
        historySummary: `Manuscript rejected${noteSuffix}`,
      };
    case 'publish':
      return {
        nextStatus: 'published',
        shouldPublishArticle: true,
        shouldUnpublishArticle: false,
        historySummary: `Approved and published${noteSuffix}`,
      };
    case 'unpublish':
      return {
        nextStatus: 'accepted',
        shouldPublishArticle: false,
        shouldUnpublishArticle: true,
        historySummary: `Unpublished from public catalogue${noteSuffix}`,
      };
  }
}

export function validateTeamMemberInput(input: {
  name: unknown;
  email: unknown;
  role: unknown;
  permissions?: unknown;
  status?: unknown;
}):
  | {
      ok: true;
      data: {
        name: string;
        email: string;
        role: GovernanceTeamRole;
        permissions: EditorialPermission[];
        status: 'pending' | 'active' | 'suspended';
      };
    }
  | { ok: false; error: string } {
  const name = String(input.name || '').trim().slice(0, 120);
  const email = String(input.email || '').trim().toLowerCase().slice(0, 254);
  const roleStr = String(input.role || '').trim();
  const statusStr = String(input.status || 'pending').trim();

  if (!name || name.length < 2) {
    return { ok: false, error: 'Team member full name is required (at least 2 characters).' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return { ok: false, error: 'A valid team member email address is required.' };
  }
  if (isDesignatedFounderEmail(email)) {
    return {
      ok: false,
      error: 'The designated Founder email cannot be added or modified as a subordinate team member.',
    };
  }
  if (roleStr.toLowerCase() === 'founder' || roleStr.toLowerCase() === 'owner') {
    return { ok: false, error: 'Founder role cannot be assigned through Team Management.' };
  }
  if (!(TEAM_ROLES as readonly string[]).includes(roleStr)) {
    return {
      ok: false,
      error: `Role must be one of: ${TEAM_ROLES.join(', ')}.`,
    };
  }
  if (!['pending', 'active', 'suspended'].includes(statusStr)) {
    return { ok: false, error: 'Invitation status must be pending, active, or suspended.' };
  }
  return {
    ok: true,
    data: {
      name,
      email,
      role: roleStr as GovernanceTeamRole,
      permissions: sanitizePermissions(input.permissions),
      status: statusStr as 'pending' | 'active' | 'suspended',
    },
  };
}

export function validatePublicationInput(input: {
  title: unknown;
  type: unknown;
  category: unknown;
  authorName: unknown;
  abstract: unknown;
  bodyText?: unknown;
  featured?: unknown;
  status?: unknown;
}):
  | {
      ok: true;
      data: {
        title: string;
        type: 'research_paper' | 'article' | 'blog';
        category: string;
        authorName: string;
        abstract: string;
        bodyText: string;
        featured: boolean;
        status: 'published' | 'unpublished' | 'draft';
      };
    }
  | { ok: false; error: string } {
  const title = String(input.title || '').trim().slice(0, 300);
  const typeRaw = String(input.type || 'article').trim();
  const category = String(input.category || 'Constitutional Law').trim().slice(0, 120);
  const authorName = String(input.authorName || '').trim().slice(0, 120);
  const abstract = String(input.abstract || '').trim().slice(0, 6000);
  const bodyText = String(input.bodyText || '').trim().slice(0, 60000);
  const statusRaw = String(input.status || 'published').trim();

  if (!title || title.length < 3) {
    return { ok: false, error: 'Publication title must be at least 3 characters.' };
  }
  if (!authorName) {
    return { ok: false, error: 'Author name is required.' };
  }
  if (!abstract) {
    return { ok: false, error: 'Summary / abstract is required.' };
  }
  const type: 'research_paper' | 'article' | 'blog' =
    typeRaw === 'research_paper' || typeRaw === 'blog' ? typeRaw : 'article';
  const status: 'published' | 'unpublished' | 'draft' =
    statusRaw === 'unpublished' || statusRaw === 'draft' ? statusRaw : 'published';

  return {
    ok: true,
    data: {
      title,
      type,
      category,
      authorName,
      abstract,
      bodyText,
      featured: Boolean(input.featured),
      status,
    },
  };
}

export interface AuditLogInput {
  actorUid: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetRecord: string;
  metadata?: Record<string, unknown>;
}

export function buildAuditLogRecord(input: AuditLogInput): {
  actorUid: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetRecord: string;
  timestamp: string;
  metadata: Record<string, unknown>;
} {
  if (!input.actorUid.trim()) throw new Error('Audit log requires actorUid.');
  if (!input.action.trim()) throw new Error('Audit log requires action.');
  if (!input.targetRecord.trim()) throw new Error('Audit log requires targetRecord.');
  return {
    actorUid: input.actorUid.trim().slice(0, 128),
    actorEmail: input.actorEmail.trim().slice(0, 254),
    action: input.action.trim().slice(0, 120),
    targetType: input.targetType.trim().slice(0, 64),
    targetRecord: input.targetRecord.trim().slice(0, 200),
    timestamp: new Date().toISOString(),
    metadata: input.metadata || {},
  };
}

export function parseAllowedCorsOrigins(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((item) => item.trim().replace(/\/+$/, ''))
    .filter((item) => /^https?:\/\/[^/\s]+$/i.test(item));
}
