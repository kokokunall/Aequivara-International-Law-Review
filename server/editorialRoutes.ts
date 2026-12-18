import express, { type NextFunction, type Request, type Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import {
  adminAuth,
  adminDb,
  FieldValue,
  formatAdminSdkError,
  isIamOrCredentialError,
  Timestamp,
} from './firebaseAdmin';
import {
  buildAuditLogRecord,
  buildNotificationRecord,
  isAuthorizedEditorClaims,
  isFounderIdentity,
  resolveEditorRecommendation,
  type GovernanceManuscriptStatus,
} from './founderPolicy';

export interface EditorAuthRequest extends Request {
  editorAuth?: {
    uid: string;
    email: string;
    role: string;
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

export async function requireFirebaseEditor(
  req: EditorAuthRequest,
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
    decoded = await adminAuth.verifyIdToken(token, true);
    revocationChecked = true;
  } catch (err) {
    if (isIamOrCredentialError(err)) {
      try {
        decoded = await adminAuth.verifyIdToken(token, false);
      } catch {
        res.status(401).json({ error: 'Invalid or expired Firebase ID token.' });
        return;
      }
    } else {
      res.status(401).json({ error: 'Invalid or expired Firebase ID token.' });
      return;
    }
  }

  if (!isAuthorizedEditorClaims(decoded)) {
    res.status(403).json({
      error: 'Editorial Board custom claim is required to access assigned manuscript review endpoints.',
    });
    return;
  }

  if (revocationChecked && !isFounderIdentity(decoded)) {
    try {
      const editorSnap = await adminDb.collection('editors').doc(decoded.uid).get();
      if (!editorSnap.exists || editorSnap.data()?.status !== 'active') {
        res.status(403).json({ error: 'Your Editorial Board membership is not active.' });
        return;
      }
    } catch (err) {
      if (!isIamOrCredentialError(err)) {
        res.status(403).json({ error: 'Unable to verify editorial board status.' });
        return;
      }
    }
  }

  req.editorAuth = {
    uid: decoded.uid,
    email: decoded.email || '',
    role: String(decoded.role || 'editor'),
    decoded,
  };
  next();
}

export function createEditorialRouter(): express.Router {
  const router = express.Router();

  router.use(requireFirebaseEditor);

  router.get('/assigned-manuscripts', async (req: EditorAuthRequest, res) => {
    try {
      const uid = req.editorAuth!.uid;
      const snap = await adminDb
        .collection('manuscripts')
        .where('assignedEditorUid', '==', uid)
        .limit(100)
        .get();

      const manuscripts = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ...data,
            manuscriptId: String(data.manuscriptId || data.trackingId || d.id),
            submittedAt: toIsoString(data.submittedAt || data.createdAt),
            updatedAt: toIsoString(data.updatedAt),
            decisionAt: data.decisionAt ? toIsoString(data.decisionAt) : null,
          };
        })
        .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());

      res.json({ manuscripts });
    } catch (err) {
      const formatted = formatAdminSdkError(err, 'loading assigned manuscripts');
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  router.get('/manuscripts/:id/details', async (req: EditorAuthRequest, res) => {
    const id = String(req.params.id || '').trim();
    if (!id) {
      res.status(400).json({ error: 'Manuscript ID is required.' });
      return;
    }

    try {
      const msRef = adminDb.collection('manuscripts').doc(id);
      const msSnap = await msRef.get();
      if (!msSnap.exists) {
        res.status(404).json({ error: 'Manuscript not found.' });
        return;
      }
      const d = msSnap.data()!;
      if (d.assignedEditorUid !== req.editorAuth!.uid && !isFounderIdentity(req.editorAuth!.decoded)) {
        res.status(403).json({
          error: 'Editors may inspect only manuscripts explicitly assigned to them.',
        });
        return;
      }

      const [historySnap, notesSnap] = await Promise.all([
        msRef.collection('reviewHistory').limit(100).get(),
        msRef.collection('internalNotes').limit(100).get(),
      ]);

      const reviewHistory = historySnap.docs
        .map((h) => ({
          id: h.id,
          ...h.data(),
          createdAt: toIsoString(h.data().createdAt || h.data().timestamp),
        }))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      const internalNotes = notesSnap.docs
        .map((n) => ({
          id: n.id,
          ...n.data(),
          createdAt: toIsoString(n.data().createdAt),
        }))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      res.json({
        manuscript: {
          id: msSnap.id,
          ...d,
          manuscriptId: String(d.manuscriptId || d.trackingId || msSnap.id),
          submittedAt: toIsoString(d.submittedAt || d.createdAt),
          updatedAt: toIsoString(d.updatedAt),
          decisionAt: d.decisionAt ? toIsoString(d.decisionAt) : null,
        },
        reviewHistory,
        internalNotes,
      });
    } catch (err) {
      const formatted = formatAdminSdkError(err, 'loading assigned manuscript details');
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  router.post('/manuscripts/:id/review', async (req: EditorAuthRequest, res) => {
    const id = String(req.params.id || '').trim();
    if (!id) {
      res.status(400).json({ error: 'Manuscript ID is required.' });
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
      const prevStatus = String(msData.status || 'pending_review') as GovernanceManuscriptStatus;
      const decision = resolveEditorRecommendation({
        assignedEditorUid: String(msData.assignedEditorUid || ''),
        actorUid: req.editorAuth!.uid,
        currentStatus: prevStatus,
        recommendation: req.body?.recommendation,
        authorFeedback: req.body?.authorFeedback,
        internalNote: req.body?.internalNote,
      });

      if (!decision.ok) {
        res.status(403).json({ error: decision.error });
        return;
      }

      const updateData: Record<string, unknown> = {
        status: decision.nextStatus,
        editorRecommendation: decision.nextStatus,
        updatedAt: FieldValue.serverTimestamp(),
      };
      if (decision.authorFeedback) {
        updateData.authorFeedback = decision.authorFeedback;
      }

      await msRef.update(updateData);

      if (decision.internalNote) {
        await msRef.collection('internalNotes').add({
          actorUid: req.editorAuth!.uid,
          actorRole: req.editorAuth!.role,
          actorEmail: req.editorAuth!.email,
          note: decision.internalNote,
          createdAt: FieldValue.serverTimestamp(),
        });
      }

      await msRef.collection('reviewHistory').add({
        action: decision.nextStatus,
        previousStatus: prevStatus,
        nextStatus: decision.nextStatus,
        actorUid: req.editorAuth!.uid,
        actorRole: req.editorAuth!.role,
        actorEmail: req.editorAuth!.email,
        summary: decision.historySummary,
        authorVisibleNote: decision.authorFeedback,
        createdAt: FieldValue.serverTimestamp(),
      });

      const authorUid = String(msData.authorUid || '').trim();
      if (decision.notifyAuthor && authorUid) {
        const notif = buildNotificationRecord({
          recipientUid: authorUid,
          title: 'Editorial Revision Requested',
          message: decision.authorFeedback,
          type: 'manuscript_decision',
          relatedRecordId: String(msData.manuscriptId || id),
        });
        await adminDb.collection('notifications').add({
          ...notif,
          createdAt: FieldValue.serverTimestamp(),
        });
      }

      const auditEntry = buildAuditLogRecord({
        actorUid: req.editorAuth!.uid,
        actorEmail: req.editorAuth!.email,
        action: `editor_${decision.nextStatus}`,
        targetType: 'manuscript',
        targetRecord: id,
        metadata: { title: msData.title || '', recommendation: decision.nextStatus },
      });
      await adminDb.collection('auditLogs').add({
        ...auditEntry,
        createdAt: FieldValue.serverTimestamp(),
      });

      res.json({
        message: decision.historySummary,
        status: decision.nextStatus,
      });
    } catch (err) {
      const formatted = formatAdminSdkError(err, 'saving editorial review decision');
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  return router;
}
