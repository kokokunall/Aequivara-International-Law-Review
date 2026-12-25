import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  Eye,
  History,
  HelpCircle,
  Lock,
  RefreshCw,
  Search,
  XCircle,
} from 'lucide-react';
import {
  EDITORIAL_BOARD_POSITIONS,
  EDITORIAL_PERMISSION_LABELS,
  EDITORIAL_POSITION_DEFAULT_ROLE,
  type EditorialBoardPosition,
  type EditorialPermission,
} from '../../lib/constants';
import { apiRequest } from '../../lib/api';
import { useApp } from '../../context/AppContext';
import {
  decideFounderEditorApplicationViaFirestore,
  fetchApplicationInternalNotes,
  fetchApplicationReviewHistory,
  fetchFounderEditorApplicationsViaFirestore,
} from '../../lib/editorialService';
import type { FirestoreEditorApplication } from '../../lib/editorialTypes';
import {
  EDITOR_APPLICATION_STATUS_LABELS,
  getEditorialStatusBadgeClasses,
  normalizeEditorialBoardPosition,
} from '../../lib/editorialUtils';
import { DocumentPreviewModal } from '../DocumentPreviewModal';
import { StructuredCvPreview } from '../editorial/StructuredCvPreview';
import {
  DashboardModal,
  FirebaseDependencyBanner,
  WorkspaceSkeleton,
} from '../dashboard/DashboardModal';
import { FounderEditorialBoardManager } from './FounderEditorialBoardManager';
import {
  formatFounderApiError,
  formatTimestamp,
  type ConfidentialInternalNote,
  type EditorApplicationRecord,
  type ReviewHistoryRecord,
} from './founderTypes';

function mapFirestoreApplicationToRecord(
  app: FirestoreEditorApplication
): EditorApplicationRecord {
  return {
    id: app.id,
    applicationId: app.applicationId,
    applicantUid: app.applicantUid,
    applicantName: app.applicantName,
    email: app.email,
    phone: app.phone,
    location: app.location,
    qualification: app.qualification,
    qualifications: app.qualifications,
    designation: app.designation,
    institution: app.institution,
    specialization: app.specialization,
    researchInterests: app.researchInterests,
    experience: app.experience,
    publishedPapers: app.publishedPapers,
    publications: app.publications,
    achievements: app.achievements,
    orcid: app.orcid,
    linkedin: app.linkedin,
    googleScholar: app.googleScholar,
    appliedPosition: app.appliedPosition,
    photoUrl: app.photoUrl,
    publicProfileConsent: app.publicProfileConsent,
    photoConsent: app.photoConsent,
    biography: app.biography,
    cvPath: app.cvPath,
    cvFileName: app.cvFileName,
    cvDownloadURL: app.cvDownloadURL,
    motivation: app.motivation,
    status: app.status,
    applicantNote: app.applicantNote,
    additionalInfoResponse: app.additionalInfoResponse,
    assignedRole: app.assignedRole,
    assignedPermissions: app.assignedPermissions,
    submittedAt: app.submittedAt,
    updatedAt: app.updatedAt,
    decisionAt: app.decisionAt,
  };
}

function getCvFormatBadge(fileName?: string): string {
  const ext = (fileName || '').split('.').pop()?.trim().toUpperCase();
  return ext && ['PDF', 'DOC', 'DOCX'].includes(ext) ? ext : 'CV FILE';
}

interface FounderEditorApplicationsPanelProps {
  onToast: (type: 'success' | 'error', text: string) => void;
  onUpdated?: () => void;
}

const ALL_EDITORIAL_PERMISSIONS: EditorialPermission[] = [
  'research_paper_editor',
  'legal_article_editor',
  'blog_editor',
  'reviewer',
  'managing_editor',
];

