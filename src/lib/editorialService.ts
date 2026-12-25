import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { deleteObject, getBlob, getDownloadURL, ref as storageRef, uploadBytesResumable } from 'firebase/storage';
import type { JournalIssue, PaperSummary } from './api';
import {
  computeManuscriptPdfHash,
  generateManuscriptPdfBytes,
} from './academicPdf';
import {
  EDITORIAL_BOARD_POSITIONS,
  type ContentType,
  type EditorialBoardPosition,
  type EditorialPermission,
  type PublicationTier,
} from './constants';

const FOUNDER_EMAIL = 'kunal2005singhh@gmail.com';
const DEFAULT_ROLE_PERMISSIONS: Record<'editor' | 'managing_editor' | 'reviewer', EditorialPermission[]> = {
  managing_editor: [
    'managing_editor',
    'research_paper_editor',
    'legal_article_editor',
    'blog_editor',
    'reviewer',
  ],
  editor: ['research_paper_editor', 'legal_article_editor', 'blog_editor', 'reviewer'],
  reviewer: ['reviewer'],
};
import type {
  ConfidentialInternalNote,
  CvExperienceEntry,
  CvPublicationEntry,
  CvQualificationEntry,
  EditorialBoardProfile,
  EditorialBoardProfileStatus,
  EditorApplicationStatus,
  FirestoreEditorApplication,
  FirestoreEditorProfile,
  FirestoreManuscript,
  FirestoreNotification,
  ReviewHistoryRecord,
} from './editorialTypes';
import {
  buildEditorCvStoragePath,
  buildManuscriptSlug,
  buildManuscriptStoragePath,
  buildPublicEditorialProfileMemberId,
  countManuscriptMetrics,
  findBlockingDuplicateApplication,
  normalizeEditorialBoardPosition,
  sanitizeExperiences,
  sanitizePublications,
  sanitizeQualifications,
  summarizeQualifications,
  toPublicEditorialBoardProfilePayload,
  validateEditorialBoardProfileInput,
  validateEditorCvFile,
  validateManuscriptDocumentFile,
  validateStructuredCvApplicationInput,
  validateTextManuscriptInput,
} from './editorialUtils';
import { buildCertificateVerificationId, buildSeoSlug } from './publishingUtils';
import { auth, db, storage } from './firebase';
import {
  formatWorkspaceFirebaseError,
  logAndFormatFirestoreError,
  OperationType,
} from './firestoreError';

function toIso(val: unknown): string {
  if (!val) return '';
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'string') return val;
  return '';
}

function sortDescByDate<T extends { submittedAt?: string; createdAt?: string; updatedAt?: string }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    const tA = new Date(a.updatedAt || a.submittedAt || a.createdAt || 0).getTime();
    const tB = new Date(b.updatedAt || b.submittedAt || b.createdAt || 0).getTime();
    return tB - tA;
  });
}

function mapManuscriptDoc(id: string, data: DocumentData): FirestoreManuscript {
  const manuscriptContent =
    typeof data.manuscriptContent === 'string' && data.manuscriptContent
      ? data.manuscriptContent
      : typeof data.bodyText === 'string'
        ? data.bodyText
        : '';
  const metrics = countManuscriptMetrics(manuscriptContent);
  const declaration = Boolean(data.declarationAccepted ?? data.declarationOfOriginality);
  const manuscriptId =
    typeof data.manuscriptId === 'string' && data.manuscriptId ? data.manuscriptId : id;
  const title = typeof data.title === 'string' && data.title ? data.title : 'Untitled Manuscript';

  return {
    id,
    manuscriptId,
    trackingId:
      typeof data.trackingId === 'string' && data.trackingId ? data.trackingId : manuscriptId,
    slug:
      typeof data.slug === 'string' && data.slug
        ? data.slug
        : buildManuscriptSlug(title, manuscriptId),
    certificateVerificationId:
      typeof data.certificateVerificationId === 'string' && data.certificateVerificationId
        ? data.certificateVerificationId
        : undefined,
    authorUid: typeof data.authorUid === 'string' ? data.authorUid : '',
    authorName: typeof data.authorName === 'string' ? data.authorName : '',
    authorEmail: typeof data.authorEmail === 'string' ? data.authorEmail : '',
    authorBio: typeof data.authorBio === 'string' ? data.authorBio : '',
    title,
    abstract: typeof data.abstract === 'string' ? data.abstract : '',
    keywords: typeof data.keywords === 'string' ? data.keywords : '',
    category: typeof data.category === 'string' ? data.category : 'Constitutional Law',
    contentType:
      data.contentType === 'legal_article' || data.contentType === 'legal_blog'
        ? data.contentType
        : 'research_paper',
    coAuthors: typeof data.coAuthors === 'string' ? data.coAuthors : '',
    institution: typeof data.institution === 'string' ? data.institution : '',
    manuscriptContent,
    wordCount:
      typeof data.wordCount === 'number' && Number.isFinite(data.wordCount)
        ? data.wordCount
        : metrics.wordCount,
    characterCount:
      typeof data.characterCount === 'number' && Number.isFinite(data.characterCount)
        ? data.characterCount
        : metrics.characterCount,
    declarationAccepted: declaration,
    declarationOfOriginality: declaration,
    publicationTier:
      data.publicationTier === 'paid_visibility' ? 'paid_visibility' : 'free_website',
    isDailyNews: Boolean(data.isDailyNews),
    newsDate: typeof data.newsDate === 'string' ? data.newsDate : '',
    bodyText: typeof data.bodyText === 'string' ? data.bodyText : manuscriptContent,
    documentPath: typeof data.documentPath === 'string' ? data.documentPath : '',
    documentName: typeof data.documentName === 'string' ? data.documentName : '',
    documentMimeType: typeof data.documentMimeType === 'string' ? data.documentMimeType : '',
    documentDownloadURL: typeof data.documentDownloadURL === 'string' ? data.documentDownloadURL : '',
    status: typeof data.status === 'string' ? data.status : 'pending_review',
    assignedEditorUid: typeof data.assignedEditorUid === 'string' ? data.assignedEditorUid : '',
    assignedEditorName: typeof data.assignedEditorName === 'string' ? data.assignedEditorName : '',
    authorFeedback: typeof data.authorFeedback === 'string' ? data.authorFeedback : '',
    editorRecommendation:
      typeof data.editorRecommendation === 'string' ? data.editorRecommendation : '',
    generatedPdfUrl:
      typeof data.generatedPdfUrl === 'string' ? data.generatedPdfUrl : '',
    generatedPdfHash:
      typeof data.generatedPdfHash === 'string' ? data.generatedPdfHash : '',
    generatedPdfStatus:
      data.generatedPdfStatus === 'ready' ||
      data.generatedPdfStatus === 'error' ||
      data.generatedPdfStatus === 'pending'
        ? data.generatedPdfStatus
        : '',
    generatedPdfPageCount:
      typeof data.generatedPdfPageCount === 'number' && Number.isFinite(data.generatedPdfPageCount)
        ? data.generatedPdfPageCount
        : undefined,
    generatedPdfError:
      typeof data.generatedPdfError === 'string' ? data.generatedPdfError : '',
    generatedPdfUpdatedAt: data.generatedPdfUpdatedAt ? toIso(data.generatedPdfUpdatedAt) : null,
    submittedAt: toIso(data.submittedAt || data.createdAt),
    publishedAt: data.publishedAt ? toIso(data.publishedAt) : null,
    updatedAt: toIso(data.updatedAt),
    decisionAt: data.decisionAt ? toIso(data.decisionAt) : null,
  };
}

function mapApplicationDoc(id: string, data: DocumentData): FirestoreEditorApplication {
  const rawStatus = String(data.status || 'pending');
  const status: EditorApplicationStatus =
    rawStatus === 'draft' ||
    rawStatus === 'additional_info_required' ||
    rawStatus === 'accepted' ||
    rawStatus === 'rejected'
      ? rawStatus
      : 'pending';

  const qualifications: CvQualificationEntry[] = Array.isArray(data.qualifications)
    ? data.qualifications.map((q: Record<string, unknown>) => ({
        degree: String(q?.degree || ''),
        institution: String(q?.institution || ''),
        year: String(q?.year || ''),
        field: String(q?.field || ''),
      }))
    : [];

  const experience: CvExperienceEntry[] | string = Array.isArray(data.experience)
    ? data.experience.map((e: Record<string, unknown>) => ({
        organization: String(e?.organization || ''),
        position: String(e?.position || ''),
        duration: String(e?.duration || ''),
        description: String(e?.description || ''),
      }))
    : typeof data.experience === 'string'
      ? data.experience
      : [];

  const publications: CvPublicationEntry[] | string = Array.isArray(data.publications)
    ? data.publications.map((p: Record<string, unknown>) => ({
        title: String(p?.title || ''),
        journalOrPublisher: String(p?.journalOrPublisher || ''),
        year: String(p?.year || ''),
        citationOrUrl: String(p?.citationOrUrl || ''),
      }))
    : typeof data.publications === 'string'
      ? data.publications
      : [];

  return {
    id,
    applicationId:
      typeof data.applicationId === 'string' && data.applicationId ? data.applicationId : id,
    applicantUid: typeof data.applicantUid === 'string' ? data.applicantUid : '',
    applicantName: typeof data.applicantName === 'string' ? data.applicantName : '',
    email: typeof data.email === 'string' ? data.email : '',
    phone: typeof data.phone === 'string' ? data.phone : '',
    location: typeof data.location === 'string' ? data.location : '',
    qualification: typeof data.qualification === 'string' ? data.qualification : '',
    qualifications,
    designation: typeof data.designation === 'string' ? data.designation : '',
    institution: typeof data.institution === 'string' ? data.institution : '',
    specialization: typeof data.specialization === 'string' ? data.specialization : '',
    researchInterests: typeof data.researchInterests === 'string' ? data.researchInterests : '',
    experience,
    publishedPapers:
      typeof data.publishedPapers === 'number' && Number.isFinite(data.publishedPapers)
        ? data.publishedPapers
        : Array.isArray(publications)
          ? publications.length
          : 0,
    publications,
    achievements: typeof data.achievements === 'string' ? data.achievements : '',
    orcid: typeof data.orcid === 'string' ? data.orcid : '',
    linkedin: typeof data.linkedin === 'string' ? data.linkedin : '',
    googleScholar: typeof data.googleScholar === 'string' ? data.googleScholar : '',
    appliedPosition:
      typeof data.appliedPosition === 'string' &&
      (EDITORIAL_BOARD_POSITIONS as readonly string[]).includes(data.appliedPosition)
        ? (data.appliedPosition as EditorialBoardPosition)
        : '',
    photoUrl: typeof data.photoUrl === 'string' ? data.photoUrl : '',
    publicProfileConsent: data.publicProfileConsent === true,
    photoConsent: data.photoConsent === true,
    biography: typeof data.biography === 'string' ? data.biography : '',
    motivation: typeof data.motivation === 'string' ? data.motivation : '',
    cvPath: typeof data.cvPath === 'string' ? data.cvPath : '',
    cvFileName: typeof data.cvFileName === 'string' ? data.cvFileName : '',
    cvDownloadURL: typeof data.cvDownloadURL === 'string' ? data.cvDownloadURL : '',
    status,
    applicantNote: typeof data.applicantNote === 'string' ? data.applicantNote : '',
    additionalInfoResponse:
      typeof data.additionalInfoResponse === 'string' ? data.additionalInfoResponse : '',
    assignedRole:
      data.assignedRole === 'editor' ||
      data.assignedRole === 'managing_editor' ||
      data.assignedRole === 'reviewer'
        ? data.assignedRole
        : '',
    assignedPermissions: Array.isArray(data.assignedPermissions) ? data.assignedPermissions : [],
    submittedAt: toIso(data.submittedAt || data.createdAt),
    updatedAt: toIso(data.updatedAt),
    decisionAt: data.decisionAt ? toIso(data.decisionAt) : null,
  };
}

