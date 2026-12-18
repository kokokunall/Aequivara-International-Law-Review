import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Ban,
  CheckCircle2,
  RefreshCw,
  Search,
  Shield,
  Trash2,
} from 'lucide-react';
import {
  EDITORIAL_PERMISSION_LABELS,
  type EditorialPermission,
} from '../../lib/constants';
import { apiRequest } from '../../lib/api';
import { useApp } from '../../context/AppContext';
import {
  fetchFounderUsersFallbackViaFirestore,
  updateFounderEditorProfilePermissionsViaFirestore,
} from '../../lib/editorialService';
import {
  ConfirmModal,
  DashboardModal,
  FirebaseDependencyBanner,
  WorkspaceSkeleton,
} from '../dashboard/DashboardModal';
import {
  formatFounderApiError,
  formatTimestamp,
  type ManagedUserRecord,
  type UserActivityDetail,
} from './founderTypes';

const ALL_PERMS: EditorialPermission[] = [
  'managing_editor',
  'research_paper_editor',
  'legal_article_editor',
  'blog_editor',
  'reviewer',
];

const ASSIGNABLE_ROLES = [
  { value: 'author', label: 'Author' },
  { value: 'reviewer', label: 'Reviewer' },
  { value: 'editor', label: 'Editor' },
  { value: 'managing_editor', label: 'Managing Editor' },
] as const;

interface FounderUsersPanelProps {
  onToast: (type: 'success' | 'error', text: string) => void;
}

