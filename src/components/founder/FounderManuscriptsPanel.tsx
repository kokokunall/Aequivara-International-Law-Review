import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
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
import {
  DashboardModal,
  FirebaseDependencyBanner,
  WorkspaceSkeleton,
} from '../dashboard/DashboardModal';
import {
  formatFounderApiError,
  formatTimestamp,
  type ManuscriptRecord,
  type TeamMemberRecord,
} from './founderTypes';

interface FounderManuscriptsPanelProps {
  onToast: (type: 'success' | 'error', text: string) => void;
}

export function FounderManuscriptsPanel({ onToast }: FounderManuscriptsPanelProps) {
  const [manuscripts, setManuscripts] = useState<ManuscriptRecord[]>([]);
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
  const [newCategory, setNewCategory] = useState<string>(LEGAL_CATEGORIES[0]);
  const [newContentType, setNewContentType] = useState<ContentType>('research_paper');
  const [newAbstract, setNewAbstract] = useState('');
  const [newBody, setNewBody] = useState('');
  const [creating, setCreating] = useState(false);

  // Review & Decision Modal
  const [activeMs, setActiveMs] = useState<ManuscriptRecord | null>(null);
  const [assignedEditor, setAssignedEditor] = useState('');
  const [reviewNotes, setReviewNotes] = useState('');
  const [featureOnPublish, setFeatureOnPublish] = useState(false);
  const [decisionBusy, setDecisionBusy] = useState(false);

  const loadManuscripts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [msRes, teamRes] = await Promise.all([
        apiRequest<{ manuscripts: ManuscriptRecord[] }>('/api/founder/admin/manuscripts'),
        apiRequest<{ members: TeamMemberRecord[] }>('/api/founder/admin/team').catch(() => ({
          members: [],
        })),
      ]);
      setManuscripts(msRes.manuscripts || []);
      setTeam(teamRes.members || []);
      setIsIamError(false);
    } catch (err) {
      const formatted = formatFounderApiError(err);
      setError(formatted.message);
      setIsIamError(formatted.isIamUnavailable);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadManuscripts();
  }, [loadManuscripts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return manuscripts.filter((m) => {
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.authorName.toLowerCase().includes(q) ||
        m.authorEmail.toLowerCase().includes(q) ||
        (m.trackingId || '').toLowerCase().includes(q)
      );
    });
  }, [manuscripts, statusFilter, query]);

  const openReviewModal = (ms: ManuscriptRecord) => {
    setActiveMs(ms);
    setAssignedEditor(ms.assignedEditorName || '');
    setReviewNotes(ms.reviewNotes || '');
    setFeatureOnPublish(false);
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
      setNewAbstract('');
      setNewBody('');
      await loadManuscripts();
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
  ) => {
    if (!activeMs) return;
    setDecisionBusy(true);
    const matchedEditor = team.find((t) => t.name === assignedEditor);
    try {
      const res = await apiRequest<{ message: string; status: string }>(
        `/api/founder/admin/manuscripts/${encodeURIComponent(activeMs.id)}`,
        {
          method: 'PATCH',
          body: {
            action,
            assignedEditorUid: matchedEditor?.id || activeMs.assignedEditorUid || '',
            assignedEditorName: assignedEditor,
            reviewNotes,
            featured: featureOnPublish,
          },
        }
      );
      onToast('success', res.message);
      setActiveMs(null);
      await loadManuscripts();
    } catch (err) {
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
              placeholder="Search manuscripts by title, author, email, or tracking ID..."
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
              <option value="submitted">Submitted</option>
              <option value="under_review">Under Review</option>
              <option value="revision_required">Revision Required</option>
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
          No manuscripts found in this view. Use &ldquo;Log Manuscript&rdquo; to record an editorial
          submission directly in Firestore.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((ms) => (
            <div
              key={ms.id}
              className="bg-white border border-[#E5DFD3] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                  <span className="text-[#9C7932] font-semibold">
                    {ms.trackingId || ms.id}
                  </span>
                  <span className="px-2 py-0.5 bg-[#0B192C] text-[#FAF8F3] uppercase">
                    {SUBMISSION_STATUS_LABELS[ms.status as keyof typeof SUBMISSION_STATUS_LABELS] ||
                      ms.status}
                  </span>
                  <span className="px-2 py-0.5 bg-[#FAF8F3] border border-[#E5DFD3] text-[#333D4B]">
                    {CONTENT_TYPE_LABELS[ms.contentType] || ms.contentType}
                  </span>
                  <span className="text-[#5B6676]">{ms.category}</span>
                </div>

                <h3 className="font-serif text-xl font-semibold text-[#0B192C]">{ms.title}</h3>

                <div className="text-xs text-[#333D4B]">
                  Author: <strong>{ms.authorName}</strong> ({ms.authorEmail})
                  {ms.assignedEditorName ? (
                    <>
                      {' '}
                      · Assigned Editor: <strong>{ms.assignedEditorName}</strong>
                    </>
                  ) : null}
                </div>

                <p className="text-xs text-[#5B6676] line-clamp-2">{ms.abstract}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openReviewModal(ms)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
                >
                  <ClipboardList size={13} />
                  <span>Review &amp; Decide</span>
                </button>
              </div>
            </div>
          ))}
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
        subtitle={activeMs?.trackingId || activeMs?.id}
        onClose={() => setActiveMs(null)}
        busy={decisionBusy}
        maxWidthClass="max-w-2xl"
      >
        {activeMs && (
          <div className="space-y-4 text-xs">
            <div className="bg-[#FAF8F3] border border-[#E5DFD3] p-4 space-y-1.5">
              <div>
                <strong>Author:</strong> {activeMs.authorName} ({activeMs.authorEmail})
              </div>
              <div>
                <strong>Category:</strong> {activeMs.category} · <strong>Status:</strong>{' '}
                <span className="font-mono uppercase">{activeMs.status}</span>
              </div>
              <div className="pt-1 text-[#333D4B] leading-relaxed">{activeMs.abstract}</div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#0B192C] mb-1">
                  Assign Editorial Member
                </label>
                <div className="flex gap-2">
                  <input
                    list="founder-editor-options"
                    value={assignedEditor}
                    onChange={(e) => setAssignedEditor(e.target.value)}
                    placeholder="Select or type editor name"
                    className="flex-1 px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                  />
                  <datalist id="founder-editor-options">
                    {team.map((m) => (
                      <option key={m.id} value={m.name} />
                    ))}
                  </datalist>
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

            <div>
              <label className="block font-semibold text-[#0B192C] mb-1">
                Editorial Decision &amp; Revision Notes
              </label>
              <textarea
                rows={3}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Notes recorded in manuscript history & audit log..."
                className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
              />
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={decisionBusy}
                onClick={() => void handleDecision('review')}
                className="px-3.5 py-2 border border-[#0B192C] text-[#0B192C] font-semibold hover:bg-[#FAF8F3] cursor-pointer"
              >
                Move to Review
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
            </div>

            {Array.isArray(activeMs.history) && activeMs.history.length > 0 && (
              <div className="pt-3 border-t border-[#E5DFD3] space-y-2">
                <div className="font-semibold text-[#0B192C]">Submission Decision History</div>
                <div className="max-h-36 overflow-y-auto space-y-1.5 bg-[#FAF8F3] border border-[#E5DFD3] p-3">
                  {activeMs.history.map((h, i) => (
                    <div key={i} className="flex justify-between gap-2 text-[11px]">
                      <span>{h.summary}</span>
                      <span className="font-mono text-[#5B6676] shrink-0">
                        {formatTimestamp(h.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </DashboardModal>
    </div>
  );
}
