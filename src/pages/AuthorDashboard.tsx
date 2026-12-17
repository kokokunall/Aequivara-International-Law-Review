import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  FileUp,
  FolderOpen,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  NotebookPen,
  Plus,
  RefreshCw,
  Settings,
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
  ensureWorkspaceUserProfile,
  subscribeFiles,
  subscribeFolders,
  subscribeNotes,
  subscribeTeamMembers,
  subscribeWorkspaceUserProfile,
} from '../lib/workspaceService';
import type {
  WorkspaceFile,
  WorkspaceFolder,
  WorkspaceNote,
  WorkspaceSection,
  WorkspaceTeamMember,
  WorkspaceUserProfile,
} from '../lib/workspaceTypes';
import { useApp } from '../context/AppContext';
import { PaymentCheckoutPanel } from '../components/PaymentCheckoutPanel';
import { WorkspaceOverview } from '../components/dashboard/WorkspaceOverview';
import { MyFilesModule } from '../components/dashboard/MyFilesModule';
import { MyNotesModule } from '../components/dashboard/MyNotesModule';
import { TeamMembersModule } from '../components/dashboard/TeamMembersModule';
import { WorkspaceSettings } from '../components/dashboard/WorkspaceSettings';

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
            <h4 className="font-semibold text-[#0B192C] mb-1">2. Word Count &amp; Typography</h4>
            <ul className="list-disc pl-4 space-y-1">
              <li><strong>Research Papers:</strong> 4,000–8,000 words (excluding footnotes).</li>
              <li><strong>Legal Articles:</strong> 2,000–4,000 words.</li>
              <li><strong>Formatting:</strong> Times New Roman / Garamond, 12 pt body, 1.5 line spacing, 1-inch margins, PDF/DOC/DOCX (max 15 MB).</li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-[#0B192C] mb-1">3. Citation &amp; Blind Review</h4>
            <ul className="list-disc pl-4 space-y-1">
              <li>Use uniform <strong>OSCOLA (4th ed.)</strong>, <strong>Bluebook (21st ed.)</strong>, or <strong>ILI Style</strong> footnotes.</li>
              <li>Remove author name from the uploaded file body for double-blind peer review; put your bio in the portal form.</li>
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
  const [wsLoading, setWsLoading] = useState(false);
  const [wsSyncError, setWsSyncError] = useState('');

  // Guest Author fields (used when submitting Free Website Publication without logging in)
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestSuccess, setGuestSuccess] = useState<{
    trackingId: string;
    title: string;
    authorEmail: string;
  } | null>(null);

  // Inline Email Auth state (required when choosing Paid External Platform Visibility without being signed in)
  const [inlineAuthMode, setInlineAuthMode] = useState<'register' | 'login'>('register');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  // Submission form state
  const [title, setTitle] = useState('');
  const [contentType, setContentType] = useState<ContentType>('research_paper');
  const [category, setCategory] = useState<string>(LEGAL_CATEGORIES[0]);
  const [abstract, setAbstract] = useState('');
  const [keywords, setKeywords] = useState('');
  const [coAuthors, setCoAuthors] = useState('');
  const [authorAffiliation, setAuthorAffiliation] = useState(user?.affiliation || '');
  const [authorBio, setAuthorBio] = useState(user?.bio || '');
  const [publicationTier, setPublicationTier] = useState<PublicationTier>('free_website');
  const [isDailyNews, setIsDailyNews] = useState(false);
  const [newsDate, setNewsDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [bodyText, setBodyText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Revision modal state
  const [revisingSub, setRevisingSub] = useState<any>(null);
  const [revNotes, setRevNotes] = useState('');
  const [revAbstract, setRevAbstract] = useState('');
  const [revFile, setRevFile] = useState<File | null>(null);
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
    }
  }, [user, authorAffiliation, authorBio]);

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
      setWsLoading(false);
      setWsSyncError('');
      return;
    }

    let active = true;
    setWsLoading(true);
    setWsSyncError('');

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

    return () => {
      active = false;
      unsubProfile();
      unsubFolders();
      unsubFiles();
      unsubNotes();
      unsubMembers();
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

  const handleSubmitPaper = async (saveAsDraft: boolean) => {
    setFormError('');
    setGuestSuccess(null);

    if (!user && publicationTier === 'paid_visibility') {
      setFormError(
        'Author registration or sign-in is required for Paid External Platform Visibility (₹399 / 7 platforms). Please enter your email above to get a temporary code and set your password, or select Free Website Publication (₹0) to submit directly without logging in.'
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (!user && (!guestName.trim() || !guestEmail.trim())) {
      setFormError('Please enter your Author Full Name and Email Address.');
      return;
    }

    if (!title.trim() || !abstract.trim()) {
      setFormError('Title and abstract are required.');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('title', title);
      fd.append('contentType', contentType);
      fd.append('category', category);
      fd.append('abstract', abstract);
      fd.append('keywords', keywords);
      fd.append('coAuthors', coAuthors);
      fd.append('authorAffiliation', authorAffiliation);
      fd.append('authorBio', authorBio);
      fd.append('publicationTier', publicationTier);
      if (contentType === 'legal_blog' && isDailyNews) {
        fd.append('isDailyNews', 'true');
        fd.append('newsDate', newsDate);
      }
      fd.append('bodyText', bodyText);
      if (file) fd.append('manuscript', file);

      if (!user || !getAuthToken()) {
        fd.append('authorName', guestName.trim() || user?.fullName || user?.email || 'Author');
        fd.append('authorEmail', guestEmail.trim() || user?.email || '');

        const res = await apiRequest<{ trackingId: string; message: string }>(
          '/api/public/submissions',
          { method: 'POST', formData: fd }
        );
        showNotice('success', res.message);
        setGuestSuccess({
          trackingId: res.trackingId,
          title: title.trim(),
          authorEmail: guestEmail.trim() || user?.email || '',
        });
        setTitle('');
        setAbstract('');
        setKeywords('');
        setCoAuthors('');
        setBodyText('');
        setFile(null);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      fd.append('saveAsDraft', String(saveAsDraft));
      const res = await apiRequest<{ trackingId: string; message: string }>(
        '/api/author/submissions',
        { method: 'POST', formData: fd }
      );
      if (authorBio.trim() && authorBio.trim() !== user.bio) {
        setSession(getAuthToken(), {
          ...user,
          bio: authorBio.trim(),
          affiliation: authorAffiliation.trim() || user.affiliation,
        });
      }
      showNotice('success', res.message);
      setTitle('');
      setAbstract('');
      setKeywords('');
      setCoAuthors('');
      setBodyText('');
      setFile(null);
      setTab('submissions');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevisionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revisingSub) return;
    setRevSaving(true);
    try {
      const fd = new FormData();
      fd.append('abstract', revAbstract || revisingSub.abstract);
      fd.append('revisionNotes', revNotes);
      if (revFile) fd.append('manuscript', revFile);
      const res = await apiRequest<{ message: string }>(
        `/api/author/submissions/${revisingSub.id}/revise`,
        { method: 'PUT', formData: fd }
      );
      showNotice('success', res.message);
      setRevisingSub(null);
      setRevNotes('');
      setRevFile(null);
      await loadData();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to upload revision.');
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
        {/* Direct Free Submission Success Confirmation Banner */}
        {!user && guestSuccess && (
          <div className="bg-white border-2 border-[#0B192C] p-6 sm:p-8 space-y-4">
            <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#9C7932]">
              Manuscript Submitted Successfully · Free Website Publication
            </p>
            <h2 className="font-serif text-3xl font-semibold text-[#0B192C]">
              Tracking ID: <span className="font-mono">{guestSuccess.trackingId}</span>
            </h2>
            <p className="text-sm text-[#333D4B] leading-relaxed">
              Your manuscript <strong>“{guestSuccess.title}”</strong> has entered initial editorial
              screening under <strong>{guestSuccess.authorEmail}</strong>. You did not need an
              account to submit for Free Website Publication (₹0).
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => setGuestSuccess(null)}
                className="px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
              >
                Submit Another Manuscript
              </button>
              <button
                type="button"
                onClick={() =>
                  navigate(`/auth?tab=register&email=${encodeURIComponent(guestSuccess.authorEmail)}`)
                }
                className="px-5 py-2.5 text-xs font-semibold border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
              >
                Register Author Account
              </button>
            </div>
          </div>
        )}

        {/* Inline Registration / Sign In Prompt ONLY when Paid Visibility is selected & user is NOT signed in */}
        {!user && publicationTier === 'paid_visibility' && (
          <div className="bg-white border-2 border-[#0B192C] p-6 sm:p-8 space-y-5">
            <div className="border-b border-[#E5DFD3] pb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#9C7932]">
                  Authentication Required for Paid External Visibility (₹399 / 7 Platforms)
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
                      ? 'Sign Up & Unlock Paid Visibility'
                      : 'Sign In & Unlock Paid Visibility'}
                </span>
              </button>
            </form>
          </div>
        )}

        {/* Manuscript Form */}
        <div className="bg-white border border-[#E5DFD3] p-6 sm:p-10 space-y-6">
          <div className="border-b border-[#E5DFD3] pb-4">
            <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#9C7932]">
              Manuscript Submission Form
            </p>
            <h2 className="font-serif text-3xl font-semibold text-[#0B192C] mt-0.5">
              Submit Legal Scholarship to {BRAND.fullName}
            </h2>
            <p className="text-xs text-[#5B6676] mt-1">
              Website publication on {BRAND.fullName} is <strong>Free (₹0)</strong> and requires{' '}
              <strong>no login or registration</strong>. Quick temporary-code registration is
              required only if you select optional External Platform Visibility (₹399 per 7 platforms).
            </p>
          </div>

          {formError && (
            <div className="p-3 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
              {formError}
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
                  <span className="font-mono text-xs font-semibold text-[#0B192C]">₹0 · No Login</span>
                </div>
                <p className="text-[11px] text-[#5B6676] leading-relaxed pl-5">
                  100% Free publication on {BRAND.fullName} website. Submit directly by filling your
                  details below — no login or registration required.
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

          {/* Author Details when submitting directly without signing in */}
          {!user && (
            <div className="p-4 bg-[#FAF8F3] border border-[#E5DFD3] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#0B192C]">
                  Author Contact Details (Required for Direct Submission)
                </p>
                <span className="text-[11px] font-mono text-[#9C7932]">
                  {publicationTier === 'free_website' ? 'No Login Required' : 'Account Sync'}
                </span>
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
          )}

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
                Institutional Affiliation
              </label>
              <input
                id="sub-affil"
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
              Keywords (comma-separated)
            </label>
            <input
              id="sub-keywords"
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
              placeholder="e.g. Constitutional Morality, Judicial Review, Federalism"
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>

          <div>
            <label htmlFor="sub-file" className="block text-xs font-medium text-[#0B192C] mb-1.5">
              Upload Manuscript File (PDF, DOC, or DOCX — max 15MB)
            </label>
            <div className="border border-dashed border-[#B89242] bg-[#FAF8F3] p-4 flex items-center gap-3">
              <FileUp size={18} className="text-[#9C7932] shrink-0" />
              <input
                id="sub-file"
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="text-xs text-[#333D4B] w-full"
              />
            </div>
          </div>

          <div>
            <label htmlFor="sub-body" className="block text-xs font-medium text-[#0B192C] mb-1">
              Full Article / Manuscript Text (Optional — displayed cleanly on published paper page &amp; formatted journal PDF)
            </label>
            <textarea
              id="sub-body"
              rows={6}
              value={bodyText}
              onChange={(e) => setBodyText(e.target.value)}
              placeholder="Paste the full text for web reading alongside your uploaded PDF/DOCX..."
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmitPaper(false)}
              className="px-6 py-3 text-sm font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Submit Manuscript for Review'}
            </button>
            {user && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmitPaper(true)}
                className="px-6 py-3 text-sm font-medium border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] disabled:opacity-60 cursor-pointer"
              >
                Save as Draft
              </button>
            )}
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
            Manuscript Submission Portal · {BRAND.fullName}
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#0B192C] mt-1">
            Submit Your Research Paper or Legal Blog
          </h1>
          <p className="text-sm text-[#333D4B] mt-2 max-w-3xl">
            <strong>Free Website Publication (₹0)</strong> requires{' '}
            <strong>no login or registration</strong> — just fill in your details and upload your
            manuscript below. Sign in or create an account with email and password for optional Paid
            External Platform Visibility (₹399 / 7 platforms).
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
    files: 'My Files',
    notes: 'My Notes',
    team: 'Team Members',
    submissions: 'My Manuscripts',
    new: 'New Submission & Writing Guide',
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
    { id: 'files', label: 'My Files', icon: <FolderOpen size={15} />, count: wsFiles.length },
    { id: 'notes', label: 'My Notes', icon: <NotebookPen size={15} />, count: wsNotes.length },
    { id: 'team', label: 'Team Members', icon: <Users size={15} />, count: wsMembers.length },
  ];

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
      count: submissions.length,
    },
    { id: 'new', label: 'New Submission', icon: <Plus size={15} /> },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: <Bell size={15} />,
      count: notifications.length,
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
              <WorkspaceOverview
                displayName={workspaceDisplayName}
                folders={wsFolders}
                files={wsFiles}
                notes={wsNotes}
                members={wsMembers}
                submissionsCount={submissions.length}
                loading={wsLoading}
                syncError={wsSyncError}
                onNavigateSection={selectSection}
              />
            ) : (
              renderFirebaseRequiredNotice('Workspace Overview')
            ))}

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
                loading={wsLoading}
                syncError={wsSyncError}
                onToast={showNotice}
              />
            ) : (
              renderFirebaseRequiredNotice('Team Members')
            ))}

          {/* TAB: MY SUBMISSIONS (Preserved Intact) */}
          {tab === 'submissions' && (
            <div className="space-y-4">
              {loading ? (
                <div className="bg-white border border-[#E5DFD3] p-8 text-sm text-[#5B6676]">
                  Loading your manuscripts...
                </div>
              ) : submissions.length === 0 ? (
                <div className="bg-white border border-[#E5DFD3] p-12 text-center space-y-4">
                  <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
                    No Manuscripts Submitted Yet
                  </h2>
                  <p className="text-sm text-[#5B6676] max-w-md mx-auto">
                    Submit your original research paper, legal article, or daily legal blog to receive a
                    tracking ID and enter editorial review. Website publication is free.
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
                submissions.map((sub) => {
                  const status = sub.status as SubmissionStatus;
                  const tier = (sub.publication_tier || 'free_website') as PublicationTier;
                  const payStatus = sub.payment_status || 'not_applicable';
                  return (
                    <div
                      key={sub.id}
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

                      {sub.author_bio && (
                        <p className="text-xs text-[#5B6676]">
                          <strong className="text-[#0B192C]">Author Bio:</strong> {sub.author_bio}
                        </p>
                      )}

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
                              setRevAbstract(sub.abstract);
                              setRevNotes('');
                              setRevFile(null);
                            }}
                            className="px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
                          >
                            {status === 'draft' ? 'Complete & Submit Draft' : 'Upload Revised Manuscript'}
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
                })
              )}
            </div>
          )}

          {/* TAB: NEW SUBMISSION + WRITING GUIDE */}
          {tab === 'new' && renderSubmissionForm()}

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
              {notifications.length === 0 ? (
                <div className="p-8 text-sm text-[#5B6676]">No editorial notifications yet.</div>
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className="p-5 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#5B6676] tabular-nums">
                      <span>{n.created_at}</span>
                      <span>{n.delivery_status === 'sent' ? 'Email Sent' : 'Recorded in Inbox'}</span>
                    </div>
                    <div className="font-semibold text-sm text-[#0B192C]">{n.subject}</div>
                    <p className="text-xs text-[#333D4B]">{n.body_preview}</p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* REVISION UPLOAD MODAL */}
      {revisingSub && (
        <div
          className="fixed inset-0 z-50 bg-[#07111F]/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Upload Revised Manuscript"
        >
          <form
            onSubmit={handleRevisionSubmit}
            className="bg-white border border-[#C8A45D] max-w-xl w-full p-6 sm:p-8 space-y-4"
          >
            <h3 className="font-serif text-2xl font-semibold text-[#0B192C]">
              Revise &amp; Resubmit — {revisingSub.tracking_id}
            </h3>
            <div>
              <label htmlFor="rev-abs" className="block text-xs font-medium text-[#0B192C] mb-1">
                Updated Abstract
              </label>
              <textarea
                id="rev-abs"
                rows={4}
                value={revAbstract}
                onChange={(e) => setRevAbstract(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3]"
              />
            </div>
            <div>
              <label htmlFor="rev-notes" className="block text-xs font-medium text-[#0B192C] mb-1">
                Response to Editorial Feedback / Revision Notes
              </label>
              <textarea
                id="rev-notes"
                rows={3}
                value={revNotes}
                onChange={(e) => setRevNotes(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3]"
              />
            </div>
            <div>
              <label htmlFor="rev-file" className="block text-xs font-medium text-[#0B192C] mb-1">
                Upload Revised File (PDF, DOC, DOCX)
              </label>
              <input
                id="rev-file"
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={(e) => setRevFile(e.target.files?.[0] || null)}
                className="text-xs w-full"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setRevisingSub(null)}
                className="px-4 py-2 text-xs border border-[#D8D0C1] text-[#333D4B] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={revSaving}
                className="px-5 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
              >
                {revSaving ? 'Uploading...' : 'Resubmit Manuscript'}
              </button>
            </div>
          </form>
        </div>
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
              paymentNote={`JNLR ${payingSub.tracking_id}`}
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
