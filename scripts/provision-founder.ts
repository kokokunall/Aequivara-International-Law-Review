import dotenv from 'dotenv';
import {
  adminAuth,
  adminDb,
  FieldValue,
  FIREBASE_PROJECT_ID,
} from '../server/firebaseAdmin';
import {
  DESIGNATED_FOUNDER_EMAIL,
  DESIGNATED_FOUNDER_NAME,
  VALID_EDITORIAL_PERMISSIONS,
  buildAuditLogRecord,
} from '../server/founderPolicy';

dotenv.config();

async function listAllUsers() {
  const users: Awaited<ReturnType<typeof adminAuth.listUsers>>['users'] = [];
  let pageToken: string | undefined;
  do {
    const page = await adminAuth.listUsers(1000, pageToken);
    users.push(...page.users);
    pageToken = page.pageToken;
  } while (pageToken);
  return users;
}

async function provisionFounder() {
  console.log(`Provisioning exclusive Founder custom claims for ${DESIGNATED_FOUNDER_EMAIL} on project "${FIREBASE_PROJECT_ID}"...`);

  let founderUser;
  try {
    founderUser = await adminAuth.getUserByEmail(DESIGNATED_FOUNDER_EMAIL);
  } catch (err: any) {
    if (err?.code === 'auth/user-not-found') {
      console.error(
        `No Firebase Authentication user found for ${DESIGNATED_FOUNDER_EMAIL}. ` +
        'Sign up once via /auth with your email and password first, then re-run `npm run provision:founder` so no duplicate account is ever created.'
      );
      process.exit(1);
    }
    throw err;
  }

  // Enforce single-founder invariant across all existing Firebase Auth accounts
  const allUsers = await listAllUsers();
  for (const candidate of allUsers) {
    if (candidate.uid !== founderUser.uid && candidate.customClaims?.founder === true) {
      const cleanedClaims = { ...(candidate.customClaims || {}) };
      delete cleanedClaims.founder;
      if (cleanedClaims.role === 'founder') {
        cleanedClaims.role = 'author';
      }
      await adminAuth.setCustomUserClaims(candidate.uid, cleanedClaims);
      await adminDb.collection('admins').doc(candidate.uid).delete().catch(() => {});
      console.warn(`Removed unauthorized founder claim from UID ${candidate.uid} (${candidate.email || 'no-email'}).`);
    }
  }

  // Ensure founder email is marked verified and account is active (never alter password or delete data)
  if (!founderUser.emailVerified || founderUser.disabled) {
    await adminAuth.updateUser(founderUser.uid, {
      emailVerified: true,
      disabled: false,
    });
  }

  const nextClaims = {
    founder: true,
    role: 'founder',
    permissions: [...VALID_EDITORIAL_PERMISSIONS],
  };

  await adminAuth.setCustomUserClaims(founderUser.uid, nextClaims);
  await adminAuth.revokeRefreshTokens(founderUser.uid);

  const batch = adminDb.batch();

  batch.set(
    adminDb.collection('admins').doc(founderUser.uid),
    {
      uid: founderUser.uid,
      email: DESIGNATED_FOUNDER_EMAIL,
      displayName: founderUser.displayName || DESIGNATED_FOUNDER_NAME,
      founder: true,
      role: 'founder',
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  batch.set(
    adminDb.collection('userGovernance').doc(founderUser.uid),
    {
      uid: founderUser.uid,
      email: DESIGNATED_FOUNDER_EMAIL,
      role: 'founder',
      permissions: [...VALID_EDITORIAL_PERMISSIONS],
      status: 'active',
      updatedByUid: founderUser.uid,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  // Preserve existing users/{uid} workspace profile & subcollections untouched; create only if absent
  const userDocRef = adminDb.collection('users').doc(founderUser.uid);
  const existingUserDoc = await userDocRef.get();
  if (!existingUserDoc.exists) {
    batch.set(userDocRef, {
      uid: founderUser.uid,
      displayName: founderUser.displayName || DESIGNATED_FOUNDER_NAME,
      email: DESIGNATED_FOUNDER_EMAIL,
      plan: 'free',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  const auditEntry = buildAuditLogRecord({
    actorUid: founderUser.uid,
    actorEmail: DESIGNATED_FOUNDER_EMAIL,
    action: 'founder_claims_provisioned',
    targetType: 'user',
    targetRecord: founderUser.uid,
    metadata: {
      projectId: FIREBASE_PROJECT_ID,
      claimsAssigned: ['founder', 'role'],
    },
  });

  batch.set(adminDb.collection('auditLogs').doc(), {
    ...auditEntry,
    createdAt: FieldValue.serverTimestamp(),
  });

  await batch.commit();

  console.log(`Success! Verified Founder custom claim assigned to UID ${founderUser.uid} (${DESIGNATED_FOUNDER_EMAIL}).`);
  console.log('Sign out and sign back in (or refresh token) in the frontend to load the updated custom claims.');
}

provisionFounder().catch((err) => {
  console.error('Founder provisioning failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
