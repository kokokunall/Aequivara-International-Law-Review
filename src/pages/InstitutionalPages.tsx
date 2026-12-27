import React, { useEffect, useState } from 'react';
import { ExternalLink, Mail } from 'lucide-react';
import {
  BRAND,
  EDITORIAL_PERMISSION_LABELS,
  LEGAL_CATEGORIES,
  type EditorialPermission,
} from '../lib/constants';
import { apiRequest } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';
import { useApp } from '../context/AppContext';
import { AequivaraMonogram } from '../components/BrandMark';
import {
  buildContactEmailLinks,
  validateContactForm,
} from '../lib/submissionHelpers';
import { subscribePublishedEditorialBoardProfiles } from '../lib/editorialService';
import type { EditorialBoardProfile } from '../lib/editorialTypes';
import { groupEditorialBoardByHierarchy } from '../lib/editorialUtils';

function PageFrame({
  kicker,
  title,
  subtitle,
  children,
}: {
  kicker: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
      <div className="border-b border-[#E5DFD3] pb-8 space-y-3">
        <p className="text-xs font-mono tracking-[0.2em] uppercase text-[#9C7932]">{kicker}</p>
        <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#0B192C] leading-tight">
          {title}
        </h1>
        {subtitle && <p className="text-base text-[#333D4B] max-w-3xl leading-relaxed">{subtitle}</p>}
      </div>
      <div className="space-y-8 text-sm sm:text-base text-[#333D4B] leading-[1.8]">{children}</div>
    </div>
  );
}

export function AboutPage() {
  const { bootstrap, navigate } = useApp();
  useEffect(() => {
    applySeoMetadata({
      title: 'About Aequivara International Law Review',
      description: `Learn about ${BRAND.fullName} (${BRAND.abbreviation}), published by ${BRAND.publisher} and founded by ${BRAND.founder}.`,
      path: '/about',
    });
  }, []);

  return (
    <PageFrame
      kicker="About the Journal"
      title={`About ${BRAND.fullName} (${BRAND.abbreviation})`}
      subtitle={BRAND.heroSupport}
    >
      <div className="bg-white border border-[#E5DFD3] p-8 space-y-5">
        <p>
          <strong>{BRAND.fullName} ({BRAND.abbreviation})</strong> is an international academic legal
          research journal and scholarly publishing platform published by{' '}
          <strong>{BRAND.publisher}</strong> and founded by <strong>{BRAND.founder}</strong>.
          Conceived with the motto <em>“{BRAND.tagline}”</em>, the journal provides a disciplined,
          internationally presentable forum for original legal scholarship, jurisprudential inquiry,
          statutory commentary, and contemporary legal analysis.
        </p>
        <p>
          As an academic research community, Aequivara is dedicated to:
        </p>
        <ul className="space-y-2 list-disc pl-5 text-sm text-[#333D4B]">
          <li>Promoting quality legal research across domestic, comparative, and international domains.</li>
          <li>Encouraging thoughtful, evidence-based scholarly discussion on evolving legal frameworks.</li>
          <li>Supporting legal researchers and academic contributors through structured editorial guidance.</li>
          <li>Publishing original legal scholarship, research papers, case commentaries, and analytical articles.</li>
          <li>Connecting researchers, academics, and legal professionals within a unified publishing community.</li>
        </ul>
        <p>
          We welcome contributions from legal academics, advocates, judicial clerks, researchers,
          policy analysts, and law students across jurisdictions. Every submission is evaluated
          solely on originality, analytical soundness, and contribution to legal thought.
        </p>
      </div>

      <div className="bg-white border border-[#E5DFD3] p-8">
        <h2 className="font-serif text-2xl font-semibold text-[#0B192C] mb-5">
          Official Publication Profile
        </h2>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-8 text-sm">
          <div>
            <dt className="text-xs font-mono uppercase text-[#5B6676]">Official Journal Name</dt>
            <dd className="font-semibold text-[#0B192C] mt-0.5">{BRAND.fullName}</dd>
          </div>
          <div>
            <dt className="text-xs font-mono uppercase text-[#5B6676]">Official Abbreviation</dt>
            <dd className="font-semibold text-[#0B192C] mt-0.5">{BRAND.abbreviation}</dd>
          </div>
          <div>
            <dt className="text-xs font-mono uppercase text-[#5B6676]">Publishing Organisation</dt>
            <dd className="font-semibold text-[#0B192C] mt-0.5">{BRAND.publisher}</dd>
          </div>
          <div>
            <dt className="text-xs font-mono uppercase text-[#5B6676]">Founder &amp; Publisher</dt>
            <dd className="font-semibold text-[#0B192C] mt-0.5">{BRAND.founder}</dd>
          </div>
          <div>
            <dt className="text-xs font-mono uppercase text-[#5B6676]">Category</dt>
            <dd className="font-semibold text-[#0B192C] mt-0.5">{BRAND.category}</dd>
          </div>
          <div>
            <dt className="text-xs font-mono uppercase text-[#5B6676]">ISSN</dt>
            <dd className="font-semibold text-[#0B192C] mt-0.5">
              {bootstrap?.settings.issnNotice || BRAND.issn}
            </dd>
          </div>
        </dl>
      </div>

      <div className="flex flex-wrap gap-4">
        <button
          type="button"
          onClick={() => navigate('/submit')}
          className="px-6 py-3 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
        >
          Submit Your Research
        </button>
        <button
          type="button"
          onClick={() => navigate('/founder')}
          className="px-6 py-3 text-xs font-medium border border-[#0B192C] text-[#0B192C] cursor-pointer"
        >
          Founder &amp; Publisher Profile
        </button>
      </div>
    </PageFrame>
  );
}

