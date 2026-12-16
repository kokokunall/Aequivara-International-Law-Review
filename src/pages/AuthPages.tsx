import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import { BRAND } from '../lib/constants';
import { apiRequest, type UserProfile } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';
import { useApp } from '../context/AppContext';
import { JurisNovaMonogram } from '../components/BrandMark';

export function AuthPage({ defaultTab = 'login' }: { defaultTab?: 'login' | 'register' }) {
  const { search, navigate, setSession, showNotice, bootstrap } = useApp();
  const [mode, setMode] = useState<'login' | 'register' | 'otp' | 'reset'>(defaultTab);
  const smtpReady = Boolean(bootstrap?.smtpConfigured);
  const editorialEmail = bootstrap?.settings.editorialEmail || BRAND.defaultEditorialEmail;

  // Shared fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [affiliation, setAffiliation] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [magicToken, setMagicToken] = useState('');
  const [otpSentMsg, setOtpSentMsg] = useState('');

  // No-mail temporary code registration state
  const [regTempCode, setRegTempCode] = useState('');
  const [regExpiresMinutes, setRegExpiresMinutes] = useState(10);
  const [regCodeInput, setRegCodeInput] = useState('');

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
      description: `Email sign in and quick temporary-code registration for ${BRAND.fullName} (${BRAND.abbreviation}).`,
      path: '/auth',
    });
  }, [mode]);

  const redirectForRole = (user: UserProfile) => {
    if (user.role === 'founder') {
      navigate('/founder-console');
    } else if (['managing_editor', 'editor', 'reviewer'].includes(user.role)) {
      navigate('/dashboard/editor');
    } else {
      navigate('/dashboard/author');
    }
  };

  // Auto-verify incoming email Magic Link (?magic=...&email=...&purpose=...)
  useEffect(() => {
    const params = new URLSearchParams(search);
    const incomingMagic = params.get('magic')?.trim() || '';
    const incomingEmail = params.get('email')?.trim() || '';
    const incomingPurpose = params.get('purpose')?.trim() || 'login';
    if (!incomingMagic || !incomingEmail) return;

    setEmail(incomingEmail);
    if (incomingPurpose === 'reset') {
      setMode('reset');
      setMagicToken(incomingMagic);
      setOtpSentMsg('Email link verified. Choose your new password below to complete the reset.');
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError('');
    apiRequest<{ token: string; user: UserProfile; message: string }>('/api/auth/otp/verify', {
      method: 'POST',
      body: {
        email: incomingEmail,
        magicToken: incomingMagic,
        purpose: incomingPurpose === 'register' ? 'register' : 'login',
      },
    })
      .then((res) => {
        if (cancelled) return;
        setSession(res.token, res.user);
        showNotice('success', res.message);
        redirectForRole(res.user);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Magic link verification failed or expired.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [search]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: UserProfile; message: string }>(
        '/api/auth/login',
        { method: 'POST', body: { email, password } }
      );
      setSession(res.token, res.user);
      showNotice('success', res.message);
      redirectForRole(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestTempRegCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setOtpSentMsg('');
    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<{
        sent: boolean;
        temporaryCode: string;
        expiresInMinutes: number;
        message: string;
      }>('/api/auth/register/request-code', {
        method: 'POST',
        body: { email, fullName, affiliation },
      });
      setRegTempCode(res.temporaryCode);
      setRegExpiresMinutes(res.expiresInMinutes || 10);
      setRegCodeInput('');
      setOtpSentMsg(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate temporary registration code.');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteTempReg = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: UserProfile; message: string }>(
        '/api/auth/register/complete',
        {
          method: 'POST',
          body: {
            email,
            code: regCodeInput.trim(),
            password,
            fullName,
            affiliation,
          },
        }
      );
      setSession(res.token, res.user);
      showNotice('success', res.message);
      redirectForRole(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete registration.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async (purpose: 'login' | 'register' | 'reset') => {
    setError('');
    setOtpSentMsg('');
    if (!email.trim()) {
      setError('Please enter your email address first.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<{ sent: boolean; message: string }>('/api/auth/otp/request', {
        method: 'POST',
        body: { email, purpose, fullName, affiliation },
      });
      setOtpSentMsg(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (
    e: React.FormEvent,
    explicitPurpose?: 'login' | 'register' | 'reset'
  ) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const purpose =
        explicitPurpose || (mode === 'reset' ? 'reset' : mode === 'register' ? 'register' : 'login');
      const res = await apiRequest<{ token: string; user: UserProfile; message: string }>(
        '/api/auth/otp/verify',
        {
          method: 'POST',
          body: {
            email,
            code: otpCode || undefined,
            magicToken: magicToken || undefined,
            purpose,
            newPassword: purpose === 'reset' ? password : undefined,
          },
        }
      );
      setSession(res.token, res.user);
      showNotice('success', res.message);
      redirectForRole(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-14">
      <div className="bg-white border border-[#E5DFD3] p-8 sm:p-10 space-y-6">
        <div className="text-center space-y-3 border-b border-[#E5DFD3] pb-6">
          <div className="flex justify-center">
            <JurisNovaMonogram size={48} variant="navy" />
          </div>
          <h1 className="font-serif text-3xl font-semibold text-[#0B192C]">
            {mode === 'register'
              ? 'Author Registration'
              : mode === 'otp'
                ? 'Passwordless Email Sign In'
                : mode === 'reset'
                  ? 'Reset Password'
                  : 'Sign In to JurisNova'}
          </h1>
          <p className="text-xs text-[#5B6676]">
            {mode === 'register'
              ? 'Enter your email to get an instant temporary code on-screen, then choose a password to register and sign in.'
              : `Email & password authentication for ${BRAND.fullName} (${BRAND.abbreviation}).`}
          </p>
        </div>

        {/* Mode Switcher */}
        <div
          className={`grid ${smtpReady ? 'grid-cols-3' : 'grid-cols-2'} gap-1 bg-[#FAF8F3] p-1 border border-[#E5DFD3] text-xs font-medium`}
        >
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
              setOtpSentMsg('');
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
              setOtpSentMsg('');
            }}
            className={`py-2 transition-colors cursor-pointer ${
              mode === 'register' ? 'bg-[#0B192C] text-[#FAF8F3]' : 'text-[#333D4B] hover:text-[#0B192C]'
            }`}
          >
            Register Author
          </button>
          {smtpReady && (
            <button
              type="button"
              onClick={() => {
                setMode('otp');
                setError('');
                setOtpSentMsg('');
              }}
              className={`py-2 transition-colors cursor-pointer ${
                mode === 'otp' || mode === 'reset'
                  ? 'bg-[#0B192C] text-[#FAF8F3]'
                  : 'text-[#333D4B] hover:text-[#0B192C]'
              }`}
            >
              Email OTP / Link
            </button>
          )}
        </div>

        {error && (
          <div className="p-3.5 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
            {error}
          </div>
        )}

        {otpSentMsg && (
          <div className="p-3.5 bg-[#FAF8F3] border border-[#C8A45D] text-xs text-[#0B192C]">
            {otpSentMsg}
          </div>
        )}

        {mode === 'login' && (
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
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-2 text-[#5B6676]">
              <button
                type="button"
                onClick={() => {
                  setMode('reset');
                  setError('');
                  setOtpSentMsg('');
                  setMagicToken('');
                }}
                className="underline hover:text-[#0B192C] cursor-pointer"
              >
                Forgot password?
              </button>
              {smtpReady && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('otp');
                    setError('');
                    setOtpSentMsg('');
                  }}
                  className="underline hover:text-[#0B192C] cursor-pointer"
                >
                  Use passwordless Email OTP / Magic Link
                </button>
              )}
            </div>
          </form>
        )}

        {mode === 'register' && (
          <div className="space-y-4">
            {!regTempCode ? (
              <form onSubmit={handleRequestTempRegCode} className="space-y-4">
                <div>
                  <label htmlFor="reg-email" className="block text-xs font-medium text-[#0B192C] mb-1">
                    Email Address *
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="author@university.edu"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                  />
                </div>
                <div>
                  <label htmlFor="reg-name" className="block text-xs font-medium text-[#0B192C] mb-1">
                    Full Name (Optional — defaults from your email)
                  </label>
                  <input
                    id="reg-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your name as displayed on submissions"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                  />
                </div>
                <div>
                  <label htmlFor="reg-affil" className="block text-xs font-medium text-[#0B192C] mb-1">
                    University / Institution / Practice (Optional)
                  </label>
                  <input
                    id="reg-affil"
                    value={affiliation}
                    onChange={(e) => setAffiliation(e.target.value)}
                    placeholder="e.g. Faculty of Law / Advocate"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 text-sm font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 cursor-pointer"
                >
                  {loading ? 'Generating Temporary Code...' : 'Get Temporary Verification Code'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleCompleteTempReg} className="space-y-4">
                <div className="p-4 bg-[#FAF8F3] border-2 border-[#C8A45D] text-center space-y-1.5">
                  <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#9C7932]">
                    Your Temporary Registration Code (No Email Access Needed)
                  </p>
                  <div className="text-3xl font-mono font-bold tracking-[0.35em] text-[#0B192C] select-all">
                    {regTempCode}
                  </div>
                  <p className="text-[11px] text-[#5B6676]">
                    For <strong>{email}</strong> · Valid for {regExpiresMinutes} minutes. Enter
                    this code and choose your password below to complete registration.
                  </p>
                </div>

                <div>
                  <label htmlFor="reg-temp-code" className="block text-xs font-medium text-[#0B192C] mb-1">
                    Enter 6-Digit Temporary Code *
                  </label>
                  <input
                    id="reg-temp-code"
                    required
                    maxLength={6}
                    placeholder="000000"
                    value={regCodeInput}
                    onChange={(e) => setRegCodeInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono tracking-[0.3em] border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                  />
                </div>

                <div>
                  <label htmlFor="reg-pass" className="block text-xs font-medium text-[#0B192C] mb-1">
                    Create Password * (minimum 8 characters, letters &amp; numbers)
                  </label>
                  <div className="relative">
                    <input
                      id="reg-pass"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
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
                  className="w-full py-3 text-sm font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 cursor-pointer"
                >
                  {loading ? 'Registering & Signing In...' : 'Verify Code, Register & Sign In'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRegTempCode('');
                    setRegCodeInput('');
                    setOtpSentMsg('');
                    setError('');
                  }}
                  className="w-full py-2 text-xs text-[#5B6676] hover:text-[#0B192C] underline cursor-pointer"
                >
                  Change email or request a new code
                </button>
              </form>
            )}
          </div>
        )}

        {(mode === 'otp' || mode === 'reset') && (
          !smtpReady && !magicToken ? (
            <div className="space-y-4">
              <div className="p-4 bg-[#FAF8F3] border border-[#D8D0C1] text-xs text-[#333D4B] leading-relaxed space-y-2">
                <p className="font-semibold text-[#0B192C]">
                  {mode === 'reset' ? 'Password Recovery Assistance' : 'Sign In with Email & Password'}
                </p>
                <p>
                  {mode === 'reset'
                    ? `Please email the Editorial Office (${editorialEmail}) from your registered email address for account recovery, or register a new author account using the temporary code flow.`
                    : 'Please sign in or register using your email address and the instant temporary code flow.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setOtpSentMsg('');
                }}
                className="w-full py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
              >
                Return to Sign In
              </button>
            </div>
          ) : (
          <form onSubmit={(e) => handleVerifyOtp(e)} className="space-y-4">
            <div>
              <label htmlFor="otp-email" className="block text-xs font-medium text-[#0B192C] mb-1">
                Registered Email Address *
              </label>
              <div className="flex gap-2">
                <input
                  id="otp-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="flex-1 px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                />
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleRequestOtp(mode === 'reset' ? 'reset' : 'login')}
                  className="px-3.5 py-2 text-xs font-semibold border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Send Code / Link
                </button>
              </div>
            </div>

            {!magicToken && (
              <div>
                <label htmlFor="otp-code" className="block text-xs font-medium text-[#0B192C] mb-1">
                  6-Digit Email Verification Code *
                </label>
                <input
                  id="otp-code"
                  required={!magicToken}
                  maxLength={6}
                  placeholder="000000"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tracking-[0.3em] border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                />
              </div>
            )}

            {mode === 'reset' && (
              <div>
                <label htmlFor="otp-newpass" className="block text-xs font-medium text-[#0B192C] mb-1">
                  New Password * (8+ chars, letters &amp; numbers)
                </label>
                <input
                  id="otp-newpass"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 text-sm font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
            >
              <Mail size={15} />
              <span>
                {loading
                  ? 'Verifying...'
                  : mode === 'reset'
                    ? 'Verify & Reset Password'
                    : 'Verify Code & Sign In'}
              </span>
            </button>
          </form>
          )
        )}

        <div className="pt-4 border-t border-[#E5DFD3] text-xs text-[#5B6676] flex items-center justify-between gap-2">
          <span>
            {bootstrap && !bootstrap.founderActivated && !bootstrap.founderPasswordConfigured
              ? `Initial Founder Console setup pending for ${BRAND.founder}.`
              : `Publisher & Owner Portal (${BRAND.founder})`}
          </span>
          <button
            type="button"
            onClick={() => navigate('/founder-console')}
            className="font-semibold text-[#0B192C] underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Founder Console
          </button>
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
            <JurisNovaMonogram size={48} variant="navy" />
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
            <JurisNovaMonogram size={44} variant="navy" />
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
