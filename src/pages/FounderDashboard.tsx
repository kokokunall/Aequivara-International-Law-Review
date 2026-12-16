import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  Settings,
  Shield,
  Upload,
  Users,
} from 'lucide-react';
import {
  BRAND,
  CONTENT_TYPE_LABELS,
  EDITORIAL_PERMISSION_LABELS,
  PUBLICATION_TIER_LABELS,
  SUBMISSION_STATUS_LABELS,
  type ContentType,
  type EditorialPermission,
  type PublicationTier,
  type SubmissionStatus,
  type UserRole,
} from '../lib/constants';
import { apiRequest, downloadProtectedFile, type UserProfile } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';
import { useApp } from '../context/AppContext';
import { JournalCover, JurisNovaMonogram } from '../components/BrandMark';

type FounderSection =
  | 'approval'
  | 'content'
  | 'applications'
  | 'users'
  | 'issues'
  | 'visibility'
  | 'emails'
  | 'audit'
  | 'settings';

type ContentBucket =
  | 'all_papers'
  | 'pub_papers'
  | 'pend_papers'
  | 'all_articles'
  | 'pub_articles'
  | 'pend_articles'
  | 'all_blogs'
  | 'pub_blogs'
  | 'pend_blogs'
  | 'drafts'
  | 'revisions'
  | 'rejected';

const ALL_PERMS: EditorialPermission[] = [
  'research_paper_editor',
  'legal_article_editor',
  'blog_editor',
  'reviewer',
  'managing_editor',
];

