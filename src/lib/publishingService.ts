import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref as storageRef,
  uploadBytesResumable,
} from 'firebase/storage';
import { db, storage } from './firebase';
import { logAndFormatFirestoreError, OperationType } from './firestoreError';
import type {
  BlogInputPayload,
  BlogPost,
  BlogStatus,
  LegalNewsInputPayload,
  LegalNewsItem,
  NewsSourceLink,
  NewsStatus,
} from './publishingTypes';
import {
  buildBlogId,
  buildBlogImageStoragePath,
  buildContentSlug,
  buildNewsId,
  buildNewsImageStoragePath,
  buildSeoSlug,
  sanitizeExternalUrl,
  sanitizeHttpsImageUrl,
  validateBlogInput,
  validateFeaturedImageFile,
  validateLegalNewsInput,
} from './publishingUtils';

/**
 * Checks Firestore for an existing published document using the candidate slug
 * (excluding the current document ID) and appends -2, -3, ... to prevent duplicates.
 */
async function ensureUniquePublishedSlug(
  collectionName: 'blogs' | 'legalNews',
  title: string,
  excludeId: string
): Promise<string> {
  const base = buildSeoSlug(title, collectionName === 'blogs' ? 'blog' : 'legal-news');
  const colRef = collection(db, collectionName);

  const isTaken = async (candidate: string): Promise<boolean> => {
    try {
      const q = query(
        colRef,
        where('status', '==', 'published'),
        where('slug', '==', candidate),
        limit(5)
      );
      const snap = await getDocs(q);
      return snap.docs.some((d) => d.id !== excludeId);
    } catch {
      return false;
    }
  };

  if (!(await isTaken(base))) {
    return base;
  }

  for (let i = 2; i <= 25; i += 1) {
    const suffix = `-${i}`;
    const attempt = `${base.slice(0, Math.max(1, 130 - suffix.length)).replace(/-+$/g, '')}${suffix}`;
    if (!(await isTaken(attempt))) {
      return attempt;
    }
  }

  return buildContentSlug(title, excludeId);
}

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

function sortByDateDesc<T extends { publishedAt?: string | null; updatedAt?: string; createdAt?: string }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    const tA = new Date(a.publishedAt || a.updatedAt || a.createdAt || 0).getTime();
    const tB = new Date(b.publishedAt || b.updatedAt || b.createdAt || 0).getTime();
    return tB - tA;
  });
}

function mapBlogDoc(id: string, data: DocumentData): BlogPost {
  const tags = Array.isArray(data.tags)
    ? data.tags.filter((item): item is string => typeof item === 'string').slice(0, 12)
    : [];
  const blogId = typeof data.blogId === 'string' && data.blogId ? data.blogId : id;
  const title = typeof data.title === 'string' ? data.title : 'Untitled Blog';
  return {
    id,
    blogId,
    slug:
      typeof data.slug === 'string' && data.slug ? data.slug : buildContentSlug(title, blogId),
    authorUid: typeof data.authorUid === 'string' ? data.authorUid : '',
    authorName: typeof data.authorName === 'string' ? data.authorName : 'Aequivara Contributor',
    authorEmail: typeof data.authorEmail === 'string' ? data.authorEmail : '',
    authorProfile: typeof data.authorProfile === 'string' ? data.authorProfile : '',
    title,
    subtitle: typeof data.subtitle === 'string' ? data.subtitle : '',
    category: typeof data.category === 'string' ? data.category : 'Constitutional Commentary',
    intro: typeof data.intro === 'string' ? data.intro : '',
    content: typeof data.content === 'string' ? data.content : '',
    tags,
    featuredImageUrl: sanitizeHttpsImageUrl(
      typeof data.featuredImageUrl === 'string' ? data.featuredImageUrl : ''
    ),
    featuredImagePath: typeof data.featuredImagePath === 'string' ? data.featuredImagePath : '',
    featuredImageName: typeof data.featuredImageName === 'string' ? data.featuredImageName : '',
    featuredImageMimeType:
      typeof data.featuredImageMimeType === 'string' ? data.featuredImageMimeType : '',
    readingTimeMinutes:
      typeof data.readingTimeMinutes === 'number' && data.readingTimeMinutes >= 1
        ? data.readingTimeMinutes
        : 1,
    wordCount: typeof data.wordCount === 'number' && data.wordCount >= 0 ? data.wordCount : 0,
    status: data.status === 'published' ? 'published' : 'draft',
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
    publishedAt: data.publishedAt ? toIso(data.publishedAt) : null,
  };
}

