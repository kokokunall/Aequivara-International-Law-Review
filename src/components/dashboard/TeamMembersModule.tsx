import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Check,
  Copy,
  Info,
  KeyRound,
  MailCheck,
  Pencil,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { resolveApiUrl } from '../../lib/api';
import {
  acceptTeamInvitation,
  inviteWorkspaceTeamMember,
  rejectTeamInvitation,
  removeWorkspaceTeamMember,
  revokeWorkspaceInvitation,
  updateWorkspaceTeamMember,
} from '../../lib/workspaceService';
import type {
  InviteableTeamRole,
  TeamInvitation,
  TeamMemberStatus,
  TeamRole,
  WorkspaceTeamMember,
} from '../../lib/workspaceTypes';
import {
  ALLOWED_CLIENT_INVITE_ROLES,
  computeWorkspaceStats,
  filterTeamMembers,
  formatWorkspaceDate,
  isInvitationExpired,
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
  sentInvitations: TeamInvitation[];
  receivedInvitations: TeamInvitation[];
  loading: boolean;
  syncError: string;
  onToast: (type: 'success' | 'error', text: string) => void;
}

const STATUS_LABELS: Record<TeamMemberStatus, string> = {
  pending: 'Pending Acceptance',
  active: 'Accepted / Active',
  revoked: 'Revoked',
};

