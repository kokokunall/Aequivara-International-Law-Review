import React, { useCallback, useEffect, useState } from 'react';
import { Download, LogOut, RefreshCw, Send, User } from 'lucide-react';
import {
  BRAND,
  CONTENT_TYPE_LABELS,
  EDITORIAL_PERMISSION_LABELS,
  SUBMISSION_STATUS_LABELS,
  type ContentType,
  type EditorialPermission,
  type SubmissionStatus,
} from '../lib/constants';
import { apiRequest, downloadProtectedFile } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';
import { useApp } from '../context/AppContext';
import { ProfileSettingsPanel } from '../components/ProfileSettingsPanel';
import { JurisNovaMonogram } from '../components/BrandMark';

export function EditorDashboard() {
  const { user, navigate, logout, showNotice } = useApp();
  const [tab, setTab] = useState<'queue' | 'profile'>('queue');
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<any>(null);
  const [status, setStatus] = useState<SubmissionStatus>('editor_recommended');
  const [recommendation, setRecommendation] = useState('Recommend Acceptance');
  const [comments, setComments] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    applySeoMetadata({
      title: 'Editor & Reviewer Dashboard',
      description: `Private editorial review workspace for ${BRAND.fullName} (${BRAND.abbreviation}).`,
      path: '/dashboard/editor',
    });
  }, []);

  const isPermitted =
    user && ['founder', 'managing_editor', 'editor', 'reviewer'].includes(user.role);

  const loadQueue = useCallback(async () => {
    if (!isPermitted) return;
    setLoading(true);
    try {
      const res = await apiRequest<{ submissions: any[] }>('/api/editor/submissions');
      setSubmissions(res.submissions);
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to load assigned work.');
    } finally {
      setLoading(false);
    }
  }, [isPermitted, showNotice]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  if (!isPermitted) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white border border-[#E5DFD3] p-8 space-y-4">
          <h1 className="font-serif text-3xl font-semibold text-[#0B192C]">
            Editorial Access Restricted
          </h1>
          <p className="text-sm text-[#5B6676]">
            This dashboard is strictly reserved for Founder-approved Editors and Peer Reviewers of{' '}
            {BRAND.fullName}.
          </p>
          <button
            type="button"
            onClick={() => navigate('/auth')}
            className="px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
          >
            Sign In
          </button>
        </div>
      </div>
    );
  }

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/editor/submissions/${selected.id}/review`,
        {
          method: 'POST',
          body: { status, recommendation, comments },
        }
      );
      showNotice('success', res.message);
      setSelected(null);
      setComments('');
      await loadQueue();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to submit review.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="bg-[#0B192C] text-[#FAF8F3] border border-[#C8A45D]/40 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-20 bg-[#06101D] border border-[#C8A45D]/50 flex items-center justify-center shrink-0 overflow-hidden">
            {user.photoFileId ? (
              <img
                src={`/api/files/${user.photoFileId}`}
                alt={user.fullName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <JurisNovaMonogram size={28} variant="navy" />
            )}
          </div>
          <div>
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#C8A45D]">
              Editorial Review Workspace · {user.role.replace('_', ' ')}
            </p>
            <h1 className="font-serif text-3xl font-semibold mt-1">{user.fullName}</h1>
            <p className="text-xs text-[#CBD5E1] mt-1">
              Assigned Permissions:{' '}
              {user.permissions.length > 0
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
            onClick={() => setTab('profile')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#C8A45D] text-[#0B192C] cursor-pointer"
          >
            <User size={13} />
            <span>Edit Bio &amp; Photo</span>
          </button>
          <button
            type="button"
            onClick={loadQueue}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs border border-white/30 text-[#FAF8F3] hover:bg-white/10 cursor-pointer"
          >
            <RefreshCw size={13} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={logout}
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
            Assigned Review Queue ({submissions.length})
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

      {(!user.bio || !user.photoFileId) && tab === 'queue' && (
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
          description="Your editorial biography, institutional affiliation, and portrait photograph represent your role at JurisNova Law Review."
          publicVisibilityNote="Because you hold an active Editorial Board or Reviewer appointment, saving your biography and photograph automatically displays them publicly on the Editorial Board page and Homepage."
        />
      ) : (
        <>
          <div className="p-4 bg-white border border-[#E5DFD3] text-xs text-[#333D4B]">
            <strong>Editorial Governance Notice:</strong> You may review assigned submissions, record
            comments, request revisions, and forward recommendations to Founder &amp; Publisher{' '}
            {BRAND.founder}. Final publication approval rests exclusively with the Founder.
          </div>

          {loading ? (
            <div className="bg-white border border-[#E5DFD3] p-8 text-sm text-[#5B6676]">
              Loading assigned editorial queue...
            </div>
          ) : submissions.length === 0 ? (
            <div className="bg-white border border-[#E5DFD3] p-10 text-center text-sm text-[#5B6676]">
              No manuscripts are currently assigned to your editorial role.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-4">
            {submissions.map((sub) => (
              <div
                key={sub.id}
                className={`bg-white border p-5 space-y-3 ${
                  selected?.id === sub.id ? 'border-[#0B192C]' : 'border-[#E5DFD3]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#5B6676] tabular-nums">
                  <span>
                    {sub.tracking_id} · {CONTENT_TYPE_LABELS[sub.content_type as ContentType]} ·{' '}
                    {sub.category}
                  </span>
                  <span className="font-semibold text-[#0B192C]">
                    {SUBMISSION_STATUS_LABELS[sub.status as SubmissionStatus] || sub.status}
                  </span>
                </div>
                <h2 className="font-serif text-xl font-semibold text-[#0B192C]">{sub.title}</h2>
                <p className="text-xs text-[#5B6676]">Author: {sub.author_name}</p>
                <p className="text-sm text-[#333D4B] line-clamp-3">{sub.abstract}</p>
                <div className="flex flex-wrap gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(sub);
                      setComments(
                        user.role === 'reviewer'
                          ? sub.reviewer_comments || ''
                          : sub.editor_comments || ''
                      );
                      setRecommendation(sub.editor_recommendation || 'Recommend Acceptance');
                    }}
                    className="px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
                  >
                    Review &amp; Recommend
                  </button>
                  {sub.file_id && (
                    <button
                      type="button"
                      onClick={() =>
                        downloadProtectedFile(sub.file_id, sub.file_name || `${sub.tracking_id}.pdf`).catch(
                          (e) => showNotice('error', e.message)
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs border border-[#D8D0C1] text-[#0B192C] cursor-pointer"
                    >
                      <Download size={13} />
                      <span>Download Manuscript</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E5DFD3] p-6 space-y-5">
            {selected ? (
              <form onSubmit={handleSubmitReview} className="space-y-4">
                <div className="border-b border-[#E5DFD3] pb-3">
                  <div className="text-xs font-mono text-[#9C7932]">{selected.tracking_id}</div>
                  <h3 className="font-serif text-2xl font-semibold text-[#0B192C]">
                    {selected.title}
                  </h3>
                </div>

                <div>
                  <label htmlFor="ed-status" className="block text-xs font-medium text-[#0B192C] mb-1">
                    Editorial Workflow Action
                  </label>
                  <select
                    id="ed-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as SubmissionStatus)}
                    className="w-full px-3 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3]"
                  >
                    <option value="under_review">Mark Under Review</option>
                    <option value="revision_required">Request Revision from Author</option>
                    <option value="editor_recommended">Forward to Founder for Final Approval</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="ed-rec" className="block text-xs font-medium text-[#0B192C] mb-1">
                    Editorial Recommendation
                  </label>
                  <select
                    id="ed-rec"
                    value={recommendation}
                    onChange={(e) => setRecommendation(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3]"
                  >
                    <option value="Recommend Acceptance">Recommend Acceptance</option>
                    <option value="Accept with Minor Revisions">Accept with Minor Revisions</option>
                    <option value="Major Revisions Required">Major Revisions Required</option>
                    <option value="Recommend Rejection">Recommend Rejection</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="ed-comments" className="block text-xs font-medium text-[#0B192C] mb-1">
                    Editorial / Double-Blind Peer Review Comments *
                  </label>
                  <textarea
                    id="ed-comments"
                    required
                    rows={5}
                    value={comments}
                    onChange={(e) => setComments(e.target.value)}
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
            ) : (
              <p className="text-sm text-[#5B6676] py-8 text-center">
                Select a manuscript from your queue to inspect details and submit an editorial
                recommendation.
              </p>
            )}
          </div>
        </div>
          )}
        </>
      )}
    </div>
  );
}
