import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAuditLogRecord,
  buildNotificationRecord,
  DESIGNATED_FOUNDER_EMAIL,
  isAuthorizedEditorClaims,
  isFounderIdentity,
  parseAllowedCorsOrigins,
  resolveEditorApplicationDecision,
  resolveEditorRecommendation,
  resolveManuscriptDecision,
  sanitizePermissions,
  validatePublicationInput,
  validateTeamMemberInput,
  validateUserDelete,
  validateUserRoleUpdate,
  validateUserStatusUpdate,
} from './founderPolicy';

test('isFounderIdentity strictly verifies designated email, verified flag, and custom claim', () => {
  assert.equal(
    isFounderIdentity({
      uid: 'uid-founder',
      email: DESIGNATED_FOUNDER_EMAIL,
      email_verified: true,
      founder: true,
      role: 'founder',
    }),
    true
  );

  // Case-insensitive email check still passes when claim & verification hold
  assert.equal(
    isFounderIdentity({
      uid: 'uid-founder',
      email: 'Kunal2005singhh@gmail.com',
      email_verified: true,
      founder: true,
    }),
    true
  );

  // Rejects unverified email spoofing
  assert.equal(
    isFounderIdentity({
      uid: 'uid-spoof',
      email: DESIGNATED_FOUNDER_EMAIL,
      email_verified: false,
      founder: true,
    }),
    false
  );

  // Rejects designated email WITHOUT server-issued founder custom claim
  assert.equal(
    isFounderIdentity({
      uid: 'uid-no-claim',
      email: DESIGNATED_FOUNDER_EMAIL,
      email_verified: true,
      founder: false,
    }),
    false
  );

  // Rejects non-founder user even if someone injected founder claim
  assert.equal(
    isFounderIdentity({
      uid: 'uid-attacker',
      email: 'attacker@example.com',
      email_verified: true,
      founder: true,
    }),
    false
  );
});

test('validateUserRoleUpdate blocks privilege escalation and protects Founder account', () => {
  const escalate = validateUserRoleUpdate({
    targetEmail: 'author@example.com',
    nextRole: 'founder',
    nextPermissions: ['managing_editor'],
  });
  assert.equal(escalate.ok, false);

  const editFounder = validateUserRoleUpdate({
    targetEmail: DESIGNATED_FOUNDER_EMAIL,
    nextRole: 'editor',
    nextPermissions: [],
  });
  assert.equal(editFounder.ok, false);

  const validUpdate = validateUserRoleUpdate({
    targetEmail: 'editor@example.com',
    nextRole: 'editor',
    nextPermissions: ['research_paper_editor', 'invalid_perm', 'blog_editor'],
  });
  assert.equal(validUpdate.ok, true);
  if (validUpdate.ok) {
    assert.equal(validUpdate.role, 'editor');
    assert.deepEqual(validUpdate.permissions, ['research_paper_editor', 'blog_editor']);
  }
});

test('validateUserStatusUpdate and validateUserDelete protect Founder account', () => {
  assert.equal(
    validateUserStatusUpdate({ targetEmail: DESIGNATED_FOUNDER_EMAIL, nextStatus: 'suspended' }).ok,
    false
  );
  assert.equal(
    validateUserStatusUpdate({ targetEmail: 'author@example.com', nextStatus: 'suspended' }).ok,
    true
  );
  assert.equal(
    validateUserDelete({
      targetUid: 'u1',
      targetEmail: DESIGNATED_FOUNDER_EMAIL,
      actorUid: 'u2',
    }).ok,
    false
  );
  assert.equal(
    validateUserDelete({
      targetUid: 'u1',
      targetEmail: 'author@example.com',
      actorUid: 'u1',
    }).ok,
    false
  );
  assert.equal(
    validateUserDelete({
      targetUid: 'u3',
      targetEmail: 'author@example.com',
      actorUid: 'u1',
    }).ok,
    true
  );
});

test('resolveManuscriptDecision transitions pending_review and triggers article sync cleanly', () => {
  const assigned = resolveManuscriptDecision({
    currentStatus: 'pending_review',
    action: 'assign_editor',
    reviewNotes: 'Assigned to Constitutional Law desk',
  });
  assert.equal(assigned.nextStatus, 'under_review');
  assert.equal(assigned.shouldPublishArticle, false);
  assert.equal(assigned.setsDecisionTimestamp, false);

  const pub = resolveManuscriptDecision({
    currentStatus: 'accepted',
    action: 'publish',
    reviewNotes: 'Approved for Vol 1 Issue 1',
  });
  assert.equal(pub.nextStatus, 'published');
  assert.equal(pub.shouldPublishArticle, true);
  assert.equal(pub.setsDecisionTimestamp, true);

  const unpub = resolveManuscriptDecision({
    currentStatus: 'published',
    action: 'unpublish',
  });
  assert.equal(unpub.nextStatus, 'accepted');
  assert.equal(unpub.shouldUnpublishArticle, true);
});

