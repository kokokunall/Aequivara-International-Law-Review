import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  FileText,
  History,
  Lock,
  Save,
  Search,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import { BRAND } from '../lib/constants';
import { apiRequest } from '../lib/api';
import { auth } from '../lib/firebase';
import { buildFirebaseUserProfile, mapFirebaseAuthError } from '../lib/firebaseAuthErrors';
import {
  allocateEditorApplicationId,
  fetchApplicationReviewHistory,
  saveEditorApplicationDraft,
  submitApplicantAdditionalInfo,
  submitEditorApplication,
  subscribeApplicantApplications,
  uploadEditorCvFile,
} from '../lib/editorialService';
import type { FirestoreEditorApplication, ReviewHistoryRecord } from '../lib/editorialTypes';
import {
  EDITOR_APPLICATION_STATUS_LABELS,
  EDITOR_CV_ACCEPT,
  formatEditorialTimestamp,
  getEditorialStatusBadgeClasses,
  validateEditorCvFile,
} from '../lib/editorialUtils';
import { applySeoMetadata } from '../lib/seo';
import { useApp } from '../context/AppContext';
import { DocumentPreviewModal } from '../components/DocumentPreviewModal';
import { DashboardModal } from '../components/dashboard/DashboardModal';
import {
  createEmptyCvFormState,
  StructuredCvBuilder,
  type StructuredCvFormState,
} from '../components/editorial/StructuredCvBuilder';
import { StructuredCvPreview } from '../components/editorial/StructuredCvPreview';

