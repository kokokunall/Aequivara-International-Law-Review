import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import {
  adminAuth,
  adminDb,
  FieldValue,
  FIREBASE_PROJECT_ID,
  formatAdminSdkError,
  isIamOrCredentialError,
  Timestamp,
} from './firebaseAdmin';
import {
  buildAuditLogRecord,
  DESIGNATED_FOUNDER_EMAIL,
  DESIGNATED_FOUNDER_NAME,
  isDesignatedFounderEmail,
  isFounderIdentity,
  resolveManuscriptDecision,
  VALID_EDITORIAL_PERMISSIONS,
  validatePublicationInput,
  validateTeamMemberInput,
  validateUserDelete,
  validateUserRoleUpdate,
  validateUserStatusUpdate,
  type GovernanceManuscriptStatus,
  type ManuscriptAction,
} from './founderPolicy';
import { BRAND } from '../src/lib/constants';
import { setSetting } from './db';

export interface FounderAuthRequest extends Request {
  founderAuth?: {
    uid: string;
    email: string;
    decoded: DecodedIdToken;
  };
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

function toIsoString(val: unknown): string {
  if (!val) return '';
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'string') return val;
  return '';
}

function constantTimeEquals(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

async function writeAuditLog(params: {
  actorUid: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetRecord: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const entry = buildAuditLogRecord(params);
  await adminDb.collection('auditLogs').add({
    ...entry,
    createdAt: FieldValue.serverTimestamp(),
  });
}

async function verifyIdTokenWithOptionalRevocation(token: string): Promise<{
  decoded: DecodedIdToken;
  revocationChecked: boolean;
}> {
  try {
    const decoded = await adminAuth.verifyIdToken(token, true);
    return { decoded, revocationChecked: true };
  } catch (err) {
    if (isIamOrCredentialError(err)) {
      const decoded = await adminAuth.verifyIdToken(token, false);
      return { decoded, revocationChecked: false };
    }
    throw err;
  }
}

export async function requireFirebaseFounder(
  req: FounderAuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractBearer(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Missing Firebase ID token.' });
    return;
  }

  let decoded: DecodedIdToken;
  let revocationChecked = false;
  try {
    const verified = await verifyIdTokenWithOptionalRevocation(token);
    decoded = verified.decoded;
    revocationChecked = verified.revocationChecked;
  } catch {
    res.status(401).json({ error: 'Invalid or expired Firebase ID token.' });
    return;
  }

  if (!isFounderIdentity(decoded)) {
    res.status(403).json({
      error: 'Access denied. Verified Founder custom claim is required for this endpoint.',
    });
    return;
  }

  // Enforce live user check via Admin SDK when IAM revocation check is active
  if (revocationChecked) {
    try {
      const userRecord = await adminAuth.getUser(decoded.uid);
      if (userRecord.disabled) {
        res.status(403).json({ error: 'This account is disabled.' });
        return;
      }
      if (userRecord.customClaims?.founder !== true) {
        res.status(403).json({ error: 'Founder custom claim is not active on this account.' });
        return;
      }
    } catch (err) {
      if (!isIamOrCredentialError(err)) {
        res.status(403).json({ error: 'Unable to verify Founder user record.' });
        return;
      }
    }
  }

  req.founderAuth = {
    uid: decoded.uid,
    email: decoded.email || DESIGNATED_FOUNDER_EMAIL,
    decoded,
  };
  next();
}

const DEFAULT_WEBSITE_SETTINGS = {
  announcements: [
    {
      id: 'default-cfp',
      title: 'Call for Papers — Volume 1, Issue 1',
      body: 'JurisNova Law Review (JNLR) invites original manuscripts across 15 legal research categories. Website publication is free.',
      status: 'published',
      createdAt: '2026-01-15T00:00:00.000Z',
    },
  ],
  homepage: {
    heroTitle: 'JurisNova Law Review',
    heroSubtitle: BRAND.tagline,
    callForPapersActive: true,
    callForPapersDeadline: 'Rolling Submissions — Volume 1, Issue 1',
    callForPapersSummary:
      'JurisNova Law Review invites original research papers, case commentaries, legislative analyses, and legal blogs.',
  },
  publicationInfo: {
    journalName: BRAND.fullName,
    abbreviation: BRAND.abbreviation,
    publisher: BRAND.publisher,
    founderName: DESIGNATED_FOUNDER_NAME,
    issnNotice: BRAND.issn,
  },
  submissionGuidelines:
    'Submissions must be original, unpublished legal scholarship formatted in PDF, DOC, or DOCX (4,000–8,000 words for research papers; 600–2,000 words for blogs) following uniform OSCOLA, Bluebook, or ILI citations.',
  contactInfo: {
    editorialEmail: BRAND.defaultEditorialEmail,
    founderEmail: DESIGNATED_FOUNDER_EMAIL,
    officeAddress: 'Koko Legal Publications · Editorial Office, India',
    responseWindow: 'Editorial screening within 5–7 business days',
  },
  settings: {
    allowGuestSubmissions: true,
    requireDoubleBlindReview: true,
    maintenanceMode: false,
  },
};

export function createFounderRouter(): express.Router {
  const router = express.Router();

  // Lightweight Firebase ID token inspection (works with zero IAM via JWKS)
  router.get('/auth-check', async (req, res) => {
    const token = extractBearer(req);
    if (!token) {
      res.status(401).json({ error: 'Missing Firebase ID token.' });
      return;
    }

    try {
      const { decoded, revocationChecked } = await verifyIdTokenWithOptionalRevocation(token);
      res.json({
        authenticated: true,
        uid: decoded.uid,
        email: decoded.email || '',
        emailVerified: decoded.email_verified === true,
        hasFounderClaim: decoded.founder === true,
        claimRole: typeof decoded.role === 'string' ? decoded.role : null,
        isDesignatedFounderEmail: isDesignatedFounderEmail(decoded.email),
        authorized: isFounderIdentity(decoded),
        revocationChecked,
        projectId: FIREBASE_PROJECT_ID,
      });
    } catch {
      res.status(401).json({ error: 'Invalid or expired Firebase ID token.' });
    }
  });

  // Trusted server-side Founder custom claim bootstrap (requires designated email + server secret env)
  router.post('/bootstrap-claim', async (req, res) => {
    const token = extractBearer(req);
    if (!token) {
      res.status(401).json({ error: 'Missing Firebase ID token.' });
      return;
    }

    let decoded: DecodedIdToken;
    try {
      decoded = await adminAuth.verifyIdToken(token, false);
    } catch {
      res.status(401).json({ error: 'Invalid or expired Firebase ID token.' });
      return;
    }

    if (!isDesignatedFounderEmail(decoded.email)) {
      res.status(403).json({
        error: 'Unauthorized account. Founder privileges are restricted exclusively to the designated Founder email.',
      });
      return;
    }

    const configuredSecret = (process.env.FOUNDER_CONSOLE_PASSWORD || '').trim();
    const providedSecret = String(req.body?.founderPassword || '').trim();

    if (!configuredSecret) {
      res.status(403).json({
        error:
          'Server bootstrap secret is not configured. Provision Founder custom claims directly via ADC using `npm run provision:founder` on your Cloud Run / GCP environment.',
      });
      return;
    }

    if (!providedSecret || !constantTimeEquals(providedSecret, configuredSecret)) {
      res.status(401).json({ error: 'Invalid Founder verification password.' });
      return;
    }

    try {
      // Enforce single-founder invariant before assigning claim
      const existingAdmins = await adminDb.collection('admins').where('founder', '==', true).get();
      for (const docSnap of existingAdmins.docs) {
        if (docSnap.id !== decoded.uid) {
          res.status(409).json({
            error: 'A separate Founder account is already provisioned. Second founder accounts cannot be created.',
          });
          return;
        }
      }

      await adminAuth.updateUser(decoded.uid, { emailVerified: true, disabled: false });
      await adminAuth.setCustomUserClaims(decoded.uid, {
        founder: true,
        role: 'founder',
        permissions: [...VALID_EDITORIAL_PERMISSIONS],
      });
      await adminAuth.revokeRefreshTokens(decoded.uid);

      await adminDb.collection('admins').doc(decoded.uid).set(
        {
          uid: decoded.uid,
          email: DESIGNATED_FOUNDER_EMAIL,
          displayName: DESIGNATED_FOUNDER_NAME,
          founder: true,
          role: 'founder',
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

      await adminDb.collection('userGovernance').doc(decoded.uid).set(
        {
          uid: decoded.uid,
          email: DESIGNATED_FOUNDER_EMAIL,
          role: 'founder',
          permissions: [...VALID_EDITORIAL_PERMISSIONS],
          status: 'active',
          updatedByUid: decoded.uid,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

      await writeAuditLog({
        actorUid: decoded.uid,
        actorEmail: DESIGNATED_FOUNDER_EMAIL,
        action: 'founder_claims_provisioned',
        targetType: 'user',
        targetRecord: decoded.uid,
        metadata: { via: 'server_bootstrap_endpoint' },
      });

      res.json({
        message: 'Founder custom claim verified and assigned. Refreshing session token...',
        uid: decoded.uid,
      });
    } catch (err) {
      const formatted = formatAdminSdkError(err, 'bootstrap-claim');
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // Protected Founder routes below this line
  router.use(requireFirebaseFounder);

  // A. Platform Overview (Real Firestore & Auth aggregates)
  router.get('/overview', async (_req: FounderAuthRequest, res) => {
    try {
      const [
        authPage,
        usersSnap,
        govSnap,
        manuscriptsSnap,
        articlesSnap,
        teamSnap,
        filesCountSnap,
        notesCountSnap,
        logsSnap,
      ] = await Promise.all([
        adminAuth.listUsers(1000),
        adminDb.collection('users').get(),
        adminDb.collection('userGovernance').get(),
        adminDb.collection('manuscripts').get(),
        adminDb.collection('articles').get(),
        adminDb.collection('teamMembers').get(),
        adminDb.collectionGroup('files').count().get(),
        adminDb.collectionGroup('notes').count().get(),
        adminDb.collection('auditLogs').orderBy('timestamp', 'desc').limit(15).get(),
      ]);

      const govMap = new Map<string, Record<string, unknown>>();
      govSnap.forEach((d) => govMap.set(d.id, d.data()));

      const uidSet = new Set<string>();
      let authorsCount = 0;

      for (const au of authPage.users) {
        uidSet.add(au.uid);
        const gov = govMap.get(au.uid);
        const role =
          au.customClaims?.founder === true
            ? 'founder'
            : String(gov?.role || au.customClaims?.role || 'author');
        if (role === 'author') authorsCount += 1;
      }
      usersSnap.forEach((d) => {
        if (!uidSet.has(d.id)) {
          uidSet.add(d.id);
          const gov = govMap.get(d.id);
          const role = String(gov?.role || 'author');
          if (role === 'author') authorsCount += 1;
        }
      });

      let pendingSubmissions = 0;
      manuscriptsSnap.forEach((d) => {
        const st = String(d.data().status || 'submitted');
        if (['submitted', 'under_review', 'revision_required', 'accepted'].includes(st)) {
          pendingSubmissions += 1;
        }
      });

      let publishedArticles = 0;
      articlesSnap.forEach((d) => {
        if (String(d.data().status || 'published') === 'published') {
          publishedArticles += 1;
        }
      });

      const recentActivities = logsSnap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
        timestamp: d.data().timestamp || toIsoString(d.data().createdAt),
      }));

      res.json({
        stats: {
          totalUsers: uidSet.size,
          totalAuthors: authorsCount,
          totalManuscripts: manuscriptsSnap.size,
          totalPublishedArticles: publishedArticles,
          totalPendingSubmissions: pendingSubmissions,
          totalTeamMembers: teamSnap.size,
          totalFiles: filesCountSnap.data().count,
          totalNotes: notesCountSnap.data().count,
        },
        recentActivities,
      });
    } catch (err) {
      const formatted = formatAdminSdkError(err, 'loading platform overview');
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // B. User Management
  router.get('/users', async (_req: FounderAuthRequest, res) => {
    try {
      const [authPage, usersSnap, govSnap] = await Promise.all([
        adminAuth.listUsers(1000),
        adminDb.collection('users').get(),
        adminDb.collection('userGovernance').get(),
      ]);

      const userDocMap = new Map<string, Record<string, unknown>>();
      usersSnap.forEach((d) => userDocMap.set(d.id, d.data()));

      const govMap = new Map<string, Record<string, unknown>>();
      govSnap.forEach((d) => govMap.set(d.id, d.data()));

      const merged = authPage.users.map((au) => {
        const profile = userDocMap.get(au.uid);
        const gov = govMap.get(au.uid);
        const isFounder =
          isDesignatedFounderEmail(au.email) && au.customClaims?.founder === true;
        const role = isFounder
          ? 'founder'
          : String(gov?.role || au.customClaims?.role || 'author');
        const permissions = Array.isArray(gov?.permissions)
          ? gov.permissions
          : Array.isArray(au.customClaims?.permissions)
            ? au.customClaims.permissions
            : [];
        const status = isFounder
          ? 'active'
          : au.disabled || gov?.status === 'suspended'
            ? 'suspended'
            : 'active';

        return {
          uid: au.uid,
          email: au.email || String(profile?.email || ''),
          displayName:
            String(profile?.displayName || au.displayName || '').trim() ||
            (au.email ? au.email.split('@')[0] : 'User'),
          emailVerified: au.emailVerified,
          role,
          permissions,
          status,
          plan: String(profile?.plan || 'free'),
          createdAt: au.metadata.creationTime || toIsoString(profile?.createdAt),
          lastSignInAt: au.metadata.lastSignInTime || '',
          isFounder,
        };
      });

      res.json({ users: merged });
    } catch (err) {
      const formatted = formatAdminSdkError(err, 'listing Firebase Auth & Firestore users');
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  router.get('/users/:uid/activity', async (req: FounderAuthRequest, res) => {
    const uid = String(req.params.uid || '').trim();
    if (!uid) {
      res.status(400).json({ error: 'User UID is required.' });
      return;
    }
    try {
      const [userRecord, profileSnap, govSnap, filesCount, notesCount, foldersCount, manuscriptsSnap, logsSnap] =
        await Promise.all([
          adminAuth.getUser(uid),
          adminDb.collection('users').doc(uid).get(),
          adminDb.collection('userGovernance').doc(uid).get(),
          adminDb.collection('users').doc(uid).collection('files').count().get(),
          adminDb.collection('users').doc(uid).collection('notes').count().get(),
          adminDb.collection('users').doc(uid).collection('folders').count().get(),
          adminDb.collection('manuscripts').where('authorUid', '==', uid).limit(20).get(),
          adminDb.collection('auditLogs').where('targetRecord', '==', uid).limit(20).get(),
        ]);

      res.json({
        user: {
          uid: userRecord.uid,
          email: userRecord.email || '',
          displayName: String(profileSnap.data()?.displayName || userRecord.displayName || 'User'),
          emailVerified: userRecord.emailVerified,
          disabled: userRecord.disabled,
          role: govSnap.data()?.role || userRecord.customClaims?.role || 'author',
          permissions: govSnap.data()?.permissions || userRecord.customClaims?.permissions || [],
          createdAt: userRecord.metadata.creationTime || '',
          lastSignInAt: userRecord.metadata.lastSignInTime || '',
        },
        workspaceCounts: {
          files: filesCount.data().count,
          notes: notesCount.data().count,
          folders: foldersCount.data().count,
        },
        manuscripts: manuscriptsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
        recentLogs: logsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      });
    } catch (err) {
      const formatted = formatAdminSdkError(err, 'loading user activity');
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  router.patch('/users/:uid/status', async (req: FounderAuthRequest, res) => {
    const uid = String(req.params.uid || '').trim();
    if (!uid) {
      res.status(400).json({ error: 'User UID is required.' });
      return;
    }
    try {
      const targetUser = await adminAuth.getUser(uid);
      const check = validateUserStatusUpdate({
        targetEmail: targetUser.email || '',
        nextStatus: req.body?.status,
      });
      if (!check.ok) {
        res.status(403).json({ error: check.error });
        return;
      }

      const disabled = check.status === 'suspended';
      await adminAuth.updateUser(uid, { disabled });
      if (disabled) {
        await adminAuth.revokeRefreshTokens(uid);
      }

      await adminDb.collection('userGovernance').doc(uid).set(
        {
          uid,
          email: targetUser.email || '',
          status: check.status,
          updatedByUid: req.founderAuth!.uid,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

      await writeAuditLog({
        actorUid: req.founderAuth!.uid,
        actorEmail: req.founderAuth!.email,
        action: `user_${check.status}`,
        targetType: 'user',
        targetRecord: uid,
        metadata: { targetEmail: targetUser.email || '', status: check.status },
      });

      res.json({ message: `User account ${check.status}.`, status: check.status });
    } catch (err) {
      const formatted = formatAdminSdkError(err, 'updating user account status');
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  router.patch('/users/:uid/permissions', async (req: FounderAuthRequest, res) => {
    const uid = String(req.params.uid || '').trim();
    if (!uid) {
      res.status(400).json({ error: 'User UID is required.' });
      return;
    }
    try {
      const targetUser = await adminAuth.getUser(uid);
      const check = validateUserRoleUpdate({
        targetEmail: targetUser.email || '',
        nextRole: req.body?.role,
        nextPermissions: req.body?.permissions,
      });
      if (!check.ok) {
        res.status(403).json({ error: check.error });
        return;
      }

      const existingClaims = { ...(targetUser.customClaims || {}) };
      delete existingClaims.founder;

      await adminAuth.setCustomUserClaims(uid, {
        ...existingClaims,
        founder: false,
        role: check.role,
        permissions: check.permissions,
      });

      await adminDb.collection('userGovernance').doc(uid).set(
        {
          uid,
          email: targetUser.email || '',
          role: check.role,
          permissions: check.permissions,
          updatedByUid: req.founderAuth!.uid,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

      await writeAuditLog({
        actorUid: req.founderAuth!.uid,
        actorEmail: req.founderAuth!.email,
        action: 'user_permissions_updated',
        targetType: 'user',
        targetRecord: uid,
        metadata: {
          targetEmail: targetUser.email || '',
          role: check.role,
          permissions: check.permissions,
        },
      });

      res.json({
        message: 'User role and editorial permissions updated.',
        role: check.role,
        permissions: check.permissions,
      });
    } catch (err) {
      const formatted = formatAdminSdkError(err, 'updating user permissions');
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  router.delete('/users/:uid', async (req: FounderAuthRequest, res) => {
    const uid = String(req.params.uid || '').trim();
    if (!uid) {
      res.status(400).json({ error: 'User UID is required.' });
      return;
    }
    try {
      const targetUser = await adminAuth.getUser(uid);
      const check = validateUserDelete({
        targetUid: uid,
        targetEmail: targetUser.email || '',
        actorUid: req.founderAuth!.uid,
      });
      if (!check.ok) {
        res.status(403).json({ error: check.error });
        return;
      }

      await adminAuth.deleteUser(uid);
      await adminDb.recursiveDelete(adminDb.collection('users').doc(uid));
      await adminDb.collection('userGovernance').doc(uid).delete().catch(() => {});

      await writeAuditLog({
        actorUid: req.founderAuth!.uid,
        actorEmail: req.founderAuth!.email,
        action: 'user_account_deleted',
        targetType: 'user',
        targetRecord: uid,
        metadata: { deletedEmail: targetUser.email || '' },
      });

      res.json({ message: 'User account and scoped workspace records deleted.' });
    } catch (err) {
      const formatted = formatAdminSdkError(err, 'deleting user account');
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // C. Manuscript Management
  router.get('/manuscripts', async (_req: FounderAuthRequest, res) => {
    try {
      const snap = await adminDb
        .collection('manuscripts')
        .orderBy('updatedAt', 'desc')
        .limit(200)
        .get();
      const manuscripts = snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
        createdAt: toIsoString(d.data().createdAt),
        updatedAt: toIsoString(d.data().updatedAt),
      }));
      res.json({ manuscripts });
    } catch (err) {
      const formatted = formatAdminSdkError(err, 'loading manuscripts');
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  router.post('/manuscripts', async (req: FounderAuthRequest, res) => {
    const title = String(req.body?.title || '').trim().slice(0, 300);
    const authorName = String(req.body?.authorName || '').trim().slice(0, 120);
    const authorEmail = String(req.body?.authorEmail || '').trim().toLowerCase().slice(0, 254);
    const category = String(req.body?.category || 'Constitutional Law').trim().slice(0, 120);
    const contentType = ['research_paper', 'legal_article', 'legal_blog'].includes(
      String(req.body?.contentType)
    )
      ? String(req.body?.contentType)
      : 'research_paper';
    const abstract = String(req.body?.abstract || '').trim().slice(0, 6000);
    const bodyText = String(req.body?.bodyText || '').trim().slice(0, 60000);

    if (!title || !authorName || !authorEmail || !abstract) {
      res.status(400).json({ error: 'Title, author name, author email, and abstract are required.' });
      return;
    }

    try {
      const trackingId = `JNLR-MS-${Date.now().toString().slice(-6)}`;
      const nowIso = new Date().toISOString();
      const docRef = await adminDb.collection('manuscripts').add({
        trackingId,
        title,
        authorUid: String(req.body?.authorUid || '').trim(),
        authorName,
        authorEmail,
        category,
        contentType,
        abstract,
        bodyText,
        status: 'submitted',
        assignedEditorUid: '',
        assignedEditorName: '',
        reviewNotes: '',
        history: [
          {
            timestamp: nowIso,
            actorUid: req.founderAuth!.uid,
            action: 'created',
            summary: 'Manuscript logged in Founder Console',
          },
        ],
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });

      await writeAuditLog({
        actorUid: req.founderAuth!.uid,
        actorEmail: req.founderAuth!.email,
        action: 'manuscript_created',
        targetType: 'manuscript',
        targetRecord: docRef.id,
        metadata: { trackingId, title },
      });

      res.status(201).json({ id: docRef.id, trackingId, message: 'Manuscript record created.' });
    } catch (err) {
      const formatted = formatAdminSdkError(err, 'creating manuscript');
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  router.patch('/manuscripts/:id', async (req: FounderAuthRequest, res) => {
    const id = String(req.params.id || '').trim();
    if (!id) {
      res.status(400).json({ error: 'Manuscript ID is required.' });
      return;
    }
    const actionRaw = String(req.body?.action || 'review') as ManuscriptAction;
    if (
      !['review', 'assign_editor', 'request_revision', 'accept', 'reject', 'publish', 'unpublish'].includes(
        actionRaw
      )
    ) {
      res.status(400).json({ error: 'Invalid manuscript decision action.' });
      return;
    }

    try {
      const msRef = adminDb.collection('manuscripts').doc(id);
      const msSnap = await msRef.get();
      if (!msSnap.exists) {
        res.status(404).json({ error: 'Manuscript not found.' });
        return;
      }

      const msData = msSnap.data()!;
      const reviewNotes =
        req.body?.reviewNotes !== undefined
          ? String(req.body.reviewNotes).trim().slice(0, 4000)
          : String(msData.reviewNotes || '');
      const assignedEditorUid =
        req.body?.assignedEditorUid !== undefined
          ? String(req.body.assignedEditorUid).trim().slice(0, 128)
          : String(msData.assignedEditorUid || '');
      const assignedEditorName =
        req.body?.assignedEditorName !== undefined
          ? String(req.body.assignedEditorName).trim().slice(0, 120)
          : String(msData.assignedEditorName || '');

      const transition = resolveManuscriptDecision({
        currentStatus: (msData.status || 'submitted') as GovernanceManuscriptStatus,
        action: actionRaw,
        reviewNotes,
      });

      const prevHistory = Array.isArray(msData.history) ? msData.history : [];
      const nextHistory = [
        ...prevHistory.slice(-24),
        {
          timestamp: new Date().toISOString(),
          actorUid: req.founderAuth!.uid,
          action: actionRaw,
          summary: transition.historySummary,
        },
      ];

      await msRef.update({
        status: transition.nextStatus,
        reviewNotes,
        assignedEditorUid,
        assignedEditorName,
        history: nextHistory,
        updatedAt: FieldValue.serverTimestamp(),
      });

      if (transition.shouldPublishArticle) {
        const existingArt = await adminDb
          .collection('articles')
          .where('manuscriptId', '==', id)
          .limit(1)
          .get();

        if (existingArt.empty) {
          await adminDb.collection('articles').add({
            manuscriptId: id,
            title: String(msData.title || ''),
            type:
              msData.contentType === 'legal_blog'
                ? 'blog'
                : msData.contentType === 'research_paper'
                  ? 'research_paper'
                  : 'article',
            category: String(msData.category || 'Constitutional Law'),
            authorName: String(msData.authorName || ''),
            authorEmail: String(msData.authorEmail || ''),
            abstract: String(msData.abstract || ''),
            bodyText: String(msData.bodyText || ''),
            featured: Boolean(req.body?.featured),
            status: 'published',
            publishedAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
          });
        } else {
          await existingArt.docs[0].ref.update({
            status: 'published',
            publishedAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
          });
        }
      } else if (transition.shouldUnpublishArticle) {
        const existingArt = await adminDb
          .collection('articles')
          .where('manuscriptId', '==', id)
          .limit(1)
          .get();
        if (!existingArt.empty) {
          await existingArt.docs[0].ref.update({
            status: 'unpublished',
            updatedAt: FieldValue.serverTimestamp(),
          });
        }
      }

      await writeAuditLog({
        actorUid: req.founderAuth!.uid,
        actorEmail: req.founderAuth!.email,
        action: `manuscript_${actionRaw}`,
        targetType: 'manuscript',
        targetRecord: id,
        metadata: {
          title: msData.title || '',
          nextStatus: transition.nextStatus,
          assignedEditorUid,
        },
      });

      res.json({
        message: `Manuscript updated (${transition.nextStatus}).`,
        status: transition.nextStatus,
      });
    } catch (err) {
      const formatted = formatAdminSdkError(err, 'updating manuscript');
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // D. Team & Editorial Management
  router.get('/team', async (_req: FounderAuthRequest, res) => {
    try {
      const snap = await adminDb
        .collection('teamMembers')
        .orderBy('createdAt', 'desc')
        .limit(200)
        .get();
      const members = snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
        createdAt: toIsoString(d.data().createdAt),
        updatedAt: toIsoString(d.data().updatedAt),
      }));
      res.json({ members });
    } catch (err) {
      const formatted = formatAdminSdkError(err, 'loading team members');
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  router.post('/team', async (req: FounderAuthRequest, res) => {
    const check = validateTeamMemberInput(req.body || {});
    if (!check.ok) {
      res.status(400).json({ error: check.error });
      return;
    }

    try {
      const ref = await adminDb.collection('teamMembers').add({
        ...check.data,
        invitedByUid: req.founderAuth!.uid,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });

      await adminDb.collection('editors').doc(ref.id).set({
        ...check.data,
        teamMemberId: ref.id,
        updatedAt: FieldValue.serverTimestamp(),
      });

      await writeAuditLog({
        actorUid: req.founderAuth!.uid,
        actorEmail: req.founderAuth!.email,
        action: 'team_member_added',
        targetType: 'teamMember',
        targetRecord: ref.id,
        metadata: { email: check.data.email, role: check.data.role },
      });

      res.status(201).json({ id: ref.id, message: 'Team member invited / added.' });
    } catch (err) {
      const formatted = formatAdminSdkError(err, 'adding team member');
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  router.patch('/team/:id', async (req: FounderAuthRequest, res) => {
    const id = String(req.params.id || '').trim();
    if (!id) {
      res.status(400).json({ error: 'Team member ID is required.' });
      return;
    }
    const check = validateTeamMemberInput(req.body || {});
    if (!check.ok) {
      res.status(400).json({ error: check.error });
      return;
    }

    try {
      await adminDb.collection('teamMembers').doc(id).update({
        ...check.data,
        updatedAt: FieldValue.serverTimestamp(),
      });
      await adminDb.collection('editors').doc(id).set(
        {
          ...check.data,
          teamMemberId: id,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

      await writeAuditLog({
        actorUid: req.founderAuth!.uid,
        actorEmail: req.founderAuth!.email,
        action: 'team_member_updated',
        targetType: 'teamMember',
        targetRecord: id,
        metadata: { email: check.data.email, role: check.data.role, status: check.data.status },
      });

      res.json({ message: 'Team member updated.' });
    } catch (err) {
      const formatted = formatAdminSdkError(err, 'updating team member');
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  router.delete('/team/:id', async (req: FounderAuthRequest, res) => {
    const id = String(req.params.id || '').trim();
    if (!id) {
      res.status(400).json({ error: 'Team member ID is required.' });
      return;
    }
    try {
      const snap = await adminDb.collection('teamMembers').doc(id).get();
      const email = snap.exists ? String(snap.data()?.email || '') : '';
      await adminDb.collection('teamMembers').doc(id).delete();
      await adminDb.collection('editors').doc(id).delete().catch(() => {});

      await writeAuditLog({
        actorUid: req.founderAuth!.uid,
        actorEmail: req.founderAuth!.email,
        action: 'team_member_removed',
        targetType: 'teamMember',
        targetRecord: id,
        metadata: { email },
      });

      res.json({ message: 'Team member removed.' });
    } catch (err) {
      const formatted = formatAdminSdkError(err, 'removing team member');
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // E. Content & Publication Management
  router.get('/publications', async (_req: FounderAuthRequest, res) => {
    try {
      const snap = await adminDb
        .collection('articles')
        .orderBy('updatedAt', 'desc')
        .limit(200)
        .get();
      const publications = snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
        publishedAt: toIsoString(d.data().publishedAt),
        updatedAt: toIsoString(d.data().updatedAt),
      }));
      res.json({ publications });
    } catch (err) {
      const formatted = formatAdminSdkError(err, 'loading publications');
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  router.post('/publications', async (req: FounderAuthRequest, res) => {
    const check = validatePublicationInput(req.body || {});
    if (!check.ok) {
      res.status(400).json({ error: check.error });
      return;
    }
    try {
      const ref = await adminDb.collection('articles').add({
        ...check.data,
        authorEmail: String(req.body?.authorEmail || DESIGNATED_FOUNDER_EMAIL).trim(),
        manuscriptId: String(req.body?.manuscriptId || '').trim(),
        publishedAt: check.data.status === 'published' ? FieldValue.serverTimestamp() : null,
        updatedAt: FieldValue.serverTimestamp(),
      });

      await writeAuditLog({
        actorUid: req.founderAuth!.uid,
        actorEmail: req.founderAuth!.email,
        action: 'publication_created',
        targetType: 'article',
        targetRecord: ref.id,
        metadata: { title: check.data.title, type: check.data.type, status: check.data.status },
      });

      res.status(201).json({ id: ref.id, message: 'Publication created.' });
    } catch (err) {
      const formatted = formatAdminSdkError(err, 'creating publication');
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  router.patch('/publications/:id', async (req: FounderAuthRequest, res) => {
    const id = String(req.params.id || '').trim();
    if (!id) {
      res.status(400).json({ error: 'Publication ID is required.' });
      return;
    }
    try {
      const ref = adminDb.collection('articles').doc(id);
      const existing = await ref.get();
      if (!existing.exists) {
        res.status(404).json({ error: 'Publication not found.' });
        return;
      }
      const prev = existing.data()!;
      const merged = {
        title: req.body?.title ?? prev.title,
        type: req.body?.type ?? prev.type,
        category: req.body?.category ?? prev.category,
        authorName: req.body?.authorName ?? prev.authorName,
        abstract: req.body?.abstract ?? prev.abstract,
        bodyText: req.body?.bodyText ?? prev.bodyText,
        featured: req.body?.featured ?? prev.featured,
        status: req.body?.status ?? prev.status,
      };
      const check = validatePublicationInput(merged);
      if (!check.ok) {
        res.status(400).json({ error: check.error });
        return;
      }

      await ref.update({
        ...check.data,
        publishedAt:
          check.data.status === 'published' && !prev.publishedAt
            ? FieldValue.serverTimestamp()
            : prev.publishedAt || null,
        updatedAt: FieldValue.serverTimestamp(),
      });

      await writeAuditLog({
        actorUid: req.founderAuth!.uid,
        actorEmail: req.founderAuth!.email,
        action: 'publication_updated',
        targetType: 'article',
        targetRecord: id,
        metadata: {
          title: check.data.title,
          featured: check.data.featured,
          status: check.data.status,
        },
      });

      res.json({ message: 'Publication updated.' });
    } catch (err) {
      const formatted = formatAdminSdkError(err, 'updating publication');
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  router.delete('/publications/:id', async (req: FounderAuthRequest, res) => {
    const id = String(req.params.id || '').trim();
    if (!id) {
      res.status(400).json({ error: 'Publication ID is required.' });
      return;
    }
    try {
      const ref = adminDb.collection('articles').doc(id);
      const snap = await ref.get();
      const title = snap.exists ? String(snap.data()?.title || '') : '';
      await ref.delete();

      await writeAuditLog({
        actorUid: req.founderAuth!.uid,
        actorEmail: req.founderAuth!.email,
        action: 'publication_deleted',
        targetType: 'article',
        targetRecord: id,
        metadata: { title },
      });

      res.json({ message: 'Publication removed.' });
    } catch (err) {
      const formatted = formatAdminSdkError(err, 'deleting publication');
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // F. Website Management
  router.get('/website-settings', async (_req: FounderAuthRequest, res) => {
    try {
      const snap = await adminDb.collection('platformSettings').doc('website').get();
      if (!snap.exists) {
        res.json({ settings: DEFAULT_WEBSITE_SETTINGS, initialized: false });
        return;
      }
      const data = snap.data()!;
      res.json({
        settings: {
          ...DEFAULT_WEBSITE_SETTINGS,
          ...data,
          homepage: { ...DEFAULT_WEBSITE_SETTINGS.homepage, ...(data.homepage || {}) },
          publicationInfo: {
            ...DEFAULT_WEBSITE_SETTINGS.publicationInfo,
            ...(data.publicationInfo || {}),
          },
          contactInfo: { ...DEFAULT_WEBSITE_SETTINGS.contactInfo, ...(data.contactInfo || {}) },
          settings: { ...DEFAULT_WEBSITE_SETTINGS.settings, ...(data.settings || {}) },
        },
        initialized: true,
      });
    } catch (err) {
      const formatted = formatAdminSdkError(err, 'loading website settings');
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  router.put('/website-settings', async (req: FounderAuthRequest, res) => {
    const body = req.body || {};
    const announcements = Array.isArray(body.announcements)
      ? body.announcements.slice(0, 30).map((a: any, idx: number) => ({
          id: String(a?.id || `ann-${Date.now()}-${idx}`).slice(0, 64),
          title: String(a?.title || '').trim().slice(0, 200),
          body: String(a?.body || '').trim().slice(0, 2000),
          status: a?.status === 'draft' ? 'draft' : 'published',
          createdAt: String(a?.createdAt || new Date().toISOString()),
        })).filter((a: any) => a.title && a.body)
      : DEFAULT_WEBSITE_SETTINGS.announcements;

    const nextPayload = {
      announcements,
      homepage: {
        heroTitle: String(body.homepage?.heroTitle || BRAND.fullName).trim().slice(0, 160),
        heroSubtitle: String(body.homepage?.heroSubtitle || BRAND.tagline).trim().slice(0, 300),
        callForPapersActive: Boolean(body.homepage?.callForPapersActive ?? true),
        callForPapersDeadline: String(body.homepage?.callForPapersDeadline || '').trim().slice(0, 200),
        callForPapersSummary: String(body.homepage?.callForPapersSummary || '').trim().slice(0, 2000),
      },
      publicationInfo: {
        journalName: String(body.publicationInfo?.journalName || BRAND.fullName).trim().slice(0, 160),
        abbreviation: String(body.publicationInfo?.abbreviation || BRAND.abbreviation).trim().slice(0, 32),
        publisher: String(body.publicationInfo?.publisher || BRAND.publisher).trim().slice(0, 160),
        founderName: DESIGNATED_FOUNDER_NAME,
        issnNotice: String(body.publicationInfo?.issnNotice || BRAND.issn).trim().slice(0, 120),
      },
      submissionGuidelines: String(
        body.submissionGuidelines || DEFAULT_WEBSITE_SETTINGS.submissionGuidelines
      )
        .trim()
        .slice(0, 8000),
      contactInfo: {
        editorialEmail: String(body.contactInfo?.editorialEmail || BRAND.defaultEditorialEmail)
          .trim()
          .slice(0, 200),
        founderEmail: DESIGNATED_FOUNDER_EMAIL,
        officeAddress: String(body.contactInfo?.officeAddress || '').trim().slice(0, 300),
        responseWindow: String(body.contactInfo?.responseWindow || '').trim().slice(0, 200),
      },
      settings: {
        allowGuestSubmissions: Boolean(body.settings?.allowGuestSubmissions ?? true),
        requireDoubleBlindReview: Boolean(body.settings?.requireDoubleBlindReview ?? true),
        maintenanceMode: Boolean(body.settings?.maintenanceMode ?? false),
      },
      updatedByUid: req.founderAuth!.uid,
      updatedAt: FieldValue.serverTimestamp(),
    };

    try {
      await adminDb.collection('platformSettings').doc('website').set(nextPayload, { merge: true });

      // Keep local bootstrap settings synchronized when running on unified server
      setSetting('editorial_email', nextPayload.contactInfo.editorialEmail);
      setSetting('issn_notice', nextPayload.publicationInfo.issnNotice);
      setSetting('call_for_papers_active', nextPayload.homepage.callForPapersActive ? 'true' : 'false');
      setSetting('call_for_papers_deadline', nextPayload.homepage.callForPapersDeadline);
      setSetting('call_for_papers_summary', nextPayload.homepage.callForPapersSummary);

      await writeAuditLog({
        actorUid: req.founderAuth!.uid,
        actorEmail: req.founderAuth!.email,
        action: 'website_settings_updated',
        targetType: 'platformSettings',
        targetRecord: 'website',
        metadata: {
          announcementsCount: announcements.length,
          callForPapersActive: nextPayload.homepage.callForPapersActive,
          maintenanceMode: nextPayload.settings.maintenanceMode,
        },
      });

      res.json({ message: 'Website settings saved to Cloud Firestore.', settings: nextPayload });
    } catch (err) {
      const formatted = formatAdminSdkError(err, 'saving website settings');
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // G. Activity Logs
  router.get('/activity-logs', async (_req: FounderAuthRequest, res) => {
    try {
      const snap = await adminDb
        .collection('auditLogs')
        .orderBy('timestamp', 'desc')
        .limit(150)
        .get();
      const logs = snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
        timestamp: d.data().timestamp || toIsoString(d.data().createdAt),
      }));
      res.json({ logs });
    } catch (err) {
      const formatted = formatAdminSdkError(err, 'loading activity logs');
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // Security & Custom-Claim Diagnostics
  router.get('/security-settings', async (req: FounderAuthRequest, res) => {
    const authUid = req.founderAuth!.uid;
    let liveClaims: Record<string, unknown> = {};
    let adminDocExists = false;
    let iamOperational = true;
    let iamDiagnostic = 'Connected via Application Default Credentials (ADC).';

    try {
      const [userRecord, adminSnap] = await Promise.all([
        adminAuth.getUser(authUid),
        adminDb.collection('admins').doc(authUid).get(),
      ]);
      liveClaims = (userRecord.customClaims || {}) as Record<string, unknown>;
      adminDocExists = adminSnap.exists;
    } catch (err) {
      if (isIamOrCredentialError(err)) {
        iamOperational = false;
        iamDiagnostic = `Admin SDK IAM permissions are not active on this runtime for "${FIREBASE_PROJECT_ID}". Expected for AI Studio preview without shared service account grants; deploy to Cloud Run with your dedicated service account.`;
      } else {
        iamOperational = false;
        iamDiagnostic = err instanceof Error ? err.message : 'Unable to inspect IAM state.';
      }
    }

    res.json({
      founderEmail: DESIGNATED_FOUNDER_EMAIL,
      founderName: DESIGNATED_FOUNDER_NAME,
      authenticatedUid: authUid,
      projectId: FIREBASE_PROJECT_ID,
      tokenFounderClaim: req.founderAuth!.decoded.founder === true,
      tokenEmailVerified: req.founderAuth!.decoded.email_verified === true,
      liveClaims,
      adminDocExists,
      iamOperational,
      iamDiagnostic,
      founderBootstrapSecretConfigured: Boolean((process.env.FOUNDER_CONSOLE_PASSWORD || '').trim()),
    });
  });

  return router;
}
