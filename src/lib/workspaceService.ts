import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref as storageRef,
  uploadBytesResumable,
} from 'firebase/storage';
import { db, storage } from './firebase';
import {
  buildFirestoreErrorInfo,
  formatWorkspaceFirebaseError,
  OperationType,
} from './firestoreError';
import type {
  InviteableTeamRole,
  NoteColorKey,
  WorkspaceFile,
  WorkspaceFolder,
  WorkspaceNote,
  WorkspaceTeamMember,
  WorkspaceUserProfile,
} from './workspaceTypes';
import { validateUploadFile } from './workspaceUtils';

function toDateOrNull(val: unknown): Date | null {
  if (val instanceof Timestamp) return val.toDate();
  if (val instanceof Date) return val;
  if (typeof val === 'string' && val) {
    const parsed = new Date(val);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

function mapUserDoc(uid: string, data: DocumentData): WorkspaceUserProfile {
  return {
    uid: typeof data.uid === 'string' ? data.uid : uid,
    displayName: typeof data.displayName === 'string' ? data.displayName : 'Author',
    email: typeof data.email === 'string' ? data.email : '',
    plan: data.plan === 'pro' || data.plan === 'standard' ? data.plan : 'free',
    createdAt: toDateOrNull(data.createdAt),
    updatedAt: toDateOrNull(data.updatedAt),
  };
}

function mapFolderDoc(id: string, data: DocumentData): WorkspaceFolder {
  return {
    id,
    name: typeof data.name === 'string' ? data.name : 'Untitled Folder',
    description: typeof data.description === 'string' ? data.description : '',
    color: typeof data.color === 'string' ? data.color : 'navy',
    createdAt: toDateOrNull(data.createdAt),
    updatedAt: toDateOrNull(data.updatedAt),
  };
}

function mapFileDoc(id: string, data: DocumentData): WorkspaceFile {
  return {
    id,
    name: typeof data.name === 'string' ? data.name : 'Untitled File',
    originalName: typeof data.originalName === 'string' ? data.originalName : '',
    fileType: data.fileType || 'Document',
    mimeType: typeof data.mimeType === 'string' ? data.mimeType : 'application/octet-stream',
    size: typeof data.size === 'number' ? data.size : 0,
    folderId: typeof data.folderId === 'string' ? data.folderId : null,
    downloadURL: typeof data.downloadURL === 'string' ? data.downloadURL : '',
    storagePath: typeof data.storagePath === 'string' ? data.storagePath : '',
    createdAt: toDateOrNull(data.createdAt),
    updatedAt: toDateOrNull(data.updatedAt),
  };
}

function mapNoteDoc(id: string, data: DocumentData): WorkspaceNote {
  const color = data.color;
  const safeColor: NoteColorKey =
    color === 'slate' || color === 'amber' || color === 'sage' || color === 'rose'
      ? color
      : 'ivory';
  return {
    id,
    title: typeof data.title === 'string' ? data.title : 'Untitled Note',
    content: typeof data.content === 'string' ? data.content : '',
    color: safeColor,
    isPinned: Boolean(data.isPinned),
    folderId: typeof data.folderId === 'string' ? data.folderId : null,
    createdAt: toDateOrNull(data.createdAt),
    updatedAt: toDateOrNull(data.updatedAt),
  };
}

function mapTeamMemberDoc(id: string, data: DocumentData): WorkspaceTeamMember {
  const role =
    data.role === 'Owner' || data.role === 'Admin' || data.role === 'Viewer'
      ? data.role
      : 'Editor';
  const status =
    data.status === 'active' || data.status === 'revoked' ? data.status : 'pending';
  return {
    id,
    name: typeof data.name === 'string' ? data.name : '',
    email: typeof data.email === 'string' ? data.email : '',
    role,
    status,
    invitedAt: toDateOrNull(data.invitedAt),
    updatedAt: toDateOrNull(data.updatedAt),
  };
}

export async function ensureWorkspaceUserProfile(params: {
  uid: string;
  email: string;
  displayName?: string;
}): Promise<void> {
  const userRef = doc(db, 'users', params.uid);
  try {
    const existing = await getDoc(userRef);
    if (!existing.exists()) {
      const derivedName =
        (params.displayName || '').trim() ||
        params.email.split('@')[0]?.replace(/[._-]+/g, ' ').trim() ||
        'JurisNova Author';
      await setDoc(userRef, {
        uid: params.uid,
        displayName: derivedName.slice(0, 120),
        email: params.email,
        plan: 'free',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    console.warn('ensureWorkspaceUserProfile:', buildFirestoreErrorInfo(err, OperationType.WRITE, `users/${params.uid}`));
    throw new Error(formatWorkspaceFirebaseError(err, 'initializing workspace profile'));
  }
}

export async function updateWorkspaceDisplayName(uid: string, displayName: string): Promise<void> {
  const clean = displayName.trim();
  if (!clean || clean.length > 120) {
    throw new Error('Display name must be between 1 and 120 characters.');
  }
  const userRef = doc(db, 'users', uid);
  try {
    await updateDoc(userRef, {
      displayName: clean,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'updating workspace display name'));
  }
}

export function subscribeWorkspaceUserProfile(
  uid: string,
  onData: (profile: WorkspaceUserProfile | null) => void,
  onError: (msg: string) => void
): () => void {
  const userRef = doc(db, 'users', uid);
  return onSnapshot(
    userRef,
    (snap) => {
      onData(snap.exists() ? mapUserDoc(uid, snap.data()) : null);
    },
    (err) => {
      onError(formatWorkspaceFirebaseError(err, 'loading account profile'));
    }
  );
}

export function subscribeFolders(
  uid: string,
  onData: (folders: WorkspaceFolder[]) => void,
  onError: (msg: string) => void
): () => void {
  const q = query(collection(db, 'users', uid, 'folders'), orderBy('createdAt', 'desc'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => mapFolderDoc(d.id, d.data())));
    },
    (err) => {
      onError(formatWorkspaceFirebaseError(err, 'loading folders'));
    }
  );
}

export function subscribeFiles(
  uid: string,
  onData: (files: WorkspaceFile[]) => void,
  onError: (msg: string) => void
): () => void {
  const q = query(collection(db, 'users', uid, 'files'), orderBy('createdAt', 'desc'), limit(250));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => mapFileDoc(d.id, d.data())));
    },
    (err) => {
      onError(formatWorkspaceFirebaseError(err, 'loading files'));
    }
  );
}

