import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  type DocumentData,
} from 'firebase/firestore';
import type { ContentType } from './constants';
import { BRAND } from './constants';
import { db } from './firebase';
import {
  logAndFormatFirestoreError,
  OperationType,
} from './firestoreError';
import {
  buildCanonicalArticlePath,
  buildFullCanonicalUrl,
  DEFAULT_PUBLICATION_SETTINGS,
  formatArticleId,
  formatCertificateId,
  normalizeArticleId,
  normalizeCertificateId,
  validatePublicationSettings,
  type JournalPublicationSettings,
  type PublicationCertificateRecord,
  type PublicationResult,
} from './publicationUtils';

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

function mapCertificateDoc(id: string, data: DocumentData): PublicationCertificateRecord {
  const rawContentType = String(data.contentType || 'research_paper');
  const contentType: ContentType =
    rawContentType === 'legal_article' || rawContentType === 'legal_blog'
      ? rawContentType
      : 'research_paper';

  const articleId = normalizeArticleId(String(data.articleId || ''));
  const certificateId = normalizeCertificateId(String(data.certificateId || id));
  const canonicalPath =
    typeof data.canonicalPath === 'string' && data.canonicalPath.startsWith('/research/')
      ? data.canonicalPath
      : buildCanonicalArticlePath(articleId);

  return {
    certificateId,
    articleId,
    title: typeof data.title === 'string' ? data.title : 'Published Manuscript',
    authorName: typeof data.authorName === 'string' ? data.authorName : 'Author',
    coAuthors: Array.isArray(data.coAuthors)
      ? data.coAuthors.map((x) => String(x || '').trim()).filter(Boolean)
      : [],
    institution: typeof data.institution === 'string' ? data.institution : '',
    category: typeof data.category === 'string' ? data.category : 'Law',
    contentType,
    volumeNumber:
      typeof data.volumeNumber === 'number' && data.volumeNumber >= 1 ? data.volumeNumber : 1,
    issueNumber:
      typeof data.issueNumber === 'number' && data.issueNumber >= 1 ? data.issueNumber : 1,
    publicationYear:
      typeof data.publicationYear === 'number' && data.publicationYear >= 2020
        ? data.publicationYear
        : new Date().getUTCFullYear(),
    publishedAt: toIso(data.publishedAt || data.createdAt),
    canonicalPath,
    canonicalUrl:
      typeof data.canonicalUrl === 'string' && data.canonicalUrl
        ? data.canonicalUrl
        : buildFullCanonicalUrl(articleId),
    journalName: typeof data.journalName === 'string' && data.journalName ? data.journalName : BRAND.fullName,
    publisherName:
      typeof data.publisherName === 'string' && data.publisherName
        ? data.publisherName
        : BRAND.publisher,
    status: 'verified',
  };
}

export async function getJournalPublicationSettings(): Promise<JournalPublicationSettings> {
  try {
    const snap = await getDoc(doc(db, 'platformSettings', 'journal'));
    if (!snap.exists()) {
      return { ...DEFAULT_PUBLICATION_SETTINGS, publicationYear: new Date().getUTCFullYear() };
    }
    const data = snap.data();
    const check = validatePublicationSettings({
      currentVolume: Number(data.currentVolume || DEFAULT_PUBLICATION_SETTINGS.currentVolume),
      currentIssue: Number(data.currentIssue || DEFAULT_PUBLICATION_SETTINGS.currentIssue),
      publicationYear: Number(data.publicationYear || new Date().getUTCFullYear()),
      issueTitle: String(data.issueTitle || DEFAULT_PUBLICATION_SETTINGS.issueTitle),
      seasonYear: String(data.seasonYear || DEFAULT_PUBLICATION_SETTINGS.seasonYear),
    });
    if (!check.ok) {
      return { ...DEFAULT_PUBLICATION_SETTINGS, publicationYear: new Date().getUTCFullYear() };
    }
    return {
      ...check.settings,
      updatedAt: toIso(data.updatedAt),
    };
  } catch {
    return { ...DEFAULT_PUBLICATION_SETTINGS, publicationYear: new Date().getUTCFullYear() };
  }
}

