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
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref as storageRef,
  uploadBytesResumable,
} from 'firebase/storage';
import { updateProfile } from 'firebase/auth';
import { resolveApiUrl } from './api';
import { auth, db, storage } from './firebase';
import {
  formatWorkspaceFirebaseError,
  logAndFormatFirestoreError,
  OperationType,
} from './firestoreError';
import type {
  InviteableTeamRole,
  NoteColorKey,
  TeamInvitation,
  TeamInvitationStatus,
  WorkspaceFile,
  WorkspaceFolder,
  WorkspaceNote,
  WorkspaceTeamMember,
  WorkspaceUserProfile,
} from './workspaceTypes';
import {
  buildWorkspaceStoragePath,
  canAcceptTeamInvitation,
  generateInvitationToken,
  INVITATION_TTL_MS,
  isPlaceholderAuthorName,
  validateUploadFile,
} from './workspaceUtils';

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
    displayName: typeof data.displayName === 'string' ? data.displayName : '',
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
    invitationId: typeof data.invitationId === 'string' ? data.invitationId : undefined,
    acceptedByUid: typeof data.acceptedByUid === 'string' ? data.acceptedByUid : null,
    invitedAt: toDateOrNull(data.invitedAt),
    updatedAt: toDateOrNull(data.updatedAt),
  };
}

function mapTeamInvitationDoc(id: string, data: DocumentData): TeamInvitation {
  const statusRaw = data.status;
  const status: TeamInvitationStatus =
    statusRaw === 'accepted' || statusRaw === 'rejected' || statusRaw === 'revoked'
      ? statusRaw
      : 'pending';
  return {
    id,
    invitationId: typeof data.invitationId === 'string' && data.invitationId ? data.invitationId : id,
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : '',
    ownerName: typeof data.ownerName === 'string' ? data.ownerName : 'Workspace Owner',
    ownerEmail: typeof data.ownerEmail === 'string' ? data.ownerEmail : '',
    memberId: typeof data.memberId === 'string' ? data.memberId : '',
    inviteeName: typeof data.inviteeName === 'string' ? data.inviteeName : '',
    inviteeEmail: typeof data.inviteeEmail === 'string' ? data.inviteeEmail : '',
    role: data.role === 'Viewer' ? 'Viewer' : 'Editor',
    status,
    token: typeof data.token === 'string' ? data.token : '',
    expiresAt: toDateOrNull(data.expiresAt),
    acceptedByUid: typeof data.acceptedByUid === 'string' ? data.acceptedByUid : null,
    acceptedAt: toDateOrNull(data.acceptedAt),
    createdAt: toDateOrNull(data.createdAt),
    updatedAt: toDateOrNull(data.updatedAt),
  };
}