export function subscribeNotes(
  uid: string,
  onData: (notes: WorkspaceNote[]) => void,
  onError: (msg: string) => void
): () => void {
  const q = query(collection(db, 'users', uid, 'notes'), orderBy('updatedAt', 'desc'), limit(250));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => mapNoteDoc(d.id, d.data())));
    },
    (err) => {
      onError(formatWorkspaceFirebaseError(err, 'loading notes'));
    }
  );
}

export function subscribeTeamMembers(
  uid: string,
  onData: (members: WorkspaceTeamMember[]) => void,
  onError: (msg: string) => void
): () => void {
  const q = query(collection(db, 'users', uid, 'teamMembers'), orderBy('invitedAt', 'desc'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => mapTeamMemberDoc(d.id, d.data())));
    },
    (err) => {
      onError(formatWorkspaceFirebaseError(err, 'loading team members'));
    }
  );
}

// ==========================================
// FOLDERS CRUD
// ==========================================
export async function createWorkspaceFolder(
  uid: string,
  input: { name: string; description: string; color: string }
): Promise<string> {
  const name = input.name.trim();
  if (!name || name.length > 100) {
    throw new Error('Folder name must be between 1 and 100 characters.');
  }
  try {
    const ref = await addDoc(collection(db, 'users', uid, 'folders'), {
      name,
      description: input.description.trim().slice(0, 500),
      color: input.color || 'navy',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'creating folder'));
  }
}

export async function updateWorkspaceFolder(
  uid: string,
  folderId: string,
  input: { name: string; description: string; color: string }
): Promise<void> {
  const name = input.name.trim();
  if (!name || name.length > 100) {
    throw new Error('Folder name must be between 1 and 100 characters.');
  }
  try {
    await updateDoc(doc(db, 'users', uid, 'folders', folderId), {
      name,
      description: input.description.trim().slice(0, 500),
      color: input.color || 'navy',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'updating folder'));
  }
}

export async function deleteWorkspaceFolder(
  uid: string,
  folderId: string,
  filesInFolder: WorkspaceFile[],
  notesInFolder: WorkspaceNote[]
): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const file of filesInFolder) {
      batch.update(doc(db, 'users', uid, 'files', file.id), {
        folderId: null,
        updatedAt: serverTimestamp(),
      });
    }
    for (const note of notesInFolder) {
      batch.update(doc(db, 'users', uid, 'notes', note.id), {
        folderId: null,
        updatedAt: serverTimestamp(),
      });
    }
    batch.delete(doc(db, 'users', uid, 'folders', folderId));
    await batch.commit();
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'deleting folder'));
  }
}

