import React from 'react';
import {
  Activity,
  BookOpen,
  Clock,
  FileText,
  FolderOpen,
  NotebookPen,
  RefreshCw,
  Shield,
  UserCheck,
  Users,
} from 'lucide-react';
import { FirebaseDependencyBanner, WorkspaceSkeleton } from '../dashboard/DashboardModal';
import {
  formatTimestamp,
  type AuditLogEntry,
  type FounderTab,
  type PlatformStats,
} from './founderTypes';

interface FounderOverviewPanelProps {
  stats: PlatformStats | null;
  recentActivities: AuditLogEntry[];
  loading: boolean;
  error: string;
  isIamUnavailable: boolean;
  onRefresh: () => void;
  onNavigateTab: (tab: FounderTab) => void;
}

export function FounderOverviewPanel({
  stats,
  recentActivities,
  loading,
  error,
  isIamUnavailable,
  onRefresh,
  onNavigateTab,
}: FounderOverviewPanelProps) {
  const kpis: Array<{
    label: string;
    value: number;
    icon: React.ReactNode;
    tab: FounderTab;
    sub: string;
  }> = [
    {
      label: 'Registered Users',
      value: stats?.totalUsers ?? 0,
      icon: <Users size={15} className="text-[#9C7932]" />,
      tab: 'users',
      sub: 'Firebase Auth + Firestore',
    },
    {
      label: 'Registered Authors',
      value: stats?.totalAuthors ?? 0,
      icon: <UserCheck size={15} className="text-[#9C7932]" />,
      tab: 'users',
      sub: 'Author role accounts',
    },
    {
      label: 'Total Manuscripts',
      value: stats?.totalManuscripts ?? 0,
      icon: <FileText size={15} className="text-[#9C7932]" />,
      tab: 'manuscripts',
      sub: 'Editorial repository',
    },
    {
      label: 'Published Articles',
      value: stats?.totalPublishedArticles ?? 0,
      icon: <BookOpen size={15} className="text-[#9C7932]" />,
      tab: 'publications',
      sub: 'Live on journal catalogue',
    },
    {
      label: 'Pending Submissions',
      value: stats?.totalPendingSubmissions ?? 0,
      icon: <Clock size={15} className="text-[#9C7932]" />,
      tab: 'manuscripts',
      sub: 'Awaiting decision / review',
    },
    {
      label: 'Editorial Team',
      value: stats?.totalTeamMembers ?? 0,
      icon: <Shield size={15} className="text-[#9C7932]" />,
      tab: 'team',
      sub: 'Editors & reviewers',
    },
    {
      label: 'Editor Applications',
      value: stats?.totalEditorApplications ?? 0,
      icon: <UserCheck size={15} className="text-[#9C7932]" />,
      tab: 'editor_applications',
      sub: `${stats?.pendingEditorApplications ?? 0} pending review`,
    },
    {
      label: 'Workspace Files',
      value: stats?.totalFiles ?? 0,
      icon: <FolderOpen size={15} className="text-[#9C7932]" />,
      tab: 'files',
      sub: 'Cloud Storage records',
    },
    {
      label: 'Workspace Notes',
      value: stats?.totalNotes ?? 0,
      icon: <NotebookPen size={15} className="text-[#9C7932]" />,
      tab: 'notes',
      sub: 'Research outlines across users',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E5DFD3] p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#9C7932]">
            Platform Executive Overview · Live Firestore Aggregates
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B192C] mt-0.5">
            Aequivara Governance Summary
          </h2>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={onRefresh}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] disabled:opacity-50 cursor-pointer shrink-0"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          <span>Refresh Live Metrics</span>
        </button>
      </div>

      {error && (
        <FirebaseDependencyBanner
          message={
            isIamUnavailable
              ? `${error} — Expected in AI Studio Preview where the shared preview service account was intentionally left without IAM grants. Live metrics activate automatically when deployed to Cloud Run with your dedicated service account.`
              : error
          }
        />
      )}

      {loading && !stats ? (
        <WorkspaceSkeleton rows={2} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {kpis.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onNavigateTab(item.tab)}
              className="text-left bg-white border border-[#E5DFD3] hover:border-[#0B192C] transition-colors p-5 space-y-2 cursor-pointer"
            >
              <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.14em] text-[#5B6676]">
                <span>{item.label}</span>
                {item.icon}
              </div>
              <div className="font-serif text-3xl font-semibold text-[#0B192C] tabular-nums">
                {item.value}
              </div>
              <div className="text-[11px] text-[#5B6676]">{item.sub}</div>
            </button>
          ))}
        </div>
      )}

      {/* Recent Platform Activities */}
      <section className="bg-white border border-[#E5DFD3] p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[#E5DFD3] pb-3">
          <div className="flex items-center gap-2">
            <Activity size={16} className="text-[#9C7932]" />
            <h3 className="font-serif text-xl font-semibold text-[#0B192C]">
              Recent Platform Activities
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('activity')}
            className="text-xs font-semibold text-[#0B192C] hover:text-[#9C7932] underline underline-offset-4 cursor-pointer"
          >
            Open Full Audit Trail
          </button>
        </div>

        {recentActivities.length === 0 ? (
          <p className="text-xs text-[#5B6676] py-6 text-center bg-[#FAF8F3] border border-[#E5DFD3]">
            No administrative audit events recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-[#EFECE2]">
            {recentActivities.map((entry) => (
              <div
                key={entry.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] uppercase px-2 py-0.5 bg-[#0B192C] text-[#FAF8F3]">
                      {entry.action}
                    </span>
                    <span className="font-semibold text-[#0B192C]">{entry.actorEmail}</span>
                  </div>
                  <div className="text-[#5B6676] font-mono text-[11px] truncate">
                    Target: {entry.targetType} / {entry.targetRecord}
                  </div>
                </div>
                <span className="font-mono text-[11px] text-[#5B6676] tabular-nums shrink-0">
                  {formatTimestamp(entry.timestamp)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
