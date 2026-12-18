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
          <strong>{BRAND.fullName} ({BRAND.abbreviation})</strong> is an independent academic legal
          research journal published by <strong>{BRAND.publisher}</strong> and founded by{' '}
          <strong>{BRAND.founder}</strong>. Conceived with the motto{' '}
          <em>“{BRAND.tagline}”</em>, the journal provides a disciplined, internationally
          presentable platform for original legal research, jurisprudential inquiry, statutory
          commentary, and contemporary legal analysis.
        </p>
        <p>
          We welcome rigorous contributions from legal academics, advocates, judicial clerks,
          researchers, policy analysts, and law students across jurisdictions. Every submission is
          evaluated solely on originality, analytical soundness, and contribution to legal thought.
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
          {(() => {
            const issnVal = (bootstrap?.settings.issnNotice || BRAND.issn || '').trim();
            if (!issnVal || /to be assigned/i.test(issnVal)) return null;
            return (
              <div>
                <dt className="text-xs font-mono uppercase text-[#5B6676]">ISSN</dt>
                <dd className="font-semibold text-[#0B192C] mt-0.5">{issnVal}</dd>
              </div>
            );
          })()}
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
          {BRAND.fullName} ({BRAND.abbreviation}) aims to foster independent, evidence-driven legal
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
  const members = bootstrap?.editorialBoard || [];

  useEffect(() => {
    applySeoMetadata({
      title: 'Editorial Board',
      description: `Editorial leadership, governance, and open editorial board applications for ${BRAND.fullName} (${BRAND.abbreviation}).`,
      path: '/editorial-board',
    });
  }, []);

  return (
    <PageFrame
      kicker="Journal Leadership"
      title="Editorial Board"
      subtitle={`Independent editorial oversight led by ${BRAND.founder}, Founder & Publisher of ${BRAND.publisher}.`}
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
            <AequivaraMonogram size={44} variant="navy" />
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

      <div className="bg-white border border-[#E5DFD3] p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5DFD3] pb-4">
          <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
            Appointed Editorial Board &amp; Peer Reviewers
          </h2>
          <button
            type="button"
            onClick={() => navigate('/apply-editor')}
            className="px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer whitespace-nowrap shrink-0"
          >
            Apply for Editorial Position
          </button>
        </div>

        {members.length === 0 ? (
          <div className="space-y-3 py-4">
            <p className="text-sm text-[#333D4B]">
              {BRAND.fullName} is actively reviewing applications from qualified legal scholars,
              practitioners, and researchers to serve as Managing Editors, Section Editors, and Peer
              Reviewers. All board members listed here are formally appointed and verified by the
              Founder—and once appointed, their portrait photograph and biography appear here
              automatically.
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {members.map((m) => (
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
                  <h3 className="font-serif text-xl font-semibold text-[#0B192C]">{m.fullName}</h3>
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
                <AequivaraMonogram size={68} variant="navy" />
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
              <div className="text-xs text-[#5B6676] mt-0.5">Independent academic press</div>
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
            <div className="pt-2">
              <button
                type="button"
                onClick={() => navigate('/founder-console')}
                className="px-4 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] editorial-transition cursor-pointer"
              >
                Open Private Founder Console
              </button>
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
            the paid ₹399 External Platform Visibility Assistance service separately.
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
          heading: '2. External Academic Platform Visibility Assistance — ₹399 per Every 7 Platforms',
          body: `While website publication is free, external academic platform preparation and repository assistance is an optional paid service provided by ${BRAND.publisher} at ₹399 per batch of 7 academic platforms (1–7 platforms: ₹399, 8–14 platforms: ₹798, 15–21 platforms: ₹1,197). Authors can pay directly via UPI QR Code, UPI App (${BRAND.upiId}), or Bank Transfer (IMPS/NEFT) and submit their UTR/payment proof for verification.`,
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
              View Optional Research Visibility Assistance (₹399)
            </button>
          </div>
        )}
      </div>
    </PageFrame>
  );
}

export function ContactPage() {
  const { bootstrap, showNotice } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const editorialEmail = bootstrap?.settings.editorialEmail || BRAND.defaultEditorialEmail;

  useEffect(() => {
    applySeoMetadata({
      title: 'Contact Us',
      description: `Contact the Editorial Office of ${BRAND.fullName} (${BRAND.abbreviation}) and ${BRAND.publisher}.`,
      path: '/contact',
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await apiRequest('/api/public/contact', {
        method: 'POST',
        body: { name, email, subject, message },
      });
      setSent(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
      showNotice('success', 'Your message has been delivered to the Editorial Office.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSubmitting(false);
    }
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
            {(() => {
              const issnVal = (bootstrap?.settings.issnNotice || BRAND.issn || '').trim();
              if (!issnVal || /to be assigned/i.test(issnVal)) return null;
              return (
                <div>
                  <dt className="text-xs font-mono uppercase text-[#C8A45D]">ISSN</dt>
                  <dd className="mt-0.5">{issnVal}</dd>
                </div>
              );
            })()}
          </dl>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E5DFD3] p-7">
          {sent ? (
            <div className="space-y-4 py-6">
              <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
                Inquiry Received
              </h2>
              <p className="text-sm text-[#333D4B]">
                Thank you for writing to {BRAND.fullName}. Your inquiry has been logged and the
                Founder &amp; Editorial Office have been notified.
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
              >
                Send Another Inquiry
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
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
                    onChange={(e) => setName(e.target.value)}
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
                    onChange={(e) => setEmail(e.target.value)}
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
                  onChange={(e) => setSubject(e.target.value)}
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
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Sending...' : 'Send Message to Editorial Office'}
              </button>
            </form>
          )}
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