export function AimsScopePage() {
  useEffect(() => {
    applySeoMetadata({
      title: 'Aims & Scope',
      description: `Discover the scholarly scope and 15 legal research categories published by ${BRAND.fullName} (${BRAND.abbreviation}).`,
      path: '/aims-and-scope',
    });
  }, []);

  return (
    <PageFrame
      kicker="Scholarly Mandate"
      title="Aims & Scope"
      subtitle="Advancing doctrinal clarity, comparative legal scholarship, and critical engagement with evolving legal frameworks."
    >
      <div className="bg-white border border-[#E5DFD3] p-8 space-y-4">
        <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">Core Objectives</h2>
        <p>
          {BRAND.fullName} ({BRAND.abbreviation}) aims to foster rigorous, evidence-driven legal
          writing that bridges doctrinal rigor with contemporary legal developments in India and
          across international legal systems.
        </p>
        <ul className="space-y-2 list-disc pl-5 text-sm">
          <li>Publish original research papers, legal articles, legislative analyses, and case notes.</li>
          <li>Maintain transparent double-blind peer review and ethical publishing standards.</li>
          <li>Encourage comparative, interdisciplinary, and jurisprudential scholarship.</li>
          <li>Provide authors permanent, citable publication pages and structured scholarly metadata.</li>
        </ul>
      </div>

      <div className="bg-white border border-[#E5DFD3] p-8 space-y-4">
        <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
          Fifteen Dedicated Legal Research Categories
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
          {LEGAL_CATEGORIES.map((c, i) => (
            <div key={c} className="py-2 border-b border-[#E5DFD3] flex gap-2.5">
              <span className="font-mono text-xs text-[#9C7932] tabular-nums">
                {String(i + 1).padStart(2, '0')}.
              </span>
              <span className="text-[#0B192C] font-medium">{c}</span>
            </div>
          ))}
        </div>
      </div>
    </PageFrame>
  );
}

