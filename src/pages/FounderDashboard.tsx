import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BookOpen,
  FileText,
  FolderOpen,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Newspaper,
  NotebookPen,
  Shield,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { BRAND } from '../lib/constants';
import { apiRequest } from '../lib/api';
import { auth } from '../lib/firebase';
import {
  fetchFounderEditorApplicationsViaFirestore,
  fetchFounderManuscriptsViaFirestore,
  fetchFounderTeamMembersViaFirestore,
  fetchFounderUsersFallbackViaFirestore,
} from '../lib/editorialService';
import { applySeoMetadata } from '../lib/seo';
import {
  ensureWorkspaceUserProfile,
  subscribeFiles,
  subscribeFolders,
  subscribeNotes,
  subscribeWorkspaceUserProfile,
} from '../lib/workspaceService';
import type {
  WorkspaceFile,
  WorkspaceFolder,
  WorkspaceNote,
  WorkspaceUserProfile,
} from '../lib/workspaceTypes';
import { useApp } from '../context/AppContext';
import { MyFilesModule } from '../components/dashboard/MyFilesModule';
import { MyNotesModule } from '../components/dashboard/MyNotesModule';
import { FounderAccessGate } from '../components/founder/FounderAccessGate';
import { FounderOverviewPanel } from '../components/founder/FounderOverviewPanel';
import { FounderUsersPanel } from '../components/founder/FounderUsersPanel';
import { FounderManuscriptsPanel } from '../components/founder/FounderManuscriptsPanel';
import { FounderEditorApplicationsPanel } from '../components/founder/FounderEditorApplicationsPanel';
import { FounderPublicationsPanel } from '../components/founder/FounderPublicationsPanel';
import { FounderPublishingPanel } from '../components/founder/FounderPublishingPanel';
import { FounderTeamPanel } from '../components/founder/FounderTeamPanel';
import { FounderWebsiteSettingsPanel } from '../components/founder/FounderWebsiteSettingsPanel';
import { FounderActivityLogsPanel } from '../components/founder/FounderActivityLogsPanel';
import { FounderSecurityPanel } from '../components/founder/FounderSecurityPanel';
import {
  formatFounderApiError,
  type AuditLogEntry,
  type FounderTab,
  type PlatformStats,
} from '../components/founder/founderTypes';

