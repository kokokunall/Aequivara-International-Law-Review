import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { BRAND } from '../lib/constants';
import { apiRequest, type UserProfile } from '../lib/api';
import { auth } from '../lib/firebase';
import { buildFirebaseUserProfile, mapFirebaseAuthError } from '../lib/firebaseAuthErrors';
import { applySeoMetadata } from '../lib/seo';
import { ensureWorkspaceUserProfile } from '../lib/workspaceService';
import { isPlaceholderAuthorName } from '../lib/workspaceUtils';
import { useApp } from '../context/AppContext';
import { AequivaraMonogram } from '../components/BrandMark';

export function AuthPage({ defaultTab = 'login' }: { defaultTab?: 'login' | 'register' }) {
  const { search, navigate, user, authReady, setSession, showNotice, bootstrap } = useApp();
  const [mode, setMode] = useState<'login' | 'register'>(defaultTab);

  // Email & Password credentials only (Firebase Authentication)
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(search);
    const tabParam = params.get('tab');
    const emailParam = params.get('email');
    if (tabParam === 'register') setMode('register');
    if (tabParam === 'login') setMode('login');
    if (emailParam) setEmail(emailParam);
  }, [search]);

  useEffect(() => {
    applySeoMetadata({
      title: mode === 'register' ? 'Author Registration' : 'Author & Editorial Sign In',
      description: `Email & password authentication for ${BRAND.fullName} (${BRAND.abbreviation}).`,
      path: '/auth',
      noIndex: true,
    });
  }, [mode]);

  const redirectForRole = (targetUser: UserProfile) => {
    if (targetUser.role === 'founder' && targetUser.isVerifiedFounder) {
      navigate('/founder-console');
    } else if (['managing_editor', 'editor', 'reviewer'].includes(targetUser.role)) {
      navigate('/dashboard/editor');
    } else {
      navigate('/dashboard/author');
    }
  };

  useEffect(() => {
    if (authReady && user) {
      redirectForRole(user);
    }
  }, [authReady, user]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const tokenResult = await cred.user.getIdTokenResult();
      const profile = buildFirebaseUserProfile(cred.user, tokenResult.claims);
      setSession(null, profile);
      showNotice('success', 'Signed in successfully.');
      redirectForRole(profile);
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const cleanName = fullName.trim();
      if (cleanName && !isPlaceholderAuthorName(cleanName)) {
        await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
        await ensureWorkspaceUserProfile({
          uid: cred.user.uid,
          email: cred.user.email || email.trim(),
          displayName: cleanName,
        }).catch(() => {});
      }
      const tokenResult = await cred.user.getIdTokenResult();
      const baseProfile = buildFirebaseUserProfile(cred.user, tokenResult.claims);
      const profile =
        cleanName && !isPlaceholderAuthorName(cleanName)
          ? { ...baseProfile, fullName: cleanName }
          : baseProfile;
      setSession(null, profile);
      showNotice('success', 'Account created and signed in.');
      redirectForRole(profile);
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-14">
      <div className="bg-white border border-[#E5DFD3] p-8 sm:p-10 space-y-6">
        <div className="text-center space-y-3 border-b border-[#E5DFD3] pb-6">
          <div className="flex justify-center">
            <AequivaraMonogram size={76} variant="light" />
          </div>
          <h1 className="font-serif text-3xl font-semibold text-[#0B192C]">
            {mode === 'register' ? 'Author Registration' : 'Sign In to Aequivara'}
          </h1>
          <p className="text-xs text-[#5B6676]">
            {mode === 'register'
              ? `Create an author account using your email and password for ${BRAND.fullName} (${BRAND.abbreviation}).`
              : `Email & password authentication for ${BRAND.fullName} (${BRAND.abbreviation}).`}
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1 bg-[#FAF8F3] p-1 border border-[#E5DFD3] text-xs font-medium">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`py-2 transition-colors cursor-pointer ${
              mode === 'login' ? 'bg-[#0B192C] text-[#FAF8F3]' : 'text-[#333D4B] hover:text-[#0B192C]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`py-2 transition-colors cursor-pointer ${
              mode === 'register' ? 'bg-[#0B192C] text-[#FAF8F3]' : 'text-[#333D4B] hover:text-[#0B192C]'
            }`}
          >
            Register Author
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3.5 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]"
          >
            {error}
          </div>
        )}

        {mode === 'login' ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-[#0B192C] mb-1">
                Registered Email Address
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="author@university.edu"
                className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              />
            </div>
            <div>
              <label htmlFor="login-password" className="block text-xs font-medium text-[#0B192C] mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 pr-10 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5B6676] hover:text-[#0B192C] cursor-pointer"
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 text-sm font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
            >
              <Lock size={15} />
              <span>{loading ? 'Signing In...' : 'Sign In with Email'}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label htmlFor="reg-full-name" className="block text-xs font-medium text-[#0B192C] mb-1">
                Full Name (as published)
              </label>
              <input
                id="reg-full-name"
                type="text"
                maxLength={120}
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name"
                className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              />
            </div>
            <div>
              <label htmlFor="reg-email" className="block text-xs font-medium text-[#0B192C] mb-1">
                Email Address *
              </label>
              <input
                id="reg-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="author@university.edu"
                className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              />
            </div>
            <div>
              <label htmlFor="reg-pass" className="block text-xs font-medium text-[#0B192C] mb-1">
                Create Password * (minimum 6 characters)
              </label>
              <div className="relative">
                <input
                  id="reg-pass"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 pr-10 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5B6676] hover:text-[#0B192C] cursor-pointer"
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 text-sm font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
            >
              <Lock size={15} />
              <span>{loading ? 'Creating Account...' : 'Create Author Account'}</span>
            </button>
          </form>
        )}

        <div className="pt-4 border-t border-[#E5DFD3] text-xs text-[#5B6676] text-center">
          Protected by Firebase Authentication · {BRAND.fullName} ({BRAND.abbreviation})
        </div>
      </div>
    </div>
  );
}

export function FounderActivationPage() {
  const { bootstrap, refreshBootstrap, setSession, navigate, showNotice } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [activationCode, setActivationCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    applySeoMetadata({
      title: 'Private Founder Activation',
      description: `One-time secure Founder & Publisher activation for ${BRAND.fullName}.`,
      path: '/founder-activation',
      noIndex: true,
    });
  }, []);

  if (bootstrap?.founderActivated) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-white border border-[#E5DFD3] p-8 text-center space-y-4">
          <ShieldCheck size={36} className="mx-auto text-[#0B192C]" />
          <h1 className="font-serif text-3xl font-semibold text-[#0B192C]">
            Founder Activation Locked
          </h1>
          <p className="text-sm text-[#333D4B]">
            The permanent Founder &amp; Publisher account for {BRAND.founder} has already been
            activated. One-time Founder activation is permanently closed.
          </p>
          <button
            type="button"
            onClick={() => navigate('/auth')}
            className="px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
          >
            Go to Sign In
          </button>
        </div>
      </div>
    );
  }

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: UserProfile; message: string }>(
        '/api/auth/founder-activate',
        { method: 'POST', body: { email, password, activationCode } }
      );
      setSession(res.token, res.user);
      await refreshBootstrap();
      showNotice('success', res.message);
      navigate('/founder-console');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Founder activation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-14">
      <div className="bg-white border border-[#C8A45D] p-8 sm:p-10 space-y-6">
        <div className="text-center space-y-2 border-b border-[#E5DFD3] pb-5">
          <div className="flex justify-center">
            <AequivaraMonogram size={76} variant="light" />
          </div>
          <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#9C7932]">
            One-Time Secure Setup
          </p>
          <h1 className="font-serif text-3xl font-semibold text-[#0B192C]">
            Founder &amp; Publisher Activation
          </h1>
          <p className="text-xs text-[#5B6676]">
            Exclusively for <strong>{BRAND.founder}</strong> ({BRAND.publisher}). Once completed,
            Founder role is assigned permanently and this setup route locks automatically.
          </p>
        </div>

        {error && (
          <div className="p-3 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
            {error}
          </div>
        )}

        <form onSubmit={handleActivate} className="space-y-4">
          <div>
            <label htmlFor="f-email" className="block text-xs font-medium text-[#0B192C] mb-1">
              Designated Founder Email Address *
            </label>
            <input
              id="f-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
          <div>
            <label htmlFor="f-pass" className="block text-xs font-medium text-[#0B192C] mb-1">
              Set Permanent Founder Password * (8+ chars, letters &amp; numbers)
            </label>
            <input
              id="f-pass"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
          {bootstrap?.founderCodeRequired && (
            <div>
              <label htmlFor="f-code" className="block text-xs font-medium text-[#0B192C] mb-1">
                Server-Side Activation Passcode *
              </label>
              <input
                id="f-code"
                type="password"
                required
                value={activationCode}
                onChange={(e) => setActivationCode(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              />
            </div>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 text-sm font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
          >
            <KeyRound size={15} />
            <span>
              {loading ? 'Activating Founder Access...' : 'Activate Permanent Founder Control Panel'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}

export function EditorActivationPage() {
  const { search, setSession, navigate, showNotice } = useApp();
  const initialToken = new URLSearchParams(search).get('token') || '';
  const [token, setToken] = useState(initialToken);
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    applySeoMetadata({
      title: 'Activate Editor Account',
      description: `Complete secure editorial board account activation for ${BRAND.fullName}.`,
      path: '/activate-editor',
      noIndex: true,
    });
  }, []);

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: UserProfile; message: string }>(
        '/api/auth/editor-activate',
        { method: 'POST', body: { token, password } }
      );
      setSession(res.token, res.user);
      showNotice('success', res.message);
      navigate('/dashboard/editor');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Activation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-14">
      <div className="bg-white border border-[#E5DFD3] p-8 sm:p-10 space-y-6">
        <div className="text-center space-y-2 border-b border-[#E5DFD3] pb-5">
          <div className="flex justify-center">
            <AequivaraMonogram size={72} variant="light" />
          </div>
          <h1 className="font-serif text-3xl font-semibold text-[#0B192C]">
            Activate Editorial Account
          </h1>
          <p className="text-xs text-[#5B6676]">
            Enter the one-time activation token from your Founder approval invitation to activate
            your Editor Dashboard.
          </p>
        </div>

        {error && (
          <div className="p-3 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
            {error}
          </div>
        )}

        <form onSubmit={handleActivate} className="space-y-4">
          <div>
            <label htmlFor="ea-token" className="block text-xs font-medium text-[#0B192C] mb-1">
              Founder-Issued Activation Token *
            </label>
            <input
              id="ea-token"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs font-mono border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
          <div>
            <label htmlFor="ea-pass" className="block text-xs font-medium text-[#0B192C] mb-1">
              Choose Account Password * (8+ chars, letters &amp; numbers)
            </label>
            <input
              id="ea-pass"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 text-sm font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
          >
            {loading ? 'Activating...' : 'Accept Role & Activate Editor Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
