import { auth, FIREBASE_PROJECT_ID, FIREBASE_STORAGE_BUCKET } from './firebase';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  code: string;
  operationType: OperationType;
  path: string | null;
  uid: string | null;
  authInfo: {
    userId: string | null;
    email: string | null;
    emailVerified: boolean | null;
    isAnonymous: boolean | null;
    tenantId: string | null;
    providerInfo: Array<{ providerId: string | null; email: string | null }>;
  };
}

export function extractFirebaseErrorCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    return String((err as { code?: unknown }).code || '');
  }
  return '';
}

export function isPermissionDeniedError(err: unknown): boolean {
  const code = extractFirebaseErrorCode(err);
  if (code.includes('permission-denied')) return true;
  if (err instanceof Error && /permission[-_ ]denied|insufficient permissions/i.test(err.message)) {
    return true;
  }
  return false;
}

export function isStorageConfigurationError(err: unknown): boolean {
  const code = extractFirebaseErrorCode(err);
  return (
    code === 'storage/unknown' ||
    code === 'storage/unauthorized' ||
    code === 'storage/bucket-not-found' ||
    code === 'storage/project-not-found' ||
    code === 'storage/unauthenticated'
  );
}

export function formatWorkspaceFirebaseError(err: unknown, contextLabel = 'workspace operation'): string {
  const code = extractFirebaseErrorCode(err);

  if (code.includes('permission-denied')) {
    return `Cloud Firestore access was denied during ${contextLabel}. Ensure firestore.rules are deployed to Firebase project "${FIREBASE_PROJECT_ID}" and you are signed in as the authorized account.`;
  }
  if (code === 'storage/unauthorized' || code === 'storage/unauthenticated') {
    return `Firebase Storage rejected this upload. Deploy storage.rules to bucket "${FIREBASE_STORAGE_BUCKET}" so authenticated owners can access users/{uid}/files/{fileId}/.`;
  }
  if (
    code === 'storage/unknown' ||
    code === 'storage/bucket-not-found' ||
    code === 'storage/project-not-found'
  ) {
    return `Firebase Storage is not initialized or reachable on bucket "${FIREBASE_STORAGE_BUCKET}". Enable Firebase Storage in Firebase Console for "${FIREBASE_PROJECT_ID}" and deploy storage.rules to store real file binaries.`;
  }
  if (code === 'storage/canceled') {
    return 'File upload was canceled.';
  }
  if (code === 'storage/quota-exceeded') {
    return 'Firebase Storage quota has been exceeded.';
  }
  if (code.includes('unavailable')) {
    return 'Cloud Firestore is temporarily unreachable. Check your network connection and retry.';
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return `Unable to complete ${contextLabel}.`;
}

export function buildFirestoreErrorInfo(
  err: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  const current = auth.currentUser;
  return {
    error: err instanceof Error ? err.message : String(err),
    code: extractFirebaseErrorCode(err),
    operationType,
    path,
    uid: current?.uid ?? null,
    authInfo: {
      userId: current?.uid ?? null,
      email: current?.email ?? null,
      emailVerified: current?.emailVerified ?? null,
      isAnonymous: current?.isAnonymous ?? null,
      tenantId: current?.tenantId ?? null,
      providerInfo:
        current?.providerData?.map((provider) => ({
          providerId: provider.providerId ?? null,
          email: provider.email ?? null,
        })) ?? [],
    },
  };
}

export function logAndFormatFirestoreError(
  err: unknown,
  operationType: OperationType,
  path: string | null,
  contextLabel: string
): Error {
  if (isPermissionDeniedError(err)) {
    const info = buildFirestoreErrorInfo(err, operationType, path);
    console.error('Firestore Error:', JSON.stringify(info));
  }
  return new Error(formatWorkspaceFirebaseError(err, contextLabel));
}
