import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Bell,
  BookOpen,
  CheckCircle2,
  CreditCard,
  Download,
  Edit3,
  Eye,
  FileText,
  FolderOpen,
  History,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Newspaper,
  NotebookPen,
  PenSquare,
  Plus,
  RefreshCw,
  Save,
  Send,
  Settings,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  BRAND,
  CONTENT_TYPE_LABELS,
  LEGAL_CATEGORIES,
  PUBLICATION_TIER_LABELS,
  SUBMISSION_STATUS_LABELS,
  type ContentType,
  type PublicationTier,
  type SubmissionStatus,
} from '../lib/constants';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import { apiRequest, downloadProtectedFile, getAuthToken } from '../lib/api';
import { auth } from '../lib/firebase';
import { buildFirebaseUserProfile, mapFirebaseAuthError } from '../lib/firebaseAuthErrors';
import { applySeoMetadata } from '../lib/seo';
import { canAuthorEditSubmission } from '../lib/workflow';
import {
  allocateManuscriptId,
  fetchManuscriptReviewHistory,
  markNotificationRead,
  saveManuscriptDraft,
  submitAuthorManuscript,
  submitAuthorManuscriptRevision,
  subscribeApplicantApplications,
  subscribeAuthorManuscripts,
  subscribeUserNotifications,
  uploadManuscriptDocumentFile,
} from '../lib/editorialService';
import type {
  FirestoreEditorApplication,
  FirestoreManuscript,
  FirestoreNotification,
  ReviewHistoryRecord,
} from '../lib/editorialTypes';
import {
  EDITOR_APPLICATION_STATUS_LABELS,
  formatEditorialTimestamp,
  getEditorialStatusBadgeClasses,
  MANUSCRIPT_DOC_ACCEPT,
  validateManuscriptDocumentFile,
} from '../lib/editorialUtils';
import {
  ensureWorkspaceUserProfile,
  subscribeFiles,
  subscribeFolders,
  subscribeNotes,
  subscribeReceivedTeamInvitations,
  subscribeSentTeamInvitations,
  subscribeTeamMembers,
  subscribeWorkspaceUserProfile,
} from '../lib/workspaceService';
import type {
  TeamInvitation,
  WorkspaceFile,
  WorkspaceFolder,
  WorkspaceNote,
  WorkspaceSection,
  WorkspaceTeamMember,
  WorkspaceUserProfile,
} from '../lib/workspaceTypes';
import { useApp } from '../context/AppContext';
import { PaymentCheckoutPanel } from '../components/PaymentCheckoutPanel';
import { DocumentPreviewModal } from '../components/DocumentPreviewModal';
import { DashboardModal } from '../components/dashboard/DashboardModal';
import { WorkspaceOverview } from '../components/dashboard/WorkspaceOverview';
import { MyFilesModule } from '../components/dashboard/MyFilesModule';
import { MyNotesModule } from '../components/dashboard/MyNotesModule';
import { TeamMembersModule } from '../components/dashboard/TeamMembersModule';
import { WorkspaceSettings } from '../components/dashboard/WorkspaceSettings';
import { FormattedManuscriptRenderer } from '../components/editorial/FormattedManuscriptRenderer';
import {
  ManuscriptEditor,
  type DraftAutoSaveState,
} from '../components/editorial/ManuscriptEditor';
import { listAuthorBlogs, listAuthorNews } from '../lib/publishingService';
import type { BlogPost, LegalNewsItem } from '../lib/publishingTypes';
import { PublishWorkSection } from '../components/publishing/PublishWorkSection';
import { BlogEditorPanel } from '../components/publishing/BlogEditorPanel';
import { NewsEditorPanel } from '../components/publishing/NewsEditorPanel';
import { MyBlogsPanel } from '../components/publishing/MyBlogsPanel';
import { MyNewsPanel } from '../components/publishing/MyNewsPanel';

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  not_applicable: 'Free Website Publication (₹0)',
  awaiting_payment: 'Awaiting Post-Payment Confirmation (₹399 / 7 Platforms)',
  submitted_pending_verification: 'Payment Submitted — Pending Verification',
  verified_paid: 'Payment Verified (External Platform Visibility)',
};

