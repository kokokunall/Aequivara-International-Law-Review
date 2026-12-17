import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  RefreshCw,
  Server,
  ShieldCheck,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { WorkspaceSkeleton } from '../dashboard/DashboardModal';
import type { SecuritySettingsDiagnostics } from './founderTypes';

interface FounderSecurityPanelProps {
  onRefreshClaims: () => Promise<unknown>;
  onToast: (type: 'success' | 'error', text: string) => void;
}

export function FounderSecurityPanel({
  onRefreshClaims,
  onToast,
}: FounderSecurityPanelProps) {
  const [diag, setDiag] = useState<SecuritySettingsDiagnostics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSecurity = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<SecuritySettingsDiagnostics>(
        '/api/founder/admin/security-settings'
      );
      setDiag(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to inspect security state.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSecurity();
  }, [loadSecurity]);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E5DFD3] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#9C7932]">
            Custom Claims, ADC Service Account &amp; Firestore Rules
          </p>
          <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
            Security &amp; Production Identity Diagnostics
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={async () => {
              await onRefreshClaims();
              await loadSecurity();
              onToast('success', 'ID token custom claims refreshed.');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
          >
            <RefreshCw size={13} />
            <span>Refresh Token Claims</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
          {error}
        </div>
      )}

      {loading && !diag ? (
        <WorkspaceSkeleton rows={2} />
      ) : diag ? (
        <div className="space-y-6 text-xs">
          {/* Token & Founder Verification Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-[#E5DFD3] p-5 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono uppercase text-[#5B6676]">
                <span>Founder Custom Claim</span>
                <ShieldCheck size={15} className="text-[#166534]" />
              </div>
              <div className="font-serif text-2xl font-semibold text-[#0B192C]">
                {diag.tokenFounderClaim ? 'Verified (founder: true)' : 'Missing'}
              </div>
              <div className="font-mono text-[11px] text-[#5B6676] truncate">
                {diag.founderEmail}
              </div>
            </div>

            <div className="bg-white border border-[#E5DFD3] p-5 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono uppercase text-[#5B6676]">
                <span>Email Verified Claim</span>
                <Lock size={15} className="text-[#166534]" />
              </div>
              <div className="font-serif text-2xl font-semibold text-[#0B192C]">
                {diag.tokenEmailVerified ? 'email_verified: true' : 'Unverified'}
              </div>
              <div className="font-mono text-[11px] text-[#5B6676] truncate">
                UID: {diag.authenticatedUid}
              </div>
            </div>

            <div className="bg-white border border-[#E5DFD3] p-5 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono uppercase text-[#5B6676]">
                <span>Backend Admin SDK IAM</span>
                {diag.iamOperational ? (
                  <CheckCircle2 size={15} className="text-[#166534]" />
                ) : (
                  <AlertTriangle size={15} className="text-[#B45309]" />
                )}
              </div>
              <div className="font-serif text-2xl font-semibold text-[#0B192C]">
                {diag.iamOperational ? 'Live ADC Operational' : 'Preview Mode (No IAM)'}
              </div>
              <div className="font-mono text-[11px] text-[#5B6676]">
                Project: {diag.projectId}
              </div>
            </div>
          </div>

          {/* IAM & Production Identity Guidance */}
          <div className="bg-white border border-[#E5DFD3] p-6 space-y-3">
            <div className="flex items-center gap-2 font-semibold text-[#0B192C]">
              <Server size={15} className="text-[#9C7932]" />
              <span>Application Default Credentials (ADC) Runtime Status</span>
            </div>
            <p className="text-[#333D4B] leading-relaxed">{diag.iamDiagnostic}</p>
            <div className="p-4 bg-[#FAF8F3] border border-[#E5DFD3] space-y-2">
              <div className="font-semibold text-[#0B192C]">
                Least-Privilege Dedicated Cloud Run Service Account Roles
              </div>
              <ul className="list-disc pl-5 space-y-1 text-[#333D4B]">
                <li>
                  <code className="font-mono">roles/datastore.user</code> — Server-side Cloud
                  Firestore operations across users, manuscripts, articles, teamMembers,
                  platformSettings, and auditLogs.
                </li>
                <li>
                  <code className="font-mono">roles/firebaseauth.admin</code> — Firebase Auth user
                  directory, account suspension/deletion, and server-signed Founder custom claims.
                </li>
                <li>
                  No static JSON private key files are stored in the repository; ADC binds
                  automatically via <code className="font-mono">gcloud run deploy</code>.
                </li>
              </ul>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