export function FounderUsersPanel({ onToast }: FounderUsersPanelProps) {
  const { user } = useApp();
  const [users, setUsers] = useState<ManagedUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isIamError, setIsIamError] = useState(false);

  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');

  // Modals
  const [activityTarget, setActivityTarget] = useState<ManagedUserRecord | null>(null);
  const [activityData, setActivityData] = useState<UserActivityDetail | null>(null);
  const [activityLoading, setActivityLoading] = useState(false);

  const [permTarget, setPermTarget] = useState<ManagedUserRecord | null>(null);
  const [editRole, setEditRole] = useState('author');
  const [editPerms, setEditPerms] = useState<EditorialPermission[]>([]);
  const [permBusy, setPermBusy] = useState(false);

  const [statusTarget, setStatusTarget] = useState<ManagedUserRecord | null>(null);
  const [statusBusy, setStatusBusy] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ManagedUserRecord | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ users: ManagedUserRecord[] }>('/api/founder/admin/users');
      setUsers(res.users || []);
      setIsIamError(false);
    } catch (err) {
      const formatted = formatFounderApiError(err);
      if (formatted.isIamUnavailable && user?.isVerifiedFounder) {
        try {
          const fsUsers = await fetchFounderUsersFallbackViaFirestore();
          setUsers(fsUsers);
          setIsIamError(false);
          setError('');
          return;
        } catch (fsErr) {
          setError(
            fsErr instanceof Error ? fsErr.message : 'Unable to load users from Firestore.'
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
    void loadUsers();
  }, [loadUsers]);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });
  }, [users, query, roleFilter, statusFilter]);

  const openActivityModal = async (target: ManagedUserRecord) => {
    setActivityTarget(target);
    setActivityData(null);
    setActivityLoading(true);
    try {
      const detail = await apiRequest<UserActivityDetail>(
        `/api/founder/admin/users/${encodeURIComponent(target.uid)}/activity`
      );
      setActivityData(detail);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to load user profile.');
    } finally {
      setActivityLoading(false);
    }
  };

  const openPermissionModal = (target: ManagedUserRecord) => {
    setPermTarget(target);
    setEditRole(
      ASSIGNABLE_ROLES.some((r) => r.value === target.role) ? target.role : 'author'
    );
    setEditPerms(Array.isArray(target.permissions) ? target.permissions : []);
  };

  const togglePermission = (perm: EditorialPermission) => {
    setEditPerms((prev) =>
      prev.includes(perm) ? prev.filter((item) => item !== perm) : [...prev, perm]
    );
  };

  const handleSavePermissions = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!permTarget) return;
    setPermBusy(true);
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/founder/admin/users/${encodeURIComponent(permTarget.uid)}/permissions`,
        {
          method: 'PATCH',
          body: { role: editRole, permissions: editPerms },
        }
      );
      onToast('success', res.message);
      setPermTarget(null);
      await loadUsers();
    } catch (err) {
      const formatted = formatFounderApiError(err);
      if (formatted.isIamUnavailable && user?.isVerifiedFounder) {
        try {
          if (editRole === 'author') {
            await updateFounderEditorProfilePermissionsViaFirestore({
              uid: permTarget.uid,
              role: 'reviewer',
              permissions: [],
              status: 'suspended',
            });
          } else {
            const editorRole: 'editor' | 'managing_editor' | 'reviewer' =
              editRole === 'managing_editor' || editRole === 'reviewer' ? editRole : 'editor';
            await updateFounderEditorProfilePermissionsViaFirestore({
              uid: permTarget.uid,
              role: editorRole,
              permissions: editPerms,
              status: 'active',
            });
          }
          onToast(
            'success',
            'Editorial permissions saved in Firestore. Firebase Auth custom claims synchronize when Cloud Run Admin SDK is active.'
          );
          setPermTarget(null);
          await loadUsers();
          return;
        } catch (fsErr) {
          onToast(
            'error',
            fsErr instanceof Error ? fsErr.message : 'Unable to update permissions in Firestore.'
          );
          return;
        }
      }
      onToast('error', err instanceof Error ? err.message : 'Unable to update permissions.');
    } finally {
      setPermBusy(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!statusTarget) return;
    setStatusBusy(true);
    const nextStatus = statusTarget.status === 'active' ? 'suspended' : 'active';
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/founder/admin/users/${encodeURIComponent(statusTarget.uid)}/status`,
        {
          method: 'PATCH',
          body: { status: nextStatus },
        }
      );
      onToast('success', res.message);
      setStatusTarget(null);
      await loadUsers();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to update account status.');
    } finally {
      setStatusBusy(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteTarget) return;
    setDeleteBusy(true);
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/founder/admin/users/${encodeURIComponent(deleteTarget.uid)}`,
        { method: 'DELETE' }
      );
      onToast('success', res.message);
      setDeleteTarget(null);
      setDeleteConfirmText('');
      await loadUsers();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to delete account.');
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E5DFD3] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#9C7932]">
              Firebase Auth &amp; Firestore Governance
            </p>
            <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
              User Account Management ({filteredUsers.length})
            </h2>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadUsers()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Reload Directory</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5B6676]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search registered users by name, email, or UID..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              aria-label="Filter by role"
              className="w-full px-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3]"
            >
              <option value="all">All Roles</option>
              <option value="founder">Founder</option>
              <option value="managing_editor">Managing Editor</option>
              <option value="editor">Editor</option>
              <option value="reviewer">Reviewer</option>
              <option value="author">Author</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | 'active' | 'suspended')
              }
              aria-label="Filter by status"
              className="w-full px-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3]"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Accounts</option>
              <option value="suspended">Suspended Accounts</option>
            </select>
          </div>
        </div>
      </div>

      {error && (
        <FirebaseDependencyBanner
          message={
            isIamError
              ? `${error} — User listing requires the dedicated Cloud Run service account (roles/firebaseauth.admin & roles/datastore.user).`
              : error
          }
        />
      )}

      {loading ? (
        <WorkspaceSkeleton rows={3} />
      ) : filteredUsers.length === 0 ? (
        <div className="bg-white border border-[#E5DFD3] p-8 text-center text-xs text-[#5B6676]">
          No registered user accounts match your current filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredUsers.map((u) => (
            <div
              key={u.uid}
              className="bg-white border border-[#E5DFD3] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-serif text-lg font-semibold text-[#0B192C]">
                    {u.displayName}
                  </span>
                  <span className="font-mono text-[11px] uppercase px-2 py-0.5 bg-[#0B192C] text-[#FAF8F3]">
                    {u.role}
                  </span>
                  <span
                    className={`font-mono text-[11px] uppercase px-2 py-0.5 ${
                      u.status === 'active'
                        ? 'bg-[#ECFDF5] text-[#166534] border border-[#BBF7D0]'
                        : 'bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]'
                    }`}
                  >
                    {u.status}
                  </span>
                  {u.isFounder && (
                    <span className="font-mono text-[11px] uppercase px-2 py-0.5 bg-[#C8A45D] text-[#0B192C] font-semibold">
                      Exclusive Founder
                    </span>
                  )}
                </div>

                <div className="text-xs font-mono text-[#333D4B] flex flex-wrap items-center gap-2">
                  <span>{u.email}</span>
                  <span>·</span>
                  <span>UID: {u.uid}</span>
                  <span>·</span>
                  <span>{u.emailVerified ? 'Verified' : 'Unverified Email'}</span>
                </div>

                <div className="text-[11px] text-[#5B6676] font-mono tabular-nums">
                  Registered: {formatTimestamp(u.createdAt)} · Last Sign-In:{' '}
                  {formatTimestamp(u.lastSignInAt)}
                </div>

                {u.permissions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {u.permissions.map((perm) => (
                      <span
                        key={perm}
                        className="px-2 py-0.5 text-[10px] font-mono bg-[#FAF8F3] border border-[#E5DFD3] text-[#0B192C]"
                      >
                        {EDITORIAL_PERMISSION_LABELS[perm] || perm}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void openActivityModal(u)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
                >
                  <Activity size={13} />
                  <span>Profile &amp; Activity</span>
                </button>

                {!u.isFounder && (
                  <>
                    <button
                      type="button"
                      onClick={() => openPermissionModal(u)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
                    >
                      <Shield size={13} />
                      <span>Permissions</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatusTarget(u)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer ${
                        u.status === 'active'
                          ? 'border border-[#B45309] text-[#B45309] hover:bg-[#FFFBEB]'
                          : 'bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845]'
                      }`}
                    >
                      {u.status === 'active' ? <Ban size={13} /> : <CheckCircle2 size={13} />}
                      <span>{u.status === 'active' ? 'Suspend' : 'Activate'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteTarget(u);
                        setDeleteConfirmText('');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[#991B1B] text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                    >
                      <Trash2 size={13} />
                      <span>Delete</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* User Activity & Profile Modal */}
      <DashboardModal
        open={Boolean(activityTarget)}
        title={activityTarget?.displayName || 'User Profile'}
        subtitle="Account Profile & Activity Audit"
        onClose={() => setActivityTarget(null)}
        maxWidthClass="max-w-2xl"
      >
        {activityLoading || !activityData ? (
          <WorkspaceSkeleton rows={2} />
        ) : (
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#FAF8F3] border border-[#E5DFD3] p-4">
              <div>
                <div className="text-[10px] font-mono uppercase text-[#5B6676]">Files</div>
                <div className="font-serif text-2xl font-semibold text-[#0B192C]">
                  {activityData.workspaceCounts.files}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-mono uppercase text-[#5B6676]">Notes</div>
                <div className="font-serif text-2xl font-semibold text-[#0B192C]">
                  {activityData.workspaceCounts.notes}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-mono uppercase text-[#5B6676]">Folders</div>
                <div className="font-serif text-2xl font-semibold text-[#0B192C]">
                  {activityData.workspaceCounts.folders}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="font-semibold text-[#0B192C]">Firebase Auth Record</div>
              <div className="p-3 bg-[#FAF8F3] border border-[#E5DFD3] font-mono space-y-1">
                <div>UID: {activityData.user.uid}</div>
                <div>Email: {activityData.user.email}</div>
                <div>Role: {activityData.user.role}</div>
                <div>Created: {formatTimestamp(activityData.user.createdAt)}</div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-semibold text-[#0B192C]">
                Manuscripts ({activityData.manuscripts.length})
              </div>
              {activityData.manuscripts.length === 0 ? (
                <p className="text-[#5B6676]">No submitted manuscripts associated with this UID.</p>
              ) : (
                <div className="divide-y divide-[#EFECE2] border border-[#E5DFD3]">
                  {activityData.manuscripts.map((m) => (
                    <div key={m.id} className="p-3 flex items-center justify-between gap-2">
                      <span className="font-medium text-[#0B192C]">{m.title}</span>
                      <span className="font-mono text-[11px] uppercase text-[#9C7932]">
                        {m.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </DashboardModal>

      {/* Permissions & Role Modal (Founder escalation blocked server-side & UI-side) */}
      <DashboardModal
        open={Boolean(permTarget)}
        title={`Manage Role & Permissions`}
        subtitle={permTarget?.email}
        onClose={() => setPermTarget(null)}
        busy={permBusy}
      >
        <form onSubmit={handleSavePermissions} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-[#0B192C] mb-1">Assigned Role</label>
            <select
              value={editRole}
              onChange={(e) => setEditRole(e.target.value)}
              className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
            >
              {ASSIGNABLE_ROLES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[#5B6676] mt-1">
              Founder privileges are strictly exclusive and cannot be assigned here.
            </p>
          </div>

          <div className="space-y-2">
            <span className="block font-semibold text-[#0B192C]">Editorial Permissions</span>
            <div className="space-y-1.5 bg-[#FAF8F3] border border-[#E5DFD3] p-3">
              {ALL_PERMS.map((perm) => (
                <label key={perm} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editPerms.includes(perm)}
                    onChange={() => togglePermission(perm)}
                    className="accent-[#0B192C]"
                  />
                  <span>{EDITORIAL_PERMISSION_LABELS[perm]}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={permBusy}
              onClick={() => setPermTarget(null)}
              className="px-4 py-2 border border-[#D8D0C1] text-[#333D4B] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={permBusy}
              className="px-5 py-2 font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
            >
              {permBusy ? 'Saving Claims...' : 'Save Role & Claims'}
            </button>
          </div>
        </form>
      </DashboardModal>

      {/* Suspend / Activate Confirmation */}
      <ConfirmModal
        open={Boolean(statusTarget)}
        title={
          statusTarget?.status === 'active' ? 'Suspend User Account' : 'Reactivate User Account'
        }
        description={
          statusTarget?.status === 'active'
            ? `Suspending ${statusTarget.email} will disable Firebase Authentication sign-ins and revoke active refresh tokens immediately.`
            : `Reactivating ${statusTarget?.email} restores Firebase Authentication access.`
        }
        confirmLabel={statusTarget?.status === 'active' ? 'Suspend Account' : 'Activate Account'}
        tone={statusTarget?.status === 'active' ? 'danger' : 'primary'}
        busy={statusBusy}
        onConfirm={handleToggleStatus}
        onCancel={() => setStatusTarget(null)}
      />

      {/* Secure Typed-Confirmation Delete Account Modal */}
      <DashboardModal
        open={Boolean(deleteTarget)}
        title="Permanently Delete User Account"
        subtitle="Irreversible Security Action"
        onClose={() => setDeleteTarget(null)}
        busy={deleteBusy}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleDeleteAccount} className="space-y-4 text-xs">
          <p className="text-[#333D4B] leading-relaxed">
            This will permanently delete the Firebase Authentication user{' '}
            <strong className="font-mono text-[#0B192C]">{deleteTarget?.email}</strong> along with
            their Firestore <code className="font-mono">users/{deleteTarget?.uid}</code> workspace
            records. Type <strong>DELETE</strong> below to confirm.
          </p>
          <input
            required
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
            placeholder="Type DELETE to confirm"
            className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3] font-mono"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={deleteBusy}
              onClick={() => setDeleteTarget(null)}
              className="px-4 py-2 border border-[#D8D0C1] text-[#333D4B] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={deleteBusy || deleteConfirmText.trim() !== 'DELETE'}
              className="px-5 py-2 font-semibold bg-[#991B1B] text-white disabled:opacity-40 cursor-pointer"
            >
              {deleteBusy ? 'Deleting...' : 'Delete Permanently'}
            </button>
          </div>
        </form>
      </DashboardModal>
    </div>
  );
}
