import React from 'react';
import { ExternalLink, Mail, MapPin, Phone } from 'lucide-react';
import type {
  CvExperienceEntry,
  CvPublicationEntry,
  CvQualificationEntry,
  FirestoreEditorApplication,
} from '../../lib/editorialTypes';

interface StructuredCvPreviewProps {
  application: Partial<FirestoreEditorApplication> & {
    applicantName?: string;
    email?: string;
    phone?: string;
    location?: string;
    designation?: string;
    institution?: string;
    specialization?: string;
    qualification?: string;
    qualifications?: CvQualificationEntry[];
    experience?: CvExperienceEntry[] | string;
    researchInterests?: string;
    publishedPapers?: number;
    publications?: CvPublicationEntry[] | string;
    achievements?: string;
    orcid?: string;
    linkedin?: string;
    googleScholar?: string;
    appliedPosition?: string;
    photoUrl?: string;
    publicProfileConsent?: boolean;
    photoConsent?: boolean;
    biography?: string;
    motivation?: string;
  };
}

export function StructuredCvPreview({ application }: StructuredCvPreviewProps) {
  const qualifications = Array.isArray(application.qualifications)
    ? application.qualifications.filter((q) => q.degree || q.institution || q.year || q.field)
    : [];

  const experienceList = Array.isArray(application.experience)
    ? application.experience.filter((e) => e.organization || e.position || e.duration || e.description)
    : [];
  const legacyExperienceText =
    typeof application.experience === 'string' ? application.experience.trim() : '';

  const publicationList = Array.isArray(application.publications)
    ? application.publications.filter(
        (p) => p.title || p.journalOrPublisher || p.year || p.citationOrUrl
      )
    : [];
  const legacyPublicationsText =
    typeof application.publications === 'string' ? application.publications.trim() : '';

  return (
    <div className="bg-[#FAF8F3] border border-[#D8D0C1] p-6 sm:p-8 space-y-6 text-xs text-[#27303F]">
      {/* Academic Header */}
      <header className="border-b-2 border-[#0B192C] pb-4 space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B192C]">
            {application.applicantName?.trim() || 'Applicant Curriculum Vitae'}
          </h3>
          {application.applicationId && (
            <span className="font-mono text-[11px] text-[#9C7932]">
              {application.applicationId}
            </span>
          )}
        </div>
        {(application.designation || application.institution) && (
          <p className="text-sm font-medium text-[#0B192C]">
            {[application.designation, application.institution].filter(Boolean).join(' · ')}
          </p>
        )}
        {application.appliedPosition && (
          <p className="text-[11px] font-mono uppercase tracking-wider text-[#9C7932]">
            Applied Position: {application.appliedPosition}
          </p>
        )}
        <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-[11px] text-[#333D4B]">
          {application.email && (
            <span className="inline-flex items-center gap-1">
              <Mail size={12} className="text-[#9C7932]" />
              <span>{application.email}</span>
            </span>
          )}
          {application.phone && (
            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
              <Phone size={12} className="text-[#9C7932]" />
              <span>{application.phone}</span>
            </span>
          )}
          {application.location && (
            <span className="inline-flex items-center gap-1">
              <MapPin size={12} className="text-[#9C7932]" />
              <span>{application.location}</span>
            </span>
          )}
          {application.orcid && (
            <span className="font-mono text-[#0B192C]">ORCID: {application.orcid}</span>
          )}
          {application.linkedin && (
            <a
              href={application.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#0B192C] underline underline-offset-2"
            >
              <span>LinkedIn Profile</span>
              <ExternalLink size={11} />
            </a>
          )}
          {application.googleScholar && (
            <a
              href={application.googleScholar}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#0B192C] underline underline-offset-2"
            >
              <span>Google Scholar</span>
              <ExternalLink size={11} />
            </a>
          )}
        </div>
        {(application.publicProfileConsent !== undefined || application.photoConsent !== undefined) && (
          <p className="text-[10px] font-mono text-[#5B6676] pt-1">
            Public profile consent: {application.publicProfileConsent ? 'Granted' : 'Not granted'} · Photograph consent: {application.photoConsent ? 'Granted' : 'Not granted'}
          </p>
        )}
      </header>

      {/* Biography */}
      {application.biography?.trim() && (
        <section className="space-y-1.5">
          <h4 className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#9C7932]">
            Professional Biography
          </h4>
          <p className="text-sm leading-relaxed text-[#27303F]">{application.biography}</p>
        </section>
      )}

      {/* Academic Qualifications */}
      {(qualifications.length > 0 || application.qualification) && (
        <section className="space-y-2.5">
          <h4 className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#9C7932]">
            Academic Qualifications
          </h4>
          {qualifications.length > 0 ? (
            <div className="divide-y divide-[#E5DFD3] bg-white border border-[#E5DFD3]">
              {qualifications.map((q, idx) => (
                <div key={idx} className="p-3 flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span className="font-semibold text-[#0B192C]">{q.degree || 'Degree'}</span>
                    {q.field ? <span className="text-[#333D4B]"> — {q.field}</span> : null}
                    {q.institution ? (
                      <div className="text-[11px] text-[#5B6676] mt-0.5">{q.institution}</div>
                    ) : null}
                  </div>
                  {q.year && (
                    <span className="font-mono text-[11px] text-[#5B6676] tabular-nums">
                      {q.year}
                    </span>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="bg-white border border-[#E5DFD3] p-3 text-[#0B192C]">
              {application.qualification}
            </p>
          )}
        </section>
      )}

      {/* Specialization & Research Interests */}
      {(application.specialization || application.researchInterests) && (
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {application.specialization && (
            <div className="bg-white border border-[#E5DFD3] p-3 space-y-1">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#9C7932]">
                Area of Specialization
              </div>
              <div className="font-medium text-[#0B192C]">{application.specialization}</div>
            </div>
          )}
          {application.researchInterests && (
            <div className="bg-white border border-[#E5DFD3] p-3 space-y-1">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#9C7932]">
                Research Interests
              </div>
              <div className="text-[#27303F]">{application.researchInterests}</div>
            </div>
          )}
        </section>
      )}

      {/* Professional Experience */}
      {(experienceList.length > 0 || legacyExperienceText) && (
        <section className="space-y-2.5">
          <h4 className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#9C7932]">
            Academic &amp; Professional Experience
          </h4>
          {experienceList.length > 0 ? (
            <div className="divide-y divide-[#E5DFD3] bg-white border border-[#E5DFD3]">
              {experienceList.map((exp, idx) => (
                <div key={idx} className="p-3.5 space-y-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="font-semibold text-[#0B192C]">
                      {exp.position || 'Position'}
                      {exp.organization ? ` · ${exp.organization}` : ''}
                    </div>
                    {exp.duration && (
                      <span className="font-mono text-[11px] text-[#5B6676] tabular-nums">
                        {exp.duration}
                      </span>
                    )}
                  </div>
                  {exp.description && (
                    <p className="text-[#333D4B] leading-relaxed">{exp.description}</p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="bg-white border border-[#E5DFD3] p-3 leading-relaxed">
              {legacyExperienceText}
            </p>
          )}
        </section>
      )}

      {/* Selected Publications & Achievements */}
      {(publicationList.length > 0 ||
        legacyPublicationsText ||
        typeof application.publishedPapers === 'number' ||
        application.achievements) && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#9C7932]">
              Research Output &amp; Publications
            </h4>
            {typeof application.publishedPapers === 'number' && (
              <span className="font-mono text-[11px] text-[#0B192C] tabular-nums">
                Published Papers: <strong>{application.publishedPapers}</strong>
              </span>
            )}
          </div>
          {publicationList.length > 0 ? (
            <ol className="list-decimal pl-5 space-y-2 bg-white border border-[#E5DFD3] p-4">
              {publicationList.map((pub, idx) => (
                <li key={idx} className="text-[#27303F] leading-relaxed pl-1">
                  <span className="font-semibold text-[#0B192C]">{pub.title || 'Untitled'}</span>
                  {pub.journalOrPublisher ? `, ${pub.journalOrPublisher}` : ''}
                  {pub.year ? ` (${pub.year})` : ''}
                  {pub.citationOrUrl ? (
                    <span className="block text-[11px] font-mono text-[#5B6676] mt-0.5 break-all">
                      {pub.citationOrUrl}
                    </span>
                  ) : null}
                </li>
              ))}
            </ol>
          ) : legacyPublicationsText ? (
            <p className="bg-white border border-[#E5DFD3] p-3 leading-relaxed">
              {legacyPublicationsText}
            </p>
          ) : null}

          {application.achievements?.trim() && (
            <div className="bg-white border border-[#E5DFD3] p-3 space-y-1">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#9C7932]">
                Academic Honors &amp; Editorial Achievements
              </div>
              <p className="text-[#27303F] leading-relaxed">{application.achievements}</p>
            </div>
          )}
        </section>
      )}

      {/* Editorial Motivation */}
      {application.motivation?.trim() && (
        <section className="space-y-1.5 border-t border-[#E5DFD3] pt-4">
          <h4 className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#9C7932]">
            Statement of Editorial Motivation
          </h4>
          <p className="text-xs sm:text-sm leading-relaxed text-[#27303F]">
            {application.motivation}
          </p>
        </section>
      )}
    </div>
  );
}
