import assert from 'node:assert/strict';
import test from 'node:test';
import { buildFirebaseUserProfile, mapFirebaseAuthError } from './firebaseAuthErrors.ts';

test('maps invalid credential error codes to exact user-facing message', () => {
  for (const code of [
    'auth/invalid-credential',
    'auth/wrong-password',
    'auth/user-not-found',
    'auth/invalid-login-credentials',
    'auth/invalid-email',
  ]) {
    assert.equal(mapFirebaseAuthError({ code }), 'Email or password is incorrect');
  }
});

test('maps existing account error code to exact sign-in prompt', () => {
  assert.equal(
    mapFirebaseAuthError({ code: 'auth/email-already-in-use' }),
    'User already exists. Please sign in'
  );
});

test('maps weak password and fallback errors', () => {
  assert.equal(
    mapFirebaseAuthError({ code: 'auth/weak-password' }),
    'Password should be at least 6 characters.'
  );
  assert.equal(mapFirebaseAuthError(new Error('Network error')), 'Network error');
});

test('builds minimal auth-only user profile without storing profile fields', () => {
  const profile = buildFirebaseUserProfile({ uid: 'uid-123', email: 'scholar@law.edu' });
  assert.equal(profile.email, 'scholar@law.edu');
  assert.equal(profile.role, 'author');
  assert.equal(profile.affiliation, '');
  assert.equal(profile.bio, '');
});