export function TeamMembersModule({
  uid,
  ownerName,
  ownerEmail,
  members,
  sentInvitations,
  receivedInvitations,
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
  const [createdInvitationDetails, setCreatedInvitationDetails] = useState<{
    inviteeEmail: string;
    invitationId: string;
    token: string;
  } | null>(null);

  // Accept Invitation by ID & Token Modal
  const [tokenModalOpen, setTokenModalOpen] = useState(false);
  const [acceptIdInput, setAcceptIdInput] = useState('');
  const [acceptTokenInput, setAcceptTokenInput] = useState('');
  const [acceptBusy, setAcceptBusy] = useState(false);
  const [acceptError, setAcceptError] = useState('');

  // Respond to inbox invitation state
  const [respondingId, setRespondingId] = useState<string | null>(null);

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

  // Join workspace teamMembers with authoritative sentInvitations so owner sees invitee acceptances/rejections live
  const invitationByMemberId = useMemo(() => {
    const byId = new Map<string, TeamInvitation>();
    for (const inv of sentInvitations) {
      if (inv.memberId) byId.set(inv.memberId, inv);
      if (inv.invitationId) byId.set(inv.invitationId, inv);
    }
    return byId;
  }, [sentInvitations]);

  const synchronizedMembers = useMemo(() => {
    return members.map((member) => {
      const linked =
        (member.invitationId && invitationByMemberId.get(member.invitationId)) ||
        invitationByMemberId.get(member.id);
      if (!linked) return member;
      let effectiveStatus: TeamMemberStatus = member.status;
      if (linked.status === 'accepted') {
        effectiveStatus = 'active';
      } else if (linked.status === 'revoked' || linked.status === 'rejected') {
        effectiveStatus = 'revoked';
      }
      return {
        ...member,
        status: effectiveStatus,
        invitationId: member.invitationId || linked.invitationId,
        acceptedByUid: member.acceptedByUid || linked.acceptedByUid,
      };
    });
  }, [members, invitationByMemberId]);

  const stats = useMemo(
    () => computeWorkspaceStats({ folders: [], files: [], notes: [], members: synchronizedMembers }),
    [synchronizedMembers]
  );

  const visibleMembers = useMemo(
    () =>
      filterTeamMembers(synchronizedMembers, {
        search,
        role: roleFilter,
        status: statusFilter,
      }),
    [synchronizedMembers, search, roleFilter, statusFilter]
  );

  const pendingIncoming = useMemo(
    () => receivedInvitations.filter((inv) => inv.status === 'pending'),
    [receivedInvitations]
  );

  const copyToClipboard = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      onToast('success', `${label} copied to clipboard.`);
    } catch {
      onToast('error', `Unable to copy ${label}. Select and copy it manually.`);
    }
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inviteBusy) return;
    setInviteError('');

    const validated = validateTeamMemberInput(
      { name: inviteName, email: inviteEmail, role: inviteRole },
      ownerEmail,
      synchronizedMembers
    );
    if (!validated.ok) {
      setInviteError(validated.error);
      return;
    }

    setInviteBusy(true);
    try {
      const created = await inviteWorkspaceTeamMember(uid, {
        name: validated.name,
        email: validated.email,
        role: validated.role,
        ownerName,
        ownerEmail,
      });
      setCreatedInvitationDetails({
        inviteeEmail: validated.email,
        invitationId: created.invitationId,
        token: created.token,
      });
      onToast(
        'success',
        `Invitation recorded in Firestore (${created.invitationId}) for ${validated.name}.`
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

  const handleAcceptInboxInvitation = async (inv: TeamInvitation) => {
    if (respondingId) return;
    setRespondingId(inv.invitationId);
    try {
      await acceptTeamInvitation({
        invitationId: inv.invitationId,
        tokenInput: inv.token,
        currentUid: uid,
        currentEmail: ownerEmail,
      });
      onToast(
        'success',
        `Accepted invitation from ${inv.ownerName} (${inv.role}) in Firestore.`
      );
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to accept invitation.');
    } finally {
      setRespondingId(null);
    }
  };

  const handleRejectInboxInvitation = async (inv: TeamInvitation) => {
    if (respondingId) return;
    setRespondingId(inv.invitationId);
    try {
      await rejectTeamInvitation({
        invitationId: inv.invitationId,
        currentEmail: ownerEmail,
      });
      onToast('success', `Declined invitation from ${inv.ownerName}.`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to decline invitation.');
    } finally {
      setRespondingId(null);
    }
  };

  const handleAcceptByTokenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (acceptBusy) return;
    setAcceptError('');
    const cleanId = acceptIdInput.trim();
    const cleanToken = acceptTokenInput.trim();
    if (!cleanId || !cleanToken) {
      setAcceptError('Both Invitation ID and Security Token are required.');
      return;
    }
    setAcceptBusy(true);
    try {
      const res = await acceptTeamInvitation({
        invitationId: cleanId,
        tokenInput: cleanToken,
        currentUid: uid,
        currentEmail: ownerEmail,
      });
      onToast(
        'success',
        `Invitation ${res.invitation.invitationId} accepted (${res.invitation.role}).`
      );
      setTokenModalOpen(false);
      setAcceptIdInput('');
      setAcceptTokenInput('');
    } catch (err) {
      setAcceptError(err instanceof Error ? err.message : 'Unable to accept invitation.');
    } finally {
      setAcceptBusy(false);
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
      synchronizedMembers,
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
        invitationId: editingMember.invitationId,
      });
      onToast('success', `Updated collaborator record for ${validated.name}.`);
      setEditingMember(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Unable to update collaborator.');
    } finally {
      setEditBusy(false);
    }
  };

  const handleQuickRevoke = async (member: WorkspaceTeamMember) => {
    try {
      await revokeWorkspaceInvitation({
        ownerUid: uid,
        memberId: member.id,
        invitationId: member.invitationId,
      });
      onToast('success', `Revoked invitation and collaborator status for ${member.email}.`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to revoke invitation.');
    }
  };

  const handleRemoveConfirm = async () => {
    if (!removingMember || removeBusy) return;
    setRemoveBusy(true);
    setRemoveError('');
    try {
      await removeWorkspaceTeamMember(uid, removingMember);
      onToast('success', `Removed ${removingMember.name} and linked invitation from Firestore.`);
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

      {/* Newly Created Invitation Share Details Banner */}
      {createdInvitationDetails && (
        <div className="bg-white border border-[#C8A45D] p-5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#9C7932]">
                Invitation Saved in Firestore (`teamInvitations`)
              </div>
              <h3 className="font-serif text-lg font-semibold text-[#0B192C] mt-0.5">
                Share Credentials with {createdInvitationDetails.inviteeEmail}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setCreatedInvitationDetails(null)}
              aria-label="Dismiss invitation details"
              className="p-1 text-[#5B6676] hover:text-[#0B192C] cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
          <p className="text-xs text-[#333D4B]">
            Your collaborator can accept immediately from their own Team Members inbox when signed in
            with <strong>{createdInvitationDetails.inviteeEmail}</strong>, or enter the Invitation ID
            and Token below (no automated email was sent).
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 bg-[#FAF8F3] border border-[#E5DFD3] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-mono uppercase text-[#5B6676]">Invitation ID</div>
                <div className="font-mono text-[#0B192C] truncate">
                  {createdInvitationDetails.invitationId}
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  void copyToClipboard(createdInvitationDetails.invitationId, 'Invitation ID')
                }
                aria-label="Copy Invitation ID"
                className="p-1.5 border border-[#D8D0C1] bg-white text-[#0B192C] cursor-pointer shrink-0"
              >
                <Copy size={13} />
              </button>
            </div>
            <div className="p-3 bg-[#FAF8F3] border border-[#E5DFD3] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-mono uppercase text-[#5B6676]">Security Token</div>
                <div className="font-mono text-[#0B192C] truncate">
                  {createdInvitationDetails.token}
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  void copyToClipboard(createdInvitationDetails.token, 'Invitation Token')
                }
                aria-label="Copy Security Token"
                className="p-1.5 border border-[#D8D0C1] bg-white text-[#0B192C] cursor-pointer shrink-0"
              >
                <Copy size={13} />
              </button>
            </div>
          </div>
        </div>
      )}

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
          <p className="text-xs text-[#5B6676] mt-1">Tracked in teamInvitations collection</p>
        </div>

        <div className="bg-white border border-[#E5DFD3] p-5">
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#5B6676]">
            Active Members
          </div>
          <div className="font-serif text-3xl font-semibold text-[#1E4D3B] mt-1 tabular-nums">
            {1 + stats.activeCollaborators}
          </div>
          <p className="text-xs text-[#5B6676] mt-1">Owner active; {stats.activeCollaborators} verified accepted</p>
        </div>

        <div className="bg-white border border-[#E5DFD3] p-5 flex flex-col justify-between gap-2">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#5B6676]">
              Collaborator Actions
            </div>
            <p className="text-xs text-[#333D4B] mt-1">
              Invite co-authors or accept an invitation addressed to your email.
            </p>
          </div>
          <div className="flex flex-col gap-2">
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
            <button
              type="button"
              onClick={() => {
                setAcceptError('');
                setTokenModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
            >
              <KeyRound size={13} />
              <span>Accept by ID &amp; Token</span>
            </button>
          </div>
        </div>
      </div>

      {/* Incoming Invitations For Signed-In User */}
      {receivedInvitations.length > 0 && (
        <section className="bg-white border border-[#C8A45D] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DFD3] pb-3">
            <div className="flex items-center gap-2">
              <MailCheck size={16} className="text-[#9C7932]" />
              <h2 className="font-serif text-xl font-semibold text-[#0B192C]">
                Invitations Addressed to {ownerEmail} ({pendingIncoming.length} pending)
              </h2>
            </div>
          </div>

          <div className="space-y-3">
            {receivedInvitations.map((inv) => {
              const expired = isInvitationExpired(inv.expiresAt);
              const busy = respondingId === inv.invitationId;
              return (
                <div
                  key={inv.invitationId}
                  className="p-4 bg-[#FAF8F3] border border-[#E5DFD3] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 text-xs">
                    <div className="font-semibold text-[#0B192C]">
                      {inv.ownerName} ({inv.ownerEmail}) invited you as <strong>{inv.role}</strong>
                    </div>
                    <div className="font-mono text-[11px] text-[#5B6676] flex flex-wrap gap-3">
                      <span>ID: {inv.invitationId}</span>
                      <span>Status: {inv.status}</span>
                      <span>
                        Expires: {formatWorkspaceDate(inv.expiresAt)}
                        {expired && inv.status === 'pending' ? ' (Expired)' : ''}
                      </span>
                    </div>
                  </div>

                  {inv.status === 'pending' && !expired ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleAcceptInboxInvitation(inv)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#1E4D3B] text-white hover:bg-[#163A2C] disabled:opacity-60 cursor-pointer"
                      >
                        <Check size={13} />
                        <span>{busy ? 'Processing...' : 'Accept Invitation'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleRejectInboxInvitation(inv)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#991B1B] text-[#991B1B] hover:bg-[#FEF2F2] disabled:opacity-60 cursor-pointer"
                      >
                        <X size={13} />
                        <span>Decline</span>
                      </button>
                    </div>
                  ) : (
                    <span
                      className={`text-xs font-mono font-semibold uppercase ${
                        inv.status === 'accepted'
                          ? 'text-[#1E4D3B]'
                          : inv.status === 'revoked' || inv.status === 'rejected'
                            ? 'text-[#991B1B]'
                            : 'text-[#5B6676]'
                      }`}
                    >
                      {expired && inv.status === 'pending' ? 'Expired' : inv.status}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Honest Security & Invitation Architecture Notice */}
      <div className="bg-[#FAF8F3] border border-[#E5DFD3] p-4 flex items-start gap-3 text-xs text-[#333D4B]">
        <ShieldCheck size={16} className="text-[#0B192C] shrink-0 mt-0.5" />
        <div className="space-y-1 leading-relaxed">
          <p className="font-semibold text-[#0B192C]">
            Firestore-Verified Invitation &amp; Tenant Isolation Model
          </p>
          <p>
            Every invitation writes a scoped collaborator record to{' '}
            <code className="font-mono">users/{'{uid}'}/teamMembers</code> and a token-protected,
            7-day expiring invitation record to{' '}
            <code className="font-mono">teamInvitations/{'{invitationId}'}</code>. Only the
            authenticated invitee matching the invited email address may accept or decline.{' '}
            {capabilities.smtpConfigured
              ? 'Email delivery is enabled via server SMTP.'
              : 'No automated email is sent unless server SMTP is configured; copy the Invitation ID and Security Token or ask collaborators to sign in with the invited email.'}{' '}
            Private <code className="font-mono">files</code> and <code className="font-mono">notes</code>{' '}
            remain strictly isolated to your authenticated UID unless explicitly shared.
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
              {synchronizedMembers.length === 0 ? 'No Collaborators Invited Yet' : 'No Matching Team Members'}
            </p>
            <p className="text-xs text-[#5B6676] max-w-md mx-auto">
              {synchronizedMembers.length === 0
                ? 'Create a tracked collaborator invitation for co-authors, research assistants, or reviewers.'
                : 'Adjust your search query, role filter, or status filter.'}
            </p>
            {synchronizedMembers.length === 0 && (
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
                  <th className="py-2.5 px-3 font-medium">Invitation</th>
                  <th className="py-2.5 px-3 font-medium">Invited Date</th>
                  <th className="py-2.5 pl-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE2] text-xs">
                {visibleMembers.map((member) => {
                  const linkedInv =
                    (member.invitationId && invitationByMemberId.get(member.invitationId)) ||
                    invitationByMemberId.get(member.id);
                  return (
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
                          {linkedInv?.status === 'rejected'
                            ? 'Declined by Invitee'
                            : STATUS_LABELS[member.status] || member.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-[#5B6676]">
                        {linkedInv ? (
                          <div className="flex items-center gap-1.5">
                            <span className="truncate max-w-[110px]" title={linkedInv.invitationId}>
                              {linkedInv.invitationId.slice(0, 8)}…
                            </span>
                            {linkedInv.status === 'pending' && linkedInv.token && (
                              <button
                                type="button"
                                onClick={() =>
                                  void copyToClipboard(
                                    `Invitation ID: ${linkedInv.invitationId}\nToken: ${linkedInv.token}`,
                                    'Invitation ID & Token'
                                  )
                                }
                                title="Copy Invitation ID & Token"
                                aria-label={`Copy invitation token for ${member.name}`}
                                className="p-1 border border-[#D8D0C1] bg-white text-[#0B192C] cursor-pointer"
                              >
                                <Copy size={11} />
                              </button>
                            )}
                          </div>
                        ) : (
                          <span>Legacy record</span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono text-[#5B6676] tabular-nums whitespace-nowrap">
                        {formatWorkspaceDate(member.invitedAt)}
                      </td>
                      <td className="py-3 pl-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(member)}
                            title="Edit collaborator"
                            aria-label={`Edit ${member.name}`}
                            className="p-1.5 border border-[#D8D0C1] text-[#0B192C] hover:bg-white cursor-pointer"
                          >
                            <Pencil size={13} />
                          </button>
                          {member.status !== 'revoked' && (
                            <button
                              type="button"
                              onClick={() => void handleQuickRevoke(member)}
                              title="Revoke access / invitation"
                              aria-label={`Revoke ${member.name}`}
                              className="p-1.5 border border-[#D8D0C1] text-[#9C7932] hover:bg-white cursor-pointer"
                            >
                              <Ban size={13} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setRemoveError('');
                              setRemovingMember(member);
                            }}
                            title="Remove collaborator"
                            aria-label={`Remove ${member.name}`}
                            className="p-1.5 border border-[#E2BFC4] text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* INVITE TEAM MEMBER MODAL */}
      <DashboardModal
        open={inviteOpen}
        title="Invite Workspace Collaborator"
        subtitle="Team Members & teamInvitations"
        onClose={() => setInviteOpen(false)}
        busy={inviteBusy}
      >
        <form onSubmit={handleInviteSubmit} className="space-y-4">
          <div className="p-3 bg-[#FAF8F3] border border-[#E5DFD3] flex items-start gap-2.5 text-[11px] text-[#333D4B]">
            <Info size={14} className="text-[#9C7932] shrink-0 mt-0.5" />
            <span>
              Creates a <strong>pending</strong> invitation in Firestore (`teamInvitations`) with a
              7-day expiry and verification token. No automated email is sent unless server SMTP is
              configured.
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
              {inviteBusy ? 'Creating Invitation...' : 'Create Invitation'}
            </button>
          </div>
        </form>
      </DashboardModal>

      {/* ACCEPT INVITATION BY ID & TOKEN MODAL */}
      <DashboardModal
        open={tokenModalOpen}
        title="Accept Workspace Invitation"
        subtitle={`Signed in as ${ownerEmail}`}
        onClose={() => setTokenModalOpen(false)}
        busy={acceptBusy}
      >
        <form onSubmit={handleAcceptByTokenSubmit} className="space-y-4">
          <div className="p-3 bg-[#FAF8F3] border border-[#E5DFD3] text-[11px] text-[#333D4B] leading-relaxed">
            Enter the Invitation ID and Security Token shared by the workspace owner. Firestore
            Security Rules verify that your signed-in email matches the invitation recipient and that
            the invitation has not expired or been revoked.
          </div>

          {acceptError && (
            <div className="p-3 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
              {acceptError}
            </div>
          )}

          <div>
            <label htmlFor="accept-inv-id" className="block text-xs font-medium text-[#0B192C] mb-1">
              Invitation ID *
            </label>
            <input
              id="accept-inv-id"
              required
              value={acceptIdInput}
              onChange={(e) => setAcceptIdInput(e.target.value)}
              placeholder="e.g. 8Fh3k..."
              className="w-full px-3.5 py-2.5 text-sm font-mono border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>

          <div>
            <label htmlFor="accept-inv-token" className="block text-xs font-medium text-[#0B192C] mb-1">
              Security Token *
            </label>
            <input
              id="accept-inv-token"
              required
              value={acceptTokenInput}
              onChange={(e) => setAcceptTokenInput(e.target.value)}
              placeholder="JN-INV-..."
              className="w-full px-3.5 py-2.5 text-sm font-mono border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={acceptBusy}
              onClick={() => setTokenModalOpen(false)}
              className="px-4 py-2 text-xs border border-[#D8D0C1] text-[#333D4B] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={acceptBusy}
              className="px-5 py-2 text-xs font-semibold bg-[#1E4D3B] text-white hover:bg-[#163A2C] disabled:opacity-60 cursor-pointer"
            >
              {acceptBusy ? 'Verifying...' : 'Verify & Accept'}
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
            ? `Remove ${removingMember.name} (${removingMember.email}) and revoke/delete the linked teamInvitations record from Firestore?`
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