function mapReviewHistoryDoc(id: string, data: DocumentData): ReviewHistoryRecord {
  return {
    id,
    action: typeof data.action === 'string' ? data.action : '',
    previousStatus: typeof data.previousStatus === 'string' ? data.previousStatus : '',
    nextStatus: typeof data.nextStatus === 'string' ? data.nextStatus : '',
    actorUid: typeof data.actorUid === 'string' ? data.actorUid : '',
    actorRole: typeof data.actorRole === 'string' ? data.actorRole : '',
    actorEmail: typeof data.actorEmail === 'string' ? data.actorEmail : '',
    summary: typeof data.summary === 'string' ? data.summary : '',
    authorVisibleNote: typeof data.authorVisibleNote === 'string' ? data.authorVisibleNote : '',
    createdAt: toIso(data.createdAt || data.timestamp),
  };
}

function mapInternalNoteDoc(id: string, data: DocumentData): ConfidentialInternalNote {
  return {
    id,
    actorUid: typeof data.actorUid === 'string' ? data.actorUid : '',
    actorRole: typeof data.actorRole === 'string' ? data.actorRole : '',
    actorEmail: typeof data.actorEmail === 'string' ? data.actorEmail : '',
    note: typeof data.note === 'string' ? data.note : '',
    createdAt: toIso(data.createdAt),
  };
}

function mapNotificationDoc(id: string, data: DocumentData): FirestoreNotification {
  const rawType = String(data.type || 'system');
  const type: FirestoreNotification['type'] =
    rawType === 'manuscript_decision' ||
    rawType === 'editor_application_decision' ||
    rawType === 'editorial_assignment'
      ? rawType
      : 'system';
  return {
    id,
    recipientUid: typeof data.recipientUid === 'string' ? data.recipientUid : '',
    title: typeof data.title === 'string' ? data.title : '',
    message: typeof data.message === 'string' ? data.message : '',
    type,
    relatedRecordId: typeof data.relatedRecordId === 'string' ? data.relatedRecordId : '',
    read: Boolean(data.read),
    createdAt: toIso(data.createdAt),
  };
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore connection check: client appears offline or project unreachable.');
    }
    return false;
  }
}

export interface UploadedEditorialDocument {
  storagePath: string;
  fileName: string;
  mimeType: string;
  downloadURL: string;
}

export function allocateManuscriptId(): string {
  return doc(collection(db, 'manuscripts')).id;
}

export function allocateEditorApplicationId(): string {
  return doc(collection(db, 'editorApplications')).id;
}

export async function uploadManuscriptDocumentFile(params: {
  uid: string;
  manuscriptId: string;
  file: File;
  onProgress?: (pct: number) => void;
}): Promise<UploadedEditorialDocument> {
  const validation = validateManuscriptDocumentFile(params.file);
  if (!validation.ok) {
    throw new Error(validation.error);
  }
  const storagePath = buildManuscriptStoragePath(
    params.uid,
    params.manuscriptId,
    params.file.name
  );
  const fileRef = storageRef(storage, storagePath);

  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(fileRef, params.file, {
      contentType: validation.mimeType,
    });
    task.on(
      'state_changed',
      (snap) => {
        if (snap.totalBytes > 0 && params.onProgress) {
          params.onProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100));
        }
      },
      (err) => {
        reject(new Error(formatWorkspaceFirebaseError(err, 'uploading manuscript document')));
      },
      async () => {
        try {
          const downloadURL = await getDownloadURL(task.snapshot.ref);
          resolve({
            storagePath,
            fileName: params.file.name.trim().slice(0, 240),
            mimeType: validation.mimeType,
            downloadURL,
          });
        } catch (err) {
          reject(new Error(formatWorkspaceFirebaseError(err, 'retrieving manuscript download URL')));
        }
      }
    );
  });
}

export async function uploadEditorCvFile(params: {
  uid: string;
  applicationId: string;
  file: File;
  onProgress?: (pct: number) => void;
}): Promise<UploadedEditorialDocument> {
  const validation = validateEditorCvFile(params.file);
  if (!validation.ok) {
    throw new Error(validation.error);
  }
  const storagePath = buildEditorCvStoragePath(
    params.uid,
    params.applicationId,
    params.file.name
  );
  const fileRef = storageRef(storage, storagePath);

  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(fileRef, params.file, {
      contentType: validation.mimeType,
    });
    task.on(
      'state_changed',
      (snap) => {
        if (snap.totalBytes > 0 && params.onProgress) {
          params.onProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100));
        }
      },
      (err) => {
        reject(new Error(formatWorkspaceFirebaseError(err, 'uploading editorial board CV')));
      },
      async () => {
        try {
          const downloadURL = await getDownloadURL(task.snapshot.ref);
          resolve({
            storagePath,
            fileName: params.file.name.trim().slice(0, 240),
            mimeType: validation.mimeType,
            downloadURL,
          });
        } catch (err) {
          reject(new Error(formatWorkspaceFirebaseError(err, 'retrieving CV download URL')));
        }
      }
    );
  });
}

// ==========================================
// MANUSCRIPT DRAFTS, DOCUMENT UPLOADS & SUBMISSIONS
// ==========================================
export async function saveManuscriptDraft(params: {
  existingDraftId?: string | null;
  preallocatedId?: string | null;
  authorUid: string;
  authorName: string;
  authorEmail: string;
  authorBio?: string;
  title: string;
  abstract: string;
  keywords: string;
  category: string;
  contentType: ContentType;
  coAuthors: string;
  institution: string;
  publicationTier: PublicationTier;
  isDailyNews?: boolean;
  newsDate?: string;
  manuscriptContent: string;
  declarationAccepted: boolean;
  documentPath?: string;
  documentName?: string;
  documentMimeType?: string;
  documentDownloadURL?: string;
}): Promise<{ manuscriptId: string; wordCount: number; characterCount: number }> {
  const hasDoc = Boolean(params.documentPath && params.documentDownloadURL);
  const validation = validateTextManuscriptInput({
    title: params.title,
    authorName: params.authorName,
    authorEmail: params.authorEmail,
    abstract: params.abstract,
    keywords: params.keywords,
    category: params.category,
    institution: params.institution,
    manuscriptContent: params.manuscriptContent,
    declarationAccepted: params.declarationAccepted,
    hasUploadedDocument: hasDoc,
    isDraft: true,
  });

  if (!validation.ok) {
    throw new Error(validation.error);
  }

  const manuscriptRef = params.existingDraftId
    ? doc(db, 'manuscripts', params.existingDraftId)
    : params.preallocatedId
      ? doc(db, 'manuscripts', params.preallocatedId)
      : doc(collection(db, 'manuscripts'));
  const manuscriptId = manuscriptRef.id;
  const cleanTitle = params.title.trim().slice(0, 300) || 'Untitled Draft';

  const trimmedEmail = params.authorEmail.trim().toLowerCase().slice(0, 254);
  const authFallbackEmail = (auth.currentUser?.email || '').trim().toLowerCase().slice(0, 254);
  const safeDraftEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)
    ? trimmedEmail
    : authFallbackEmail;

  const basePayload = {
    manuscriptId,
    trackingId: manuscriptId,
    slug: buildManuscriptSlug(cleanTitle, manuscriptId),
    authorUid: params.authorUid,
    authorName: params.authorName.trim().slice(0, 120) || 'Author',
    authorEmail: safeDraftEmail,
    authorBio: (params.authorBio || '').trim().slice(0, 2000),
    title: cleanTitle,
    abstract: params.abstract.trim().slice(0, 6000),
    keywords: params.keywords.trim().slice(0, 600),
    category: params.category.trim(),
    contentType: params.contentType,
    coAuthors: params.coAuthors.trim().slice(0, 600),
    institution: params.institution.trim().slice(0, 240),
    manuscriptContent: params.manuscriptContent.slice(0, 180000),
    bodyText: params.manuscriptContent.slice(0, 60000),
    documentPath: (params.documentPath || '').trim().slice(0, 512),
    documentName: (params.documentName || '').trim().slice(0, 240),
    documentMimeType: (params.documentMimeType || '').trim().slice(0, 128),
    documentDownloadURL: (params.documentDownloadURL || '').trim().slice(0, 2048),
    wordCount: validation.wordCount,
    characterCount: validation.characterCount,
    declarationAccepted: Boolean(params.declarationAccepted),
    declarationOfOriginality: Boolean(params.declarationAccepted),
    publicationTier: params.publicationTier,
    isDailyNews: Boolean(params.isDailyNews),
    newsDate: (params.newsDate || '').trim().slice(0, 32),
    status: 'draft',
    assignedEditorUid: '',
    assignedEditorName: '',
    authorFeedback: '',
    updatedAt: serverTimestamp(),
  };

  try {
    if (params.existingDraftId) {
      await updateDoc(manuscriptRef, basePayload);
    } else {
      await setDoc(manuscriptRef, {
        ...basePayload,
        submittedAt: null,
        publishedAt: null,
        createdAt: serverTimestamp(),
        decisionAt: null,
      });
    }
    return {
      manuscriptId,
      wordCount: validation.wordCount,
      characterCount: validation.characterCount,
    };
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      params.existingDraftId ? OperationType.UPDATE : OperationType.CREATE,
      `manuscripts/${manuscriptId}`,
      'saving manuscript draft'
    );
  }
}

