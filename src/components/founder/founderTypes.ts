import type { EditorialPermission } from '../../lib/constants';
import { ApiError } from '../../lib/api';

export type FounderTab =
  | 'overview'
  | 'users'
  | 'manuscripts'
  | 'publications'
  | 'team'
  | 'files'
  | 'notes'
  | 'website'
  | 'activity'
  | 'security';

export interface PlatformStats {
  totalUsers: number;
  totalAuthors: number;
  totalManuscripts: number;
  totalPublishedArticles: number;
  totalPendingSubmissions: number;
  totalTeamMembers: number;
  totalFiles: number;
  totalNotes: number;
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetRecord: string;
  timestamp: string;
  metadata?: Record<string, unknown>;
}

export interface ManagedUserRecord {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  role: string;
  permissions: EditorialPermission[];
  status: 'active' | 'suspended';
  plan: string;
  createdAt: string;
  lastSignInAt: string;
  isFounder: boolean;
}

export interface UserActivityDetail {
  user: {
    uid: string;
    email: string;
    displayName: string;
    emailVerified: boolean;
    disabled: boolean;
    role: string;
    permissions: EditorialPermission[];
    createdAt: string;
    lastSignInAt: string;
  };
  workspaceCounts: {
    files: number;
    notes: number;
    folders: number;
  };
  manuscripts: Array<{
    id: string;
    trackingId?: string;
    title: string;
    status: string;
    category?: string;
  }>;
  recentLogs: AuditLogEntry[];
}

export interface ManuscriptHistoryItem {
  timestamp: string;
  actorUid: string;
  action: string;
  summary: string;
}

export interface ManuscriptRecord {
  id: string;
  trackingId: string;
  title: string;
  authorUid: string;
  authorName: string;
  authorEmail: string;
  category: string;
  contentType: 'research_paper' | 'legal_article' | 'legal_blog';
  abstract: string;
  bodyText: string;
  status:
    | 'draft'
    | 'submitted'
    | 'under_review'
    | 'revision_required'
    | 'accepted'
    | 'rejected'
    | 'published';
  assignedEditorUid: string;
  assignedEditorName: string;
  reviewNotes: string;
  history: ManuscriptHistoryItem[];
  createdAt: string;
  updatedAt: string;
}

export interface PublicationRecord {
  id: string;
  manuscriptId?: string;
  title: string;
  type: 'research_paper' | 'article' | 'blog';
  category: string;
  authorName: string;
  authorEmail?: string;
  abstract: string;
  bodyText: string;
  featured: boolean;
  status: 'published' | 'unpublished' | 'draft';
  publishedAt: string;
  updatedAt: string;
}

export interface TeamMemberRecord {
  id: string;
  name: string;
  email: string;
  role: 'Managing Editor' | 'Section Editor' | 'Peer Reviewer' | 'Editorial Assistant';
  permissions: EditorialPermission[];
  status: 'pending' | 'active' | 'suspended';
  createdAt: string;
  updatedAt: string;
}

export interface WebsiteAnnouncementItem {
  id: string;
  title: string;
  body: string;
  status: 'published' | 'draft';
  createdAt: string;
}

export interface WebsiteSettingsPayload {
  announcements: WebsiteAnnouncementItem[];
  homepage: {
    heroTitle: string;
    heroSubtitle: string;
    callForPapersActive: boolean;
    callForPapersDeadline: string;
    callForPapersSummary: string;
  };
  publicationInfo: {
    journalName: string;
    abbreviation: string;
    publisher: string;
    founderName: string;
    issnNotice: string;
  };
  submissionGuidelines: string;
  contactInfo: {
    editorialEmail: string;
    founderEmail: string;
    officeAddress: string;
    responseWindow: string;
  };
  settings: {
    allowGuestSubmissions: boolean;
    requireDoubleBlindReview: boolean;
    maintenanceMode: boolean;
  };
}

export interface SecuritySettingsDiagnostics {
  founderEmail: string;
  founderName: string;
  authenticatedUid: string;
  projectId: string;
  tokenFounderClaim: boolean;
  tokenEmailVerified: boolean;
  liveClaims: Record<string, unknown>;
  adminDocExists: boolean;
  iamOperational: boolean;
  iamDiagnostic: string;
  founderBootstrapSecretConfigured: boolean;
}

export function formatFounderApiError(err: unknown): {
  message: string;
  isIamUnavailable: boolean;
} {
  if (err instanceof ApiError) {
    return {
      message: err.message,
      isIamUnavailable: err.status === 503 || err.code === 'ADMIN_IAM_UNAVAILABLE',
    };
  }
  return {
    message: err instanceof Error ? err.message : 'Unable to reach Founder backend API.',
    isIamUnavailable: false,
  };
}

export function formatTimestamp(value: string | undefined | null): string {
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