export function ApplyEditorPage() {
  const { user, authReady, navigate, setSession, showNotice } = useApp();
  const firebaseUid = user?.firebaseUid || auth.currentUser?.uid || null;

  // Structured CV Builder + Uploaded CV Document state
  const [cvForm, setCvForm] = useState<StructuredCvFormState>(() => createEmptyCvFormState());
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [preallocatedAppId, setPreallocatedAppId] = useState<string | null>(null);
  const [uploadedCv, setUploadedCv] = useState<{
    storagePath: string;
    fileName: string;
    mimeType: string;
    downloadURL: string;
  } | null>(null);
  const [pendingCvFile, setPendingCvFile] = useState<File | null>(null);
  const [cvDragActive, setCvDragActive] = useState(false);
  const [cvUploading, setCvUploading] = useState(false);
  const [cvUploadProgress, setCvUploadProgress] = useState(0);
  const cvInputRef = useRef<HTMLInputElement | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedAppId, setSubmittedAppId] = useState<string | null>(null);

  // Preview Modals
  const [previewData, setPreviewData] = useState<Partial<FirestoreEditorApplication> | null>(null);
  const [previewFileDoc, setPreviewFileDoc] = useState<{
    title: string;
    fileName: string;
    storagePath: string;
    downloadUrl?: string;
    subtitle?: string;
  } | null>(null);

  // Inline Firebase Auth for applicants who are not yet signed in
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  // Live Firestore Applications for signed-in applicant
  const [myApplications, setMyApplications] = useState<FirestoreEditorApplication[]>([]);
  const [appsSyncError, setAppsSyncError] = useState('');
  const [historyByApp, setHistoryByApp] = useState<Record<string, ReviewHistoryRecord[]>>({});
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);
  const [loadingHistoryId, setLoadingHistoryId] = useState<string | null>(null);
  const [infoReplyByApp, setInfoReplyByApp] = useState<Record<string, string>>({});
  const [replyBusyId, setReplyBusyId] = useState<string | null>(null);

  // Reference tracker fallback
  const [trackRef, setTrackRef] = useState('');
  const [trackEmail, setTrackEmail] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState('');
  const [trackedApp, setTrackedApp] = useState<any>(null);

  useEffect(() => {
    applySeoMetadata({
      title: 'Apply for Editorial Board',
      description: `Apply to join the Editorial Board or Peer Review Panel of ${BRAND.fullName} (${BRAND.abbreviation}) using the structured CV builder.`,
      path: '/apply-editor',
    });
  }, []);

  useEffect(() => {
    if (user) {
      setCvForm((prev) => ({
        ...prev,
        applicantName: prev.applicantName || user.fullName || '',
        email: prev.email || user.email || '',
      }));
    }
  }, [user]);

  useEffect(() => {
    if (!authReady || !firebaseUid) {
      setMyApplications([]);
      setAppsSyncError('');
      return;
    }

    const unsub = subscribeApplicantApplications(
      firebaseUid,
      (items) => {
        setMyApplications(items);
        setAppsSyncError('');
      },
      (msg) => setAppsSyncError(msg)
    );
    return () => unsub();
  }, [authReady, firebaseUid]);

  const handleInlineAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const cleanEmail = authEmail.trim().toLowerCase();
      const cred =
        authMode === 'register'
          ? await createUserWithEmailAndPassword(auth, cleanEmail, authPassword)
          : await signInWithEmailAndPassword(auth, cleanEmail, authPassword);
      const tokenResult = await cred.user.getIdTokenResult();
      setSession(null, buildFirebaseUserProfile(cred.user, tokenResult.claims));
      setCvForm((prev) => ({
        ...prev,
        email: prev.email || cleanEmail,
      }));
      showNotice('success', 'Signed in. You may now save drafts or submit your editorial application.');
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const uploadSelectedCvFile = async (file: File) => {
    setError('');
    const check = validateEditorCvFile(file);
    if (!check.ok) {
      setError(check.error);
      return;
    }

    if (!firebaseUid) {
      setPendingCvFile(file);
      showNotice(
        'success',
        `CV "${file.name}" selected (${check.extension}). Sign in or create an account above to upload it.`
      );
      return;
    }

    const targetId = editingDraftId || preallocatedAppId || allocateEditorApplicationId();
    if (!editingDraftId && !preallocatedAppId) {
      setPreallocatedAppId(targetId);
    }

    setCvUploading(true);
    setCvUploadProgress(5);
    try {
      const uploaded = await uploadEditorCvFile({
        uid: firebaseUid,
        applicationId: targetId,
        file,
        onProgress: setCvUploadProgress,
      });
      setUploadedCv({
        storagePath: uploaded.storagePath,
        fileName: uploaded.fileName,
        mimeType: uploaded.mimeType,
        downloadURL: uploaded.downloadURL,
      });
      setPendingCvFile(null);
      showNotice('success', `CV "${uploaded.fileName}" uploaded to Firebase Storage.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload CV document.');
    } finally {
      setCvUploading(false);
    }
  };

  useEffect(() => {
    if (firebaseUid && pendingCvFile && !cvUploading && !uploadedCv) {
      void uploadSelectedCvFile(pendingCvFile);
    }
  }, [firebaseUid]);

  const handleSaveDraft = async () => {
    setError('');
    if (!firebaseUid) {
      setError('Please sign in or create an account above to save your CV draft in Cloud Firestore.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setSavingDraft(true);
    try {
      const res = await saveEditorApplicationDraft({
        existingDraftId: editingDraftId,
        preallocatedId: preallocatedAppId,
        applicantUid: firebaseUid,
        ...cvForm,
        cvPath: uploadedCv?.storagePath || '',
        cvFileName: uploadedCv?.fileName || '',
        cvDownloadURL: uploadedCv?.downloadURL || '',
      });
      setEditingDraftId(res.applicationId);
      setPreallocatedAppId(null);
      showNotice('success', `Application draft saved in Firestore (${res.applicationId}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save draft.');
    } finally {
      setSavingDraft(false);
    }
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!firebaseUid) {
      setError('Please sign in or create an account above before submitting your editorial application.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (cvUploading) {
      setError('Please wait for your CV upload to finish before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      let activeCv = uploadedCv;
      let targetPrealloc = preallocatedAppId;
      if (!activeCv && pendingCvFile) {
        const allocId = editingDraftId || targetPrealloc || allocateEditorApplicationId();
        targetPrealloc = editingDraftId ? null : allocId;
        const up = await uploadEditorCvFile({
          uid: firebaseUid,
          applicationId: allocId,
          file: pendingCvFile,
          onProgress: setCvUploadProgress,
        });
        activeCv = {
          storagePath: up.storagePath,
          fileName: up.fileName,
          mimeType: up.mimeType,
          downloadURL: up.downloadURL,
        };
        setUploadedCv(activeCv);
        setPendingCvFile(null);
      }

      const res = await submitEditorApplication({
        existingDraftId: editingDraftId,
        preallocatedId: targetPrealloc,
        applicantUid: firebaseUid,
        ...cvForm,
        cvPath: activeCv?.storagePath || '',
        cvFileName: activeCv?.fileName || '',
        cvDownloadURL: activeCv?.downloadURL || '',
      });

      setSubmittedAppId(res.applicationId);
      setEditingDraftId(null);
      setPreallocatedAppId(null);
      setUploadedCv(null);
      setPendingCvFile(null);
      showNotice('success', `Editorial application submitted! ID: ${res.applicationId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit application.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResumeDraft = (app: FirestoreEditorApplication) => {
    setSubmittedAppId(null);
    setError('');
    setEditingDraftId(app.id);
    setPreallocatedAppId(null);
    if (app.cvPath && app.cvDownloadURL) {
      setUploadedCv({
        storagePath: app.cvPath,
        fileName: app.cvFileName || `${app.applicationId}-cv.pdf`,
        mimeType: '',
        downloadURL: app.cvDownloadURL,
      });
    } else {
      setUploadedCv(null);
    }
    setPendingCvFile(null);
    setCvForm({
      applicantName: app.applicantName || user?.fullName || '',
      email: app.email || user?.email || '',
      phone: app.phone || '',
      location: app.location || '',
      designation: app.designation || '',
      institution: app.institution || '',
      specialization: app.specialization || '',
      qualifications:
        app.qualifications.length > 0
          ? app.qualifications
          : [
              {
                degree: app.qualification || '',
                institution: app.institution || '',
                year: '',
                field: '',
              },
            ],
      experience:
        Array.isArray(app.experience) && app.experience.length > 0
          ? app.experience
          : [{ organization: '', position: '', duration: '', description: '' }],
      researchInterests: app.researchInterests || '',
      publishedPapers: app.publishedPapers || 0,
      publications:
        Array.isArray(app.publications) && app.publications.length > 0
          ? app.publications
          : [{ title: '', journalOrPublisher: '', year: '', citationOrUrl: '' }],
      achievements: app.achievements || '',
      orcid: app.orcid || '',
      linkedin: app.linkedin || '',
      biography: app.biography || '',
      motivation: app.motivation || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showNotice('success', `Loaded CV draft ${app.applicationId} into the builder.`);
  };

  const handleToggleHistory = async (appId: string) => {
    if (expandedHistoryId === appId) {
      setExpandedHistoryId(null);
      return;
    }
    setExpandedHistoryId(appId);
    if (historyByApp[appId]) return;
    setLoadingHistoryId(appId);
    try {
      const records = await fetchApplicationReviewHistory(appId);
      setHistoryByApp((prev) => ({ ...prev, [appId]: records }));
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to load history.');
    } finally {
      setLoadingHistoryId(null);
    }
  };

  const handleSendAdditionalInfo = async (app: FirestoreEditorApplication) => {
    if (!firebaseUid) return;
    const responseText = infoReplyByApp[app.applicationId] || '';
    setReplyBusyId(app.applicationId);
    try {
      await submitApplicantAdditionalInfo({
        applicantUid: firebaseUid,
        applicantEmail: user?.email || app.email,
        applicationId: app.id,
        responseText,
      });
      showNotice('success', 'Additional information submitted for Founder review.');
      setInfoReplyByApp((prev) => ({ ...prev, [app.applicationId]: '' }));
      setHistoryByApp((prev) => {
        const next = { ...prev };
        delete next[app.id];
        return next;
      });
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to send response.');
    } finally {
      setReplyBusyId(null);
    }
  };

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError('');
    setTrackedApp(null);
    setTrackLoading(true);
    try {
      const res = await apiRequest<{ application: any }>(
        `/api/public/editorial-applications/track?referenceId=${encodeURIComponent(
          trackRef
        )}&email=${encodeURIComponent(trackEmail)}`
      );
      setTrackedApp(res.application);
    } catch (err) {
      setTrackError(err instanceof Error ? err.message : 'Application not found.');
    } finally {
      setTrackLoading(false);
    }
  };

  const resetFormForNew = () => {
    setSubmittedAppId(null);
    setEditingDraftId(null);
    setPreallocatedAppId(null);
    setUploadedCv(null);
    setPendingCvFile(null);
    setCvForm(
      createEmptyCvFormState({
        applicantName: user?.fullName || '',
        email: user?.email || '',
      })
    );
    setError('');
  };

  const hasCvAttachment = Boolean(uploadedCv || pendingCvFile);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14 space-y-12">
      <div className="border-b border-[#E5DFD3] pb-8 space-y-3">
        <p className="text-xs font-mono tracking-[0.2em] uppercase text-[#9C7932]">
          Editorial Board Recruitment · {BRAND.fullName}
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#0B192C]">
          Apply for Editorial Board
        </h1>
        <p className="text-base text-[#333D4B] max-w-3xl leading-relaxed">
          Upload your academic Curriculum Vitae (<strong>PDF, DOC, or DOCX</strong> up to 10 MB) and
          optionally complete the Structured Academic CV Form below. All applications and CVs are
          reviewed directly by Founder &amp; Publisher <strong>{BRAND.founder}</strong>, and editorial
          permissions are granted strictly after Founder approval.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Application, CV Upload & Structured CV Form */}
        <section className="lg:col-span-8 bg-white border border-[#E5DFD3] p-6 sm:p-10 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DFD3] pb-4">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
                Editorial Application &amp; Curriculum Vitae
              </h2>
              {editingDraftId && (
                <p className="text-xs font-mono text-[#9C7932] mt-0.5">
                  Editing Draft: {editingDraftId}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {firebaseUid && (
                <span className="text-xs font-mono text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] px-2.5 py-1">
                  Signed in as {user?.email}
                </span>
              )}
              <button
                type="button"
                onClick={() =>
                  setPreviewData({
                    ...cvForm,
                    cvPath: uploadedCv?.storagePath || '',
                    cvFileName: uploadedCv?.fileName || pendingCvFile?.name || '',
                    cvDownloadURL: uploadedCv?.downloadURL || '',
                    applicationId: editingDraftId || 'DRAFT-PREVIEW',
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
              >
                <Eye size={13} />
                <span>Preview CV</span>
              </button>
            </div>
          </div>

          {!authReady ? (
            <div className="p-5 bg-[#FAF8F3] border border-[#E5DFD3] text-sm text-[#5B6676]">
              Checking authentication session...
            </div>
          ) : !firebaseUid ? (
            <div className="bg-[#FAF8F3] border border-[#C8A45D] p-6 space-y-5">
              <div className="flex items-start gap-3">
                <Lock size={18} className="text-[#9C7932] mt-0.5 shrink-0" />
                <div>
                  <h3 className="font-serif text-xl font-semibold text-[#0B192C]">
                    Sign In or Create an Applicant Account
                  </h3>
                  <p className="text-xs text-[#333D4B] mt-1 leading-relaxed">
                    You may prepare and preview your structured CV below at any time. Sign in or
                    create an account to save drafts to Cloud Firestore, submit your application,
                    and track live Founder review updates.
                  </p>
                </div>
              </div>

              <div className="flex gap-2 border-b border-[#E5DFD3] pb-3 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setAuthError('');
                  }}
                  className={`px-3.5 py-2 cursor-pointer ${
                    authMode === 'register'
                      ? 'bg-[#0B192C] text-[#FAF8F3]'
                      : 'bg-white border border-[#D8D0C1] text-[#333D4B]'
                  }`}
                >
                  Create Account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setAuthError('');
                  }}
                  className={`px-3.5 py-2 cursor-pointer ${
                    authMode === 'login'
                      ? 'bg-[#0B192C] text-[#FAF8F3]'
                      : 'bg-white border border-[#D8D0C1] text-[#333D4B]'
                  }`}
                >
                  Sign In
                </button>
              </div>

              <form onSubmit={handleInlineAuth} className="space-y-4 max-w-md">
                {authError && (
                  <div className="p-3 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
                    {authError}
                  </div>
                )}
                <div>
                  <label htmlFor="ed-auth-email" className="block text-xs font-medium text-[#0B192C] mb-1">
                    Email Address *
                  </label>
                  <input
                    id="ed-auth-email"
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="scholar@university.edu"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-white focus:outline-none focus:border-[#0B192C]"
                  />
                </div>
                <div>
                  <label htmlFor="ed-auth-pass" className="block text-xs font-medium text-[#0B192C] mb-1">
                    Password *
                  </label>
                  <input
                    id="ed-auth-pass"
                    type="password"
                    required
                    minLength={6}
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-white focus:outline-none focus:border-[#0B192C]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authBusy}
                  className="px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 cursor-pointer"
                >
                  {authBusy
                    ? 'Authenticating...'
                    : authMode === 'register'
                      ? 'Create Account & Continue'
                      : 'Sign In & Continue'}
                </button>
              </form>
            </div>
          ) : null}

          {submittedAppId ? (
            <div className="bg-[#FAF8F3] border border-[#0B192C] p-6 space-y-4">
              <div className="flex items-center gap-2 text-[#065F46]">
                <CheckCircle2 size={20} />
                <span className="text-xs font-mono uppercase tracking-wider font-semibold">
                  Structured Application Saved in Cloud Firestore
                </span>
              </div>
              <h3 className="font-serif text-2xl font-semibold text-[#0B192C]">
                Application Submitted — <span className="font-mono">{submittedAppId}</span>
              </h3>
              <p className="text-sm text-[#333D4B] leading-relaxed">
                Your complete profile and structured Curriculum Vitae have been saved in Cloud
                Firestore under Application ID{' '}
                <strong className="font-mono">{submittedAppId}</strong>. Founder &amp; Publisher{' '}
                {BRAND.founder} reviews every editorial board application directly. Live status
                updates and any information requests will appear in your portal on the right.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={resetFormForNew}
                  className="px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
                >
                  Return to Application Form
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/dashboard/author')}
                  className="px-4 py-2 text-xs font-semibold border border-[#0B192C] text-[#0B192C] cursor-pointer"
                >
                  Open My Dashboard
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleApply} className="space-y-8">
              {error && (
                <div className="p-3.5 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
                  {error}
                </div>
              )}

              {/* CV Upload Section (PDF, DOC, DOCX) */}
              <div className="bg-[#FAF8F3] border border-[#C8A45D]/70 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#9C7932]">
                      Upload Curriculum Vitae · PDF / DOC / DOCX
                    </div>
                    <h3 className="font-serif text-lg font-semibold text-[#0B192C]">
                      Upload CV Document (Recommended or Companion to Structured CV)
                    </h3>
                  </div>
                  <span className="text-[11px] font-mono text-[#5B6676]">Max 10 MB</span>
                </div>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setCvDragActive(true);
                  }}
                  onDragLeave={() => setCvDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setCvDragActive(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) void uploadSelectedCvFile(file);
                  }}
                  className={`border-2 border-dashed p-5 text-center transition-colors space-y-2.5 ${
                    cvDragActive
                      ? 'border-[#0B192C] bg-white'
                      : 'border-[#C8A45D] bg-white/70 hover:bg-white'
                  }`}
                >
                  <Upload size={22} className="mx-auto text-[#9C7932]" />
                  <p className="text-xs text-[#333D4B]">
                    Drag and drop your academic CV here (<strong>PDF, DOC, or DOCX</strong>), or{' '}
                    <button
                      type="button"
                      onClick={() => cvInputRef.current?.click()}
                      className="font-semibold text-[#0B192C] underline cursor-pointer"
                    >
                      browse files from your device
                    </button>
                    .
                  </p>
                  <input
                    ref={cvInputRef}
                    id="editor-cv-file"
                    type="file"
                    accept={EDITOR_CV_ACCEPT}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void uploadSelectedCvFile(file);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </div>

                {cvUploading && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-mono text-[#0B192C]">
                      <span>Uploading CV to Firebase Storage...</span>
                      <span>{cvUploadProgress}%</span>
                    </div>
                    <div className="h-1.5 bg-[#E5DFD3] overflow-hidden">
                      <div
                        className="h-full bg-[#0B192C] transition-all"
                        style={{ width: `${cvUploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {uploadedCv && (
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#A7F3D0] px-4 py-3 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText size={16} className="text-[#065F46] shrink-0" />
                      <div className="min-w-0">
                        <div className="font-semibold text-[#0B192C] truncate">
                          {uploadedCv.fileName}
                        </div>
                        <div className="text-[11px] font-mono text-[#065F46]">
                          Uploaded to Firebase Storage · Ready for Founder Review
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewFileDoc({
                            title: cvForm.applicantName || 'Editorial Board CV',
                            fileName: uploadedCv.fileName,
                            storagePath: uploadedCv.storagePath,
                            downloadUrl: uploadedCv.downloadURL,
                            subtitle: 'Uploaded Curriculum Vitae',
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#0B192C] text-[#0B192C] font-semibold cursor-pointer"
                      >
                        <Eye size={12} />
                        <span>Preview</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setUploadedCv(null)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#FECACA] text-[#991B1B] cursor-pointer"
                      >
                        <Trash2 size={12} />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                )}

                {pendingCvFile && !uploadedCv && (
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FFFBEB] border border-[#FDE68A] px-4 py-3 text-xs text-[#92400E]">
                    <span>
                      Selected CV: <strong>{pendingCvFile.name}</strong> — sign in or register above
                      to complete Firebase upload.
                    </span>
                    <button
                      type="button"
                      onClick={() => setPendingCvFile(null)}
                      className="underline font-semibold cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <div className="bg-[#FAF8F3] border border-[#E5DFD3] px-4 py-2.5 text-xs text-[#333D4B] flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong className="text-[#0B192C]">
                      Additional Option — Structured Academic CV Form:
                    </strong>{' '}
                    {hasCvAttachment
                      ? 'Core credentials (* name, email, designation, institution, specialization) are required; remaining CV sections are optional since your CV document is attached.'
                      : 'Complete the structured CV sections below, or upload a PDF/DOC/DOCX CV above.'}
                  </span>
                </div>
                <StructuredCvBuilder
                  value={cvForm}
                  onChange={setCvForm}
                  requireStructuredFields={!hasCvAttachment}
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-[#E5DFD3]">
                <button
                  type="submit"
                  disabled={submitting || savingDraft || cvUploading}
                  className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 cursor-pointer"
                >
                  <Send size={15} />
                  <span>{submitting ? 'Submitting Application...' : 'Submit Application'}</span>
                </button>

                <button
                  type="button"
                  disabled={submitting || savingDraft || cvUploading}
                  onClick={() => void handleSaveDraft()}
                  className="inline-flex items-center gap-1.5 px-5 py-3.5 text-sm font-medium border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] disabled:opacity-60 cursor-pointer"
                >
                  <Save size={15} />
                  <span>{savingDraft ? 'Saving Draft...' : 'Save Draft'}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setPreviewData({
                      ...cvForm,
                      cvPath: uploadedCv?.storagePath || '',
                      cvFileName: uploadedCv?.fileName || pendingCvFile?.name || '',
                      cvDownloadURL: uploadedCv?.downloadURL || '',
                      applicationId: editingDraftId || 'DRAFT-PREVIEW',
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-5 py-3.5 text-sm font-medium border border-[#D8D0C1] text-[#333D4B] hover:bg-[#FAF8F3] cursor-pointer"
                >
                  <Eye size={15} />
                  <span>Preview CV</span>
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Applicant Portal & Live Status Sidebar */}
        <aside className="lg:col-span-4 space-y-6">
          {firebaseUid && (
            <div className="bg-white border border-[#E5DFD3] p-6 space-y-4">
              <div className="border-b border-[#E5DFD3] pb-3 flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-mono uppercase tracking-wider text-[#9C7932]">
                    Live Applicant Portal
                  </p>
                  <h2 className="font-serif text-xl font-semibold text-[#0B192C] mt-0.5">
                    My Editorial Applications ({myApplications.length})
                  </h2>
                </div>
                <Clock size={16} className="text-[#9C7932] shrink-0" />
              </div>

              {appsSyncError && (
                <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] p-3">
                  {appsSyncError}
                </p>
              )}

              {myApplications.length === 0 ? (
                <p className="text-xs text-[#5B6676] leading-relaxed">
                  No editorial board applications or saved drafts under your current account yet.
                </p>
              ) : (
                <div className="space-y-4">
                  {myApplications.map((app) => (
                    <div
                      key={app.id}
                      className="bg-[#FAF8F3] border border-[#E5DFD3] p-4 space-y-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-[#9C7932] truncate max-w-[160px]">
                          {app.applicationId}
                        </span>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-semibold uppercase ${getEditorialStatusBadgeClasses(
                            app.status
                          )}`}
                        >
                          {EDITOR_APPLICATION_STATUS_LABELS[app.status]}
                        </span>
                      </div>
                      <div className="font-semibold text-[#0B192C]">
                        {app.designation || 'Draft CV Profile'}
                      </div>
                      <div className="text-[#5B6676]">{app.institution || '—'}</div>
                      <div className="text-[11px] font-mono text-[#5B6676] tabular-nums">
                        {app.status === 'draft'
                          ? `Last saved: ${formatEditorialTimestamp(app.updatedAt)}`
                          : `Submitted: ${formatEditorialTimestamp(app.submittedAt)}`}
                      </div>

                      {app.status === 'accepted' && app.assignedRole && (
                        <div className="p-2.5 bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] space-y-2">
                          <div>
                            Appointed Role:{' '}
                            <strong className="uppercase">{app.assignedRole.replace('_', ' ')}</strong>
                          </div>
                          <button
                            type="button"
                            onClick={() => navigate('/dashboard/editor')}
                            className="px-3 py-1.5 text-[11px] font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
                          >
                            Open Editor Dashboard →
                          </button>
                        </div>
                      )}

                      {app.applicantNote && (
                        <div className="p-2.5 bg-white border border-[#D8D0C1] text-[#0B192C]">
                          <strong className="block text-[10px] font-mono uppercase text-[#9C7932] mb-0.5">
                            Founder Decision Note
                          </strong>
                          {app.applicantNote}
                        </div>
                      )}

                      {app.status === 'additional_info_required' && (
                        <div className="p-3 bg-[#FFFBEB] border border-[#FDE68A] space-y-2">
                          <label className="block font-semibold text-[#92400E]">
                            Submit Requested Additional Information
                          </label>
                          <textarea
                            rows={3}
                            value={infoReplyByApp[app.id] || ''}
                            onChange={(e) =>
                              setInfoReplyByApp((prev) => ({
                                ...prev,
                                [app.id]: e.target.value,
                              }))
                            }
                            placeholder="Provide clarification or supplementary credentials..."
                            className="w-full px-2.5 py-2 text-xs border border-[#D8D0C1] bg-white"
                          />
                          <button
                            type="button"
                            disabled={replyBusyId === app.id}
                            onClick={() => void handleSendAdditionalInfo(app)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
                          >
                            <Send size={12} />
                            <span>{replyBusyId === app.id ? 'Sending...' : 'Send Response'}</span>
                          </button>
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2 pt-1">
                        {app.status === 'draft' && (
                          <button
                            type="button"
                            onClick={() => handleResumeDraft(app)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
                          >
                            <Edit3 size={12} />
                            <span>Resume Draft</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setPreviewData(app)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium bg-white border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
                        >
                          <Eye size={12} />
                          <span>Structured CV</span>
                        </button>
                        {(app.cvPath || app.cvDownloadURL) && (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewFileDoc({
                                title: app.applicantName || 'Uploaded CV',
                                fileName: app.cvFileName || `${app.applicationId}-cv.pdf`,
                                storagePath: app.cvPath || '',
                                downloadUrl: app.cvDownloadURL,
                                subtitle: `${app.applicationId} · ${app.designation || 'CV Document'}`,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
                          >
                            <FileText size={12} />
                            <span>Uploaded CV</span>
                          </button>
                        )}
                        {app.status !== 'draft' && (
                          <button
                            type="button"
                            onClick={() => void handleToggleHistory(app.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium bg-white border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
                          >
                            <History size={12} />
                            <span>{expandedHistoryId === app.id ? 'Hide History' : 'History'}</span>
                          </button>
                        )}
                      </div>

                      {expandedHistoryId === app.id && (
                        <div className="pt-2 border-t border-[#E5DFD3] space-y-1.5">
                          {loadingHistoryId === app.id ? (
                            <p className="text-[11px] text-[#5B6676]">Loading history...</p>
                          ) : (historyByApp[app.id] || []).length === 0 ? (
                            <p className="text-[11px] text-[#5B6676]">No timeline entries yet.</p>
                          ) : (
                            (historyByApp[app.id] || []).map((item) => (
                              <div
                                key={item.id}
                                className="bg-white border border-[#E5DFD3] p-2 text-[11px] space-y-0.5"
                              >
                                <div className="flex justify-between gap-2 font-mono text-[10px] text-[#5B6676]">
                                  <span className="uppercase font-semibold text-[#0B192C]">
                                    {item.nextStatus.replace(/_/g, ' ')}
                                  </span>
                                  <span>{formatEditorialTimestamp(item.createdAt)}</span>
                                </div>
                                <div className="text-[#333D4B]">{item.summary}</div>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Reference ID Lookup */}
          <div className="bg-white border border-[#E5DFD3] p-6 space-y-5">
            <div className="border-b border-[#E5DFD3] pb-3">
              <p className="text-xs font-mono uppercase tracking-wider text-[#9C7932]">
                Reference Lookup
              </p>
              <h2 className="font-serif text-xl font-semibold text-[#0B192C] mt-1">
                Check by Reference ID
              </h2>
            </div>

            <form onSubmit={handleTrack} className="space-y-4">
              <div>
                <label htmlFor="track-ref" className="block text-xs font-medium text-[#0B192C] mb-1">
                  Application Reference ID
                </label>
                <input
                  id="track-ref"
                  required
                  placeholder="Enter application ID"
                  value={trackRef}
                  onChange={(e) => setTrackRef(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                />
              </div>
              <div>
                <label htmlFor="track-email" className="block text-xs font-medium text-[#0B192C] mb-1">
                  Registered Email Address
                </label>
                <input
                  id="track-email"
                  type="email"
                  required
                  value={trackEmail}
                  onChange={(e) => setTrackEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                />
              </div>
              <button
                type="submit"
                disabled={trackLoading}
                className="w-full py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] flex items-center justify-center gap-2 cursor-pointer"
              >
                <Search size={14} />
                <span>{trackLoading ? 'Checking...' : 'Check Status'}</span>
              </button>
            </form>

            {trackError && (
              <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#991B1B] p-3">
                {trackError}
              </p>
            )}

            {trackedApp && (
              <div className="bg-[#FAF8F3] border border-[#C8A45D] p-4 space-y-2 text-xs">
                <div className="font-mono text-[#9C7932] uppercase">{trackedApp.reference_id}</div>
                <div className="font-semibold text-[#0B192C] text-sm">{trackedApp.full_name}</div>
                <div>
                  Status:{' '}
                  <strong className="uppercase text-[#0B192C]">
                    {String(trackedApp.status).replace(/_/g, ' ')}
                  </strong>
                </div>
                {trackedApp.assigned_role && (
                  <div>
                    Assigned Role:{' '}
                    <strong className="text-[#0B192C]">
                      {String(trackedApp.assigned_role).replace(/_/g, ' ')}
                    </strong>
                  </div>
                )}
                {trackedApp.review_notes && (
                  <p className="text-[#333D4B] pt-1 border-t border-[#E5DFD3]">
                    Note: {trackedApp.review_notes}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="bg-[#FAF8F3] border border-[#E5DFD3] p-5 space-y-2 text-xs text-[#333D4B]">
            <div className="flex items-center gap-2 font-semibold text-[#0B192C]">
              <FileText size={14} className="text-[#9C7932]" />
              <span>Editorial Selection Standards</span>
            </div>
            <p className="leading-relaxed">
              Editorial Board appointments are evaluated on academic credentials, peer-review rigor,
              published legal scholarship, and commitment to timely double-blind editorial turnaround.
            </p>
          </div>
        </aside>
      </div>

      {/* Structured CV Preview Modal */}
      <DashboardModal
        open={Boolean(previewData)}
        title="Curriculum Vitae Preview"
        subtitle={
          previewData?.applicantName
            ? `${previewData.applicantName} · Structured Editorial CV`
            : 'Structured Editorial CV'
        }
        onClose={() => setPreviewData(null)}
        maxWidthClass="max-w-3xl"
      >
        {previewData && <StructuredCvPreview application={previewData} />}
      </DashboardModal>

      {previewFileDoc && (
        <DocumentPreviewModal
          open={Boolean(previewFileDoc)}
          title={previewFileDoc.title}
          fileName={previewFileDoc.fileName}
          storagePath={previewFileDoc.storagePath}
          downloadUrl={previewFileDoc.downloadUrl}
          subtitle={previewFileDoc.subtitle}
          onClose={() => setPreviewFileDoc(null)}
        />
      )}
    </div>
  );
}