function mapNewsDoc(id: string, data: DocumentData): LegalNewsItem {
  const tags = Array.isArray(data.tags)
    ? data.tags.filter((item): item is string => typeof item === 'string').slice(0, 12)
    : [];
  const sourceLinks: NewsSourceLink[] = Array.isArray(data.sourceLinks)
    ? data.sourceLinks
        .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
        .map((entry) => {
          const safeUrl = sanitizeExternalUrl(typeof entry.url === 'string' ? entry.url : '');
          if (!safeUrl) return null;
          return {
            label:
              typeof entry.label === 'string' && entry.label.trim()
                ? entry.label.trim().slice(0, 140)
                : 'Source Link',
            url: safeUrl,
          };
        })
        .filter((entry): entry is NewsSourceLink => entry !== null)
        .slice(0, 8)
    : [];

  const newsId = typeof data.newsId === 'string' && data.newsId ? data.newsId : id;
  const headline = typeof data.headline === 'string' ? data.headline : 'Untitled News Brief';

  return {
    id,
    newsId,
    slug:
      typeof data.slug === 'string' && data.slug ? data.slug : buildContentSlug(headline, newsId),
    authorUid: typeof data.authorUid === 'string' ? data.authorUid : '',
    authorName: typeof data.authorName === 'string' ? data.authorName : 'Aequivara Legal Desk',
    authorEmail: typeof data.authorEmail === 'string' ? data.authorEmail : '',
    reporterDesignation:
      typeof data.reporterDesignation === 'string' ? data.reporterDesignation : '',
    headline,
    summary: typeof data.summary === 'string' ? data.summary : '',
    category: typeof data.category === 'string' ? data.category : 'Supreme Court Updates',
    content: typeof data.content === 'string' ? data.content : '',
    sourceName: typeof data.sourceName === 'string' ? data.sourceName : '',
    sourceLinks,
    originalPublicationDate:
      typeof data.originalPublicationDate === 'string' ? data.originalPublicationDate : '',
    tags,
    featuredImageUrl: sanitizeHttpsImageUrl(
      typeof data.featuredImageUrl === 'string' ? data.featuredImageUrl : ''
    ),
    featuredImagePath: typeof data.featuredImagePath === 'string' ? data.featuredImagePath : '',
    featuredImageName: typeof data.featuredImageName === 'string' ? data.featuredImageName : '',
    featuredImageMimeType:
      typeof data.featuredImageMimeType === 'string' ? data.featuredImageMimeType : '',
    wordCount: typeof data.wordCount === 'number' && data.wordCount >= 0 ? data.wordCount : 0,
    status: data.status === 'published' ? 'published' : 'draft',
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
    publishedAt: data.publishedAt ? toIso(data.publishedAt) : null,
  };
}

async function uploadImageToStorage(params: {
  storagePath: string;
  file: File;
  mimeType: string;
  onProgress?: (pct: number) => void;
}): Promise<string> {
  const fileRef = storageRef(storage, params.storagePath);
  const task = uploadBytesResumable(fileRef, params.file, {
    contentType: params.mimeType,
  });

  await new Promise<void>((resolve, reject) => {
    task.on(
      'state_changed',
      (snap) => {
        if (params.onProgress && snap.totalBytes > 0) {
          params.onProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100));
        }
      },
      (err) => reject(err),
      () => resolve()
    );
  });

  return getDownloadURL(fileRef);
}