export async function deleteAuthorManuscriptDraft(params: {
  manuscriptId: string;
  documentPath?: string;
}): Promise<void> {
  const cleanId = params.manuscriptId.trim();
  if (!cleanId) {
    throw new Error('Missing draft ID.');
  }

  try {
    await deleteDoc(doc(db, 'manuscripts', cleanId));
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      OperationType.DELETE,
      `manuscripts/${cleanId}`,
      'deleting manuscript draft'
    );
  }

  const cleanDocPath = (params.documentPath || '').trim();
  if (cleanDocPath) {
    try {
      await deleteObject(storageRef(storage, cleanDocPath));
    } catch {
      // Best-effort cleanup of optional draft attachment after the Firestore draft record is removed.
    }
  }
}

export async function submitAuthorManuscript(params: {
  existingDraftId?: string | null;
  preallocatedId?: string | null;
  authorUid: string;
  authorName: string;
  authorEmail: string;
  authorBio?: string;
  title: string;
  abstract: string;
  keywords: string;
  category: string;
  contentType: ContentType;
  coAuthors: string;
  institution: string;
  publicationTier: PublicationTier;
  isDailyNews?: boolean;
  newsDate?: string;
  manuscriptContent: string;
  declarationAccepted: boolean;
  documentPath?: string;
  documentName?: string;
  documentMimeType?: string;
  documentDownloadURL?: string;
}): Promise<{ manuscriptId: string; wordCount: number }> {
  const hasUploadedDocument = Boolean(
    params.documentPath?.trim() && params.documentDownloadURL?.trim()
  );
  const validation = validateTextManuscriptInput({
    title: params.title,
    authorName: params.authorName,
    authorEmail: params.authorEmail,
    abstract: params.abstract,
    keywords: params.keywords,
    category: params.category,
    institution: params.institution,
    manuscriptContent: params.manuscriptContent,
    declarationAccepted: params.declarationAccepted,
    hasUploadedDocument,
    isDraft: false,
  });

  if (!validation.ok) {
    throw new Error(validation.error);
  }

  const manuscriptRef = params.existingDraftId
    ? doc(db, 'manuscripts', params.existingDraftId)
    : params.preallocatedId
      ? doc(db, 'manuscripts', params.preallocatedId)
      : doc(collection(db, 'manuscripts'));
  const manuscriptId = manuscriptRef.id;
  const cleanTitle = params.title.trim().slice(0, 300);

  const cleanPayload = {
    manuscriptId,
    trackingId: manuscriptId,
    slug: buildManuscriptSlug(cleanTitle, manuscriptId),
    authorUid: params.authorUid,
    authorName: params.authorName.trim().slice(0, 120),
    authorEmail: params.authorEmail.trim().toLowerCase().slice(0, 254),
    authorBio: (params.authorBio || '').trim().slice(0, 2000),
    title: cleanTitle,
    abstract: params.abstract.trim().slice(0, 6000),
    keywords: params.keywords.trim().slice(0, 600),
    category: params.category.trim(),
    contentType: params.contentType,
    coAuthors: params.coAuthors.trim().slice(0, 600),
    institution: params.institution.trim().slice(0, 240),
    manuscriptContent: params.manuscriptContent.trim().slice(0, 180000),
    bodyText: params.manuscriptContent.trim().slice(0, 60000),
    documentPath: (params.documentPath || '').trim().slice(0, 512),
    documentName: (params.documentName || '').trim().slice(0, 240),
    documentMimeType: (params.documentMimeType || '').trim().slice(0, 128),
    documentDownloadURL: (params.documentDownloadURL || '').trim().slice(0, 2048),
    wordCount: validation.wordCount,
    characterCount: validation.characterCount,
    declarationAccepted: true,
    declarationOfOriginality: true,
    publicationTier: params.publicationTier,
    isDailyNews: Boolean(params.isDailyNews),
    newsDate: (params.newsDate || '').trim().slice(0, 32),
    status: 'pending_review',
    assignedEditorUid: '',
    assignedEditorName: '',
    authorFeedback: '',
    submittedAt: serverTimestamp(),
    publishedAt: null,
    updatedAt: serverTimestamp(),
    decisionAt: null,
  };

  try {
    if (params.existingDraftId) {
      await updateDoc(manuscriptRef, cleanPayload);
    } else {
      await setDoc(manuscriptRef, {
        ...cleanPayload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      params.existingDraftId ? OperationType.UPDATE : OperationType.CREATE,
      `manuscripts/${manuscriptId}`,
      'saving manuscript submission'
    );
  }

  const summaryParts = [];
  if (hasUploadedDocument && params.documentName) {
    summaryParts.push(`Document: ${params.documentName.trim()}`);
  }
  if (validation.wordCount > 0) {
    summaryParts.push(`${validation.wordCount} words`);
  }

  try {
    await addDoc(collection(db, 'manuscripts', manuscriptId, 'reviewHistory'), {
      action: 'submitted',
      previousStatus: params.existingDraftId ? 'draft' : 'none',
      nextStatus: 'pending_review',
      actorUid: params.authorUid,
      actorRole: 'author',
      actorEmail: params.authorEmail.trim().toLowerCase().slice(0, 254),
      summary: `Manuscript submitted (${summaryParts.join(', ') || 'full submission'}) with Declaration of Originality confirmed.`,
      authorVisibleNote: '',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      OperationType.CREATE,
      `manuscripts/${manuscriptId}/reviewHistory`,
      'recording manuscript submission history'
    );
  }

  return { manuscriptId, wordCount: validation.wordCount };
}

export async function submitAuthorManuscriptRevision(params: {
  authorUid: string;
  authorEmail: string;
  manuscriptId: string;
  abstract: string;
  manuscriptContent: string;
  authorResponseNote: string;
  documentPath?: string;
  documentName?: string;
  documentMimeType?: string;
  documentDownloadURL?: string;
  existingDocumentDownloadURL?: string;
}): Promise<void> {
  const cleanAbstract = params.abstract.trim();
  const cleanContent = params.manuscriptContent.trim();
  const metrics = countManuscriptMetrics(cleanContent);
  const hasDocument = Boolean(
    (params.documentPath && params.documentDownloadURL) || params.existingDocumentDownloadURL
  );

  if (cleanAbstract.length < 20) {
    throw new Error('Updated abstract must be at least 20 characters long.');
  }
  if (!hasDocument && metrics.characterCount < 100) {
    throw new Error(
      'Upload a revised PDF/DOC/DOCX file or enter at least 100 characters in the manuscript editor.'
    );
  }

  const manuscriptRef = doc(db, 'manuscripts', params.manuscriptId);
  const patch: Record<string, unknown> = {
    abstract: cleanAbstract.slice(0, 6000),
    manuscriptContent: cleanContent.slice(0, 180000),
    bodyText: cleanContent.slice(0, 60000),
    wordCount: metrics.wordCount,
    characterCount: metrics.characterCount,
    status: 'pending_review',
    updatedAt: serverTimestamp(),
  };

  if (params.documentPath && params.documentDownloadURL) {
    patch.documentPath = params.documentPath.trim().slice(0, 512);
    patch.documentName = (params.documentName || '').trim().slice(0, 240);
    patch.documentMimeType = (params.documentMimeType || '').trim().slice(0, 128);
    patch.documentDownloadURL = params.documentDownloadURL.trim().slice(0, 2048);
  }

  try {
    await updateDoc(manuscriptRef, patch);

    const detail = params.documentName
      ? `revised file (${params.documentName.trim()})`
      : `revised text (${metrics.wordCount} words)`;

    await addDoc(collection(db, 'manuscripts', params.manuscriptId, 'reviewHistory'), {
      action: 'revision_resubmitted',
      previousStatus: 'revision_required',
      nextStatus: 'pending_review',
      actorUid: params.authorUid,
      actorRole: 'author',
      actorEmail: params.authorEmail.trim().toLowerCase(),
      summary: `Author submitted ${detail} for re-evaluation.`,
      authorVisibleNote: params.authorResponseNote.trim().slice(0, 1000),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      OperationType.UPDATE,
      `manuscripts/${params.manuscriptId}`,
      'resubmitting manuscript revision'
    );
  }
}

export function subscribeAuthorManuscripts(
  authorUid: string,
  onData: (items: FirestoreManuscript[]) => void,
  onError: (msg: string) => void
): () => void {
  const q = query(collection(db, 'manuscripts'), where('authorUid', '==', authorUid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const mapped = snap.docs.map((d) => mapManuscriptDoc(d.id, d.data()));
      onData(sortDescByDate(mapped));
    },
    (err) => {
      const formatted = logAndFormatFirestoreError(
        err,
        OperationType.LIST,
        'manuscripts',
        'loading submitted manuscripts'
      );
      onError(formatted.message);
    }
  );
}

export function mapPublishedManuscriptToPaperSummary(
  ms: FirestoreManuscript,
  fallbackIssue?: JournalIssue | null,
  numericId = -1
): PaperSummary {
  const coAuthors = ms.coAuthors
    ? ms.coAuthors
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean)
    : [];
  const publishedAt = ms.publishedAt || ms.decisionAt || ms.updatedAt || ms.submittedAt || null;
  const trackingId = ms.trackingId || ms.manuscriptId || ms.id;
  const slug = ms.slug || buildManuscriptSlug(ms.title, trackingId);
  const certificateVerificationId =
    ms.certificateVerificationId || buildCertificateVerificationId(trackingId);

  return {
    id: numericId,
    tracking_id: trackingId,
    slug,
    certificate_verification_id: certificateVerificationId,
    author_name: ms.authorName || 'Author',
    author_affiliation: ms.institution || '',
    author_bio: ms.authorBio || '',
    co_authors: coAuthors,
    content_type: ms.contentType || 'research_paper',
    category: ms.category || 'Constitutional Law',
    title: ms.title,
    abstract: ms.abstract,
    keywords: ms.keywords,
    body_text: ms.manuscriptContent || ms.bodyText || '',
    file_id: null,
    file_name: ms.documentName || '',
    document_download_url: ms.documentDownloadURL || '',
    generated_pdf_url: ms.generatedPdfUrl || '',
    generated_pdf_hash: ms.generatedPdfHash || '',
    generated_pdf_status: ms.generatedPdfStatus || '',
    generated_pdf_page_count: ms.generatedPdfPageCount,
    generated_pdf_error: ms.generatedPdfError || '',
    source: 'firestore',
    publication_tier: ms.publicationTier || 'free_website',
    payment_status: 'not_applicable',
    is_daily_news: ms.isDailyNews ? 1 : 0,
    news_date: ms.newsDate || '',
    issue_id: fallbackIssue?.id ?? 1,
    published_at: publishedAt,
    volume: fallbackIssue?.volume ?? 1,
    issue_number: fallbackIssue?.issue_number ?? 1,
    issue_title: fallbackIssue?.title,
    season_year: fallbackIssue?.season_year,
  };
}

export function subscribePublishedManuscripts(
  onData: (items: FirestoreManuscript[]) => void,
  onError?: (msg: string) => void
): () => void {
  const q = query(collection(db, 'manuscripts'), where('status', '==', 'published'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const mapped = snap.docs
        .map((d) => mapManuscriptDoc(d.id, d.data()))
        .sort((a, b) => {
          const tA = new Date(
            a.publishedAt || a.decisionAt || a.updatedAt || a.submittedAt || 0
          ).getTime();
          const tB = new Date(
            b.publishedAt || b.decisionAt || b.updatedAt || b.submittedAt || 0
          ).getTime();
          return tB - tA;
        });
      onData(mapped);
    },
    (err) => {
      const formatted = logAndFormatFirestoreError(
        err,
        OperationType.LIST,
        'manuscripts',
        'loading published manuscripts'
      );
      onError?.(formatted.message);
    }
  );
}

/**
 * Checks published manuscripts and published articles for slug collisions and appends
 * -2, -3, ... so every published research paper receives a unique permanent SEO URL.
 */
async function ensureUniquePublishedManuscriptSlug(
  title: string,
  excludeId: string
): Promise<string> {
  const base = buildSeoSlug(title, 'research-paper');
  const isTaken = async (candidate: string): Promise<boolean> => {
    for (const colName of ['manuscripts', 'articles'] as const) {
      try {
        const q = query(
          collection(db, colName),
          where('status', '==', 'published'),
          where('slug', '==', candidate),
          limit(5)
        );
        const snap = await getDocs(q);
        if (
          snap.docs.some((d) => {
            const data = d.data();
            return d.id !== excludeId && data.manuscriptId !== excludeId;
          })
        ) {
          return true;
        }
      } catch {
        // Continue cleanly if a query cannot run
      }
    }
    return false;
  };

  if (!(await isTaken(base))) return base;

  for (let i = 2; i <= 25; i += 1) {
    const suffix = `-${i}`;
    const attempt = `${base.slice(0, Math.max(1, 130 - suffix.length)).replace(/-+$/g, '')}${suffix}`;
    if (!(await isTaken(attempt))) return attempt;
  }

  return buildManuscriptSlug(title, excludeId);
}

export async function fetchPublishedManuscriptBySlugOrId(
  slugOrId: string
): Promise<FirestoreManuscript | null> {
  const target = slugOrId.trim();
  if (!target) return null;
  try {
    // 1) Fast indexed slug query strictly scoped to status == 'published'
    const slugQuery = query(
      collection(db, 'manuscripts'),
      where('status', '==', 'published'),
      where('slug', '==', target),
      limit(1)
    );
    const slugSnap = await getDocs(slugQuery);
    if (!slugSnap.empty) {
      return mapManuscriptDoc(slugSnap.docs[0].id, slugSnap.docs[0].data());
    }

    // 2) Fallback by direct document ID only when target resembles an AILR manuscript ID
    // (avoids Firestore permission-denied console errors on nonexistent or draft SEO slugs)
    if (/^AILR-/i.test(target)) {
      try {
        const directSnap = await getDoc(doc(db, 'manuscripts', target));
        if (directSnap.exists() && directSnap.data().status === 'published') {
          return mapManuscriptDoc(directSnap.id, directSnap.data());
        }
      } catch {
        // Ignore permission-denied on missing/unpublished IDs
      }
    }

    // 3) Fallback scan across published records for trackingId/manuscriptId matches
    const q = query(collection(db, 'manuscripts'), where('status', '==', 'published'), limit(100));
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      const mapped = mapManuscriptDoc(d.id, d.data());
      if (
        mapped.slug === target ||
        mapped.manuscriptId === target ||
        mapped.trackingId === target ||
        mapped.id === target
      ) {
        return mapped;
      }
    }
    return null;
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      OperationType.LIST,
      `manuscripts/${target}`,
      'loading published manuscript'
    );
  }
}

export async function fetchFounderManuscriptsViaFirestore(): Promise<FirestoreManuscript[]> {
  try {
    const snap = await getDocs(query(collection(db, 'manuscripts'), limit(250)));
    return sortDescByDate(snap.docs.map((d) => mapManuscriptDoc(d.id, d.data())));
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      OperationType.LIST,
      'manuscripts',
      'loading founder manuscripts'
    );
  }
}

