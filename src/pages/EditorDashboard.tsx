import React, { useCallback, useEffect, useState } from 'react';
import {
  Download,
  Eye,
  FileText,
  History,
  Lock,
  LogOut,
  RefreshCw,
  Send,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  BRAND,
  CONTENT_TYPE_LABELS,
  EDITORIAL_PERMISSION_LABELS,
  SUBMISSION_STATUS_LABELS,
  type ContentType,
  type EditorialPermission,
  type SubmissionStatus,
} from '../lib/constants';
import { ApiError, apiRequest } from '../lib/api';
import { auth } from '../lib/firebase';
import {
  fetchManuscriptInternalNotes,
  fetchManuscriptReviewHistory,
  subscribeAssignedManuscripts,
} from '../lib/editorialService';
import type {
  ConfidentialInternalNote,
  FirestoreManuscript,
  ReviewHistoryRecord,
} from '../lib/editorialTypes';
import {
  formatEditorialTimestamp,
  getEditorialStatusBadgeClasses,
} from '../lib/editorialUtils';
import { applySeoMetadata } from '../lib/seo';
import { useApp } from '../context/AppContext';
import { ProfileSettingsPanel } from '../components/ProfileSettingsPanel';
import { AequivaraMonogram } from '../components/BrandMark';
import { DocumentPreviewModal } from '../components/DocumentPreviewModal';
import { DashboardModal } from '../components/dashboard/DashboardModal';
import { FormattedManuscriptRenderer } from '../components/editorial/FormattedManuscriptRenderer';

