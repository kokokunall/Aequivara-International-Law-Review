import type {
  EditorialBoardPosition,
  EditorialPermission,
  PublicationTier,
  SubmissionStatus,
} from './constants';

export type EditorApplicationStatus =
  | 'draft'
  | 'pending'
  | 'additional_info_required'
  | 'accepted'
  | 'rejected';

export interface CvQualificationEntry {
  degree: string;
  institution: string;
  year: string;
  field: string;
}

export interface CvExperienceEntry {
  organization: string;
  position: string;
  duration: string;
  description: string;
}

export interface CvPublicationEntry {
  title: string;
  journalOrPublisher: string;
  year: string;
  citationOrUrl: string;
}

export interface FirestoreManuscript {
  id: string;
  manuscriptId: string;
  trackingId?: string;
  slug?: string;
  certificateVerificationId?: string;
  authorUid: string;
  authorName: string;
  authorEmail: string;
  authorBio?: string;
  title: string;
  abstract: string;
  keywords: string;
  category: string;
  contentType: 'research_paper' | 'legal_article' | 'legal_blog';
  coAuthors: string;
  institution: string;
  manuscriptContent: string;
  wordCount: number;
  characterCount: number;
  declarationAccepted: boolean;
  declarationOfOriginality: boolean;
  publicationTier?: PublicationTier;
  isDailyNews?: boolean;
  newsDate?: string;
  bodyText?: string;
  documentPath?: string;
  documentName?: string;
  documentMimeType?: string;
  documentDownloadURL?: string;
  status: SubmissionStatus | string;
  assignedEditorUid: string;
  assignedEditorName?: string;
  authorFeedback?: string;
  editorRecommendation?: string;
  generatedPdfUrl?: string;
  generatedPdfHash?: string;
  generatedPdfStatus?: 'ready' | 'error' | 'pending' | '';
  generatedPdfPageCount?: number;
  generatedPdfError?: string;
  generatedPdfUpdatedAt?: string | null;
  submittedAt: string;
  publishedAt?: string | null;
  updatedAt: string;
  decisionAt: string | null;
}

export interface FirestoreEditorApplication {
  id: string;
  applicationId: string;
  applicantUid: string;
  applicantName: string;
  email: string;
  phone: string;
  location: string;
  qualification: string;
  qualifications: CvQualificationEntry[];
  designation: string;
  institution: string;
  specialization: string;
  researchInterests: string;
  experience: CvExperienceEntry[] | string;
  publishedPapers: number;
  publications: CvPublicationEntry[] | string;
  achievements: string;
  orcid: string;
  linkedin: string;
  googleScholar?: string;
  appliedPosition?: EditorialBoardPosition | '';
  photoUrl?: string;
  publicProfileConsent?: boolean;
  photoConsent?: boolean;
  biography: string;
  motivation: string;
  cvPath?: string;
  cvFileName?: string;
  cvDownloadURL?: string;
  status: EditorApplicationStatus;
  applicantNote?: string;
  additionalInfoResponse?: string;
  assignedRole?: 'editor' | 'managing_editor' | 'reviewer' | '';
  assignedPermissions?: EditorialPermission[];
  submittedAt: string;
  updatedAt: string;
  decisionAt: string | null;
}

export interface ReviewHistoryRecord {
  id: string;
  action: string;
  previousStatus: string;
  nextStatus: string;
  actorUid: string;
  actorRole: string;
  actorEmail?: string;
  summary: string;
  authorVisibleNote?: string;
  createdAt: string;
}

export interface ConfidentialInternalNote {
  id: string;
  actorUid: string;
  actorRole: string;
  actorEmail: string;
  note: string;
  createdAt: string;
}

export interface FirestoreEditorProfile {
  uid: string;
  name: string;
  email: string;
  designation: string;
  qualification?: string;
  institution?: string;
  specialization: string;
  role: 'editor' | 'managing_editor' | 'reviewer';
  permissions: EditorialPermission[];
  status: 'active' | 'suspended';
  joinedAt: string;
  updatedAt?: string;
}

export interface FirestoreNotification {
  id: string;
  recipientUid: string;
  title: string;
  message: string;
  type: 'manuscript_decision' | 'editor_application_decision' | 'editorial_assignment' | 'system';
  relatedRecordId: string;
  read: boolean;
  createdAt: string;
}

export type EditorialBoardProfileStatus = 'draft' | 'published' | 'unpublished';

/**
 * Strictly public Editorial Board profile stored in `editorialBoardProfiles/{memberId}`.
 * NEVER contains private fields such as cvPath, cvFileName, cvDownloadURL, email, phone, or internalNotes.
 */
export interface EditorialBoardProfile {
  id: string;
  memberId: string;
  sourceApplicationId?: string;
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
  appointedAt: string;
  updatedAt: string;
}