export async function updateFounderManuscriptViaFirestore(params: {
  manuscriptId: string;
  title: string;
  action: 'review' | 'assign_editor' | 'request_revision' | 'accept' | 'reject' | 'publish' | 'unpublish' | 'add_note';
  assignedEditorUid?: string;
  assignedEditorName?: string;
  authorFeedback?: string;
  internalNote?: string;
  actorUid: string;
  actorEmail: string;
}): Promise<{ status: string; slug?: string; certificateVerificationId?: string }> {
  const statusMap: Record<string, string | null> = {
    review: 'under_review',
    assign_editor: 'under_review',
    request_revision: 'revision_required',
    accept: 'accepted',
    reject: 'rejected',
    publish: 'published',
    unpublish: 'accepted',
    add_note: null,
  };

  const msRef = doc(db, 'manuscripts', params.manuscriptId);
  try {
    const existing = await getDoc(msRef);
    const prevData = existing.exists() ? existing.data() : {};
    const prevStatus = String(prevData.status || 'pending_review');
    const nextStatus = statusMap[params.action] || prevStatus;

    const patch: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (params.action !== 'add_note') {
      patch.status = nextStatus;
    }
    if (params.authorFeedback !== undefined) {
      patch.authorFeedback = params.authorFeedback.trim().slice(0, 3000);
    }
    if (params.assignedEditorUid !== undefined) {
      patch.assignedEditorUid = params.assignedEditorUid;
    }
    if (params.assignedEditorName !== undefined) {
      patch.assignedEditorName = params.assignedEditorName;
    }
    if (['accept', 'reject', 'publish', 'request_revision'].includes(params.action)) {
      patch.decisionAt = serverTimestamp();
    }
    let generatedPdfMeta: {
      generatedPdfUrl: string;
      generatedPdfHash: string;
      generatedPdfStatus: 'ready' | 'error' | 'pending';
      generatedPdfPageCount: number;
      generatedPdfError: string;
    } | null = null;

    let resolvedSlugForReturn: string | undefined =
      typeof prevData.slug === 'string' && prevData.slug ? prevData.slug : undefined;
    let resolvedCertIdForReturn: string | undefined =
      typeof prevData.certificateVerificationId === 'string' && prevData.certificateVerificationId
        ? prevData.certificateVerificationId
        : undefined;

    if (params.action === 'publish') {
      const wasEverPublished = Boolean(prevData.publishedAt);
      const existingSlug = typeof prevData.slug === 'string' ? prevData.slug.trim() : '';
      // Preserve the exact permanent URL if this manuscript was already published before;
      // otherwise generate a clean unique SEO slug from the title on first publication.
      const resolvedSlug =
        wasEverPublished && existingSlug
          ? existingSlug
          : await ensureUniquePublishedManuscriptSlug(
              String(prevData.title || params.title || 'research-paper'),
              params.manuscriptId
            );
      const trackingIdForCert = String(prevData.trackingId || prevData.manuscriptId || params.manuscriptId);
      const certificateVerificationId =
        typeof prevData.certificateVerificationId === 'string' && prevData.certificateVerificationId
          ? prevData.certificateVerificationId
          : buildCertificateVerificationId(trackingIdForCert);

      resolvedSlugForReturn = resolvedSlug;
      resolvedCertIdForReturn = certificateVerificationId;

      if (!wasEverPublished) {
        patch.publishedAt = serverTimestamp();
      }
      patch.slug = resolvedSlug;
      patch.certificateVerificationId = certificateVerificationId;

      const writtenContent = String(prevData.manuscriptContent || prevData.bodyText || '').trim();
      if (writtenContent) {
        const coAuthors =
          typeof prevData.coAuthors === 'string' && prevData.coAuthors.trim()
            ? prevData.coAuthors.split(',').map((c) => c.trim()).filter(Boolean)
            : [];
        const ct: ContentType =
          prevData.contentType === 'legal_article' || prevData.contentType === 'legal_blog'
            ? prevData.contentType
            : 'research_paper';
        const pdfInput = {
          manuscriptId: params.manuscriptId,
          trackingId: String(prevData.trackingId || params.manuscriptId),
          slug: resolvedSlug,
          title: String(prevData.title || params.title || 'Published Manuscript'),
          authorName: String(prevData.authorName || 'Author'),
          authorAffiliation: String(prevData.institution || ''),
          authorBio: String(prevData.authorBio || ''),
          coAuthors,
          contentType: ct,
          category: String(prevData.category || 'Constitutional Law'),
          abstract: String(prevData.abstract || ''),
          keywords: String(prevData.keywords || ''),
          manuscriptContent: writtenContent,
          publishedAt: new Date().toISOString(),
          publicationTier:
            prevData.publicationTier === 'paid_visibility' ? 'paid_visibility' : 'free_website',
        };
        try {
          // Verify client-side PDF generation succeeds immediately before marking ready
          const localGenerated = await generateManuscriptPdfBytes(pdfInput);
          const expectedHash = computeManuscriptPdfHash(pdfInput);
          let persistedUrl = '';
          let persistedPageCount = localGenerated.pageCount;

          const idToken = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => null) : null;
          if (idToken) {
            const resp = await fetch(
              `/api/founder/manuscripts/${encodeURIComponent(params.manuscriptId)}/generated-pdf`,
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${idToken}`,
                },
                body: JSON.stringify(pdfInput),
              }
            ).catch(() => null);
            if (resp && resp.ok) {
              const data = (await resp.json()) as { pdfUrl?: string; pageCount?: number };
              if (data.pdfUrl) persistedUrl = data.pdfUrl;
              if (typeof data.pageCount === 'number') persistedPageCount = data.pageCount;
            }
          }

          generatedPdfMeta = {
            generatedPdfUrl: persistedUrl,
            generatedPdfHash: expectedHash,
            generatedPdfStatus: 'ready',
            generatedPdfPageCount: persistedPageCount,
            generatedPdfError: '',
          };
        } catch (pdfErr) {
          generatedPdfMeta = {
            generatedPdfUrl: '',
            generatedPdfHash: '',
            generatedPdfStatus: 'error',
            generatedPdfPageCount: 0,
            generatedPdfError:
              pdfErr instanceof Error
                ? pdfErr.message.slice(0, 400)
                : 'Automatic PDF generation failed.',
          };
        }
        Object.assign(patch, {
          ...generatedPdfMeta,
          generatedPdfUpdatedAt: serverTimestamp(),
        });
      }
    }

    await updateDoc(msRef, patch);

    if (params.action === 'publish') {
      const manuscriptContent = String(prevData.manuscriptContent || prevData.bodyText || '');
      await setDoc(
        doc(db, 'articles', params.manuscriptId),
        {
          manuscriptId: params.manuscriptId,
          trackingId: String(prevData.trackingId || params.manuscriptId),
          slug: String(patch.slug || prevData.slug || buildManuscriptSlug(params.title, params.manuscriptId)),
          certificateVerificationId: resolvedCertIdForReturn || '',
          title: String(prevData.title || params.title || 'Published Manuscript'),
          type:
            prevData.contentType === 'legal_blog'
              ? 'blog'
              : prevData.contentType === 'legal_article'
                ? 'article'
                : 'research_paper',
          category: String(prevData.category || 'Constitutional Law'),
          authorName: String(prevData.authorName || 'Author'),
          authorEmail: String(prevData.authorEmail || ''),
          coAuthors: String(prevData.coAuthors || ''),
          institution: String(prevData.institution || ''),
          abstract: String(prevData.abstract || ''),
          keywords: String(prevData.keywords || ''),
          bodyText: manuscriptContent.slice(0, 60000),
          manuscriptContent: manuscriptContent.slice(0, 180000),
          documentPath: String(prevData.documentPath || ''),
          documentName: String(prevData.documentName || ''),
          documentMimeType: String(prevData.documentMimeType || ''),
          documentDownloadURL: String(prevData.documentDownloadURL || ''),
          ...(generatedPdfMeta
            ? {
                ...generatedPdfMeta,
                generatedPdfUpdatedAt: serverTimestamp(),
              }
            : {}),
          featured: Boolean(prevData.publicationTier === 'paid_visibility'),
          status: 'published',
          ...(!prevData.publishedAt ? { publishedAt: serverTimestamp() } : {}),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } else if (params.action === 'unpublish') {
      await setDoc(
        doc(db, 'articles', params.manuscriptId),
        {
          status: 'unpublished',
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }

    if (params.internalNote && params.internalNote.trim()) {
      await addDoc(collection(db, 'manuscripts', params.manuscriptId, 'internalNotes'), {
        actorUid: params.actorUid,
        actorRole: 'founder',
        actorEmail: params.actorEmail,
        note: params.internalNote.trim().slice(0, 4000),
        createdAt: serverTimestamp(),
      });
    }

    await addDoc(collection(db, 'manuscripts', params.manuscriptId, 'reviewHistory'), {
      action: params.action,
      previousStatus: prevStatus,
      nextStatus,
      actorUid: params.actorUid,
      actorRole: 'founder',
      actorEmail: params.actorEmail,
      summary: `Founder updated status to ${nextStatus.replace(/_/g, ' ')}.`,
      authorVisibleNote:
        params.action === 'add_note' ? '' : (params.authorFeedback || '').trim().slice(0, 1000),
      createdAt: serverTimestamp(),
    });

    const authorUid = String(prevData.authorUid || '');
    if (
      authorUid &&
      ['request_revision', 'accept', 'reject', 'publish'].includes(params.action)
    ) {
      const notifTitles: Record<string, string> = {
        request_revision: 'Manuscript Revisions Requested',
        accept: 'Manuscript Accepted by Editorial Board',
        reject: 'Editorial Decision on Manuscript',
        publish: 'Manuscript Published in Aequivara International Law Review',
      };
      await addDoc(collection(db, 'notifications'), {
        recipientUid: authorUid,
        title: notifTitles[params.action] || 'Manuscript Status Updated',
        message: `${String(prevData.title || params.title)}: Status updated to ${nextStatus.replace(/_/g, ' ')}.${
          params.authorFeedback?.trim() ? ` Note: ${params.authorFeedback.trim().slice(0, 240)}` : ''
        }`,
        type: 'manuscript_decision',
        relatedRecordId: params.manuscriptId,
        read: false,
        createdAt: serverTimestamp(),
      });
    }
    if (params.action === 'assign_editor' && params.assignedEditorUid) {
      await addDoc(collection(db, 'notifications'), {
        recipientUid: params.assignedEditorUid,
        title: 'New Manuscript Assigned for Review',
        message: `You have been assigned to review "${String(prevData.title || params.title)}".`,
        type: 'editorial_assignment',
        relatedRecordId: params.manuscriptId,
        read: false,
        createdAt: serverTimestamp(),
      });
    }

    return {
      status: nextStatus,
      slug: resolvedSlugForReturn,
      certificateVerificationId: resolvedCertIdForReturn,
    };
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      OperationType.UPDATE,
      `manuscripts/${params.manuscriptId}`,
      'updating manuscript decision'
    );
  }
}

export function subscribeAssignedManuscripts(
  editorUid: string,
  onData: (items: FirestoreManuscript[]) => void,
  onError: (msg: string) => void
): () => void {
  const q = query(
    collection(db, 'manuscripts'),
    where('assignedEditorUid', '==', editorUid),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const mapped = snap.docs.map((d) => mapManuscriptDoc(d.id, d.data()));
      onData(sortDescByDate(mapped));
    },
    (err) => {
      onError(formatWorkspaceFirebaseError(err, 'loading assigned manuscripts'));
    }
  );
}

export async function fetchManuscriptReviewHistory(
  manuscriptId: string
): Promise<ReviewHistoryRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'manuscripts', manuscriptId, 'reviewHistory'), limit(50))
    );
    const items = snap.docs.map((d) => mapReviewHistoryDoc(d.id, d.data()));
    return sortDescByDate(items);
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'loading manuscript review history'));
  }
}

export async function fetchManuscriptInternalNotes(
  manuscriptId: string
): Promise<ConfidentialInternalNote[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'manuscripts', manuscriptId, 'internalNotes'), limit(50))
    );
    const items = snap.docs.map((d) => mapInternalNoteDoc(d.id, d.data()));
    return sortDescByDate(items);
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'loading confidential review notes'));
  }
}

// ==========================================
// EDITOR APPLICATION, CV UPLOAD & STRUCTURED CV BUILDER
// ==========================================
export async function saveEditorApplicationDraft(params: {
  existingDraftId?: string | null;
  preallocatedId?: string | null;
  applicantUid: string;
  applicantName: string;
  email: string;
  phone: string;
  location: string;
  qualifications: CvQualificationEntry[];
  designation: string;
  institution: string;
  specialization: string;
  researchInterests: string;
  experience: CvExperienceEntry[];
  publishedPapers: number;
  publications: CvPublicationEntry[];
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
}): Promise<{ applicationId: string }> {
  const cleanQuals = sanitizeQualifications(params.qualifications);
  const cleanExp = sanitizeExperiences(params.experience);
  const cleanPubs = sanitizePublications(params.publications);
  const hasUploadedCv = Boolean(params.cvPath?.trim() && params.cvDownloadURL?.trim());

  const validation = validateStructuredCvApplicationInput({
    applicantName: params.applicantName,
    email: params.email,
    phone: params.phone,
    location: params.location,
    qualifications: cleanQuals,
    institution: params.institution,
    designation: params.designation,
    specialization: params.specialization,
    experience: cleanExp,
    researchInterests: params.researchInterests,
    publishedPapers: params.publishedPapers,
    publications: cleanPubs,
    achievements: params.achievements,
    orcid: params.orcid,
    linkedin: params.linkedin,
    googleScholar: params.googleScholar,
    photoUrl: params.photoUrl,
    appliedPosition: params.appliedPosition,
    biography: params.biography,
    motivation: params.motivation,
    hasUploadedCv,
    isDraft: true,
  });

  if (!validation.ok) {
    throw new Error(validation.error);
  }

  const appRef = params.existingDraftId
    ? doc(db, 'editorApplications', params.existingDraftId)
    : params.preallocatedId
      ? doc(db, 'editorApplications', params.preallocatedId)
      : doc(collection(db, 'editorApplications'));
  const applicationId = appRef.id;

  const payload = {
    applicationId,
    applicantUid: params.applicantUid,
    applicantName: params.applicantName.trim().slice(0, 120),
    email: params.email.trim().toLowerCase().slice(0, 254),
    phone: params.phone.trim().slice(0, 40),
    location: params.location.trim().slice(0, 160),
    qualification: summarizeQualifications(cleanQuals),
    qualifications: cleanQuals,
    designation: params.designation.trim().slice(0, 160),
    institution: params.institution.trim().slice(0, 240),
    specialization: params.specialization.trim().slice(0, 400),
    researchInterests: params.researchInterests.trim().slice(0, 800),
    experience: cleanExp,
    publishedPapers: Math.max(0, Math.round(params.publishedPapers || cleanPubs.length)),
    publications: cleanPubs,
    achievements: params.achievements.trim().slice(0, 2000),
    orcid: params.orcid.trim().slice(0, 120),
    linkedin: params.linkedin.trim().slice(0, 300),
    googleScholar: (params.googleScholar || '').trim().slice(0, 400),
    appliedPosition: (params.appliedPosition || '').trim().slice(0, 80),
    photoUrl: (params.photoUrl || '').trim().slice(0, 1000),
    publicProfileConsent: params.publicProfileConsent === true,
    photoConsent: params.photoConsent === true && params.publicProfileConsent === true,
    biography: params.biography.trim().slice(0, 2500),
    motivation: params.motivation.trim().slice(0, 3000),
    cvPath: (params.cvPath || '').trim().slice(0, 512),
    cvFileName: (params.cvFileName || '').trim().slice(0, 240),
    cvDownloadURL: (params.cvDownloadURL || '').trim().slice(0, 2048),
    status: 'draft',
    applicantNote: '',
    additionalInfoResponse: '',
    updatedAt: serverTimestamp(),
  };

  try {
    if (params.existingDraftId) {
      await updateDoc(appRef, payload);
    } else {
      await setDoc(appRef, {
        ...payload,
        submittedAt: null,
        createdAt: serverTimestamp(),
        decisionAt: null,
      });
    }
    return { applicationId };
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'saving editorial application draft'));
  }
}

export async function submitEditorApplication(params: {
  existingDraftId?: string | null;
  preallocatedId?: string | null;
  applicantUid: string;
  applicantName: string;
  email: string;
  phone: string;
  location: string;
  qualifications: CvQualificationEntry[];
  designation: string;
  institution: string;
  specialization: string;
  researchInterests: string;
  experience: CvExperienceEntry[];
  publishedPapers: number;
  publications: CvPublicationEntry[];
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
}): Promise<{ applicationId: string }> {
  const cleanQuals = sanitizeQualifications(params.qualifications);
  const cleanExp = sanitizeExperiences(params.experience);
  const cleanPubs = sanitizePublications(params.publications);
  const hasUploadedCv = Boolean(params.cvPath?.trim() && params.cvDownloadURL?.trim());

  const validation = validateStructuredCvApplicationInput({
    applicantName: params.applicantName,
    email: params.email,
    phone: params.phone,
    location: params.location,
    qualifications: cleanQuals,
    institution: params.institution,
    designation: params.designation,
    specialization: params.specialization,
    experience: cleanExp,
    researchInterests: params.researchInterests,
    publishedPapers: params.publishedPapers,
    publications: cleanPubs,
    achievements: params.achievements,
    orcid: params.orcid,
    linkedin: params.linkedin,
    googleScholar: params.googleScholar,
    photoUrl: params.photoUrl,
    appliedPosition: params.appliedPosition,
    biography: params.biography,
    motivation: params.motivation,
    hasUploadedCv,
    isDraft: false,
  });

  if (!validation.ok) {
    throw new Error(validation.error);
  }

  // Prevent accidental duplicate active applications for the same user/email
  try {
    const existingSnap = await getDocs(
      query(
        collection(db, 'editorApplications'),
        where('applicantUid', '==', params.applicantUid),
        limit(25)
      )
    );
    const existingApps = existingSnap.docs
      .filter((d) => d.id !== params.existingDraftId)
      .map((d) => mapApplicationDoc(d.id, d.data()));
    const blockingId = findBlockingDuplicateApplication(existingApps, params.email);
    if (blockingId) {
      throw new Error(
        `An active or approved editorial application (${blockingId}) already exists for this email address.`
      );
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('already exists')) {
      throw err;
    }
    throw new Error(formatWorkspaceFirebaseError(err, 'verifying existing editorial applications'));
  }

  const appRef = params.existingDraftId
    ? doc(db, 'editorApplications', params.existingDraftId)
    : params.preallocatedId
      ? doc(db, 'editorApplications', params.preallocatedId)
      : doc(collection(db, 'editorApplications'));
  const applicationId = appRef.id;

  const payload = {
    applicationId,
    applicantUid: params.applicantUid,
    applicantName: params.applicantName.trim().slice(0, 120),
    email: params.email.trim().toLowerCase().slice(0, 254),
    phone: params.phone.trim().slice(0, 40),
    location: params.location.trim().slice(0, 160),
    qualification: summarizeQualifications(cleanQuals),
    qualifications: cleanQuals,
    designation: params.designation.trim().slice(0, 160),
    institution: params.institution.trim().slice(0, 240),
    specialization: params.specialization.trim().slice(0, 400),
    researchInterests: params.researchInterests.trim().slice(0, 800),
    experience: cleanExp,
    publishedPapers: Math.max(0, Math.round(params.publishedPapers || cleanPubs.length)),
    publications: cleanPubs,
    achievements: params.achievements.trim().slice(0, 2000),
    orcid: params.orcid.trim().slice(0, 120),
    linkedin: params.linkedin.trim().slice(0, 300),
    googleScholar: (params.googleScholar || '').trim().slice(0, 400),
    appliedPosition: (params.appliedPosition || '').trim().slice(0, 80),
    photoUrl: (params.photoUrl || '').trim().slice(0, 1000),
    publicProfileConsent: params.publicProfileConsent === true,
    photoConsent: params.photoConsent === true && params.publicProfileConsent === true,
    biography: params.biography.trim().slice(0, 2500),
    motivation: params.motivation.trim().slice(0, 3000),
    cvPath: (params.cvPath || '').trim().slice(0, 512),
    cvFileName: (params.cvFileName || '').trim().slice(0, 240),
    cvDownloadURL: (params.cvDownloadURL || '').trim().slice(0, 2048),
    status: 'pending',
    applicantNote: '',
    additionalInfoResponse: '',
    submittedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    decisionAt: null,
  };

  try {
    if (params.existingDraftId) {
      await updateDoc(appRef, payload);
    } else {
      await setDoc(appRef, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }

    await addDoc(collection(db, 'editorApplications', applicationId, 'reviewHistory'), {
      action: 'submitted',
      previousStatus: params.existingDraftId ? 'draft' : 'none',
      nextStatus: 'pending',
      actorUid: params.applicantUid,
      actorRole: 'applicant',
      actorEmail: params.email.trim().toLowerCase().slice(0, 254),
      summary: hasUploadedCv
        ? `Editorial board application submitted with CV document (${params.cvFileName?.trim() || 'attached'}).`
        : 'Editorial board application and structured CV submitted for Founder review.',
      authorVisibleNote: '',
      createdAt: serverTimestamp(),
    });

    return { applicationId };
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'saving editorial application'));
  }
}

export async function submitApplicantAdditionalInfo(params: {
  applicantUid: string;
  applicantEmail: string;
  applicationId: string;
  responseText: string;
}): Promise<void> {
  const clean = params.responseText.trim();
  if (clean.length < 10) {
    throw new Error('Please provide at least 10 characters in your response.');
  }
  const appRef = doc(db, 'editorApplications', params.applicationId);
  try {
    const snap = await getDoc(appRef);
    if (!snap.exists()) {
      throw new Error('Editorial application record not found.');
    }
    await updateDoc(appRef, {
      additionalInfoResponse: clean.slice(0, 3000),
      status: 'pending',
      updatedAt: serverTimestamp(),
    });

    await addDoc(collection(db, 'editorApplications', params.applicationId, 'reviewHistory'), {
      action: 'additional_info_submitted',
      previousStatus: 'additional_info_required',
      nextStatus: 'pending',
      actorUid: params.applicantUid,
      actorRole: 'applicant',
      actorEmail: params.applicantEmail.trim().toLowerCase(),
      summary: 'Applicant submitted requested additional information.',
      authorVisibleNote: clean.slice(0, 1000),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'submitting additional information'));
  }
}

export function subscribeApplicantApplications(
  applicantUid: string,
  onData: (items: FirestoreEditorApplication[]) => void,
  onError: (msg: string) => void
): () => void {
  const q = query(
    collection(db, 'editorApplications'),
    where('applicantUid', '==', applicantUid),
    limit(25)
  );
  return onSnapshot(
    q,
    (snap) => {
      const mapped = snap.docs.map((d) => mapApplicationDoc(d.id, d.data()));
      onData(sortDescByDate(mapped));
    },
    (err) => {
      onError(formatWorkspaceFirebaseError(err, 'loading editorial board applications'));
    }
  );
}

export async function fetchApplicationReviewHistory(
  applicationId: string
): Promise<ReviewHistoryRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'editorApplications', applicationId, 'reviewHistory'), limit(50))
    );
    const items = snap.docs.map((d) => mapReviewHistoryDoc(d.id, d.data()));
    return sortDescByDate(items);
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'loading application history'));
  }
}

// ==========================================
// FOUNDER CONSOLE FIRESTORE FALLBACK HELPERS
// ==========================================
export async function fetchFounderEditorsViaFirestore(): Promise<FirestoreEditorProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'editors'), limit(100)));
    return snap.docs.map((d) => {
      const data = d.data();
      const rawRole = String(data.role || 'editor');
      const role: FirestoreEditorProfile['role'] =
        rawRole === 'managing_editor' || rawRole === 'reviewer' ? rawRole : 'editor';
      return {
        uid: typeof data.uid === 'string' && data.uid ? data.uid : d.id,
        name: typeof data.name === 'string' ? data.name : '',
        email: typeof data.email === 'string' ? data.email : '',
        designation: typeof data.designation === 'string' ? data.designation : '',
        qualification: typeof data.qualification === 'string' ? data.qualification : '',
        institution: typeof data.institution === 'string' ? data.institution : '',
        specialization: typeof data.specialization === 'string' ? data.specialization : '',
        role,
        permissions: Array.isArray(data.permissions)
          ? (data.permissions as EditorialPermission[])
          : [...DEFAULT_ROLE_PERMISSIONS[role]],
        status: data.status === 'suspended' ? 'suspended' : 'active',
        joinedAt: toIso(data.joinedAt || data.updatedAt),
        updatedAt: toIso(data.updatedAt),
      };
    });
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'loading editorial board members'));
  }
}

export async function fetchFounderEditorApplicationsViaFirestore(): Promise<
  FirestoreEditorApplication[]
> {
  try {
    const snap = await getDocs(query(collection(db, 'editorApplications'), limit(200)));
    return sortDescByDate(snap.docs.map((d) => mapApplicationDoc(d.id, d.data())));
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'loading editor applications'));
  }
}

export async function fetchApplicationInternalNotes(
  applicationId: string
): Promise<ConfidentialInternalNote[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'editorApplications', applicationId, 'internalNotes'), limit(50))
    );
    return sortDescByDate(snap.docs.map((d) => mapInternalNoteDoc(d.id, d.data())));
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'loading confidential application notes'));
  }
}

export async function decideFounderEditorApplicationViaFirestore(params: {
  applicationId: string;
  action: 'accept' | 'reject' | 'request_info' | 'add_note';
  assignedRole?: 'editor' | 'managing_editor' | 'reviewer';
  assignedPermissions?: EditorialPermission[];
  editorialDesignation?: EditorialBoardPosition;
  applicantNote?: string;
  internalNote?: string;
  actorUid: string;
  actorEmail: string;
}): Promise<{
  status: EditorApplicationStatus;
  claimSyncPending: boolean;
  publishedBoardProfile: boolean;
}> {
  const appRef = doc(db, 'editorApplications', params.applicationId);
  try {
    const existingSnap = await getDoc(appRef);
    if (!existingSnap.exists()) {
      throw new Error('Editorial board application record not found.');
    }
    const prev = existingSnap.data();
    const prevStatus = String(prev.status || 'pending');
    const nextStatus: EditorApplicationStatus =
      params.action === 'accept'
        ? 'accepted'
        : params.action === 'reject'
          ? 'rejected'
          : params.action === 'request_info'
            ? 'additional_info_required'
            : (prevStatus as EditorApplicationStatus);

    const role = params.assignedRole || 'editor';
    const permissions =
      params.assignedPermissions && params.assignedPermissions.length > 0
        ? params.assignedPermissions
        : [...DEFAULT_ROLE_PERMISSIONS[role]];

    const patch: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (params.action !== 'add_note') {
      patch.status = nextStatus;
    }
    if (params.applicantNote !== undefined) {
      patch.applicantNote = params.applicantNote.trim().slice(0, 2000);
    }
    if (['accept', 'reject', 'request_info'].includes(params.action)) {
      patch.decisionAt = serverTimestamp();
    }
    if (params.action === 'accept') {
      patch.assignedRole = role;
      patch.assignedPermissions = permissions;
    }

    await updateDoc(appRef, patch);

    if (params.internalNote && params.internalNote.trim()) {
      await addDoc(collection(db, 'editorApplications', params.applicationId, 'internalNotes'), {
        actorUid: params.actorUid,
        actorRole: 'founder',
        actorEmail: params.actorEmail,
        note: params.internalNote.trim().slice(0, 4000),
        createdAt: serverTimestamp(),
      });
    }

    await addDoc(collection(db, 'editorApplications', params.applicationId, 'reviewHistory'), {
      action: params.action,
      previousStatus: prevStatus,
      nextStatus,
      actorUid: params.actorUid,
      actorRole: 'founder',
      actorEmail: params.actorEmail,
      summary:
        params.action === 'accept'
          ? `Founder accepted application and assigned ${role.replace(/_/g, ' ')} permissions.`
          : params.action === 'add_note'
            ? 'Founder added confidential review note.'
            : `Founder updated application status to ${nextStatus.replace(/_/g, ' ')}.`,
      authorVisibleNote:
        params.action === 'add_note' ? '' : (params.applicantNote || '').trim().slice(0, 1000),
      createdAt: serverTimestamp(),
    });

    const applicantUid = String(prev.applicantUid || '');
    const applicantName = String(prev.applicantName || 'Editorial Applicant');
    const applicantEmail = String(prev.email || '').trim().toLowerCase();

    if (params.action === 'accept' && applicantUid) {
      await setDoc(
        doc(db, 'editors', applicantUid),
        {
          uid: applicantUid,
          name: applicantName,
          email: applicantEmail,
          designation: String(prev.designation || ''),
          qualification: String(prev.qualification || ''),
          institution: String(prev.institution || ''),
          specialization: String(prev.specialization || ''),
          role,
          permissions,
          status: 'active',
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      if (applicantEmail && applicantEmail !== FOUNDER_EMAIL) {
        const teamRole =
          role === 'managing_editor'
            ? 'Managing Editor'
            : role === 'reviewer'
              ? 'Peer Reviewer'
              : 'Section Editor';
        await setDoc(
          doc(db, 'teamMembers', applicantUid),
          {
            name: applicantName,
            email: applicantEmail,
            role: teamRole,
            permissions,
            status: 'active',
            invitedByUid: params.actorUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
    }

    let publishedBoardProfile = false;
    if (params.action === 'accept') {
      const publicMemberId = buildPublicEditorialProfileMemberId(
        applicantUid,
        String(prev.applicationId || params.applicationId)
      );
      const chosenDesignation = normalizeEditorialBoardPosition(
        params.editorialDesignation || String(prev.appliedPosition || ''),
        role
      );
      const publicPayload = toPublicEditorialBoardProfilePayload({
        memberId: publicMemberId,
        sourceApplicationId: String(prev.applicationId || params.applicationId),
        applicantName,
        editorialDesignation: chosenDesignation,
        qualification: String(prev.qualification || ''),
        institution: String(prev.institution || ''),
        specialization: String(prev.specialization || ''),
        biography: String(prev.biography || ''),
        researchInterests: String(prev.researchInterests || ''),
        photoUrl: String(prev.photoUrl || ''),
        linkedin: String(prev.linkedin || ''),
        googleScholar: String(prev.googleScholar || ''),
        orcid: String(prev.orcid || ''),
        publicProfileConsent: prev.publicProfileConsent === true,
        photoConsent: prev.photoConsent === true,
        fallbackRole: role,
        publishIfConsented: true,
      });
      await setDoc(
        doc(db, 'editorialBoardProfiles', publicMemberId),
        {
          ...publicPayload,
          appointedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      publishedBoardProfile = publicPayload.status === 'published';
    }

    if (
      applicantUid &&
      ['accept', 'reject', 'request_info'].includes(params.action)
    ) {
      const notifTitle =
        params.action === 'accept'
          ? 'Editorial Board Application Approved'
          : params.action === 'request_info'
            ? 'Additional Information Requested'
            : 'Editorial Board Application Decision';
      await addDoc(collection(db, 'notifications'), {
        recipientUid: applicantUid,
        title: notifTitle,
        message:
          params.action === 'accept'
            ? `Your application was approved (${params.editorialDesignation || role.replace(/_/g, ' ')}).${
                params.applicantNote?.trim() ? ` ${params.applicantNote.trim()}` : ''
              }`
            : `Application status: ${nextStatus.replace(/_/g, ' ')}.${
                params.applicantNote?.trim() ? ` ${params.applicantNote.trim()}` : ''
              }`,
        type: 'editor_application_decision',
        relatedRecordId: params.applicationId,
        read: false,
        createdAt: serverTimestamp(),
      });
    }

    return {
      status: nextStatus,
      claimSyncPending: params.action === 'accept',
      publishedBoardProfile,
    };
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'recording editorial application decision'));
  }
}

export async function updateFounderEditorProfilePermissionsViaFirestore(params: {
  uid: string;
  role: 'editor' | 'managing_editor' | 'reviewer';
  permissions: EditorialPermission[];
  status: 'active' | 'suspended';
}): Promise<void> {
  try {
    await setDoc(
      doc(db, 'editors', params.uid),
      {
        uid: params.uid,
        role: params.role,
        permissions: params.permissions,
        status: params.status,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'updating editor permissions'));
  }
}

export interface FallbackTeamMemberItem {
  id: string;
  name: string;
  email: string;
  role: 'Managing Editor' | 'Section Editor' | 'Peer Reviewer' | 'Editorial Assistant';
  permissions: EditorialPermission[];
  status: 'pending' | 'active' | 'suspended';
  createdAt: string;
  updatedAt: string;
}

export async function fetchFounderTeamMembersViaFirestore(): Promise<FallbackTeamMemberItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'teamMembers'), limit(150)));
    return snap.docs.map((d) => {
      const data = d.data();
      const rawRole = String(data.role || 'Section Editor');
      const role: FallbackTeamMemberItem['role'] =
        rawRole === 'Managing Editor' ||
        rawRole === 'Peer Reviewer' ||
        rawRole === 'Editorial Assistant'
          ? rawRole
          : 'Section Editor';
      const rawStatus = String(data.status || 'pending');
      const status: FallbackTeamMemberItem['status'] =
        rawStatus === 'active' || rawStatus === 'suspended' ? rawStatus : 'pending';
      return {
        id: d.id,
        name: typeof data.name === 'string' ? data.name : '',
        email: typeof data.email === 'string' ? data.email : '',
        role,
        permissions: Array.isArray(data.permissions)
          ? (data.permissions as EditorialPermission[])
          : [],
        status,
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      };
    });
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'loading editorial team members'));
  }
}

export async function upsertFounderTeamMemberViaFirestore(params: {
  id?: string;
  name: string;
  email: string;
  role: FallbackTeamMemberItem['role'];
  permissions: EditorialPermission[];
  status: FallbackTeamMemberItem['status'];
  actorUid: string;
}): Promise<string> {
  const cleanEmail = params.email.trim().toLowerCase();
  if (!cleanEmail || cleanEmail === FOUNDER_EMAIL) {
    throw new Error('Cannot assign editorial team member role to the Founder email.');
  }
  const targetRef = params.id
    ? doc(db, 'teamMembers', params.id)
    : doc(collection(db, 'teamMembers'));
  try {
    if (params.id) {
      await updateDoc(targetRef, {
        name: params.name.trim().slice(0, 120),
        email: cleanEmail,
        role: params.role,
        permissions: params.permissions,
        status: params.status,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(targetRef, {
        name: params.name.trim().slice(0, 120),
        email: cleanEmail,
        role: params.role,
        permissions: params.permissions,
        status: params.status,
        invitedByUid: params.actorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return targetRef.id;
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'saving editorial team member'));
  }
}

export async function deleteFounderTeamMemberViaFirestore(memberId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'teamMembers', memberId));
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'removing editorial team member'));
  }
}

export async function fetchFounderUsersFallbackViaFirestore(): Promise<
  Array<{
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
  }>
> {
  try {
    const [usersSnap, editorsSnap] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(200))),
      getDocs(query(collection(db, 'editors'), limit(150))),
    ]);
    const editorByUid = new Map<string, DocumentData>();
    editorsSnap.docs.forEach((d) => editorByUid.set(d.id, d.data()));

    return usersSnap.docs.map((d) => {
      const data = d.data();
      const uid = String(data.uid || d.id);
      const email = String(data.email || '').trim().toLowerCase();
      const isFounder = email === FOUNDER_EMAIL;
      const editorDoc = editorByUid.get(uid);
      const role = isFounder
        ? 'founder'
        : editorDoc && typeof editorDoc.role === 'string'
          ? editorDoc.role
          : 'author';
      const permissions =
        editorDoc && Array.isArray(editorDoc.permissions)
          ? (editorDoc.permissions as EditorialPermission[])
          : [];
      const status = editorDoc?.status === 'suspended' ? 'suspended' : 'active';
      return {
        uid,
        email,
        displayName: String(data.displayName || 'Registered User'),
        emailVerified: true,
        role,
        permissions,
        status,
        plan: String(data.plan || 'free'),
        createdAt: toIso(data.createdAt),
        lastSignInAt: toIso(data.updatedAt || data.createdAt),
        isFounder,
      };
    });
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'loading registered users directory'));
  }
}

// ==========================================
// IN-APP NOTIFICATIONS & STORAGE DOCUMENT PREVIEW
// ==========================================
export function subscribeUserNotifications(
  recipientUid: string,
  onData: (items: FirestoreNotification[]) => void,
  onError: (msg: string) => void
): () => void {
  const q = query(
    collection(db, 'notifications'),
    where('recipientUid', '==', recipientUid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const mapped = snap.docs.map((d) => mapNotificationDoc(d.id, d.data()));
      onData(sortDescByDate(mapped));
    },
    (err) => {
      onError(formatWorkspaceFirebaseError(err, 'loading notifications'));
    }
  );
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      read: true,
    });
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'updating notification state'));
  }
}

export async function loadProtectedStorageBlobUrl(
  storagePath: string,
  fallbackDownloadUrl?: string
): Promise<{ url: string; revokeOnClose: boolean }> {
  if (storagePath) {
    try {
      const blob = await getBlob(storageRef(storage, storagePath));
      const objectUrl = URL.createObjectURL(blob);
      return { url: objectUrl, revokeOnClose: true };
    } catch (err) {
      if (fallbackDownloadUrl) {
        return { url: fallbackDownloadUrl, revokeOnClose: false };
      }
      throw new Error(
        formatWorkspaceFirebaseError(err, 'loading stored document from Firebase Storage')
      );
    }
  }
  if (fallbackDownloadUrl) {
    return { url: fallbackDownloadUrl, revokeOnClose: false };
  }
  throw new Error('Document storage location is unavailable.');
}

// ==========================================
// PUBLIC EDITORIAL BOARD PROFILES (NO CV / NO PII)
// ==========================================
function mapEditorialBoardProfileDoc(id: string, data: DocumentData): EditorialBoardProfile {
  const rawStatus = String(data.status || 'draft');
  const status: EditorialBoardProfileStatus =
    rawStatus === 'published' || rawStatus === 'unpublished' ? rawStatus : 'draft';
  const designation = normalizeEditorialBoardPosition(
    typeof data.editorialDesignation === 'string' ? data.editorialDesignation : ''
  );
  const publicProfileConsent = data.publicProfileConsent === true;
  const photoConsent = data.photoConsent === true && publicProfileConsent;
  return {
    id,
    memberId: typeof data.memberId === 'string' && data.memberId ? data.memberId : id,
    sourceApplicationId:
      typeof data.sourceApplicationId === 'string' ? data.sourceApplicationId : '',
    fullName: typeof data.fullName === 'string' ? data.fullName : '',
    editorialDesignation: designation,
    academicQualifications:
      typeof data.academicQualifications === 'string' ? data.academicQualifications : '',
    institution: typeof data.institution === 'string' ? data.institution : '',
    specialization: typeof data.specialization === 'string' ? data.specialization : '',
    biography: typeof data.biography === 'string' ? data.biography : '',
    researchInterests: typeof data.researchInterests === 'string' ? data.researchInterests : '',
    photoUrl: photoConsent && typeof data.photoUrl === 'string' ? data.photoUrl : '',
    linkedinUrl: typeof data.linkedinUrl === 'string' ? data.linkedinUrl : '',
    googleScholarUrl: typeof data.googleScholarUrl === 'string' ? data.googleScholarUrl : '',
    orcidId: typeof data.orcidId === 'string' ? data.orcidId : '',
    publicProfileConsent,
    photoConsent,
    status,
    displayOrder:
      typeof data.displayOrder === 'number' && Number.isFinite(data.displayOrder)
        ? data.displayOrder
        : EDITORIAL_BOARD_POSITIONS.indexOf(designation),
    appointedAt: toIso(data.appointedAt || data.updatedAt),
    updatedAt: toIso(data.updatedAt),
  };
}

export function subscribePublishedEditorialBoardProfiles(
  onData: (items: EditorialBoardProfile[]) => void,
  onError?: (msg: string) => void
): () => void {
  const q = query(
    collection(db, 'editorialBoardProfiles'),
    where('status', '==', 'published'),
    where('publicProfileConsent', '==', true),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapEditorialBoardProfileDoc(d.id, d.data()))
        .sort((a, b) => a.displayOrder - b.displayOrder || a.fullName.localeCompare(b.fullName));
      onData(items);
    },
    (err) => {
      onError?.(formatWorkspaceFirebaseError(err, 'loading published editorial board profiles'));
    }
  );
}

export async function fetchFounderEditorialBoardProfilesViaFirestore(): Promise<
  EditorialBoardProfile[]
> {
  try {
    const snap = await getDocs(query(collection(db, 'editorialBoardProfiles'), limit(200)));
    return snap.docs
      .map((d) => mapEditorialBoardProfileDoc(d.id, d.data()))
      .sort((a, b) => a.displayOrder - b.displayOrder || a.fullName.localeCompare(b.fullName));
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'loading editorial board profiles'));
  }
}

export async function upsertFounderEditorialBoardProfileViaFirestore(params: {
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
}): Promise<void> {
  const validation = validateEditorialBoardProfileInput(params);
  if (!validation.ok) {
    throw new Error(validation.error);
  }
  const safeId = buildPublicEditorialProfileMemberId(params.memberId, params.memberId);
  const publicConsent = params.publicProfileConsent === true;
  const photoConsent = params.photoConsent === true && publicConsent;
  const cleanPhotoUrl = photoConsent ? params.photoUrl.trim().slice(0, 1000) : '';
  const finalStatus: EditorialBoardProfileStatus =
    params.status === 'published' && !publicConsent ? 'draft' : params.status;

  try {
    await setDoc(
      doc(db, 'editorialBoardProfiles', safeId),
      {
        memberId: safeId,
        sourceApplicationId: (params.sourceApplicationId || '').trim().slice(0, 128),
        fullName: params.fullName.trim().slice(0, 120),
        editorialDesignation: params.editorialDesignation,
        academicQualifications: params.academicQualifications.trim().slice(0, 400),
        institution: params.institution.trim().slice(0, 240),
        specialization: params.specialization.trim().slice(0, 400),
        biography: params.biography.trim().slice(0, 2500),
        researchInterests: params.researchInterests.trim().slice(0, 800),
        photoUrl: cleanPhotoUrl,
        linkedinUrl: params.linkedinUrl.trim().slice(0, 400),
        googleScholarUrl: params.googleScholarUrl.trim().slice(0, 400),
        orcidId: params.orcidId.trim().replace(/^https?:\/\/orcid\.org\//i, '').slice(0, 64),
        publicProfileConsent: publicConsent,
        photoConsent,
        status: finalStatus,
        displayOrder: EDITORIAL_BOARD_POSITIONS.indexOf(params.editorialDesignation),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'saving editorial board profile'));
  }
}

export async function deleteFounderEditorialBoardProfileViaFirestore(
  memberId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'editorialBoardProfiles', memberId));
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'removing editorial board member profile'));
  }
}