// ==========================================
// FILES UPLOAD & CRUD
// ==========================================
export async function uploadWorkspaceFile(params: {
  uid: string;
  file: File;
  displayName?: string;
  folderId: string | null;
  onProgress?: (percent: number) => void;
}): Promise<string> {
  const validation = validateUploadFile(params.file);
  if (!validation.ok) {
    throw new Error(validation.error);
  }

  const fileDocRef = doc(collection(db, 'users', params.uid, 'files'));
  const sanitizedFileName = params.file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
  const objectPath = `users/${params.uid}/files/${fileDocRef.id}_${sanitizedFileName}`;
  const objectRef = storageRef(storage, objectPath);

  let downloadURL: string;
  try {
    downloadURL = await new Promise<string>((resolve, reject) => {
      const task = uploadBytesResumable(objectRef, params.file, {
        contentType: validation.mimeType,
      });
      task.on(
        'state_changed',
        (snapshot) => {
          if (snapshot.totalBytes > 0 && params.onProgress) {
            const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
            params.onProgress(pct);
          }
        },
        (error) => reject(error),
        async () => {
          try {
            const url = await getDownloadURL(task.snapshot.ref);
            resolve(url);
          } catch (urlErr) {
            reject(urlErr);
          }
        }
      );
    });
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'uploading file to Firebase Storage'));
  }

  const finalName = (params.displayName || params.file.name).trim().slice(0, 200) || params.file.name;

  try {
    await setDoc(fileDocRef, {
      name: finalName,
      originalName: params.file.name.slice(0, 240),
      fileType: validation.fileType,
      mimeType: validation.mimeType,
      size: params.file.size,
      folderId: params.folderId,
      downloadURL,
      storagePath: objectPath,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return fileDocRef.id;
  } catch (err) {
    // Clean up orphaned storage blob if metadata save fails
    await deleteObject(objectRef).catch(() => {});
    throw new Error(formatWorkspaceFirebaseError(err, 'saving uploaded file metadata'));
  }
}

export async function moveWorkspaceFile(
  uid: string,
  fileId: string,
  nextFolderId: string | null
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid, 'files', fileId), {
      folderId: nextFolderId,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'moving file'));
  }
}

export async function deleteWorkspaceFile(uid: string, file: WorkspaceFile): Promise<void> {
  if (file.storagePath) {
    try {
      await deleteObject(storageRef(storage, file.storagePath));
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code !== 'storage/object-not-found') {
        throw new Error(formatWorkspaceFirebaseError(err, 'removing file binary from storage'));
      }
    }
  }
  try {
    await deleteDoc(doc(db, 'users', uid, 'files', file.id));
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'deleting file record'));
  }
}

// ==========================================
// NOTES CRUD
// ==========================================
export async function createWorkspaceNote(
  uid: string,
  input: {
    title: string;
    content: string;
    color: NoteColorKey;
    isPinned: boolean;
    folderId: string | null;
  }
): Promise<string> {
  const title = input.title.trim();
  if (!title || title.length > 200) {
    throw new Error('Note title must be between 1 and 200 characters.');
  }
  try {
    const ref = await addDoc(collection(db, 'users', uid, 'notes'), {
      title,
      content: input.content.slice(0, 100000),
      color: input.color,
      isPinned: Boolean(input.isPinned),
      folderId: input.folderId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'creating note'));
  }
}

export async function updateWorkspaceNote(
  uid: string,
  noteId: string,
  patch: Partial<{
    title: string;
    content: string;
    color: NoteColorKey;
    isPinned: boolean;
    folderId: string | null;
  }>
): Promise<void> {
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.title !== undefined) {
    const clean = patch.title.trim();
    if (!clean || clean.length > 200) {
      throw new Error('Note title must be between 1 and 200 characters.');
    }
    payload.title = clean;
  }
  if (patch.content !== undefined) payload.content = patch.content.slice(0, 100000);
  if (patch.color !== undefined) payload.color = patch.color;
  if (patch.isPinned !== undefined) payload.isPinned = Boolean(patch.isPinned);
  if (patch.folderId !== undefined) payload.folderId = patch.folderId;

  try {
    await updateDoc(doc(db, 'users', uid, 'notes', noteId), payload);
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'saving note'));
  }
}

export async function deleteWorkspaceNote(uid: string, noteId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'notes', noteId));
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'deleting note'));
  }
}

// ==========================================
// TEAM MEMBERS CRUD
// ==========================================
export async function inviteWorkspaceTeamMember(
  uid: string,
  input: { name: string; email: string; role: InviteableTeamRole }
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'users', uid, 'teamMembers'), {
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      role: input.role,
      status: 'pending',
      invitedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'recording team invitation'));
  }
}

export async function updateWorkspaceTeamMember(
  uid: string,
  memberId: string,
  input: { name: string; email: string; role: InviteableTeamRole; status: 'pending' | 'revoked' }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid, 'teamMembers', memberId), {
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      role: input.role,
      status: input.status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'updating team member'));
  }
}

export async function removeWorkspaceTeamMember(uid: string, memberId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'teamMembers', memberId));
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'removing team member'));
  }
}