export async function uploadBlogFeaturedImage(params: {
  uid: string;
  blogId: string;
  file: File;
  onProgress?: (pct: number) => void;
}): Promise<{
  storagePath: string;
  downloadURL: string;
  fileName: string;
  mimeType: string;
}> {
  const check = validateFeaturedImageFile(params.file);
  if (!check.ok) throw new Error(check.error);

  const storagePath = buildBlogImageStoragePath(params.uid, params.blogId, params.file.name);
  try {
    const downloadURL = await uploadImageToStorage({
      storagePath,
      file: params.file,
      mimeType: check.mimeType,
      onProgress: params.onProgress,
    });
    return {
      storagePath,
      downloadURL,
      fileName: params.file.name.trim(),
      mimeType: check.mimeType,
    };
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      OperationType.WRITE,
      storagePath,
      'upload blog featured image (ensure storage.rules are deployed)'
    );
  }
}

export async function uploadNewsFeaturedImage(params: {
  uid: string;
  newsId: string;
  file: File;
  onProgress?: (pct: number) => void;
}): Promise<{
  storagePath: string;
  downloadURL: string;
  fileName: string;
  mimeType: string;
}> {
  const check = validateFeaturedImageFile(params.file);
  if (!check.ok) throw new Error(check.error);

  const storagePath = buildNewsImageStoragePath(params.uid, params.newsId, params.file.name);
  try {
    const downloadURL = await uploadImageToStorage({
      storagePath,
      file: params.file,
      mimeType: check.mimeType,
      onProgress: params.onProgress,
    });
    return {
      storagePath,
      downloadURL,
      fileName: params.file.name.trim(),
      mimeType: check.mimeType,
    };
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      OperationType.WRITE,
      storagePath,
      'upload news featured image (ensure storage.rules are deployed)'
    );
  }
}