export function FounderEditorApplicationsPanel({
  onToast,
  onUpdated,
}: FounderEditorApplicationsPanelProps) {
  const { user } = useApp();
  const [applications, setApplications] = useState<EditorApplicationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isIamError, setIsIamError] = useState(false);

  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState<'applications' | 'board_profiles'>('applications');

  // Active Application Modal
  const [activeApp, setActiveApp] = useState<EditorApplicationRecord | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [reviewHistory, setReviewHistory] = useState<ReviewHistoryRecord[]>([]);
  const [internalNotes, setInternalNotes] = useState<ConfidentialInternalNote[]>([]);
  const [editorialDesignation, setEditorialDesignation] =
    useState<EditorialBoardPosition>('Editorial Board Member');
  const [assignedRole, setAssignedRole] = useState<'editor' | 'managing_editor' | 'reviewer'>(
    'editor'
  );
  const [assignedPermissions, setAssignedPermissions] = useState<EditorialPermission[]>([
    'research_paper_editor',
    'reviewer',
  ]);
  const [applicantNote, setApplicantNote] = useState('');
  const [internalComment, setInternalComment] = useState('');
  const [decisionBusy, setDecisionBusy] = useState(false);

  // Structured CV Modal & Uploaded CV Preview Modal
  const [previewCvApp, setPreviewCvApp] = useState<EditorApplicationRecord | null>(null);
  const [previewCv, setPreviewCv] = useState<{
    title: string;
    fileName: string;
    storagePath: string;
    downloadUrl?: string;
    subtitle?: string;
  } | null>(null);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ applications: EditorApplicationRecord[] }>(
        '/api/founder/admin/editor-applications'
      );
      setApplications(res.applications || []);
      setIsIamError(false);
    } catch (err) {
      const formatted = formatFounderApiError(err);
      if (formatted.isIamUnavailable && user?.isVerifiedFounder) {
        try {
          const fsApps = await fetchFounderEditorApplicationsViaFirestore();
          setApplications(fsApps.map(mapFirestoreApplicationToRecord));
          setIsIamError(false);
          setError('');
          return;
        } catch (fsErr) {
          setError(
            fsErr instanceof Error
              ? fsErr.message
              : 'Unable to load editor applications from Firestore.'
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
    void loadApplications();
  }, [loadApplications]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return applications.filter((app) => {
      if (statusFilter !== 'all' && app.status !== statusFilter) return false;
      if (!q) return true;
      return (
        app.applicationId.toLowerCase().includes(q) ||
        app.applicantName.toLowerCase().includes(q) ||
        app.email.toLowerCase().includes(q) ||
        app.institution.toLowerCase().includes(q) ||
        app.specialization.toLowerCase().includes(q) ||
        app.qualification.toLowerCase().includes(q)
      );
    });
  }, [applications, statusFilter, query]);

  const openApplicationModal = async (app: EditorApplicationRecord) => {
    setActiveApp(app);
    const normalizedDesignation = normalizeEditorialBoardPosition(
      app.appliedPosition || '',
      app.assignedRole
    );
    setEditorialDesignation(normalizedDesignation);
    setAssignedRole(
      app.assignedRole === 'managing_editor' || app.assignedRole === 'reviewer'
        ? app.assignedRole
        : EDITORIAL_POSITION_DEFAULT_ROLE[normalizedDesignation]
    );
    setAssignedPermissions(
      Array.isArray(app.assignedPermissions) && app.assignedPermissions.length > 0
        ? app.assignedPermissions
        : ['research_paper_editor', 'reviewer']
    );
    setApplicantNote(app.applicantNote || '');
    setInternalComment('');
    setReviewHistory([]);
    setInternalNotes([]);
    setDetailsLoading(true);
    try {
      const res = await apiRequest<{
        application: EditorApplicationRecord;
        reviewHistory: ReviewHistoryRecord[];
        internalNotes: ConfidentialInternalNote[];
      }>(`/api/founder/admin/editor-applications/${encodeURIComponent(app.id)}/details`);
      if (res.application) setActiveApp(res.application);
      setReviewHistory(res.reviewHistory || []);
      setInternalNotes(res.internalNotes || []);
    } catch (err) {
      const formatted = formatFounderApiError(err);
      if (formatted.isIamUnavailable && user?.isVerifiedFounder) {
        const [hist, notes] = await Promise.all([
          fetchApplicationReviewHistory(app.id).catch(() => []),
          fetchApplicationInternalNotes(app.id).catch(() => []),
        ]);
        setReviewHistory(hist);
        setInternalNotes(notes);
      }
    } finally {
      setDetailsLoading(false);
    }
  };

  const togglePermission = (perm: EditorialPermission) => {
    setAssignedPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleDecision = async (action: 'accept' | 'reject' | 'request_info' | 'comment') => {
    if (!activeApp) return;
    if (action === 'comment' && !internalComment.trim()) {
      onToast('error', 'Enter a confidential internal comment before saving.');
      return;
    }
    if (action === 'request_info' && !applicantNote.trim()) {
      onToast('error', 'Enter a clear message to the applicant specifying the information needed.');
      return;
    }

    setDecisionBusy(true);
    try {
      const res = await apiRequest<{
        message: string;
        status: string;
        publishedBoardProfile?: boolean;
        emailSent?: boolean;
        emailDeliveryStatus?: string;
      }>(
        `/api/founder/admin/editor-applications/${encodeURIComponent(activeApp.id)}/decide`,
        {
          method: 'POST',
          body: {
            action,
            assignedRole,
            assignedPermissions,
            editorialDesignation,
            applicantNote,
            internalComment,
          },
        }
      );
      const emailSuffix =
        res.emailSent === true
          ? ' Notification email sent.'
          : res.emailDeliveryStatus === 'queued_no_smtp'
            ? ' (Email notification not sent: SMTP is not configured.)'
            : '';
      const publishSuffix =
        action === 'accept'
          ? res.publishedBoardProfile
            ? ' Public Editorial Board profile published.'
            : ' Profile saved as draft (awaiting public profile consent).'
          : '';
      onToast('success', `${res.message}${publishSuffix}${emailSuffix}`);
      if (action === 'comment') {
        setInternalComment('');
        await openApplicationModal(activeApp);
      } else {
        setActiveApp(null);
      }
      await loadApplications();
      onUpdated?.();
    } catch (err) {
      const formatted = formatFounderApiError(err);
      if (formatted.isIamUnavailable && user?.isVerifiedFounder && user.firebaseUid) {
        try {
          const fsRes = await decideFounderEditorApplicationViaFirestore({
            applicationId: activeApp.id,
            action: action === 'comment' ? 'add_note' : action,
            assignedRole,
            assignedPermissions,
            editorialDesignation,
            applicantNote,
            internalNote: internalComment,
            actorUid: user.firebaseUid,
            actorEmail: user.email,
          });
          onToast(
            'success',
            fsRes.claimSyncPending
              ? fsRes.publishedBoardProfile
                ? `Application approved (${editorialDesignation}) and published to the public Editorial Board.`
                : `Application approved (${editorialDesignation}). Profile saved as draft awaiting public consent.`
              : `Application updated (${fsRes.status.replace(/_/g, ' ')}).`
          );
          if (action === 'comment') {
            setInternalComment('');
            await openApplicationModal(activeApp);
          } else {
            setActiveApp(null);
          }
          await loadApplications();
          onUpdated?.();
          return;
        } catch (fsErr) {
          onToast(
            'error',
            fsErr instanceof Error ? fsErr.message : 'Unable to process decision in Firestore.'
          );
          return;
        }
      }
      onToast('error', err instanceof Error ? err.message : 'Unable to process decision.');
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
              Editorial Board Recruitment &amp; Governance
            </p>
            <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
              Editor Applications ({filtered.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => void loadApplications()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer self-start"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-[#E5DFD3] pb-4">
          <button
            type="button"
            onClick={() => setViewMode('applications')}
            className={`px-4 py-2 text-xs font-semibold cursor-pointer ${
              viewMode === 'applications'
                ? 'bg-[#0B192C] text-[#FAF8F3]'
                : 'border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3]'
            }`}
          >
            Applications ({applications.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('board_profiles')}
            className={`px-4 py-2 text-xs font-semibold cursor-pointer ${
              viewMode === 'board_profiles'
                ? 'bg-[#0B192C] text-[#FAF8F3]'
                : 'border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3]'
            }`}
          >
            Public Editorial Board Profiles
          </button>
        </div>

        {viewMode === 'applications' && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-8 relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5B6676]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by Application ID, applicant name, email, institution, or specialization..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              />
            </div>
            <div className="md:col-span-4">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter application status"
                className="w-full px-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3]"
              >
                <option value="all">All Applications</option>
                <option value="pending">Pending Review</option>
                <option value="additional_info_required">Additional Info Requested</option>
                <option value="accepted">Accepted — Editorial Board</option>
                <option value="rejected">Not Selected (Retained)</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {viewMode === 'board_profiles' ? (
        <FounderEditorialBoardManager onToast={onToast} />
      ) : (
      <>
      {error && (
        <FirebaseDependencyBanner
          message={
            isIamError
              ? `${error} — Editor application governance queries Firestore and assigns Editorial custom claims through your dedicated Cloud Run service account.`
              : error
          }
        />
      )}

      {loading ? (
        <WorkspaceSkeleton rows={3} />
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#E5DFD3] p-8 text-center text-xs text-[#5B6676]">
          No editorial board applications match the current filter.
        </div>
      ) : (
        <div className="bg-white border border-[#E5DFD3] overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5DFD3] bg-[#FAF8F3] text-[10px] font-mono uppercase tracking-[0.14em] text-[#5B6676]">
                <th className="py-3 px-3.5">Application ID</th>
                <th className="py-3 px-3.5">Applicant Name</th>
                <th className="py-3 px-3.5">Applied Position</th>
                <th className="py-3 px-3.5">Email</th>
                <th className="py-3 px-3.5">Qualification</th>
                <th className="py-3 px-3.5">Institution</th>
                <th className="py-3 px-3.5">Specialization</th>
                <th className="py-3 px-3.5">Experience</th>
                <th className="py-3 px-3.5">CV</th>
                <th className="py-3 px-3.5">Submission Date</th>
                <th className="py-3 px-3.5">Application Status</th>
                <th className="py-3 px-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE2]">
              {filtered.map((app) => (
                <tr key={app.id} className="hover:bg-[#FAF8F3]/60 align-top">
                  <td className="py-3 px-3.5 font-mono text-[11px] font-semibold text-[#9C7932] whitespace-nowrap">
                    {app.applicationId}
                  </td>
                  <td className="py-3 px-3.5">
                    <div className="font-semibold text-[#0B192C]">{app.applicantName}</div>
                    <div className="text-[11px] text-[#5B6676]">{app.designation}</div>
                  </td>
                  <td className="py-3 px-3.5 font-medium text-[#0B192C] whitespace-nowrap">
                    {app.appliedPosition || 'Editorial Board Member'}
                  </td>
                  <td className="py-3 px-3.5 text-[#333D4B] whitespace-nowrap">{app.email}</td>
                  <td className="py-3 px-3.5 text-[#333D4B]">{app.qualification}</td>
                  <td className="py-3 px-3.5 text-[#333D4B]">{app.institution}</td>
                  <td className="py-3 px-3.5 text-[#333D4B] max-w-[160px]">{app.specialization}</td>
                  <td className="py-3 px-3.5 text-[#5B6676] max-w-[180px]">
                    <span className="line-clamp-2">
                      {Array.isArray(app.experience)
                        ? app.experience
                            .map((e) => [e.position, e.organization].filter(Boolean).join(' @ '))
                            .filter(Boolean)
                            .join('; ') || '—'
                        : app.experience || '—'}
                    </span>
                  </td>
                  <td className="py-3 px-3.5 whitespace-nowrap">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setPreviewCvApp(app)}
                        className="inline-flex items-center gap-1 px-2 py-1 border border-[#0B192C] text-[#0B192C] text-[11px] font-medium hover:bg-[#FAF8F3] cursor-pointer"
                      >
                        <Eye size={11} />
                        <span>View CV</span>
                      </button>
                      {(app.cvPath || app.cvDownloadURL) && (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewCv({
                              title: `${app.applicantName} — Uploaded CV`,
                              fileName: app.cvFileName || `${app.applicationId}.pdf`,
                              storagePath: app.cvPath || '',
                              downloadUrl: app.cvDownloadURL,
                              subtitle: `${app.applicationId} · ${app.institution}`,
                            })
                          }
                          aria-label={`Preview uploaded CV for ${app.applicantName}`}
                          className="inline-flex items-center gap-1 px-2 py-1 border border-[#9C7932] text-[#0B192C] bg-[#FAF8F3] text-[11px] font-medium hover:bg-[#F2EDE2] cursor-pointer"
                        >
                          <span>{getCvFormatBadge(app.cvFileName)}</span>
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-3.5 font-mono text-[11px] text-[#5B6676] tabular-nums whitespace-nowrap">
                    {formatTimestamp(app.submittedAt)}
                  </td>
                  <td className="py-3 px-3.5 whitespace-nowrap">
                    <span
                      className={`inline-block px-2 py-0.5 text-[10px] font-semibold uppercase ${getEditorialStatusBadgeClasses(
                        app.status
                      )}`}
                    >
                      {EDITOR_APPLICATION_STATUS_LABELS[app.status] || app.status}
                    </span>
                  </td>
                  <td className="py-3 px-3.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => void openApplicationModal(app)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
                    >
                      <ClipboardList size={12} />
                      <span>Evaluate</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      </>
      )}

      {/* Evaluation & Onboarding Decision Modal */}
      <DashboardModal
        open={Boolean(activeApp)}
        title={activeApp?.applicantName || 'Editorial Application'}
        subtitle={activeApp ? `${activeApp.applicationId} · ${activeApp.email}` : ''}
        onClose={() => setActiveApp(null)}
        busy={decisionBusy}
        maxWidthClass="max-w-3xl"
      >
        {activeApp && (
          <div className="space-y-4 text-xs">
            <StructuredCvPreview application={activeApp} />

            {activeApp.additionalInfoResponse && (
              <div className="p-3 bg-white border border-[#C8A45D] text-[#0B192C]">
                <strong className="block text-[10px] font-mono uppercase text-[#9C7932] mb-0.5">
                  Applicant Additional Information Response
                </strong>
                {activeApp.additionalInfoResponse}
              </div>
            )}

            {(activeApp.cvPath || activeApp.cvDownloadURL) && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setPreviewCv({
                      title: `${activeApp.applicantName} — Uploaded CV`,
                      fileName: activeApp.cvFileName || `${activeApp.applicationId}.pdf`,
                      storagePath: activeApp.cvPath || '',
                      downloadUrl: activeApp.cvDownloadURL,
                      subtitle: `${activeApp.applicationId} · ${activeApp.institution}`,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0B192C] text-[#FAF8F3] font-semibold cursor-pointer"
                >
                  <Eye size={12} />
                  <span>
                    Preview Uploaded CV ({activeApp.cvFileName || getCvFormatBadge(activeApp.cvFileName)})
                  </span>
                </button>
                {activeApp.cvDownloadURL && (
                  <a
                    href={activeApp.cvDownloadURL}
                    target="_blank"
                    rel="noopener noreferrer"
                    download={activeApp.cvFileName || `${activeApp.applicationId}.pdf`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#D8D0C1] text-[#0B192C] font-semibold"
                  >
                    <Download size={12} />
                    <span>Download CV</span>
                  </a>
                )}
              </div>
            )}

            {/* Editorial Onboarding Role & Permissions (Strictly non-founder) */}
            <div className="border border-[#E5DFD3] p-4 space-y-3 bg-white">
              <div className="font-semibold text-[#0B192C]">
                Editorial Appointment Role &amp; Permissions (Applied upon Acceptance)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#0B192C] mb-1">
                    Public Editorial Board Designation
                  </label>
                  <select
                    value={editorialDesignation}
                    onChange={(e) => {
                      const next = e.target.value as EditorialBoardPosition;
                      setEditorialDesignation(next);
                      setAssignedRole(EDITORIAL_POSITION_DEFAULT_ROLE[next]);
                    }}
                    className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                  >
                    {EDITORIAL_BOARD_POSITIONS.map((pos) => (
                      <option key={pos} value={pos}>
                        {pos}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#0B192C] mb-1">
                    Assigned Editorial Role (Access Level)
                  </label>
                  <select
                    value={assignedRole}
                    onChange={(e) =>
                      setAssignedRole(
                        e.target.value as 'editor' | 'managing_editor' | 'reviewer'
                      )
                    }
                    className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                  >
                    <option value="editor">Section / Associate Editor (editor)</option>
                    <option value="managing_editor">Managing Editor (managing_editor)</option>
                    <option value="reviewer">Peer Reviewer (reviewer)</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <span className="block font-medium text-[#0B192C] mb-1">
                    Editorial Permissions
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {ALL_EDITORIAL_PERMISSIONS.map((perm) => (
                      <label
                        key={perm}
                        className="inline-flex items-center gap-1.5 px-2 py-1 border border-[#D8D0C1] bg-[#FAF8F3] cursor-pointer text-[11px]"
                      >
                        <input
                          type="checkbox"
                          checked={assignedPermissions.includes(perm)}
                          onChange={() => togglePermission(perm)}
                          className="accent-[#0B192C]"
                        />
                        <span>{EDITORIAL_PERMISSION_LABELS[perm]}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#0B192C] mb-1">
                  Message to Applicant (Visible to Applicant)
                </label>
                <textarea
                  rows={3}
                  value={applicantNote}
                  onChange={(e) => setApplicantNote(e.target.value)}
                  placeholder="Welcome note, decision rationale, or requested additional details..."
                  className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                />
              </div>
              <div>
                <label className="flex items-center gap-1.5 font-semibold text-[#0B192C] mb-1">
                  <Lock size={12} className="text-[#9C7932]" />
                  <span>Confidential Internal Comments (Founder Only)</span>
                </label>
                <textarea
                  rows={3}
                  value={internalComment}
                  onChange={(e) => setInternalComment(e.target.value)}
                  placeholder="Private Founder screening comments invisible to the applicant..."
                  className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={decisionBusy}
                onClick={() => void handleDecision('accept')}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#065F46] text-white font-semibold hover:bg-[#047857] cursor-pointer"
              >
                <CheckCircle2 size={13} />
                <span>Accept &amp; Grant Editorial Access</span>
              </button>
              <button
                type="button"
                disabled={decisionBusy}
                onClick={() => void handleDecision('request_info')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#B45309] text-[#B45309] font-semibold hover:bg-[#FFFBEB] cursor-pointer"
              >
                <HelpCircle size={13} />
                <span>Request Additional Info</span>
              </button>
              <button
                type="button"
                disabled={decisionBusy}
                onClick={() => void handleDecision('reject')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#991B1B] text-[#991B1B] font-semibold hover:bg-[#FEF2F2] cursor-pointer"
              >
                <XCircle size={13} />
                <span>Reject (Retain Record)</span>
              </button>
              <button
                type="button"
                disabled={decisionBusy || !internalComment.trim()}
                onClick={() => void handleDecision('comment')}
                className="px-3.5 py-2 border border-[#D8D0C1] text-[#0B192C] font-semibold hover:bg-[#FAF8F3] disabled:opacity-50 cursor-pointer"
              >
                Save Confidential Comment Only
              </button>
            </div>

            {detailsLoading ? (
              <p className="text-xs text-[#5B6676]">Loading internal comments &amp; history...</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[#E5DFD3]">
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 font-semibold text-[#0B192C]">
                    <Lock size={12} className="text-[#9C7932]" />
                    <span>Confidential Internal Comments ({internalNotes.length})</span>
                  </div>
                  {internalNotes.length === 0 ? (
                    <p className="text-[11px] text-[#5B6676] bg-[#FAF8F3] border border-[#E5DFD3] p-3">
                      No confidential comments recorded yet.
                    </p>
                  ) : (
                    <div className="max-h-36 overflow-y-auto space-y-1.5 bg-[#FAF8F3] border border-[#E5DFD3] p-3">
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
                    <span>Application History ({reviewHistory.length})</span>
                  </div>
                  {reviewHistory.length === 0 ? (
                    <p className="text-[11px] text-[#5B6676] bg-[#FAF8F3] border border-[#E5DFD3] p-3">
                      No decision history entries yet.
                    </p>
                  ) : (
                    <div className="max-h-36 overflow-y-auto space-y-1.5 bg-[#FAF8F3] border border-[#E5DFD3] p-3">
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

      {/* Structured CV Quick Preview Modal */}
      <DashboardModal
        open={Boolean(previewCvApp)}
        title={previewCvApp?.applicantName || 'Curriculum Vitae'}
        subtitle={
          previewCvApp ? `${previewCvApp.applicationId} · ${previewCvApp.institution}` : ''
        }
        onClose={() => setPreviewCvApp(null)}
        maxWidthClass="max-w-3xl"
      >
        {previewCvApp && <StructuredCvPreview application={previewCvApp} />}
      </DashboardModal>

      {previewCv && (
        <DocumentPreviewModal
          open={Boolean(previewCv)}
          title={previewCv.title}
          fileName={previewCv.fileName}
          storagePath={previewCv.storagePath}
          downloadUrl={previewCv.downloadUrl}
          subtitle={previewCv.subtitle}
          onClose={() => setPreviewCv(null)}
        />
      )}
    </div>
  );
}
