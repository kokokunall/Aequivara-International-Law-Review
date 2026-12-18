import fs from 'node:fs';
import path from 'node:path';
import { getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, FieldValue, Timestamp, type Firestore } from 'firebase-admin/firestore';

function readAppletFirebaseConfig(): { projectId?: string; firestoreDatabaseId?: string } {
  try {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8');
    return JSON.parse(raw) as { projectId?: string; firestoreDatabaseId?: string };
  } catch {
    return {};
  }
}

const appletConfig = readAppletFirebaseConfig();

export const FIREBASE_PROJECT_ID =
  (process.env.FIREBASE_PROJECT_ID || appletConfig.projectId || 'jurisnova-law-review').trim();

export const FIREBASE_DATABASE_ID =
  (process.env.FIREBASE_DATABASE_ID || appletConfig.firestoreDatabaseId || '(default)').trim();

// Guarded single-instance ADC initialization (never uses static JSON key files)
function getOrInitAdminApp(): App {
  if (getApps().length > 0) {
    return getApp();
  }
  return initializeApp({
    projectId: FIREBASE_PROJECT_ID,
  });
}

export const adminApp: App = getOrInitAdminApp();
export const adminAuth: Auth = getAuth(adminApp);
export const adminDb: Firestore =
  FIREBASE_DATABASE_ID && FIREBASE_DATABASE_ID !== '(default)'
    ? getFirestore(adminApp, FIREBASE_DATABASE_ID)
    : getFirestore(adminApp);

export { FieldValue, Timestamp };

export function isIamOrCredentialError(err: unknown): boolean {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const msg = err instanceof Error ? err.message : String(err || '');
  return (
    code === '7' ||
    code.includes('permission-denied') ||
    code.includes('insufficient-permission') ||
    code.includes('app/invalid-credential') ||
    /PERMISSION_DENIED|insufficient permissions|Could not load the default credentials|Unable to detect a Project Id|auth\/insufficient-permission|iam\.serviceAccounts/i.test(
      msg
    )
  );
}

export function formatAdminSdkError(err: unknown, context: string): {
  status: number;
  code: string;
  message: string;
} {
  if (isIamOrCredentialError(err)) {
    return {
      status: 503,
      code: 'IAM_OR_ADC_UNAVAILABLE',
      message: `Firebase Admin SDK (${context}) requires IAM permissions (roles/datastore.user and roles/firebaseauth.admin) on project "${FIREBASE_PROJECT_ID}" via your dedicated Cloud Run service account.`,
    };
  }
  const rawCode =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const msg = err instanceof Error ? err.message : `Failed during ${context}.`;
  return {
    status: 500,
    code: rawCode || 'ADMIN_SDK_ERROR',
    message: msg,
  };
}
