import type { EditorialBoardPosition, EditorialPermission } from '../../lib/constants';
import { ApiError } from '../../lib/api';
import type {
  ConfidentialInternalNote,
  CvExperienceEntry,
  CvPublicationEntry,
  CvQualificationEntry,
  EditorialBoardProfile,
  EditorApplicationStatus,
  ReviewHistoryRecord,
} from '../../lib/editorialTypes';

export type FounderTab =
  | 'overview'
  | 'users'
  | 'manuscripts'
  | 'editor_applications'
  | 'publications'
  | 'blogs_news'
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
  totalEditorApplications?: number;
  pendingEditorApplications?: number;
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
  manuscriptId?: string;
  trackingId: string;
  slug?: string;
  certificateVerificationId?: string;
  title: string;
  authorUid: string;
  authorName: string;
  authorEmail: string;
  institution?: string;
  keywords?: string;
  coAuthors?: string;
  category: string;
  contentType: 'research_paper' | 'legal_article' | 'legal_blog';
  abstract: string;
  manuscriptContent?: string;
  wordCount?: number;
  characterCount?: number;
  bodyText: string;
  documentPath?: string;
  documentName?: string;
  documentMimeType?: string;
  documentDownloadURL?: string;
  declarationAccepted?: boolean;
  declarationOfOriginality?: boolean;
  status:
    | 'draft'
    | 'pending_review'
    | 'submitted'
    | 'under_review'
    | 'revision_required'
    | 'editor_recommended'
    | 'accepted'
    | 'rejected'
    | 'published';
  assignedEditorUid: string;
  assignedEditorName: string;
  authorFeedback?: string;
  editorRecommendation?: string;
  reviewNotes: string;
  history: ManuscriptHistoryItem[];
  submittedAt?: string;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  decisionAt?: string | null;
}

export interface ActiveEditorOption {
  id: string;
  uid: string;
  name: string;
  email: string;
  designation: string;
  specialization: string;
  role: string;
  status: string;
  joinedAt: string;
}

export interface EditorApplicationRecord {
  id: string;
  applicationId: string;
  applicantUid: string;
  applicantName: string;
  email: string;
  phone?: string;
  location?: string;
  qualification: string;
  qualifications?: CvQualificationEntry[];
  designation: string;
  institution: string;
  specialization: string;
  researchInterests: string;
  experience: CvExperienceEntry[] | string;
  publishedPapers?: number;
  publications: CvPublicationEntry[] | string;
  achievements?: string;
  orcid: string;
  linkedin: string;
  googleScholar?: string;
  appliedPosition?: EditorialBoardPosition | '';
  photoUrl?: string;
  publicProfileConsent?: boolean;
  photoConsent?: boolean;
  biography?: string;
  cvPath?: string;
  cvFileName?: string;
  cvDownloadURL?: string;
  motivation: string;
  status: EditorApplicationStatus;
  applicantNote?: string;
  additionalInfoResponse?: string;
  assignedRole?: 'editor' | 'managing_editor' | 'reviewer' | '';
  assignedPermissions?: EditorialPermission[];
  submittedAt: string;
  updatedAt: string;
  decisionAt?: string | null;
}

export type { ConfidentialInternalNote, EditorialBoardProfile, ReviewHistoryRecord };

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
