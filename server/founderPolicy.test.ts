import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAuditLogRecord,
  DESIGNATED_FOUNDER_EMAIL,
  isFounderIdentity,
  parseAllowedCorsOrigins,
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

test('resolveManuscriptDecision transitions status and triggers article sync cleanly', () => {
  const assigned = resolveManuscriptDecision({
    currentStatus: 'submitted',
    action: 'assign_editor',
    reviewNotes: 'Assigned to Constitutional Law desk',
  });
  assert.equal(assigned.nextStatus, 'under_review');
  assert.equal(assigned.shouldPublishArticle, false);

  const pub = resolveManuscriptDecision({
    currentStatus: 'accepted',
    action: 'publish',
    reviewNotes: 'Approved for Vol 1 Issue 1',
  });
  assert.equal(pub.nextStatus, 'published');
  assert.equal(pub.shouldPublishArticle, true);

  const unpub = resolveManuscriptDecision({
    currentStatus: 'published',
    action: 'unpublish',
  });
  assert.equal(unpub.nextStatus, 'accepted');
  assert.equal(unpub.shouldUnpublishArticle, true);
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

test('sanitizePermissions, buildAuditLogRecord, and parseAllowedCorsOrigins work cleanly', () => {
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

  assert.deepEqual(
    parseAllowedCorsOrigins('https://jurisnova.vercel.app/, http://localhost:3000, invalid-origin'),
    ['https://jurisnova.vercel.app', 'http://localhost:3000']
  );
});