export async function ensureWorkspaceUserProfile(params: {
  uid: string;
  email: string;
  displayName?: string;
}): Promise<void> {
  const cleanName = (params.displayName || '').trim();
  if (isPlaceholderAuthorName(cleanName)) {
    return;
  }
  const userRef = doc(db, 'users', params.uid);
  try {
    const existing = await getDoc(userRef);
    if (!existing.exists()) {
      await setDoc(userRef, {
        uid: params.uid,
        displayName: cleanName.slice(0, 120),
        email: params.email,
        plan: 'free',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (isPlaceholderAuthorName(String(existing.data()?.displayName || ''))) {
      await updateDoc(userRef, {
        displayName: cleanName.slice(0, 120),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      OperationType.WRITE,
      `users/${params.uid}`,
      'initializing workspace profile'
    );
  }
}

export async function updateWorkspaceDisplayName(
  uid: string,
  displayName: string,
  email?: string
): Promise<void> {
  const clean = displayName.trim();
  if (!clean || clean.length < 2 || clean.length > 120) {
    throw new Error('Full name must be between 2 and 120 characters.');
  }
  if (isPlaceholderAuthorName(clean)) {
    throw new Error('Please enter your actual full name.');
  }
  const userRef = doc(db, 'users', uid);
  try {
    const existing = await getDoc(userRef);
    if (existing.exists()) {
      await updateDoc(userRef, {
        displayName: clean,
        updatedAt: serverTimestamp(),
      });
    } else {
      const resolvedEmail = (email || auth.currentUser?.email || '').trim();
      if (!resolvedEmail) {
        throw new Error('Account email is required to initialize your profile.');
      }
      await setDoc(userRef, {
        uid,
        displayName: clean,
        email: resolvedEmail,
        plan: 'free',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    if (auth.currentUser && auth.currentUser.uid === uid) {
      await updateProfile(auth.currentUser, { displayName: clean }).catch(() => {});
    }
  } catch (err) {
    throw new Error(formatWorkspaceFirebaseError(err, 'updating author full name'));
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

export function subscribeSentTeamInvitations(
  ownerUid: string,
  onData: (invitations: TeamInvitation[]) => void,
  onError: (msg: string) => void
): () => void {
  const q = query(
    collection(db, 'teamInvitations'),
    where('ownerUid', '==', ownerUid),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapTeamInvitationDoc(d.id, d.data()))
        .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
      onData(items);
    },
    (err) => {
      onError(formatWorkspaceFirebaseError(err, 'loading sent workspace invitations'));
    }
  );
}

export function subscribeReceivedTeamInvitations(
  inviteeEmail: string,
  onData: (invitations: TeamInvitation[]) => void,
  onError: (msg: string) => void
): () => void {
  const cleanEmail = inviteeEmail.trim().toLowerCase();
  if (!cleanEmail) {
    onData([]);
    return () => {};
  }
  const q = query(
    collection(db, 'teamInvitations'),
    where('inviteeEmail', '==', cleanEmail),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapTeamInvitationDoc(d.id, d.data()))
        .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
      onData(items);
    },
    (err) => {
      onError(formatWorkspaceFirebaseError(err, 'loading received team invitations'));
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
  notesInFolder: WorkspaceNote[],
  mode: 'unfile' | 'delete_all' = 'unfile'
): Promise<void> {
  try {
    if (mode === 'delete_all') {
      for (const file of filesInFolder) {
        if (file.storagePath) {
          try {
            await deleteObject(storageRef(storage, file.storagePath));
          } catch (storageErr) {
            const code = (storageErr as { code?: string })?.code || '';
            if (code !== 'storage/object-not-found') {
              throw new Error(
                formatWorkspaceFirebaseError(storageErr, `removing "${file.name}" from storage`)
              );
            }
          }
        }
      }
    }

    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
    for (const file of filesInFolder) {
      const ref = doc(db, 'users', uid, 'files', file.id);
      if (mode === 'delete_all') {
        ops.push((b) => b.delete(ref));
      } else {
        ops.push((b) => b.update(ref, { folderId: null, updatedAt: serverTimestamp() }));
      }
    }
    for (const note of notesInFolder) {
      const ref = doc(db, 'users', uid, 'notes', note.id);
      if (mode === 'delete_all') {
        ops.push((b) => b.delete(ref));
      } else {
        ops.push((b) => b.update(ref, { folderId: null, updatedAt: serverTimestamp() }));
      }
    }
    ops.push((b) => b.delete(doc(db, 'users', uid, 'folders', folderId)));

    // Commit in <=400-operation Firestore batches
    for (let i = 0; i < ops.length; i += 400) {
      const chunk = ops.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const apply of chunk) apply(batch);
      await batch.commit();
    }
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      OperationType.DELETE,
      `users/${uid}/folders/${folderId}`,
      'deleting folder'
    );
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
  const objectPath = buildWorkspaceStoragePath(params.uid, fileDocRef.id, params.file.name);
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
// TEAM MEMBERS & TEAM INVITATIONS CRUD
// ==========================================
export async function inviteWorkspaceTeamMember(
  uid: string,
  input: {
    name: string;
    email: string;
    role: InviteableTeamRole;
    ownerName: string;
    ownerEmail: string;
  }
): Promise<{ memberId: string; invitationId: string; token: string }> {
  const memberRef = doc(collection(db, 'users', uid, 'teamMembers'));
  const invitationRef = doc(collection(db, 'teamInvitations'));
  const token = generateInvitationToken();
  const expiresAt = Timestamp.fromMillis(Date.now() + INVITATION_TTL_MS);
  const cleanEmail = input.email.trim().toLowerCase();
  const cleanName = input.name.trim();

  try {
    const batch = writeBatch(db);
    batch.set(memberRef, {
      name: cleanName,
      email: cleanEmail,
      role: input.role,
      status: 'pending',
      invitationId: invitationRef.id,
      invitedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(invitationRef, {
      invitationId: invitationRef.id,
      ownerUid: uid,
      ownerName: (input.ownerName || 'Workspace Owner').trim().slice(0, 120),
      ownerEmail: input.ownerEmail.trim().toLowerCase(),
      memberId: memberRef.id,
      inviteeName: cleanName,
      inviteeEmail: cleanEmail,
      role: input.role,
      status: 'pending',
      token,
      expiresAt,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return { memberId: memberRef.id, invitationId: invitationRef.id, token };
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      OperationType.CREATE,
      `teamInvitations/${invitationRef.id}`,
      'creating team invitation'
    );
  }
}

export async function updateWorkspaceTeamMember(
  uid: string,
  memberId: string,
  input: {
    name: string;
    email: string;
    role: InviteableTeamRole;
    status: 'pending' | 'revoked';
    invitationId?: string;
  }
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid, 'teamMembers', memberId), {
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      role: input.role,
      status: input.status,
      updatedAt: serverTimestamp(),
    });

    if (input.invitationId && input.status === 'revoked') {
      const invRef = doc(db, 'teamInvitations', input.invitationId);
      const invSnap = await getDoc(invRef);
      if (invSnap.exists() && invSnap.data()?.ownerUid === uid) {
        batch.update(invRef, {
          status: 'revoked',
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      OperationType.UPDATE,
      `users/${uid}/teamMembers/${memberId}`,
      'updating team member'
    );
  }
}

export async function revokeWorkspaceInvitation(params: {
  ownerUid: string;
  memberId: string;
  invitationId?: string;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', params.ownerUid, 'teamMembers', params.memberId), {
      status: 'revoked',
      updatedAt: serverTimestamp(),
    });
    if (params.invitationId) {
      const invRef = doc(db, 'teamInvitations', params.invitationId);
      const invSnap = await getDoc(invRef);
      if (invSnap.exists() && invSnap.data()?.ownerUid === params.ownerUid) {
        batch.update(invRef, {
          status: 'revoked',
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      OperationType.UPDATE,
      `users/${params.ownerUid}/teamMembers/${params.memberId}`,
      'revoking team invitation'
    );
  }
}

export async function removeWorkspaceTeamMember(
  uid: string,
  member: Pick<WorkspaceTeamMember, 'id' | 'invitationId'> | string
): Promise<void> {
  const memberId = typeof member === 'string' ? member : member.id;
  const invitationId = typeof member === 'string' ? undefined : member.invitationId;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'teamMembers', memberId));
    if (invitationId) {
      const invRef = doc(db, 'teamInvitations', invitationId);
      const invSnap = await getDoc(invRef);
      if (invSnap.exists() && invSnap.data()?.ownerUid === uid) {
        batch.delete(invRef);
      }
    }
    await batch.commit();
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      OperationType.DELETE,
      `users/${uid}/teamMembers/${memberId}`,
      'removing team member'
    );
  }
}

export async function acceptTeamInvitation(params: {
  invitationId: string;
  tokenInput?: string;
  currentUid: string;
  currentEmail: string;
}): Promise<{ invitation: TeamInvitation; syncedServerMember: boolean }> {
  const cleanId = params.invitationId.trim();
  if (!cleanId) {
    throw new Error('Invitation ID is required.');
  }

  const invRef = doc(db, 'teamInvitations', cleanId);
  let snap;
  try {
    snap = await getDoc(invRef);
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      OperationType.GET,
      `teamInvitations/${cleanId}`,
      'reading team invitation'
    );
  }

  if (!snap.exists()) {
    throw new Error(
      'Invitation not found or not authorized for your signed-in account.'
    );
  }

  const invitation = mapTeamInvitationDoc(snap.id, snap.data());
  const check = canAcceptTeamInvitation({
    invitation,
    authenticatedEmail: params.currentEmail,
    tokenInput: params.tokenInput,
  });
  if (!check.ok) {
    throw new Error(check.error);
  }

  // Try optional trusted Admin SDK endpoint first so owner's teamMembers doc can also transition to active
  const idToken = await auth.currentUser?.getIdToken().catch(() => null);
  if (idToken) {
    try {
      const res = await fetch(resolveApiUrl('/api/workspace/invitations/accept'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          invitationId: cleanId,
          token: params.tokenInput ?? invitation.token,
        }),
      });
      if (res.ok) {
        return {
          invitation: { ...invitation, status: 'accepted', acceptedByUid: params.currentUid },
          syncedServerMember: true,
        };
      }
      if (res.status >= 400 && res.status < 500) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Invitation acceptance rejected.');
      }
    } catch (apiErr) {
      if (apiErr instanceof Error && /rejected|expired|revoked|match|belongs/i.test(apiErr.message)) {
        throw apiErr;
      }
      // 503 IAM_OR_ADC_UNAVAILABLE or static mode -> proceed with rules-verified Firestore write
    }
  }

  try {
    await updateDoc(invRef, {
      status: 'accepted',
      acceptedByUid: params.currentUid,
      acceptedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      invitation: { ...invitation, status: 'accepted', acceptedByUid: params.currentUid },
      syncedServerMember: false,
    };
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      OperationType.UPDATE,
      `teamInvitations/${cleanId}`,
      'accepting team invitation'
    );
  }
}

export async function rejectTeamInvitation(params: {
  invitationId: string;
  currentEmail: string;
}): Promise<void> {
  const cleanId = params.invitationId.trim();
  const invRef = doc(db, 'teamInvitations', cleanId);
  try {
    const snap = await getDoc(invRef);
    if (!snap.exists()) {
      throw new Error('Invitation not found or not authorized for your account.');
    }
    const invitation = mapTeamInvitationDoc(snap.id, snap.data());
    if (invitation.inviteeEmail.toLowerCase() !== params.currentEmail.trim().toLowerCase()) {
      throw new Error('You may only decline invitations addressed to your signed-in email.');
    }
    if (invitation.status !== 'pending') {
      throw new Error(`Invitation is already ${invitation.status}.`);
    }
    await updateDoc(invRef, {
      status: 'rejected',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    throw logAndFormatFirestoreError(
      err,
      OperationType.UPDATE,
      `teamInvitations/${cleanId}`,
      'declining team invitation'
    );
  }
}
