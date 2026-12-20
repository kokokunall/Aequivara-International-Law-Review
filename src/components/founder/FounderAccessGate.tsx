import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { BRAND } from '../../lib/constants';
import { apiRequest, type UserProfile } from '../../lib/api';
import { auth } from '../../lib/firebase';
import { buildFirebaseUserProfile, mapFirebaseAuthError } from '../../lib/firebaseAuthErrors';
import { AequivaraMonogram } from '../BrandMark';

interface FounderAccessGateProps {
  user: UserProfile | null;
  authReady: boolean;
  onSession: (token: string | null, user: UserProfile | null) => void;
  onRefreshClaims: () => Promise<UserProfile | null>;
  onLogout: () => Promise<void>;
  onNavigate: (to: string) => void;
  onToast: (type: 'success' | 'error', text: string) => void;
}

const DESIGNATED_FOUNDER_EMAIL = 'kunal2005singhh@gmail.com';

export function FounderAccessGate({
  user,
  authReady,
  onSession,
  onRefreshClaims,
  onLogout,
  onNavigate,
  onToast,
}: FounderAccessGateProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [bootstrapSecret, setBootstrapSecret] = useState('');
  const [claimBusy, setClaimBusy] = useState(false);
  const [claimStatus, setClaimStatus] = useState('');

  if (!authReady) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-3">
        <AequivaraMonogram size={68} variant="light" className="mx-auto" />
        <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#5B6676]">
          Verifying Firebase Authentication &amp; Claims...
        </p>
      </div>
    );
  }

  // Case A: Authenticated as a different user (not designated founder email)
  if (user && user.email.trim().toLowerCase() !== DESIGNATED_FOUNDER_EMAIL) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-white border-2 border-[#991B1B] p-8 sm:p-10 text-center space-y-4">
          <ShieldAlert size={38} className="mx-auto text-[#991B1B]" />
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#991B1B]">
            HTTP 403 · Access Restricted
          </p>
          <h1 className="font-serif text-3xl font-semibold text-[#0B192C]">
            Private Founder Console — Access Denied
          </h1>
          <p className="text-sm text-[#333D4B] leading-relaxed">
            You are currently signed in as <strong className="font-mono">{user.email}</strong>. This
            administrative control center is restricted exclusively to the verified Founder account
            with server-signed custom claims.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('/dashboard/author')}
              className="px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
            >
              Return to Author Workspace
            </button>
            <button
              type="button"
              onClick={() => void onLogout()}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold border border-[#D8D0C1] text-[#333D4B] hover:bg-[#FAF8F3] cursor-pointer"
            >
              <LogOut size={13} />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Case B: Signed in with designated Founder email, waiting for verified custom claims
  if (user && user.email.trim().toLowerCase() === DESIGNATED_FOUNDER_EMAIL && !user.isVerifiedFounder) {
    const handleRefreshClaims = async () => {
      setError('');
      setClaimBusy(true);
      try {
        const refreshed = await onRefreshClaims();
        if (refreshed?.isVerifiedFounder) {
          onToast('success', 'Founder custom claim verified. Unlocking Founder Console...');
        } else {
          setClaimStatus(
            'Your Firebase ID token still lacks verified founder claims (founder: true and email_verified: true). Run `npm run provision:founder` against your Cloud Run / GCP ADC environment or complete server claim verification below.'
          );
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to refresh ID token.');
      } finally {
        setClaimBusy(false);
      }
    };

    const handleServerClaimVerify = async (e: React.FormEvent) => {
      e.preventDefault();
      setError('');
      setClaimStatus('');
      setClaimBusy(true);
      try {
        const res = await apiRequest<{ message: string }>('/api/founder/admin/bootstrap-claim', {
          method: 'POST',
          body: { founderPassword: bootstrapSecret },
          forceTokenRefresh: true,
        });
        setBootstrapSecret('');
        const refreshed = await onRefreshClaims();
        if (refreshed?.isVerifiedFounder) {
          onToast('success', res.message || 'Founder custom claim verified.');
        } else {
          setClaimStatus(
            'Claim assigned server-side; click "Refresh ID Token Claims" or sign out and sign back in.'
          );
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to assign Founder claim.');
      } finally {
        setClaimBusy(false);
      }
    };

    return (
      <div className="max-w-2xl mx-auto px-4 py-14">
        <div className="bg-white border border-[#C8A45D] p-8 sm:p-10 space-y-6">
          <div className="text-center space-y-2 border-b border-[#E5DFD3] pb-5">
            <ShieldCheck size={36} className="mx-auto text-[#9C7932]" />
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#9C7932]">
              Server Claim Verification Required
            </p>
            <h1 className="font-serif text-3xl font-semibold text-[#0B192C]">
              Verify Founder Custom Claims
            </h1>
            <p className="text-xs text-[#5B6676] leading-relaxed max-w-lg mx-auto">
              Frontend email matching alone is never trusted for administrative authorization. Your
              Firebase ID token must carry server-signed{' '}
              <code className="font-mono text-[#0B192C]">founder: true</code> and{' '}
              <code className="font-mono text-[#0B192C]">email_verified: true</code> claims.
            </p>
          </div>

          <div className="bg-[#FAF8F3] border border-[#E5DFD3] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <div className="text-[10px] font-mono uppercase text-[#5B6676]">Firebase UID</div>
              <div className="font-mono text-[#0B192C] truncate mt-0.5">{user.firebaseUid}</div>
            </div>
            <div>
              <div className="text-[10px] font-mono uppercase text-[#5B6676]">Email Verified</div>
              <div className="mt-0.5 font-semibold flex items-center gap-1">
                {user.emailVerified ? (
                  <>
                    <CheckCircle2 size={13} className="text-[#166534]" />
                    <span className="text-[#166534]">Verified</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle size={13} className="text-[#991B1B]" />
                    <span className="text-[#991B1B]">False</span>
                  </>
                )}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-mono uppercase text-[#5B6676]">Founder Claim</div>
              <div className="mt-0.5 font-semibold text-[#991B1B]">Missing</div>
            </div>
          </div>

          {(error || claimStatus) && (
            <div
              role="alert"
              className={`p-3.5 border text-xs leading-relaxed ${
                error
                  ? 'bg-[#FEF2F2] border-[#991B1B] text-[#991B1B]'
                  : 'bg-[#FFFBEB] border-[#C8A45D] text-[#333D4B]'
              }`}
            >
              {error || claimStatus}
            </div>
          )}

          <div className="space-y-4">
            <div className="p-4 bg-[#FAF8F3] border border-[#E5DFD3] space-y-2 text-xs text-[#333D4B]">
              <div className="font-semibold text-[#0B192C]">
                Recommended Production Step (Dedicated GCP / Cloud Run ADC)
              </div>
              <p className="leading-relaxed">
                Run the idempotent Admin SDK provisioning script with Application Default Credentials
                against project <code className="font-mono">jurisnova-law-review</code>, then click{' '}
                <strong>Refresh ID Token Claims</strong>:
              </p>
              <pre className="p-2.5 bg-[#0B192C] text-[#E8D9B5] font-mono text-[11px] overflow-x-auto">
                npm run provision:founder
              </pre>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={claimBusy}
                onClick={() => void handleRefreshClaims()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw size={14} />
                <span>{claimBusy ? 'Checking Token...' : 'Refresh ID Token Claims'}</span>
              </button>
              <button
                type="button"
                onClick={() => void onLogout()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium border border-[#D8D0C1] text-[#333D4B] hover:bg-[#FAF8F3] cursor-pointer"
              >
                <LogOut size={13} />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          <form
            onSubmit={handleServerClaimVerify}
            className="pt-4 border-t border-[#E5DFD3] space-y-3"
          >
            <p className="text-xs font-semibold text-[#0B192C]">
              Optional: Server-Secret Bootstrap (Requires Cloud Run IAM +{' '}
              <code className="font-mono">FOUNDER_CONSOLE_PASSWORD</code>)
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="password"
                value={bootstrapSecret}
                onChange={(e) => setBootstrapSecret(e.target.value)}
                placeholder="Server verification secret (env)"
                className="flex-1 px-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              />
              <button
                type="submit"
                disabled={claimBusy || !bootstrapSecret.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#C8A45D] text-[#0B192C] hover:bg-[#D5B574] disabled:opacity-50 cursor-pointer"
              >
                <KeyRound size={13} />
                <span>Verify &amp; Provision Claim</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // Case C: Unauthenticated visitor at /founder-console -> Firebase Auth Sign-In Gate
  const handleFounderSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const tokenResult = await cred.user.getIdTokenResult(true);
      const profile = buildFirebaseUserProfile(cred.user, tokenResult.claims);
      onSession(null, profile);
      setPassword('');
      if (profile.isVerifiedFounder) {
        onToast('success', 'Founder custom claim verified. Welcome to the Founder Console.');
      }
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-14">
      <div className="bg-white border border-[#C8A45D] p-8 sm:p-10 space-y-6">
        <div className="text-center space-y-2.5 border-b border-[#E5DFD3] pb-5">
          <div className="flex justify-center">
            <AequivaraMonogram size={76} variant="light" />
          </div>
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#9C7932]">
            Restricted Administrative Portal
          </p>
          <h1 className="font-serif text-3xl font-semibold text-[#0B192C]">
            Aequivara Founder Console
          </h1>
          <p className="text-xs text-[#5B6676] leading-relaxed">
            Authenticate via Firebase Authentication using the designated Founder account for{' '}
            {BRAND.publisher}. Authorization requires verified server custom claims.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleFounderSignIn} className="space-y-4">
          <div>
            <label htmlFor="founder-login-email" className="block text-xs font-medium text-[#0B192C] mb-1">
              Founder Email Address
            </label>
            <input
              id="founder-login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="kunal2005singhh@gmail.com"
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>

          <div>
            <label htmlFor="founder-login-pass" className="block text-xs font-medium text-[#0B192C] mb-1">
              Account Password
            </label>
            <div className="relative">
              <input
                id="founder-login-pass"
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
            disabled={busy}
            className="w-full py-3 text-sm font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
          >
            <Lock size={15} />
            <span>{busy ? 'Verifying Credentials...' : 'Sign In to Founder Console'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
