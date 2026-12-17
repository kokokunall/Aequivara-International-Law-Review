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
    'match /users/{uid}',
    'match /folders/{folderId}',
    'match /files/{fileId}',
    'match /notes/{noteId}',
    'match /teamMembers/{memberId}',
    'match /admins/{uid}',
    'match /userGovernance/{uid}',
    'match /manuscripts/{manuscriptId}',
    'match /articles/{articleId}',
    'match /editors/{editorId}',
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

  // Server-only collections reject client writes
  assert.match(rulesSource, /match \/admins\/\{uid\}[\s\S]*allow write: if false;/);
  assert.match(rulesSource, /match \/userGovernance\/\{uid\}[\s\S]*allow write: if false;/);
  assert.match(rulesSource, /match \/auditLogs\/\{logId\}[\s\S]*allow write: if false;/);
});

test('firebase-blueprint.json documents user workspace and founder governance schemas', () => {
  assert.equal(blueprint.projectId, 'jurisnova-law-review');
  for (const entity of [
    'UserProfile',
    'Folder',
    'FileItem',
    'Note',
    'TeamMember',
    'AdminIdentity',
    'UserGovernance',
    'Manuscript',
    'PublishedArticle',
    'EditorialTeamMember',
    'PlatformSettings',
    'AuditLog',
  ]) {
    assert.ok(blueprint.entities[entity], `Missing blueprint entity: ${entity}`);
  }
});

test('storage.rules enforces UID scoping, 10MB cap, and default deny', () => {
  assert.match(storageRulesSource, /match \/users\/\{uid\}\/files\/\{fileName\}/);
  assert.match(storageRulesSource, /request\.auth != null && request\.auth\.uid == uid/);
  assert.match(storageRulesSource, /10 \* 1024 \* 1024/);
  assert.match(storageRulesSource, /match \/\{allPaths=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});