export function FounderDashboard() {
  const { user, bootstrap, navigate, logout, setSession, refreshBootstrap, showNotice } = useApp();
  const [section, setSection] = useState<FounderSection>('approval');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Founder Console Login / First-Run Claim gate state
  const [consoleEmail, setConsoleEmail] = useState('');
  const [consolePassword, setConsolePassword] = useState('');
  const [showConsolePassword, setShowConsolePassword] = useState(false);
  const [consoleError, setConsoleError] = useState('');
  const [consoleBusy, setConsoleBusy] = useState(false);

  // Approval Centre state
  const [approvalFilter, setApprovalFilter] = useState<'all' | ContentType>('all');
  const [selectedSub, setSelectedSub] = useState<any>(null);
  const [founderNotes, setFounderNotes] = useState('');
  const [issueId, setIssueId] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [assignedEditorId, setAssignedEditorId] = useState('');
  const [assignedReviewerId, setAssignedReviewerId] = useState('');
  const [pubTier, setPubTier] = useState<PublicationTier>('free_website');
  const [payStatus, setPayStatus] = useState('not_applicable');
  const [pdfUploading, setPdfUploading] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  // Central Content Management bucket
  const [bucket, setBucket] = useState<ContentBucket>('all_papers');

  // New Issue Form
  const [newVol, setNewVol] = useState('1');
  const [newIss, setNewIss] = useState('2');
  const [newIssTitle, setNewIssTitle] = useState('');
  const [newIssSeason, setNewIssSeason] = useState('2026 · Volume I');
  const [newIssNote, setNewIssNote] = useState('');
  const [newIssCurrent, setNewIssCurrent] = useState(false);

  // New Announcement Form
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');

  // Editorial Application review state
  const [appDecisionRole, setAppDecisionRole] = useState<Record<number, UserRole>>({});
  const [appDecisionPerms, setAppDecisionPerms] = useState<Record<number, EditorialPermission[]>>({});
  const [appDecisionNotes, setAppDecisionNotes] = useState<Record<number, string>>({});
  const [issuedActivationLinks, setIssuedActivationLinks] = useState<Record<number, string>>({});

  // Settings form state
  const [settingsForm, setSettingsForm] = useState<any>(null);

  useEffect(() => {
    applySeoMetadata({
      title: 'Private Founder Console',
      description: `Exclusive Founder & Publisher console for ${BRAND.fullName}.`,
      path: '/founder-console',
    });
  }, []);

  const loadOverview = useCallback(async () => {
    if (user?.role !== 'founder') return;
    setLoading(true);
    try {
      const res = await apiRequest<any>('/api/founder/overview');
      setData(res);
      setSettingsForm(res.settings);
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to load Founder dashboard.');
    } finally {
      setLoading(false);
    }
  }, [user, showNotice]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const submissions: any[] = data?.submissions || [];
  const users: any[] = data?.users || [];
  const issues: any[] = data?.issues || [];
  const applications: any[] = data?.applications || [];
  const visibilityOrders: any[] = data?.visibilityOrders || [];
  const announcements: any[] = data?.announcements || [];
  const contactMessages: any[] = data?.contactMessages || [];
  const internshipSignups: any[] = data?.internshipSignups || [];
  const emailLogs: any[] = data?.emailLogs || [];
  const auditLogs: any[] = data?.auditLogs || [];

  const editorialStaff = useMemo(
    () => users.filter((u) => ['managing_editor', 'editor', 'reviewer'].includes(u.role) && u.status === 'active'),
    [users]
  );

  const pendingQueue = useMemo(
    () =>
      submissions.filter((s) => {
        const isPending = !['published', 'rejected', 'draft'].includes(s.status);
        if (!isPending) return false;
        if (approvalFilter !== 'all' && s.content_type !== approvalFilter) return false;
        return true;
      }),
    [submissions, approvalFilter]
  );

  const bucketedContent = useMemo(() => {
    switch (bucket) {
      case 'all_papers':
        return submissions.filter((s) => s.content_type === 'research_paper');
      case 'pub_papers':
        return submissions.filter((s) => s.content_type === 'research_paper' && s.status === 'published');
      case 'pend_papers':
        return submissions.filter(
          (s) => s.content_type === 'research_paper' && !['published', 'rejected', 'draft'].includes(s.status)
        );
      case 'all_articles':
        return submissions.filter((s) => s.content_type === 'legal_article');
      case 'pub_articles':
        return submissions.filter((s) => s.content_type === 'legal_article' && s.status === 'published');
      case 'pend_articles':
        return submissions.filter(
          (s) => s.content_type === 'legal_article' && !['published', 'rejected', 'draft'].includes(s.status)
        );
      case 'all_blogs':
        return submissions.filter((s) => s.content_type === 'legal_blog');
      case 'pub_blogs':
        return submissions.filter((s) => s.content_type === 'legal_blog' && s.status === 'published');
      case 'pend_blogs':
        return submissions.filter(
          (s) => s.content_type === 'legal_blog' && !['published', 'rejected', 'draft'].includes(s.status)
        );
      case 'drafts':
        return submissions.filter((s) => s.status === 'draft');
      case 'revisions':
        return submissions.filter((s) => s.status === 'revision_required');
      case 'rejected':
        return submissions.filter((s) => s.status === 'rejected');
      default:
        return submissions;
    }
  }, [submissions, bucket]);

  const handleFounderGateSubmit = async (e: React.FormEvent, isClaim: boolean) => {
    e.preventDefault();
    setConsoleError('');
    setConsoleBusy(true);
    try {
      const endpoint = isClaim
        ? '/api/auth/founder-console/claim'
        : '/api/auth/founder-console/login';
      const res = await apiRequest<{ token: string; user: UserProfile; message: string }>(
        endpoint,
        {
          method: 'POST',
          body: { email: consoleEmail, password: consolePassword },
        }
      );
      setSession(res.token, res.user);
      setConsolePassword('');
      await refreshBootstrap();
      showNotice('success', res.message);
    } catch (err) {
      setConsoleError(err instanceof Error ? err.message : 'Unable to verify Founder credentials.');
    } finally {
      setConsoleBusy(false);
    }
  };

  if (user && user.role !== 'founder') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white border border-[#991B1B] p-8 space-y-4">
          <Shield size={34} className="mx-auto text-[#991B1B]" />
          <h1 className="font-serif text-3xl font-semibold text-[#0B192C]">
            Strictly Private — Founder Console Only
          </h1>
          <p className="text-sm text-[#5B6676]">
            Only the verified Founder &amp; Publisher account ({BRAND.founder}) may access this
            console. All requests are verified server-side.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
            >
              Return to Homepage
            </button>
            <button
              type="button"
              onClick={() =>
                navigate(
                  ['managing_editor', 'editor', 'reviewer'].includes(user.role)
                    ? '/dashboard/editor'
                    : '/dashboard/author'
                )
              }
              className="px-5 py-2.5 text-xs font-semibold border border-[#0B192C] text-[#0B192C] cursor-pointer"
            >
              Go to Your Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    if (bootstrap?.isStaticFallback) {
      return (
        <div className="max-w-lg mx-auto px-4 py-14">
          <div className="bg-white border border-[#C8A45D] p-8 space-y-4 text-center">
            <h1 className="font-serif text-3xl font-semibold text-[#0B192C]">
              Founder Console
            </h1>
            <p className="text-sm text-[#5B6676] leading-relaxed">
              The Private Founder Console requires the live JurisNova full-stack server and is
              unavailable on the read-only GitHub Pages edition.
            </p>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
            >
              Return to Homepage
            </button>
          </div>
        </div>
      );
    }
    const needsFirstRunClaim = Boolean(
      bootstrap && !bootstrap.founderActivated && !bootstrap.founderPasswordConfigured
    );
    return (
      <div className="max-w-lg mx-auto px-4 py-14">
        <div className="bg-white border border-[#C8A45D] p-8 sm:p-10 space-y-6">
          <div className="text-center space-y-2 border-b border-[#E5DFD3] pb-5">
            <div className="flex justify-center">
              <JurisNovaMonogram size={48} variant="navy" />
            </div>
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#9C7932]">
              {needsFirstRunClaim ? 'First-Run Console Setup' : 'Restricted Owner Portal'}
            </p>
            <h1 className="font-serif text-3xl font-semibold text-[#0B192C]">
              Founder Console
            </h1>
            <p className="text-xs text-[#5B6676]">
              {needsFirstRunClaim
                ? `Claim exclusive Founder Console access for ${BRAND.founder} (${BRAND.publisher}). Once set, this setup locks permanently.`
                : `Restricted exclusively to the verified Founder & Publisher account (${BRAND.founder}).`}
            </p>
          </div>

          {consoleError && (
            <div className="p-3.5 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
              {consoleError}
            </div>
          )}

          <form
            onSubmit={(e) => handleFounderGateSubmit(e, needsFirstRunClaim)}
            className="space-y-4"
          >
            <div>
              <label htmlFor="fc-email" className="block text-xs font-medium text-[#0B192C] mb-1">
                Founder Email Address *
              </label>
              <input
                id="fc-email"
                type="email"
                required
                autoComplete="email"
                value={consoleEmail}
                onChange={(e) => setConsoleEmail(e.target.value)}
                placeholder="Enter designated Founder email"
                className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              />
            </div>

            <div>
              <label htmlFor="fc-pass" className="block text-xs font-medium text-[#0B192C] mb-1">
                {needsFirstRunClaim
                  ? 'Set Founder Console Password * (8+ chars, letters & numbers)'
                  : 'Founder Console Password *'}
              </label>
              <div className="relative">
                <input
                  id="fc-pass"
                  type={showConsolePassword ? 'text' : 'password'}
                  required
                  minLength={needsFirstRunClaim ? 8 : undefined}
                  autoComplete={needsFirstRunClaim ? 'new-password' : 'current-password'}
                  value={consolePassword}
                  onChange={(e) => setConsolePassword(e.target.value)}
                  placeholder="Enter Founder password"
                  className="w-full px-3.5 py-2.5 pr-10 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                />
                <button
                  type="button"
                  onClick={() => setShowConsolePassword((v) => !v)}
                  aria-label={showConsolePassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5B6676] hover:text-[#0B192C] cursor-pointer"
                >
                  {showConsolePassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={consoleBusy}
              className="w-full py-3 text-sm font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
            >
              <Lock size={15} />
              <span>
                {consoleBusy
                  ? 'Verifying...'
                  : needsFirstRunClaim
                    ? 'Save Password & Enter Founder Console'
                    : 'Sign In to Founder Console'}
              </span>
            </button>
          </form>

          {bootstrap?.founderPasswordConfigured && (
            <p className="text-[11px] leading-relaxed text-[#5B6676] border-t border-[#E5DFD3] pt-4">
              Password verification uses your server Secrets configuration (
              <span className="font-mono text-[#0B192C]">FOUNDER_CONSOLE_PASSWORD</span>). If your
              entered password is rejected, update{' '}
              <span className="font-mono text-[#0B192C]">FOUNDER_CONSOLE_PASSWORD</span> in your
              project Secrets settings (or leave it blank to use one-time first-run setup).
            </p>
          )}
        </div>
      </div>
    );
  }

  const openSubmissionInApproval = (sub: any) => {
    setSelectedSub(sub);
    setFounderNotes(sub.founder_notes || '');
    setIssueId(sub.issue_id ? String(sub.issue_id) : issues[0]?.id ? String(issues[0].id) : '');
    setScheduledAt(sub.scheduled_publish_at || '');
    setAssignedEditorId(sub.assigned_editor_id ? String(sub.assigned_editor_id) : '');
    setAssignedReviewerId(sub.assigned_reviewer_id ? String(sub.assigned_reviewer_id) : '');
    setPubTier((sub.publication_tier as PublicationTier) || 'free_website');
    setPayStatus(sub.payment_status || 'not_applicable');
    setSection('approval');
  };

  const handleUploadPublishedPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedSub) return;
    setPdfUploading(true);
    try {
      const fd = new FormData();
      fd.append('pdf', file);
      const res = await apiRequest<{ message: string; fileId: string; fileName: string }>(
        `/api/founder/submissions/${selectedSub.id}/upload-pdf`,
        { method: 'POST', formData: fd }
      );
      showNotice('success', res.message);
      setSelectedSub((prev: any) =>
        prev ? { ...prev, file_id: res.fileId, file_name: res.fileName } : prev
      );
      await loadOverview();
      await refreshBootstrap();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'PDF upload failed.');
    } finally {
      setPdfUploading(false);
      e.target.value = '';
    }
  };

  const runSubmissionAction = async (action: string) => {
    if (!selectedSub) return;
    setActionBusy(true);
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/founder/submissions/${selectedSub.id}/action`,
        {
          method: 'POST',
          body: {
            action,
            founderNotes,
            issueId,
            scheduledPublishAt: scheduledAt,
            assignedEditorId,
            assignedReviewerId,
            publicationTier: pubTier,
            paymentStatus: payStatus,
          },
        }
      );
      showNotice('success', res.message);
      setSelectedSub(null);
      await loadOverview();
      await refreshBootstrap();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCreateIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ message: string }>('/api/founder/issues', {
        method: 'POST',
        body: {
          volume: Number(newVol),
          issueNumber: Number(newIss),
          title: newIssTitle,
          seasonYear: newIssSeason,
          editorialNote: newIssNote,
          isCurrent: newIssCurrent,
        },
      });
      showNotice('success', res.message);
      setNewIssTitle('');
      setNewIssNote('');
      await loadOverview();
      await refreshBootstrap();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to create issue.');
    }
  };

  const handleSetCurrentIssue = async (id: number) => {
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/founder/issues/${id}/set-current`,
        { method: 'PUT' }
      );
      showNotice('success', res.message);
      await loadOverview();
      await refreshBootstrap();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to update current issue.');
    }
  };

  const handleCreateAnnouncement = async (status: 'published' | 'draft') => {
    if (!annTitle.trim() || !annBody.trim()) return;
    try {
      await apiRequest('/api/founder/announcements', {
        method: 'POST',
        body: { title: annTitle, body: annBody, status },
      });
      setAnnTitle('');
      setAnnBody('');
      showNotice('success', 'Announcement saved.');
      await loadOverview();
      await refreshBootstrap();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to save announcement.');
    }
  };

  const handleApplicationDecision = async (appId: number, decision: 'approved' | 'rejected' | 'info_requested') => {
    try {
      const res = await apiRequest<{ message: string; activationPath?: string }>(
        `/api/founder/editorial-applications/${appId}/decision`,
        {
          method: 'POST',
          body: {
            decision,
            assignedRole: appDecisionRole[appId] || 'editor',
            assignedPermissions: appDecisionPerms[appId] || ['research_paper_editor'],
            reviewNotes: appDecisionNotes[appId] || '',
          },
        }
      );
      if (res.activationPath) {
        setIssuedActivationLinks((prev) => ({
          ...prev,
          [appId]: `${window.location.origin}${res.activationPath}`,
        }));
      }
      showNotice('success', res.message);
      await loadOverview();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to record decision.');
    }
  };

  const handleUpdateUser = async (targetUser: any, updates: Partial<{ role: UserRole; permissions: EditorialPermission[]; status: string }>) => {
    try {
      await apiRequest(`/api/founder/users/${targetUser.id}`, {
        method: 'PUT',
        body: {
          role: updates.role ?? targetUser.role,
          permissions: updates.permissions ?? targetUser.permissions,
          status: updates.status ?? targetUser.status,
        },
      });
      showNotice('success', `Updated account for ${targetUser.fullName}.`);
      await loadOverview();
      await refreshBootstrap();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to update user.');
    }
  };

  const handleUpdateOrder = async (order: any, updates: Record<string, unknown>) => {
    try {
      await apiRequest(`/api/founder/visibility-orders/${order.id}`, {
        method: 'PUT',
        body: updates,
      });
      showNotice('success', `Updated order ${order.reference_id}.`);
      await loadOverview();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to update order.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/founder/settings', { method: 'PUT', body: settingsForm });
      showNotice('success', 'Founder & Journal settings saved.');
      await loadOverview();
      await refreshBootstrap();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to save settings.');
    }
  };

  const handleUploadFounderPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const fd = new FormData();
    fd.append('photo', f);
    try {
      await apiRequest('/api/founder/photo', { method: 'POST', formData: fd });
      showNotice('success', 'Founder profile photograph updated.');
      await loadOverview();
      await refreshBootstrap();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Photo upload failed.');
    }
  };

  const navButtons: Array<{ id: FounderSection; label: string; icon: React.ReactNode; count?: number }> = [
    { id: 'approval', label: 'Approval Centre', icon: <CheckCircle2 size={15} />, count: pendingQueue.length },
    { id: 'content', label: 'All Content', icon: <FileText size={15} />, count: submissions.length },
    { id: 'applications', label: 'Editor Applications', icon: <ClipboardList size={15} />, count: applications.filter((a) => a.status === 'pending').length },
    { id: 'users', label: 'Users & Roles', icon: <Users size={15} />, count: users.length },
    { id: 'issues', label: 'Issues & Covers', icon: <BookOpen size={15} />, count: issues.length },
    { id: 'visibility', label: 'Visibility Orders (₹399/7)', icon: <Globe size={15} />, count: visibilityOrders.length },
    { id: 'emails', label: 'Email Alerts & Log', icon: <Mail size={15} />, count: emailLogs.length },
    { id: 'audit', label: 'Audit Log & Inbox', icon: <Shield size={15} /> },
    { id: 'settings', label: 'Journal Settings', icon: <Settings size={15} /> },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Founder Masthead */}
      <div className="bg-[#0B192C] text-[#FAF8F3] border border-[#C8A45D]/60 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.22em] text-[#C8A45D]">
            Private Founder Console · Exclusive Owner Access ({user.email})
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold mt-1">
            Founder Console — {BRAND.founder}
          </h1>
          <p className="text-xs text-[#CBD5E1] font-mono mt-1 tabular-nums">
            {submissions.length} Total Content · {users.length} Registered Accounts ·{' '}
            {visibilityOrders.length} Visibility Orders · SMTP:{' '}
            {data?.smtpConfigured ? 'Configured (Live)' : 'Outbox Log Mode (Configure SMTP env)'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={loadOverview}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs border border-white/30 text-[#FAF8F3] hover:bg-white/10 cursor-pointer"
          >
            <RefreshCw size={13} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs bg-[#C8A45D] text-[#0B192C] font-semibold cursor-pointer"
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar Navigation */}
        <aside className="lg:col-span-3 bg-white border border-[#E5DFD3] divide-y divide-[#E5DFD3]">
          {navButtons.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`w-full px-4 py-3.5 flex items-center justify-between text-xs font-medium transition-colors cursor-pointer ${
                section === item.id
                  ? 'bg-[#0B192C] text-[#FAF8F3]'
                  : 'text-[#333D4B] hover:bg-[#FAF8F3]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                {item.icon}
                <span>{item.label}</span>
              </span>
              {item.count !== undefined && (
                <span className="font-mono tabular-nums opacity-80">{item.count}</span>
              )}
            </button>
          ))}
        </aside>

        {/* Active Panel Content */}
        <div className="lg:col-span-9 space-y-6">
          {loading && !data ? (
            <div className="bg-white border border-[#E5DFD3] p-8 text-sm text-[#5B6676]">
              Loading Founder Control Panel...
            </div>
          ) : (
            <>
              {/* 1. PUBLICATION APPROVAL CENTRE */}
              {section === 'approval' && (
                <div className="space-y-6">
                  <div className="bg-white border border-[#E5DFD3] p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5DFD3] pb-4">
                      <div>
                        <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
                          Publication Approval Centre
                        </h2>
                        <p className="text-xs text-[#5B6676]">
                          Final approval authority for all Research Papers, Legal Articles, Legal
                          Blogs, and Announcements.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5 text-xs">
                        {(
                          [
                            ['all', 'All Pending'],
                            ['research_paper', 'Research Papers'],
                            ['legal_article', 'Legal Articles'],
                            ['legal_blog', 'Legal Blogs'],
                          ] as const
                        ).map(([val, label]) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => setApprovalFilter(val)}
                            className={`px-3 py-1.5 cursor-pointer ${
                              approvalFilter === val
                                ? 'bg-[#0B192C] text-[#FAF8F3]'
                                : 'bg-[#FAF8F3] text-[#333D4B]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {pendingQueue.length === 0 ? (
                      <p className="text-sm text-[#5B6676] py-6">
                        No submissions are currently awaiting Founder approval in this filter.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#E5DFD3]">
                        {pendingQueue.map((sub) => (
                          <div key={sub.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="space-y-1">
                              <div className="text-xs font-mono text-[#5B6676] tabular-nums">
                                {sub.tracking_id} · {CONTENT_TYPE_LABELS[sub.content_type as ContentType]} ·{' '}
                                {sub.category} ·{' '}
                                <strong className="text-[#9C7932]">
                                  {SUBMISSION_STATUS_LABELS[sub.status as SubmissionStatus] || sub.status}
                                </strong>
                              </div>
                              <div className="font-serif text-xl font-semibold text-[#0B192C]">
                                {sub.title}
                              </div>
                              <div className="text-xs text-[#5B6676]">
                                Author: {sub.author_name} ({sub.author_email})
                                {sub.editor_recommendation ? ` · Editor Rec: ${sub.editor_recommendation}` : ''}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => openSubmissionInApproval(sub)}
                              className="px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              Review &amp; Decide
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Active Submission Decision Workbench */}
                  {selectedSub && (
                    <div className="bg-white border-2 border-[#0B192C] p-6 space-y-5">
                      <div className="flex items-start justify-between gap-4 border-b border-[#E5DFD3] pb-4">
                        <div>
                          <div className="text-xs font-mono text-[#9C7932]">
                            {selectedSub.tracking_id} · {CONTENT_TYPE_LABELS[selectedSub.content_type as ContentType]}
                          </div>
                          <h3 className="font-serif text-2xl font-semibold text-[#0B192C] mt-1">
                            {selectedSub.title}
                          </h3>
                          <p className="text-xs text-[#5B6676] mt-1">
                            By {selectedSub.author_name} ({selectedSub.author_email}) · {selectedSub.category}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedSub(null)}
                          className="text-xs underline text-[#5B6676] cursor-pointer"
                        >
                          Close Panel
                        </button>
                      </div>

                      <div className="text-sm text-[#333D4B] bg-[#FAF8F3] p-4 border border-[#E5DFD3] space-y-2.5">
                        <div className="text-xs font-mono uppercase text-[#5B6676]">Abstract</div>
                        <p>{selectedSub.abstract}</p>
                        {selectedSub.author_bio && (
                          <p className="text-xs pt-2 border-t border-[#E5DFD3]">
                            <strong>Author / Publisher Bio:</strong> {selectedSub.author_bio}
                          </p>
                        )}
                        <div className="text-xs pt-2 border-t border-[#E5DFD3] flex flex-wrap gap-4">
                          <span>
                            <strong>Publication Option:</strong>{' '}
                            {PUBLICATION_TIER_LABELS[(selectedSub.publication_tier as PublicationTier) || 'free_website']}
                          </span>
                          <span>
                            <strong>Payment Status:</strong>{' '}
                            <span className="font-mono uppercase text-[#9C7932]">
                              {selectedSub.payment_status || 'not_applicable'}
                            </span>
                          </span>
                          {selectedSub.payment_reference && (
                            <span className="font-mono">
                              <strong>Payment Ref:</strong> {selectedSub.payment_reference}
                              {selectedSub.payment_mode ? ` (${selectedSub.payment_mode})` : ''}
                              {selectedSub.payment_date ? ` · ${selectedSub.payment_date}` : ''}
                            </span>
                          )}
                        </div>
                        {selectedSub.editor_comments && (
                          <p className="text-xs pt-2 border-t border-[#E5DFD3]">
                            <strong>Editor Comments:</strong> {selectedSub.editor_comments}
                          </p>
                        )}
                        {selectedSub.reviewer_comments && (
                          <p className="text-xs">
                            <strong>Reviewer Comments:</strong> {selectedSub.reviewer_comments}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-[#E5DFD3]">
                          {selectedSub.file_id && (
                            <button
                              type="button"
                              onClick={() =>
                                downloadProtectedFile(
                                  selectedSub.file_id,
                                  selectedSub.file_name || `${selectedSub.tracking_id}.pdf`
                                ).catch((e) => showNotice('error', e.message))
                              }
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B192C] underline cursor-pointer"
                            >
                              <Download size={13} />
                              <span>Download Uploaded Manuscript ({selectedSub.file_name})</span>
                            </button>
                          )}
                          {selectedSub.payment_receipt_file_id && (
                            <button
                              type="button"
                              onClick={() =>
                                downloadProtectedFile(
                                  selectedSub.payment_receipt_file_id,
                                  `${selectedSub.tracking_id}-payment-receipt`
                                ).catch((e) => showNotice('error', e.message))
                              }
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9C7932] underline cursor-pointer"
                            >
                              <Download size={13} />
                              <span>Download Payment Receipt</span>
                            </button>
                          )}
                          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-[#0B192C] text-[#0B192C] hover:bg-[#0B192C] hover:text-[#FAF8F3] transition-colors cursor-pointer">
                            <Upload size={13} />
                            <span>
                              {pdfUploading
                                ? 'Uploading PDF...'
                                : selectedSub.file_id
                                  ? 'Replace Final Published PDF'
                                  : 'Upload Final Published PDF'}
                            </span>
                            <input
                              type="file"
                              accept=".pdf,application/pdf"
                              onChange={handleUploadPublishedPdf}
                              disabled={pdfUploading}
                              className="hidden"
                            />
                          </label>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        <div>
                          <label htmlFor="f-tier" className="block font-medium text-[#0B192C] mb-1">
                            Publication Tier (Website Free vs. External Platform Paid)
                          </label>
                          <select
                            id="f-tier"
                            value={pubTier}
                            onChange={(e) => setPubTier(e.target.value as PublicationTier)}
                            className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                          >
                            <option value="free_website">Free — Website Publication Only (₹0)</option>
                            <option value="paid_visibility">Paid — Website + External Platforms (₹399)</option>
                          </select>
                        </div>
                        <div>
                          <label htmlFor="f-pay-status" className="block font-medium text-[#0B192C] mb-1">
                            Payment Verification Status
                          </label>
                          <select
                            id="f-pay-status"
                            value={payStatus}
                            onChange={(e) => setPayStatus(e.target.value)}
                            className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                          >
                            <option value="not_applicable">Not Applicable (Free Website Publication)</option>
                            <option value="awaiting_payment">Awaiting Author Payment (₹399)</option>
                            <option value="submitted_pending_verification">Payment Submitted — Pending Verification</option>
                            <option value="verified_paid">Payment Verified / Paid</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                        <div>
                          <label htmlFor="f-issue" className="block font-medium text-[#0B192C] mb-1">
                            Assign to Journal Issue
                          </label>
                          <select
                            id="f-issue"
                            value={issueId}
                            onChange={(e) => setIssueId(e.target.value)}
                            className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                          >
                            <option value="">Online / Unassigned</option>
                            {issues.map((iss) => (
                              <option key={iss.id} value={String(iss.id)}>
                                Vol. {iss.volume}, Issue {iss.issue_number}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label htmlFor="f-editor" className="block font-medium text-[#0B192C] mb-1">
                            Assign Section Editor
                          </label>
                          <select
                            id="f-editor"
                            value={assignedEditorId}
                            onChange={(e) => setAssignedEditorId(e.target.value)}
                            className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                          >
                            <option value="">Unassigned</option>
                            {editorialStaff.map((u) => (
                              <option key={u.id} value={String(u.id)}>
                                {u.fullName} ({u.role})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label htmlFor="f-reviewer" className="block font-medium text-[#0B192C] mb-1">
                            Assign Peer Reviewer
                          </label>
                          <select
                            id="f-reviewer"
                            value={assignedReviewerId}
                            onChange={(e) => setAssignedReviewerId(e.target.value)}
                            className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                          >
                            <option value="">Unassigned</option>
                            {editorialStaff.map((u) => (
                              <option key={u.id} value={String(u.id)}>
                                {u.fullName} ({u.role})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        <div>
                          <label htmlFor="f-notes" className="block font-medium text-[#0B192C] mb-1">
                            Founder Decision Notes / Revision Instructions
                          </label>
                          <textarea
                            id="f-notes"
                            rows={3}
                            value={founderNotes}
                            onChange={(e) => setFounderNotes(e.target.value)}
                            className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                          />
                        </div>
                        <div>
                          <label htmlFor="f-sched" className="block font-medium text-[#0B192C] mb-1">
                            Scheduled Publication Date (for Schedule action)
                          </label>
                          <input
                            id="f-sched"
                            type="date"
                            value={scheduledAt.slice(0, 10)}
                            onChange={(e) => setScheduledAt(e.target.value)}
                            className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                          />
                        </div>
                      </div>

                      {/* All 6 Required Founder Approval Actions + Assignment */}
                      <div className="flex flex-wrap gap-2.5 pt-2 border-t border-[#E5DFD3]">
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => runSubmissionAction('approve_publish')}
                          className="px-4 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
                        >
                          Approve and Publish
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => runSubmissionAction('approve_schedule')}
                          className="px-4 py-2.5 text-xs font-semibold bg-[#C8A45D] text-[#0B192C] cursor-pointer"
                        >
                          Approve &amp; Schedule
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => runSubmissionAction('assign_editorial')}
                          className="px-4 py-2.5 text-xs font-medium border border-[#0B192C] text-[#0B192C] cursor-pointer"
                        >
                          Save Assignment
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => runSubmissionAction('request_revision')}
                          className="px-4 py-2.5 text-xs font-medium border border-[#B89242] text-[#0B192C] cursor-pointer"
                        >
                          Request Revision
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => runSubmissionAction('return_to_editor')}
                          className="px-4 py-2.5 text-xs font-medium border border-[#D8D0C1] text-[#333D4B] cursor-pointer"
                        >
                          Return to Editor
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => runSubmissionAction('save_draft')}
                          className="px-4 py-2.5 text-xs font-medium border border-[#D8D0C1] text-[#333D4B] cursor-pointer"
                        >
                          Save as Draft
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => runSubmissionAction('reject')}
                          className="px-4 py-2.5 text-xs font-semibold bg-[#7F1D1D] text-white cursor-pointer"
                        >
                          Reject Submission
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Website Announcements Control */}
                  <div className="bg-white border border-[#E5DFD3] p-6 space-y-4">
                    <h3 className="font-serif text-xl font-semibold text-[#0B192C]">
                      Website Announcements &amp; Call for Papers Notices
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <input
                        placeholder="Announcement headline"
                        value={annTitle}
                        onChange={(e) => setAnnTitle(e.target.value)}
                        className="px-3 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3]"
                      />
                      <input
                        placeholder="Announcement text"
                        value={annBody}
                        onChange={(e) => setAnnBody(e.target.value)}
                        className="px-3 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3]"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleCreateAnnouncement('published')}
                        className="px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
                      >
                        Approve &amp; Publish Announcement
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCreateAnnouncement('draft')}
                        className="px-4 py-2 text-xs border border-[#D8D0C1] text-[#333D4B] cursor-pointer"
                      >
                        Save Draft
                      </button>
                    </div>
                    <div className="divide-y divide-[#E5DFD3] pt-2 text-xs">
                      {announcements.map((a) => (
                        <div key={a.id} className="py-2.5 flex items-center justify-between gap-4">
                          <div>
                            <strong className="text-[#0B192C]">{a.title}</strong> — {a.body}
                          </div>
                          <span className="font-mono uppercase text-[#9C7932] shrink-0">
                            {a.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* 2. CENTRAL CONTENT MANAGEMENT (ALL 12 BUCKETS) */}
              {section === 'content' && (
                <div className="bg-white border border-[#E5DFD3] p-6 space-y-5">
                  <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
                    Central Content Management
                  </h2>
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {(
                      [
                        ['all_papers', 'All Research Papers'],
                        ['pub_papers', 'Published Papers'],
                        ['pend_papers', 'Pending Papers'],
                        ['all_articles', 'All Legal Articles'],
                        ['pub_articles', 'Published Articles'],
                        ['pend_articles', 'Pending Articles'],
                        ['all_blogs', 'All Blogs'],
                        ['pub_blogs', 'Published Blogs'],
                        ['pend_blogs', 'Pending Blogs'],
                        ['drafts', 'Drafts'],
                        ['revisions', 'Revisions Required'],
                        ['rejected', 'Rejected'],
                      ] as Array<[ContentBucket, string]>
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setBucket(id)}
                        className={`px-3 py-1.5 cursor-pointer ${
                          bucket === id
                            ? 'bg-[#0B192C] text-[#FAF8F3]'
                            : 'bg-[#FAF8F3] text-[#333D4B] hover:bg-[#F2EDE2]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {bucketedContent.length === 0 ? (
                    <p className="text-sm text-[#5B6676] py-6">No items in this section.</p>
                  ) : (
                    <div className="divide-y divide-[#E5DFD3]">
                      {bucketedContent.map((s) => (
                        <div key={s.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="space-y-1">
                            <div className="text-xs font-mono text-[#5B6676] tabular-nums">
                              {s.tracking_id} · {CONTENT_TYPE_LABELS[s.content_type as ContentType]} ·{' '}
                              {s.category} ·{' '}
                              <strong className="text-[#0B192C]">
                                {SUBMISSION_STATUS_LABELS[s.status as SubmissionStatus] || s.status}
                              </strong>
                            </div>
                            <div className="font-serif text-xl font-semibold text-[#0B192C]">
                              {s.title}
                            </div>
                            <div className="text-xs text-[#5B6676]">
                              {s.author_name} ({s.author_email})
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => openSubmissionInApproval(s)}
                            className="px-4 py-2 text-xs font-semibold border border-[#0B192C] text-[#0B192C] hover:bg-[#0B192C] hover:text-[#FAF8F3] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Manage / Override
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 3. EDITORIAL APPLICATIONS */}
              {section === 'applications' && (
                <div className="bg-white border border-[#E5DFD3] p-6 space-y-5">
                  <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
                    Editorial Board Applications ({applications.length})
                  </h2>
                  {applications.length === 0 ? (
                    <p className="text-sm text-[#5B6676] py-6">
                      No editorial applications submitted yet. Candidates can apply publicly at{' '}
                      <code>/apply-editor</code>.
                    </p>
                  ) : (
                    <div className="space-y-6">
                      {applications.map((app) => {
                        const selectedPerms = appDecisionPerms[app.id] || ['research_paper_editor'];
                        const togglePerm = (p: EditorialPermission) => {
                          setAppDecisionPerms((prev) => {
                            const cur = prev[app.id] || ['research_paper_editor'];
                            return {
                              ...prev,
                              [app.id]: cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p],
                            };
                          });
                        };
                        return (
                          <div key={app.id} className="border border-[#E5DFD3] bg-[#FAF8F3] p-5 space-y-4">
                            <div className="flex flex-wrap justify-between gap-2 border-b border-[#E5DFD3] pb-3">
                              <div>
                                <div className="text-xs font-mono text-[#9C7932]">
                                  {app.reference_id} · Status: {String(app.status).toUpperCase()}
                                </div>
                                <h3 className="font-serif text-xl font-semibold text-[#0B192C]">
                                  {app.full_name} — {app.designation}
                                </h3>
                                <div className="text-xs text-[#5B6676]">
                                  {app.email} · {app.institution} · {app.qualifications}
                                </div>
                              </div>
                              {app.cv_file_id && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    downloadProtectedFile(app.cv_file_id, app.cv_file_name || 'cv.pdf').catch(
                                      (e) => showNotice('error', e.message)
                                    )
                                  }
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-white border border-[#0B192C]/30 text-[#0B192C] self-start cursor-pointer"
                                >
                                  <Download size={13} />
                                  <span>Download CV</span>
                                </button>
                              )}
                            </div>

                            <div className="text-xs text-[#333D4B] space-y-1.5">
                              <p><strong>Specialisations:</strong> {app.specialisations}</p>
                              <p><strong>Experience:</strong> {app.experience}</p>
                              <p><strong>Statement:</strong> {app.statement}</p>
                            </div>

                            {issuedActivationLinks[app.id] && (
                              <div className="p-3 bg-white border border-[#C8A45D] text-xs break-all">
                                <strong>One-Time Editor Activation Link Issued:</strong>{' '}
                                {issuedActivationLinks[app.id]}
                              </div>
                            )}

                            {app.status !== 'approved' && (
                              <div className="bg-white border border-[#E5DFD3] p-4 space-y-3 text-xs">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  <div>
                                    <label className="block font-medium text-[#0B192C] mb-1">
                                      Assign Editorial Role
                                    </label>
                                    <select
                                      value={appDecisionRole[app.id] || 'editor'}
                                      onChange={(e) =>
                                        setAppDecisionRole((prev) => ({
                                          ...prev,
                                          [app.id]: e.target.value as UserRole,
                                        }))
                                      }
                                      className="w-full px-2.5 py-2 border border-[#D8D0C1]"
                                    >
                                      <option value="editor">Editor</option>
                                      <option value="managing_editor">Managing Editor</option>
                                      <option value="reviewer">Reviewer</option>
                                    </select>
                                  </div>
                                  <div>
                                    <label className="block font-medium text-[#0B192C] mb-1">
                                      Review Notes / Info Request
                                    </label>
                                    <input
                                      value={appDecisionNotes[app.id] || ''}
                                      onChange={(e) =>
                                        setAppDecisionNotes((prev) => ({
                                          ...prev,
                                          [app.id]: e.target.value,
                                        }))
                                      }
                                      placeholder="Optional message to candidate"
                                      className="w-full px-2.5 py-2 border border-[#D8D0C1]"
                                    />
                                  </div>
                                </div>

                                <div className="flex flex-wrap gap-3">
                                  {ALL_PERMS.map((p) => (
                                    <label key={p} className="inline-flex items-center gap-1.5">
                                      <input
                                        type="checkbox"
                                        checked={selectedPerms.includes(p)}
                                        onChange={() => togglePerm(p)}
                                      />
                                      <span>{EDITORIAL_PERMISSION_LABELS[p]}</span>
                                    </label>
                                  ))}
                                </div>

                                <div className="flex flex-wrap gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => handleApplicationDecision(app.id, 'approved')}
                                    className="px-4 py-2 font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
                                  >
                                    Approve &amp; Send Activation Invite
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleApplicationDecision(app.id, 'info_requested')}
                                    className="px-4 py-2 border border-[#0B192C] text-[#0B192C] cursor-pointer"
                                  >
                                    Request Info
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleApplicationDecision(app.id, 'rejected')}
                                    className="px-4 py-2 bg-[#7F1D1D] text-white cursor-pointer"
                                  >
                                    Reject
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* 4. USERS & PERMISSIONS */}
              {section === 'users' && (
                <div className="bg-white border border-[#E5DFD3] p-6 space-y-5">
                  <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
                    Registered Accounts &amp; Editorial Permissions ({users.length})
                  </h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[#E5DFD3] text-[#5B6676] font-mono uppercase">
                          <th className="py-2.5 pr-4">User</th>
                          <th className="py-2.5 pr-4">Role</th>
                          <th className="py-2.5 pr-4">Status</th>
                          <th className="py-2.5">Founder Controls</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5DFD3]">
                        {users.map((u) => (
                          <tr key={u.id}>
                            <td className="py-3 pr-4">
                              <div className="font-semibold text-[#0B192C]">{u.fullName}</div>
                              <div className="text-[#5B6676]">{u.email}</div>
                            </td>
                            <td className="py-3 pr-4 font-mono uppercase">{u.role}</td>
                            <td className="py-3 pr-4 font-mono uppercase">{u.status}</td>
                            <td className="py-3">
                              {u.role === 'founder' ? (
                                <span className="text-[#9C7932] font-mono">Permanent Owner</span>
                              ) : (
                                <div className="flex flex-wrap items-center gap-2">
                                  <select
                                    aria-label={`Change role for ${u.fullName}`}
                                    value={u.role}
                                    onChange={(e) =>
                                      handleUpdateUser(u, { role: e.target.value as UserRole })
                                    }
                                    className="px-2 py-1 border border-[#D8D0C1] bg-[#FAF8F3]"
                                  >
                                    <option value="author">Author</option>
                                    <option value="reviewer">Reviewer</option>
                                    <option value="editor">Editor</option>
                                    <option value="managing_editor">Managing Editor</option>
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateUser(u, {
                                        status: u.status === 'active' ? 'suspended' : 'active',
                                      })
                                    }
                                    className="px-2.5 py-1 border border-[#0B192C]/30 hover:bg-[#FAF8F3] cursor-pointer"
                                  >
                                    {u.status === 'active' ? 'Suspend' : 'Reactivate'}
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 5. JOURNAL ISSUES & COVERS */}
              {section === 'issues' && (
                <div className="space-y-6">
                  <form
                    onSubmit={handleCreateIssue}
                    className="bg-white border border-[#E5DFD3] p-6 space-y-4"
                  >
                    <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
                      Create New Journal Volume / Issue
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
                      <div>
                        <label className="block font-medium text-[#0B192C] mb-1">Volume *</label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={newVol}
                          onChange={(e) => setNewVol(e.target.value)}
                          className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-[#0B192C] mb-1">Issue *</label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={newIss}
                          onChange={(e) => setNewIss(e.target.value)}
                          className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block font-medium text-[#0B192C] mb-1">Season / Year *</label>
                        <input
                          required
                          value={newIssSeason}
                          onChange={(e) => setNewIssSeason(e.target.value)}
                          className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                        />
                      </div>
                    </div>
                    <input
                      required
                      placeholder="Issue Title (e.g. Special Issue on Constitutional & Technology Law)"
                      value={newIssTitle}
                      onChange={(e) => setNewIssTitle(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3]"
                    />
                    <textarea
                      rows={2}
                      placeholder="Editorial Note for Issue Colophon"
                      value={newIssNote}
                      onChange={(e) => setNewIssNote(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3]"
                    />
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={newIssCurrent}
                        onChange={(e) => setNewIssCurrent(e.target.checked)}
                      />
                      <span>Set as Current Issue immediately</span>
                    </label>
                    <button
                      type="submit"
                      className="px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
                    >
                      Create Issue &amp; Generate Cover
                    </button>
                  </form>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {issues.map((iss) => (
                      <div key={iss.id} className="bg-white border border-[#E5DFD3] p-5 space-y-4">
                        <JournalCover issue={iss} compact />
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono text-[#5B6676] tabular-nums">
                            {iss.paper_count} Papers · {iss.is_current ? 'CURRENT ISSUE' : 'Archive'}
                          </span>
                          {!iss.is_current && (
                            <button
                              type="button"
                              onClick={() => handleSetCurrentIssue(iss.id)}
                              className="font-semibold text-[#0B192C] underline cursor-pointer"
                            >
                              Set as Current
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 6. RESEARCH VISIBILITY ASSISTANCE ORDERS (₹399 PER 7 PLATFORMS) */}
              {section === 'visibility' && (
                <div className="bg-white border border-[#E5DFD3] p-6 space-y-5">
                  <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
                    Research Visibility Assistance Orders (₹399 per 7 Platforms)
                  </h2>
                  {visibilityOrders.length === 0 ? (
                    <p className="text-sm text-[#5B6676] py-6">No visibility orders placed yet.</p>
                  ) : (
                    <div className="space-y-4">
                      {visibilityOrders.map((ord) => (
                        <div key={ord.id} className="border border-[#E5DFD3] bg-[#FAF8F3] p-5 space-y-3 text-xs">
                          <div className="flex flex-wrap justify-between gap-2 border-b border-[#E5DFD3] pb-2">
                            <div>
                              <span className="font-mono font-semibold text-[#0B192C]">
                                {ord.reference_id}
                              </span>{' '}
                              · ₹{ord.amount_inr} · Pay Ref: {ord.payment_reference}
                            </div>
                            <div className="flex flex-wrap items-center gap-3">
                              {ord.file_id && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    downloadProtectedFile(ord.file_id, ord.file_name || 'paper.pdf').catch(
                                      (e) => showNotice('error', e.message)
                                    )
                                  }
                                  className="inline-flex items-center gap-1 underline text-[#0B192C] cursor-pointer"
                                >
                                  <Download size={12} />
                                  <span>Download Paper PDF</span>
                                </button>
                              )}
                              {ord.payment_receipt_file_id && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    downloadProtectedFile(
                                      ord.payment_receipt_file_id,
                                      `${ord.reference_id}-receipt`
                                    ).catch((e) => showNotice('error', e.message))
                                  }
                                  className="inline-flex items-center gap-1 underline text-[#9C7932] cursor-pointer"
                                >
                                  <Download size={12} />
                                  <span>Download Payment Receipt</span>
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="font-serif text-lg font-semibold text-[#0B192C]">
                            {ord.paper_title}
                          </div>
                          <div className="text-[#333D4B]">
                            Author: {ord.author_name} ({ord.email} · {ord.contact_number}) ·
                            Platforms: {ord.platforms.join(', ')}
                          </div>
                          <div className="flex flex-wrap items-center gap-3 pt-2">
                            <select
                              aria-label={`Payment status for ${ord.reference_id}`}
                              value={ord.payment_status}
                              onChange={(e) =>
                                handleUpdateOrder(ord, {
                                  paymentStatus: e.target.value,
                                  fulfillmentStatus: ord.fulfillment_status,
                                  notifyAuthor: true,
                                })
                              }
                              className="px-2.5 py-1.5 border border-[#D8D0C1] bg-white"
                            >
                              <option value="pending_verification">Payment: Pending Verification</option>
                              <option value="verified_paid">Payment: Verified / Paid</option>
                              <option value="refunded">Payment: Refunded</option>
                            </select>

                            <select
                              aria-label={`Fulfillment status for ${ord.reference_id}`}
                              value={ord.fulfillment_status}
                              onChange={(e) =>
                                handleUpdateOrder(ord, {
                                  paymentStatus: ord.payment_status,
                                  fulfillmentStatus: e.target.value,
                                  notifyAuthor: true,
                                })
                              }
                              className="px-2.5 py-1.5 border border-[#D8D0C1] bg-white"
                            >
                              <option value="received">Progress: Received</option>
                              <option value="in_progress">Progress: In Progress</option>
                              <option value="completed">Progress: Completed</option>
                            </select>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 7. EMAIL ALERTS & OUTBOUND LOG */}
              {section === 'emails' && (
                <div className="space-y-6">
                  <div className="bg-white border border-[#E5DFD3] p-6 space-y-3 text-xs">
                    <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
                      Automated Email Delivery &amp; Founder Alert Log
                    </h2>
                    <p className="text-[#333D4B]">
                      SMTP Delivery Status:{' '}
                      <strong>
                        {data?.smtpConfigured
                          ? 'Active — Live SMTP configured'
                          : 'Not Configured — Emails are recorded in this persistent outbox. Add SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS to environment secrets for live inbox delivery.'}
                      </strong>
                    </p>
                  </div>

                  <div className="bg-white border border-[#E5DFD3] divide-y divide-[#E5DFD3]">
                    {emailLogs.map((log) => (
                      <div key={log.id} className="p-4 text-xs space-y-1">
                        <div className="flex flex-wrap justify-between gap-2 font-mono text-[#5B6676] tabular-nums">
                          <span>
                            To: <strong className="text-[#0B192C]">{log.recipient_email}</strong> (
                            {log.recipient_role})
                          </span>
                          <span>
                            {log.delivery_status} · {log.created_at}
                          </span>
                        </div>
                        <div className="font-semibold text-[#0B192C]">{log.subject}</div>
                        <p className="text-[#333D4B]">{log.body_preview}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 8. AUDIT LOG & CONTACT INBOX */}
              {section === 'audit' && (
                <div className="space-y-6">
                  <div className="bg-white border border-[#E5DFD3] p-6 space-y-4">
                    <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
                      Security &amp; Editorial Audit Log
                    </h2>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-[#E5DFD3] font-mono uppercase text-[#5B6676]">
                            <th className="py-2 pr-3">Timestamp</th>
                            <th className="py-2 pr-3">Actor</th>
                            <th className="py-2 pr-3">Action</th>
                            <th className="py-2">Entity</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5DFD3]">
                          {auditLogs.map((a) => (
                            <tr key={a.id}>
                              <td className="py-2 pr-3 font-mono tabular-nums text-[#5B6676]">
                                {a.created_at}
                              </td>
                              <td className="py-2 pr-3">
                                {a.actor_name} ({a.actor_role})
                              </td>
                              <td className="py-2 pr-3 font-mono">{a.action}</td>
                              <td className="py-2 font-mono">
                                {a.entity_type}:{a.entity_id}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="bg-white border border-[#E5DFD3] p-6 space-y-4">
                    <h3 className="font-serif text-xl font-semibold text-[#0B192C]">
                      Contact Form Inquiries ({contactMessages.length})
                    </h3>
                    {contactMessages.length === 0 ? (
                      <p className="text-xs text-[#5B6676]">No inquiries received yet.</p>
                    ) : (
                      <div className="divide-y divide-[#E5DFD3] text-xs">
                        {contactMessages.map((m) => (
                          <div key={m.id} className="py-3 space-y-1">
                            <div className="font-semibold text-[#0B192C]">
                              {m.subject} — {m.name} ({m.email})
                            </div>
                            <p className="text-[#333D4B]">{m.message}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-white border border-[#E5DFD3] p-6 space-y-4">
                    <h3 className="font-serif text-xl font-semibold text-[#0B192C]">
                      Internship Interest Waitlist — Coming Soon ({internshipSignups.length})
                    </h3>
                    {internshipSignups.length === 0 ? (
                      <p className="text-xs text-[#5B6676]">No internship waitlist signups recorded yet.</p>
                    ) : (
                      <div className="divide-y divide-[#E5DFD3] text-xs">
                        {internshipSignups.map((item) => (
                          <div key={item.id} className="py-3 flex flex-wrap justify-between gap-2">
                            <div>
                              <span className="font-semibold text-[#0B192C]">{item.full_name}</span>{' '}
                              ({item.email})
                              {item.institution ? ` · ${item.institution}` : ''}
                              {(item.track || item.preferred_track) ? ` · Track: ${item.track || item.preferred_track}` : ''}
                            </div>
                            <span className="font-mono text-[#5B6676] tabular-nums">
                              {item.created_at}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 9. SETTINGS & NOTIFICATION PREFERENCES */}
              {section === 'settings' && settingsForm && (
                <form
                  onSubmit={handleSaveSettings}
                  className="bg-white border border-[#E5DFD3] p-6 space-y-6"
                >
                  <h2 className="font-serif text-2xl font-semibold text-[#0B192C] border-b border-[#E5DFD3] pb-3">
                    Journal, Founder Profile &amp; Notification Settings
                  </h2>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div>
                      <label className="block font-medium text-[#0B192C] mb-1">
                        Public Editorial Office Email
                      </label>
                      <input
                        type="email"
                        value={settingsForm.editorialEmail}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, editorialEmail: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-[#0B192C] mb-1">
                        Private Founder Alert Email
                      </label>
                      <input
                        type="email"
                        value={settingsForm.founderEmail}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, founderEmail: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                      />
                    </div>
                  </div>

                  <div className="space-y-3 text-xs">
                    <label className="block font-medium text-[#0B192C]">
                      Founder &amp; Publisher Biography ({BRAND.founder})
                    </label>
                    <textarea
                      rows={3}
                      value={settingsForm.founderBio}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, founderBio: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        placeholder="Author Website URL (https://...)"
                        value={settingsForm.founderWebsite}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, founderWebsite: e.target.value })
                        }
                        className="px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                      />
                      <input
                        placeholder="LinkedIn URL (https://...)"
                        value={settingsForm.founderLinkedin}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, founderLinkedin: e.target.value })
                        }
                        className="px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                      />
                      <input
                        placeholder="ORCID URL (https://...)"
                        value={settingsForm.founderOrcid}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, founderOrcid: e.target.value })
                        }
                        className="px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-[#0B192C] mb-1">
                        Upload Founder Profile Photograph (JPG, PNG, WEBP)
                      </label>
                      <input
                        type="file"
                        accept=".jpg,.jpeg,.png,.webp"
                        onChange={handleUploadFounderPhoto}
                        className="text-xs"
                      />
                    </div>
                  </div>

                  <div className="space-y-2 text-xs border-t border-[#E5DFD3] pt-4">
                    <label htmlFor="f-pay-instr" className="block font-medium text-[#0B192C]">
                      Payment Instructions (UPI QR / Direct UPI App / Bank Transfer Details for ₹399 per 7 Platforms)
                    </label>
                    <textarea
                      id="f-pay-instr"
                      rows={3}
                      value={settingsForm.paymentInstructions || ''}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, paymentInstructions: e.target.value })
                      }
                      placeholder="Enter UPI ID (kunalgameing20050830@oksbi), UPI QR instructions, and Bank Transfer (IMPS/NEFT) details for ₹399 per 7 external platforms."
                      className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                    />
                  </div>

                  <div className="space-y-3 text-xs border-t border-[#E5DFD3] pt-4">
                    <div>
                      <h3 className="font-serif text-lg font-semibold text-[#0B192C]">
                        Founder Email Notification Rules
                      </h3>
                      <p className="text-[11px] text-[#5B6676] mt-0.5">
                        Notifications are restricted exclusively to new manuscript submissions and editorial board applications. Logins, contacts, registrations, and admin actions do not trigger emails.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {[
                        {
                          key: 'manuscript_submission',
                          label: 'Manuscript Submissions',
                          desc: 'Notify when an author submits a new manuscript for peer review.',
                        },
                        {
                          key: 'editor_application',
                          label: 'Editorial Board Applications',
                          desc: 'Notify when an applicant applies for an editorial board position.',
                        },
                      ].map((item) => (
                        <label
                          key={item.key}
                          className="flex items-start gap-2.5 p-3 border border-[#E5DFD3] bg-[#FAF8F3] cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            className="mt-0.5"
                            checked={Boolean(settingsForm.notificationPrefs?.[item.key])}
                            onChange={(e) =>
                              setSettingsForm({
                                ...settingsForm,
                                notificationPrefs: {
                                  manuscript_submission: Boolean(settingsForm.notificationPrefs?.manuscript_submission),
                                  editor_application: Boolean(settingsForm.notificationPrefs?.editor_application),
                                  [item.key]: e.target.checked,
                                },
                              })
                            }
                          />
                          <div>
                            <div className="font-semibold text-[#0B192C]">{item.label}</div>
                            <div className="text-[11px] text-[#5B6676]">{item.desc}</div>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="px-6 py-3 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
                  >
                    Save All Journal Settings
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
