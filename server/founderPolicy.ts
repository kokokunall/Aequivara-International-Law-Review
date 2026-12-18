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
  'pending_review',
  'submitted',
  'under_review',
  'revision_required',
  'editor_recommended',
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
  | 'unpublish'
  | 'add_note';

export const EDITOR_APPLICATION_STATUSES = [
  'pending',
  'additional_info_required',
  'accepted',
  'rejected',
] as const;

export type GovernanceEditorApplicationStatus = (typeof EDITOR_APPLICATION_STATUSES)[number];

export type EditorApplicationAction = 'accept' | 'reject' | 'request_info' | 'comment';

export const ASSIGNABLE_EDITOR_ROLES = ['editor', 'managing_editor', 'reviewer'] as const;
export type AssignableEditorRole = (typeof ASSIGNABLE_EDITOR_ROLES)[number];

export type EditorManuscriptRecommendationAction =
  | 'under_review'
  | 'revision_required'
  | 'editor_recommended';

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

export function isAuthorizedEditorClaims(claims: DecodedTokenClaimsLike | null | undefined): boolean {
  if (!claims) return false;
  if (isFounderIdentity(claims)) return true;
  const role = String(claims.role || '').trim();
  return (ASSIGNABLE_EDITOR_ROLES as readonly string[]).includes(role);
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
  setsDecisionTimestamp: boolean;
  historySummary: string;
} {
  const noteSuffix = input.reviewNotes?.trim() ? ` — ${input.reviewNotes.trim().slice(0, 240)}` : '';
  switch (input.action) {
    case 'assign_editor':
      return {
        nextStatus:
          input.currentStatus === 'submitted' || input.currentStatus === 'pending_review'
            ? 'under_review'
            : input.currentStatus,
        shouldPublishArticle: false,
        shouldUnpublishArticle: false,
        setsDecisionTimestamp: false,
        historySummary: `Editor assigned${noteSuffix}`,
      };
    case 'review':
      return {
        nextStatus: 'under_review',
        shouldPublishArticle: false,
        shouldUnpublishArticle: false,
        setsDecisionTimestamp: false,
        historySummary: `Marked Under Review${noteSuffix}`,
      };
    case 'request_revision':
      return {
        nextStatus: 'revision_required',
        shouldPublishArticle: false,
        shouldUnpublishArticle: false,
        setsDecisionTimestamp: true,
        historySummary: `Revisions requested${noteSuffix}`,
      };
    case 'accept':
      return {
        nextStatus: 'accepted',
        shouldPublishArticle: false,
        shouldUnpublishArticle: false,
        setsDecisionTimestamp: true,
        historySummary: `Manuscript accepted${noteSuffix}`,
      };
    case 'reject':
      return {
        nextStatus: 'rejected',
        shouldPublishArticle: false,
        shouldUnpublishArticle: true,
        setsDecisionTimestamp: true,
        historySummary: `Manuscript rejected${noteSuffix}`,
      };
    case 'publish':
      return {
        nextStatus: 'published',
        shouldPublishArticle: true,
        shouldUnpublishArticle: false,
        setsDecisionTimestamp: true,
        historySummary: `Approved and published${noteSuffix}`,
      };
    case 'unpublish':
      return {
        nextStatus: 'accepted',
        shouldPublishArticle: false,
        shouldUnpublishArticle: true,
        setsDecisionTimestamp: true,
        historySummary: `Unpublished from public catalogue${noteSuffix}`,
      };
    case 'add_note':
      return {
        nextStatus: input.currentStatus,
        shouldPublishArticle: false,
        shouldUnpublishArticle: false,
        setsDecisionTimestamp: false,
        historySummary: 'Confidential internal editorial note recorded.',
      };
  }
}