export async function saveBlogPost(params: {
  authorUid: string;
  authorEmail: string;
  existingId?: string;
  existingSlug?: string;
  existingStatus?: BlogStatus;
  existingCreatedAt?: string;
  existingPublishedAt?: string | null;
  status: BlogStatus;
  input: BlogInputPayload;
}): Promise<BlogPost> {
  const check = validateBlogInput(params.input, params.status);
  if (!check.ok) throw new Error(check.error);

  const blogId = params.existingId || buildBlogId();
  const title = params.input.title.trim() || 'Untitled Blog Draft';
  const wasEverPublished =
    Boolean(params.existingPublishedAt) || params.existingStatus === 'published';

  // Preserve the permanent URL whenever an already-published blog is edited or saved.
  // Only assign the final unique SEO slug when publishing for the first time.
  let slug: string;
  if (wasEverPublished && params.existingSlug) {
    slug = params.existingSlug;
  } else if (params.status === 'published') {
    slug = await ensureUniquePublishedSlug('blogs', title, blogId);
  } else {
    slug = params.existingSlug || buildContentSlug(title, blogId);
  }

  const docRef = doc(db, 'blogs', blogId);

  try {
    if (params.existingId) {
      const updatePayload: Record<string, unknown> = {
        slug,
        title,
        subtitle: params.input.subtitle.trim().slice(0, 280),
        category: params.input.category.trim().slice(0, 120) || 'Constitutional Commentary',
        intro: params.input.intro.trim().slice(0, 1200),
        content: params.input.content.trim().slice(0, 120000),
        authorName: params.input.authorName.trim().slice(0, 120),
        authorProfile: params.input.authorProfile.trim().slice(0, 600),
        tags: check.tags,
        featuredImageUrl: check.featuredImageUrl,
        featuredImagePath: (params.input.featuredImagePath || '').trim().slice(0, 300),
        featuredImageName: (params.input.featuredImageName || '').trim().slice(0, 180),
        featuredImageMimeType: (params.input.featuredImageMimeType || '').trim().slice(0, 80),
        readingTimeMinutes: check.readingTimeMinutes,
        wordCount: check.wordCount,
        status: params.status,
        updatedAt: serverTimestamp(),
      };
      if (params.status === 'published' && !params.existingPublishedAt) {
        updatePayload.publishedAt = serverTimestamp();
      }
      await updateDoc(docRef, updatePayload);
      const snap = await getDoc(docRef);
      if (snap.exists()) return mapBlogDoc(snap.id, snap.data());
    } else {
      const createPayload: Record<string, unknown> = {
        blogId,
        slug,
        authorUid: params.authorUid,
        authorName: params.input.authorName.trim().slice(0, 120),
        authorEmail: params.authorEmail.trim().toLowerCase().slice(0, 160),
        authorProfile: params.input.authorProfile.trim().slice(0, 600),
        title,
        subtitle: params.input.subtitle.trim().slice(0, 280),
        category: params.input.category.trim().slice(0, 120) || 'Constitutional Commentary',
        intro: params.input.intro.trim().slice(0, 1200),
        content: params.input.content.trim().slice(0, 120000),
        tags: check.tags,
        featuredImageUrl: check.featuredImageUrl,
        featuredImagePath: (params.input.featuredImagePath || '').trim().slice(0, 300),
        featuredImageName: (params.input.featuredImageName || '').trim().slice(0, 180),
        featuredImageMimeType: (params.input.featuredImageMimeType || '').trim().slice(0, 80),
        readingTimeMinutes: check.readingTimeMinutes,
        wordCount: check.wordCount,
        status: params.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        publishedAt: params.status === 'published' ? serverTimestamp() : null,
      };
      await setDoc(docRef, createPayload);
      const snap = await getDoc(docRef);
      if (snap.exists()) return mapBlogDoc(snap.id, snap.data());
    }
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      params.existingId ? OperationType.UPDATE : OperationType.CREATE,
      `blogs/${blogId}`,
      'save daily blog'
    );
  }

  return {
    id: blogId,
    blogId,
    slug,
    authorUid: params.authorUid,
    authorName: params.input.authorName.trim(),
    authorEmail: params.authorEmail,
    authorProfile: params.input.authorProfile.trim(),
    title,
    subtitle: params.input.subtitle.trim(),
    category: params.input.category.trim() || 'Constitutional Commentary',
    intro: params.input.intro.trim(),
    content: params.input.content.trim(),
    tags: check.tags,
    featuredImageUrl: check.featuredImageUrl,
    featuredImagePath: params.input.featuredImagePath || '',
    featuredImageName: params.input.featuredImageName || '',
    featuredImageMimeType: params.input.featuredImageMimeType || '',
    readingTimeMinutes: check.readingTimeMinutes,
    wordCount: check.wordCount,
    status: params.status,
    createdAt: params.existingCreatedAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    publishedAt: params.status === 'published' ? new Date().toISOString() : null,
  };
}

export async function listAuthorBlogs(authorUid: string, maxCount = 50): Promise<BlogPost[]> {
  try {
    const q = query(
      collection(db, 'blogs'),
      where('authorUid', '==', authorUid),
      limit(Math.min(maxCount, 100))
    );
    const snap = await getDocs(q);
    return sortByDateDesc(snap.docs.map((d) => mapBlogDoc(d.id, d.data())));
  } catch (err) {
    throw logAndFormatFirestoreError(err, OperationType.LIST, 'blogs', 'load your blogs');
  }
}

export async function listPublishedBlogs(maxCount = 40): Promise<BlogPost[]> {
  try {
    const q = query(
      collection(db, 'blogs'),
      where('status', '==', 'published'),
      limit(Math.min(maxCount, 100))
    );
    const snap = await getDocs(q);
    return sortByDateDesc(snap.docs.map((d) => mapBlogDoc(d.id, d.data())));
  } catch (err) {
    throw logAndFormatFirestoreError(err, OperationType.LIST, 'blogs', 'load published daily blogs');
  }
}

