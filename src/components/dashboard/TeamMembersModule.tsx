import React, { useEffect, useMemo, useState } from 'react';
import {
  Info,
  Pencil,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { resolveApiUrl } from '../../lib/api';
import {
  inviteWorkspaceTeamMember,
  removeWorkspaceTeamMember,
  updateWorkspaceTeamMember,
} from '../../lib/workspaceService';
import type {
  InviteableTeamRole,
  TeamMemberStatus,
  TeamRole,
  WorkspaceTeamMember,
} from '../../lib/workspaceTypes';
import {
  ALLOWED_CLIENT_INVITE_ROLES,
  computeWorkspaceStats,
  filterTeamMembers,
  formatWorkspaceDate,
  validateTeamMemberInput,
} from '../../lib/workspaceUtils';
import {
  ConfirmModal,
  DashboardModal,
  FirebaseDependencyBanner,
  WorkspaceSkeleton,
} from './DashboardModal';

interface TeamMembersModuleProps {
  uid: string;
  ownerName: string;
  ownerEmail: string;
  members: WorkspaceTeamMember[];
  loading: boolean;
  syncError: string;
  onToast: (type: 'success' | 'error', text: string) => void;
}

const STATUS_LABELS: Record<TeamMemberStatus, string> = {
  pending: 'Pending Acceptance',
  active: 'Active',
  revoked: 'Revoked',
};

export function TeamMembersModule({
  uid,
  ownerName,
  ownerEmail,
  members,
  loading,
  syncError,
  onToast,
}: TeamMembersModuleProps) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<TeamRole | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<TeamMemberStatus | 'all'>('all');
  const [capabilities, setCapabilities] = useState<{
    smtpConfigured: boolean;
    adminSdkConfigured: boolean;
  }>({ smtpConfigured: false, adminSdkConfigured: false });

  // Invite Modal
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<InviteableTeamRole>('Editor');
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteError, setInviteError] = useState('');

  // Edit Member Modal
  const [editingMember, setEditingMember] = useState<WorkspaceTeamMember | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<InviteableTeamRole>('Editor');
  const [editStatus, setEditStatus] = useState<'pending' | 'revoked'>('pending');
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState('');

  // Remove Member Confirm Modal
  const [removingMember, setRemovingMember] = useState<WorkspaceTeamMember | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);
  const [removeError, setRemoveError] = useState('');

  useEffect(() => {
    let active = true;
    fetch(resolveApiUrl('/api/workspace/capabilities'))
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && typeof data.adminSdkConfigured === 'boolean') {
          setCapabilities({
            smtpConfigured: Boolean(data.smtpConfigured),
            adminSdkConfigured: Boolean(data.adminSdkConfigured),
          });
        }
      })
      .catch(() => {
        // Static / offline mode keeps conservative false capabilities
      });
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(
    () => computeWorkspaceStats({ folders: [], files: [], notes: [], members }),
    [members]
  );

  const visibleMembers = useMemo(
    () =>
      filterTeamMembers(members, {
        search,
        role: roleFilter,
        status: statusFilter,
      }),
    [members, search, roleFilter, statusFilter]
  );

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inviteBusy) return;
    setInviteError('');

    const validated = validateTeamMemberInput(
      { name: inviteName, email: inviteEmail, role: inviteRole },
      ownerEmail,
      members
    );
    if (!validated.ok) {
      setInviteError(validated.error);
      return;
    }

    setInviteBusy(true);
    try {
      await inviteWorkspaceTeamMember(uid, {
        name: validated.name,
        email: validated.email,
        role: validated.role,
      });
      onToast(
        'success',
        `Pending invitation record created for ${validated.name} (${validated.email}).`
      );
      setInviteOpen(false);
      setInviteName('');
      setInviteEmail('');
      setInviteRole('Editor');
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'Unable to create invitation.');
    } finally {
      setInviteBusy(false);
    }
  };

  const openEditModal = (member: WorkspaceTeamMember) => {
    setEditingMember(member);
    setEditName(member.name);
    setEditEmail(member.email);
    setEditRole(member.role === 'Viewer' ? 'Viewer' : 'Editor');
    setEditStatus(member.status === 'revoked' ? 'revoked' : 'pending');
    setEditError('');
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember || editBusy) return;
    setEditError('');

    const validated = validateTeamMemberInput(
      { name: editName, email: editEmail, role: editRole },
      ownerEmail,
      members,
      editingMember.id
    );
    if (!validated.ok) {
      setEditError(validated.error);
      return;
    }

    setEditBusy(true);
    try {
      await updateWorkspaceTeamMember(uid, editingMember.id, {
        name: validated.name,
        email: validated.email,
        role: validated.role,
        status: editStatus,
      });
      onToast('success', `Updated collaborator record for ${validated.name}.`);
      setEditingMember(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Unable to update collaborator.');
    } finally {
      setEditBusy(false);
    }
  };

  const handleRemoveConfirm = async () => {
    if (!removingMember || removeBusy) return;
    setRemoveBusy(true);
    setRemoveError('');
    try {
      await removeWorkspaceTeamMember(uid, removingMember.id);
      onToast('success', `Removed ${removingMember.name} from your workspace directory.`);
      setRemovingMember(null);
    } catch (err) {
      setRemoveError(err instanceof Error ? err.message : 'Unable to remove member.');
    } finally {
      setRemoveBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <FirebaseDependencyBanner message={syncError} />

      {/* Team Stats Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5DFD3] p-5">
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#5B6676]">
            Total Team Directory
          </div>
          <div className="font-serif text-3xl font-semibold text-[#0B192C] mt-1 tabular-nums">
            {stats.totalMembers}
          </div>
          <p className="text-xs text-[#5B6676] mt-1">+1 Authenticated Workspace Owner</p>
        </div>

        <div className="bg-white border border-[#E5DFD3] p-5">
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#5B6676]">
            Pending Invitations
          </div>
          <div className="font-serif text-3xl font-semibold text-[#9C7932] mt-1 tabular-nums">
            {stats.pendingInvitations}
          </div>
          <p className="text-xs text-[#5B6676] mt-1">Recorded in Firestore awaiting verification</p>
        </div>

        <div className="bg-white border border-[#E5DFD3] p-5">
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#5B6676]">
            Active Members
          </div>
          <div className="font-serif text-3xl font-semibold text-[#1E4D3B] mt-1 tabular-nums">
            {1 + stats.activeCollaborators}
          </div>
          <p className="text-xs text-[#5B6676] mt-1">Owner active; collaborators require server verification</p>
        </div>

        <div className="bg-white border border-[#E5DFD3] p-5 flex flex-col justify-between gap-2">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#5B6676]">
              Collaborator Access
            </div>
            <p className="text-xs text-[#333D4B] mt-1">
              Assign Editor or Viewer invitations scoped to this workspace.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setInviteError('');
              setInviteOpen(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
          >
            <UserPlus size={14} />
            <span>Invite Team Member</span>
          </button>
        </div>
      </div>

      {/* Honest Security & Invitation Architecture Notice */}
      <div className="bg-[#FAF8F3] border border-[#E5DFD3] p-4 flex items-start gap-3 text-xs text-[#333D4B]">
        <ShieldCheck size={16} className="text-[#0B192C] shrink-0 mt-0.5" />
        <div className="space-y-1 leading-relaxed">
          <p className="font-semibold text-[#0B192C]">
            Security-First Invitation Workflow
          </p>
          <p>
            Recording a collaborator in Firestore creates a legitimate{' '}
            <strong>pending</strong> invitation record only—it does not grant another user
            authentication or bypass private UID isolation.{' '}
            {capabilities.adminSdkConfigured
              ? 'Server-side Firebase Admin provisioning is active.'
              : 'No automated invitation email is sent because a trusted server-side Firebase Admin SDK service account & invitation dispatch endpoint are not configured yet.'}{' '}
            Your personal files and notes remain strictly private to your authenticated UID.
          </p>
        </div>
      </div>

      {/* Workspace Owner Card */}
      <div className="bg-white border border-[#E5DFD3] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#9C7932]">
            Workspace Owner (Verified by Firebase Auth UID)
          </div>
          <div className="font-serif text-xl font-semibold text-[#0B192C]">{ownerName}</div>
          <div className="text-xs font-mono text-[#5B6676]">{ownerEmail}</div>
        </div>
        <div className="text-right space-y-1 text-xs">
          <div className="font-mono font-semibold text-[#0B192C]">Role: Owner</div>
          <div className="text-[#1E4D3B] font-medium">Status: Active</div>
        </div>
      </div>

      {/* Team Directory Table & Filters */}
      <section className="bg-white border border-[#E5DFD3] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#E5DFD3] pb-4">
          <h2 className="font-serif text-xl font-semibold text-[#0B192C]">
            Collaborator Invitations ({visibleMembers.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[200px] flex-1 sm:flex-initial">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5B6676]"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or email..."
                aria-label="Search team members"
                className="w-full pl-8 pr-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as TeamRole | 'all')}
              aria-label="Filter team members by role"
              className="px-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3] text-[#0B192C]"
            >
              <option value="all">All Roles</option>
              <option value="Owner">Owner</option>
              <option value="Admin">Admin</option>
              <option value="Editor">Editor</option>
              <option value="Viewer">Viewer</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as TeamMemberStatus | 'all')}
              aria-label="Filter team members by status"
              className="px-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3] text-[#0B192C]"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="active">Active</option>
              <option value="revoked">Revoked</option>
            </select>
          </div>
        </div>

        {loading ? (
          <WorkspaceSkeleton rows={3} />
        ) : visibleMembers.length === 0 ? (
          <div className="py-10 text-center bg-[#FAF8F3] border border-[#E5DFD3] px-4 space-y-3">
            <p className="font-serif text-xl font-semibold text-[#0B192C]">
              {members.length === 0 ? 'No Collaborators Invited Yet' : 'No Matching Team Members'}
            </p>
            <p className="text-xs text-[#5B6676] max-w-md mx-auto">
              {members.length === 0
                ? 'Create a tracked collaborator invitation for co-authors, research assistants, or reviewers.'
                : 'Adjust your search query, role filter, or status filter.'}
            </p>
            {members.length === 0 && (
              <button
                type="button"
                onClick={() => {
                  setInviteError('');
                  setInviteOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
              >
                <UserPlus size={13} />
                <span>Invite Collaborator</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5DFD3] text-[11px] font-mono uppercase tracking-wider text-[#5B6676]">
                  <th className="py-2.5 pr-4 font-medium">Member Name</th>
                  <th className="py-2.5 px-3 font-medium">Email Address</th>
                  <th className="py-2.5 px-3 font-medium">Role</th>
                  <th className="py-2.5 px-3 font-medium">Status</th>
                  <th className="py-2.5 px-3 font-medium">Invited Date</th>
                  <th className="py-2.5 pl-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE2] text-xs">
                {visibleMembers.map((member) => (
                  <tr key={member.id} className="hover:bg-[#FAF8F3] transition-colors">
                    <td className="py-3 pr-4 font-semibold text-[#0B192C]">{member.name}</td>
                    <td className="py-3 px-3 font-mono text-[#333D4B]">{member.email}</td>
                    <td className="py-3 px-3 font-medium text-[#0B192C]">{member.role}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`font-medium ${
                          member.status === 'active'
                            ? 'text-[#1E4D3B]'
                            : member.status === 'revoked'
                              ? 'text-[#991B1B]'
                              : 'text-[#9C7932]'
                        }`}
                      >
                        {STATUS_LABELS[member.status] || member.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono text-[#5B6676] tabular-nums whitespace-nowrap">
                      {formatWorkspaceDate(member.invitedAt)}
                    </td>
                    <td className="py-3 pl-3">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(member)}
                          aria-label={`Edit ${member.name}`}
                          className="p-1.5 border border-[#D8D0C1] text-[#0B192C] hover:bg-white cursor-pointer"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRemoveError('');
                            setRemovingMember(member);
                          }}
                          aria-label={`Remove ${member.name}`}
                          className="p-1.5 border border-[#E2BFC4] text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* INVITE TEAM MEMBER MODAL */}
      <DashboardModal
        open={inviteOpen}
        title="Invite Workspace Collaborator"
        subtitle="Team Members"
        onClose={() => setInviteOpen(false)}
        busy={inviteBusy}
      >
        <form onSubmit={handleInviteSubmit} className="space-y-4">
          <div className="p-3 bg-[#FAF8F3] border border-[#E5DFD3] flex items-start gap-2.5 text-[11px] text-[#333D4B]">
            <Info size={14} className="text-[#9C7932] shrink-0 mt-0.5" />
            <span>
              Creates a <strong>pending</strong> invitation record in Firestore. No email is
              dispatched automatically unless server-side invitation services are configured.
            </span>
          </div>

          {inviteError && (
            <div className="p-3 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
              {inviteError}
            </div>
          )}

          <div>
            <label htmlFor="invite-name" className="block text-xs font-medium text-[#0B192C] mb-1">
              Full Name *
            </label>
            <input
              id="invite-name"
              required
              maxLength={120}
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="e.g. Dr. Meera Subramanian"
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>

          <div>
            <label htmlFor="invite-email" className="block text-xs font-medium text-[#0B192C] mb-1">
              Email Address *
            </label>
            <input
              id="invite-email"
              type="email"
              required
              maxLength={254}
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="colleague@law.edu"
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>

          <div>
            <label htmlFor="invite-role" className="block text-xs font-medium text-[#0B192C] mb-1">
              Collaborator Role *
            </label>
            <select
              id="invite-role"
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as InviteableTeamRole)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3]"
            >
              {ALLOWED_CLIENT_INVITE_ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[#5B6676] mt-1">
              Owner and Admin roles are protected by Firestore Security Rules and cannot be granted client-side.
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={inviteBusy}
              onClick={() => setInviteOpen(false)}
              className="px-4 py-2 text-xs border border-[#D8D0C1] text-[#333D4B] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={inviteBusy}
              className="px-5 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
            >
              {inviteBusy ? 'Recording Invitation...' : 'Create Pending Invitation'}
            </button>
          </div>
        </form>
      </DashboardModal>

      {/* EDIT MEMBER MODAL */}
      <DashboardModal
        open={editingMember !== null}
        title="Edit Collaborator Details"
        subtitle={editingMember?.email}
        onClose={() => setEditingMember(null)}
        busy={editBusy}
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          {editError && (
            <div className="p-3 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
              {editError}
            </div>
          )}

          <div>
            <label htmlFor="edit-member-name" className="block text-xs font-medium text-[#0B192C] mb-1">
              Full Name *
            </label>
            <input
              id="edit-member-name"
              required
              maxLength={120}
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>

          <div>
            <label htmlFor="edit-member-email" className="block text-xs font-medium text-[#0B192C] mb-1">
              Email Address *
            </label>
            <input
              id="edit-member-email"
              type="email"
              required
              maxLength={254}
              value={editEmail}
              onChange={(e) => setEditEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="edit-member-role" className="block text-xs font-medium text-[#0B192C] mb-1">
                Role
              </label>
              <select
                id="edit-member-role"
                value={editRole}
                onChange={(e) => setEditRole(e.target.value as InviteableTeamRole)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3]"
              >
                {ALLOWED_CLIENT_INVITE_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="edit-member-status" className="block text-xs font-medium text-[#0B192C] mb-1">
                Invitation Status
              </label>
              <select
                id="edit-member-status"
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as 'pending' | 'revoked')}
                className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3]"
              >
                <option value="pending">Pending Acceptance</option>
                <option value="revoked">Revoked</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={editBusy}
              onClick={() => setEditingMember(null)}
              className="px-4 py-2 text-xs border border-[#D8D0C1] text-[#333D4B] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={editBusy}
              className="px-5 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
            >
              {editBusy ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </DashboardModal>

      {/* REMOVE TEAM MEMBER CONFIRM MODAL */}
      <ConfirmModal
        open={removingMember !== null}
        title="Remove Collaborator"
        description={
          removingMember
            ? `Remove ${removingMember.name} (${removingMember.email}) from your workspace collaborator list?`
            : ''
        }
        confirmLabel="Remove Member"
        busy={removeBusy}
        error={removeError}
        onConfirm={handleRemoveConfirm}
        onCancel={() => setRemovingMember(null)}
      />
    </div>
  );
}
