import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  FileText,
  History,
  Lock,
  Plus,
  RefreshCw,
  Search,
  UserPlus,
} from 'lucide-react';
import {
  CONTENT_TYPE_LABELS,
  LEGAL_CATEGORIES,
  SUBMISSION_STATUS_LABELS,
  type ContentType,
} from '../../lib/constants';
import { apiRequest } from '../../lib/api';
import { useApp } from '../../context/AppContext';
import {
  fetchFounderEditorsViaFirestore,
  fetchFounderManuscriptsViaFirestore,
  fetchFounderTeamMembersViaFirestore,
  fetchManuscriptInternalNotes,
  fetchManuscriptReviewHistory,
  updateFounderManuscriptViaFirestore,
} from '../../lib/editorialService';
import type { FirestoreManuscript } from '../../lib/editorialTypes';
import {
  countManuscriptMetrics,
  getEditorialStatusBadgeClasses,
} from '../../lib/editorialUtils';
import { publishManuscriptAtomically } from '../../lib/publicationService';
import type { PublicationResult } from '../../lib/publicationUtils';
import type { PaperSummary } from '../../lib/api';
import { PublicationCertificateModal } from '../BrandMark';
import { DocumentPreviewModal } from '../DocumentPreviewModal';
import { FormattedManuscriptRenderer } from '../editorial/FormattedManuscriptRenderer';
import { PublicationConfirmationModal } from '../editorial/PublicationConfirmationModal';
import {
  DashboardModal,
  FirebaseDependencyBanner,
  WorkspaceSkeleton,
} from '../dashboard/DashboardModal';
import {
  formatFounderApiError,
  formatTimestamp,
  type ActiveEditorOption,
  type ConfidentialInternalNote,
  type ManuscriptRecord,
  type ReviewHistoryRecord,
  type TeamMemberRecord,
} from './founderTypes';

function mapFirestoreToFounderRecord(ms: FirestoreManuscript): ManuscriptRecord {
  return {
    id: ms.id,
    manuscriptId: ms.manuscriptId,
    trackingId: ms.trackingId || ms.manuscriptId || ms.id,
    title: ms.title,
    authorUid: ms.authorUid,
    authorName: ms.authorName,
    authorEmail: ms.authorEmail,
    institution: ms.institution,
    keywords: ms.keywords,
    coAuthors: ms.coAuthors,
    category: ms.category,
    contentType: ms.contentType,
    abstract: ms.abstract,
    manuscriptContent: ms.manuscriptContent,
    wordCount: ms.wordCount,
    characterCount: ms.characterCount,
    bodyText: ms.bodyText || ms.manuscriptContent,
    documentPath: ms.documentPath,
    documentName: ms.documentName,
    documentMimeType: ms.documentMimeType,
    documentDownloadURL: ms.documentDownloadURL,
    declarationAccepted: ms.declarationAccepted,
    declarationOfOriginality: ms.declarationOfOriginality,
    status: ms.status as ManuscriptRecord['status'],
    assignedEditorUid: ms.assignedEditorUid || '',
    assignedEditorName: ms.assignedEditorName || '',
    authorFeedback: ms.authorFeedback,
    editorRecommendation: ms.editorRecommendation,
    articleId: ms.articleId,
    articleNumber: ms.articleNumber,
    publicationYear: ms.publicationYear,
    volumeNumber: ms.volumeNumber,
    issueNumber: ms.issueNumber,
    canonicalUrl: ms.canonicalUrl,
    certificateId: ms.certificateId,
    reviewNotes: '',
    history: [],
    submittedAt: ms.submittedAt || '',
    createdAt: ms.submittedAt || ms.updatedAt || '',
    updatedAt: ms.updatedAt || ms.submittedAt || '',
    decisionAt: ms.decisionAt ?? null,
  };
}

interface FounderManuscriptsPanelProps {
  onToast: (type: 'success' | 'error', text: string) => void;
  onUpdated?: () => void;
}

