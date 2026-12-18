import React, { useCallback, useEffect, useState } from 'react';
import { Edit3, Plus, RefreshCw, Trash2, Users } from 'lucide-react';
import {
  EDITORIAL_PERMISSION_LABELS,
  type EditorialPermission,
} from '../../lib/constants';
import { apiRequest } from '../../lib/api';
import { useApp } from '../../context/AppContext';
import {
  deleteFounderTeamMemberViaFirestore,
  fetchFounderTeamMembersViaFirestore,
  upsertFounderTeamMemberViaFirestore,
} from '../../lib/editorialService';
import {
  ConfirmModal,
  DashboardModal,
  FirebaseDependencyBanner,
  WorkspaceSkeleton,
} from '../dashboard/DashboardModal';
import { formatFounderApiError, formatTimestamp, type TeamMemberRecord } from './founderTypes';

const TEAM_ROLES: Array<TeamMemberRecord['role']> = [
  'Managing Editor',
  'Section Editor',
  'Peer Reviewer',
  'Editorial Assistant',
];

const PERM_LIST: EditorialPermission[] = [
  'managing_editor',
  'research_paper_editor',
  'legal_article_editor',
  'blog_editor',
  'reviewer',
];

interface FounderTeamPanelProps {
  onToast: (type: 'success' | 'error', text: string) => void;
}

