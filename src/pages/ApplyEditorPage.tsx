import React, { useEffect, useState } from 'react';
import { Search, Upload } from 'lucide-react';
import { BRAND } from '../lib/constants';
import { apiRequest } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';
import { useApp } from '../context/AppContext';

export function ApplyEditorPage() {
  const { showNotice } = useApp();

  // Application form state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [designation, setDesignation] = useState('');
  const [qualifications, setQualifications] = useState('');
  const [institution, setInstitution] = useState('');
  const [specialisations, setSpecialisations] = useState('');
  const [experience, setExperience] = useState('');
  const [statement, setStatement] = useState('');
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  // Status tracker state
  const [trackRef, setTrackRef] = useState('');
  const [trackEmail, setTrackEmail] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState('');
  const [trackedApp, setTrackedApp] = useState<any>(null);

  useEffect(() => {
    applySeoMetadata({
      title: 'Apply for Editorial Position',
      description: `Apply to join the Editorial Board or Peer Review Panel of ${BRAND.fullName} (${BRAND.abbreviation}) or track your application status.`,
      path: '/apply-editor',
    });
  }, []);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('fullName', fullName);
      fd.append('email', email);
      fd.append('designation', designation);
      fd.append('qualifications', qualifications);
      fd.append('institution', institution);
      fd.append('specialisations', specialisations);
      fd.append('experience', experience);
      fd.append('statement', statement);
      if (cvFile) fd.append('cv', cvFile);

      const res = await apiRequest<{ referenceId: string; message: string }>(
        '/api/public/editorial-applications',
        { method: 'POST', formData: fd }
      );
      setSubmittedRef(res.referenceId);
      setTrackRef(res.referenceId);
      setTrackEmail(email);
      showNotice('success', `Editorial application received! Reference: ${res.referenceId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit application.');
    } finally {
      setSubmitting(false);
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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
      <div className="border-b border-[#E5DFD3] pb-8 space-y-3">
        <p className="text-xs font-mono tracking-[0.2em] uppercase text-[#9C7932]">
          Editorial Board Recruitment · {BRAND.fullName}
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#0B192C]">
          Apply for Editorial Position
        </h1>
        <p className="text-base text-[#333D4B] max-w-3xl leading-relaxed">
          All editorial applications are reviewed directly by Founder &amp; Publisher{' '}
          <strong>{BRAND.founder}</strong>. Editor accounts become active strictly after Founder
          approval and secure one-time account activation.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Application Form */}
        <section className="lg:col-span-8 bg-white border border-[#E5DFD3] p-6 sm:p-10 space-y-6">
          <h2 className="font-serif text-2xl font-semibold text-[#0B192C] border-b border-[#E5DFD3] pb-4">
            Editorial Board Application Form
          </h2>

          {submittedRef ? (
            <div className="bg-[#FAF8F3] border border-[#0B192C] p-6 space-y-4">
              <h3 className="font-serif text-2xl font-semibold text-[#0B192C]">
                Application Submitted — <span className="font-mono">{submittedRef}</span>
              </h3>
              <p className="text-sm text-[#333D4B] leading-relaxed">
                Your application has been recorded and an automatic notification has been dispatched
                to Founder &amp; Publisher {BRAND.founder}. Save your Reference ID{' '}
                <strong className="font-mono">{submittedRef}</strong> to track review progress on
                this page.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmittedRef(null);
                  setFullName('');
                  setEmail('');
                  setDesignation('');
                  setQualifications('');
                  setInstitution('');
                  setSpecialisations('');
                  setExperience('');
                  setStatement('');
                  setCvFile(null);
                }}
                className="px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
              >
                Submit Another Application
              </button>
            </div>
          ) : (
            <form onSubmit={handleApply} className="space-y-5">
              {error && (
                <div className="p-3 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="ed-name" className="block text-xs font-medium text-[#0B192C] mb-1">
                    Full Name *
                  </label>
                  <input
                    id="ed-name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                  />
                </div>
                <div>
                  <label htmlFor="ed-email" className="block text-xs font-medium text-[#0B192C] mb-1">
                    Email Address *
                  </label>
                  <input
                    id="ed-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                  />
                </div>
                <div>
                  <label htmlFor="ed-desig" className="block text-xs font-medium text-[#0B192C] mb-1">
                    Professional Designation *
                  </label>
                  <input
                    id="ed-desig"
                    required
                    placeholder="e.g. Assistant Professor of Law / Advocate"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                  />
                </div>
                <div>
                  <label htmlFor="ed-inst" className="block text-xs font-medium text-[#0B192C] mb-1">
                    Institution or Organisation *
                  </label>
                  <input
                    id="ed-inst"
                    required
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ed-qual" className="block text-xs font-medium text-[#0B192C] mb-1">
                  Educational Qualifications *
                </label>
                <input
                  id="ed-qual"
                  required
                  placeholder="e.g. LL.M., LL.B., Ph.D. in Law"
                  value={qualifications}
                  onChange={(e) => setQualifications(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                />
              </div>

              <div>
                <label htmlFor="ed-spec" className="block text-xs font-medium text-[#0B192C] mb-1">
                  Areas of Legal Specialisation *
                </label>
                <input
                  id="ed-spec"
                  required
                  placeholder="e.g. Constitutional Law, Arbitration, Corporate Law"
                  value={specialisations}
                  onChange={(e) => setSpecialisations(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                />
              </div>

              <div>
                <label htmlFor="ed-exp" className="block text-xs font-medium text-[#0B192C] mb-1">
                  Editorial or Research Experience *
                </label>
                <textarea
                  id="ed-exp"
                  required
                  rows={3}
                  value={experience}
                  onChange={(e) => setExperience(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                />
              </div>

              <div>
                <label htmlFor="ed-stmt" className="block text-xs font-medium text-[#0B192C] mb-1">
                  Short Statement: Why Do You Want to Join JNLR? *
                </label>
                <textarea
                  id="ed-stmt"
                  required
                  rows={4}
                  value={statement}
                  onChange={(e) => setStatement(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                />
              </div>

              <div>
                <label htmlFor="ed-cv" className="block text-xs font-medium text-[#0B192C] mb-1.5">
                  CV or Resume Upload (PDF, DOC, DOCX — max 10MB)
                </label>
                <div className="border border-dashed border-[#B89242] bg-[#FAF8F3] p-4 flex items-center gap-3">
                  <Upload size={18} className="text-[#9C7932] shrink-0" />
                  <input
                    id="ed-cv"
                    type="file"
                    accept=".pdf,.doc,.docx"
                    onChange={(e) => setCvFile(e.target.files?.[0] || null)}
                    className="text-xs text-[#333D4B] w-full"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3.5 text-sm font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Submitting Application...' : 'Submit Editorial Application'}
              </button>
            </form>
          )}
        </section>

        {/* Application Status Tracker */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-[#E5DFD3] p-6 space-y-5">
            <div className="border-b border-[#E5DFD3] pb-3">
              <p className="text-xs font-mono uppercase tracking-wider text-[#9C7932]">
                Applicant Portal
              </p>
              <h2 className="font-serif text-2xl font-semibold text-[#0B192C] mt-1">
                Track Application Status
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
                  placeholder="e.g. JNLR-ED-2026-0001"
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
                    {String(trackedApp.status).replace('_', ' ')}
                  </strong>
                </div>
                {trackedApp.assigned_role && (
                  <div>
                    Assigned Role:{' '}
                    <strong className="text-[#0B192C]">
                      {String(trackedApp.assigned_role).replace('_', ' ')}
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
        </aside>
      </div>
    </div>
  );
}
