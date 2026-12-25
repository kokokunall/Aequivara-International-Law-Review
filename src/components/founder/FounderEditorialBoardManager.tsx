import React, { useCallback, useEffect, useState } from 'react';
import {
  Edit3,
  Eye,
  EyeOff,
  ExternalLink,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  EDITORIAL_BOARD_POSITIONS,
  type EditorialBoardPosition,
} from '../../lib/constants';
import { apiRequest } from '../../lib/api';
import { useApp } from '../../context/AppContext';
import {
  deleteFounderEditorialBoardProfileViaFirestore,
  fetchFounderEditorialBoardProfilesViaFirestore,
  upsertFounderEditorialBoardProfileViaFirestore,
} from '../../lib/editorialService';
import type {
  EditorialBoardProfile,
  EditorialBoardProfileStatus,
} from '../../lib/editorialTypes';
import {
  groupEditorialBoardByHierarchy,
  validateEditorialBoardProfileInput,
} from '../../lib/editorialUtils';
import {
  DashboardModal,
  FirebaseDependencyBanner,
  WorkspaceSkeleton,
} from '../dashboard/DashboardModal';
import { formatFounderApiError } from './founderTypes';

interface FounderEditorialBoardManagerProps {
  onToast: (type: 'success' | 'error', text: string) => void;
}

interface ProfileFormState {
  memberId: string;
  sourceApplicationId: string;
  fullName: string;
  editorialDesignation: EditorialBoardPosition;
  academicQualifications: string;
  institution: string;
  specialization: string;
  biography: string;
  researchInterests: string;
  photoUrl: string;
  linkedinUrl: string;
  googleScholarUrl: string;
  orcidId: string;
  publicProfileConsent: boolean;
  photoConsent: boolean;
  status: EditorialBoardProfileStatus;
}

function toFormState(profile: EditorialBoardProfile): ProfileFormState {
  return {
    memberId: profile.memberId,
    sourceApplicationId: profile.sourceApplicationId || '',
    fullName: profile.fullName,
    editorialDesignation: profile.editorialDesignation,
    academicQualifications: profile.academicQualifications,
    institution: profile.institution,
    specialization: profile.specialization,
    biography: profile.biography,
    researchInterests: profile.researchInterests,
    photoUrl: profile.photoUrl,
    linkedinUrl: profile.linkedinUrl,
    googleScholarUrl: profile.googleScholarUrl,
    orcidId: profile.orcidId,
    publicProfileConsent: profile.publicProfileConsent,
    photoConsent: profile.photoConsent,
    status: profile.status,
  };
}