export async function getPublishedBlogBySlug(slug: string): Promise<BlogPost | null> {
  try {
    const q = query(
      collection(db, 'blogs'),
      where('status', '==', 'published'),
      where('slug', '==', slug),
      limit(1)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      return mapBlogDoc(snap.docs[0].id, snap.docs[0].data());
    }
    // Fallback by direct document ID only when slug matches document ID format.
    // Non-existent or draft IDs return permission-denied under Firestore security rules; treat as not found.
    if (/^AILR-BLG-/i.test(slug)) {
      try {
        const direct = await getDoc(doc(db, 'blogs', slug));
        if (direct.exists() && direct.data().status === 'published') {
          return mapBlogDoc(direct.id, direct.data());
        }
      } catch {
        return null;
      }
    }
    return null;
  } catch (err) {
    throw logAndFormatFirestoreError(err, OperationType.GET, `blogs/${slug}`, 'load blog post');
  }
}

export async function listAllBlogsForFounder(maxCount = 100): Promise<BlogPost[]> {
  try {
    const q = query(collection(db, 'blogs'), limit(Math.min(maxCount, 200)));
    const snap = await getDocs(q);
    return sortByDateDesc(snap.docs.map((d) => mapBlogDoc(d.id, d.data())));
  } catch (err) {
    throw logAndFormatFirestoreError(err, OperationType.LIST, 'blogs', 'load all daily blogs');
  }
}

export async function updateBlogStatus(
  blogId: string,
  status: BlogStatus
): Promise<{ slug: string }> {
  try {
    const docRef = doc(db, 'blogs', blogId);
    const snap = await getDoc(docRef);
    const existingData = snap.exists() ? snap.data() : null;
    const existingSlug =
      typeof existingData?.slug === 'string' ? existingData.slug : '';
    const existingPublishedAt = existingData?.publishedAt || null;
    const existingTitle =
      typeof existingData?.title === 'string' ? existingData.title : 'blog';

    const payload: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    let resolvedSlug = existingSlug;

    if (status === 'published') {
      // Preserve original permanent URL and original publication timestamp if republished.
      if (!existingPublishedAt) {
        resolvedSlug = await ensureUniquePublishedSlug('blogs', existingTitle, blogId);
        payload.slug = resolvedSlug;
        payload.publishedAt = serverTimestamp();
      } else {
        resolvedSlug = existingSlug || (await ensureUniquePublishedSlug('blogs', existingTitle, blogId));
        if (!existingSlug) payload.slug = resolvedSlug;
      }
    }

    await updateDoc(docRef, payload);
    return { slug: resolvedSlug };
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      OperationType.UPDATE,
      `blogs/${blogId}`,
      'update blog status'
    );
  }
}

export async function deleteBlogPost(blogId: string, featuredImagePath?: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'blogs', blogId));
    if (featuredImagePath) {
      await deleteObject(storageRef(storage, featuredImagePath)).catch(() => undefined);
    }
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      OperationType.DELETE,
      `blogs/${blogId}`,
      'delete blog post'
    );
  }
}

