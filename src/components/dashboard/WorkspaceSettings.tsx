import React, { useEffect, useState } from 'react';
import { CheckCircle2, Database, Save, ShieldCheck } from 'lucide-react';
import { FIREBASE_PROJECT_ID, FIREBASE_STORAGE_BUCKET } from '../../lib/firebase';
import { updateWorkspaceDisplayName } from '../../lib/workspaceService';
import type { WorkspaceUserProfile } from '../../lib/workspaceTypes';
import { formatWorkspaceDate, isPlaceholderAuthorName } from '../../lib/workspaceUtils';
import { getAuthToken } from '../../lib/api';
import { ProfileSettingsPanel } from '../ProfileSettingsPanel';
import { FirebaseDependencyBanner } from './DashboardModal';

interface WorkspaceSettingsProps {
  uid: string | null;
  email: string;
  profile: WorkspaceUserProfile | null;
  syncError: string;
  onToast: (type: 'success' | 'error', text: string) => void;
  onProfileNameSaved?: (nextName: string) => void;
}

export function WorkspaceSettings({
  uid,
  email,
  profile,
  syncError,
  onToast,
  onProfileNameSaved,
}: WorkspaceSettingsProps) {
  const [displayName, setDisplayName] = useState(
    isPlaceholderAuthorName(profile?.displayName) ? '' : profile!.displayName
  );
  const [saving, setSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const hasServerSession = Boolean(getAuthToken());

  useEffect(() => {
    if (profile?.displayName && !isPlaceholderAuthorName(profile.displayName)) {
      setDisplayName(profile.displayName);
    }
  }, [profile?.displayName]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid || saving) return;
    setSaving(true);
    setSavedFlag(false);
    try {
      const cleanName = displayName.trim();
      await updateWorkspaceDisplayName(uid, cleanName, profile?.email || email);
      onProfileNameSaved?.(cleanName);
      setSavedFlag(true);
      onToast('success', 'Your author full name has been saved to Firestore.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to save author profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <FirebaseDependencyBanner message={syncError} />

      {uid && (
        <section className="bg-white border border-[#E5DFD3] p-6 sm:p-8 space-y-6">
          <div className="border-b border-[#E5DFD3] pb-4 space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[#9C7932]">
              <Database size={14} />
              <span>Firebase Workspace Account · users/{uid.slice(0, 8)}…</span>
            </div>
            <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
              Account &amp; Workspace Preferences
            </h2>
            <p className="text-xs text-[#5B6676]">
              Scoped strictly to your authenticated Firebase UID inside project{' '}
              <span className="font-mono">{FIREBASE_PROJECT_ID}</span>.
            </p>
          </div>

          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-5 items-end">
            <div>
              <label htmlFor="ws-display-name" className="block text-xs font-medium text-[#0B192C] mb-1">
                Author Full Name *
              </label>
              <input
                id="ws-display-name"
                required
                minLength={2}
                maxLength={120}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Enter your full name as published"
                className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              />
            </div>

            <div>
              <label htmlFor="ws-email" className="block text-xs font-medium text-[#0B192C] mb-1">
                Authenticated Email
              </label>
              <input
                id="ws-email"
                readOnly
                value={profile?.email || email}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E5DFD3] bg-[#F2EDE2] text-[#5B6676]"
              />
            </div>

            <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4 bg-[#FAF8F3] border border-[#E5DFD3] p-4 text-xs">
              <div>
                <div className="font-mono uppercase text-[10px] text-[#5B6676]">Workspace Plan</div>
                <div className="font-semibold text-[#0B192C] uppercase mt-0.5">
                  {profile?.plan || 'free'}
                </div>
              </div>
              <div>
                <div className="font-mono uppercase text-[10px] text-[#5B6676]">Created</div>
                <div className="font-mono text-[#0B192C] mt-0.5 tabular-nums">
                  {formatWorkspaceDate(profile?.createdAt || null, true)}
                </div>
              </div>
              <div>
                <div className="font-mono uppercase text-[10px] text-[#5B6676]">Last Updated</div>
                <div className="font-mono text-[#0B192C] mt-0.5 tabular-nums">
                  {formatWorkspaceDate(profile?.updatedAt || null, true)}
                </div>
              </div>
            </div>

            <div className="md:col-span-2 flex flex-wrap items-center gap-4">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 cursor-pointer"
              >
                <Save size={14} />
                <span>{saving ? 'Saving...' : 'Save Workspace Settings'}</span>
              </button>
              {savedFlag && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E4D3B]">
                  <CheckCircle2 size={14} />
                  <span>Synced to Cloud Firestore</span>
                </span>
              )}
            </div>
          </form>

          <div className="pt-4 border-t border-[#E5DFD3] flex items-start gap-2.5 text-xs text-[#5B6676]">
            <ShieldCheck size={15} className="text-[#9C7932] shrink-0 mt-0.5" />
            <span>
              Storage Bucket configured: <span className="font-mono text-[#0B192C]">{FIREBASE_STORAGE_BUCKET}</span>.
              Deploy <span className="font-mono text-[#0B192C]">firestore.rules</span> and{' '}
              <span className="font-mono text-[#0B192C]">storage.rules</span> in Firebase Console to enforce
              owner-scoped reads and uploads in production.
            </span>
          </div>
        </section>
      )}

      {hasServerSession ? (
        <ProfileSettingsPanel
          heading="Author / Publisher Biography & Profile Photograph"
          description="Your saved author biography pre-fills your manuscript submissions and appears in the “About the Author” box on your published articles."
          publicVisibilityNote="Whenever your submitted research paper, legal article, or blog is published on Aequivara International Law Review, your Author Bio and photograph are displayed alongside your work."
        />
      ) : (
        <section className="bg-white border border-[#E5DFD3] p-6 text-xs text-[#5B6676]">
          Public Author Biography and Portrait uploads sync when using an editorial/author journal session alongside manuscript submissions.
        </section>
      )}
    </div>
  );
}
