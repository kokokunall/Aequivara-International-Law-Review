import React, { useMemo } from 'react';
import {
  ArrowRight,
  FileText,
  FolderOpen,
  NotebookPen,
  Pin,
  Plus,
  Users,
} from 'lucide-react';
import type {
  WorkspaceFile,
  WorkspaceFolder,
  WorkspaceNote,
  WorkspaceSection,
  WorkspaceTeamMember,
} from '../../lib/workspaceTypes';
import {
  computeWorkspaceStats,
  countWordsAndChars,
  formatFileSize,
  formatWorkspaceDate,
} from '../../lib/workspaceUtils';
import { FirebaseDependencyBanner, WorkspaceSkeleton } from './DashboardModal';

interface WorkspaceOverviewProps {
  displayName: string;
  hasRealName?: boolean;
  onEditProfile?: () => void;
  folders: WorkspaceFolder[];
  files: WorkspaceFile[];
  notes: WorkspaceNote[];
  members: WorkspaceTeamMember[];
  submissionsCount: number;
  loading: boolean;
  syncError: string;
  onNavigateSection: (section: WorkspaceSection) => void;
}

export function WorkspaceOverview({
  displayName,
  hasRealName = true,
  onEditProfile,
  folders,
  files,
  notes,
  members,
  submissionsCount,
  loading,
  syncError,
  onNavigateSection,
}: WorkspaceOverviewProps) {
  const stats = useMemo(
    () => computeWorkspaceStats({ folders, files, notes, members }),
    [folders, files, notes, members]
  );

  const recentFiles = useMemo(() => files.slice(0, 5), [files]);
  const highlightedNotes = useMemo(() => {
    return [...notes]
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0);
      })
      .slice(0, 5);
  }, [notes]);

  return (
    <div className="space-y-6">
      <FirebaseDependencyBanner message={syncError} />

      {/* Welcome & Quick Action Strip */}
      <div className="bg-white border border-[#E5DFD3] p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#9C7932]">
            Workspace Overview · Aequivara Cloud
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B192C]">
            {hasRealName && displayName
              ? `Welcome back, ${displayName}`
              : 'Welcome to Your Workspace'}
          </h2>
          {!hasRealName && onEditProfile ? (
            <p className="text-xs text-[#5B6676] flex flex-wrap items-center gap-2">
              <span>Add your full name so it appears on your profile and manuscript submissions.</span>
              <button
                type="button"
                onClick={onEditProfile}
                className="font-semibold text-[#0B192C] underline underline-offset-2 hover:text-[#9C7932] cursor-pointer"
              >
                Add Your Name
              </button>
            </p>
          ) : (
            <p className="text-xs text-[#5B6676]">
              Manage your encrypted research files, legal notes, collaborator invitations, and
              manuscript submissions from one unified workspace.
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateSection('files')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
          >
            <FolderOpen size={13} />
            <span>Open My Files</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('notes')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
          >
            <NotebookPen size={13} />
            <span>Open My Notes</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('new')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#C8A45D] text-[#0B192C] hover:bg-[#D5B574] cursor-pointer"
          >
            <Plus size={13} />
            <span>Submit Manuscript</span>
          </button>
        </div>
      </div>

      {/* KPI Metrics Row */}
      {loading ? (
        <WorkspaceSkeleton rows={2} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => onNavigateSection('files')}
            className="text-left bg-white border border-[#E5DFD3] hover:border-[#0B192C] transition-colors p-5 space-y-2 cursor-pointer"
          >
            <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.14em] text-[#5B6676]">
              <span>My Files &amp; Storage</span>
              <FolderOpen size={14} className="text-[#9C7932]" />
            </div>
            <div className="font-serif text-3xl font-semibold text-[#0B192C] tabular-nums">
              {stats.totalFiles}
            </div>
            <div className="text-xs text-[#5B6676] font-mono tabular-nums">
              {stats.totalFolders} folders · {formatFileSize(stats.totalBytesUsed)} used
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateSection('notes')}
            className="text-left bg-white border border-[#E5DFD3] hover:border-[#0B192C] transition-colors p-5 space-y-2 cursor-pointer"
          >
            <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.14em] text-[#5B6676]">
              <span>Research Notes</span>
              <NotebookPen size={14} className="text-[#9C7932]" />
            </div>
            <div className="font-serif text-3xl font-semibold text-[#0B192C] tabular-nums">
              {stats.totalNotes}
            </div>
            <div className="text-xs text-[#5B6676] font-mono tabular-nums">
              {stats.pinnedNotes} pinned to top
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateSection('team')}
            className="text-left bg-white border border-[#E5DFD3] hover:border-[#0B192C] transition-colors p-5 space-y-2 cursor-pointer"
          >
            <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.14em] text-[#5B6676]">
              <span>Team Directory</span>
              <Users size={14} className="text-[#9C7932]" />
            </div>
            <div className="font-serif text-3xl font-semibold text-[#0B192C] tabular-nums">
              {stats.totalMembers}
            </div>
            <div className="text-xs text-[#5B6676] font-mono tabular-nums">
              {stats.pendingInvitations} pending invitations
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateSection('submissions')}
            className="text-left bg-white border border-[#E5DFD3] hover:border-[#0B192C] transition-colors p-5 space-y-2 cursor-pointer"
          >
            <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.14em] text-[#5B6676]">
              <span>Journal Manuscripts</span>
              <FileText size={14} className="text-[#9C7932]" />
            </div>
            <div className="font-serif text-3xl font-semibold text-[#0B192C] tabular-nums">
              {submissionsCount}
            </div>
            <div className="text-xs text-[#5B6676]">
              Peer review &amp; editorial tracker
            </div>
          </button>
        </div>
      )}

      {/* Split Live Activity Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Recent Files */}
        <section className="bg-white border border-[#E5DFD3] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E5DFD3] pb-3">
            <h3 className="font-serif text-xl font-semibold text-[#0B192C]">
              Recently Uploaded Files
            </h3>
            <button
              type="button"
              onClick={() => onNavigateSection('files')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B192C] hover:text-[#9C7932] cursor-pointer"
            >
              <span>Manage All</span>
              <ArrowRight size={13} />
            </button>
          </div>

          {recentFiles.length === 0 ? (
            <p className="text-xs text-[#5B6676] py-6 text-center bg-[#FAF8F3] border border-[#E5DFD3]">
              No files uploaded to your cloud workspace yet.
            </p>
          ) : (
            <div className="divide-y divide-[#EFECE2]">
              {recentFiles.map((file) => (
                <div key={file.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#0B192C] truncate">{file.name}</div>
                    <div className="text-[11px] font-mono text-[#5B6676] tabular-nums">
                      {file.fileType} · {formatFileSize(file.size)}
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-[#5B6676] tabular-nums shrink-0">
                    {formatWorkspaceDate(file.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Pinned & Recent Notes */}
        <section className="bg-white border border-[#E5DFD3] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E5DFD3] pb-3">
            <h3 className="font-serif text-xl font-semibold text-[#0B192C]">
              Pinned &amp; Recent Notes
            </h3>
            <button
              type="button"
              onClick={() => onNavigateSection('notes')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B192C] hover:text-[#9C7932] cursor-pointer"
            >
              <span>Open Notes</span>
              <ArrowRight size={13} />
            </button>
          </div>

          {highlightedNotes.length === 0 ? (
            <p className="text-xs text-[#5B6676] py-6 text-center bg-[#FAF8F3] border border-[#E5DFD3]">
              No research notes created yet. Start capturing case citations or outlines in My Notes.
            </p>
          ) : (
            <div className="divide-y divide-[#EFECE2]">
              {highlightedNotes.map((note) => {
                const { words } = countWordsAndChars(note.content);
                return (
                  <div key={note.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        {note.isPinned && <Pin size={12} className="text-[#9C7932] shrink-0" />}
                        <span className="text-xs font-semibold text-[#0B192C] truncate">
                          {note.title}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-[#5B6676] tabular-nums">
                        {words} words · Updated {formatWorkspaceDate(note.updatedAt)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