export function EditorDashboard() {
  const { user, authReady, navigate, logout, refreshFounderClaims, showNotice } = useApp();
  const firebaseUid = user?.firebaseUid || auth.currentUser?.uid || null;

  const [tab, setTab] = useState<'queue' | 'profile'>('queue');
  const [manuscripts, setManuscripts] = useState<FirestoreManuscript[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncError, setSyncError] = useState('');
  const [refreshingClaims, setRefreshingClaims] = useState(false);

  const [selected, setSelected] = useState<FirestoreManuscript | null>(null);
  const [reviewHistory, setReviewHistory] = useState<ReviewHistoryRecord[]>([]);
  const [internalNotes, setInternalNotes] = useState<ConfidentialInternalNote[]>([]);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const [recommendation, setRecommendation] = useState<
    'under_review' | 'revision_required' | 'editor_recommended'
  >('editor_recommended');
  const [authorFeedback, setAuthorFeedback] = useState('');
  const [internalNote, setInternalNote] = useState('');
  const [saving, setSaving] = useState(false);

  const [previewDoc, setPreviewDoc] = useState<{
    title: string;
    fileName: string;
    storagePath: string;
    downloadUrl?: string;
    subtitle?: string;
  } | null>(null);
  const [previewTextMs, setPreviewTextMs] = useState<FirestoreManuscript | null>(null);

  useEffect(() => {
    applySeoMetadata({
      title: 'Editor & Reviewer Dashboard',
      description: `Private editorial review workspace for ${BRAND.fullName} (${BRAND.abbreviation}).`,
      path: '/dashboard/editor',
      noIndex: true,
    });
  }, []);

  const isPermitted = Boolean(
    user && ['founder', 'managing_editor', 'editor', 'reviewer'].includes(user.role)
  );

  // Live subscription to manuscripts strictly assigned to this Editor UID
  useEffect(() => {
    if (!authReady || !isPermitted || !firebaseUid) {
      setManuscripts([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setSyncError('');
    const unsub = subscribeAssignedManuscripts(
      firebaseUid,
      (items) => {
        setManuscripts(items);
        setLoading(false);
        setSyncError('');
      },
      (msg) => {
        setSyncError(msg);
        setLoading(false);
      }
    );

    return () => unsub();
  }, [authReady, isPermitted, firebaseUid]);

  const loadAssignedApiQueue = useCallback(async () => {
    if (!isPermitted) return;
    setLoading(true);
    try {
      const res = await apiRequest<{ manuscripts: FirestoreManuscript[] }>(
        '/api/editorial/assigned-manuscripts'
      );
      if (Array.isArray(res.manuscripts)) {
        setManuscripts(res.manuscripts);
      }
      setSyncError('');
    } catch (err) {
      // In Option 1 preview where Admin SDK IAM is not granted to preview SA,
      // live Firestore client query continues handling assigned manuscripts.
      if (!(err instanceof ApiError && err.status === 503)) {
        setSyncError(err instanceof Error ? err.message : 'Unable to sync editorial queue.');
      }
    } finally {
      setLoading(false);
    }
  }, [isPermitted]);

  const handleSelectManuscript = useCallback(async (ms: FirestoreManuscript) => {
    setSelected(ms);
    setAuthorFeedback(ms.authorFeedback || '');
    setInternalNote('');
    setRecommendation(
      ms.status === 'under_review'
        ? 'under_review'
        : ms.status === 'revision_required'
          ? 'revision_required'
          : 'editor_recommended'
    );
    setDetailsLoading(true);
    try {
      const res = await apiRequest<{
        manuscript: FirestoreManuscript;
        reviewHistory: ReviewHistoryRecord[];
        internalNotes: ConfidentialInternalNote[];
      }>(`/api/editorial/manuscripts/${encodeURIComponent(ms.id)}/details`);
      setReviewHistory(res.reviewHistory || []);
      setInternalNotes(res.internalNotes || []);
    } catch {
      // Fallback to direct UID-scoped Firestore rules reads if preview Admin SDK is offline
      const [hist, notes] = await Promise.all([
        fetchManuscriptReviewHistory(ms.id).catch(() => []),
        fetchManuscriptInternalNotes(ms.id).catch(() => []),
      ]);
      setReviewHistory(hist);
      setInternalNotes(notes);
    } finally {
      setDetailsLoading(false);
    }
  }, []);

  const handleRefreshClaims = async () => {
    setRefreshingClaims(true);
    try {
      const updated = await refreshFounderClaims();
      if (updated && ['founder', 'managing_editor', 'editor', 'reviewer'].includes(updated.role)) {
        showNotice('success', `Editorial role active: ${updated.role.replace('_', ' ')}`);
      } else {
        showNotice(
          'error',
          'Your account does not hold an active Editorial Board custom claim yet.'
        );
      }
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to refresh permissions.');
    } finally {
      setRefreshingClaims(false);
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center text-sm text-[#5B6676]">
        Verifying editorial session...
      </div>
    );
  }

  if (!isPermitted) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white border border-[#E5DFD3] p-8 space-y-5">
          <Lock size={28} className="mx-auto text-[#9C7932]" />
          <h1 className="font-serif text-3xl font-semibold text-[#0B192C]">
            Editorial Access Restricted
          </h1>
          <p className="text-sm text-[#5B6676] leading-relaxed">
            This workspace is strictly reserved for Founder-approved Editors and Peer Reviewers of{' '}
            {BRAND.fullName}. If Founder &amp; Publisher {BRAND.founder} has recently accepted your
            application, click Refresh Permissions below to activate your editorial claim.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {user ? (
              <>
                <button
                  type="button"
                  disabled={refreshingClaims}
                  onClick={() => void handleRefreshClaims()}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
                >
                  <RefreshCw size={13} className={refreshingClaims ? 'animate-spin' : ''} />
                  <span>{refreshingClaims ? 'Checking...' : 'Refresh Editorial Permissions'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/apply-editor')}
                  className="px-5 py-2.5 text-xs font-semibold border border-[#0B192C] text-[#0B192C] cursor-pointer"
                >
                  Apply for Editorial Board
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/auth')}
                  className="px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/apply-editor')}
                  className="px-5 py-2.5 text-xs font-semibold border border-[#0B192C] text-[#0B192C] cursor-pointer"
                >
                  Apply for Editorial Board
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const res = await apiRequest<{ message: string; status: string }>(
        `/api/editorial/manuscripts/${encodeURIComponent(selected.id)}/review`,
        {
          method: 'POST',
          body: {
            recommendation,
            authorFeedback,
            internalNote,
          },
        }
      );
      showNotice('success', res.message);
      setInternalNote('');
      await handleSelectManuscript({ ...selected, status: res.status });
      await loadAssignedApiQueue();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to submit editorial review.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="bg-[#0B192C] text-[#FAF8F3] border border-[#C8A45D]/40 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-20 bg-[#06101D] border border-[#C8A45D]/50 flex items-center justify-center shrink-0 overflow-hidden">
            {user?.photoFileId ? (
              <img
                src={`/api/files/${user.photoFileId}`}
                alt={user.fullName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <AequivaraMonogram size={40} variant="navy" />
            )}
          </div>
          <div>
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#C8A45D]">
              Editorial Review Workspace · {user?.role.replace('_', ' ')}
            </p>
            <h1 className="font-serif text-3xl font-semibold mt-1">{user?.fullName}</h1>
            <p className="text-xs text-[#CBD5E1] mt-1">
              Assigned Permissions:{' '}
              {user && user.permissions.length > 0
                ? user.permissions
                    .map((p) => EDITORIAL_PERMISSION_LABELS[p as EditorialPermission] || p)
                    .join(' · ')
                : 'Assigned Manuscripts Only'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={refreshingClaims}
            onClick={() => void handleRefreshClaims()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs border border-[#C8A45D]/60 text-[#E8D9B5] hover:bg-white/10 cursor-pointer"
          >
            <ShieldCheck size={13} />
            <span>{refreshingClaims ? 'Refreshing...' : 'Refresh Permissions'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('profile')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#C8A45D] text-[#0B192C] cursor-pointer"
          >
            <User size={13} />
            <span>Edit Bio &amp; Photo</span>
          </button>
          <button
            type="button"
            onClick={() => void loadAssignedApiQueue()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs border border-white/30 text-[#FAF8F3] hover:bg-white/10 cursor-pointer"
          >
            <RefreshCw size={13} />
            <span>Refresh Queue</span>
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs border border-white/30 text-[#FAF8F3] hover:bg-white/10 cursor-pointer"
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5DFD3] pb-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('queue')}
            className={`px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'queue'
                ? 'bg-[#0B192C] text-[#FAF8F3]'
                : 'bg-white border border-[#E5DFD3] text-[#333D4B]'
            }`}
          >
            Assigned Review Queue ({manuscripts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'profile'
                ? 'bg-[#0B192C] text-[#FAF8F3]'
                : 'bg-white border border-[#E5DFD3] text-[#333D4B]'
            }`}
          >
            <User size={13} />
            <span>Profile, Bio &amp; Photograph</span>
          </button>
        </div>
        <button
          type="button"
          onClick={() => navigate('/editorial-board')}
          className="text-xs font-medium text-[#0B192C] underline underline-offset-4 hover:text-[#9C7932] cursor-pointer"
        >
          View Public Editorial Board →
        </button>
      </div>

      {(!user?.bio || !user?.photoFileId) && tab === 'queue' && (
        <div className="p-4 bg-[#FAF8F3] border border-[#C8A45D] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#0B192C]">
          <div>
            <strong>Complete Your Public Editorial Profile:</strong> Add your biography and portrait
            photograph so your profile appears automatically on the Editorial Board page and Homepage.
          </div>
          <button
            type="button"
            onClick={() => setTab('profile')}
            className="px-4 py-2 font-semibold bg-[#0B192C] text-[#FAF8F3] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Add Bio &amp; Photo
          </button>
        </div>
      )}

      {tab === 'profile' ? (
        <ProfileSettingsPanel
          heading="Editorial Board Biography & Portrait Photograph"
          description="Your editorial biography, institutional affiliation, and portrait photograph represent your role at Aequivara International Law Review."
          publicVisibilityNote="Because you hold an active Editorial Board or Reviewer appointment, saving your biography and photograph automatically displays them publicly on the Editorial Board page and Homepage."
        />
      ) : (
        <>
          <div className="p-4 bg-white border border-[#E5DFD3] text-xs text-[#333D4B]">
            <strong>Editorial Governance Notice:</strong> You only have access to manuscripts
            explicitly assigned to you by Founder &amp; Publisher {BRAND.founder}. You may review
            documents, record confidential internal comments, request author revisions, and forward
            recommendations. Final Accept, Reject, and Publish decisions rest exclusively with the
            Founder.
          </div>

          {syncError && (
            <div className="p-4 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
              {syncError}
            </div>
          )}

          {loading ? (
            <div className="bg-white border border-[#E5DFD3] p-8 text-sm text-[#5B6676]">
              Loading assigned editorial queue...
            </div>
          ) : manuscripts.length === 0 ? (
            <div className="bg-white border border-[#E5DFD3] p-10 text-center text-sm text-[#5B6676]">
              No manuscripts are currently assigned to your editorial account.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-7 space-y-4">
                {manuscripts.map((ms) => (
                  <div
                    key={ms.id}
                    className={`bg-white border p-5 space-y-3 ${
                      selected?.id === ms.id ? 'border-[#0B192C]' : 'border-[#E5DFD3]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#5B6676] tabular-nums">
                      <span>
                        {ms.manuscriptId} ·{' '}
                        {CONTENT_TYPE_LABELS[ms.contentType as ContentType] || ms.contentType} ·{' '}
                        {ms.category}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-semibold uppercase ${getEditorialStatusBadgeClasses(
                          ms.status
                        )}`}
                      >
                        {SUBMISSION_STATUS_LABELS[ms.status as SubmissionStatus] || ms.status}
                      </span>
                    </div>
                    <h2 className="font-serif text-xl font-semibold text-[#0B192C]">{ms.title}</h2>
                    <div className="text-xs text-[#5B6676] flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span>
                        Author: <strong>{ms.authorName}</strong>
                        {ms.institution ? ` · ${ms.institution}` : ''}
                      </span>
                      {ms.wordCount > 0 && (
                        <span className="font-mono text-[11px] text-[#0B192C] bg-[#FAF8F3] border border-[#E5DFD3] px-2 py-0.5 tabular-nums">
                          {ms.wordCount.toLocaleString()} words
                        </span>
                      )}
                    </div>
                    {ms.keywords && (
                      <div className="text-[11px] font-mono text-[#9C7932]">
                        Keywords: {ms.keywords}
                      </div>
                    )}
                    <p className="text-sm text-[#333D4B] line-clamp-3">{ms.abstract}</p>
                    <div className="flex flex-wrap gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => void handleSelectManuscript(ms)}
                        className="px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
                      >
                        Review &amp; Recommend
                      </button>
                      {(ms.manuscriptContent || ms.bodyText) && (
                        <button
                          type="button"
                          onClick={() => setPreviewTextMs(ms)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
                        >
                          <Eye size={13} />
                          <span>Read Manuscript</span>
                        </button>
                      )}
                      {(ms.documentPath || ms.documentDownloadURL) && (
                        <>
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
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
                          >
                            <FileText size={13} />
                            <span>Uploaded Document</span>
                          </button>
                          {ms.documentDownloadURL && (
                            <a
                              href={ms.documentDownloadURL}
                              target="_blank"
                              rel="noopener noreferrer"
                              download={ms.documentName || ms.manuscriptId}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3]"
                            >
                              <Download size={13} />
                              <span>Download</span>
                            </a>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="lg:col-span-5 bg-white border border-[#E5DFD3] p-6 space-y-5 lg:sticky lg:top-24">
                {selected ? (
                  <div className="space-y-5">
                    <div className="border-b border-[#E5DFD3] pb-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono text-[#9C7932]">{selected.manuscriptId}</span>
                        {selected.wordCount > 0 && (
                          <span className="text-[11px] font-mono text-[#5B6676] tabular-nums">
                            {selected.wordCount.toLocaleString()} words
                          </span>
                        )}
                      </div>
                      <h3 className="font-serif text-2xl font-semibold text-[#0B192C]">
                        {selected.title}
                      </h3>
                      <p className="text-xs text-[#5B6676]">
                        Submitted {formatEditorialTimestamp(selected.submittedAt)}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {(selected.manuscriptContent || selected.bodyText) && (
                          <button
                            type="button"
                            onClick={() => setPreviewTextMs(selected)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
                          >
                            <Eye size={13} />
                            <span>Read Full Manuscript</span>
                          </button>
                        )}
                        {(selected.documentPath || selected.documentDownloadURL) && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewDoc({
                                  title: selected.title,
                                  fileName: selected.documentName || `${selected.manuscriptId}.pdf`,
                                  storagePath: selected.documentPath || '',
                                  downloadUrl: selected.documentDownloadURL,
                                  subtitle: `${selected.manuscriptId} · ${selected.authorName}`,
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
                            >
                              <FileText size={13} />
                              <span>
                                Preview {selected.documentName ? `(${selected.documentName})` : 'Document'}
                              </span>
                            </button>
                            {selected.documentDownloadURL && (
                              <a
                                href={selected.documentDownloadURL}
                                target="_blank"
                                rel="noopener noreferrer"
                                download={selected.documentName || selected.manuscriptId}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3]"
                              >
                                <Download size={13} />
                                <span>Download</span>
                              </a>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    <form onSubmit={handleSubmitReview} className="space-y-4">
                      <div>
                        <label
                          htmlFor="ed-status"
                          className="block text-xs font-medium text-[#0B192C] mb-1"
                        >
                          Editorial Workflow Action
                        </label>
                        <select
                          id="ed-status"
                          value={recommendation}
                          onChange={(e) =>
                            setRecommendation(
                              e.target.value as
                                | 'under_review'
                                | 'revision_required'
                                | 'editor_recommended'
                            )
                          }
                          className="w-full px-3 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3]"
                        >
                          <option value="under_review">Mark Under Review</option>
                          <option value="revision_required">Request Revision from Author</option>
                          <option value="editor_recommended">
                            Recommend &amp; Forward to Founder
                          </option>
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="ed-author-feedback"
                          className="block text-xs font-medium text-[#0B192C] mb-1"
                        >
                          Author-Visible Review Comments{' '}
                          {recommendation === 'revision_required' ? '*' : '(Optional)'}
                        </label>
                        <textarea
                          id="ed-author-feedback"
                          required={recommendation === 'revision_required'}
                          rows={3}
                          placeholder="Visible to the author if revisions are requested..."
                          value={authorFeedback}
                          onChange={(e) => setAuthorFeedback(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="ed-internal-note"
                          className="block text-xs font-medium text-[#0B192C] mb-1"
                        >
                          Confidential Internal Note (Founder &amp; Editors Only)
                        </label>
                        <textarea
                          id="ed-internal-note"
                          rows={4}
                          placeholder="Confidential scholarly evaluation invisible to authors..."
                          value={internalNote}
                          onChange={(e) => setInternalNote(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3]"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={saving}
                        className="w-full py-3 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Send size={14} />
                        <span>{saving ? 'Submitting Review...' : 'Submit Editorial Review'}</span>
                      </button>
                    </form>

                    {detailsLoading ? (
                      <p className="text-xs text-[#5B6676]">Loading notes &amp; history...</p>
                    ) : (
                      <div className="space-y-4 pt-3 border-t border-[#E5DFD3] text-xs">
                        {internalNotes.length > 0 && (
                          <div className="space-y-2">
                            <div className="font-semibold text-[#0B192C]">
                              Confidential Internal Notes ({internalNotes.length})
                            </div>
                            <div className="max-h-36 overflow-y-auto space-y-1.5 bg-[#FAF8F3] border border-[#E5DFD3] p-3">
                              {internalNotes.map((n) => (
                                <div key={n.id} className="border-b border-[#E5DFD3] pb-1.5 last:border-0">
                                  <div className="flex justify-between gap-2 font-mono text-[10px] text-[#5B6676]">
                                    <span>{n.actorEmail || n.actorRole}</span>
                                    <span>{formatEditorialTimestamp(n.createdAt)}</span>
                                  </div>
                                  <p className="text-[#0B192C] mt-0.5">{n.note}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {reviewHistory.length > 0 && (
                          <div className="space-y-2">
                            <div className="flex items-center gap-1.5 font-semibold text-[#0B192C]">
                              <History size={13} className="text-[#9C7932]" />
                              <span>Decision History ({reviewHistory.length})</span>
                            </div>
                            <div className="max-h-36 overflow-y-auto space-y-1.5 bg-[#FAF8F3] border border-[#E5DFD3] p-3">
                              {reviewHistory.map((h) => (
                                <div key={h.id} className="flex justify-between gap-2 text-[11px]">
                                  <span>{h.summary}</span>
                                  <span className="font-mono text-[#5B6676] shrink-0">
                                    {formatEditorialTimestamp(h.createdAt)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-[#5B6676] py-8 text-center">
                    Select an assigned manuscript from your queue to inspect its document, view
                    confidential notes, and submit an editorial recommendation.
                  </p>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {previewTextMs && (
        <DashboardModal
          open={Boolean(previewTextMs)}
          title={previewTextMs.title}
          subtitle={`${previewTextMs.manuscriptId} · ${previewTextMs.authorName}${
            previewTextMs.wordCount ? ` · ${previewTextMs.wordCount.toLocaleString()} words` : ''
          }`}
          onClose={() => setPreviewTextMs(null)}
          maxWidthClass="max-w-4xl"
        >
          <div className="space-y-5 max-h-[75vh] overflow-y-auto pr-1">
            {previewTextMs.abstract && (
              <div className="p-4 bg-[#FAF8F3] border border-[#E5DFD3] text-xs text-[#333D4B] leading-relaxed">
                <span className="font-mono uppercase tracking-[0.12em] text-[#9C7932] block mb-1">
                  Abstract
                </span>
                {previewTextMs.abstract}
              </div>
            )}
            <FormattedManuscriptRenderer
              content={previewTextMs.manuscriptContent || previewTextMs.bodyText || ''}
            />
          </div>
        </DashboardModal>
      )}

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
    </div>
  );
}