export async function saveLegalNewsItem(params: {
  authorUid: string;
  authorEmail: string;
  existingId?: string;
  existingSlug?: string;
  existingStatus?: NewsStatus;
  existingCreatedAt?: string;
  existingPublishedAt?: string | null;
  status: NewsStatus;
  input: LegalNewsInputPayload;
}): Promise<LegalNewsItem> {
  const check = validateLegalNewsInput(params.input, params.status);
  if (!check.ok) throw new Error(check.error);

  const newsId = params.existingId || buildNewsId();
  const headline = params.input.headline.trim() || 'Untitled Legal News Draft';
  const wasEverPublished =
    Boolean(params.existingPublishedAt) || params.existingStatus === 'published';

  // Preserve the permanent URL whenever an already-published news story is edited or saved.
  // Only assign the final unique SEO slug when publishing for the first time.
  let slug: string;
  if (wasEverPublished && params.existingSlug) {
    slug = params.existingSlug;
  } else if (params.status === 'published') {
    slug = await ensureUniquePublishedSlug('legalNews', headline, newsId);
  } else {
    slug = params.existingSlug || buildContentSlug(headline, newsId);
  }

  const docRef = doc(db, 'legalNews', newsId);

  try {
    if (params.existingId) {
      const updatePayload: Record<string, unknown> = {
        slug,
        headline,
        summary: params.input.summary.trim().slice(0, 600),
        category: params.input.category.trim().slice(0, 120) || 'Supreme Court Updates',
        content: params.input.content.trim().slice(0, 100000),
        sourceName: params.input.sourceName.trim().slice(0, 160),
        sourceLinks: check.sourceLinks,
        originalPublicationDate:
          params.input.originalPublicationDate.trim().slice(0, 20) ||
          new Date().toISOString().slice(0, 10),
        authorName: params.input.authorName.trim().slice(0, 120),
        reporterDesignation: params.input.reporterDesignation.trim().slice(0, 140),
        tags: check.tags,
        featuredImageUrl: check.featuredImageUrl,
        featuredImagePath: (params.input.featuredImagePath || '').trim().slice(0, 300),
        featuredImageName: (params.input.featuredImageName || '').trim().slice(0, 180),
        featuredImageMimeType: (params.input.featuredImageMimeType || '').trim().slice(0, 80),
        wordCount: check.wordCount,
        status: params.status,
        updatedAt: serverTimestamp(),
      };
      if (params.status === 'published' && !params.existingPublishedAt) {
        updatePayload.publishedAt = serverTimestamp();
      }
      await updateDoc(docRef, updatePayload);
      const snap = await getDoc(docRef);
      if (snap.exists()) return mapNewsDoc(snap.id, snap.data());
    } else {
      const createPayload: Record<string, unknown> = {
        newsId,
        slug,
        authorUid: params.authorUid,
        authorName: params.input.authorName.trim().slice(0, 120),
        authorEmail: params.authorEmail.trim().toLowerCase().slice(0, 160),
        reporterDesignation: params.input.reporterDesignation.trim().slice(0, 140),
        headline,
        summary: params.input.summary.trim().slice(0, 600),
        category: params.input.category.trim().slice(0, 120) || 'Supreme Court Updates',
        content: params.input.content.trim().slice(0, 100000),
        sourceName: params.input.sourceName.trim().slice(0, 160),
        sourceLinks: check.sourceLinks,
        originalPublicationDate:
          params.input.originalPublicationDate.trim().slice(0, 20) ||
          new Date().toISOString().slice(0, 10),
        tags: check.tags,
        featuredImageUrl: check.featuredImageUrl,
        featuredImagePath: (params.input.featuredImagePath || '').trim().slice(0, 300),
        featuredImageName: (params.input.featuredImageName || '').trim().slice(0, 180),
        featuredImageMimeType: (params.input.featuredImageMimeType || '').trim().slice(0, 80),
        wordCount: check.wordCount,
        status: params.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        publishedAt: params.status === 'published' ? serverTimestamp() : null,
      };
      await setDoc(docRef, createPayload);
      const snap = await getDoc(docRef);
      if (snap.exists()) return mapNewsDoc(snap.id, snap.data());
    }
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      params.existingId ? OperationType.UPDATE : OperationType.CREATE,
      `legalNews/${newsId}`,
      'save legal news item'
    );
  }

  return {
    id: newsId,
    newsId,
    slug,
    authorUid: params.authorUid,
    authorName: params.input.authorName.trim(),
    authorEmail: params.authorEmail,
    reporterDesignation: params.input.reporterDesignation.trim(),
    headline,
    summary: params.input.summary.trim(),
    category: params.input.category.trim() || 'Supreme Court Updates',
    content: params.input.content.trim(),
    sourceName: params.input.sourceName.trim(),
    sourceLinks: check.sourceLinks,
    originalPublicationDate:
      params.input.originalPublicationDate.trim() || new Date().toISOString().slice(0, 10),
    tags: check.tags,
    featuredImageUrl: check.featuredImageUrl,
    featuredImagePath: params.input.featuredImagePath || '',
    featuredImageName: params.input.featuredImageName || '',
    featuredImageMimeType: params.input.featuredImageMimeType || '',
    wordCount: check.wordCount,
    status: params.status,
    createdAt: params.existingCreatedAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    publishedAt: params.status === 'published' ? new Date().toISOString() : null,
  };
}