export function resolveEditorApplicationDecision(input: {
  applicantEmail: string;
  currentStatus: GovernanceEditorApplicationStatus;
  action: unknown;
  assignedRole?: unknown;
  assignedPermissions?: unknown;
  applicantNote?: unknown;
  internalComment?: unknown;
}):
  | {
      ok: true;
      nextStatus: GovernanceEditorApplicationStatus;
      grantEditorRole: AssignableEditorRole | null;
      permissions: EditorialPermission[];
      applicantNote: string;
      internalComment: string;
      setsDecisionTimestamp: boolean;
      notifyApplicant: boolean;
      historySummary: string;
    }
  | { ok: false; error: string } {
  const actionStr = String(input.action || '').trim() as EditorApplicationAction;
  if (!['accept', 'reject', 'request_info', 'comment'].includes(actionStr)) {
    return {
      ok: false,
      error: 'Invalid editorial application action. Allowed: accept, reject, request_info, comment.',
    };
  }

  if (isDesignatedFounderEmail(input.applicantEmail)) {
    return {
      ok: false,
      error: 'The designated Founder account cannot be processed as a subordinate editorial applicant.',
    };
  }

  const applicantNote = String(input.applicantNote || '').trim().slice(0, 2000);
  const internalComment = String(input.internalComment || '').trim().slice(0, 3000);

  if (actionStr === 'accept') {
    const rawRole = String(input.assignedRole || 'editor').trim();
    if (rawRole.toLowerCase() === 'founder' || rawRole.toLowerCase() === 'owner') {
      return {
        ok: false,
        error: 'Founder privileges cannot be granted through editorial board onboarding.',
      };
    }
    if (!(ASSIGNABLE_EDITOR_ROLES as readonly string[]).includes(rawRole)) {
      return {
        ok: false,
        error: `Assigned editorial role must be one of: ${ASSIGNABLE_EDITOR_ROLES.join(', ')}.`,
      };
    }
    const permissions = sanitizePermissions(input.assignedPermissions);
    const effectivePermissions: EditorialPermission[] =
      permissions.length > 0 ? permissions : ['research_paper_editor', 'reviewer'];
    return {
      ok: true,
      nextStatus: 'accepted',
      grantEditorRole: rawRole as AssignableEditorRole,
      permissions: effectivePermissions,
      applicantNote,
      internalComment,
      setsDecisionTimestamp: true,
      notifyApplicant: true,
      historySummary: `Application accepted as ${rawRole.replace('_', ' ')}`,
    };
  }

  if (actionStr === 'reject') {
    return {
      ok: true,
      nextStatus: 'rejected',
      grantEditorRole: null,
      permissions: [],
      applicantNote,
      internalComment,
      setsDecisionTimestamp: true,
      notifyApplicant: true,
      historySummary: 'Application marked Not Selected (record retained in archive)',
    };
  }

  if (actionStr === 'request_info') {
    if (!applicantNote) {
      return {
        ok: false,
        error: 'Please enter the specific clarification or information requested from the applicant.',
      };
    }
    return {
      ok: true,
      nextStatus: 'additional_info_required',
      grantEditorRole: null,
      permissions: [],
      applicantNote,
      internalComment,
      setsDecisionTimestamp: false,
      notifyApplicant: true,
      historySummary: 'Requested additional information from applicant',
    };
  }

  if (!internalComment) {
    return { ok: false, error: 'Internal comment text cannot be empty.' };
  }
  return {
    ok: true,
    nextStatus: input.currentStatus,
    grantEditorRole: null,
    permissions: [],
    applicantNote: '',
    internalComment,
    setsDecisionTimestamp: false,
    notifyApplicant: false,
    historySummary: 'Confidential Founder review comment logged',
  };
}

export function resolveEditorRecommendation(input: {
  assignedEditorUid: string;
  actorUid: string;
  currentStatus: GovernanceManuscriptStatus;
  recommendation: unknown;
  authorFeedback?: unknown;
  internalNote?: unknown;
}):
  | {
      ok: true;
      nextStatus: EditorManuscriptRecommendationAction;
      authorFeedback: string;
      internalNote: string;
      notifyAuthor: boolean;
      historySummary: string;
    }
  | { ok: false; error: string } {
  if (!input.assignedEditorUid || input.assignedEditorUid !== input.actorUid) {
    return {
      ok: false,
      error: 'Editors may review only manuscripts explicitly assigned to their account.',
    };
  }
  if (input.currentStatus === 'published' || input.currentStatus === 'rejected') {
    return {
      ok: false,
      error: 'Finalized manuscripts cannot be altered by an assigned editor.',
    };
  }

  const rec = String(input.recommendation || '').trim() as EditorManuscriptRecommendationAction;
  if (!['under_review', 'revision_required', 'editor_recommended'].includes(rec)) {
    return {
      ok: false,
      error:
        'Editors can mark Under Review, Request Revision, or Forward to Founder. Final publication decisions belong exclusively to the Founder.',
    };
  }

  const authorFeedback = String(input.authorFeedback || '').trim().slice(0, 2000);
  const internalNote = String(input.internalNote || '').trim().slice(0, 3000);

  if (rec === 'revision_required' && !authorFeedback) {
    return {
      ok: false,
      error: 'Author-visible revision guidance is required when requesting revisions.',
    };
  }

  const historySummary =
    rec === 'editor_recommended'
      ? 'Assigned editor forwarded manuscript recommendation to Founder'
      : rec === 'revision_required'
        ? 'Assigned editor requested manuscript revision'
        : 'Assigned editor marked manuscript Under Review';

  return {
    ok: true,
    nextStatus: rec,
    authorFeedback,
    internalNote,
    notifyAuthor: rec === 'revision_required',
    historySummary,
  };
}

export function buildNotificationRecord(input: {
  recipientUid: string;
  title: string;
  message: string;
  type: 'manuscript_decision' | 'editor_application_decision' | 'editorial_assignment' | 'system';
  relatedRecordId: string;
}): {
  recipientUid: string;
  title: string;
  message: string;
  type: 'manuscript_decision' | 'editor_application_decision' | 'editorial_assignment' | 'system';
  relatedRecordId: string;
  read: false;
  createdAt: string;
} {
  if (!input.recipientUid.trim()) {
    throw new Error('Notification requires recipientUid.');
  }
  return {
    recipientUid: input.recipientUid.trim().slice(0, 128),
    title: input.title.trim().slice(0, 180),
    message: input.message.trim().slice(0, 1000),
    type: input.type,
    relatedRecordId: input.relatedRecordId.trim().slice(0, 128),
    read: false,
    createdAt: new Date().toISOString(),
  };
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