export function EditorialBoardPage() {
  const { bootstrap, navigate } = useApp();
  const [boardProfiles, setBoardProfiles] = useState<EditorialBoardProfile[]>([]);
  const [boardLoaded, setBoardLoaded] = useState(false);

  useEffect(() => {
    applySeoMetadata({
      title: 'Editorial Board',
      description: `Editorial leadership, governance, and open editorial board applications for ${BRAND.fullName} (${BRAND.abbreviation}).`,
      path: '/editorial-board',
    });
  }, []);

  useEffect(() => {
    const unsub = subscribePublishedEditorialBoardProfiles(
      (items) => {
        setBoardProfiles(items);
        setBoardLoaded(true);
      },
      () => {
        setBoardLoaded(true);
      }
    );
    return () => unsub();
  }, []);

  const hierarchyGroups = groupEditorialBoardByHierarchy(boardProfiles);
  const legacyMembers = (bootstrap?.editorialBoard || []).filter(
    (legacy) =>
      !boardProfiles.some(
        (p) => p.fullName.trim().toLowerCase() === legacy.fullName.trim().toLowerCase()
      )
  );
  const totalCount = boardProfiles.length + legacyMembers.length;

  return (
    <PageFrame
      kicker="Journal Leadership"
      title="Editorial Board"
      subtitle={`Editorial oversight led by ${BRAND.founder}, Founder & Publisher of ${BRAND.publisher}.`}
    >
      <div className="bg-white border border-[#C8A45D]/60 p-8 flex flex-col sm:flex-row gap-6 items-start">
        <div className="w-28 h-36 bg-[#0B192C] border border-[#C8A45D]/50 flex items-center justify-center shrink-0 overflow-hidden">
          {bootstrap?.settings.founderPhotoFileId ? (
            <img
              src={`/api/files/${bootstrap.settings.founderPhotoFileId}`}
              alt={BRAND.founder}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <AequivaraMonogram size={72} variant="navy" />
          )}
        </div>
        <div className="space-y-2.5">
          <div className="text-xs font-mono uppercase tracking-wider text-[#9C7932]">
            {BRAND.founderTitle}
          </div>
          <h2 className="font-serif text-3xl font-semibold text-[#0B192C]">{BRAND.founder}</h2>
          <p className="text-xs font-mono text-[#5B6676]">
            {BRAND.publisher} · {BRAND.fullName} ({BRAND.abbreviation})
          </p>
          <div className="space-y-2.5 text-sm text-[#333D4B] leading-relaxed">
            {(bootstrap?.settings.founderBio || '')
              .split(/\n\n+/)
              .filter(Boolean)
              .map((para, i) => (
                <p key={i}>{para}</p>
              ))}
          </div>
        </div>
      </div>

      <div className="bg-white border border-[#E5DFD3] p-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5DFD3] pb-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
              Appointed Editorial Board &amp; Academic Reviewers
            </h2>
            <p className="text-xs text-[#5B6676] mt-1">
              All listed members are formally appointed and verified by the Founder and have
              consented to public profile display.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/apply-editor')}
            className="px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer whitespace-nowrap shrink-0"
          >
            Apply for Editorial Position
          </button>
        </div>

        {!boardLoaded && totalCount === 0 ? (
          <p className="text-xs text-[#5B6676] py-4">Loading Editorial Board directory...</p>
        ) : totalCount === 0 ? (
          <div className="space-y-3 py-4">
            <p className="text-sm text-[#333D4B]">
              {BRAND.fullName} is actively reviewing applications from qualified legal scholars,
              practitioners, and researchers to serve across our editorial hierarchy — from
              Associate Editors and Legal Research Editors to Academic Reviewers. Approved members
              appear here automatically in order of editorial designation.
            </p>
            <button
              type="button"
              onClick={() => navigate('/apply-editor')}
              className="text-sm font-semibold text-[#0B192C] underline underline-offset-4 hover:text-[#9C7932] cursor-pointer"
            >
              Submit an Editorial Board Application
            </button>
          </div>
        ) : (
          <div className="space-y-10">
            {hierarchyGroups.map((group) => (
              <section key={group.position} className="space-y-4">
                <div className="border-b border-[#C8A45D]/50 pb-2 flex items-baseline justify-between gap-2">
                  <h3 className="font-serif text-xl sm:text-2xl font-semibold text-[#0B192C]">
                    {group.heading}
                  </h3>
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[#9C7932]">
                    {group.members.length}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {group.members.map((member) => (
                    <article
                      key={member.memberId}
                      className="p-6 border border-[#E5DFD3] bg-[#FAF8F3] flex flex-col sm:flex-row gap-5 items-start"
                    >
                      <div className="w-20 h-24 bg-[#0B192C] border border-[#C8A45D]/50 flex items-center justify-center shrink-0 overflow-hidden">
                        {member.photoUrl && member.photoConsent ? (
                          <img
                            src={member.photoUrl}
                            alt={member.fullName}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="font-serif text-xl font-semibold text-[#E8D9B5]">
                            {member.fullName
                              .split(/\s+/)
                              .slice(0, 2)
                              .map((part) => part.charAt(0).toUpperCase())
                              .join('')}
                          </span>
                        )}
                      </div>
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="text-[11px] font-mono uppercase tracking-wider text-[#9C7932]">
                          {member.editorialDesignation}
                        </div>
                        <h4 className="font-serif text-xl font-semibold text-[#0B192C]">
                          {member.fullName}
                        </h4>
                        {member.academicQualifications && (
                          <p className="text-xs font-medium text-[#0B192C]">
                            {member.academicQualifications}
                          </p>
                        )}
                        {member.institution && (
                          <p className="text-xs text-[#5B6676]">{member.institution}</p>
                        )}
                        {member.specialization && (
                          <p className="text-[11px] font-mono text-[#333D4B] pt-0.5">
                            {member.specialization}
                          </p>
                        )}
                        {member.biography && (
                          <p className="text-xs sm:text-sm text-[#333D4B] leading-relaxed pt-1.5 whitespace-pre-line">
                            {member.biography}
                          </p>
                        )}
                        {member.researchInterests && (
                          <p className="text-[11px] text-[#5B6676] pt-1">
                            <strong className="text-[#0B192C]">Research Interests:</strong>{' '}
                            {member.researchInterests}
                          </p>
                        )}
                        {(member.linkedinUrl || member.googleScholarUrl || member.orcidId) && (
                          <div className="flex flex-wrap gap-3 pt-2 text-[11px] font-medium">
                            {member.linkedinUrl && (
                              <a
                                href={member.linkedinUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#0B192C] underline underline-offset-2 hover:text-[#9C7932]"
                              >
                                LinkedIn
                              </a>
                            )}
                            {member.googleScholarUrl && (
                              <a
                                href={member.googleScholarUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#0B192C] underline underline-offset-2 hover:text-[#9C7932]"
                              >
                                Google Scholar
                              </a>
                            )}
                            {member.orcidId && (
                              <a
                                href={`https://orcid.org/${encodeURIComponent(member.orcidId)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-mono text-[#0B192C] underline underline-offset-2 hover:text-[#9C7932]"
                              >
                                ORCID: {member.orcidId}
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ))}

            {legacyMembers.length > 0 && (
              <section className="space-y-4">
                <div className="border-b border-[#C8A45D]/50 pb-2 flex items-baseline justify-between gap-2">
                  <h3 className="font-serif text-xl sm:text-2xl font-semibold text-[#0B192C]">
                    Editorial Board Members
                  </h3>
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[#9C7932]">
                    {legacyMembers.length}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {legacyMembers.map((m) => (
                    <div
                      key={m.id}
                      className="p-6 border border-[#E5DFD3] bg-[#FAF8F3] flex flex-col sm:flex-row gap-5 items-start"
                    >
                      <div className="w-20 h-24 bg-[#0B192C] border border-[#C8A45D]/50 flex flex-col items-center justify-center shrink-0 overflow-hidden">
                        {m.photoFileId ? (
                          <img
                            src={`/api/files/${m.photoFileId}`}
                            alt={m.fullName}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="font-serif text-xl font-semibold text-[#E8D9B5]">
                            {m.fullName
                              .split(/\s+/)
                              .slice(0, 2)
                              .map((part) => part.charAt(0).toUpperCase())
                              .join('')}
                          </span>
                        )}
                      </div>
                      <div className="space-y-1.5 min-w-0">
                        <div className="text-xs font-mono uppercase tracking-wider text-[#9C7932]">
                          {m.role.replace('_', ' ')}
                        </div>
                        <h4 className="font-serif text-xl font-semibold text-[#0B192C]">
                          {m.fullName}
                        </h4>
                        {m.affiliation && <p className="text-xs text-[#5B6676]">{m.affiliation}</p>}
                        {m.permissions.length > 0 && (
                          <p className="text-[11px] font-mono text-[#5B6676]">
                            {m.permissions
                              .map((p) => EDITORIAL_PERMISSION_LABELS[p as EditorialPermission] || p)
                              .join(' · ')}
                          </p>
                        )}
                        {m.bio && (
                          <p className="text-xs sm:text-sm text-[#333D4B] leading-relaxed pt-1.5 whitespace-pre-line">
                            {m.bio}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </PageFrame>
  );
}

export function FounderProfilePage() {
  const { bootstrap, navigate } = useApp();
  const s = bootstrap?.settings;

  useEffect(() => {
    applySeoMetadata({
      title: `${BRAND.founder} — ${BRAND.founderTitle}`,
      description: `Official profile of ${BRAND.founder}, ${BRAND.founderTitle} of ${BRAND.publisher} and ${BRAND.fullName} (${BRAND.abbreviation}).`,
      path: '/founder',
    });
  }, []);

  return (
    <PageFrame
      kicker="Publishing Leadership"
      title={BRAND.founder}
      subtitle={`${BRAND.founderTitle} · ${BRAND.publisher} · ${BRAND.fullName} (${BRAND.abbreviation})`}
    >
      <div className="bg-white border border-[#E5DFD3] p-8 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        <div className="md:col-span-4 space-y-4">
          <div className="aspect-[3/4] bg-[#0B192C] border border-[#C8A45D]/60 flex flex-col items-center justify-center overflow-hidden">
            {s?.founderPhotoFileId ? (
              <img
                src={`/api/files/${s.founderPhotoFileId}`}
                alt={BRAND.founder}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="p-6 text-center space-y-4">
                <AequivaraMonogram size={116} variant="navy" />
                <div className="text-xs font-mono tracking-[0.2em] uppercase text-[#E8D9B5]">
                  {BRAND.founder}
                </div>
                <div className="text-[11px] text-[#94A3B8]">
                  Official Portrait
                </div>
              </div>
            )}
          </div>
          <div className="text-xs text-[#5B6676] space-y-1 font-mono">
            <div>{BRAND.founderTitle}</div>
            <div>{BRAND.publisher}</div>
            <div>{BRAND.fullName}</div>
          </div>
        </div>

        <div className="md:col-span-8 space-y-6">
          <div className="space-y-3">
            <h2 className="font-serif text-3xl font-semibold text-[#0B192C]">Biography</h2>
            <div className="space-y-4 text-base text-[#333D4B] leading-[1.85]">
              {(s?.founderBio || '')
                .split(/\n\n+/)
                .filter(Boolean)
                .map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-y border-[#E5DFD3] py-5">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-[#9C7932]">
                Debut Book
              </div>
              <div className="font-serif text-base font-semibold text-[#0B192C] mt-1">
                It&apos;s Okk Koko – An Incomplete Tale
              </div>
              <div className="text-xs text-[#5B6676] mt-0.5">3,000+ copies sold</div>
            </div>
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-[#9C7932]">
                Published Scholarship
              </div>
              <div className="font-serif text-base font-semibold text-[#0B192C] mt-1">
                10 Published Articles
              </div>
              <div className="text-xs text-[#5B6676] mt-0.5">Law &amp; legal journals</div>
            </div>
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-[#9C7932]">
                Publishing Imprint
              </div>
              <div className="font-serif text-base font-semibold text-[#0B192C] mt-1">
                {BRAND.publisher}
              </div>
              <div className="text-xs text-[#5B6676] mt-0.5">Legal research &amp; publications</div>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="font-serif text-xl font-semibold text-[#0B192C]">
              Verified Professional Links &amp; Editorial Correspondence
            </h3>
            <div className="flex flex-wrap gap-4 text-sm">
              <a
                href={`mailto:${s?.editorialEmail || BRAND.defaultEditorialEmail}`}
                className="inline-flex items-center gap-2 px-4 py-2 border border-[#E5DFD3] bg-[#FAF8F3] text-[#0B192C] hover:border-[#0B192C]"
              >
                <Mail size={14} />
                <span>{s?.editorialEmail || BRAND.defaultEditorialEmail}</span>
              </a>
              {s?.founderWebsite && (
                <a
                  href={s.founderWebsite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 border border-[#E5DFD3] bg-[#FAF8F3] text-[#0B192C] hover:border-[#0B192C]"
                >
                  <span>Author Website</span>
                  <ExternalLink size={14} />
                </a>
              )}
              {s?.founderLinkedin && (
                <a
                  href={s.founderLinkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 border border-[#E5DFD3] bg-[#FAF8F3] text-[#0B192C] hover:border-[#0B192C]"
                >
                  <span>LinkedIn Profile</span>
                  <ExternalLink size={14} />
                </a>
              )}
              {s?.founderOrcid && (
                <a
                  href={s.founderOrcid}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 border border-[#E5DFD3] bg-[#FAF8F3] text-[#0B192C] hover:border-[#0B192C]"
                >
                  <span>ORCID / Author ID</span>
                  <ExternalLink size={14} />
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </PageFrame>
  );
}

export function AuthorGuidelinesPage() {
  const { navigate } = useApp();
  useEffect(() => {
    applySeoMetadata({
      title: 'Author Guidelines — How to Write Research Papers & Legal Blogs',
      description: `Complete writing instructions, formatting rules, citation standards, and submission workflow for Research Papers and Legal Blogs at ${BRAND.fullName} (${BRAND.abbreviation}).`,
      path: '/author-guidelines',
    });
  }, []);

  return (
    <PageFrame
      kicker="Writing & Formatting Manual"
      title="Author Guidelines: Research Papers & Legal Blogs"
      subtitle={`Step-by-step instructions on how to write, structure, format, and cite Research Papers, Legal Articles, and Daily Legal Blogs for ${BRAND.fullName} (${BRAND.abbreviation}).`}
    >
      <div className="bg-white border border-[#E5DFD3] p-8 space-y-6">
        <section className="space-y-2">
          <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
            1. How to Write a Legal Research Paper (4,000–8,000 Words)
          </h2>
          <ul className="list-disc pl-5 space-y-1.5 text-sm">
            <li><strong>Title &amp; Abstract:</strong> Provide a concise, focused title, an informative abstract (200–350 words), and 4–6 legal keywords.</li>
            <li><strong>Section I — Introduction:</strong> Define the core legal question, doctrinal or empirical scope, and research methodology.</li>
            <li><strong>Sections II–IV — Substantive Analysis:</strong> Organize arguments using Roman numerals (I, II, III) and clear subheadings examining constitutional provisions, statutory texts, judicial precedents, and comparative jurisdictions.</li>
            <li><strong>Final Section — Conclusion &amp; Recommendations:</strong> Synthesize findings and propose concrete legislative, judicial, or policy reforms.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
            2. How to Write Legal Articles &amp; Daily Legal Blogs (600–4,000 Words)
          </h2>
          <ul className="list-disc pl-5 space-y-1.5 text-sm">
            <li><strong>Legal Articles &amp; Legislative Analyses (2,000–4,000 words):</strong> Focused analytical commentary on recent statutes, bills, or doctrinal debates.</li>
            <li><strong>Daily Legal News &amp; Legal Blogs (600–2,000 words):</strong> Begin with a 2–3 sentence lead summary explaining the recent judgment, notification, or legal development, followed by concise subheadings, exact section/case citations, and practical legal implications.</li>
            <li><strong>Tone &amp; Clarity:</strong> Keep paragraphs tight (3–5 lines), avoid unnecessary jargon, and link or cite every primary authority.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
            3. Document Formatting, Author Bio &amp; Double-Blind Review
          </h2>
          <ul className="list-disc pl-5 space-y-1.5 text-sm">
            <li><strong>Typography &amp; Layout:</strong> Times New Roman or Garamond, 12 pt body text, 10 pt footnotes, 1.5 line spacing, 1-inch margins on A4 page layout.</li>
            <li><strong>Accepted Files:</strong> Upload manuscripts in <strong>PDF, DOC, or DOCX</strong> format (maximum 15 MB).</li>
            <li><strong>Author / Publisher Bio:</strong> Enter your Author Bio (50–150 words) in the submission portal form—do not include your name inside the manuscript document body so double-blind peer review remains intact.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
            4. Citation &amp; Referencing Standards
          </h2>
          <p className="text-sm">
            Authors may follow uniform <strong>OSCOLA (4th Edition)</strong>,{' '}
            <strong>Bluebook (21st Edition)</strong>, or <strong>ILI citation style</strong>{' '}
            consistently throughout footnotes. All sources must be accurately attributed; plagiarism
            leads to immediate rejection.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
            5. Free Website Publication vs. Optional Paid External Platforms
          </h2>
          <p className="text-sm">
            Website publication on {BRAND.fullName} is <strong>100% Free (₹0)</strong> for accepted
            Research Papers, Legal Articles, and Daily Legal Blogs. Authors may optionally choose
            either an individual platform service (₹249–₹599) or a combined visibility package
            (₹499–₹1,699) separately.
          </p>
        </section>

        <div className="pt-2 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => navigate('/submit')}
            className="px-6 py-3 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
          >
            Proceed to Manuscript Submission
          </button>
          <button
            type="button"
            onClick={() => navigate('/articles')}
            className="px-6 py-3 text-xs font-medium border border-[#0B192C] text-[#0B192C] cursor-pointer"
          >
            Explore Daily Legal News &amp; Blogs
          </button>
        </div>
      </div>
    </PageFrame>
  );
}

export function PolicyDocumentPage({
  type,
}: {
  type:
    | 'ethics'
    | 'peer-review'
    | 'charges'
    | 'privacy'
    | 'terms'
    | 'copyright'
    | 'plagiarism'
    | 'retraction';
}) {
  const { bootstrap, navigate } = useApp();
  const editorialEmail = bootstrap?.settings.editorialEmail || BRAND.defaultEditorialEmail;

  const docs: Record<
    typeof type,
    { path: string; kicker: string; title: string; sections: Array<{ heading: string; body: string }> }
  > = {
    ethics: {
      path: '/publication-ethics',
      kicker: 'Integrity & Standards',
      title: 'Publication Ethics & Malpractice Statement',
      sections: [
        {
          heading: 'Editorial Independence',
          body: `${BRAND.fullName} (${BRAND.abbreviation}), published by ${BRAND.publisher}, evaluates manuscripts exclusively on academic originality, legal reasoning, and clarity—without regard to institutional prestige, gender, nationality, or commercial considerations. Payment for any optional administrative service never influences or guarantees acceptance.`,
        },
        {
          heading: 'Duties of Authors',
          body: 'Authors warrant that submitted works are original, unpublished, not simultaneously under review elsewhere, and free from unattributed copying. All co-authors who made significant scholarly contributions must be listed with their consent.',
        },
        {
          heading: 'Confidentiality & Conflict of Interest',
          body: 'Manuscripts under review are treated as strictly confidential documents. Editors and peer reviewers must disclose any personal, financial, or institutional conflict of interest and recuse themselves where impartiality could be questioned.',
        },
      ],
    },
    'peer-review': {
      path: '/peer-review-policy',
      kicker: 'Editorial Process',
      title: 'Double-Blind Peer Review Policy',
      sections: [
        {
          heading: '1. Initial Editorial Screening',
          body: 'Upon submission, each manuscript receives a unique tracking ID (AILR-MS-YYYY-XXXX) and is screened for scope alignment, formatting completeness, and originality.',
        },
        {
          heading: '2. Double-Blind Peer Review',
          body: 'Eligible manuscripts are assigned to subject-matter reviewers and section editors. Reviewer identities are concealed from authors, and author identities are hidden from assigned reviewers during evaluation to preserve impartial academic critique.',
        },
        {
          heading: '3. Editorial Recommendation & Founder Final Approval',
          body: 'Editors may request revisions or forward a recommendation to Founder & Publisher Kunal Koko inside the Publication Approval Centre. No manuscript becomes publicly visible until formal final approval is completed.',
        },
      ],
    },
    charges: {
      path: '/publication-charges',
      kicker: 'Fee Transparency',
      title: 'Publication Charges: Free Website & Optional Paid Platforms',
      sections: [
        {
          heading: '1. Website Publication on Aequivara International Law Review — FREE (₹0)',
          body: `Submitting, peer-reviewing, and publishing accepted Research Papers, Legal Articles, and Daily Legal Blogs directly on the ${BRAND.fullName} (${BRAND.abbreviation}) website is 100% FREE (₹0). Every published work receives an official article webpage, professionally formatted Journal PDF, academic citations, and a publication certificate at zero fee.`,
        },
        {
          heading: '2. Optional Platform Assistance Services & Packages (₹249 – ₹1,699)',
          body: `While website publication is free, external platform assistance is an optional paid service provided by ${BRAND.publisher}. Individual Platform Services: SSRN Submission Assistance (₹599), Academia.edu Upload Assistance (₹299), Scribd Upload Assistance (₹249), Zenodo Repository Assistance (₹399), Figshare Repository Assistance (₹399), and Google Scholar Discoverability Guidance (₹249 — guidance only, not guaranteed indexing). Combined Visibility Packages: Academic Sharing Package (₹499 — Academia.edu + Scribd), Research Repository Package (₹699 — Zenodo + Figshare), Research Submission Package (₹1,099 — SSRN + Zenodo + Figshare), and Complete Research Visibility Package (₹1,699, Recommended — all six services). Crossref DOI Registration Assistance is a publisher-level service (not an individual author upload service) listed strictly as Coming Soon and is not included in any paid package. All prices represent Aequivara's assistance charges, not official platform fees, and do not guarantee publication, acceptance, indexing, or Google Scholar listing. Authors can pay directly via UPI QR Code, UPI App (${BRAND.upiId}), or Bank Transfer (IMPS/NEFT) and submit their UTR/payment proof for verification.`,
        },
        {
          heading: '3. Strict Editorial Independence — No Payment for Acceptance',
          body: `${BRAND.fullName} (${BRAND.abbreviation}) never sells acceptance, fast-track guarantees, or favourable peer-review outcomes. Choosing Free Website Publication or the optional external platform visibility service has zero effect on editorial evaluation.`,
        },
      ],
    },
    privacy: {
      path: '/privacy-policy',
      kicker: 'Legal Governance',
      title: 'Privacy Policy',
      sections: [
        {
          heading: 'Information Collected',
          body: `${BRAND.fullName} collects only the information needed to operate author accounts, peer review, editorial applications, and optional author services: name, email address, institutional affiliation, submitted manuscripts, and communication records.`,
        },
        {
          heading: 'Access & Confidentiality',
          body: 'Unpublished manuscripts, CVs, and author records are stored privately and accessible only to the submitting author, assigned editorial reviewers, and the Founder. We do not sell user email addresses or personal data to third parties.',
        },
        {
          heading: 'Contact for Data Requests',
          body: `For account deletion, correction, or privacy inquiries, write to the Editorial Office at ${editorialEmail}.`,
        },
      ],
    },
    terms: {
      path: '/terms',
      kicker: 'Legal Governance',
      title: 'Terms & Conditions',
      sections: [
        {
          heading: 'Use of Platform',
          body: `By accessing ${BRAND.fullName} (${BRAND.abbreviation}), operated by ${BRAND.publisher}, users agree to submit only lawful, original academic material and refrain from unauthorized access attempts, automated scraping, or spam.`,
        },
        {
          heading: 'Editorial Discretion',
          body: 'All publication, revision, scheduling, and retraction decisions remain at the sole academic discretion of the Editorial Board and Founder & Publisher Kunal Koko.',
        },
        {
          heading: 'Third-Party Platforms',
          body: 'Any external references to SSRN, Academia.edu, or Google Scholar are provided for scholarly awareness. Third-party services operate independently under their own terms.',
        },
      ],
    },
    copyright: {
      path: '/copyright-policy',
      kicker: 'Rights & Licensing',
      title: 'Copyright Policy',
      sections: [
        {
          heading: 'Author Originality & Grant of Rights',
          body: `Authors retain moral rights to their scholarship and grant ${BRAND.publisher} / ${BRAND.fullName} a non-exclusive publishing right to publish, archive, distribute, and display the final published work with full attribution.`,
        },
        {
          heading: 'Third-Party Permissions',
          body: 'Authors are responsible for obtaining any required permissions for third-party tables, figures, or extended excerpts included in their manuscript.',
        },
      ],
    },
    plagiarism: {
      path: '/plagiarism-policy',
      kicker: 'Originality Assurance',
      title: 'Plagiarism Policy',
      sections: [
        {
          heading: 'Zero Tolerance for Academic Dishonesty',
          body: `${BRAND.fullName} enforces a strict zero-tolerance policy against plagiarism, self-plagiarism, fabricated citations, and unattributed paraphrasing.`,
        },
        {
          heading: 'Actions Upon Detection',
          body: 'Manuscripts found to contain unattributed copying during screening or review are immediately rejected or returned for mandatory citation remediation. Post-publication discoveries trigger our formal Retraction Policy.',
        },
      ],
    },
    retraction: {
      path: '/retraction-policy',
      kicker: 'Scholarly Record',
      title: 'Retraction & Correction Policy',
      sections: [
        {
          heading: 'Grounds for Retraction',
          body: 'Published papers may be corrected or retracted if credible evidence establishes plagiarism, redundant publication, authorship misconduct, or fundamental legal/factual misrepresentation.',
        },
        {
          heading: 'Transparent Archival Notice',
          body: `Concerns regarding published content may be reported confidentially to ${editorialEmail}. Where retraction is warranted, a clear archival notice is recorded in the journal audit trail.`,
        },
      ],
    },
  };

  const doc = docs[type];

  useEffect(() => {
    applySeoMetadata({
      title: doc.title,
      description: `${doc.title} of ${BRAND.fullName} (${BRAND.abbreviation}), published by ${BRAND.publisher}.`,
      path: doc.path,
    });
  }, [doc]);

  return (
    <PageFrame kicker={doc.kicker} title={doc.title}>
      <div className="bg-white border border-[#E5DFD3] p-8 space-y-8">
        {doc.sections.map((s) => (
          <section key={s.heading} className="space-y-2">
            <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">{s.heading}</h2>
            <p className="text-sm sm:text-base text-[#333D4B] leading-[1.8]">{s.body}</p>
          </section>
        ))}
        {type === 'charges' && (
          <div className="pt-2">
            <button
              type="button"
              onClick={() => navigate('/visibility-assistance')}
              className="px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
            >
              View Platform Assistance Services &amp; Packages (From ₹249)
            </button>
          </div>
        )}
      </div>
    </PageFrame>
  );
}

export function ContactPage() {
  const { bootstrap } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [prepared, setPrepared] = useState<{
    gmailUrl: string;
    mailtoUrl: string;
    subject: string;
  } | null>(null);

  const editorialEmail = bootstrap?.settings.editorialEmail || BRAND.defaultEditorialEmail;

  useEffect(() => {
    applySeoMetadata({
      title: 'Contact Us',
      description: `Contact the Editorial Office of ${BRAND.fullName} (${BRAND.abbreviation}) and ${BRAND.publisher}.`,
      path: '/contact',
    });
  }, []);

  const prepareValidatedLinks = () => {
    const check = validateContactForm({ name, email, subject, message });
    if (!check.ok) {
      setError(check.error);
      setPrepared(null);
      return null;
    }
    setError('');
    const links = buildContactEmailLinks({
      recipientEmail: editorialEmail,
      ...check.data,
    });
    setPrepared({
      gmailUrl: links.gmailUrl,
      mailtoUrl: links.mailtoUrl,
      subject: links.subject,
    });
    return links;
  };

  const openAnchorLink = (href: string, newTab: boolean) => {
    const link = document.createElement('a');
    link.href = href;
    if (newTab) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const links = prepareValidatedLinks();
    if (!links) return;
    openAnchorLink(links.gmailUrl, true);
  };

  const handleMailtoFallback = () => {
    const links = prepareValidatedLinks();
    if (!links) return;
    openAnchorLink(links.mailtoUrl, false);
  };

  return (
    <PageFrame
      kicker="Editorial Office"
      title="Contact Us"
      subtitle={`Direct correspondence for manuscript inquiries, publication ethics, editorial board matters, and ${BRAND.publisher}.`}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 bg-[#0B192C] text-[#FAF8F3] border border-[#C8A45D]/50 p-7 space-y-5">
          <h2 className="font-serif text-2xl font-semibold text-[#FAF8F3]">
            Editorial Correspondence
          </h2>
          <dl className="space-y-4 text-sm">
            <div>
              <dt className="text-xs font-mono uppercase text-[#C8A45D]">Journal</dt>
              <dd className="mt-0.5">{BRAND.fullName} ({BRAND.abbreviation})</dd>
            </div>
            <div>
              <dt className="text-xs font-mono uppercase text-[#C8A45D]">Publisher</dt>
              <dd className="mt-0.5">{BRAND.publisher}</dd>
            </div>
            <div>
              <dt className="text-xs font-mono uppercase text-[#C8A45D]">Founder &amp; Publisher</dt>
              <dd className="mt-0.5">{BRAND.founder}</dd>
            </div>
            <div>
              <dt className="text-xs font-mono uppercase text-[#C8A45D]">Editorial Email</dt>
              <dd className="mt-0.5">
                <a href={`mailto:${editorialEmail}`} className="underline text-[#E8D9B5]">
                  {editorialEmail}
                </a>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-mono uppercase text-[#C8A45D]">ISSN</dt>
              <dd className="mt-0.5">{bootstrap?.settings.issnNotice || BRAND.issn}</dd>
            </div>
          </dl>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E5DFD3] p-7">
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {error && (
              <div
                role="alert"
                className="p-3 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]"
              >
                {error}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="c-name" className="block text-xs font-medium text-[#0B192C] mb-1">
                  Full Name *
                </label>
                <input
                  id="c-name"
                  required
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (prepared) setPrepared(null);
                  }}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                />
              </div>
              <div>
                <label htmlFor="c-email" className="block text-xs font-medium text-[#0B192C] mb-1">
                  Email Address *
                </label>
                <input
                  id="c-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (prepared) setPrepared(null);
                  }}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                />
              </div>
            </div>
            <div>
              <label htmlFor="c-subj" className="block text-xs font-medium text-[#0B192C] mb-1">
                Subject *
              </label>
              <input
                id="c-subj"
                required
                value={subject}
                onChange={(e) => {
                  setSubject(e.target.value);
                  if (prepared) setPrepared(null);
                }}
                className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              />
            </div>
            <div>
              <label htmlFor="c-msg" className="block text-xs font-medium text-[#0B192C] mb-1">
                Message *
              </label>
              <textarea
                id="c-msg"
                required
                rows={5}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (prepared) setPrepared(null);
                }}
                className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              />
            </div>

            <p className="text-xs text-[#5B6676] leading-relaxed">
              Your email application will open with your message prepared. Please review and send
              it.
            </p>

            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 pt-1">
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
              >
                <Mail size={14} className="shrink-0" />
                <span>Send Message via Email</span>
                <ExternalLink size={12} className="shrink-0" />
              </button>
              <button
                type="button"
                onClick={handleMailtoFallback}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-xs font-medium border border-[#0B192C]/30 bg-white text-[#0B192C] hover:border-[#0B192C] cursor-pointer"
              >
                <span>Use Default Email App Instead</span>
              </button>
            </div>

            {prepared && (
              <div
                role="status"
                className="mt-2 p-4 bg-[#FAF6EC] border border-[#E5D7B5] text-xs text-[#333D4B] space-y-2.5"
              >
                <p className="font-medium text-[#0B192C]">
                  Email draft prepared for{' '}
                  <span className="font-mono break-all">{editorialEmail}</span> — not sent yet.
                </p>
                <p className="text-[#5B6676] leading-relaxed">
                  If Gmail did not open automatically, choose an option below to review and send
                  your message:
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-0.5">
                  <a
                    href={prepared.gmailUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-[#0B192C] underline underline-offset-4 hover:text-[#9C7932]"
                  >
                    <span>Open Gmail Compose</span>
                    <ExternalLink size={11} />
                  </a>
                  <a
                    href={prepared.mailtoUrl}
                    className="inline-flex items-center gap-1.5 font-medium text-[#333D4B] underline underline-offset-4 hover:text-[#0B192C]"
                  >
                    <span>Open Default Email App (mailto)</span>
                  </a>
                </div>
              </div>
            )}
          </form>
        </div>
      </div>
    </PageFrame>
  );
}

export function InternshipsPage() {
  const { showNotice } = useApp();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [institution, setInstitution] = useState('');
  const [track, setTrack] = useState('Editorial & Legal Research Internship');
  const [submitting, setSubmitting] = useState(false);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    applySeoMetadata({
      title: 'Legal Research & Editorial Internships — Coming Soon',
      description: `Upcoming academic legal research, editorial, and daily legal news internships at ${BRAND.fullName} (${BRAND.abbreviation}) and ${BRAND.publisher}.`,
      path: '/internships',
    });
  }, []);

  const handleNotify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/public/internships/notify', {
        method: 'POST',
        body: { fullName, email, institution, track },
      });
      setJoined(true);
      setFullName('');
      setEmail('');
      setInstitution('');
      showNotice('success', res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register for notifications.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageFrame
      kicker="Academic Training & Fellowships · Coming Soon"
      title="Aequivara International Law Review Internships"
      subtitle={`Structured remote legal research, editorial copy-editing, and daily legal news internships under ${BRAND.publisher} are launching soon.`}
    >
      <div className="bg-[#0B192C] text-[#FAF8F3] border border-[#C8A45D]/60 p-8 sm:p-10 space-y-4">
        <div className="flex flex-wrap items-center gap-x-3 text-xs font-mono uppercase tracking-[0.2em] text-[#C8A45D]">
          <span>Status: Coming Soon</span>
          <span aria-hidden="true">·</span>
          <span>Inaugural Cohort 2026</span>
        </div>
        <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#FAF8F3]">
          Applications Opening Soon for Law Students &amp; Early Researchers
        </h2>
        <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed max-w-3xl">
          {BRAND.fullName} ({BRAND.abbreviation}) is finalizing its structured internship programme
          designed to mentor law students in doctrinal legal writing, OSCOLA/Bluebook citation
          verification, peer-review administration, and daily judicial reporting. Register your
          interest below to be notified the moment applications open.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          {
            title: 'Editorial & Legal Research Internship',
            desc: 'Assist editors with citation checking (OSCOLA / Bluebook), manuscript formatting, and doctrinal research across our 15 legal categories.',
          },
          {
            title: 'Daily Legal News & Blog Desk',
            desc: 'Track Supreme Court, High Court, and legislative developments to draft concise, accurate daily legal briefs and analytical blogs.',
          },
          {
            title: 'Scholarly Publication & Outreach',
            desc: 'Support academic metadata preparation, issue compilation, call-for-papers outreach, and journal archival indexing readiness.',
          },
        ].map((item, idx) => (
          <div key={item.title} className="bg-white border border-[#E5DFD3] p-6 space-y-2.5">
            <div className="text-xs font-mono uppercase tracking-wider text-[#9C7932]">
              Track 0{idx + 1} · Coming Soon
            </div>
            <h3 className="font-serif text-xl font-semibold text-[#0B192C]">{item.title}</h3>
            <p className="text-xs text-[#333D4B] leading-relaxed">{item.desc}</p>
          </div>
        ))}
      </div>

      <div className="bg-white border border-[#C8A45D] p-8 space-y-5">
        <div className="border-b border-[#E5DFD3] pb-4">
          <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#9C7932]">
            Early Notification Waitlist
          </p>
          <h2 className="font-serif text-2xl font-semibold text-[#0B192C] mt-1">
            Notify Me When Internship Applications Open
          </h2>
        </div>

        {joined ? (
          <div className="p-5 bg-[#FAF8F3] border border-[#0B192C] text-sm text-[#0B192C] space-y-3">
            <p>
              <strong>You are on the list.</strong> We have recorded your interest for the upcoming{' '}
              {BRAND.fullName} Internship cohort and will notify you via email when applications
              officially open.
            </p>
            <button
              type="button"
              onClick={() => setJoined(false)}
              className="px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
            >
              Register Another Applicant
            </button>
          </div>
        ) : (
          <form onSubmit={handleNotify} className="space-y-4">
            {error && (
              <div className="p-3 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
                {error}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="int-name" className="block text-xs font-medium text-[#0B192C] mb-1">
                  Full Name *
                </label>
                <input
                  id="int-name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                />
              </div>
              <div>
                <label htmlFor="int-email" className="block text-xs font-medium text-[#0B192C] mb-1">
                  Email Address *
                </label>
                <input
                  id="int-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                />
              </div>
              <div>
                <label htmlFor="int-inst" className="block text-xs font-medium text-[#0B192C] mb-1">
                  Law School / University
                </label>
                <input
                  id="int-inst"
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  placeholder="e.g. Faculty of Law / NLU / LL.B. Year"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                />
              </div>
              <div>
                <label htmlFor="int-track" className="block text-xs font-medium text-[#0B192C] mb-1">
                  Preferred Upcoming Track
                </label>
                <select
                  id="int-track"
                  value={track}
                  onChange={(e) => setTrack(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3]"
                >
                  <option value="Editorial & Legal Research Internship">
                    Editorial &amp; Legal Research Internship
                  </option>
                  <option value="Daily Legal News & Blog Desk">
                    Daily Legal News &amp; Blog Desk
                  </option>
                  <option value="Scholarly Publication & Outreach">
                    Scholarly Publication &amp; Outreach
                  </option>
                </select>
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Saving...' : 'Notify Me When Applications Open'}
            </button>
          </form>
        )}
      </div>
    </PageFrame>
  );
}