export function FounderTeamPanel({ onToast }: FounderTeamPanelProps) {
  const { user } = useApp();
  const [members, setMembers] = useState<TeamMemberRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isIamError, setIsIamError] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TeamMemberRecord | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<TeamMemberRecord['role']>('Section Editor');
  const [status, setStatus] = useState<TeamMemberRecord['status']>('pending');
  const [permissions, setPermissions] = useState<EditorialPermission[]>(['reviewer']);
  const [saving, setSaving] = useState(false);

  const [removeTarget, setRemoveTarget] = useState<TeamMemberRecord | null>(null);
  const [removing, setRemoving] = useState(false);

  const loadTeam = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ members: TeamMemberRecord[] }>('/api/founder/admin/team');
      setMembers(res.members || []);
      setIsIamError(false);
    } catch (err) {
      const formatted = formatFounderApiError(err);
      if (formatted.isIamUnavailable && user?.isVerifiedFounder) {
        try {
          const fsMembers = await fetchFounderTeamMembersViaFirestore();
          setMembers(fsMembers);
          setIsIamError(false);
          setError('');
          return;
        } catch (fsErr) {
          setError(
            fsErr instanceof Error ? fsErr.message : 'Unable to load team members from Firestore.'
          );
          setIsIamError(false);
          return;
        }
      }
      setError(formatted.message);
      setIsIamError(formatted.isIamUnavailable);
    } finally {
      setLoading(false);
    }
  }, [user?.isVerifiedFounder]);

  useEffect(() => {
    void loadTeam();
  }, [loadTeam]);

  const openInviteModal = () => {
    setEditing(null);
    setName('');
    setEmail('');
    setRole('Section Editor');
    setStatus('pending');
    setPermissions(['research_paper_editor', 'reviewer']);
    setModalOpen(true);
  };

  const openEditModal = (m: TeamMemberRecord) => {
    setEditing(m);
    setName(m.name);
    setEmail(m.email);
    setRole(m.role);
    setStatus(m.status);
    setPermissions(Array.isArray(m.permissions) ? m.permissions : []);
    setModalOpen(true);
  };

  const togglePerm = (perm: EditorialPermission) => {
    setPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        const res = await apiRequest<{ message: string }>(
          `/api/founder/admin/team/${encodeURIComponent(editing.id)}`,
          {
            method: 'PATCH',
            body: { name, email, role, permissions, status },
          }
        );
        onToast('success', res.message);
      } else {
        const res = await apiRequest<{ message: string }>('/api/founder/admin/team', {
          method: 'POST',
          body: { name, email, role, permissions, status },
        });
        onToast('success', res.message);
      }
      setModalOpen(false);
      await loadTeam();
    } catch (err) {
      const formatted = formatFounderApiError(err);
      if (formatted.isIamUnavailable && user?.isVerifiedFounder && user.firebaseUid) {
        try {
          await upsertFounderTeamMemberViaFirestore({
            id: editing?.id,
            name,
            email,
            role,
            permissions,
            status,
            actorUid: user.firebaseUid,
          });
          onToast(
            'success',
            editing
              ? 'Editorial team member updated in Firestore.'
              : 'Editorial team member added to Firestore.'
          );
          setModalOpen(false);
          await loadTeam();
          return;
        } catch (fsErr) {
          onToast(
            'error',
            fsErr instanceof Error ? fsErr.message : 'Unable to save team member in Firestore.'
          );
          return;
        }
      }
      onToast('error', err instanceof Error ? err.message : 'Unable to save team member.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/founder/admin/team/${encodeURIComponent(removeTarget.id)}`,
        { method: 'DELETE' }
      );
      onToast('success', res.message);
      setRemoveTarget(null);
      await loadTeam();
    } catch (err) {
      const formatted = formatFounderApiError(err);
      if (formatted.isIamUnavailable && user?.isVerifiedFounder) {
        try {
          await deleteFounderTeamMemberViaFirestore(removeTarget.id);
          onToast('success', 'Editorial team member removed from Firestore.');
          setRemoveTarget(null);
          await loadTeam();
          return;
        } catch (fsErr) {
          onToast(
            'error',
            fsErr instanceof Error ? fsErr.message : 'Unable to remove team member from Firestore.'
          );
          return;
        }
      }
      onToast('error', err instanceof Error ? err.message : 'Unable to remove team member.');
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E5DFD3] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#9C7932]">
            Editorial Board &amp; Invited Editors
          </p>
          <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
            Editorial Team Management ({members.length})
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void loadTeam()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={openInviteModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
          >
            <Plus size={13} />
            <span>Invite / Add Editor</span>
          </button>
        </div>
      </div>

      {error && (
        <FirebaseDependencyBanner
          message={
            isIamError
              ? `${error} — Editorial team governance reads/writes Firestore via your Cloud Run backend.`
              : error
          }
        />
      )}

      {loading ? (
        <WorkspaceSkeleton rows={3} />
      ) : members.length === 0 ? (
        <div className="bg-white border border-[#E5DFD3] p-8 text-center text-xs text-[#5B6676] space-y-2">
          <Users size={26} className="mx-auto text-[#9C7932]" />
          <p>
            No editorial team members recorded yet. Click &ldquo;Invite / Add Editor&rdquo; to
            assign editors or peer reviewers.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {members.map((m) => (
            <div
              key={m.id}
              className="bg-white border border-[#E5DFD3] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-serif text-lg font-semibold text-[#0B192C]">{m.name}</span>
                  <span className="font-mono text-[11px] uppercase px-2 py-0.5 bg-[#0B192C] text-[#FAF8F3]">
                    {m.role}
                  </span>
                  <span
                    className={`font-mono text-[11px] uppercase px-2 py-0.5 ${
                      m.status === 'active'
                        ? 'bg-[#ECFDF5] text-[#166534] border border-[#BBF7D0]'
                        : m.status === 'pending'
                          ? 'bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]'
                          : 'bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]'
                    }`}
                  >
                    {m.status}
                  </span>
                </div>

                <div className="text-xs font-mono text-[#333D4B]">
                  {m.email} · Added {formatTimestamp(m.createdAt)}
                </div>

                {m.permissions?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {m.permissions.map((p) => (
                      <span
                        key={p}
                        className="px-2 py-0.5 text-[10px] font-mono bg-[#FAF8F3] border border-[#E5DFD3] text-[#0B192C]"
                      >
                        {EDITORIAL_PERMISSION_LABELS[p] || p}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditModal(m)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
                >
                  <Edit3 size={13} />
                  <span>Edit Role &amp; Access</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRemoveTarget(m)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[#991B1B] text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                >
                  <Trash2 size={13} />
                  <span>Remove</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Invite / Edit Team Member Modal */}
      <DashboardModal
        open={modalOpen}
        title={editing ? 'Edit Editorial Team Member' : 'Invite Editorial Team Member'}
        subtitle="Editorial Governance Roster"
        onClose={() => setModalOpen(false)}
        busy={saving}
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-[#0B192C] mb-1">Full Name *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Dr. Ananya Verma"
              className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#0B192C] mb-1">Email Address *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="editor@law.edu"
              className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0B192C] mb-1">Assigned Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as TeamMemberRecord['role'])}
                className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
              >
                {TEAM_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#0B192C] mb-1">Invitation Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TeamMemberRecord['status'])}
                className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
              >
                <option value="pending">Pending Invitation</option>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block font-semibold text-[#0B192C]">Permissions</span>
            <div className="bg-[#FAF8F3] border border-[#E5DFD3] p-3 space-y-1.5">
              {PERM_LIST.map((p) => (
                <label key={p} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={permissions.includes(p)}
                    onChange={() => togglePerm(p)}
                    className="accent-[#0B192C]"
                  />
                  <span>{EDITORIAL_PERMISSION_LABELS[p]}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 border border-[#D8D0C1] text-[#333D4B] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
            >
              {saving ? 'Saving...' : editing ? 'Update Member' : 'Send Invite / Add'}
            </button>
          </div>
        </form>
      </DashboardModal>

      <ConfirmModal
        open={Boolean(removeTarget)}
        title="Remove Editorial Team Member"
        description={`Remove ${removeTarget?.name} (${removeTarget?.email}) from the editorial roster?`}
        confirmLabel="Remove Member"
        tone="danger"
        busy={removing}
        onConfirm={handleRemove}
        onCancel={() => setRemoveTarget(null)}
      />
    </div>
  );
}
