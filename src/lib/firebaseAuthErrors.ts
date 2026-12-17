import type { UserProfile } from './api';

const INVALID_CREDENTIALS_CODES = new Set([
  'auth/invalid-credential',
  'auth/wrong-password',
  'auth/user-not-found',
  'auth/invalid-login-credentials',
  'auth/invalid-email',
]);

export function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  if (INVALID_CREDENTIALS_CODES.has(code)) {
    return 'Email or password is incorrect';
  }
  if (code === 'auth/email-already-in-use') {
    return 'User already exists. Please sign in';
  }
  if (code === 'auth/weak-password') {
    return 'Password should be at least 6 characters.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Please try again later.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password authentication is not enabled in Firebase Console yet.';
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return 'Authentication failed.';
}

export function buildFirebaseUserProfile(firebaseUser: {
  uid: string;
  email: string | null;
}): UserProfile {
  const email = firebaseUser.email || '';
  return {
    id: 0,
    firebaseUid: firebaseUser.uid,
    email,
    fullName: 'Author',
    role: 'author',
    permissions: [],
    affiliation: '',
    bio: '',
    status: 'active',
  };
}
