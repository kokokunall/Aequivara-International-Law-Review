import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  EDITORIAL_BOARD_POSITIONS,
  type EditorialBoardPosition,
} from '../../lib/constants';
import type {
  CvExperienceEntry,
  CvPublicationEntry,
  CvQualificationEntry,
} from '../../lib/editorialTypes';

export interface StructuredCvFormState {
  applicantName: string;
  email: string;
  phone: string;
  location: string;
  appliedPosition: EditorialBoardPosition | '';
  designation: string;
  institution: string;
  specialization: string;
  qualifications: CvQualificationEntry[];
  experience: CvExperienceEntry[];
  researchInterests: string;
  publishedPapers: number;
  publications: CvPublicationEntry[];
  achievements: string;
  orcid: string;
  linkedin: string;
  googleScholar: string;
  photoUrl: string;
  publicProfileConsent: boolean;
  photoConsent: boolean;
  biography: string;
  motivation: string;
}

interface StructuredCvBuilderProps {
  value: StructuredCvFormState;
  onChange: (next: StructuredCvFormState) => void;
  requireStructuredFields?: boolean;
}

export function createEmptyCvFormState(defaults?: {
  applicantName?: string;
  email?: string;
}): StructuredCvFormState {
  return {
    applicantName: defaults?.applicantName || '',
    email: defaults?.email || '',
    phone: '',
    location: '',
    appliedPosition: 'Associate Editor',
    designation: '',
    institution: '',
    specialization: '',
    qualifications: [{ degree: '', institution: '', year: '', field: '' }],
    experience: [{ organization: '', position: '', duration: '', description: '' }],
    researchInterests: '',
    publishedPapers: 0,
    publications: [{ title: '', journalOrPublisher: '', year: '', citationOrUrl: '' }],
    achievements: '',
    orcid: '',
    linkedin: '',
    googleScholar: '',
    photoUrl: '',
    publicProfileConsent: false,
    photoConsent: false,
    biography: '',
    motivation: '',
  };
}