function WritingFormatGuideSidebar() {
  const [guideTab, setGuideTab] = useState<'paper' | 'blog'>('paper');

  return (
    <aside className="bg-white border border-[#E5DFD3] p-6 space-y-5 lg:sticky lg:top-24">
      <div className="border-b border-[#E5DFD3] pb-3.5 space-y-1">
        <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[#9C7932]">
          <BookOpen size={14} />
          <span>Writing &amp; Formatting Guide</span>
        </div>
        <h3 className="font-serif text-2xl font-semibold text-[#0B192C]">
          How to Write &amp; Format Your Submission
        </h3>
      </div>

      <div className="grid grid-cols-2 gap-1 bg-[#FAF8F3] p-1 border border-[#E5DFD3] text-xs font-medium">
        <button
          type="button"
          onClick={() => setGuideTab('paper')}
          className={`py-2 transition-colors cursor-pointer ${
            guideTab === 'paper'
              ? 'bg-[#0B192C] text-[#FAF8F3]'
              : 'text-[#333D4B] hover:text-[#0B192C]'
          }`}
        >
          Research Paper
        </button>
        <button
          type="button"
          onClick={() => setGuideTab('blog')}
          className={`py-2 transition-colors cursor-pointer ${
            guideTab === 'blog'
              ? 'bg-[#0B192C] text-[#FAF8F3]'
              : 'text-[#333D4B] hover:text-[#0B192C]'
          }`}
        >
          Legal Blog / News
        </button>
      </div>

      {guideTab === 'paper' ? (
        <div className="space-y-4 text-xs text-[#333D4B] leading-relaxed">
          <div>
            <h4 className="font-semibold text-[#0B192C] mb-1">1. Recommended Structure</h4>
            <ul className="list-disc pl-4 space-y-1">
              <li><strong>Title &amp; Abstract:</strong> Clear legal thesis + 200–350 word abstract + 4–6 keywords.</li>
              <li><strong>Introduction:</strong> Research question, legal context, and methodology.</li>
              <li><strong>Doctrinal / Comparative Analysis:</strong> Statutes, judicial precedents, and critical arguments organized in numbered sections (I, II, III).</li>
              <li><strong>Conclusion &amp; Suggestions:</strong> Practical policy or jurisprudential findings.</li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-[#0B192C] mb-1">2. Word Count &amp; Typesetting</h4>
            <ul className="list-disc pl-4 space-y-1">
              <li><strong>Research Papers:</strong> 4,000–8,000 words (excluding footnotes).</li>
              <li><strong>Legal Articles:</strong> 2,000–4,000 words.</li>
              <li><strong>Built-In Formatting:</strong> Use H1/H2 headings, bold emphasis, italicized case citations, and clear paragraphs directly in the writing editor.</li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-[#0B192C] mb-1">3. Citation &amp; Blind Review</h4>
            <ul className="list-disc pl-4 space-y-1">
              <li>Use uniform <strong>OSCOLA (4th ed.)</strong>, <strong>Bluebook (21st ed.)</strong>, or <strong>ILI Style</strong> footnotes.</li>
              <li>Omit identifying details from the manuscript body text for double-blind peer review; keep your bio in the author fields.</li>
              <li>Zero plagiarism tolerance — cite every primary and secondary source accurately.</li>
            </ul>
          </div>
        </div>
      ) : (
        <div className="space-y-4 text-xs text-[#333D4B] leading-relaxed">
          <div>
            <h4 className="font-semibold text-[#0B192C] mb-1">1. Structure of a Legal Blog / Daily News</h4>
            <ul className="list-disc pl-4 space-y-1">
              <li><strong>Sharp Headline:</strong> State the judgment, bill, or legal issue clearly.</li>
              <li><strong>Lead Summary (2–3 sentences):</strong> Explain what happened today or why the issue matters now.</li>
              <li><strong>Legal Breakdown:</strong> Cite exact sections, Articles, or court orders with concise subheadings.</li>
              <li><strong>Critical Takeaway:</strong> Conclude with implications for citizens, businesses, or courts.</li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-[#0B192C] mb-1">2. Length &amp; Referencing</h4>
            <ul className="list-disc pl-4 space-y-1">
              <li><strong>Daily Legal News Briefs:</strong> 600–1,200 words (fast editorial review).</li>
              <li><strong>Analytical Legal Blogs:</strong> 1,000–2,000 words.</li>
              <li>Use short paragraphs (3–4 lines), clear subheadings, and inline case/statute citations or hyperlinks.</li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-[#0B192C] mb-1">3. Free Website Publication</h4>
            <p>
              Publishing your Legal Blog or Research Paper on the {BRAND.fullName} website is{' '}
              <strong>100% Free (₹0)</strong>. Optional external platform visibility assistance
              (₹399 per every 7 academic platforms) is separate and strictly optional.
            </p>
          </div>
        </div>
      )}
    </aside>
  );
}

export function AuthorDashboard({ openSubmitImmediately = false }: { openSubmitImmediately?: boolean }) {
  const { user, authReady, search, bootstrap, navigate, setSession, logout, showNotice } = useApp();
  const [tab, setTab] = useState<WorkspaceSection>(openSubmitImmediately ? 'new' : 'overview');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // Real-time Firebase Workspace state scoped strictly to authenticated firebaseUid
  const firebaseUid = user?.firebaseUid || auth.currentUser?.uid || null;
  const [wsProfile, setWsProfile] = useState<WorkspaceUserProfile | null>(null);
  const [wsFolders, setWsFolders] = useState<WorkspaceFolder[]>([]);
  const [wsFiles, setWsFiles] = useState<WorkspaceFile[]>([]);
  const [wsNotes, setWsNotes] = useState<WorkspaceNote[]>([]);
  const [wsMembers, setWsMembers] = useState<WorkspaceTeamMember[]>([]);
  const [wsSentInvitations, setWsSentInvitations] = useState<TeamInvitation[]>([]);
  const [wsReceivedInvitations, setWsReceivedInvitations] = useState<TeamInvitation[]>([]);
  const [wsLoading, setWsLoading] = useState(false);
  const [wsSyncError, setWsSyncError] = useState('');

  // Firestore Manuscript Submissions, Editorial Applications & In-App Notifications
  const [fsManuscripts, setFsManuscripts] = useState<FirestoreManuscript[]>([]);
  const [fsManuscriptsLoading, setFsManuscriptsLoading] = useState(false);
  const [fsNotifications, setFsNotifications] = useState<FirestoreNotification[]>([]);
  const [fsEditorApps, setFsEditorApps] = useState<FirestoreEditorApplication[]>([]);
  const [editorialSyncError, setEditorialSyncError] = useState('');
  const [historyByManuscript, setHistoryByManuscript] = useState<Record<string, ReviewHistoryRecord[]>>({});
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);
  const [loadingHistoryId, setLoadingHistoryId] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{
    title: string;
    fileName: string;
    storagePath: string;
    downloadUrl?: string;
    subtitle?: string;
  } | null>(null);
  const [previewTextMs, setPreviewTextMs] = useState<FirestoreManuscript | null>(null);

  // Independent Daily Blogs & Legal News state (scoped to authenticated authorUid)
  const [authorBlogs, setAuthorBlogs] = useState<BlogPost[]>([]);
  const [authorBlogsLoading, setAuthorBlogsLoading] = useState(false);
  const [authorBlogsError, setAuthorBlogsError] = useState('');
  const [editingBlog, setEditingBlog] = useState<BlogPost | null>(null);

  const [authorNews, setAuthorNews] = useState<LegalNewsItem[]>([]);
  const [authorNewsLoading, setAuthorNewsLoading] = useState(false);
  const [authorNewsError, setAuthorNewsError] = useState('');
  const [editingNews, setEditingNews] = useState<LegalNewsItem | null>(null);

  const loadAuthorPublishing = useCallback(async () => {
    if (!firebaseUid) {
      setAuthorBlogs([]);
      setAuthorNews([]);
      return;
    }
    setAuthorBlogsLoading(true);
    setAuthorNewsLoading(true);
    setAuthorBlogsError('');
    setAuthorNewsError('');
    await Promise.all([
      listAuthorBlogs(firebaseUid)
        .then((items) => setAuthorBlogs(items))
        .catch((err) => setAuthorBlogsError(err instanceof Error ? err.message : 'Unable to load your blogs.')),
      listAuthorNews(firebaseUid)
        .then((items) => setAuthorNews(items))
        .catch((err) => setAuthorNewsError(err instanceof Error ? err.message : 'Unable to load your legal news.')),
    ]);
    setAuthorBlogsLoading(false);
    setAuthorNewsLoading(false);
  }, [firebaseUid]);

  useEffect(() => {
    if (firebaseUid) {
      void loadAuthorPublishing();
    } else {
      setAuthorBlogs([]);
      setAuthorNews([]);
    }
  }, [firebaseUid, loadAuthorPublishing]);

  // Honor ?tab= query param for deep links into publishing flows
  useEffect(() => {
    const qTab = new URLSearchParams(search).get('tab');
    const allowed: WorkspaceSection[] = [
      'overview', 'publish', 'files', 'notes', 'team', 'submissions', 'new',
      'blogs', 'new_blog', 'news', 'new_news', 'notifications', 'settings',
    ];
    if (qTab && allowed.includes(qTab as WorkspaceSection)) {
      setTab(qTab as WorkspaceSection);
    }
  }, [search]);

  // Author Details & Submission Confirmation
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestSuccess, setGuestSuccess] = useState<{
    trackingId: string;
    title: string;
    authorEmail: string;
    wordCount?: number;
    isFirebaseSaved?: boolean;
    submittedAt?: string;
  } | null>(null);

  // Inline Email Auth state
  const [showInlineAuthCard, setShowInlineAuthCard] = useState(false);
  const [inlineAuthMode, setInlineAuthMode] = useState<'register' | 'login'>('register');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  // Manuscript Form, Document Upload & Auto-Save Draft state
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [preallocatedMsId, setPreallocatedMsId] = useState<string | null>(null);
  const [uploadedDoc, setUploadedDoc] = useState<{
    storagePath: string;
    fileName: string;
    mimeType: string;
    downloadURL: string;
  } | null>(null);
  const [pendingDocFile, setPendingDocFile] = useState<File | null>(null);
  const [docDragActive, setDocDragActive] = useState(false);
  const [docUploading, setDocUploading] = useState(false);
  const [docUploadProgress, setDocUploadProgress] = useState(0);
  const docInputRef = useRef<HTMLInputElement | null>(null);
  const [title, setTitle] = useState('');
  const [contentType, setContentType] = useState<ContentType>('research_paper');
  const [category, setCategory] = useState<string>(LEGAL_CATEGORIES[0]);
  const [abstract, setAbstract] = useState('');
  const [keywords, setKeywords] = useState('');
  const [coAuthors, setCoAuthors] = useState('');
  const [authorAffiliation, setAuthorAffiliation] = useState(user?.affiliation || '');
  const [authorBio, setAuthorBio] = useState(user?.bio || '');
  const [declarationConfirmed, setDeclarationConfirmed] = useState(false);
  const [publicationTier, setPublicationTier] = useState<PublicationTier>('free_website');
  const [isDailyNews, setIsDailyNews] = useState(false);
  const [newsDate, setNewsDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [manuscriptContent, setManuscriptContent] = useState('');
  const [draftAutoSaveState, setDraftAutoSaveState] = useState<DraftAutoSaveState>('idle');
  const [draftLastSavedLabel, setDraftLastSavedLabel] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [formError, setFormError] = useState('');
  const draftSaveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const editingDraftIdRef = useRef<string | null>(null);
  editingDraftIdRef.current = editingDraftId;

  // Revision Modal state (Document Upload + Text Editor)
  const [revisingSub, setRevisingSub] = useState<any>(null);
  const [revisingFsManuscript, setRevisingFsManuscript] = useState<FirestoreManuscript | null>(null);
  const [revNotes, setRevNotes] = useState('');
  const [revAbstract, setRevAbstract] = useState('');
  const [revContent, setRevContent] = useState('');
  const [revLegacyFile, setRevLegacyFile] = useState<File | null>(null);
  const [revUploadedDoc, setRevUploadedDoc] = useState<{
    storagePath: string;
    fileName: string;
    mimeType: string;
    downloadURL: string;
  } | null>(null);
  const [revUploading, setRevUploading] = useState(false);
  const [revUploadProgress, setRevUploadProgress] = useState(0);
  const [revSaving, setRevSaving] = useState(false);

  // Post-Payment Confirmation modal state
  const [payingSub, setPayingSub] = useState<any>(null);
  const [payReference, setPayReference] = useState('');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payMode, setPayMode] = useState('UPI Transfer');
  const [payReceipt, setPayReceipt] = useState<File | null>(null);
  const [paySaving, setPaySaving] = useState(false);

  useEffect(() => {
    if (user) {
      if (!authorAffiliation && user.affiliation) setAuthorAffiliation(user.affiliation);
      if (!authorBio && user.bio) setAuthorBio(user.bio);
      const preferredName = (wsProfile?.displayName || user.fullName || '').trim();
      if (!guestName && preferredName && preferredName.toLowerCase() !== 'author') {
        setGuestName(preferredName);
      }
      if (!guestEmail && user.email) {
        setGuestEmail(user.email);
      }
    }
  }, [user, wsProfile?.displayName, authorAffiliation, authorBio, guestName, guestEmail]);

  useEffect(() => {
    applySeoMetadata({
      title: openSubmitImmediately
        ? 'Submit Research Paper & Legal Blog'
        : 'Author Dashboard & Manuscript Submission',
      description: `Submit and track your legal research manuscripts and daily legal blogs in ${BRAND.fullName} (${BRAND.abbreviation}). Website publication is free.`,
      path: openSubmitImmediately ? '/submit' : '/dashboard/author',
    });
  }, [openSubmitImmediately]);

  useEffect(() => {
    if (!openSubmitImmediately && authReady && !user) {
      navigate('/auth');
    }
  }, [openSubmitImmediately, authReady, user, navigate]);

  const loadData = useCallback(async () => {
    if (!user) return;
    if (!getAuthToken()) {
      setSubmissions([]);
      setNotifications([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<{ submissions: any[]; notifications: any[] }>(
        '/api/author/submissions'
      );
      setSubmissions(res.submissions);
      setNotifications(res.notifications);
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to load author records.');
    } finally {
      setLoading(false);
    }
  }, [user, showNotice]);

  useEffect(() => {
    const params = new URLSearchParams(search);
    const section = params.get('section');
    if (
      section === 'overview' ||
      section === 'files' ||
      section === 'notes' ||
      section === 'team' ||
      section === 'submissions' ||
      section === 'new' ||
      section === 'notifications' ||
      section === 'settings'
    ) {
      setTab(section);
    }
  }, [search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Subscribe to UID-scoped Firestore collections and reset cleanly when user logs out
  useEffect(() => {
    if (!authReady || !firebaseUid || !user) {
      setWsProfile(null);
      setWsFolders([]);
      setWsFiles([]);
      setWsNotes([]);
      setWsMembers([]);
      setWsSentInvitations([]);
      setWsReceivedInvitations([]);
      setWsLoading(false);
      setWsSyncError('');
      setFsManuscripts([]);
      setFsManuscriptsLoading(false);
      setEditorialSyncError('');
      return;
    }

    let active = true;
    setWsLoading(true);
    setWsSyncError('');
    setFsManuscriptsLoading(true);
    setEditorialSyncError('');

    const loaded = {
      folders: false,
      files: false,
      notes: false,
      members: false,
    };

    const markReady = (key: keyof typeof loaded) => {
      loaded[key] = true;
      if (loaded.folders && loaded.files && loaded.notes && loaded.members && active) {
        setWsLoading(false);
      }
    };

    const handleSubError = (key: keyof typeof loaded) => (msg: string) => {
      if (!active) return;
      setWsSyncError(msg);
      markReady(key);
    };

    void ensureWorkspaceUserProfile({
      uid: firebaseUid,
      email: user.email,
      displayName: wsProfile?.displayName || user.fullName,
    }).catch((err) => {
      if (active) {
        setWsSyncError(err instanceof Error ? err.message : 'Unable to initialize profile.');
      }
    });

    const unsubProfile = subscribeWorkspaceUserProfile(
      firebaseUid,
      (profile) => {
        if (active) setWsProfile(profile);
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
      handleSubError('folders')
    );

    const unsubFiles = subscribeFiles(
      firebaseUid,
      (items) => {
        if (!active) return;
        setWsFiles(items);
        markReady('files');
      },
      handleSubError('files')
    );

    const unsubNotes = subscribeNotes(
      firebaseUid,
      (items) => {
        if (!active) return;
        setWsNotes(items);
        markReady('notes');
      },
      handleSubError('notes')
    );

    const unsubMembers = subscribeTeamMembers(
      firebaseUid,
      (items) => {
        if (!active) return;
        setWsMembers(items);
        markReady('members');
      },
      handleSubError('members')
    );

    const unsubSentInvitations = subscribeSentTeamInvitations(
      firebaseUid,
      (items) => {
        if (active) setWsSentInvitations(items);
      },
      () => {}
    );

    const unsubReceivedInvitations = subscribeReceivedTeamInvitations(
      user.email,
      (items) => {
        if (active) setWsReceivedInvitations(items);
      },
      () => {}
    );

    const unsubManuscripts = subscribeAuthorManuscripts(
      firebaseUid,
      (items) => {
        if (!active) return;
        setFsManuscripts(items);
        setFsManuscriptsLoading(false);
        setEditorialSyncError('');
      },
      (msg) => {
        if (!active) return;
        setFsManuscriptsLoading(false);
        setEditorialSyncError(msg);
      }
    );

    const unsubFsNotifications = subscribeUserNotifications(
      firebaseUid,
      (items) => {
        if (active) setFsNotifications(items);
      },
      (msg) => {
        if (active) setEditorialSyncError(msg);
      }
    );

    const unsubEditorApps = subscribeApplicantApplications(
      firebaseUid,
      (items) => {
        if (active) setFsEditorApps(items);
      },
      () => {}
    );

    return () => {
      active = false;
      unsubProfile();
      unsubFolders();
      unsubFiles();
      unsubNotes();
      unsubMembers();
      unsubSentInvitations();
      unsubReceivedInvitations();
      unsubManuscripts();
      unsubFsNotifications();
      unsubEditorApps();
    };
  }, [authReady, firebaseUid, user?.email]);

  const handleInlineAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      if (inlineAuthMode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, authEmail.trim(), authPassword);
        const tokenResult = await cred.user.getIdTokenResult();
        setSession(null, buildFirebaseUserProfile(cred.user, tokenResult.claims));
        showNotice('success', 'Account created and signed in. You may now submit your manuscript below.');
      } else {
        const cred = await signInWithEmailAndPassword(auth, authEmail.trim(), authPassword);
        const tokenResult = await cred.user.getIdTokenResult();
        setSession(null, buildFirebaseUserProfile(cred.user, tokenResult.claims));
        showNotice('success', 'Signed in successfully. You may now submit your manuscript below.');
      }
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const uploadSelectedManuscriptFile = async (file: File) => {
    setFormError('');
    const check = validateManuscriptDocumentFile(file);
    if (!check.ok) {
      setFormError(check.error);
      return;
    }

    if (!firebaseUid) {
      setPendingDocFile(file);
      showNotice(
        'success',
        `Selected "${file.name}" (${check.extension}). Sign in or register above to upload to Firebase Storage.`
      );
      return;
    }

    const targetId = editingDraftIdRef.current || preallocatedMsId || allocateManuscriptId();
    if (!editingDraftIdRef.current && !preallocatedMsId) {
      setPreallocatedMsId(targetId);
    }

    setDocUploading(true);
    setDocUploadProgress(5);
    try {
      const uploaded = await uploadManuscriptDocumentFile({
        uid: firebaseUid,
        manuscriptId: targetId,
        file,
        onProgress: setDocUploadProgress,
      });
      setUploadedDoc({
        storagePath: uploaded.storagePath,
        fileName: uploaded.fileName,
        mimeType: uploaded.mimeType,
        downloadURL: uploaded.downloadURL,
      });
      setPendingDocFile(null);
      showNotice('success', `Manuscript "${uploaded.fileName}" uploaded to Firebase Storage.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to upload manuscript file.');
    } finally {
      setDocUploading(false);
    }
  };

  useEffect(() => {
    if (firebaseUid && pendingDocFile && !docUploading && !uploadedDoc) {
      void uploadSelectedManuscriptFile(pendingDocFile);
    }
  }, [firebaseUid]);

  // Serialized Firestore auto-save for manuscript drafts (authenticated authors)
  useEffect(() => {
    if (!firebaseUid || !user || tab !== 'new' || submitting || docUploading) return;
    const hasDraftContent =
      title.trim().length >= 3 ||
      abstract.trim().length >= 15 ||
      manuscriptContent.trim().length >= 20 ||
      Boolean(uploadedDoc);
    if (!hasDraftContent) return;

    const timer = window.setTimeout(() => {
      draftSaveQueueRef.current = draftSaveQueueRef.current
        .then(async () => {
          setDraftAutoSaveState('saving');
          const effectiveAuthorName = (
            guestName ||
            wsProfile?.displayName ||
            user.fullName ||
            user.email.split('@')[0] ||
            'Author'
          ).trim();
          const effectiveAuthorEmail = (guestEmail || user.email || '').trim();
          const res = await saveManuscriptDraft({
            existingDraftId: editingDraftIdRef.current,
            preallocatedId: preallocatedMsId,
            authorUid: firebaseUid,
            authorName: effectiveAuthorName,
            authorEmail: effectiveAuthorEmail,
            authorBio,
            title,
            abstract,
            keywords,
            category,
            contentType,
            coAuthors,
            institution: authorAffiliation,
            publicationTier,
            isDailyNews,
            newsDate,
            manuscriptContent,
            declarationAccepted: declarationConfirmed,
            documentPath: uploadedDoc?.storagePath || '',
            documentName: uploadedDoc?.fileName || '',
            documentMimeType: uploadedDoc?.mimeType || '',
            documentDownloadURL: uploadedDoc?.downloadURL || '',
          });
          if (!editingDraftIdRef.current) {
            editingDraftIdRef.current = res.manuscriptId;
            setEditingDraftId(res.manuscriptId);
            setPreallocatedMsId(null);
          }
          setDraftAutoSaveState('saved');
          setDraftLastSavedLabel(
            new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
          );
        })
        .catch(() => {
          setDraftAutoSaveState('error');
        });
    }, 1800);

    return () => window.clearTimeout(timer);
  }, [
    firebaseUid,
    user,
    tab,
    submitting,
    docUploading,
    title,
    abstract,
    keywords,
    category,
    contentType,
    coAuthors,
    authorAffiliation,
    authorBio,
    publicationTier,
    isDailyNews,
    newsDate,
    manuscriptContent,
    declarationConfirmed,
    uploadedDoc,
    preallocatedMsId,
    guestName,
    guestEmail,
    wsProfile?.displayName,
  ]);

  const handleSubmitPaper = async (saveAsDraft: boolean) => {
    setFormError('');
    setGuestSuccess(null);

    if (!firebaseUid || !user) {
      setShowInlineAuthCard(true);
      setFormError(
        'Please sign in or create an account above to save manuscript drafts or submit directly to Cloud Firestore.'
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (docUploading) {
      setFormError('Please wait for your manuscript file upload to complete.');
      return;
    }

    const effectiveAuthorName = (guestName || wsProfile?.displayName || user?.fullName || '').trim();
    const effectiveAuthorEmail = (guestEmail || user?.email || '').trim();

    if (saveAsDraft) {
      setSavingDraft(true);
      setDraftAutoSaveState('saving');
      try {
        const draftRes = await saveManuscriptDraft({
          existingDraftId: editingDraftIdRef.current,
          preallocatedId: preallocatedMsId,
          authorUid: firebaseUid,
          authorName: effectiveAuthorName || user.email.split('@')[0] || 'Author',
          authorEmail: effectiveAuthorEmail,
          authorBio,
          title,
          abstract,
          keywords,
          category,
          contentType,
          coAuthors,
          institution: authorAffiliation,
          publicationTier,
          isDailyNews,
          newsDate,
          manuscriptContent,
          declarationAccepted: declarationConfirmed,
          documentPath: uploadedDoc?.storagePath || '',
          documentName: uploadedDoc?.fileName || '',
          documentMimeType: uploadedDoc?.mimeType || '',
          documentDownloadURL: uploadedDoc?.downloadURL || '',
        });
        editingDraftIdRef.current = draftRes.manuscriptId;
        setEditingDraftId(draftRes.manuscriptId);
        setPreallocatedMsId(null);
        setDraftAutoSaveState('saved');
        setDraftLastSavedLabel(
          new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
        );
        showNotice('success', `Manuscript draft saved in Firestore (${draftRes.manuscriptId}).`);
      } catch (err) {
        setDraftAutoSaveState('error');
        setFormError(err instanceof Error ? err.message : 'Unable to save manuscript draft.');
      } finally {
        setSavingDraft(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      let activeDoc = uploadedDoc;
      let targetPrealloc = preallocatedMsId;
      if (!activeDoc && pendingDocFile) {
        const allocId = editingDraftIdRef.current || targetPrealloc || allocateManuscriptId();
        targetPrealloc = editingDraftIdRef.current ? null : allocId;
        const up = await uploadManuscriptDocumentFile({
          uid: firebaseUid,
          manuscriptId: allocId,
          file: pendingDocFile,
          onProgress: setDocUploadProgress,
        });
        activeDoc = {
          storagePath: up.storagePath,
          fileName: up.fileName,
          mimeType: up.mimeType,
          downloadURL: up.downloadURL,
        };
        setUploadedDoc(activeDoc);
        setPendingDocFile(null);
      }

      const res = await submitAuthorManuscript({
        existingDraftId: editingDraftIdRef.current,
        preallocatedId: targetPrealloc,
        authorUid: firebaseUid,
        authorName: effectiveAuthorName,
        authorEmail: effectiveAuthorEmail,
        authorBio,
        title,
        abstract,
        keywords,
        category,
        contentType,
        coAuthors,
        institution: authorAffiliation,
        publicationTier,
        isDailyNews,
        newsDate,
        manuscriptContent,
        declarationAccepted: declarationConfirmed,
        documentPath: activeDoc?.storagePath || '',
        documentName: activeDoc?.fileName || '',
        documentMimeType: activeDoc?.mimeType || '',
        documentDownloadURL: activeDoc?.downloadURL || '',
      });

      showNotice(
        'success',
        `Manuscript submitted (${res.manuscriptId}) — Status: Pending Review.`
      );
      setGuestSuccess({
        trackingId: res.manuscriptId,
        title: title.trim(),
        authorEmail: effectiveAuthorEmail,
        wordCount: res.wordCount,
        isFirebaseSaved: true,
        submittedAt: new Date().toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }),
      });
      editingDraftIdRef.current = null;
      setEditingDraftId(null);
      setPreallocatedMsId(null);
      setUploadedDoc(null);
      setPendingDocFile(null);
      setTitle('');
      setAbstract('');
      setKeywords('');
      setCoAuthors('');
      setManuscriptContent('');
      setDeclarationConfirmed(false);
      setDraftAutoSaveState('idle');
      setDraftLastSavedLabel('');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResumeDraftManuscript = (ms: FirestoreManuscript) => {
    editingDraftIdRef.current = ms.id;
    setEditingDraftId(ms.id);
    setPreallocatedMsId(null);
    if (ms.documentPath && ms.documentDownloadURL) {
      setUploadedDoc({
        storagePath: ms.documentPath,
        fileName: ms.documentName || `${ms.manuscriptId}.pdf`,
        mimeType: ms.documentMimeType || '',
        downloadURL: ms.documentDownloadURL,
      });
    } else {
      setUploadedDoc(null);
    }
    setPendingDocFile(null);
    setTitle(ms.title === 'Untitled Draft' ? '' : ms.title);
    setContentType(ms.contentType || 'research_paper');
    setCategory(ms.category || LEGAL_CATEGORIES[0]);
    setAbstract(ms.abstract || '');
    setKeywords(ms.keywords || '');
    setCoAuthors(ms.coAuthors || '');
    setAuthorAffiliation(ms.institution || authorAffiliation);
    setAuthorBio(ms.authorBio || authorBio);
    setPublicationTier(ms.publicationTier || 'free_website');
    setIsDailyNews(Boolean(ms.isDailyNews));
    if (ms.newsDate) setNewsDate(ms.newsDate);
    setManuscriptContent(ms.manuscriptContent || ms.bodyText || '');
    setDeclarationConfirmed(Boolean(ms.declarationAccepted));
    setDraftAutoSaveState('saved');
    setTab('new');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showNotice('success', `Resumed draft "${ms.title}" in the Manuscript Studio.`);
  };

  const handleToggleHistory = async (manuscriptId: string) => {
    if (expandedHistoryId === manuscriptId) {
      setExpandedHistoryId(null);
      return;
    }
    setExpandedHistoryId(manuscriptId);
    if (!historyByManuscript[manuscriptId]) {
      setLoadingHistoryId(manuscriptId);
      try {
        const items = await fetchManuscriptReviewHistory(manuscriptId);
        setHistoryByManuscript((prev) => ({ ...prev, [manuscriptId]: items }));
      } catch (err) {
        showNotice('error', err instanceof Error ? err.message : 'Unable to load decision timeline.');
      } finally {
        setLoadingHistoryId(null);
      }
    }
  };

  const handleRevisionFileSelect = async (file: File) => {
    const check = validateManuscriptDocumentFile(file);
    if (!check.ok) {
      showNotice('error', check.error);
      return;
    }
    if (revisingFsManuscript && firebaseUid) {
      setRevUploading(true);
      setRevUploadProgress(5);
      try {
        const uploaded = await uploadManuscriptDocumentFile({
          uid: firebaseUid,
          manuscriptId: revisingFsManuscript.id,
          file,
          onProgress: setRevUploadProgress,
        });
        setRevUploadedDoc({
          storagePath: uploaded.storagePath,
          fileName: uploaded.fileName,
          mimeType: uploaded.mimeType,
          downloadURL: uploaded.downloadURL,
        });
        showNotice('success', `Revised file "${uploaded.fileName}" uploaded.`);
      } catch (err) {
        showNotice('error', err instanceof Error ? err.message : 'Unable to upload revised file.');
      } finally {
        setRevUploading(false);
      }
      return;
    }
    setRevLegacyFile(file);
  };

  const handleRevisionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (revisingFsManuscript && firebaseUid && user) {
      if (revUploading) return;
      setRevSaving(true);
      try {
        await submitAuthorManuscriptRevision({
          authorUid: firebaseUid,
          authorEmail: user.email,
          manuscriptId: revisingFsManuscript.id,
          abstract: revAbstract,
          manuscriptContent: revContent,
          authorResponseNote: revNotes,
          documentPath: revUploadedDoc?.storagePath,
          documentName: revUploadedDoc?.fileName,
          documentMimeType: revUploadedDoc?.mimeType,
          documentDownloadURL: revUploadedDoc?.downloadURL,
          existingDocumentDownloadURL: revisingFsManuscript.documentDownloadURL,
        });
        showNotice('success', `Revised manuscript resubmitted for ${revisingFsManuscript.manuscriptId}.`);
        setRevisingFsManuscript(null);
        setRevNotes('');
        setRevAbstract('');
        setRevContent('');
        setRevUploadedDoc(null);
        setRevLegacyFile(null);
      } catch (err) {
        showNotice('error', err instanceof Error ? err.message : 'Unable to submit revision.');
      } finally {
        setRevSaving(false);
      }
      return;
    }

    if (!revisingSub) return;
    setRevSaving(true);
    try {
      const fd = new FormData();
      fd.append('abstract', revAbstract || revisingSub.abstract);
      fd.append('bodyText', revContent);
      fd.append('revisionNotes', revNotes);
      if (revLegacyFile) fd.append('manuscript', revLegacyFile);
      const res = await apiRequest<{ message: string }>(
        `/api/author/submissions/${revisingSub.id}/revise`,
        { method: 'PUT', formData: fd }
      );
      showNotice('success', res.message);
      setRevisingSub(null);
      setRevNotes('');
      setRevLegacyFile(null);
      await loadData();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to submit revision.');
    } finally {
      setRevSaving(false);
    }
  };

  const handlePostPaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingSub) return;
    setPaySaving(true);
    try {
      const fd = new FormData();
      fd.append('paymentReference', payReference);
      fd.append('paymentDate', payDate);
      fd.append('paymentMode', payMode);
      if (payReceipt) fd.append('receipt', payReceipt);
      const res = await apiRequest<{ message: string }>(
        `/api/author/submissions/${payingSub.id}/payment`,
        { method: 'POST', formData: fd }
      );
      showNotice('success', res.message);
      setPayingSub(null);
      setPayReference('');
      setPayReceipt(null);
      await loadData();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to submit payment proof.');
    } finally {
      setPaySaving(false);
    }
  };

  const renderSubmissionForm = () => {
    return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Main Manuscript Submission Column */}
      <div className="lg:col-span-8 space-y-6">
        {/* Direct Submission Success Confirmation Banner */}
        {guestSuccess && (
          <div className="bg-white border-2 border-[#0B192C] p-6 sm:p-8 space-y-4">
            <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#9C7932]">
              Manuscript Recorded in Cloud Firestore · Status: Pending Review
            </p>
            <h2 className="font-serif text-3xl font-semibold text-[#0B192C]">
              Manuscript ID: <span className="font-mono">{guestSuccess.trackingId}</span>
            </h2>
            <p className="text-sm text-[#333D4B] leading-relaxed">
              Your manuscript <strong>“{guestSuccess.title}”</strong>
              {typeof guestSuccess.wordCount === 'number'
                ? ` (${guestSuccess.wordCount.toLocaleString()} words)`
                : ''}{' '}
              has been saved directly in Cloud Firestore under{' '}
              <strong>{guestSuccess.authorEmail}</strong>
              {guestSuccess.submittedAt ? ` on ${guestSuccess.submittedAt}` : ''}. Track live review
              status, preview formatted text, and inspect editorial decisions in My Manuscripts.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => setGuestSuccess(null)}
                className="px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
              >
                Write Another Manuscript
              </button>
              <button
                type="button"
                onClick={() => {
                  setGuestSuccess(null);
                  setTab('submissions');
                }}
                className="px-5 py-2.5 text-xs font-semibold border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
              >
                Track in My Manuscripts
              </button>
            </div>
          </div>
        )}

        {/* Inline Account Sign-In / Sign-Up Card for signed-out authors */}
        {!user && (
          <div className="bg-white border-2 border-[#0B192C] p-6 sm:p-8 space-y-5">
            <div className="border-b border-[#E5DFD3] pb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#9C7932]">
                  Author Authentication Required for Firestore Submission &amp; Auto-Save
                </p>
                <h2 className="font-serif text-2xl font-semibold text-[#0B192C] mt-0.5">
                  Sign Up or Sign In with Email &amp; Password
                </h2>
              </div>
              <div className="flex gap-1 bg-[#FAF8F3] p-1 border border-[#E5DFD3] text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setInlineAuthMode('register');
                    setAuthError('');
                  }}
                  className={`px-3 py-1.5 cursor-pointer ${
                    inlineAuthMode === 'register'
                      ? 'bg-[#0B192C] text-[#FAF8F3]'
                      : 'text-[#333D4B]'
                  }`}
                >
                  Sign Up
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInlineAuthMode('login');
                    setAuthError('');
                  }}
                  className={`px-3 py-1.5 cursor-pointer ${
                    inlineAuthMode === 'login'
                      ? 'bg-[#0B192C] text-[#FAF8F3]'
                      : 'text-[#333D4B]'
                  }`}
                >
                  Sign In
                </button>
              </div>
            </div>

            {authError && (
              <div className="p-3 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
                {authError}
              </div>
            )}

            <form onSubmit={handleInlineAuth} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#0B192C] mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="author@university.edu"
                    className="w-full px-3 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#0B192C] mb-1">
                    Password *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={authBusy}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 cursor-pointer"
              >
                <Lock size={13} />
                <span>
                  {authBusy
                    ? 'Authenticating...'
                    : inlineAuthMode === 'register'
                      ? 'Sign Up & Enable Submissions'
                      : 'Sign In & Enable Submissions'}
                </span>
              </button>
            </form>
          </div>
        )}

        {/* Manuscript Form */}
        <div className="bg-white border border-[#E5DFD3] p-6 sm:p-10 space-y-6">
          <div className="border-b border-[#E5DFD3] pb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#9C7932]">
                Manuscript Submission Studio · PDF / DOC / DOCX &amp; Editor
              </p>
              <h2 className="font-serif text-3xl font-semibold text-[#0B192C] mt-0.5">
                Submit Legal Scholarship to {BRAND.fullName}
              </h2>
              <p className="text-xs text-[#5B6676] mt-1">
                Upload your complete manuscript (<strong>PDF, DOC, or DOCX</strong> up to 15 MB)
                and/or compose directly in the built-in editor — stored securely in Firebase.
                Website publication is <strong>Free (₹0)</strong>.
              </p>
            </div>
            {editingDraftId && (
              <span className="font-mono text-[11px] px-2.5 py-1 bg-[#FAF8F3] border border-[#D8D0C1] text-[#9C7932]">
                Draft ID: {editingDraftId}
              </span>
            )}
          </div>

          {formError && (
            <div className="p-3 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
              {formError}
            </div>
          )}

          {editorialSyncError && !formError && (
            <div className="p-3 bg-[#FFFBEB] border border-[#F59E0B] text-xs text-[#92400E]">
              {editorialSyncError}
            </div>
          )}

          {/* Free vs Paid Publication Option Selector */}
          <div className="space-y-2.5">
            <span className="block text-xs font-semibold text-[#0B192C]">
              Select Publication Option *
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label
                className={`p-4 border cursor-pointer transition-colors space-y-1.5 ${
                  publicationTier === 'free_website'
                    ? 'border-[#0B192C] bg-[#FAF8F3]'
                    : 'border-[#E5DFD3] bg-white hover:border-[#C8A45D]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs font-semibold text-[#0B192C]">
                    <input
                      type="radio"
                      name="pubTier"
                      checked={publicationTier === 'free_website'}
                      onChange={() => {
                        setPublicationTier('free_website');
                        setFormError('');
                      }}
                      className="accent-[#0B192C]"
                    />
                    <span>Free Website Publication</span>
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#0B192C]">₹0 · Free</span>
                </div>
                <p className="text-[11px] text-[#5B6676] leading-relaxed pl-5">
                  100% Free publication on {BRAND.fullName} website. Sign in or register above to
                  save drafts and submit directly to Cloud Firestore.
                </p>
              </label>

              <label
                className={`p-4 border cursor-pointer transition-colors space-y-1.5 ${
                  publicationTier === 'paid_visibility'
                    ? 'border-[#0B192C] bg-[#FAF8F3]'
                    : 'border-[#E5DFD3] bg-white hover:border-[#C8A45D]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs font-semibold text-[#0B192C]">
                    <input
                      type="radio"
                      name="pubTier"
                      checked={publicationTier === 'paid_visibility'}
                      onChange={() => {
                        setPublicationTier('paid_visibility');
                        setFormError('');
                      }}
                      className="accent-[#0B192C]"
                    />
                    <span>Free Website + External Platform Visibility</span>
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#9C7932]">₹399 / 7 Platforms</span>
                </div>
                <p className="text-[11px] text-[#5B6676] leading-relaxed pl-5">
                  Includes free website publication plus optional external academic platform
                  assistance (₹399 per 7 platforms). Quick account registration required.
                </p>
              </label>
            </div>

            {publicationTier === 'paid_visibility' && (
              <div className="p-4 bg-[#FAF8F3] border border-[#E5DFD3] text-xs text-[#333D4B] leading-relaxed">
                <strong className="text-[#0B192C]">No payment required now:</strong> Your
                manuscript enters double-blind peer review first at zero cost. Payment details (₹399
                per 7 platforms via UPI QR, UPI App, or Bank Transfer) appear at the final step in
                your Author Dashboard after submission.
              </div>
            )}
          </div>

          {/* Author Contact & Tracking Details */}
          <div className="p-4 bg-[#FAF8F3] border border-[#E5DFD3] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#0B192C]">
                Author Details &amp; Submission Date
              </p>
              <div className="flex items-center gap-3 text-[11px] font-mono text-[#5B6676]">
                <span>
                  Submission Date:{' '}
                  <strong className="text-[#0B192C]">
                    {new Date().toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </strong>
                </span>
                {!user && (
                  <button
                    type="button"
                    onClick={() => setShowInlineAuthCard((v) => !v)}
                    className="text-[#9C7932] underline hover:text-[#0B192C] cursor-pointer"
                  >
                    {showInlineAuthCard ? 'Hide Sign In' : 'Sign In to Track Status'}
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="guest-name" className="block text-xs font-medium text-[#0B192C] mb-1">
                  Author Full Name *
                </label>
                <input
                  id="guest-name"
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Your full name as published"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-white focus:outline-none focus:border-[#0B192C]"
                />
              </div>
              <div>
                <label htmlFor="guest-email" className="block text-xs font-medium text-[#0B192C] mb-1">
                  Author Email Address *
                </label>
                <input
                  id="guest-email"
                  type="email"
                  required
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  placeholder="author@university.edu"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-white focus:outline-none focus:border-[#0B192C]"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label htmlFor="sub-type" className="block text-xs font-medium text-[#0B192C] mb-1">
                Contribution Type *
              </label>
              <select
                id="sub-type"
                value={contentType}
                onChange={(e) => setContentType(e.target.value as ContentType)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              >
                <option value="research_paper">Research Paper</option>
                <option value="legal_article">Legal Article</option>
                <option value="legal_blog">Legal Blog / Daily Legal News</option>
              </select>
            </div>
            <div>
              <label htmlFor="sub-cat" className="block text-xs font-medium text-[#0B192C] mb-1">
                Legal Research Category *
              </label>
              <select
                id="sub-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              >
                {LEGAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {contentType === 'legal_blog' && (
            <div className="p-4 bg-[#FAF8F3] border border-[#E5DFD3] flex flex-wrap items-center justify-between gap-4 text-xs">
              <label className="flex items-center gap-2 font-medium text-[#0B192C]">
                <input
                  type="checkbox"
                  checked={isDailyNews}
                  onChange={(e) => setIsDailyNews(e.target.checked)}
                  className="accent-[#0B192C]"
                />
                <span>Tag as Daily Legal News Dispatch</span>
              </label>
              {isDailyNews && (
                <div className="flex items-center gap-2">
                  <label htmlFor="sub-newsdate" className="text-[#5B6676]">News Date:</label>
                  <input
                    id="sub-newsdate"
                    type="date"
                    value={newsDate}
                    onChange={(e) => setNewsDate(e.target.value)}
                    className="px-2.5 py-1 border border-[#D8D0C1] bg-white"
                  />
                </div>
              )}
            </div>
          )}

          <div>
            <label htmlFor="sub-title" className="block text-xs font-medium text-[#0B192C] mb-1">
              Manuscript Title *
            </label>
            <input
              id="sub-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter full title of your research paper, article, or legal blog"
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label htmlFor="sub-coauthors" className="block text-xs font-medium text-[#0B192C] mb-1">
                Co-Authors (comma-separated, optional)
              </label>
              <input
                id="sub-coauthors"
                value={coAuthors}
                onChange={(e) => setCoAuthors(e.target.value)}
                placeholder="e.g. A. Sharma, R. Nair"
                className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              />
            </div>
            <div>
              <label htmlFor="sub-affil" className="block text-xs font-medium text-[#0B192C] mb-1">
                Institution / University / Law Firm *
              </label>
              <input
                id="sub-affil"
                required
                value={authorAffiliation}
                onChange={(e) => setAuthorAffiliation(e.target.value)}
                placeholder="University, Law School, Chamber, or Firm"
                className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              />
            </div>
          </div>

          {/* Author / Publisher Bio */}
          <div>
            <label htmlFor="sub-bio" className="block text-xs font-medium text-[#0B192C] mb-1">
              Author / Publisher Bio (Displayed in the “About the Author” box upon publication)
            </label>
            <textarea
              id="sub-bio"
              rows={3}
              value={authorBio}
              onChange={(e) => setAuthorBio(e.target.value)}
              placeholder="Introduce your academic background, areas of legal research, institutional role, or practice experience (50–150 words)..."
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>

          <div>
            <label htmlFor="sub-abstract" className="block text-xs font-medium text-[#0B192C] mb-1">
              Abstract *
            </label>
            <textarea
              id="sub-abstract"
              required
              rows={4}
              value={abstract}
              onChange={(e) => setAbstract(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>

          <div>
            <label htmlFor="sub-keywords" className="block text-xs font-medium text-[#0B192C] mb-1">
              Keywords (comma-separated) *
            </label>
            <input
              id="sub-keywords"
              required
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
              placeholder="e.g. Constitutional Morality, Judicial Review, Federalism"
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>

          {/* Manuscript Document Upload (PDF, DOC, DOCX) */}
          <div className="bg-[#FAF8F3] border border-[#C8A45D]/70 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#9C7932]">
                  Manuscript Document Upload · PDF / DOC / DOCX
                </div>
                <h3 className="font-serif text-lg font-semibold text-[#0B192C]">
                  Upload Research Paper or Legal Article (PDF, DOC, DOCX)
                </h3>
              </div>
              <span className="text-[11px] font-mono text-[#5B6676]">Max 15 MB</span>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDocDragActive(true);
              }}
              onDragLeave={() => setDocDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDocDragActive(false);
                const file = e.dataTransfer.files?.[0];
                if (file) void uploadSelectedManuscriptFile(file);
              }}
              className={`border-2 border-dashed p-6 text-center transition-colors space-y-2.5 ${
                docDragActive
                  ? 'border-[#0B192C] bg-white'
                  : 'border-[#C8A45D] bg-white/75 hover:bg-white'
              }`}
            >
              <Upload size={24} className="mx-auto text-[#9C7932]" />
              <p className="text-xs text-[#333D4B]">
                Drag and drop your manuscript file (<strong>PDF, DOC, or DOCX</strong>), or{' '}
                <button
                  type="button"
                  onClick={() => docInputRef.current?.click()}
                  className="font-semibold text-[#0B192C] underline cursor-pointer"
                >
                  select document from device
                </button>
                .
              </p>
              <input
                ref={docInputRef}
                id="sub-manuscript-file"
                type="file"
                accept={MANUSCRIPT_DOC_ACCEPT}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void uploadSelectedManuscriptFile(file);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </div>

            {docUploading && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-mono text-[#0B192C]">
                  <span>Uploading manuscript to Firebase Storage...</span>
                  <span>{docUploadProgress}%</span>
                </div>
                <div className="h-1.5 bg-[#E5DFD3] overflow-hidden">
                  <div
                    className="h-full bg-[#0B192C] transition-all"
                    style={{ width: `${docUploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {uploadedDoc && (
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#A7F3D0] px-4 py-3 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText size={16} className="text-[#065F46] shrink-0" />
                  <div className="min-w-0">
                    <div className="font-semibold text-[#0B192C] truncate">
                      {uploadedDoc.fileName}
                    </div>
                    <div className="text-[11px] font-mono text-[#065F46]">
                      Stored securely in Firebase Storage · Attached to Manuscript
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewDoc({
                        title: title || 'Uploaded Manuscript Document',
                        fileName: uploadedDoc.fileName,
                        storagePath: uploadedDoc.storagePath,
                        downloadUrl: uploadedDoc.downloadURL,
                        subtitle: 'Manuscript Document Upload',
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#0B192C] text-[#0B192C] font-semibold cursor-pointer"
                  >
                    <Eye size={12} />
                    <span>Preview</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setUploadedDoc(null)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#FECACA] text-[#991B1B] cursor-pointer"
                  >
                    <Trash2 size={12} />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            )}

            {pendingDocFile && !uploadedDoc && (
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FFFBEB] border border-[#FDE68A] px-4 py-3 text-xs text-[#92400E]">
                <span>
                  Selected file: <strong>{pendingDocFile.name}</strong> — sign in or register
                  above to complete Firebase upload.
                </span>
                <button
                  type="button"
                  onClick={() => setPendingDocFile(null)}
                  className="underline font-semibold cursor-pointer"
                >
                  Clear
                </button>
              </div>
            )}
          </div>

          <ManuscriptEditor
            id="sub-manuscript-editor"
            label={
              uploadedDoc || pendingDocFile
                ? 'Full Manuscript Content (Optional — PDF/DOC/DOCX attached)'
                : 'Full Manuscript Content (Required unless PDF/DOC/DOCX uploaded)'
            }
            value={manuscriptContent}
            onChange={setManuscriptContent}
            titleForPreview={title}
            authorForPreview={guestName || wsProfile?.displayName || user?.fullName}
            institutionForPreview={authorAffiliation}
            categoryForPreview={category}
            abstractForPreview={abstract}
            keywordsForPreview={keywords}
            autoSaveState={firebaseUid ? draftAutoSaveState : 'idle'}
            lastSavedAtLabel={draftLastSavedLabel}
          />

          {/* Mandatory Declaration of Originality */}
          <label className="flex items-start gap-3 p-4 bg-[#FAF8F3] border border-[#D8D0C1] text-xs text-[#333D4B] cursor-pointer">
            <input
              id="sub-declaration"
              type="checkbox"
              checked={declarationConfirmed}
              onChange={(e) => setDeclarationConfirmed(e.target.checked)}
              className="mt-0.5 accent-[#0B192C]"
            />
            <span>
              <strong className="text-[#0B192C]">Declaration of Originality *:</strong> I hereby
              declare that this manuscript is original, unpublished work, is not under concurrent
              consideration by any other journal, and complies with {BRAND.fullName} citation and
              anti-plagiarism standards.
            </span>
          </label>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              disabled={submitting || savingDraft || docUploading}
              onClick={() => void handleSubmitPaper(false)}
              className="px-6 py-3 text-sm font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Submitting Manuscript...' : 'Submit Manuscript'}
            </button>
            <button
              type="button"
              disabled={submitting || savingDraft || docUploading}
              onClick={() => void handleSubmitPaper(true)}
              className="inline-flex items-center gap-1.5 px-6 py-3 text-sm font-medium border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] disabled:opacity-60 cursor-pointer"
            >
              <Save size={14} />
              <span>{savingDraft ? 'Saving Draft...' : 'Save Draft'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Right Column: How to Write & Format Instructions */}
      <div className="lg:col-span-4">
        <WritingFormatGuideSidebar />
      </div>
    </div>
    );
  };

  if (!openSubmitImmediately && (!authReady || !user)) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center text-sm text-[#5B6676]">
        Redirecting to sign in...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="border-b border-[#E5DFD3] pb-6">
          <p className="text-xs font-mono tracking-[0.2em] uppercase text-[#9C7932]">
            Manuscript Writing &amp; Submission Portal · {BRAND.fullName}
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#0B192C] mt-1">
            Write &amp; Submit Your Research Paper or Legal Blog
          </h1>
          <p className="text-sm text-[#333D4B] mt-2 max-w-3xl">
            Draft, format, and preview your complete manuscript directly in the editor below. Sign
            in or create a free author account above to save drafts and submit directly to Cloud
            Firestore for editorial review.
          </p>
        </div>
        {renderSubmissionForm()}
      </div>
    );
  }

  const workspaceDisplayName =
    wsProfile?.displayName || user.fullName || user.email.split('@')[0] || 'Author';

  const sectionLabels: Record<WorkspaceSection, string> = {
    overview: 'Overview',
    publish: 'Publish Your Work',
    files: 'My Files',
    notes: 'My Notes',
    team: 'Team Members',
    submissions: 'My Manuscripts',
    new: 'Submit Research Manuscript',
    blogs: 'My Daily Blogs',
    new_blog: editingBlog ? 'Edit Daily Blog' : 'Publish Daily Blog',
    news: 'My Legal News',
    new_news: editingNews ? 'Edit Legal News' : 'Publish Daily News',
    notifications: 'Notifications',
    settings: 'Settings',
  };

  const primaryNavItems: Array<{
    id: WorkspaceSection;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard size={15} /> },
    { id: 'publish', label: 'Publish Your Work', icon: <Send size={15} /> },
    { id: 'files', label: 'My Files', icon: <FolderOpen size={15} />, count: wsFiles.length },
    { id: 'notes', label: 'My Notes', icon: <NotebookPen size={15} />, count: wsNotes.length },
    { id: 'team', label: 'Team Members', icon: <Users size={15} />, count: wsMembers.length },
  ];

  const totalManuscriptCount = fsManuscripts.length + submissions.length;
  const unreadNotifCount = fsNotifications.filter((n) => !n.read).length + notifications.length;

  const journalNavItems: Array<{
    id: WorkspaceSection;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }> = [
    {
      id: 'submissions',
      label: 'My Manuscripts',
      icon: <FileText size={15} />,
      count: totalManuscriptCount,
    },
    { id: 'new', label: 'Submit Manuscript', icon: <Plus size={15} /> },
    {
      id: 'blogs',
      label: 'My Blogs',
      icon: <PenSquare size={15} />,
      count: authorBlogs.length,
    },
    {
      id: 'news',
      label: 'My News',
      icon: <Newspaper size={15} />,
      count: authorNews.length,
    },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: <Bell size={15} />,
      count: unreadNotifCount,
    },
    { id: 'settings', label: 'Settings', icon: <Settings size={15} /> },
  ];

  const selectSection = (nextSection: WorkspaceSection) => {
    setTab(nextSection);
    setMobileSidebarOpen(false);
  };

  const renderSidebarNav = () => (
    <div className="space-y-6">
      <div className="bg-[#0B192C] text-[#FAF8F3] p-5 border border-[#C8A45D]/40 space-y-3">
        <div className="flex items-center gap-3">
          {user.photoFileId ? (
            <div className="w-11 h-11 bg-[#06101D] border border-[#C8A45D]/50 shrink-0 overflow-hidden">
              <img
                src={`/api/files/${user.photoFileId}`}
                alt={workspaceDisplayName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <div className="w-11 h-11 bg-[#132845] border border-[#C8A45D]/50 flex items-center justify-center font-serif text-lg font-semibold text-[#C8A45D] shrink-0">
              {workspaceDisplayName.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#C8A45D]">
              {BRAND.abbreviation} Workspace
            </div>
            <div className="font-serif text-lg font-semibold text-[#FAF8F3] truncate">
              {workspaceDisplayName}
            </div>
          </div>
        </div>
        <div className="text-[11px] font-mono text-[#CBD5E1] truncate border-t border-white/10 pt-2">
          {user.email}
        </div>
      </div>

      <nav aria-label="Workspace Navigation" className="bg-white border border-[#E5DFD3] p-3 space-y-5">
        <div className="space-y-1">
          <div className="px-2.5 pb-1 text-[10px] font-mono uppercase tracking-[0.16em] text-[#5B6676]">
            Cloud Workspace
          </div>
          {primaryNavItems.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectSection(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0B192C] text-[#FAF8F3]'
                    : 'text-[#333D4B] hover:bg-[#FAF8F3] hover:text-[#0B192C]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <span className={active ? 'text-[#C8A45D]' : 'text-[#5B6676]'}>{item.icon}</span>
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

        <div className="border-t border-[#E5DFD3] pt-4 space-y-1">
          <div className="px-2.5 pb-1 text-[10px] font-mono uppercase tracking-[0.16em] text-[#5B6676]">
            Journal &amp; Account
          </div>
          {journalNavItems.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectSection(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0B192C] text-[#FAF8F3]'
                    : 'text-[#333D4B] hover:bg-[#FAF8F3] hover:text-[#0B192C]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <span className={active ? 'text-[#C8A45D]' : 'text-[#5B6676]'}>{item.icon}</span>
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

        <div className="border-t border-[#E5DFD3] pt-3 space-y-2">
          {user.role === 'founder' && user.isVerifiedFounder && (
            <button
              type="button"
              onClick={() => navigate('/founder-console')}
              className="w-full px-3 py-2 text-xs font-semibold bg-[#C8A45D] text-[#0B192C] hover:bg-[#D5B574] cursor-pointer"
            >
              Founder Console
            </button>
          )}
          {['managing_editor', 'editor', 'reviewer'].includes(user.role) && (
            <button
              type="button"
              onClick={() => navigate('/dashboard/editor')}
              className="w-full px-3 py-2 text-xs font-semibold bg-[#C8A45D] text-[#0B192C] hover:bg-[#D5B574] cursor-pointer"
            >
              Editor Dashboard
            </button>
          )}
          <button
            type="button"
            onClick={logout}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
          >
            <LogOut size={13} />
            <span>Sign Out</span>
          </button>
        </div>
      </nav>
    </div>
  );

  const renderFirebaseRequiredNotice = (featureLabel: string) => (
    <div className="bg-white border border-[#E5DFD3] p-8 space-y-3">
      <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
        Firebase Account Required for {featureLabel}
      </h2>
      <p className="text-xs text-[#333D4B] leading-relaxed max-w-xl">
        Private Cloud Files, Research Notes, and Team Collaborator records are encrypted and
        isolated by Firebase Authentication UID. Sign in with an Email &amp; Password author account
        to use {featureLabel}.
      </p>
    </div>
  );

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Top SaaS Workspace Bar */}
      <div className="bg-white border border-[#E5DFD3] px-5 py-4 mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen((v) => !v)}
            aria-label={mobileSidebarOpen ? 'Close workspace menu' : 'Open workspace menu'}
            className="lg:hidden p-2 border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
          >
            {mobileSidebarOpen ? <X size={16} /> : <Menu size={16} />}
          </button>
          <div>
            <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#9C7932]">
              {BRAND.fullName} / Workspace
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B192C]">
              {sectionLabels[tab]}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#D8D0C1] text-[#333D4B] hover:text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
          >
            <RefreshCw size={13} />
            <span>Refresh Manuscripts</span>
          </button>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
          >
            <LogOut size={13} />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      {mobileSidebarOpen && (
        <div className="lg:hidden mb-6">{renderSidebarNav()}</div>
      )}

      {/* Main Split Workspace Shell */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="hidden lg:block lg:col-span-3 lg:sticky lg:top-24">
          {renderSidebarNav()}
        </aside>

        <div className="lg:col-span-9 min-w-0">
          {tab === 'overview' &&
            (firebaseUid ? (
              <div className="space-y-8">
                <PublishWorkSection
                  compact
                  manuscriptsCount={totalManuscriptCount}
                  blogsCount={authorBlogs.length}
                  newsCount={authorNews.length}
                  onSelect={(next) => {
                    if (next === 'new_blog') setEditingBlog(null);
                    if (next === 'new_news') setEditingNews(null);
                    selectSection(next);
                  }}
                />
                <WorkspaceOverview
                  displayName={workspaceDisplayName}
                  folders={wsFolders}
                  files={wsFiles}
                  notes={wsNotes}
                  members={wsMembers}
                  submissionsCount={totalManuscriptCount}
                  loading={wsLoading}
                  syncError={wsSyncError}
                  onNavigateSection={selectSection}
                />
              </div>
            ) : (
              renderFirebaseRequiredNotice('Workspace Overview')
            ))}

          {tab === 'publish' && (
            <PublishWorkSection
              manuscriptsCount={totalManuscriptCount}
              blogsCount={authorBlogs.length}
              newsCount={authorNews.length}
              onSelect={(next) => {
                if (next === 'new_blog') setEditingBlog(null);
                if (next === 'new_news') setEditingNews(null);
                selectSection(next);
              }}
            />
          )}

          {tab === 'files' &&
            (firebaseUid ? (
              <MyFilesModule
                uid={firebaseUid}
                folders={wsFolders}
                files={wsFiles}
                notes={wsNotes}
                loading={wsLoading}
                syncError={wsSyncError}
                onToast={showNotice}
              />
            ) : (
              renderFirebaseRequiredNotice('My Files')
            ))}

          {tab === 'notes' &&
            (firebaseUid ? (
              <MyNotesModule
                uid={firebaseUid}
                folders={wsFolders}
                notes={wsNotes}
                loading={wsLoading}
                syncError={wsSyncError}
                onToast={showNotice}
              />
            ) : (
              renderFirebaseRequiredNotice('My Notes')
            ))}

          {tab === 'team' &&
            (firebaseUid ? (
              <TeamMembersModule
                uid={firebaseUid}
                ownerName={workspaceDisplayName}
                ownerEmail={user.email}
                members={wsMembers}
                sentInvitations={wsSentInvitations}
                receivedInvitations={wsReceivedInvitations}
                loading={wsLoading}
                syncError={wsSyncError}
                onToast={showNotice}
              />
            ) : (
              renderFirebaseRequiredNotice('Team Members')
            ))}

          {/* TAB: MY SUBMISSIONS (Firestore + Legacy Records) */}
          {tab === 'submissions' && (
            <div className="space-y-4">
              {editorialSyncError && (
                <div className="p-4 bg-[#FFFBEB] border border-[#F59E0B] text-xs text-[#92400E]">
                  {editorialSyncError}
                </div>
              )}

              {fsEditorApps.length > 0 && (
                <div className="bg-white border border-[#C8A45D]/50 p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-[#9C7932]">
                      Editorial Board Application Tracker
                    </div>
                    <div className="text-sm font-semibold text-[#0B192C]">
                      {fsEditorApps[0].applicationId} ·{' '}
                      <span
                        className={`inline-block px-2 py-0.5 text-[11px] font-medium ${getEditorialStatusBadgeClasses(fsEditorApps[0].status)}`}
                      >
                        {EDITOR_APPLICATION_STATUS_LABELS[fsEditorApps[0].status]}
                      </span>
                    </div>
                    {fsEditorApps[0].applicantNote && (
                      <p className="text-xs text-[#333D4B]">
                        <strong className="text-[#0B192C]">Founder Note:</strong>{' '}
                        {fsEditorApps[0].applicantNote}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/apply-editor')}
                    className="px-4 py-2 text-xs font-semibold border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
                  >
                    View Application Details
                  </button>
                </div>
              )}

              {(loading || fsManuscriptsLoading) &&
              fsManuscripts.length === 0 &&
              submissions.length === 0 ? (
                <div className="bg-white border border-[#E5DFD3] p-8 text-sm text-[#5B6676]">
                  Loading your manuscripts...
                </div>
              ) : fsManuscripts.length === 0 && submissions.length === 0 ? (
                <div className="bg-white border border-[#E5DFD3] p-12 text-center space-y-4">
                  <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
                    No Manuscripts Submitted Yet
                  </h2>
                  <p className="text-sm text-[#5B6676] max-w-md mx-auto">
                    Submit your original research paper, legal article, or daily legal blog to receive a
                    unique manuscript ID and track real-time editorial decisions. Website publication is free.
                  </p>
                  <button
                    type="button"
                    onClick={() => selectSection('new')}
                    className="px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
                  >
                    Submit Your First Manuscript
                  </button>
                </div>
              ) : (
                <>
                  {fsManuscripts.map((ms) => {
                    const statusKey = ms.status as SubmissionStatus;
                    const historyOpen = expandedHistoryId === ms.id;
                    const historyItems = historyByManuscript[ms.id] || [];
                    return (
                      <div key={ms.id} className="bg-white border border-[#E5DFD3] p-6 space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5DFD3] pb-4">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono text-[#5B6676] tabular-nums">
                              <span className="font-semibold text-[#0B192C]">{ms.manuscriptId}</span>
                              <span aria-hidden="true">·</span>
                              <span>{CONTENT_TYPE_LABELS[ms.contentType]}</span>
                              <span aria-hidden="true">·</span>
                              <span>{ms.category}</span>
                              <span aria-hidden="true">·</span>
                              <span>{ms.wordCount.toLocaleString()} words</span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {ms.status === 'draft'
                                  ? `Updated ${formatEditorialTimestamp(ms.updatedAt)}`
                                  : `Submitted ${formatEditorialTimestamp(ms.submittedAt)}`}
                              </span>
                            </div>
                            <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
                              {ms.title}
                            </h2>
                            <div className="text-xs text-[#5B6676] flex flex-wrap gap-x-4 gap-y-1">
                              <span>
                                <strong className="text-[#0B192C]">Institution:</strong>{' '}
                                {ms.institution || '—'}
                              </span>
                              {ms.coAuthors && (
                                <span>
                                  <strong className="text-[#0B192C]">Co-Authors:</strong>{' '}
                                  {ms.coAuthors}
                                </span>
                              )}
                              <span>
                                <strong className="text-[#0B192C]">Keywords:</strong>{' '}
                                {ms.keywords || '—'}
                              </span>
                            </div>
                          </div>
                          <div className="text-right space-y-1">
                            <span
                              className={`inline-block px-2.5 py-1 text-xs font-semibold ${getEditorialStatusBadgeClasses(ms.status)}`}
                            >
                              {SUBMISSION_STATUS_LABELS[statusKey] || ms.status}
                            </span>
                            {ms.decisionAt && (
                              <div className="text-[11px] font-mono text-[#5B6676] tabular-nums">
                                Decision: {formatEditorialTimestamp(ms.decisionAt)}
                              </div>
                            )}
                          </div>
                        </div>

                        <p className="text-sm text-[#333D4B] leading-relaxed">{ms.abstract}</p>

                        {ms.authorFeedback && (
                          <div className="bg-[#FAF8F3] border border-[#C8A45D]/40 p-4 text-xs text-[#333D4B]">
                            <strong className="text-[#0B192C]">Editorial Decision Feedback:</strong>{' '}
                            {ms.authorFeedback}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2.5 pt-1">
                          {ms.status === 'draft' && (
                            <button
                              type="button"
                              onClick={() => handleResumeDraftManuscript(ms)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
                            >
                              <Edit3 size={13} />
                              <span>Resume Draft in Editor</span>
                            </button>
                          )}

                          {ms.manuscriptContent && (
                            <button
                              type="button"
                              onClick={() => setPreviewTextMs(ms)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
                            >
                              <Eye size={13} />
                              <span>Read Formatted Manuscript</span>
                            </button>
                          )}

                          {(ms.documentPath || ms.documentDownloadURL) && (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewDoc({
                                  title: ms.title,
                                  fileName: ms.documentName || `${ms.manuscriptId}.pdf`,
                                  storagePath: ms.documentPath || '',
                                  downloadUrl: ms.documentDownloadURL,
                                  subtitle: `${ms.manuscriptId} · ${ms.authorName}`,
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#0B192C]/30 bg-[#FAF8F3] text-[#0B192C] hover:bg-[#F2EDE2] cursor-pointer"
                            >
                              <FileText size={13} className="text-[#9C7932]" />
                              <span>Uploaded Document ({ms.documentName || 'View / Download'})</span>
                            </button>
                          )}

                          {ms.status !== 'draft' && (
                            <button
                              type="button"
                              onClick={() => handleToggleHistory(ms.id)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
                            >
                              <History size={13} />
                              <span>{historyOpen ? 'Hide Timeline' : 'Decision History'}</span>
                            </button>
                          )}

                          {ms.status === 'revision_required' && (
                            <button
                              type="button"
                              onClick={() => {
                                setRevisingFsManuscript(ms);
                                setRevisingSub(null);
                                setRevAbstract(ms.abstract || '');
                                setRevContent(ms.manuscriptContent || ms.bodyText || '');
                                setRevNotes('');
                                setRevUploadedDoc(null);
                                setRevLegacyFile(null);
                              }}
                              className="px-4 py-2 text-xs font-semibold bg-[#9C7932] text-white hover:bg-[#826326] cursor-pointer"
                            >
                              Revise &amp; Resubmit Manuscript
                            </button>
                          )}
                        </div>

                        {historyOpen && (
                          <div className="border-t border-[#E5DFD3] pt-3 space-y-2">
                            <div className="text-[11px] font-mono uppercase tracking-wider text-[#5B6676]">
                              Editorial Review History
                            </div>
                            {loadingHistoryId === ms.id ? (
                              <p className="text-xs text-[#5B6676]">Loading history...</p>
                            ) : historyItems.length === 0 ? (
                              <p className="text-xs text-[#5B6676]">No history entries yet.</p>
                            ) : (
                              <div className="space-y-1.5">
                                {historyItems.map((h) => (
                                  <div
                                    key={h.id}
                                    className="text-xs bg-[#FAF8F3] border border-[#E5DFD3] px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                                  >
                                    <div>
                                      <span className="font-semibold text-[#0B192C]">{h.summary}</span>
                                      {h.authorVisibleNote && (
                                        <p className="text-[11px] text-[#333D4B] mt-0.5">
                                          Note: {h.authorVisibleNote}
                                        </p>
                                      )}
                                    </div>
                                    <span className="font-mono text-[11px] text-[#5B6676] tabular-nums">
                                      {formatEditorialTimestamp(h.createdAt)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {submissions.map((sub) => {
                    const status = sub.status as SubmissionStatus;
                    const tier = (sub.publication_tier || 'free_website') as PublicationTier;
                    const payStatus = sub.payment_status || 'not_applicable';
                    return (
                      <div
                        key={`legacy-${sub.id}`}
                        className="bg-white border border-[#E5DFD3] p-6 space-y-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5DFD3] pb-4">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono text-[#5B6676] tabular-nums">
                              <span className="font-semibold text-[#0B192C]">{sub.tracking_id}</span>
                              <span aria-hidden="true">·</span>
                              <span>{CONTENT_TYPE_LABELS[sub.content_type as ContentType]}</span>
                              <span aria-hidden="true">·</span>
                              <span>{sub.category}</span>
                              <span aria-hidden="true">·</span>
                              <span>Submitted {String(sub.created_at).slice(0, 10)}</span>
                            </div>
                            <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
                              {sub.title}
                            </h2>
                            <div className="text-xs text-[#5B6676] pt-0.5">
                              <strong className="text-[#0B192C]">Option:</strong>{' '}
                              {PUBLICATION_TIER_LABELS[tier]} ·{' '}
                              <span className="text-[#9C7932]">
                                {PAYMENT_STATUS_LABELS[payStatus] || payStatus}
                              </span>
                              {sub.payment_reference && ` (Ref: ${sub.payment_reference})`}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-xs font-mono uppercase tracking-wider text-[#9C7932]">
                              Status
                            </div>
                            <div className="text-sm font-semibold text-[#0B192C]">
                              {SUBMISSION_STATUS_LABELS[status] || status}
                            </div>
                          </div>
                        </div>

                        <p className="text-sm text-[#333D4B] leading-relaxed">{sub.abstract}</p>

                        {(sub.editor_comments || sub.founder_notes) && (
                          <div className="bg-[#FAF8F3] border border-[#E5DFD3] p-4 space-y-2 text-xs text-[#333D4B]">
                            {sub.editor_comments && (
                              <p>
                                <strong className="text-[#0B192C]">Editorial Feedback:</strong>{' '}
                                {sub.editor_comments}
                              </p>
                            )}
                            {sub.founder_notes && (
                              <p>
                                <strong className="text-[#0B192C]">Publisher / Decision Note:</strong>{' '}
                                {sub.founder_notes}
                              </p>
                            )}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          {sub.file_id && (
                            <button
                              type="button"
                              onClick={() =>
                                downloadProtectedFile(sub.file_id, sub.file_name || `${sub.tracking_id}.pdf`).catch(
                                  (e) => showNotice('error', e.message)
                                )
                              }
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#0B192C]/30 text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
                            >
                              <Download size={13} />
                              <span>Download Manuscript ({sub.file_name})</span>
                            </button>
                          )}

                          {canAuthorEditSubmission(status) && (
                            <button
                              type="button"
                              onClick={() => {
                                setRevisingSub(sub);
                                setRevisingFsManuscript(null);
                                setRevAbstract(sub.abstract);
                                setRevNotes('');
                                setRevContent(sub.body_text || '');
                              }}
                              className="px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
                            >
                              {status === 'draft' ? 'Complete & Submit Draft' : 'Revise Manuscript Text'}
                            </button>
                          )}

                          {tier === 'paid_visibility' &&
                            payStatus !== 'verified_paid' &&
                            status !== 'draft' &&
                            status !== 'rejected' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPayingSub(sub);
                                  setPayReference(sub.payment_reference || '');
                                  setPayMode(sub.payment_mode || 'UPI Transfer');
                                  setPayReceipt(null);
                                }}
                                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#C8A45D] bg-[#FAF8F3] text-[#0B192C] hover:bg-[#F2EDE2] cursor-pointer"
                              >
                                <CreditCard size={13} className="text-[#9C7932]" />
                                <span>
                                  {payStatus === 'submitted_pending_verification'
                                    ? 'Update Payment Confirmation (₹399 / 7 Platforms)'
                                    : 'Complete Final Payment (₹399 / 7 Platforms)'}
                                </span>
                              </button>
                            )}

                          {payStatus === 'verified_paid' && (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0B192C]">
                              <CheckCircle2 size={14} className="text-[#9C7932]" />
                              <span>External Platform Payment Verified</span>
                            </span>
                          )}

                          {status === 'published' && (
                            <button
                              type="button"
                              onClick={() => navigate(`/paper/${sub.slug}`)}
                              className="px-4 py-2 text-xs font-semibold bg-[#C8A45D] text-[#0B192C] cursor-pointer"
                            >
                              View Published Paper &amp; Formatted PDF
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          )}

          {/* TAB: NEW SUBMISSION + WRITING GUIDE */}
          {tab === 'new' && renderSubmissionForm()}

          {/* TAB: MY DAILY BLOGS */}
          {tab === 'blogs' &&
            (firebaseUid ? (
              <MyBlogsPanel
                blogs={authorBlogs}
                loading={authorBlogsLoading}
                error={authorBlogsError}
                onNewBlog={() => {
                  setEditingBlog(null);
                  selectSection('new_blog');
                }}
                onEditBlog={(post) => {
                  setEditingBlog(post);
                  selectSection('new_blog');
                }}
                onRefresh={loadAuthorPublishing}
                onNavigateLive={(slug) => navigate(`/blogs/${encodeURIComponent(slug)}`)}
                onToast={showNotice}
              />
            ) : (
              renderFirebaseRequiredNotice('Daily Blogs')
            ))}

          {/* TAB: NEW / EDIT DAILY BLOG */}
          {tab === 'new_blog' &&
            (firebaseUid ? (
              <BlogEditorPanel
                key={editingBlog?.id || 'new-blog'}
                authorUid={firebaseUid}
                authorEmail={user.email}
                defaultAuthorName={workspaceDisplayName}
                defaultAuthorProfile={user.bio || ''}
                editingBlog={editingBlog}
                onCancel={() => {
                  setEditingBlog(null);
                  selectSection('blogs');
                }}
                onSaved={async () => {
                  setEditingBlog(null);
                  await loadAuthorPublishing();
                  selectSection('blogs');
                }}
                onToast={showNotice}
              />
            ) : (
              renderFirebaseRequiredNotice('Daily Blog Editor')
            ))}

          {/* TAB: MY LEGAL NEWS */}
          {tab === 'news' &&
            (firebaseUid ? (
              <MyNewsPanel
                newsItems={authorNews}
                loading={authorNewsLoading}
                error={authorNewsError}
                onNewNews={() => {
                  setEditingNews(null);
                  selectSection('new_news');
                }}
                onEditNews={(item) => {
                  setEditingNews(item);
                  selectSection('new_news');
                }}
                onRefresh={loadAuthorPublishing}
                onNavigateLive={(slug) => navigate(`/news/${encodeURIComponent(slug)}`)}
                onToast={showNotice}
              />
            ) : (
              renderFirebaseRequiredNotice('Legal News')
            ))}

          {/* TAB: NEW / EDIT LEGAL NEWS */}
          {tab === 'new_news' &&
            (firebaseUid ? (
              <NewsEditorPanel
                key={editingNews?.id || 'new-news'}
                authorUid={firebaseUid}
                authorEmail={user.email}
                defaultAuthorName={workspaceDisplayName}
                editingNews={editingNews}
                onCancel={() => {
                  setEditingNews(null);
                  selectSection('news');
                }}
                onSaved={async () => {
                  setEditingNews(null);
                  await loadAuthorPublishing();
                  selectSection('news');
                }}
                onToast={showNotice}
              />
            ) : (
              renderFirebaseRequiredNotice('Legal News Editor')
            ))}

          {/* TAB: SETTINGS */}
          {tab === 'settings' && (
            <WorkspaceSettings
              uid={firebaseUid}
              email={user.email}
              profile={wsProfile}
              syncError={wsSyncError}
              onToast={showNotice}
            />
          )}

          {/* TAB: NOTIFICATIONS */}
          {tab === 'notifications' && (
            <div className="bg-white border border-[#E5DFD3] divide-y divide-[#E5DFD3]">
              {fsNotifications.length === 0 && notifications.length === 0 ? (
                <div className="p-8 text-sm text-[#5B6676]">No editorial notifications yet.</div>
              ) : (
                <>
                  {fsNotifications.map((n) => (
                    <div
                      key={n.id}
                      className={`p-5 space-y-1.5 ${n.read ? 'bg-white' : 'bg-[#FAF8F3]'}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#5B6676] tabular-nums">
                        <span>{formatEditorialTimestamp(n.createdAt)}</span>
                        <div className="flex items-center gap-2">
                          <span>{n.relatedRecordId}</span>
                          {!n.read ? (
                            <button
                              type="button"
                              onClick={() =>
                                markNotificationRead(n.id).catch((e) =>
                                  showNotice('error', e instanceof Error ? e.message : 'Failed to update')
                                )
                              }
                              className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
                            >
                              <Check size={11} />
                              <span>Mark Read</span>
                            </button>
                          ) : (
                            <span className="text-[11px] text-[#5B6676]">Read</span>
                          )}
                        </div>
                      </div>
                      <div className="font-semibold text-sm text-[#0B192C]">{n.title}</div>
                      <p className="text-xs text-[#333D4B]">{n.message}</p>
                    </div>
                  ))}
                  {notifications.map((n) => (
                    <div key={`legacy-${n.id}`} className="p-5 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#5B6676] tabular-nums">
                        <span>{n.created_at}</span>
                        <span>In-App Notice</span>
                      </div>
                      <div className="font-semibold text-sm text-[#0B192C]">{n.subject}</div>
                      <p className="text-xs text-[#333D4B]">{n.body_preview}</p>
                    </div>
                  ))}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* REVISION MODAL (Document Upload + Formatted Text Editor) */}
      {(revisingSub || revisingFsManuscript) && (
        <div
          className="fixed inset-0 z-50 bg-[#07111F]/75 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Revise & Resubmit Manuscript"
        >
          <form
            onSubmit={handleRevisionSubmit}
            className="bg-white border border-[#C8A45D] max-w-3xl w-full p-6 sm:p-8 space-y-4 my-6"
          >
            <h3 className="font-serif text-2xl font-semibold text-[#0B192C]">
              Revise &amp; Resubmit —{' '}
              {revisingFsManuscript ? revisingFsManuscript.manuscriptId : revisingSub?.tracking_id}
            </h3>
            <div>
              <label htmlFor="rev-abs" className="block text-xs font-medium text-[#0B192C] mb-1">
                Updated Abstract *
              </label>
              <textarea
                id="rev-abs"
                rows={3}
                required
                value={revAbstract}
                onChange={(e) => setRevAbstract(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3]"
              />
            </div>
            <div>
              <label htmlFor="rev-notes" className="block text-xs font-medium text-[#0B192C] mb-1">
                Response to Editorial Feedback / Revision Summary
              </label>
              <textarea
                id="rev-notes"
                rows={3}
                value={revNotes}
                onChange={(e) => setRevNotes(e.target.value)}
                placeholder="Summarize how editorial comments were addressed..."
                className="w-full px-3 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3]"
              />
            </div>

            <div className="bg-[#FAF8F3] border border-[#C8A45D]/70 p-4 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#0B192C]">
                  Upload Revised Manuscript Document (PDF, DOC, DOCX — Optional)
                </span>
                {(revUploadedDoc?.fileName ||
                  revLegacyFile?.name ||
                  revisingFsManuscript?.documentName ||
                  revisingSub?.file_name) && (
                  <span className="font-mono text-[#065F46]">
                    Current:{' '}
                    {revUploadedDoc?.fileName ||
                      revLegacyFile?.name ||
                      revisingFsManuscript?.documentName ||
                      revisingSub?.file_name}
                  </span>
                )}
              </div>
              <input
                type="file"
                accept={MANUSCRIPT_DOC_ACCEPT}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleRevisionFileSelect(file);
                }}
                className="text-xs w-full"
              />
              {revUploading && (
                <div className="text-[11px] font-mono text-[#0B192C]">
                  Uploading revised file... {revUploadProgress}%
                </div>
              )}
            </div>

            <ManuscriptEditor
              id="rev-manuscript-editor"
              label={
                revUploadedDoc || revisingFsManuscript?.documentDownloadURL || revLegacyFile
                  ? 'Revised Manuscript Content (Optional — Document Attached)'
                  : 'Revised Manuscript Content *'
              }
              value={revContent}
              onChange={setRevContent}
              titleForPreview={revisingFsManuscript?.title || revisingSub?.title || ''}
              authorForPreview={revisingFsManuscript?.authorName || revisingSub?.author_name || ''}
              institutionForPreview={
                revisingFsManuscript?.institution || revisingSub?.author_affiliation || ''
              }
              categoryForPreview={revisingFsManuscript?.category || revisingSub?.category || ''}
              abstractForPreview={revAbstract}
              keywordsForPreview={revisingFsManuscript?.keywords || revisingSub?.keywords || ''}
              minHeightClass="min-h-[260px]"
            />
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setRevisingSub(null);
                  setRevisingFsManuscript(null);
                  setRevUploadedDoc(null);
                  setRevLegacyFile(null);
                }}
                className="px-4 py-2 text-xs border border-[#D8D0C1] text-[#333D4B] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={revSaving || revUploading}
                className="px-5 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer disabled:opacity-60"
              >
                {revSaving ? 'Resubmitting...' : 'Resubmit Revised Manuscript'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TEXT MANUSCRIPT READER MODAL */}
      <DashboardModal
        open={Boolean(previewTextMs)}
        title={previewTextMs?.title || 'Manuscript Reader'}
        subtitle={
          previewTextMs
            ? `${previewTextMs.manuscriptId} · ${previewTextMs.wordCount.toLocaleString()} words`
            : ''
        }
        onClose={() => setPreviewTextMs(null)}
        maxWidthClass="max-w-3xl"
      >
        {previewTextMs && (
          <div className="space-y-5">
            <div className="bg-[#FAF8F3] border border-[#E5DFD3] p-4 text-xs text-[#333D4B] space-y-1.5">
              <div>
                <strong>Author:</strong> {previewTextMs.authorName} ({previewTextMs.institution || '—'})
              </div>
              <div>
                <strong>Abstract:</strong> {previewTextMs.abstract}
              </div>
            </div>
            <FormattedManuscriptRenderer content={previewTextMs.manuscriptContent} />
          </div>
        )}
      </DashboardModal>

      {previewDoc && (
        <DocumentPreviewModal
          open={Boolean(previewDoc)}
          title={previewDoc.title}
          fileName={previewDoc.fileName}
          storagePath={previewDoc.storagePath}
          downloadUrl={previewDoc.downloadUrl}
          subtitle={previewDoc.subtitle}
          onClose={() => setPreviewDoc(null)}
        />
      )}

      {/* POST-PAYMENT CONFIRMATION MODAL */}
      {payingSub && (
        <div
          className="fixed inset-0 z-50 bg-[#07111F]/75 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Submit Post-Payment Confirmation"
        >
          <form
            onSubmit={handlePostPaymentSubmit}
            className="bg-white border border-[#C8A45D] max-w-2xl w-full p-6 sm:p-8 space-y-4 my-6"
          >
            <div className="border-b border-[#E5DFD3] pb-3">
              <p className="text-xs font-mono uppercase tracking-wider text-[#9C7932]">
                Direct UPI QR / Bank Payment · ₹399 per 7 External Platforms
              </p>
              <h3 className="font-serif text-2xl font-semibold text-[#0B192C]">
                Pay &amp; Confirm for {payingSub.tracking_id}
              </h3>
            </div>

            <PaymentCheckoutPanel
              compact
              platformCount={7}
              paymentInstructions={bootstrap?.settings.paymentInstructions}
              paymentNote={`AILR ${payingSub.tracking_id}`}
            />

            <div>
              <label className="block text-xs font-medium text-[#0B192C] mb-1">
                UPI / UTR / Bank Transaction Reference ID *
              </label>
              <input
                required
                value={payReference}
                onChange={(e) => setPayReference(e.target.value)}
                placeholder="e.g. UTR412398765432 / UPI Ref No."
                className="w-full px-3 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#0B192C] mb-1">
                  Payment Date *
                </label>
                <input
                  type="date"
                  required
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#0B192C] mb-1">
                  Payment Mode *
                </label>
                <select
                  value={payMode}
                  onChange={(e) => setPayMode(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3]"
                >
                  <option value="UPI Transfer">UPI Transfer</option>
                  <option value="IMPS / NEFT Bank Transfer">IMPS / NEFT Bank Transfer</option>
                  <option value="Debit / Credit Card">Debit / Credit Card</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#0B192C] mb-1">
                Upload Payment Receipt / Screenshot (Optional — JPG, PNG, WEBP, PDF)
              </label>
              <div className="border border-dashed border-[#B89242] bg-[#FAF8F3] p-3 flex items-center gap-2.5">
                <Upload size={15} className="text-[#9C7932] shrink-0" />
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  onChange={(e) => setPayReceipt(e.target.files?.[0] || null)}
                  className="text-xs w-full"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPayingSub(null)}
                className="px-4 py-2 text-xs border border-[#D8D0C1] text-[#333D4B] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={paySaving}
                className="px-5 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
              >
                {paySaving ? 'Submitting Proof...' : 'Submit Payment Confirmation'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
