import type { UserProfile } from './api';
import { BRAND, type EditorialPermission, type UserRole } from './constants';

const DESIGNATED_FOUNDER_EMAIL = 'kunal2005singhh@gmail.com';
const ALLOWED_EDITORIAL_ROLES = new Set<UserRole>(['managing_editor', 'editor', 'reviewer']);
const ALLOWED_PERMISSIONS = new Set<EditorialPermission>([
  'research_paper_editor',
  'legal_article_editor',
  'blog_editor',
  'reviewer',
  'managing_editor',
]);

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

export function buildFirebaseUserProfile(
  firebaseUser: {
    uid: string;
    email: string | null;
    emailVerified?: boolean;
    displayName?: string | null;
  },
  claims?: Record<string, unknown>
): UserProfile {
  const email = (firebaseUser.email || '').trim().toLowerCase();
  const emailVerified = firebaseUser.emailVerified === true;
  const isVerifiedFounder =
    claims?.founder === true &&
    emailVerified &&
    email === DESIGNATED_FOUNDER_EMAIL;

  let role: UserRole = 'author';
  if (isVerifiedFounder) {
    role = 'founder';
  } else if (
    typeof claims?.role === 'string' &&
    ALLOWED_EDITORIAL_ROLES.has(claims.role as UserRole)
  ) {
    role = claims.role as UserRole;
  }

  const permissions = Array.isArray(claims?.permissions)
    ? claims.permissions.filter(
        (p): p is EditorialPermission =>
          typeof p === 'string' && ALLOWED_PERMISSIONS.has(p as EditorialPermission)
      )
    : [];

  return {
    id: 0,
    firebaseUid: firebaseUser.uid,
    email: firebaseUser.email || '',
    emailVerified,
    isVerifiedFounder,
    fullName:
      firebaseUser.displayName?.trim() ||
      (isVerifiedFounder ? BRAND.founder : 'Author'),
    role,
    permissions,
    affiliation: '',
    bio: '',
    status: 'active',
  };
}