export async function saveJournalPublicationSettings(
  input: JournalPublicationSettings
): Promise<JournalPublicationSettings> {
  const check = validatePublicationSettings(input);
  if (!check.ok) {
    throw new Error(check.error);
  }
  try {
    await setDoc(
      doc(db, 'platformSettings', 'journal'),
      {
        ...check.settings,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    return {
      ...check.settings,
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      OperationType.WRITE,
      'platformSettings/journal',
      'saving journal volume and issue settings'
    );
  }
}

/**
 * Atomically publishes a manuscript inside a Firestore transaction:
 * - Reads current Volume & Issue settings from platformSettings/journal
 * - Preserves any already-assigned Article ID (never re-allocates!)
 * - Otherwise atomically increments publicationCounters/{year}
 * - Formats permanent AILR-YYYY-NNN & AILR-CERT-YYYY-NNN IDs and /research/ailr-yyyy-nnn URL
 * - Writes publication metadata on manuscripts/{manuscriptId}
 * - Creates immutable public certificate record in certificates/{certificateId}
 */
export async function publishManuscriptAtomically(params: {
  manuscriptId: string;
  actorUid: string;
  actorEmail: string;
  authorFeedback?: string;
  internalNote?: string;
  assignedEditorUid?: string;
  assignedEditorName?: string;
  origin?: string;
}): Promise<PublicationResult> {
  const origin =
    (params.origin || (typeof window !== 'undefined' ? window.location.origin : '')).replace(
      /\/+$/,
      ''
    );

  const msRef = doc(db, 'manuscripts', params.manuscriptId);
  const settingsRef = doc(db, 'platformSettings', 'journal');

  try {
    const txResult = await runTransaction(db, async (tx) => {
      const msSnap = await tx.get(msRef);
      if (!msSnap.exists()) {
        throw new Error('Manuscript record not found in Firestore.');
      }
      const prevData = msSnap.data();

      // Read current journal volume/issue settings inside the same transaction
      const settingsSnap = await tx.get(settingsRef);
      const settingsData = settingsSnap.exists() ? settingsSnap.data() : {};
      const defaultYear = new Date().getUTCFullYear();
      const configuredYear =
        typeof settingsData.publicationYear === 'number' &&
        settingsData.publicationYear >= 2020 &&
        settingsData.publicationYear <= 2100
          ? Math.floor(settingsData.publicationYear)
          : defaultYear;
      const configuredVolume =
        typeof settingsData.currentVolume === 'number' &&
        settingsData.currentVolume >= 1 &&
        settingsData.currentVolume <= 999
          ? Math.floor(settingsData.currentVolume)
          : 1;
      const configuredIssue =
        typeof settingsData.currentIssue === 'number' &&
        settingsData.currentIssue >= 1 &&
        settingsData.currentIssue <= 99
          ? Math.floor(settingsData.currentIssue)
          : 1;

      const existingArticleId = normalizeArticleId(String(prevData.articleId || ''));
      const alreadyAssigned = Boolean(existingArticleId);

      let articleId = existingArticleId;
      let articleNumber =
        typeof prevData.articleNumber === 'number' && prevData.articleNumber >= 1
          ? Math.floor(prevData.articleNumber)
          : 0;
      let publicationYear =
        typeof prevData.publicationYear === 'number' && prevData.publicationYear >= 2020
          ? Math.floor(prevData.publicationYear)
          : configuredYear;
      let volumeNumber =
        typeof prevData.volumeNumber === 'number' && prevData.volumeNumber >= 1
          ? Math.floor(prevData.volumeNumber)
          : configuredVolume;
      let issueNumber =
        typeof prevData.issueNumber === 'number' && prevData.issueNumber >= 1
          ? Math.floor(prevData.issueNumber)
          : configuredIssue;
      let certificateId = normalizeCertificateId(String(prevData.certificateId || ''));

      if (!alreadyAssigned) {
        const counterRef = doc(db, 'publicationCounters', String(configuredYear));
        const counterSnap = await tx.get(counterRef);
        const currentCount =
          counterSnap.exists() && typeof counterSnap.data().lastArticleNumber === 'number'
            ? Math.floor(counterSnap.data().lastArticleNumber)
            : 0;
        articleNumber = currentCount + 1;
        publicationYear = configuredYear;
        volumeNumber = configuredVolume;
        issueNumber = configuredIssue;
        articleId = formatArticleId(publicationYear, articleNumber);
        certificateId = formatCertificateId(publicationYear, articleNumber);

        if (counterSnap.exists()) {
          tx.update(counterRef, {
            year: publicationYear,
            lastArticleNumber: articleNumber,
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.set(counterRef, {
            year: publicationYear,
            lastArticleNumber: articleNumber,
            updatedAt: serverTimestamp(),
          });
        }
      } else if (!certificateId) {
        // Recover deterministic certificateId if a legacy migrated article already had an articleId
        const numMatch = existingArticleId.match(/^AILR-(\d{4})-(\d{3,})$/i);
        if (numMatch) {
          publicationYear = Number(numMatch[1]);
          articleNumber = Number(numMatch[2]);
          certificateId = formatCertificateId(publicationYear, articleNumber);
        }
      }

      const canonicalPath = buildCanonicalArticlePath(articleId);
      const canonicalUrl = buildFullCanonicalUrl(articleId, origin);
      const title = String(prevData.title || 'Published Manuscript').trim().slice(0, 300);
      const authorName = String(prevData.authorName || 'Author').trim().slice(0, 160);
      const coAuthors =
        typeof prevData.coAuthors === 'string' && prevData.coAuthors.trim()
          ? prevData.coAuthors
              .split(',')
              .map((c: string) => c.trim())
              .filter(Boolean)
              .slice(0, 20)
          : [];
      const institution = String(prevData.institution || '').trim().slice(0, 240);
      const category = String(prevData.category || 'Constitutional Law').trim().slice(0, 120);
      const contentType: ContentType =
        prevData.contentType === 'legal_article' || prevData.contentType === 'legal_blog'
          ? prevData.contentType
          : 'research_paper';

      const msPatch: Record<string, unknown> = {
        status: 'published',
        publicationStatus: 'published',
        articleId,
        articleNumber,
        publicationYear,
        volumeNumber,
        issueNumber,
        canonicalUrl,
        certificateId,
        slug: articleId.toLowerCase(),
        publishedAt: prevData.publishedAt || serverTimestamp(),
        decisionAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (params.authorFeedback !== undefined) {
        msPatch.authorFeedback = params.authorFeedback.trim().slice(0, 3000);
      }
      if (params.assignedEditorUid !== undefined) {
        msPatch.assignedEditorUid = params.assignedEditorUid;
      }
      if (params.assignedEditorName !== undefined) {
        msPatch.assignedEditorName = params.assignedEditorName;
      }
      tx.update(msRef, msPatch);

      // Create immutable public certificate record (only if not yet created)
      const certRef = doc(db, 'certificates', certificateId);
      const existingCertSnap = await tx.get(certRef);
      if (!existingCertSnap.exists()) {
        tx.set(certRef, {
          certificateId,
          articleId,
          title,
          authorName,
          coAuthors,
          institution,
          category,
          contentType,
          volumeNumber,
          issueNumber,
          publicationYear,
          publishedAt: prevData.publishedAt || serverTimestamp(),
          canonicalPath,
          canonicalUrl,
          journalName: BRAND.fullName,
          publisherName: BRAND.publisher,
          status: 'verified',
          createdAt: serverTimestamp(),
        });
      }

      return {
        prevData,
        prevStatus: String(prevData.status || 'pending_review'),
        authorUid: String(prevData.authorUid || ''),
        result: {
          manuscriptId: params.manuscriptId,
          articleId,
          certificateId,
          articleNumber,
          publicationYear,
          volumeNumber,
          issueNumber,
          canonicalPath,
          canonicalUrl,
          publishedAt: toIso(prevData.publishedAt) || new Date().toISOString(),
          title,
          authorName,
          alreadyAssigned,
        } satisfies PublicationResult,
      };
    });

    // Post-transaction non-counter editorial records (articles mirror, reviewHistory, internalNotes, notification)
    const { prevData, prevStatus, authorUid, result } = txResult;
    const manuscriptContent = String(prevData.manuscriptContent || prevData.bodyText || '');

    await setDoc(
      doc(db, 'articles', params.manuscriptId),
      {
        manuscriptId: params.manuscriptId,
        articleId: result.articleId,
        certificateId: result.certificateId,
        volumeNumber: result.volumeNumber,
        issueNumber: result.issueNumber,
        publicationYear: result.publicationYear,
        canonicalUrl: result.canonicalUrl,
        slug: result.articleId.toLowerCase(),
        title: result.title,
        type:
          prevData.contentType === 'legal_blog'
            ? 'blog'
            : prevData.contentType === 'legal_article'
              ? 'article'
              : 'research_paper',
        category: String(prevData.category || 'Constitutional Law'),
        authorName: result.authorName,
        authorEmail: String(prevData.authorEmail || ''),
        institution: String(prevData.institution || ''),
        abstract: String(prevData.abstract || ''),
        keywords: String(prevData.keywords || ''),
        bodyText: manuscriptContent.slice(0, 60000),
        manuscriptContent: manuscriptContent.slice(0, 180000),
        documentPath: String(prevData.documentPath || ''),
        documentName: String(prevData.documentName || ''),
        documentMimeType: String(prevData.documentMimeType || ''),
        documentDownloadURL: String(prevData.documentDownloadURL || ''),
        featured: Boolean(prevData.publicationTier === 'paid_visibility'),
        status: 'published',
        publishedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    if (params.internalNote && params.internalNote.trim()) {
      await addDoc(collection(db, 'manuscripts', params.manuscriptId, 'internalNotes'), {
        actorUid: params.actorUid,
        actorRole: 'founder',
        actorEmail: params.actorEmail,
        note: params.internalNote.trim().slice(0, 4000),
        createdAt: serverTimestamp(),
      }).catch(() => {});
    }

    await addDoc(collection(db, 'manuscripts', params.manuscriptId, 'reviewHistory'), {
      action: 'publish',
      previousStatus: prevStatus,
      nextStatus: 'published',
      actorUid: params.actorUid,
      actorRole: 'founder',
      actorEmail: params.actorEmail,
      summary: `Officially published as ${result.articleId} (Vol. ${result.volumeNumber}, Issue ${result.issueNumber}) with certificate ${result.certificateId}.`,
      authorVisibleNote: (params.authorFeedback || '').trim().slice(0, 1000),
      createdAt: serverTimestamp(),
    }).catch(() => {});

    if (authorUid) {
      await addDoc(collection(db, 'notifications'), {
        recipientUid: authorUid,
        title: `Manuscript Published — ${result.articleId}`,
        message: `"${result.title}" has been officially published in ${BRAND.fullName} (Vol. ${result.volumeNumber}, Issue ${result.issueNumber}) with permanent Article ID ${result.articleId}. View it at ${result.canonicalPath}.`,
        type: 'manuscript_decision',
        relatedRecordId: result.articleId,
        read: false,
        createdAt: serverTimestamp(),
      }).catch(() => {});
    }

    return result;
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      OperationType.UPDATE,
      `manuscripts/${params.manuscriptId}`,
      'publishing manuscript with atomic Article ID allocation'
    );
  }
}

/**
 * Looks up a published manuscript strictly by its official Article ID (case-insensitive).
 * Unpublished manuscripts are NEVER returned.
 */
export async function fetchPublishedManuscriptRecordByArticleId(
  articleId: string
): Promise<DocumentData | null> {
  const normalized = normalizeArticleId(articleId);
  if (!normalized) return null;
  try {
    const q = query(
      collection(db, 'manuscripts'),
      where('status', '==', 'published'),
      where('articleId', '==', normalized),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return { id: d.id, ...d.data() };
  } catch {
    return null;
  }
}

/**
 * Publicly verifies a Publication Certificate by Certificate ID (AILR-CERT-YYYY-NNN)
 * or Article ID (AILR-YYYY-NNN, deterministically mapped to AILR-CERT-YYYY-NNN).
 * Uses single-document getDoc so public callers can verify without listing private records.
 */
export async function verifyCertificateById(
  rawInput: string
): Promise<PublicationCertificateRecord | null> {
  const trimmed = rawInput.trim().toUpperCase();
  if (!trimmed) return null;

  let certId = normalizeCertificateId(trimmed);
  if (!certId) {
    const articleId = normalizeArticleId(trimmed);
    if (articleId) {
      certId = articleId.replace(/^AILR-/i, 'AILR-CERT-');
    }
  }
  if (!certId) return null;

  try {
    const snap = await getDoc(doc(db, 'certificates', certId));
    if (!snap.exists()) return null;
    return mapCertificateDoc(snap.id, snap.data());
  } catch {
    return null;
  }
}