export function StructuredCvBuilder({
  value,
  onChange,
  requireStructuredFields = true,
}: StructuredCvBuilderProps) {
  const updateField = <K extends keyof StructuredCvFormState>(
    key: K,
    fieldVal: StructuredCvFormState[K]
  ) => {
    onChange({ ...value, [key]: fieldVal });
  };

  const updateQualification = (
    idx: number,
    patch: Partial<CvQualificationEntry>
  ) => {
    const next = value.qualifications.map((item, i) =>
      i === idx ? { ...item, ...patch } : item
    );
    updateField('qualifications', next);
  };

  const addQualification = () => {
    updateField('qualifications', [
      ...value.qualifications,
      { degree: '', institution: '', year: '', field: '' },
    ]);
  };

  const removeQualification = (idx: number) => {
    if (value.qualifications.length <= 1) return;
    updateField(
      'qualifications',
      value.qualifications.filter((_, i) => i !== idx)
    );
  };

  const updateExperience = (idx: number, patch: Partial<CvExperienceEntry>) => {
    const next = value.experience.map((item, i) =>
      i === idx ? { ...item, ...patch } : item
    );
    updateField('experience', next);
  };

  const addExperience = () => {
    updateField('experience', [
      ...value.experience,
      { organization: '', position: '', duration: '', description: '' },
    ]);
  };

  const removeExperience = (idx: number) => {
    if (value.experience.length <= 1) return;
    updateField(
      'experience',
      value.experience.filter((_, i) => i !== idx)
    );
  };

  const updatePublication = (idx: number, patch: Partial<CvPublicationEntry>) => {
    const next = value.publications.map((item, i) =>
      i === idx ? { ...item, ...patch } : item
    );
    updateField('publications', next);
  };

  const addPublication = () => {
    updateField('publications', [
      ...value.publications,
      { title: '', journalOrPublisher: '', year: '', citationOrUrl: '' },
    ]);
  };

  const removePublication = (idx: number) => {
    if (value.publications.length <= 1) return;
    updateField(
      'publications',
      value.publications.filter((_, i) => i !== idx)
    );
  };

  return (
    <div className="space-y-8">
      {/* 1. Personal Information */}
      <section className="space-y-4">
        <div className="border-b border-[#E5DFD3] pb-2">
          <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#9C7932]">
            Section 01 · CV Builder
          </div>
          <h3 className="font-serif text-xl font-semibold text-[#0B192C]">
            Personal Information
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="cv-name" className="block text-xs font-medium text-[#0B192C] mb-1">
              Full Name *
            </label>
            <input
              id="cv-name"
              required
              value={value.applicantName}
              onChange={(e) => updateField('applicantName', e.target.value)}
              placeholder="Dr. / Prof. / Adv. Full Name"
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
          <div>
            <label htmlFor="cv-email" className="block text-xs font-medium text-[#0B192C] mb-1">
              Email Address *
            </label>
            <input
              id="cv-email"
              type="email"
              required
              value={value.email}
              onChange={(e) => updateField('email', e.target.value)}
              placeholder="scholar@university.edu"
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
          <div>
            <label htmlFor="cv-phone" className="block text-xs font-medium text-[#0B192C] mb-1">
              Phone Number {requireStructuredFields ? '*' : '(Optional with CV upload)'}
            </label>
            <input
              id="cv-phone"
              type="tel"
              required={requireStructuredFields}
              value={value.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              placeholder="+91 98XXXXXXXX"
              className="w-full px-3.5 py-2.5 text-sm font-mono border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
          <div>
            <label htmlFor="cv-location" className="block text-xs font-medium text-[#0B192C] mb-1">
              Location (City, Country) {requireStructuredFields ? '*' : '(Optional with CV upload)'}
            </label>
            <input
              id="cv-location"
              required={requireStructuredFields}
              value={value.location}
              onChange={(e) => updateField('location', e.target.value)}
              placeholder="e.g. New Delhi, India"
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="cv-applied-position" className="block text-xs font-medium text-[#0B192C] mb-1">
              Desired Editorial Board Position *
            </label>
            <select
              id="cv-applied-position"
              required
              value={value.appliedPosition}
              onChange={(e) =>
                updateField('appliedPosition', e.target.value as EditorialBoardPosition | '')
              }
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            >
              {EDITORIAL_BOARD_POSITIONS.map((pos) => (
                <option key={pos} value={pos}>
                  {pos}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* 2. Academic Information */}
      <section className="space-y-4">
        <div className="border-b border-[#E5DFD3] pb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#9C7932]">
              Section 02 · Academic Credentials
            </div>
            <h3 className="font-serif text-xl font-semibold text-[#0B192C]">
              Academic Information &amp; Qualifications
            </h3>
          </div>
          <button
            type="button"
            onClick={addQualification}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
          >
            <Plus size={13} />
            <span>Add Qualification</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="cv-desig" className="block text-xs font-medium text-[#0B192C] mb-1">
              Current Designation *
            </label>
            <input
              id="cv-desig"
              required
              value={value.designation}
              onChange={(e) => updateField('designation', e.target.value)}
              placeholder="e.g. Assistant Professor of Law"
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
          <div>
            <label htmlFor="cv-inst" className="block text-xs font-medium text-[#0B192C] mb-1">
              Current Institution *
            </label>
            <input
              id="cv-inst"
              required
              value={value.institution}
              onChange={(e) => updateField('institution', e.target.value)}
              placeholder="e.g. National Law University, Delhi"
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
          <div>
            <label htmlFor="cv-spec" className="block text-xs font-medium text-[#0B192C] mb-1">
              Area of Specialization *
            </label>
            <input
              id="cv-spec"
              required
              value={value.specialization}
              onChange={(e) => updateField('specialization', e.target.value)}
              placeholder="e.g. Constitutional Law & Arbitration"
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
        </div>

        <div className="space-y-3">
          {value.qualifications.map((qual, idx) => (
            <div
              key={idx}
              className="p-4 bg-[#FAF8F3] border border-[#E5DFD3] space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#5B6676]">
                  Qualification #{idx + 1}
                </span>
                {value.qualifications.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeQualification(idx)}
                    aria-label={`Remove qualification ${idx + 1}`}
                    className="inline-flex items-center gap-1 text-[11px] text-[#991B1B] hover:underline cursor-pointer"
                  >
                    <Trash2 size={12} />
                    <span>Remove</span>
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#0B192C] mb-1">
                    Degree {requireStructuredFields ? '*' : '(Optional)'}
                  </label>
                  <input
                    required={requireStructuredFields && idx === 0}
                    value={qual.degree}
                    onChange={(e) => updateQualification(idx, { degree: e.target.value })}
                    placeholder="e.g. Ph.D. in Law / LL.M."
                    className="w-full px-3 py-2 text-xs border border-[#D8D0C1] bg-white focus:outline-none focus:border-[#0B192C]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#0B192C] mb-1">
                    Field / Subject
                  </label>
                  <input
                    value={qual.field}
                    onChange={(e) => updateQualification(idx, { field: e.target.value })}
                    placeholder="e.g. International Trade Law"
                    className="w-full px-3 py-2 text-xs border border-[#D8D0C1] bg-white focus:outline-none focus:border-[#0B192C]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#0B192C] mb-1">
                    University / Institution
                  </label>
                  <input
                    value={qual.institution}
                    onChange={(e) => updateQualification(idx, { institution: e.target.value })}
                    placeholder="Awarding University"
                    className="w-full px-3 py-2 text-xs border border-[#D8D0C1] bg-white focus:outline-none focus:border-[#0B192C]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#0B192C] mb-1">
                    Year
                  </label>
                  <input
                    value={qual.year}
                    onChange={(e) => updateQualification(idx, { year: e.target.value })}
                    placeholder="e.g. 2022"
                    className="w-full px-3 py-2 text-xs font-mono border border-[#D8D0C1] bg-white focus:outline-none focus:border-[#0B192C]"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Professional Experience */}
      <section className="space-y-4">
        <div className="border-b border-[#E5DFD3] pb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#9C7932]">
              Section 03 · Teaching, Legal &amp; Editorial Roles
            </div>
            <h3 className="font-serif text-xl font-semibold text-[#0B192C]">
              Professional Experience
            </h3>
          </div>
          <button
            type="button"
            onClick={addExperience}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
          >
            <Plus size={13} />
            <span>Add Experience Entry</span>
          </button>
        </div>

        <div className="space-y-3">
          {value.experience.map((exp, idx) => (
            <div key={idx} className="p-4 bg-[#FAF8F3] border border-[#E5DFD3] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#5B6676]">
                  Experience #{idx + 1}
                </span>
                {value.experience.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeExperience(idx)}
                    aria-label={`Remove experience ${idx + 1}`}
                    className="inline-flex items-center gap-1 text-[11px] text-[#991B1B] hover:underline cursor-pointer"
                  >
                    <Trash2 size={12} />
                    <span>Remove</span>
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#0B192C] mb-1">
                    Position / Role {requireStructuredFields ? '*' : '(Optional)'}
                  </label>
                  <input
                    required={requireStructuredFields && idx === 0}
                    value={exp.position}
                    onChange={(e) => updateExperience(idx, { position: e.target.value })}
                    placeholder="e.g. Associate Editor / Lecturer"
                    className="w-full px-3 py-2 text-xs border border-[#D8D0C1] bg-white focus:outline-none focus:border-[#0B192C]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#0B192C] mb-1">
                    Organization / Journal {requireStructuredFields ? '*' : '(Optional)'}
                  </label>
                  <input
                    required={requireStructuredFields && idx === 0}
                    value={exp.organization}
                    onChange={(e) => updateExperience(idx, { organization: e.target.value })}
                    placeholder="University, Law Firm, or Review"
                    className="w-full px-3 py-2 text-xs border border-[#D8D0C1] bg-white focus:outline-none focus:border-[#0B192C]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#0B192C] mb-1">
                    Duration
                  </label>
                  <input
                    value={exp.duration}
                    onChange={(e) => updateExperience(idx, { duration: e.target.value })}
                    placeholder="e.g. 2020 – Present"
                    className="w-full px-3 py-2 text-xs font-mono border border-[#D8D0C1] bg-white focus:outline-none focus:border-[#0B192C]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#0B192C] mb-1">
                  Key Responsibilities &amp; Editorial Contributions
                </label>
                <textarea
                  rows={2}
                  value={exp.description}
                  onChange={(e) => updateExperience(idx, { description: e.target.value })}
                  placeholder="Peer-review domains handled, editorial oversight, or teaching courses..."
                  className="w-full px-3 py-2 text-xs border border-[#D8D0C1] bg-white focus:outline-none focus:border-[#0B192C]"
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Research Profile */}
      <section className="space-y-4">
        <div className="border-b border-[#E5DFD3] pb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#9C7932]">
              Section 04 · Scholarship &amp; Publications
            </div>
            <h3 className="font-serif text-xl font-semibold text-[#0B192C]">
              Research Profile
            </h3>
          </div>
          <button
            type="button"
            onClick={addPublication}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
          >
            <Plus size={13} />
            <span>Add Publication</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="cv-interests" className="block text-xs font-medium text-[#0B192C] mb-1">
              Research Interests {requireStructuredFields ? '*' : '(Optional with CV upload)'}
            </label>
            <input
              id="cv-interests"
              required={requireStructuredFields}
              value={value.researchInterests}
              onChange={(e) => updateField('researchInterests', e.target.value)}
              placeholder="e.g. Comparative Constitutionalism, AI Governance, Treaty Law"
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
          <div>
            <label htmlFor="cv-pub-count" className="block text-xs font-medium text-[#0B192C] mb-1">
              Published Papers Count *
            </label>
            <input
              id="cv-pub-count"
              type="number"
              min={0}
              max={500}
              value={value.publishedPapers}
              onChange={(e) =>
                updateField('publishedPapers', Math.max(0, Number(e.target.value) || 0))
              }
              className="w-full px-3.5 py-2.5 text-sm font-mono border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
        </div>

        <div className="space-y-3">
          {value.publications.map((pub, idx) => (
            <div key={idx} className="p-4 bg-[#FAF8F3] border border-[#E5DFD3] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#5B6676]">
                  Selected Publication #{idx + 1}
                </span>
                {value.publications.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removePublication(idx)}
                    aria-label={`Remove publication ${idx + 1}`}
                    className="inline-flex items-center gap-1 text-[11px] text-[#991B1B] hover:underline cursor-pointer"
                  >
                    <Trash2 size={12} />
                    <span>Remove</span>
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-medium text-[#0B192C] mb-1">
                    Article / Book Title
                  </label>
                  <input
                    value={pub.title}
                    onChange={(e) => updatePublication(idx, { title: e.target.value })}
                    placeholder="Title of published work (leave blank if early-career scholar)"
                    className="w-full px-3 py-2 text-xs border border-[#D8D0C1] bg-white focus:outline-none focus:border-[#0B192C]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#0B192C] mb-1">
                    Journal / Publisher
                  </label>
                  <input
                    value={pub.journalOrPublisher}
                    onChange={(e) =>
                      updatePublication(idx, { journalOrPublisher: e.target.value })
                    }
                    placeholder="Journal / Law Review name"
                    className="w-full px-3 py-2 text-xs border border-[#D8D0C1] bg-white focus:outline-none focus:border-[#0B192C]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#0B192C] mb-1">
                    Year
                  </label>
                  <input
                    value={pub.year}
                    onChange={(e) => updatePublication(idx, { year: e.target.value })}
                    placeholder="e.g. 2024"
                    className="w-full px-3 py-2 text-xs font-mono border border-[#D8D0C1] bg-white focus:outline-none focus:border-[#0B192C]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#0B192C] mb-1">
                  Citation / DOI / Reference URL (Optional)
                </label>
                <input
                  value={pub.citationOrUrl}
                  onChange={(e) => updatePublication(idx, { citationOrUrl: e.target.value })}
                  placeholder="e.g. Vol. 12 Ind. J. Const. L. 44 or https://doi.org/..."
                  className="w-full px-3 py-2 text-xs font-mono border border-[#D8D0C1] bg-white focus:outline-none focus:border-[#0B192C]"
                />
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="cv-achievements" className="block text-xs font-medium text-[#0B192C] mb-1">
              Academic Achievements &amp; Honors
            </label>
            <textarea
              id="cv-achievements"
              rows={2}
              value={value.achievements}
              onChange={(e) => updateField('achievements', e.target.value)}
              placeholder="Fellowships, moot court judging, editorial awards, or scholarships..."
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
          <div>
            <label htmlFor="cv-orcid" className="block text-xs font-medium text-[#0B192C] mb-1">
              ORCID iD (Optional)
            </label>
            <input
              id="cv-orcid"
              value={value.orcid}
              onChange={(e) => updateField('orcid', e.target.value)}
              placeholder="0000-0000-0000-0000"
              className="w-full px-3.5 py-2.5 text-sm font-mono border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
        </div>
      </section>

      {/* 5. Additional Information */}
      <section className="space-y-4">
        <div className="border-b border-[#E5DFD3] pb-2">
          <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#9C7932]">
            Section 05 · Profile &amp; Statement
          </div>
          <h3 className="font-serif text-xl font-semibold text-[#0B192C]">
            Additional Information
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="cv-linkedin" className="block text-xs font-medium text-[#0B192C] mb-1">
              LinkedIn Profile URL (Optional)
            </label>
            <input
              id="cv-linkedin"
              type="url"
              value={value.linkedin}
              onChange={(e) => updateField('linkedin', e.target.value)}
              placeholder="https://www.linkedin.com/in/..."
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
          <div>
            <label htmlFor="cv-scholar" className="block text-xs font-medium text-[#0B192C] mb-1">
              Google Scholar Profile URL (Optional)
            </label>
            <input
              id="cv-scholar"
              type="url"
              value={value.googleScholar}
              onChange={(e) => updateField('googleScholar', e.target.value)}
              placeholder="https://scholar.google.com/citations?user=..."
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="cv-photo-url" className="block text-xs font-medium text-[#0B192C] mb-1">
            Professional Photograph URL — HTTPS (Optional)
          </label>
          <input
            id="cv-photo-url"
            type="url"
            value={value.photoUrl}
            onChange={(e) => updateField('photoUrl', e.target.value)}
            placeholder="https://example.edu/faculty/portrait.jpg"
            className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
          />
          <p className="text-[11px] text-[#5B6676] mt-1">
            Displayed on the public Editorial Board page only if your application is approved and you consent below.
          </p>
        </div>

        <div className="bg-[#FAF8F3] border border-[#E5DFD3] p-4 space-y-2.5 text-xs text-[#27303F]">
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#9C7932]">
            Public Profile &amp; Photograph Consent
          </div>
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={value.publicProfileConsent}
              onChange={(e) => {
                const checked = e.target.checked;
                onChange({
                  ...value,
                  publicProfileConsent: checked,
                  photoConsent: checked ? value.photoConsent : false,
                });
              }}
              className="mt-0.5 accent-[#0B192C]"
            />
            <span>
              I consent to publishing my name, editorial designation, academic qualifications, institution, specialization, biography, research interests, and optional LinkedIn / Google Scholar / ORCID links on the public Editorial Board page if approved. Private CV files, email address, and phone number are never published.
            </span>
          </label>
          <label
            className={`flex items-start gap-2.5 ${
              value.publicProfileConsent ? 'cursor-pointer' : 'opacity-60 cursor-not-allowed'
            }`}
          >
            <input
              type="checkbox"
              disabled={!value.publicProfileConsent}
              checked={value.photoConsent}
              onChange={(e) => updateField('photoConsent', e.target.checked)}
              className="mt-0.5 accent-[#0B192C]"
            />
            <span>
              I also consent to displaying my professional photograph (if provided and approved) alongside my public Editorial Board profile.
            </span>
          </label>
        </div>

        <div>
          <label htmlFor="cv-bio" className="block text-xs font-medium text-[#0B192C] mb-1">
            Short Professional Biography {requireStructuredFields ? '*' : '(Optional with CV upload)'}
          </label>
          <textarea
            id="cv-bio"
            required={requireStructuredFields}
            rows={3}
            value={value.biography}
            onChange={(e) => updateField('biography', e.target.value)}
            placeholder="Summarize your scholarly trajectory, areas of legal expertise, and editorial service (min. 20 characters)..."
            className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
          />
        </div>

        <div>
          <label htmlFor="cv-motivation" className="block text-xs font-medium text-[#0B192C] mb-1">
            Motivation for Joining Aequivara Editorial Board {requireStructuredFields ? '*' : '(Optional with CV upload)'}
          </label>
          <textarea
            id="cv-motivation"
            required={requireStructuredFields}
            rows={4}
            value={value.motivation}
            onChange={(e) => updateField('motivation', e.target.value)}
            placeholder="Describe why you wish to serve on the Aequivara International Law Review Editorial Board and your peer-review standards (min. 20 characters)..."
            className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
          />
        </div>
      </section>
    </div>
  );
}