export function FounderDashboard() {
  const {
    user,
    authReady,
    navigate,
    logout,
    setSession,
    refreshFounderClaims,
    refreshBootstrap,
    showNotice,
  } = useApp();

  const [tab, setTab] = useState<FounderTab>('overview');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Overview stats from /api/founder/admin/overview
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [recentActivities, setRecentActivities] = useState<AuditLogEntry[]>([]);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewError, setOverviewError] = useState('');
  const [overviewIamError, setOverviewIamError] = useState(false);

  // Founder's personal UID-scoped My Files & My Notes workspace state (preserved intact)
  const firebaseUid = user?.firebaseUid || auth.currentUser?.uid || null;
  const isVerifiedFounder = Boolean(user && user.role === 'founder' && user.isVerifiedFounder);
  const [wsProfile, setWsProfile] = useState<WorkspaceUserProfile | null>(null);
  const [wsFolders, setWsFolders] = useState<WorkspaceFolder[]>([]);
  const [wsFiles, setWsFiles] = useState<WorkspaceFile[]>([]);
  const [wsNotes, setWsNotes] = useState<WorkspaceNote[]>([]);
  const [wsLoading, setWsLoading] = useState(false);
  const [wsSyncError, setWsSyncError] = useState('');

  useEffect(() => {
    applySeoMetadata({
      title: 'Private Founder Console',
      description: `Exclusive administrative governance portal for ${BRAND.fullName}.`,
      path: '/founder-console',
      noIndex: true,
    });
  }, []);

  const loadOverview = useCallback(async () => {
    if (!isVerifiedFounder) return;
    setOverviewLoading(true);
    setOverviewError('');
    try {
      const res = await apiRequest<{
        stats: PlatformStats;
        recentActivities: AuditLogEntry[];
      }>('/api/founder/admin/overview');
      setStats(res.stats);
      setRecentActivities(res.recentActivities || []);
      setOverviewIamError(false);
    } catch (err) {
      const formatted = formatFounderApiError(err);
      if (formatted.isIamUnavailable && isVerifiedFounder) {
        try {
          const [msList, appList, teamList, userList] = await Promise.all([
            fetchFounderManuscriptsViaFirestore().catch(() => []),
            fetchFounderEditorApplicationsViaFirestore().catch(() => []),
            fetchFounderTeamMembersViaFirestore().catch(() => []),
            fetchFounderUsersFallbackViaFirestore().catch(() => []),
          ]);
          const publishedCount = msList.filter((m) => m.status === 'published').length;
          const pendingSubmissionsCount = msList.filter((m) =>
            [
              'pending_review',
              'submitted',
              'under_review',
              'revision_required',
              'editor_recommended',
              'accepted',
            ].includes(m.status)
          ).length;
          const pendingAppsCount = appList.filter(
            (a) => a.status === 'pending' || a.status === 'additional_info_required'
          ).length;
          const authorsCount = userList.filter((u) => u.role === 'author').length;
          setStats({
            totalUsers: userList.length,
            totalAuthors: authorsCount,
            totalManuscripts: msList.length,
            totalPublishedArticles: publishedCount,
            totalPendingSubmissions: pendingSubmissionsCount,
            totalTeamMembers: teamList.length,
            totalEditorApplications: appList.length,
            pendingEditorApplications: pendingAppsCount,
            totalFiles: wsFiles.length,
            totalNotes: wsNotes.length,
          });
          setOverviewError('');
          setOverviewIamError(false);
          return;
        } catch {
          // Fall through to IAM banner if Firestore fallback fails
        }
      }
      setOverviewError(formatted.message);
      setOverviewIamError(formatted.isIamUnavailable);
    } finally {
      setOverviewLoading(false);
    }
  }, [isVerifiedFounder, wsFiles.length, wsNotes.length]);

  useEffect(() => {
    if (isVerifiedFounder) {
      void loadOverview();
    }
  }, [isVerifiedFounder, loadOverview]);

  // Subscribe to Founder's personal Firestore workspace (My Files + My Notes)
  useEffect(() => {
    if (!authReady || !isVerifiedFounder || !firebaseUid || !user) {
      setWsProfile(null);
      setWsFolders([]);
      setWsFiles([]);
      setWsNotes([]);
      setWsLoading(false);
      setWsSyncError('');
      return;
    }

    let active = true;
    setWsLoading(true);
    setWsSyncError('');

    const loaded = { folders: false, files: false, notes: false };
    const markReady = (k: keyof typeof loaded) => {
      loaded[k] = true;
      if (loaded.folders && loaded.files && loaded.notes && active) {
        setWsLoading(false);
      }
    };

    void ensureWorkspaceUserProfile({
      uid: firebaseUid,
      email: user.email,
      displayName: user.fullName || BRAND.founder,
    }).catch((err) => {
      if (active) setWsSyncError(err instanceof Error ? err.message : 'Unable to sync profile.');
    });

    const unsubProfile = subscribeWorkspaceUserProfile(
      firebaseUid,
      (p) => {
        if (active) setWsProfile(p);
      },
      (msg) => {
        if (active) setWsSyncError(msg);
      }
    );
    const unsubFolders = subscribeFolders(
      firebaseUid,
      (items) => {
        if (!active) return;
        setWsFolders(items);
        markReady('folders');
      },
      (msg) => {
        if (!active) return;
        setWsSyncError(msg);
        markReady('folders');
      }
    );
    const unsubFiles = subscribeFiles(
      firebaseUid,
      (items) => {
        if (!active) return;
        setWsFiles(items);
        markReady('files');
      },
      (msg) => {
        if (!active) return;
        setWsSyncError(msg);
        markReady('files');
      }
    );
    const unsubNotes = subscribeNotes(
      firebaseUid,
      (items) => {
        if (!active) return;
        setWsNotes(items);
        markReady('notes');
      },
      (msg) => {
        if (!active) return;
        setWsSyncError(msg);
        markReady('notes');
      }
    );

    return () => {
      active = false;
      unsubProfile();
      unsubFolders();
      unsubFiles();
      unsubNotes();
    };
  }, [authReady, isVerifiedFounder, firebaseUid, user?.email]);

  if (!isVerifiedFounder) {
    return (
      <FounderAccessGate
        user={user}
        authReady={authReady}
        onSession={setSession}
        onRefreshClaims={refreshFounderClaims}
        onLogout={logout}
        onNavigate={navigate}
        onToast={showNotice}
      />
    );
  }

  const navGroups: Array<{
    heading: string;
    items: Array<{ id: FounderTab; label: string; icon: React.ReactNode; count?: number }>;
  }> = [
    {
      heading: 'Governance',
      items: [
        { id: 'overview', label: 'Overview', icon: <LayoutDashboard size={15} /> },
        {
          id: 'users',
          label: 'Users',
          icon: <Users size={15} />,
          count: stats?.totalUsers,
        },
        {
          id: 'manuscripts',
          label: 'Manuscripts',
          icon: <FileText size={15} />,
          count: stats?.totalManuscripts,
        },
        {
          id: 'editor_applications',
          label: 'Editor Applications',
          icon: <UserCheck size={15} />,
          count: stats?.pendingEditorApplications,
        },
        {
          id: 'publications',
          label: 'Publications',
          icon: <BookOpen size={15} />,
          count: stats?.totalPublishedArticles,
        },
        {
          id: 'blogs_news',
          label: 'Blogs & News',
          icon: <Newspaper size={15} />,
        },
        {
          id: 'team',
          label: 'Team Management',
          icon: <Shield size={15} />,
          count: stats?.totalTeamMembers,
        },
      ],
    },
    {
      heading: 'Founder Workspace',
      items: [
        {
          id: 'files',
          label: 'My Files',
          icon: <FolderOpen size={15} />,
          count: wsFiles.length,
        },
        {
          id: 'notes',
          label: 'My Notes',
          icon: <NotebookPen size={15} />,
          count: wsNotes.length,
        },
      ],
    },
    {
      heading: 'Platform & Security',
      items: [
        { id: 'website', label: 'Website Settings', icon: <Globe size={15} /> },
        { id: 'activity', label: 'Activity Logs', icon: <Activity size={15} /> },
        { id: 'security', label: 'Security Settings', icon: <ShieldCheck size={15} /> },
      ],
    },
  ];

  const selectTab = (next: FounderTab) => {
    setTab(next);
    setMobileSidebarOpen(false);
  };

  const displayName = wsProfile?.displayName || user?.fullName || BRAND.founder;

  const renderSidebar = () => (
    <div className="space-y-5">
      <div className="bg-[#0B192C] text-[#FAF8F3] p-5 border border-[#C8A45D]/50 space-y-2.5">
        <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#C8A45D]">
          Exclusive Founder &amp; Publisher
        </div>
        <div className="font-serif text-xl font-semibold text-[#FAF8F3] truncate">
          {displayName}
        </div>
        <div className="text-[11px] font-mono text-[#CBD5E1] truncate">{user?.email}</div>
        <div className="pt-2 border-t border-white/10 text-[10px] font-mono text-[#E8D9B5]">
          Custom Claim: founder = true
        </div>
      </div>

      <nav
        aria-label="Founder Console Navigation"
        className="bg-white border border-[#E5DFD3] p-3 space-y-4"
      >
        {navGroups.map((group, idx) => (
          <div
            key={group.heading}
            className={`space-y-1 ${idx > 0 ? 'border-t border-[#E5DFD3] pt-3' : ''}`}
          >
            <div className="px-2.5 pb-1 text-[10px] font-mono uppercase tracking-[0.16em] text-[#5B6676]">
              {group.heading}
            </div>
            {group.items.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0B192C] text-[#FAF8F3]'
                      : 'text-[#333D4B] hover:bg-[#FAF8F3] hover:text-[#0B192C]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <span className={active ? 'text-[#C8A45D]' : 'text-[#5B6676]'}>
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && (
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        active ? 'text-[#E8D9B5]' : 'text-[#5B6676]'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}

        <div className="border-t border-[#E5DFD3] pt-3 space-y-2">
          <button
            type="button"
            onClick={() => navigate('/dashboard/author')}
            className="w-full px-3 py-2 text-xs font-medium border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
          >
            Author Workspace View
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#D8D0C1] text-[#333D4B] hover:bg-[#FAF8F3] cursor-pointer"
          >
            <LogOut size={13} />
            <span>Sign Out</span>
          </button>
        </div>
      </nav>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      {/* Top Executive Masthead */}
      <div className="border-b border-[#E5DFD3] pb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono tracking-[0.2em] uppercase text-[#9C7932]">
            {BRAND.fullName} · Server-Verified Founder Governance
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0B192C] mt-0.5">
            Founder Administrative Console
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(true)}
          className="lg:hidden inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
        >
          <Menu size={15} />
          <span>Console Menu</span>
        </button>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#07111F]/70 lg:hidden flex"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileSidebarOpen(false);
          }}
        >
          <div className="w-80 max-w-full bg-[#FAF8F3] h-full overflow-y-auto p-4 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5DFD3] pb-3">
              <span className="font-serif text-lg font-semibold text-[#0B192C]">
                Founder Navigation
              </span>
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(false)}
                aria-label="Close console menu"
                className="p-1.5 text-[#5B6676] hover:text-[#0B192C] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            {renderSidebar()}
          </div>
        </div>
      )}

      {/* Desktop 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        <aside className="hidden lg:block lg:col-span-3 lg:sticky lg:top-24">
          {renderSidebar()}
        </aside>

        <div className="lg:col-span-9 space-y-6">
          {tab === 'overview' && (
            <FounderOverviewPanel
              stats={stats}
              recentActivities={recentActivities}
              loading={overviewLoading}
              error={overviewError}
              isIamUnavailable={overviewIamError}
              onRefresh={() => void loadOverview()}
              onNavigateTab={selectTab}
            />
          )}

          {tab === 'users' && <FounderUsersPanel onToast={showNotice} />}

          {tab === 'manuscripts' && (
            <FounderManuscriptsPanel
              onNavigate={navigate}
              onToast={showNotice}
              onUpdated={() => void loadOverview()}
            />
          )}

          {tab === 'editor_applications' && (
            <FounderEditorApplicationsPanel
              onToast={showNotice}
              onUpdated={() => void loadOverview()}
            />
          )}

          {tab === 'publications' && <FounderPublicationsPanel onToast={showNotice} />}

          {tab === 'blogs_news' && (
            <FounderPublishingPanel onNavigate={navigate} onToast={showNotice} />
          )}

          {tab === 'team' && <FounderTeamPanel onToast={showNotice} />}

          {tab === 'files' && firebaseUid && (
            <MyFilesModule
              uid={firebaseUid}
              folders={wsFolders}
              files={wsFiles}
              notes={wsNotes}
              loading={wsLoading}
              syncError={wsSyncError}
              onToast={showNotice}
            />
          )}

          {tab === 'notes' && firebaseUid && (
            <MyNotesModule
              uid={firebaseUid}
              folders={wsFolders}
              notes={wsNotes}
              loading={wsLoading}
              syncError={wsSyncError}
              onToast={showNotice}
            />
          )}

          {tab === 'website' && (
            <FounderWebsiteSettingsPanel
              onToast={showNotice}
              onSaved={() => void refreshBootstrap()}
            />
          )}

          {tab === 'activity' && <FounderActivityLogsPanel />}

          {tab === 'security' && (
            <FounderSecurityPanel
              onRefreshClaims={refreshFounderClaims}
              onToast={showNotice}
            />
          )}
        </div>
      </div>
    </div>
  );
}
