import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const rulesSource = fs.readFileSync('firestore.rules', 'utf8');
const storageRulesSource = fs.readFileSync('storage.rules', 'utf8');

test('firestore.rules enforces strict owner isolation and default deny', () => {
  assert.match(rulesSource, /function isSignedIn\(\)[\s\S]*request\.auth != null/);
  assert.match(rulesSource, /function isOwner\(uid\)[\s\S]*isSignedIn\(\) && request\.auth\.uid == uid/);
  assert.match(rulesSource, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('firestore.rules validates all required subcollections and rejects privilege escalation', () => {
  for (const path of [
    'match /users/{uid}',
    'match /folders/{folderId}',
    'match /files/{fileId}',
    'match /notes/{noteId}',
    'match /teamMembers/{memberId}',
  ]) {
    assert.ok(rulesSource.includes(path), `Missing rule block for ${path}`);
  }
  assert.match(rulesSource, /data\.plan == 'free'/);
  assert.match(rulesSource, /data\.role in \['Editor', 'Viewer'\]/);
  assert.match(rulesSource, /data\.status == 'pending'/);
  assert.match(rulesSource, /isNotSelfEmail\(data\.email\)/);
  assert.match(rulesSource, /data\.downloadURL\.matches\('\^https:\/\/\.\*'\)/);
});

test('storage.rules enforces UID scoping, 10MB cap, and default deny', () => {
  assert.match(storageRulesSource, /match \/users\/\{uid\}\/files\/\{fileName\}/);
  assert.match(storageRulesSource, /request\.auth != null && request\.auth\.uid == uid/);
  assert.match(storageRulesSource, /10 \* 1024 \* 1024/);
  assert.match(storageRulesSource, /match \/\{allPaths=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});