export function FounderManuscriptsPanel({ onToast, onUpdated }: FounderManuscriptsPanelProps) {
  const { user, navigate } = useApp();
  const [manuscripts, setManuscripts] = useState<ManuscriptRecord[]>([]);
  const [editors, setEditors] = useState<ActiveEditorOption[]>([]);
  const [team, setTeam] = useState<TeamMemberRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isIamError, setIsIamError] = useState(false);

  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');

  // Create Manuscript Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newAuthorName, setNewAuthorName] = useState('');
  const [newAuthorEmail, setNewAuthorEmail] = useState('');
  const [newInstitution, setNewInstitution] = useState('');
  const [newKeywords, setNewKeywords] = useState('');
  const [newCategory, setNewCategory] = useState<string>(LEGAL_CATEGORIES[0]);
  const [newContentType, setNewContentType] = useState<ContentType>('research_paper');
  const [newAbstract, setNewAbstract] = useState('');
  const [newBody, setNewBody] = useState('');
  const [creating, setCreating] = useState(false);

  // Review & Decision Modal
  const [activeMs, setActiveMs] = useState<ManuscriptRecord | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [reviewHistory, setReviewHistory] = useState<ReviewHistoryRecord[]>([]);
  const [internalNotes, setInternalNotes] = useState<ConfidentialInternalNote[]>([]);
  const [selectedEditorUid, setSelectedEditorUid] = useState('');
  const [authorFeedback, setAuthorFeedback] = useState('');
  const [internalNote, setInternalNote] = useState('');
  const [featureOnPublish, setFeatureOnPublish] = useState(false);
  const [decisionBusy, setDecisionBusy] = useState(false);

  // Document Preview Modal (legacy attachments) & Text Reader Modal
  const [previewDoc, setPreviewDoc] = useState<{
    title: string;
    fileName: string;
    storagePath: string;
    downloadUrl?: string;
    subtitle?: string;
  } | null>(null);
  const [previewTextMs, setPreviewTextMs] = useState<ManuscriptRecord | null>(null);
  const [publishedConfirmation, setPublishedConfirmation] = useState<{
    result: PublicationResult;
    paperSummary: PaperSummary;
  } | null>(null);
  const [certificatePaper, setCertificatePaper] = useState<PaperSummary | null>(null);

  const loadManuscripts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [msRes, editorsRes, teamRes] = await Promise.all([
        apiRequest<{ manuscripts: ManuscriptRecord[] }>('/api/founder/admin/manuscripts'),
        apiRequest<{ editors: ActiveEditorOption[] }>('/api/founder/admin/editors').catch(() => ({
          editors: [],
        })),
        apiRequest<{ members: TeamMemberRecord[] }>('/api/founder/admin/team').catch(() => ({
          members: [],
        })),
      ]);
      setManuscripts(msRes.manuscripts || []);
      setEditors(editorsRes.editors || []);
      setTeam(teamRes.members || []);
      setIsIamError(false);
    } catch (err) {
      const formatted = formatFounderApiError(err);
      if (formatted.isIamUnavailable && user?.isVerifiedFounder) {
        try {
          const [fsItems, fsEditors, fsTeam] = await Promise.all([
            fetchFounderManuscriptsViaFirestore(),
            fetchFounderEditorsViaFirestore().catch(() => []),
            fetchFounderTeamMembersViaFirestore().catch(() => []),
          ]);
          setManuscripts(fsItems.map(mapFirestoreToFounderRecord));
          setEditors(
            fsEditors.map((ed) => ({
              id: ed.uid,
              uid: ed.uid,
              name: ed.name,
              email: ed.email,
              designation: ed.designation,
              specialization: ed.specialization,
              role: ed.role,
              status: ed.status,
              joinedAt: ed.joinedAt,
            }))
          );
          setTeam(fsTeam);
          setIsIamError(false);
          setError('');
          return;
        } catch (fsErr) {
          setError(
            fsErr instanceof Error
              ? fsErr.message
              : 'Unable to load manuscripts from Firestore.'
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
    void loadManuscripts();
  }, [loadManuscripts]);

  const editorAssignOptions = useMemo(() => {
    const map = new Map<string, { uid: string; name: string; role: string; email: string }>();
    for (const ed of editors) {
      map.set(ed.uid, {
        uid: ed.uid,
        name: ed.name,
        role: ed.role,
        email: ed.email,
      });
    }
    for (const m of team) {
      if (m.status === 'active' && !map.has(m.id)) {
        map.set(m.id, {
          uid: m.id,
          name: m.name,
          role: m.role,
          email: m.email,
        });
      }
    }
    return Array.from(map.values());
  }, [editors, team]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return manuscripts.filter((m) => {
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (!q) return true;
      const msId = (m.manuscriptId || m.trackingId || m.id || '').toLowerCase();
      return (
        m.title.toLowerCase().includes(q) ||
        m.authorName.toLowerCase().includes(q) ||
        m.authorEmail.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        msId.includes(q)
      );
    });
  }, [manuscripts, statusFilter, query]);

  const openReviewModal = async (ms: ManuscriptRecord) => {
    setActiveMs(ms);
    setSelectedEditorUid(ms.assignedEditorUid || '');
    setAuthorFeedback(ms.authorFeedback || '');
    setInternalNote('');
    setFeatureOnPublish(false);
    setReviewHistory([]);
    setInternalNotes([]);
    setDetailsLoading(true);
    try {
      const res = await apiRequest<{
        manuscript: ManuscriptRecord;
        reviewHistory: ReviewHistoryRecord[];
        internalNotes: ConfidentialInternalNote[];
      }>(`/api/founder/admin/manuscripts/${encodeURIComponent(ms.id)}/details`);
      if (res.manuscript) setActiveMs(res.manuscript);
      setReviewHistory(res.reviewHistory || []);
      setInternalNotes(res.internalNotes || []);
    } catch (err) {
      const formatted = formatFounderApiError(err);
      if (formatted.isIamUnavailable && user?.isVerifiedFounder) {
        const [hist, notes] = await Promise.all([
          fetchManuscriptReviewHistory(ms.id).catch(() => []),
          fetchManuscriptInternalNotes(ms.id).catch(() => []),
        ]);
        setReviewHistory(hist);
        setInternalNotes(notes);
      }
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleCreateManuscript = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await apiRequest<{ trackingId: string; message: string }>(
        '/api/founder/admin/manuscripts',
        {
          method: 'POST',
          body: {
            title: newTitle,
            authorName: newAuthorName,
            authorEmail: newAuthorEmail,
            institution: newInstitution,
            keywords: newKeywords,
            category: newCategory,
            contentType: newContentType,
            abstract: newAbstract,
            bodyText: newBody,
          },
        }
      );
      onToast('success', `${res.message} (${res.trackingId})`);
      setCreateOpen(false);
      setNewTitle('');
      setNewAuthorName('');
      setNewAuthorEmail('');
      setNewInstitution('');
      setNewKeywords('');
      setNewAbstract('');
      setNewBody('');
      await loadManuscripts();
      onUpdated?.();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to create manuscript.');
    } finally {
      setCreating(false);
    }
  };

  const handleDecision = async (
    action:
      | 'review'
      | 'assign_editor'
      | 'request_revision'
      | 'accept'
      | 'reject'
      | 'publish'
      | 'unpublish'
      | 'add_note'
  ) => {
    if (!activeMs) return;
    if (action === 'assign_editor' && !selectedEditorUid) {
      onToast('error', 'Select an active editor from the roster first.');
      return;
    }
    if (action === 'add_note' && !internalNote.trim()) {
      onToast('error', 'Enter a confidential internal note before saving.');
      return;
    }

    setDecisionBusy(true);
    const chosenEditor = editorAssignOptions.find((ed) => ed.uid === selectedEditorUid);

    // Atomic Publication Path: guarantees sequential AILR-YYYY-NNN + immutable certificate
    if (action === 'publish') {
      try {
        let pubResult: PublicationResult;
        if (user?.isVerifiedFounder && user.firebaseUid) {
          pubResult = await publishManuscriptAtomically({
            manuscriptId: activeMs.id,
            actorUid: user.firebaseUid,
            actorEmail: user.email,
            authorFeedback,
            internalNote,
            assignedEditorUid: chosenEditor?.uid || activeMs.assignedEditorUid || '',
            assignedEditorName: chosenEditor?.name || activeMs.assignedEditorName || '',
          });
        } else {
          const res = await apiRequest<{
            message: string;
            status: string;
            publication?: PublicationResult;
          }>(`/api/founder/admin/manuscripts/${encodeURIComponent(activeMs.id)}`, {
            method: 'PATCH',
            body: {
              action,
              assignedEditorUid: chosenEditor?.uid || activeMs.assignedEditorUid || '',
              assignedEditorName: chosenEditor?.name || activeMs.assignedEditorName || '',
              authorFeedback,
              internalNote,
              featured: featureOnPublish,
            },
          });
          if (!res.publication) {
            throw new Error('Publication succeeded without returning an official Article ID.');
          }
          pubResult = res.publication;
        }

        const paperSummary: PaperSummary = {
          id: 0,
          tracking_id: pubResult.articleId,
          article_id: pubResult.articleId,
          article_number: pubResult.articleNumber,
          publication_year: pubResult.publicationYear,
          canonical_url: pubResult.canonicalUrl,
          certificate_id: pubResult.certificateId,
          publication_status: 'published',
          slug: pubResult.articleId.toLowerCase(),
          author_name: activeMs.authorName,
          author_affiliation: activeMs.institution || '',
          co_authors: activeMs.coAuthors
            ? activeMs.coAuthors
                .split(',')
                .map((c) => c.trim())
                .filter(Boolean)
            : [],
          content_type: activeMs.contentType,
          category: activeMs.category,
          title: activeMs.title,
          abstract: activeMs.abstract,
          keywords: activeMs.keywords || '',
          file_id: null,
          file_name: activeMs.documentName || '',
          document_download_url: activeMs.documentDownloadURL || '',
          source: 'firestore',
          issue_id: 1,
          published_at: pubResult.publishedAt,
          volume: pubResult.volumeNumber,
          issue_number: pubResult.issueNumber,
        };

        setActiveMs(null);
        setPublishedConfirmation({ result: pubResult, paperSummary });
        onToast('success', `Officially published as ${pubResult.articleId}.`);
        await loadManuscripts();
        onUpdated?.();
      } catch (err) {
        onToast(
          'error',
          err instanceof Error
            ? err.message
            : 'Publication failed. No Article ID or confirmation was issued.'
        );
      } finally {
        setDecisionBusy(false);
      }
      return;
    }

    try {
      const res = await apiRequest<{ message: string; status: string }>(
        `/api/founder/admin/manuscripts/${encodeURIComponent(activeMs.id)}`,
        {
          method: 'PATCH',
          body: {
            action,
            assignedEditorUid: chosenEditor?.uid || activeMs.assignedEditorUid || '',
            assignedEditorName: chosenEditor?.name || activeMs.assignedEditorName || '',
            authorFeedback,
            internalNote,
            featured: featureOnPublish,
          },
        }
      );
      onToast('success', res.message);
      if (action === 'add_note' || action === 'assign_editor') {
        setInternalNote('');
        await openReviewModal({ ...activeMs, status: res.status as ManuscriptRecord['status'] });
      } else {
        setActiveMs(null);
      }
      await loadManuscripts();
      onUpdated?.();
    } catch (err) {
      const formatted = formatFounderApiError(err);
      if (formatted.isIamUnavailable && user?.isVerifiedFounder && user.firebaseUid) {
        try {
          const fsRes = await updateFounderManuscriptViaFirestore({
            manuscriptId: activeMs.id,
            title: activeMs.title,
            action,
            assignedEditorUid: chosenEditor?.uid || activeMs.assignedEditorUid || '',
            assignedEditorName: chosenEditor?.name || activeMs.assignedEditorName || '',
            authorFeedback,
            internalNote,
            actorUid: user.firebaseUid,
            actorEmail: user.email,
          });
          onToast('success', `Manuscript updated (${fsRes.status.replace(/_/g, ' ')}).`);
          if (action === 'add_note' || action === 'assign_editor') {
            setInternalNote('');
            await openReviewModal({
              ...activeMs,
              status: fsRes.status as ManuscriptRecord['status'],
            });
          } else {
            setActiveMs(null);
          }
          await loadManuscripts();
          onUpdated?.();
          return;
        } catch (fsErr) {
          onToast(
            'error',
            fsErr instanceof Error ? fsErr.message : 'Unable to update manuscript in Firestore.'
          );
          return;
        }
      }
      onToast('error', err instanceof Error ? err.message : 'Unable to update manuscript.');
    } finally {
      setDecisionBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E5DFD3] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#9C7932]">
              Editorial Submission Pipeline
            </p>
            <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
              Manuscript Management ({filtered.length})
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void loadManuscripts()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
            >
              <Plus size={13} />
              <span>Log Manuscript</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-8 relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5B6676]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search manuscripts by ID, title, author, email, or category..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
          <div className="md:col-span-4">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter manuscript status"
              className="w-full px-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3]"
            >
              <option value="all">All Statuses</option>
              <option value="pending_review">Pending Review</option>
              <option value="submitted">Submitted (Legacy)</option>
              <option value="under_review">Under Review</option>
              <option value="revision_required">Revision Required</option>
              <option value="editor_recommended">Forwarded by Editor</option>
              <option value="accepted">Accepted</option>
              <option value="published">Published</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
        </div>
      </div>

      {error && (
        <FirebaseDependencyBanner
          message={
            isIamError
              ? `${error} — Manuscript governance queries Firestore through your dedicated Cloud Run service account.`
              : error
          }
        />
      )}

      {loading ? (
        <WorkspaceSkeleton rows={3} />
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#E5DFD3] p-8 text-center text-xs text-[#5B6676]">
          No manuscripts found in this view. Use &ldquo;Log Manuscript&rdquo; or await new author
          submissions.
        </div>
      ) : (
        <div className="bg-white border border-[#E5DFD3] overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5DFD3] bg-[#FAF8F3] text-[10px] font-mono uppercase tracking-[0.14em] text-[#5B6676]">
                <th className="py-3 px-4">Manuscript ID</th>
                <th className="py-3 px-4">Title</th>
                <th className="py-3 px-4">Author</th>
                <th className="py-3 px-4">Submission Date</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Current Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE2]">
              {filtered.map((ms) => {
                const msCode = ms.articleId || ms.manuscriptId || ms.trackingId || ms.id;
                const statusLabel =
                  SUBMISSION_STATUS_LABELS[ms.status as keyof typeof SUBMISSION_STATUS_LABELS] ||
                  ms.status;
                return (
                  <tr key={ms.id} className="hover:bg-[#FAF8F3]/60 align-top">
                    <td className="py-3.5 px-4 font-mono text-[11px] font-semibold text-[#9C7932] whitespace-nowrap">
                      <div>{msCode}</div>
                      {ms.articleId && ms.volumeNumber && ms.issueNumber && (
                        <div className="text-[10px] font-normal text-[#5B6676] mt-0.5">
                          Vol. {ms.volumeNumber}, Issue {ms.issueNumber}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 max-w-xs">
                      <div className="font-serif text-sm font-semibold text-[#0B192C] line-clamp-2">
                        {ms.title}
                      </div>
                      <div className="text-[11px] text-[#5B6676] mt-0.5 tabular-nums">
                        {CONTENT_TYPE_LABELS[ms.contentType] || ms.contentType}
                        {typeof ms.wordCount === 'number' && ms.wordCount > 0
                          ? ` · ${ms.wordCount.toLocaleString()} words`
                          : ''}
                        {ms.assignedEditorName ? ` · Editor: ${ms.assignedEditorName}` : ''}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-[#0B192C]">{ms.authorName}</div>
                      <div className="text-[11px] text-[#5B6676]">{ms.authorEmail}</div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11px] text-[#5B6676] tabular-nums whitespace-nowrap">
                      {formatTimestamp(ms.submittedAt || ms.createdAt)}
                    </td>
                    <td className="py-3.5 px-4 text-[#333D4B] whitespace-nowrap">{ms.category}</td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 text-[10px] font-semibold uppercase ${getEditorialStatusBadgeClasses(
                          ms.status
                        )}`}
                      >
                        {statusLabel}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {(ms.manuscriptContent || ms.bodyText) && (
                          <button
                            type="button"
                            onClick={() => setPreviewTextMs(ms)}
                            aria-label={`Read manuscript text for ${ms.title}`}
                            className="p-2 border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
                          >
                            <Eye size={13} />
                          </button>
                        )}
                        {(ms.documentPath || ms.documentDownloadURL) && (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewDoc({
                                title: ms.title,
                                fileName: ms.documentName || `${msCode}.pdf`,
                                storagePath: ms.documentPath || '',
                                downloadUrl: ms.documentDownloadURL,
                                subtitle: `${msCode} · ${ms.authorName}`,
                              })
                            }
                            aria-label={`Preview uploaded document for ${ms.title}`}
                            title={ms.documentName || 'Preview uploaded document'}
                            className="p-2 border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
                          >
                            <FileText size={13} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void openReviewModal(ms)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
                        >
                          <ClipboardList size={12} />
                          <span>Review</span>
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

      {/* Create Manuscript Modal */}
      <DashboardModal
        open={createOpen}
        title="Log New Manuscript"
        subtitle="Editorial Repository"
        onClose={() => setCreateOpen(false)}
        busy={creating}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleCreateManuscript} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-[#0B192C] mb-1">Manuscript Title *</label>
            <input
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0B192C] mb-1">Author Name *</label>
              <input
                required
                value={newAuthorName}
                onChange={(e) => setNewAuthorName(e.target.value)}
                className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0B192C] mb-1">Author Email *</label>
              <input
                type="email"
                required
                value={newAuthorEmail}
                onChange={(e) => setNewAuthorEmail(e.target.value)}
                className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0B192C] mb-1">Institution</label>
              <input
                value={newInstitution}
                onChange={(e) => setNewInstitution(e.target.value)}
                className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0B192C] mb-1">Keywords</label>
              <input
                value={newKeywords}
                onChange={(e) => setNewKeywords(e.target.value)}
                className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0B192C] mb-1">Contribution Type</label>
              <select
                value={newContentType}
                onChange={(e) => setNewContentType(e.target.value as ContentType)}
                className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
              >
                <option value="research_paper">Research Paper</option>
                <option value="legal_article">Legal Article</option>
                <option value="legal_blog">Legal Blog</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#0B192C] mb-1">Legal Category</label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
              >
                {LEGAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[#0B192C] mb-1">Abstract *</label>
            <textarea
              required
              rows={3}
              value={newAbstract}
              onChange={(e) => setNewAbstract(e.target.value)}
              className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#0B192C] mb-1">Full Text (Optional)</label>
            <textarea
              rows={4}
              value={newBody}
              onChange={(e) => setNewBody(e.target.value)}
              className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={creating}
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 border border-[#D8D0C1] text-[#333D4B] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="px-5 py-2 font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
            >
              {creating ? 'Saving...' : 'Create Manuscript Record'}
            </button>
          </div>
        </form>
      </DashboardModal>

      {/* Review & Editorial Decision Modal */}
      <DashboardModal
        open={Boolean(activeMs)}
        title={activeMs?.title || 'Manuscript Review'}
        subtitle={activeMs?.manuscriptId || activeMs?.trackingId || activeMs?.id}
        onClose={() => setActiveMs(null)}
        busy={decisionBusy}
        maxWidthClass="max-w-3xl"
      >
        {activeMs && (
          <div className="space-y-4 text-xs">
            <div className="bg-[#FAF8F3] border border-[#E5DFD3] p-4 space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <strong>Author:</strong> {activeMs.authorName} ({activeMs.authorEmail})
                </div>
                <div>
                  <strong>Institution:</strong> {activeMs.institution || '—'}
                </div>
                <div>
                  <strong>Category:</strong> {activeMs.category}
                </div>
                <div>
                  <strong>Status:</strong>{' '}
                  <span className="font-mono uppercase">{activeMs.status}</span>
                </div>
                <div>
                  <strong>Submitted:</strong>{' '}
                  {formatTimestamp(activeMs.submittedAt || activeMs.createdAt)}
                </div>
                <div>
                  <strong>Decision Date:</strong> {formatTimestamp(activeMs.decisionAt || null)}
                </div>
              </div>
              {activeMs.coAuthors && (
                <div>
                  <strong>Co-Authors:</strong> {activeMs.coAuthors}
                </div>
              )}
              {activeMs.keywords && (
                <div>
                  <strong>Keywords:</strong> {activeMs.keywords}
                </div>
              )}
              <div className="pt-1 border-t border-[#E5DFD3] text-[#333D4B] leading-relaxed">
                <strong className="text-[#0B192C]">Abstract:</strong> {activeMs.abstract}
              </div>

              {(activeMs.manuscriptContent || activeMs.bodyText) && (
                <div className="pt-3 border-t border-[#E5DFD3] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-[#0B192C] font-mono text-[11px] uppercase tracking-wider">
                      Full Manuscript Content (
                      {(
                        activeMs.wordCount ||
                        countManuscriptMetrics(activeMs.manuscriptContent || activeMs.bodyText || '')
                          .wordCount
                      ).toLocaleString()}{' '}
                      words)
                    </strong>
                    <button
                      type="button"
                      onClick={() => setPreviewTextMs(activeMs)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#0B192C] text-[#FAF8F3] text-[11px] font-semibold cursor-pointer"
                    >
                      <Eye size={12} />
                      <span>Open Full Reader</span>
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto bg-white border border-[#E5DFD3] p-5">
                    <FormattedManuscriptRenderer
                      content={activeMs.manuscriptContent || activeMs.bodyText || ''}
                    />
                  </div>
                </div>
              )}

              {(activeMs.documentPath || activeMs.documentDownloadURL) && (
                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewDoc({
                        title: activeMs.title,
                        fileName: activeMs.documentName || `${activeMs.manuscriptId || activeMs.id}.pdf`,
                        storagePath: activeMs.documentPath || '',
                        downloadUrl: activeMs.documentDownloadURL,
                        subtitle: `${activeMs.manuscriptId || activeMs.trackingId} · ${activeMs.authorName}`,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0B192C] text-[#FAF8F3] font-semibold cursor-pointer"
                  >
                    <Eye size={12} />
                    <span>Preview Uploaded Document ({activeMs.documentName || 'File'})</span>
                  </button>
                  {activeMs.documentDownloadURL && (
                    <a
                      href={activeMs.documentDownloadURL}
                      target="_blank"
                      rel="noopener noreferrer"
                      download={activeMs.documentName || activeMs.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#D8D0C1] text-[#0B192C] font-semibold"
                    >
                      <Download size={12} />
                      <span>Download Document</span>
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#0B192C] mb-1">
                  Assign Active Editor
                </label>
                <div className="flex gap-2">
                  <select
                    value={selectedEditorUid}
                    onChange={(e) => setSelectedEditorUid(e.target.value)}
                    className="flex-1 px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                  >
                    <option value="">-- Select Editor --</option>
                    {editorAssignOptions.map((ed) => (
                      <option key={ed.uid} value={ed.uid}>
                        {ed.name} ({ed.role.replace('_', ' ')})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={decisionBusy}
                    onClick={() => void handleDecision('assign_editor')}
                    className="inline-flex items-center gap-1 px-3 py-2 bg-[#FAF8F3] border border-[#0B192C] text-[#0B192C] font-semibold cursor-pointer"
                  >
                    <UserPlus size={12} />
                    <span>Assign</span>
                  </button>
                </div>
              </div>
              <div className="flex items-end pb-1.5">
                <label className="flex items-center gap-2 font-medium text-[#0B192C] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={featureOnPublish}
                    onChange={(e) => setFeatureOnPublish(e.target.checked)}
                    className="accent-[#0B192C]"
                  />
                  <span>Feature on homepage when published</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#0B192C] mb-1">
                  Author-Visible Feedback
                </label>
                <textarea
                  rows={3}
                  value={authorFeedback}
                  onChange={(e) => setAuthorFeedback(e.target.value)}
                  placeholder="Shared with the author in their dashboard & notifications..."
                  className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                />
              </div>
              <div>
                <label className="flex items-center gap-1.5 font-semibold text-[#0B192C] mb-1">
                  <Lock size={12} className="text-[#9C7932]" />
                  <span>Confidential Internal Notes (Invisible to Authors)</span>
                </label>
                <textarea
                  rows={3}
                  value={internalNote}
                  onChange={(e) => setInternalNote(e.target.value)}
                  placeholder="Private Founder/Editorial deliberation note stored in restricted subcollection..."
                  className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={decisionBusy}
                onClick={() => void handleDecision('review')}
                className="px-3.5 py-2 border border-[#0B192C] text-[#0B192C] font-semibold hover:bg-[#FAF8F3] cursor-pointer"
              >
                Mark Under Review
              </button>
              <button
                type="button"
                disabled={decisionBusy}
                onClick={() => void handleDecision('request_revision')}
                className="px-3.5 py-2 border border-[#B45309] text-[#B45309] font-semibold hover:bg-[#FFFBEB] cursor-pointer"
              >
                Request Revision
              </button>
              <button
                type="button"
                disabled={decisionBusy}
                onClick={() => void handleDecision('accept')}
                className="px-3.5 py-2 bg-[#132845] text-[#FAF8F3] font-semibold hover:bg-[#0B192C] cursor-pointer"
              >
                Accept Manuscript
              </button>
              <button
                type="button"
                disabled={decisionBusy}
                onClick={() => void handleDecision('publish')}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#C8A45D] text-[#0B192C] font-semibold hover:bg-[#D5B574] cursor-pointer"
              >
                <CheckCircle2 size={13} />
                <span>Approve &amp; Publish</span>
              </button>
              <button
                type="button"
                disabled={decisionBusy}
                onClick={() => void handleDecision('reject')}
                className="px-3.5 py-2 border border-[#991B1B] text-[#991B1B] font-semibold hover:bg-[#FEF2F2] cursor-pointer"
              >
                Reject
              </button>
              <button
                type="button"
                disabled={decisionBusy || !internalNote.trim()}
                onClick={() => void handleDecision('add_note')}
                className="px-3.5 py-2 border border-[#D8D0C1] text-[#0B192C] font-semibold hover:bg-[#FAF8F3] disabled:opacity-50 cursor-pointer"
              >
                Save Confidential Note Only
              </button>
            </div>

            {detailsLoading ? (
              <p className="text-xs text-[#5B6676]">Loading confidential notes and history...</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[#E5DFD3]">
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 font-semibold text-[#0B192C]">
                    <Lock size={12} className="text-[#9C7932]" />
                    <span>Confidential Internal Notes ({internalNotes.length})</span>
                  </div>
                  {internalNotes.length === 0 ? (
                    <p className="text-[11px] text-[#5B6676] bg-[#FAF8F3] border border-[#E5DFD3] p-3">
                      No confidential internal notes recorded yet.
                    </p>
                  ) : (
                    <div className="max-h-40 overflow-y-auto space-y-1.5 bg-[#FAF8F3] border border-[#E5DFD3] p-3">
                      {internalNotes.map((n) => (
                        <div key={n.id} className="border-b border-[#E5DFD3] pb-1.5 last:border-0">
                          <div className="flex justify-between gap-2 font-mono text-[10px] text-[#5B6676]">
                            <span>{n.actorEmail || n.actorRole}</span>
                            <span>{formatTimestamp(n.createdAt)}</span>
                          </div>
                          <p className="text-[#0B192C] mt-0.5">{n.note}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 font-semibold text-[#0B192C]">
                    <History size={12} className="text-[#9C7932]" />
                    <span>Decision History ({reviewHistory.length})</span>
                  </div>
                  {reviewHistory.length === 0 ? (
                    <p className="text-[11px] text-[#5B6676] bg-[#FAF8F3] border border-[#E5DFD3] p-3">
                      No decision history entries yet.
                    </p>
                  ) : (
                    <div className="max-h-40 overflow-y-auto space-y-1.5 bg-[#FAF8F3] border border-[#E5DFD3] p-3">
                      {reviewHistory.map((h) => (
                        <div key={h.id} className="border-b border-[#E5DFD3] pb-1.5 last:border-0">
                          <div className="flex justify-between gap-2 font-mono text-[10px] text-[#5B6676]">
                            <span className="uppercase font-semibold text-[#0B192C]">
                              {h.nextStatus.replace(/_/g, ' ')}
                            </span>
                            <span>{formatTimestamp(h.createdAt)}</span>
                          </div>
                          <div className="text-[#333D4B] mt-0.5">{h.summary}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </DashboardModal>

      {/* Full Manuscript Text Reader Modal */}
      <DashboardModal
        open={Boolean(previewTextMs)}
        title={previewTextMs?.title || 'Manuscript Reader'}
        subtitle={
          previewTextMs
            ? `${previewTextMs.manuscriptId || previewTextMs.trackingId} · ${previewTextMs.authorName}`
            : ''
        }
        onClose={() => setPreviewTextMs(null)}
        maxWidthClass="max-w-3xl"
      >
        {previewTextMs && (
          <div className="space-y-4">
            <div className="bg-[#FAF8F3] border border-[#E5DFD3] p-4 text-xs text-[#333D4B] space-y-1">
              <div>
                <strong>Author:</strong> {previewTextMs.authorName} ({previewTextMs.authorEmail})
              </div>
              <div>
                <strong>Institution:</strong> {previewTextMs.institution || '—'} ·{' '}
                <strong>Category:</strong> {previewTextMs.category}
              </div>
              <div>
                <strong>Abstract:</strong> {previewTextMs.abstract}
              </div>
            </div>
            <FormattedManuscriptRenderer
              content={previewTextMs.manuscriptContent || previewTextMs.bodyText || ''}
            />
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

      {publishedConfirmation && (
        <PublicationConfirmationModal
          result={publishedConfirmation.result}
          onClose={() => setPublishedConfirmation(null)}
          onViewArticle={(canonicalPath) => {
            setPublishedConfirmation(null);
            navigate(canonicalPath);
          }}
          onOpenCertificate={() => {
            setCertificatePaper(publishedConfirmation.paperSummary);
          }}
        />
      )}

      {certificatePaper && (
        <PublicationCertificateModal
          paper={certificatePaper}
          onClose={() => setCertificatePaper(null)}
        />
      )}
    </div>
  );
}
