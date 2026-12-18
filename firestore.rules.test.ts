import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const rulesSource = fs.readFileSync('firestore.rules', 'utf8');
const storageRulesSource = fs.readFileSync('storage.rules', 'utf8');
const blueprint = JSON.parse(fs.readFileSync('firebase-blueprint.json', 'utf8'));

test('firestore.rules enforces strict owner isolation, founder claim checks, and default deny', () => {
  assert.match(rulesSource, /function isSignedIn\(\)[\s\S]*request\.auth != null/);
  assert.match(rulesSource, /function isOwner\(uid\)[\s\S]*isSignedIn\(\) && request\.auth\.uid == uid/);
  assert.match(
    rulesSource,
    /function isFounder\(\)[\s\S]*request\.auth\.token\.email_verified == true[\s\S]*request\.auth\.token\.founder == true[\s\S]*kunal2005singhh@gmail\.com/
  );
  assert.match(rulesSource, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('firestore.rules preserves all existing user workspace rules and rejects privilege escalation', () => {
  for (const path of [
    'match /test/connection',
    'match /users/{uid}',
    'match /folders/{folderId}',
    'match /files/{fileId}',
    'match /notes/{noteId}',
    'match /teamMembers/{memberId}',
    'match /teamInvitations/{invitationId}',
    'match /admins/{uid}',
    'match /userGovernance/{uid}',
    'match /manuscripts/{manuscriptId}',
    'match /editorApplications/{applicationId}',
    'match /reviewHistory/{historyId}',
    'match /internalNotes/{noteId}',
    'match /articles/{articleId}',
    'match /editors/{editorId}',
    'match /notifications/{notificationId}',
    'match /platformSettings/{settingId}',
    'match /auditLogs/{logId}',
  ]) {
    assert.ok(rulesSource.includes(path), `Missing rule block for ${path}`);
  }

  assert.match(rulesSource, /data\.plan == 'free'/);
  assert.match(rulesSource, /data\.role in \['Editor', 'Viewer'\]/);
  assert.match(rulesSource, /data\.status == 'pending'/);
  assert.match(rulesSource, /isNotSelfEmail\(data\.email\)/);
  assert.match(rulesSource, /data\.downloadURL\.matches\('\^https:\/\/\.\*'\)/);
  assert.match(rulesSource, /isValidTeamInvitationCreate\(request\.resource\.data, invitationId\)/);
  assert.match(rulesSource, /isTeamInvitationInvitee\(\)/);
  assert.match(rulesSource, /request\.time < prev\.expiresAt/);
  assert.match(rulesSource, /data\.acceptedByUid == request\.auth\.uid/);

  // Server-only & confidential isolation checks
  assert.match(rulesSource, /match \/admins\/\{uid\}[\s\S]*allow write: if false;/);
  assert.match(rulesSource, /match \/userGovernance\/\{uid\}[\s\S]*allow write: if false;/);
  assert.match(rulesSource, /match \/auditLogs\/\{logId\}[\s\S]*allow write: if false;/);
  assert.match(
    rulesSource,
    /match \/editorApplications\/\{applicationId\}[\s\S]*allow delete: if false;/
  );
  assert.match(
    rulesSource,
    /match \/internalNotes\/\{noteId\}[\s\S]*allow read: if isFounder\(\)\s*\n?\s*\|\| \(isActiveEditor\(\)/
  );
  assert.match(rulesSource, /declarationOfOriginality == true/);
  assert.match(rulesSource, /manuscriptContent/);
  assert.match(rulesSource, /hasValidManuscriptDocument\(request\.resource\.data\)/);
  assert.match(rulesSource, /hasValidEditorCvDocument\(request\.resource\.data\)/);
  assert.match(rulesSource, /request\.resource\.data\.status in \['draft', 'pending'\]/);
  assert.match(
    rulesSource,
    /match \/manuscripts\/\{manuscriptId\}[\s\S]*allow read: if resource\.data\.status == 'published'/
  );
  assert.match(rulesSource, /assignedEditorUid == request\.auth\.uid/);
});

test('firebase-blueprint.json documents user workspace, editorial, and founder governance schemas', () => {
  assert.equal(blueprint.projectId, 'jurisnova-law-review');
  for (const entity of [
    'UserProfile',
    'Folder',
    'FileItem',
    'Note',
    'TeamMember',
    'TeamInvitation',
    'AdminIdentity',
    'UserGovernance',
    'Manuscript',
    'EditorApplication',
    'EditorProfile',
    'Notification',
    'PublishedArticle',
    'EditorialTeamMember',
    'PlatformSettings',
    'AuditLog',
  ]) {
    assert.ok(blueprint.entities[entity], `Missing blueprint entity: ${entity}`);
  }
  assert.ok(blueprint.entities.Manuscript.properties.manuscriptContent);
  assert.ok(blueprint.entities.Manuscript.properties.documentMimeType);
  assert.ok(blueprint.entities.Manuscript.properties.wordCount);
  assert.ok(!blueprint.entities.Manuscript.required.includes('documentPath'));
  assert.ok(blueprint.entities.EditorApplication.properties.qualifications);
  assert.ok(blueprint.entities.EditorApplication.properties.biography);
  assert.ok(!blueprint.entities.EditorApplication.required.includes('cvPath'));
  assert.ok(blueprint.firestore['/teamInvitations/{invitationId}']);
});

test('storage.rules enforces UID scoping, PDF/DOC/DOCX content types, caps, and default deny', () => {
  assert.match(storageRulesSource, /match \/users\/\{uid\}\/files\/\{fileId\}\/\{fileName\}/);
  assert.match(storageRulesSource, /match \/users\/\{uid\}\/files\/\{fileName\}/);
  assert.match(storageRulesSource, /match \/manuscripts\/\{authorUid\}\/\{manuscriptId\}\/\{fileName\}/);
  assert.match(
    storageRulesSource,
    /match \/editorApplications\/\{applicantUid\}\/\{applicationId\}\/\{fileName\}/
  );
  assert.match(
    storageRulesSource,
    /ai-studio-jurisnovalawrevi-9bcea8f7-7588-41c5-8d16-a8e09a55c2cb/
  );
  assert.match(storageRulesSource, /isPublishedManuscript\(manuscriptId\)/);
  assert.match(storageRulesSource, /openxmlformats-officedocument/);
  assert.match(storageRulesSource, /request\.auth != null && request\.auth\.uid == uid/);
  assert.match(storageRulesSource, /10 \* 1024 \* 1024/);
  assert.match(storageRulesSource, /15 \* 1024 \* 1024/);
  assert.match(storageRulesSource, /allow delete: if false;/);
  assert.match(storageRulesSource, /match \/\{allPaths=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('blogs and legalNews rules enforce ownership isolation, valid image rules, and blueprint entries', () => {
  assert.ok(rulesSource.includes('match /blogs/{blogId}'));
  assert.ok(rulesSource.includes('match /legalNews/{newsId}'));
  assert.match(rulesSource, /isValidBlogPayload\(request\.resource\.data\)/);
  assert.match(rulesSource, /isValidLegalNewsPayload\(request\.resource\.data\)/);
  assert.match(rulesSource, /isValidSourceLinksArray\(data\.sourceLinks\)/);
  assert.match(rulesSource, /isValidOptionalHttpsImage\(data\.featuredImageUrl\)/);
  assert.match(rulesSource, /request\.resource\.data\.blogId == resource\.data\.blogId/);
  assert.match(rulesSource, /request\.resource\.data\.newsId == resource\.data\.newsId/);

  assert.match(storageRulesSource, /match \/blogs\/\{authorUid\}\/\{blogId\}\/\{fileName\}/);
  assert.match(storageRulesSource, /match \/legalNews\/\{authorUid\}\/\{newsId\}\/\{fileName\}/);
  assert.match(storageRulesSource, /\^image\/\(jpeg\|png\|webp\)\$/);
  assert.match(storageRulesSource, /5 \* 1024 \* 1024/);

  assert.ok(blueprint.entities.BlogPost);
  assert.ok(blueprint.entities.LegalNewsItem);
  assert.ok(blueprint.firestore['/blogs/{blogId}']);
  assert.ok(blueprint.firestore['/legalNews/{newsId}']);
});

test('publicationCounters and certificates rules enforce atomic monotonicity and immutable public verification', () => {
  assert.ok(rulesSource.includes('match /publicationCounters/{year}'));
  assert.ok(rulesSource.includes('match /certificates/{certificateId}'));
  assert.match(
    rulesSource,
    /request\.resource\.data\.lastArticleNumber == resource\.data\.lastArticleNumber \+ 1/
  );
  assert.match(rulesSource, /request\.resource\.data\.lastArticleNumber == 1/);
  assert.match(rulesSource, /isValidCertificateCreate\(request\.resource\.data, certificateId\)/);
  assert.match(
    rulesSource,
    /match \/certificates\/\{certificateId\}[\s\S]*allow update, delete: if false;/
  );
  assert.match(
    rulesSource,
    /match \/certificates\/\{certificateId\}[\s\S]*allow get: if certificateId\.matches\('\^AILR-CERT-\[0-9\]\{4\}-\[0-9\]\{3,\}\$'\);/
  );
  assert.match(
    rulesSource,
    /match \/certificates\/\{certificateId\}[\s\S]*allow list: if isFounder\(\);/
  );

  assert.ok(blueprint.entities.PublicationCounter);
  assert.ok(blueprint.entities.CertificateRecord);
  assert.ok(blueprint.entities.Manuscript.properties.articleId);
  assert.ok(blueprint.entities.Manuscript.properties.certificateId);
  assert.ok(blueprint.firestore['/publicationCounters/{year}']);
  assert.ok(blueprint.firestore['/certificates/{certificateId}']);
});