export function FounderEditorialBoardManager({
  onToast,
}: FounderEditorialBoardManagerProps) {
  const { user } = useApp();
  const [profiles, setProfiles] = useState<EditorialBoardProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<ProfileFormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState<EditorialBoardProfile | null>(null);
  const [removing, setRemoving] = useState(false);

  const loadProfiles = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ profiles: EditorialBoardProfile[] }>(
        '/api/founder/admin/editorial-board-profiles'
      );
      setProfiles(res.profiles || []);
    } catch (err) {
      const formatted = formatFounderApiError(err);
      if (formatted.isIamUnavailable && user?.isVerifiedFounder) {
        try {
          const items = await fetchFounderEditorialBoardProfilesViaFirestore();
          setProfiles(items);
          setError('');
          return;
        } catch (fsErr) {
          setError(
            fsErr instanceof Error
              ? fsErr.message
              : 'Unable to load public Editorial Board profiles.'
          );
          return;
        }
      }
      setError(formatted.message);
    } finally {
      setLoading(false);
    }
  }, [user?.isVerifiedFounder]);

  useEffect(() => {
    void loadProfiles();
  }, [loadProfiles]);

  const persistProfile = async (payload: ProfileFormState, successText: string) => {
    const check = validateEditorialBoardProfileInput(payload);
    if (!check.ok) {
      onToast('error', check.error);
      return false;
    }

    setSaving(true);
    try {
      await apiRequest(
        `/api/founder/admin/editorial-board-profiles/${encodeURIComponent(payload.memberId)}`,
        {
          method: 'PUT',
          body: payload,
        }
      );
      onToast('success', successText);
      await loadProfiles();
      return true;
    } catch (err) {
      const formatted = formatFounderApiError(err);
      if (formatted.isIamUnavailable && user?.isVerifiedFounder) {
        try {
          await upsertFounderEditorialBoardProfileViaFirestore(payload);
          onToast('success', successText);
          await loadProfiles();
          return true;
        } catch (fsErr) {
          onToast(
            'error',
            fsErr instanceof Error ? fsErr.message : 'Unable to save editorial board profile.'
          );
          return false;
        }
      }
      onToast('error', err instanceof Error ? err.message : 'Unable to save editorial board profile.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const ok = await persistProfile(editing, `Updated profile for ${editing.fullName}.`);
    if (ok) setEditing(null);
  };

  const handleTogglePublish = async (profile: EditorialBoardProfile) => {
    if (profile.status !== 'published' && !profile.publicProfileConsent) {
      onToast(
        'error',
        'Public profile consent must be recorded before publishing this profile publicly.'
      );
      return;
    }
    const nextStatus: EditorialBoardProfileStatus =
      profile.status === 'published' ? 'unpublished' : 'published';
    await persistProfile(
      { ...toFormState(profile), status: nextStatus },
      nextStatus === 'published'
        ? `${profile.fullName} published on the public Editorial Board.`
        : `${profile.fullName} unpublished from the public Editorial Board.`
    );
  };

  const handleConfirmRemove = async () => {
    if (!confirmRemove) return;
    setRemoving(true);
    try {
      await apiRequest(
        `/api/founder/admin/editorial-board-profiles/${encodeURIComponent(confirmRemove.memberId)}`,
        { method: 'DELETE' }
      );
      onToast(
        'success',
        `${confirmRemove.fullName} removed from the public Editorial Board. Application history was preserved.`
      );
      setConfirmRemove(null);
      await loadProfiles();
    } catch (err) {
      const formatted = formatFounderApiError(err);
      if (formatted.isIamUnavailable && user?.isVerifiedFounder) {
        try {
          await deleteFounderEditorialBoardProfileViaFirestore(confirmRemove.memberId);
          onToast(
            'success',
            `${confirmRemove.fullName} removed from the public Editorial Board. Application history was preserved.`
          );
          setConfirmRemove(null);
          await loadProfiles();
          return;
        } catch (fsErr) {
          onToast(
            'error',
            fsErr instanceof Error ? fsErr.message : 'Unable to remove editorial board member.'
          );
          return;
        }
      }
      onToast('error', err instanceof Error ? err.message : 'Unable to remove member.');
    } finally {
      setRemoving(false);
    }
  };

  const grouped = groupEditorialBoardByHierarchy(profiles, { includeUnpublished: true });

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E5DFD3] p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#9C7932]">
            Public Directory · No CVs or Contact Details Exposed
          </p>
          <h3 className="font-serif text-xl font-semibold text-[#0B192C]">
            Editorial Board Profiles ({profiles.length})
          </h3>
        </div>
        <button
          type="button"
          onClick={() => void loadProfiles()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          <span>Refresh</span>
        </button>
      </div>

      {error && <FirebaseDependencyBanner message={error} />}

      {loading ? (
        <WorkspaceSkeleton rows={3} />
      ) : grouped.length === 0 ? (
        <div className="bg-white border border-[#E5DFD3] p-8 text-center text-xs text-[#5B6676]">
          No Editorial Board profiles have been created yet. Approve an application under
          Applications to automatically create its public profile.
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map((group) => (
            <section key={group.position} className="bg-white border border-[#E5DFD3]">
              <div className="px-5 py-3 bg-[#FAF8F3] border-b border-[#E5DFD3] flex items-center justify-between">
                <h4 className="font-serif text-lg font-semibold text-[#0B192C]">
                  {group.heading}
                </h4>
                <span className="font-mono text-[11px] text-[#5B6676]">
                  {group.members.length} {group.members.length === 1 ? 'member' : 'members'}
                </span>
              </div>
              <div className="divide-y divide-[#EFECE2]">
                {group.members.map((member) => (
                  <div
                    key={member.memberId}
                    className="p-5 flex flex-col md:flex-row gap-4 items-start justify-between"
                  >
                    <div className="flex gap-4 min-w-0">
                      <div className="w-16 h-20 bg-[#0B192C] border border-[#C8A45D]/50 flex items-center justify-center shrink-0 overflow-hidden">
                        {member.photoUrl && member.photoConsent ? (
                          <img
                            src={member.photoUrl}
                            alt={member.fullName}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="font-serif text-lg font-semibold text-[#E8D9B5]">
                            {member.fullName
                              .split(/\s+/)
                              .slice(0, 2)
                              .map((part) => part.charAt(0).toUpperCase())
                              .join('')}
                          </span>
                        )}
                      </div>
                      <div className="space-y-1 text-xs min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm text-[#0B192C]">
                            {member.fullName}
                          </span>
                          <span
                            className={`px-2 py-0.5 text-[10px] font-semibold uppercase ${
                              member.status === 'published'
                                ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]'
                                : member.status === 'unpublished'
                                  ? 'bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]'
                                  : 'bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]'
                            }`}
                          >
                            {member.status}
                          </span>
                          {!member.publicProfileConsent && (
                            <span className="px-2 py-0.5 text-[10px] font-mono bg-[#F3EFE6] text-[#5B6676] border border-[#D8D0C1]">
                              Awaiting Consent
                            </span>
                          )}
                        </div>
                        <div className="text-[#9C7932] font-mono text-[11px]">
                          {member.editorialDesignation}
                        </div>
                        <div className="text-[#333D4B]">
                          {[member.academicQualifications, member.institution]
                            .filter(Boolean)
                            .join(' · ') || '—'}
                        </div>
                        {member.specialization && (
                          <div className="text-[#5B6676]">
                            Specialization: {member.specialization}
                          </div>
                        )}
                        <div className="flex flex-wrap gap-3 pt-1">
                          {member.linkedinUrl && (
                            <a
                              href={member.linkedinUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[#0B192C] underline"
                            >
                              <span>LinkedIn</span>
                              <ExternalLink size={10} />
                            </a>
                          )}
                          {member.googleScholarUrl && (
                            <a
                              href={member.googleScholarUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[#0B192C] underline"
                            >
                              <span>Google Scholar</span>
                              <ExternalLink size={10} />
                            </a>
                          )}
                          {member.orcidId && (
                            <span className="font-mono text-[#5B6676]">
                              ORCID: {member.orcidId}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditing(toFormState(member))}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
                      >
                        <Edit3 size={12} />
                        <span>Edit Profile</span>
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleTogglePublish(member)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
                      >
                        {member.status === 'published' ? (
                          <>
                            <EyeOff size={12} />
                            <span>Unpublish</span>
                          </>
                        ) : (
                          <>
                            <Eye size={12} />
                            <span>Publish</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRemove(member)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[#991B1B] text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                      >
                        <Trash2 size={12} />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Edit Editorial Board Profile Modal */}
      <DashboardModal
        open={Boolean(editing)}
        title={editing ? `Edit Profile — ${editing.fullName}` : 'Edit Profile'}
        subtitle="Changes apply only to the public Editorial Board profile. Private application records remain untouched."
        onClose={() => setEditing(null)}
        busy={saving}
        maxWidthClass="max-w-2xl"
      >
        {editing && (
          <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-[#0B192C] mb-1">Full Name *</label>
                <input
                  required
                  value={editing.fullName}
                  onChange={(e) => setEditing({ ...editing, fullName: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#0B192C] mb-1">
                  Editorial Designation *
                </label>
                <select
                  value={editing.editorialDesignation}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      editorialDesignation: e.target.value as EditorialBoardPosition,
                    })
                  }
                  className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                >
                  {EDITORIAL_BOARD_POSITIONS.map((pos) => (
                    <option key={pos} value={pos}>
                      {pos}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-[#0B192C] mb-1">
                  Academic Qualifications
                </label>
                <input
                  value={editing.academicQualifications}
                  onChange={(e) =>
                    setEditing({ ...editing, academicQualifications: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#0B192C] mb-1">
                  University / Institution
                </label>
                <input
                  value={editing.institution}
                  onChange={(e) => setEditing({ ...editing, institution: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#0B192C] mb-1">
                  Area of Specialization
                </label>
                <input
                  value={editing.specialization}
                  onChange={(e) => setEditing({ ...editing, specialization: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#0B192C] mb-1">Visibility Status</label>
                <select
                  value={editing.status}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      status: e.target.value as EditorialBoardProfileStatus,
                    })
                  }
                  className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                >
                  <option value="published">Published (Public if consented)</option>
                  <option value="unpublished">Unpublished (Hidden)</option>
                  <option value="draft">Draft (Hidden)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-medium text-[#0B192C] mb-1">
                Professional Biography
              </label>
              <textarea
                rows={4}
                value={editing.biography}
                onChange={(e) => setEditing({ ...editing, biography: e.target.value })}
                className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
              />
            </div>

            <div>
              <label className="block font-medium text-[#0B192C] mb-1">Research Interests</label>
              <input
                value={editing.researchInterests}
                onChange={(e) => setEditing({ ...editing, researchInterests: e.target.value })}
                className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-[#0B192C] mb-1">
                  Profile Photograph URL (HTTPS)
                </label>
                <input
                  type="url"
                  value={editing.photoUrl}
                  onChange={(e) => setEditing({ ...editing, photoUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#0B192C] mb-1">ORCID iD</label>
                <input
                  value={editing.orcidId}
                  onChange={(e) => setEditing({ ...editing, orcidId: e.target.value })}
                  placeholder="0000-0000-0000-0000"
                  className="w-full px-3 py-2 font-mono border border-[#D8D0C1] bg-[#FAF8F3]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#0B192C] mb-1">LinkedIn URL</label>
                <input
                  type="url"
                  value={editing.linkedinUrl}
                  onChange={(e) => setEditing({ ...editing, linkedinUrl: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#0B192C] mb-1">Google Scholar URL</label>
                <input
                  type="url"
                  value={editing.googleScholarUrl}
                  onChange={(e) => setEditing({ ...editing, googleScholarUrl: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                />
              </div>
            </div>

            <div className="bg-[#FAF8F3] border border-[#E5DFD3] p-3 space-y-2">
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.publicProfileConsent}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setEditing({
                      ...editing,
                      publicProfileConsent: checked,
                      photoConsent: checked ? editing.photoConsent : false,
                    });
                  }}
                  className="mt-0.5 accent-[#0B192C]"
                />
                <span>Applicant public profile consent verified</span>
              </label>
              <label
                className={`flex items-start gap-2 ${
                  editing.publicProfileConsent ? 'cursor-pointer' : 'opacity-60'
                }`}
              >
                <input
                  type="checkbox"
                  disabled={!editing.publicProfileConsent}
                  checked={editing.photoConsent}
                  onChange={(e) => setEditing({ ...editing, photoConsent: e.target.checked })}
                  className="mt-0.5 accent-[#0B192C]"
                />
                <span>Applicant photograph display consent verified</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 border border-[#D8D0C1] text-[#0B192C] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 bg-[#0B192C] text-[#FAF8F3] font-semibold disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Profile Changes'}
              </button>
            </div>
          </form>
        )}
      </DashboardModal>

      {/* Remove Member Confirmation Modal */}
      <DashboardModal
        open={Boolean(confirmRemove)}
        title="Remove Member from Editorial Board"
        subtitle="Their public profile will be removed immediately. Original application records and review history will be preserved."
        onClose={() => setConfirmRemove(null)}
        busy={removing}
        maxWidthClass="max-w-md"
      >
        {confirmRemove && (
          <div className="space-y-4 text-xs text-[#333D4B]">
            <p>
              Are you sure you want to remove{' '}
              <strong className="text-[#0B192C]">{confirmRemove.fullName}</strong> (
              {confirmRemove.editorialDesignation}) from the public Editorial Board?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmRemove(null)}
                className="px-4 py-2 border border-[#D8D0C1] text-[#0B192C] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={removing}
                onClick={() => void handleConfirmRemove()}
                className="px-4 py-2 bg-[#991B1B] text-white font-semibold disabled:opacity-60 cursor-pointer"
              >
                {removing ? 'Removing...' : 'Remove from Public Board'}
              </button>
            </div>
          </div>
        )}
      </DashboardModal>
    </div>
  );
}