export async function listAuthorNews(authorUid: string, maxCount = 50): Promise<LegalNewsItem[]> {
  try {
    const q = query(
      collection(db, 'legalNews'),
      where('authorUid', '==', authorUid),
      limit(Math.min(maxCount, 100))
    );
    const snap = await getDocs(q);
    return sortByDateDesc(snap.docs.map((d) => mapNewsDoc(d.id, d.data())));
  } catch (err) {
    throw logAndFormatFirestoreError(err, OperationType.LIST, 'legalNews', 'load your news items');
  }
}

export async function listPublishedNews(maxCount = 40): Promise<LegalNewsItem[]> {
  try {
    const q = query(
      collection(db, 'legalNews'),
      where('status', '==', 'published'),
      limit(Math.min(maxCount, 100))
    );
    const snap = await getDocs(q);
    return sortByDateDesc(snap.docs.map((d) => mapNewsDoc(d.id, d.data())));
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      OperationType.LIST,
      'legalNews',
      'load published legal news'
    );
  }
}

export async function getPublishedNewsBySlug(slug: string): Promise<LegalNewsItem | null> {
  try {
    const q = query(
      collection(db, 'legalNews'),
      where('status', '==', 'published'),
      where('slug', '==', slug),
      limit(1)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      return mapNewsDoc(snap.docs[0].id, snap.docs[0].data());
    }
    // Fallback by direct document ID only when slug matches document ID format.
    // Non-existent or draft IDs return permission-denied under Firestore security rules; treat as not found.
    if (/^AILR-NWS-/i.test(slug)) {
      try {
        const direct = await getDoc(doc(db, 'legalNews', slug));
        if (direct.exists() && direct.data().status === 'published') {
          return mapNewsDoc(direct.id, direct.data());
        }
      } catch {
        return null;
      }
    }
    return null;
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      OperationType.GET,
      `legalNews/${slug}`,
      'load legal news item'
    );
  }
}

export async function listAllNewsForFounder(maxCount = 100): Promise<LegalNewsItem[]> {
  try {
    const q = query(collection(db, 'legalNews'), limit(Math.min(maxCount, 200)));
    const snap = await getDocs(q);
    return sortByDateDesc(snap.docs.map((d) => mapNewsDoc(d.id, d.data())));
  } catch (err) {
    throw logAndFormatFirestoreError(err, OperationType.LIST, 'legalNews', 'load all legal news');
  }
}

export async function updateNewsStatus(
  newsId: string,
  status: NewsStatus
): Promise<{ slug: string }> {
  try {
    const docRef = doc(db, 'legalNews', newsId);
    const snap = await getDoc(docRef);
    const existingData = snap.exists() ? snap.data() : null;
    const existingSlug =
      typeof existingData?.slug === 'string' ? existingData.slug : '';
    const existingPublishedAt = existingData?.publishedAt || null;
    const existingHeadline =
      typeof existingData?.headline === 'string' ? existingData.headline : 'legal-news';

    const payload: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    let resolvedSlug = existingSlug;

    if (status === 'published') {
      // Preserve original permanent URL and original publication timestamp if republished.
      if (!existingPublishedAt) {
        resolvedSlug = await ensureUniquePublishedSlug('legalNews', existingHeadline, newsId);
        payload.slug = resolvedSlug;
        payload.publishedAt = serverTimestamp();
      } else {
        resolvedSlug = existingSlug || (await ensureUniquePublishedSlug('legalNews', existingHeadline, newsId));
        if (!existingSlug) payload.slug = resolvedSlug;
      }
    }

    await updateDoc(docRef, payload);
    return { slug: resolvedSlug };
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      OperationType.UPDATE,
      `legalNews/${newsId}`,
      'update legal news status'
    );
  }
}

export async function deleteLegalNewsItem(
  newsId: string,
  featuredImagePath?: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'legalNews', newsId));
    if (featuredImagePath) {
      await deleteObject(storageRef(storage, featuredImagePath)).catch(() => undefined);
    }
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      OperationType.DELETE,
      `legalNews/${newsId}`,
      'delete legal news item'
    );
  }
}