test('resolveEditorApplicationDecision enforces editorial role boundaries and preserves audit state', () => {
  const blockedFounderEscalation = resolveEditorApplicationDecision({
    applicantEmail: 'scholar@law.edu',
    currentStatus: 'pending',
    action: 'accept',
    assignedRole: 'founder',
  });
  assert.equal(blockedFounderEscalation.ok, false);

  const validAccept = resolveEditorApplicationDecision({
    applicantEmail: 'scholar@law.edu',
    currentStatus: 'pending',
    action: 'accept',
    assignedRole: 'editor',
    assignedPermissions: ['research_paper_editor', 'bogus_perm'],
    applicantNote: 'Welcome to the Constitutional Law section.',
    internalComment: 'Strong peer-review record.',
  });
  assert.equal(validAccept.ok, true);
  if (validAccept.ok) {
    assert.equal(validAccept.nextStatus, 'accepted');
    assert.equal(validAccept.grantEditorRole, 'editor');
    assert.deepEqual(validAccept.permissions, ['research_paper_editor']);
    assert.equal(validAccept.setsDecisionTimestamp, true);
  }

  const reject = resolveEditorApplicationDecision({
    applicantEmail: 'scholar@law.edu',
    currentStatus: 'pending',
    action: 'reject',
    applicantNote: 'Thank you for applying; current board seats are full.',
  });
  assert.equal(reject.ok, true);
  if (reject.ok) {
    assert.equal(reject.nextStatus, 'rejected');
    assert.equal(reject.grantEditorRole, null);
    assert.equal(reject.notifyApplicant, true);
  }

  const infoReqEmpty = resolveEditorApplicationDecision({
    applicantEmail: 'scholar@law.edu',
    currentStatus: 'pending',
    action: 'request_info',
    applicantNote: '',
  });
  assert.equal(infoReqEmpty.ok, false);
});

test('resolveEditorRecommendation isolates editor permissions to assigned manuscripts', () => {
  assert.equal(
    isAuthorizedEditorClaims({ uid: 'ed1', role: 'editor', email_verified: true }),
    true
  );
  assert.equal(
    isAuthorizedEditorClaims({ uid: 'auth1', role: 'author', email_verified: true }),
    false
  );

  const unassigned = resolveEditorRecommendation({
    assignedEditorUid: 'ed2',
    actorUid: 'ed1',
    currentStatus: 'under_review',
    recommendation: 'editor_recommended',
  });
  assert.equal(unassigned.ok, false);

  const cannotPublish = resolveEditorRecommendation({
    assignedEditorUid: 'ed1',
    actorUid: 'ed1',
    currentStatus: 'under_review',
    recommendation: 'published',
  });
  assert.equal(cannotPublish.ok, false);

  const forwarded = resolveEditorRecommendation({
    assignedEditorUid: 'ed1',
    actorUid: 'ed1',
    currentStatus: 'under_review',
    recommendation: 'editor_recommended',
    internalNote: 'Verified footnotes and citations.',
  });
  assert.equal(forwarded.ok, true);
  if (forwarded.ok) {
    assert.equal(forwarded.nextStatus, 'editor_recommended');
    assert.equal(forwarded.notifyAuthor, false);
  }
});

test('validateTeamMemberInput and validatePublicationInput enforce boundaries', () => {
  assert.equal(
    validateTeamMemberInput({
      name: 'Kunal',
      email: DESIGNATED_FOUNDER_EMAIL,
      role: 'Managing Editor',
    }).ok,
    false
  );
  assert.equal(
    validateTeamMemberInput({
      name: 'A. Sharma',
      email: 'sharma@law.edu',
      role: 'founder',
    }).ok,
    false
  );
  assert.equal(
    validateTeamMemberInput({
      name: 'A. Sharma',
      email: 'sharma@law.edu',
      role: 'Section Editor',
      permissions: ['research_paper_editor'],
      status: 'pending',
    }).ok,
    true
  );

  assert.equal(
    validatePublicationInput({
      title: 'Judicial Review in Digital India',
      type: 'research_paper',
      category: 'Constitutional Law',
      authorName: 'Dr. R. Nair',
      abstract: 'An examination of algorithmic governance under Article 14.',
      featured: true,
    }).ok,
    true
  );
});

test('sanitizePermissions, buildAuditLogRecord, buildNotificationRecord, and parseAllowedCorsOrigins work cleanly', () => {
  assert.deepEqual(
    sanitizePermissions(['reviewer', 'reviewer', 'super_admin']),
    ['reviewer']
  );

  const log = buildAuditLogRecord({
    actorUid: 'founder-uid-1',
    actorEmail: DESIGNATED_FOUNDER_EMAIL,
    action: 'manuscript_published',
    targetType: 'manuscript',
    targetRecord: 'ms-101',
    metadata: { title: 'Constitutional Privacy' },
  });
  assert.equal(log.actorUid, 'founder-uid-1');
  assert.equal(log.action, 'manuscript_published');
  assert.ok(Date.parse(log.timestamp) > 0);

  const notif = buildNotificationRecord({
    recipientUid: 'author-1',
    title: 'Manuscript Decision',
    message: 'Your manuscript is now under review.',
    type: 'manuscript_decision',
    relatedRecordId: 'AILR-MS-2026-1001',
  });
  assert.equal(notif.read, false);
  assert.equal(notif.recipientUid, 'author-1');

  assert.deepEqual(
    parseAllowedCorsOrigins('https://aequivara.vercel.app/, http://localhost:3000, invalid-origin'),
    ['https://aequivara.vercel.app', 'http://localhost:3000']
  );
});
