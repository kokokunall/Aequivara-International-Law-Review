import React, { useEffect } from 'react';
import { ArrowRight, BookOpen, Download, FileText, Scale, ShieldCheck } from 'lucide-react';
import { BRAND, CONTENT_TYPE_LABELS, LEGAL_CATEGORIES } from '../lib/constants';
import { resolveAssetUrl } from '../lib/api';
import { applySeoMetadata } from '../lib/seo';
import { useApp } from '../context/AppContext';
import { JournalCover, AequivaraMonogram } from '../components/BrandMark';

const HERO_IMG = resolveAssetUrl('src/assets/images/hero_jurisprudence_hall_1797370218031.jpg');
const EDITORIAL_IMG = resolveAssetUrl('src/assets/images/editorial_law_volumes_1797370219228.jpg');

export function HomePage() {
  const { bootstrap, navigate } = useApp();

  useEffect(() => {
    applySeoMetadata({
      title: `${BRAND.fullName} (${BRAND.abbreviation}) — ${BRAND.tagline}`,
      description: `${BRAND.fullName} (${BRAND.abbreviation}) is an international academic legal research journal published by ${BRAND.publisher}. ${BRAND.heroSupport}`,
      path: '/',
    });
  }, []);

  const currentIssue =
    bootstrap?.issues.find((i) => i.is_current === 1) || bootstrap?.issues[0] || null;
  const papers = bootstrap?.publishedPapers || [];
  const leadFeature = papers[0] || null;
  const researchPapers = papers.filter((p) => p.content_type === 'research_paper');
  const articlesAndBlogs = papers.filter((p) => p.content_type !== 'research_paper');
  const announcements = bootstrap?.announcements || [];
  const editorialBoard = bootstrap?.editorialBoard || [];
  const settings = bootstrap?.settings;

  return (
    <div>
      {/* 1. MONUMENTAL ASYMMETRIC BROADSHEET HERO */}
      <section className="relative bg-[#06101D] text-[#FAF8F3] overflow-hidden border-b border-[#C8A45D]/40">
        <img
          src={HERO_IMG}
          alt="Classical legal research library hall with limestone columns and brass reading lamps"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-30"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#06101D]/96 via-[#0B192C]/90 to-[#06101D]/75"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Broadsheet Masthead Copy */}
            <div className="lg:col-span-7 space-y-6">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tracking-[0.18em] text-[#E8D9B5] uppercase">
                <span>{BRAND.publisher}</span>
                <span aria-hidden="true">·</span>
                <span>{BRAND.category}</span>
              </div>

              <h1 className="font-serif text-[clamp(2.75rem,4.6vw,4.45rem)] font-semibold tracking-tight text-[#FAF8F3] leading-[1.04]">
                {BRAND.fullName}
              </h1>

              <p className="font-serif italic text-2xl sm:text-3xl text-[#E8D9B5] tracking-wide">
                “{BRAND.tagline}”
              </p>

              <p className="text-base sm:text-lg text-[#E2E8F0] leading-relaxed max-w-2xl">
                {BRAND.heroSupport}
              </p>

              <div className="pt-3 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => navigate('/submit')}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 text-xs sm:text-sm font-semibold tracking-wide bg-[#C8A45D] text-[#06101D] hover:bg-[#D7B877] editorial-transition whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Submit Your Research</span>
                  <ArrowRight size={16} />
                </button>
                <a
                  href="/current-issue"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/current-issue');
                  }}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 text-xs sm:text-sm font-semibold tracking-wide border border-[#E8D9B5]/55 text-[#FAF8F3] hover:bg-white/10 editorial-transition whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Explore Current Issue</span>
                </a>
              </div>

              <div className="pt-4 border-t border-white/15 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-6 gap-y-1.5 text-xs text-[#CBD5E1]">
                <span>Free Website Publication (₹0)</span>
                <span className="hidden sm:inline" aria-hidden="true">·</span>
                <span>Double-Blind Peer Review</span>
                <span className="hidden sm:inline" aria-hidden="true">·</span>
                <span>15 Core Legal Research Domains</span>
              </div>
            </div>

            {/* Right Featured Issue Hardcover Showcase */}
            <div className="lg:col-span-5">
              {currentIssue && (
                <div className="max-w-md lg:ml-auto space-y-4">
                  <JournalCover issue={currentIssue} compact />
                  <div className="flex items-center justify-between gap-4 text-xs text-[#E8D9B5] px-1">
                    <span className="font-mono uppercase tracking-wider text-[#94A3B8]">
                      Current Edition · Open Submissions
                    </span>
                    <a
                      href="/current-issue"
                      onClick={(e) => {
                        e.preventDefault();
                        navigate('/current-issue');
                      }}
                      className="inline-flex items-center gap-1.5 font-medium text-[#E8D9B5] hover:text-[#FAF8F3] underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Open Issue</span>
                      <ArrowRight size={13} />
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. INSTITUTIONAL COLOPHON RIBBON */}
      <section className="bg-white border-b border-[#E4DDD0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 lg:divide-x divide-[#E4DDD0] text-xs">
            {[
              ['Journal', BRAND.fullName, false],
              ['Abbreviation', BRAND.abbreviation, true],
              ['Publisher', BRAND.publisher, false],
              ['Founder & Publisher', BRAND.founder, false],
              ['Review Standard', 'Double-Blind Peer Review', false],
              ['ISSN', settings?.issnNotice || BRAND.issn, true],
            ].map(([label, value, isMono]) => (
              <div key={String(label)} className="py-5 lg:px-5 first:lg:pl-0 last:lg:pr-0">
                <dt className="text-[#5B6676] uppercase tracking-wider font-mono text-[11px]">
                  {label}
                </dt>
                <dd
                  className={`text-[#0B192C] font-semibold mt-1 ${
                    isMono ? 'font-mono tabular-nums' : ''
                  }`}
                >
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* 2B. HOW PUBLISHING WORKS (CLEAR 3-STEP AUTHOR & READER GUIDE) */}
      <section className="bg-[#FAF8F3] border-b border-[#E4DDD0] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-6 border-b border-[#E4DDD0]">
            <div>
              <p className="text-[11px] font-mono tracking-[0.2em] uppercase text-[#9C7932]">
                Editorial Process
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B192C] mt-1">
                From Submission to Open-Access Publication
              </h2>
            </div>
            <a
              href="/author-guidelines"
              onClick={(e) => {
                e.preventDefault();
                navigate('/author-guidelines');
              }}
              className="text-xs font-semibold text-[#0B192C] underline underline-offset-4 hover:text-[#9C7932] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Author &amp; Formatting Manual →
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#E4DDD0] pt-8">
            <div className="pb-6 md:pb-0 md:pr-8 space-y-2.5">
              <div className="font-mono text-[11px] uppercase tracking-widest text-[#9C7932]">
                01 · Manuscript Submission
              </div>
              <h3 className="font-serif text-xl font-semibold text-[#0B192C]">
                Submit Online Without Fees
              </h3>
              <p className="text-xs sm:text-sm text-[#333D4B] leading-relaxed">
                Register with your email and upload your original research paper, legal article, or
                daily legal dispatch in PDF or DOC/DOCX format at zero submission cost.
              </p>
              <button
                type="button"
                onClick={() => navigate('/submit')}
                className="text-xs font-semibold text-[#0B192C] underline underline-offset-4 hover:text-[#9C7932] cursor-pointer"
              >
                Open Submission Portal
              </button>
            </div>

            <div className="py-6 md:py-0 md:px-8 space-y-2.5">
              <div className="font-mono text-[11px] uppercase tracking-widest text-[#9C7932]">
                02 · Double-Blind Peer Review
              </div>
              <h3 className="font-serif text-xl font-semibold text-[#0B192C]">
                Merit-Based Legal Evaluation
              </h3>
              <p className="text-xs sm:text-sm text-[#333D4B] leading-relaxed">
                Every submission is anonymized and reviewed by the editorial board for doctrinal
                rigor, originality, and OSCOLA or Bluebook citation precision.
              </p>
              <a
                href="/peer-review-policy"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/peer-review-policy');
                }}
                className="text-xs font-semibold text-[#0B192C] underline underline-offset-4 hover:text-[#9C7932] cursor-pointer"
              >
                Peer Review Policy
              </a>
            </div>

            <div className="pt-6 md:pt-0 md:pl-8 space-y-2.5">
              <div className="font-mono text-[11px] uppercase tracking-widest text-[#9C7932]">
                03 · Archival Publication
              </div>
              <h3 className="font-serif text-xl font-semibold text-[#0B192C]">
                Free Journal Access &amp; Formatted PDF
              </h3>
              <p className="text-xs sm:text-sm text-[#333D4B] leading-relaxed">
                Accepted works publish free on {BRAND.fullName} with a permanent citable page,
                typeset PDF edition, and official publication certificate.
              </p>
              <a
                href="/publication-charges"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/publication-charges');
                }}
                className="text-xs font-semibold text-[#0B192C] underline underline-offset-4 hover:text-[#9C7932] cursor-pointer"
              >
                Publication Fee Policy
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 3. FLAGSHIP EDITORIAL BROADSHEET (3-TIER SALIENCE + MARGIN RAIL) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#E4DDD0]">
          <div>
            <p className="text-xs font-mono tracking-[0.2em] uppercase text-[#9C7932]">
              Current Scholarship &amp; Editorial Dispatches
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0B192C] mt-1">
              {currentIssue
                ? `Volume ${currentIssue.volume}, Issue ${currentIssue.issue_number} — Front Page`
                : 'Published Legal Scholarship'}
            </h2>
          </div>
          <div className="flex items-center gap-6 text-sm font-medium">
            <a
              href="/archive"
              onClick={(e) => {
                e.preventDefault();
                navigate('/archive');
              }}
              className="text-[#0B192C] underline underline-offset-4 hover:text-[#9C7932] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Research Archive
            </a>
            <a
              href="/articles"
              onClick={(e) => {
                e.preventDefault();
                navigate('/articles');
              }}
              className="text-[#0B192C] underline underline-offset-4 hover:text-[#9C7932] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Daily Legal Blogs
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 pt-10 items-start">
          {/* Main Reading Column (8 cols) */}
          <div className="lg:col-span-8 space-y-12">
            {/* Tier 1: Lead Feature with Classical Drop Cap */}
            {leadFeature && (
              <article className="bg-white border border-[#E4DDD0] p-8 sm:p-10 space-y-5">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono text-[#9C7932] uppercase tracking-wider tabular-nums">
                  <span>Lead Publication</span>
                  <span aria-hidden="true">·</span>
                  <span>{CONTENT_TYPE_LABELS[leadFeature.content_type]}</span>
                  <span aria-hidden="true">·</span>
                  <span>{leadFeature.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#5B6676]">{leadFeature.tracking_id}</span>
                </div>

                <h3 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0B192C] leading-[1.15]">
                  <a
                    href={`/research/${encodeURIComponent(leadFeature.slug)}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(`/research/${encodeURIComponent(leadFeature.slug)}`);
                    }}
                    className="hover:text-[#9C7932] editorial-transition"
                  >
                    {leadFeature.title}
                  </a>
                </h3>

                <p className="text-xs text-[#5B6676]">
                  By <strong className="text-[#0B192C]">{leadFeature.author_name}</strong>
                  {leadFeature.author_affiliation ? ` · ${leadFeature.author_affiliation}` : ''}
                </p>

                <div className="pt-4 border-t border-[#E4DDD0]">
                  <p className="text-sm sm:text-base text-[#333D4B] leading-[1.8] max-w-2xl first-letter:text-5xl first-letter:font-serif first-letter:font-semibold first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:leading-[0.85] first-letter:text-[#0B192C]">
                    {leadFeature.abstract}
                  </p>
                </div>

                <div className="pt-4 flex flex-wrap items-center gap-5 text-xs font-semibold">
                  <a
                    href={`/research/${encodeURIComponent(leadFeature.slug)}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(`/research/${encodeURIComponent(leadFeature.slug)}`);
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] editorial-transition cursor-pointer"
                  >
                    <span>Read Full Paper</span>
                    <ArrowRight size={14} />
                  </a>
                  {!bootstrap?.isStaticFallback && leadFeature.source !== 'firestore' && (
                    <a
                      href={`/api/public/papers/${encodeURIComponent(leadFeature.slug)}/formatted-pdf`}
                      download
                      className="inline-flex items-center gap-1.5 text-[#0B192C] underline underline-offset-4 hover:text-[#9C7932]"
                    >
                      <Download size={14} />
                      <span>Download Formatted PDF</span>
                    </a>
                  )}
                </div>
              </article>
            )}

            {/* Tier 2: Latest Research Papers */}
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-[#E4DDD0]">
                <h3 className="font-serif text-2xl font-semibold text-[#0B192C]">
                  Peer-Reviewed Research Papers
                </h3>
                <span className="text-xs font-mono text-[#5B6676] tabular-nums">
                  {researchPapers.length} Published
                </span>
              </div>

              {researchPapers.length === 0 ? (
                <div className="py-8 border-b border-[#E4DDD0] space-y-3">
                  <p className="text-sm text-[#333D4B] max-w-2xl leading-relaxed">
                    Submissions for Inaugural Volume 1, Issue 1 are open for double-blind peer
                    review across all fifteen domains of law. Accepted manuscripts are published free
                    of charge on {BRAND.fullName}.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate('/submit')}
                    className="text-sm font-semibold text-[#0B192C] underline underline-offset-4 hover:text-[#9C7932] cursor-pointer"
                  >
                    Submit an original research paper
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[#E4DDD0]">
                  {researchPapers.slice(0, 4).map((paper) => (
                    <article key={paper.id} className="py-6 space-y-2">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#5B6676] font-mono tabular-nums">
                        <span className="text-[#9C7932]">{paper.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{paper.tracking_id}</span>
                        {paper.published_at && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{paper.published_at.slice(0, 10)}</span>
                          </>
                        )}
                      </div>
                      <h4 className="font-serif text-xl sm:text-2xl font-semibold text-[#0B192C]">
                        <a
                          href={`/research/${encodeURIComponent(paper.slug)}`}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(`/research/${encodeURIComponent(paper.slug)}`);
                          }}
                          className="hover:text-[#9C7932] editorial-transition"
                        >
                          {paper.title}
                        </a>
                      </h4>
                      <p className="text-sm text-[#333D4B] line-clamp-2 max-w-2xl">{paper.abstract}</p>
                      <p className="text-xs text-[#5B6676]">
                        By <strong className="text-[#0B192C]">{paper.author_name}</strong>
                        {paper.co_authors.length > 0 ? `, ${paper.co_authors.join(', ')}` : ''}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </div>

            {/* Tier 3: Legal Articles & Daily Legal News / Blogs */}
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-[#E4DDD0]">
                <h3 className="font-serif text-2xl font-semibold text-[#0B192C]">
                  Daily Legal News, Blogs &amp; Editorial Notes
                </h3>
                <a
                  href="/articles"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/articles');
                  }}
                  className="text-xs font-medium text-[#0B192C] underline underline-offset-4 hover:text-[#9C7932] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  View All Dispatches
                </a>
              </div>

              <div className="divide-y divide-[#E4DDD0]">
                {articlesAndBlogs.slice(0, 4).map((item) => (
                  <article key={item.id} className="py-5 space-y-2">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#5B6676] font-mono tabular-nums">
                      <span className="text-[#9C7932]">{CONTENT_TYPE_LABELS[item.content_type]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.tracking_id}</span>
                    </div>
                    <h4 className="font-serif text-xl font-semibold text-[#0B192C]">
                      <a
                        href={`/research/${encodeURIComponent(item.slug)}`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(`/research/${encodeURIComponent(item.slug)}`);
                        }}
                        className="hover:text-[#9C7932] editorial-transition"
                      >
                        {item.title}
                      </a>
                    </h4>
                    <p className="text-sm text-[#333D4B] line-clamp-2 max-w-2xl">{item.abstract}</p>
                    <p className="text-xs text-[#5B6676]">
                      By <strong className="text-[#0B192C]">{item.author_name}</strong>
                      {item.author_affiliation ? ` · ${item.author_affiliation}` : ''}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          </div>

          {/* Editorial Margin Rail (4 cols) */}
          <aside className="lg:col-span-4 space-y-8">
            {/* Call for Papers Dispatch */}
            <div className="bg-[#0B192C] text-[#FAF8F3] border border-[#C8A45D]/50 p-7 space-y-4">
              <p className="text-[11px] font-mono tracking-[0.2em] uppercase text-[#C8A45D]">
                Call for Papers
              </p>
              <h3 className="font-serif text-2xl font-semibold text-[#FAF8F3] leading-snug">
                {settings?.callForPapersDeadline || 'Rolling Submissions — Volume 1, Issue 1'}
              </h3>
              <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                {settings?.callForPapersSummary}
              </p>
              {announcements.length > 0 && (
                <div className="pt-3 border-t border-white/15 space-y-2.5">
                  {announcements.slice(0, 2).map((a) => (
                    <div key={a.id} className="text-xs text-[#E8D9B5] leading-relaxed">
                      <strong className="text-[#FAF8F3]">{a.title}:</strong> {a.body}
                    </div>
                  ))}
                </div>
              )}
              <div className="pt-2 space-y-2.5">
                <button
                  type="button"
                  onClick={() => navigate('/submit')}
                  className="w-full py-3 px-4 text-xs font-semibold tracking-wide bg-[#C8A45D] text-[#06101D] hover:bg-[#D7B877] editorial-transition cursor-pointer"
                >
                  Submit Manuscript
                </button>
                <a
                  href="/author-guidelines"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/author-guidelines');
                  }}
                  className="block text-center w-full py-2.5 px-4 text-xs font-medium border border-[#E8D9B5]/35 text-[#FAF8F3] hover:bg-white/10 editorial-transition cursor-pointer"
                >
                  Writing &amp; Formatting Manual
                </a>
              </div>
            </div>

            {/* Publication Ethics & Open Access Note */}
            <div className="bg-white border border-[#E4DDD0] p-7 space-y-5">
              <p className="text-[11px] font-mono tracking-[0.2em] uppercase text-[#9C7932]">
                Open-Access Commitment
              </p>
              <div className="divide-y divide-[#E4DDD0]">
                <div className="pb-4 space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-serif text-lg font-semibold text-[#0B192C]">
                      Journal Publication
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#0B192C]">
                      Free (₹0)
                    </span>
                  </div>
                  <p className="text-xs text-[#5B6676] leading-relaxed">
                    Full double-blind peer review, permanent citable URL, formatted journal PDF, and
                    official publication certificate at zero author fee.
                  </p>
                </div>
                <div className="pt-4 space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-serif text-lg font-semibold text-[#0B192C]">
                      Repository Assistance
                    </span>
                    <span className="font-mono text-xs text-[#5B6676]">
                      Optional Service
                    </span>
                  </div>
                  <p className="text-xs text-[#5B6676] leading-relaxed">
                    Optional post-submission metadata preparation for external academic directories,
                    strictly separate from peer-review decisions.
                  </p>
                </div>
              </div>
              <a
                href="/publication-charges"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/publication-charges');
                }}
                className="text-xs font-semibold text-[#0B192C] underline underline-offset-4 hover:text-[#9C7932] cursor-pointer"
              >
                Read Publication Fee Policy →
              </a>
            </div>

            {/* Quick Links for Authors & Contributors */}
            <div className="bg-white border border-[#E4DDD0] p-7 space-y-4">
              <p className="text-[11px] font-mono tracking-[0.2em] uppercase text-[#9C7932]">
                Quick Access for Scholars
              </p>
              <div className="divide-y divide-[#E4DDD0] text-xs">
                {[
                  ['Author Dashboard & Status Tracker', '/dashboard/author'],
                  ['How to Format Research Papers & Blogs', '/author-guidelines'],
                  ['Apply for Editorial Board Role', '/apply-editor'],
                  ['Legal Internships (Opening Soon)', '/internships'],
                ].map(([label, route]) => (
                  <button
                    key={route}
                    type="button"
                    onClick={() => navigate(route)}
                    className="w-full py-2.5 flex items-center justify-between text-left text-[#0B192C] font-medium hover:text-[#9C7932] editorial-transition cursor-pointer"
                  >
                    <span>{label}</span>
                    <ArrowRight size={13} className="text-[#9C7932] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* 4. INSTITUTIONAL MISSION & EDITORIAL CRAFT */}
      <section className="bg-white border-y border-[#E4DDD0] py-16 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col">
            <div className="flex-1 border border-[#E4DDD0] bg-[#EDE7DB] overflow-hidden">
              <img
                src={EDITORIAL_IMG}
                alt="Bound academic law journals and brass fountain pen on a honed limestone desk"
                referrerPolicy="no-referrer"
                className="w-full h-full min-h-[280px] object-cover"
              />
            </div>
            <p className="text-xs font-serif italic text-[#5B6676] mt-2.5">
              Fig. 1 — Archival volumes and editorial manuscript review desk, {BRAND.publisher}.
            </p>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <p className="text-xs font-mono tracking-[0.2em] uppercase text-[#9C7932]">
              About Aequivara International Law Review
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0B192C] leading-tight">
              A Principled Forum for Contemporary Legal Research and Jurisprudence
            </h2>
            <p className="text-base text-[#333D4B] leading-relaxed max-w-2xl">
              Published by <strong>{BRAND.publisher}</strong> and founded by{' '}
              <strong>{BRAND.founder}</strong>, <strong>{BRAND.fullName} ({BRAND.abbreviation})</strong>{' '}
              is an international academic legal research journal dedicated to promoting quality legal
              research, encouraging scholarly discussion, publishing original legal scholarship, and
              connecting researchers, academics, and legal professionals worldwide.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-2 border-t border-[#E4DDD0]">
              <div className="pt-4 space-y-1">
                <div className="font-mono text-xs text-[#9C7932]">01. Evaluation</div>
                <div className="font-serif text-lg font-semibold text-[#0B192C]">
                  Double-Blind Review
                </div>
                <p className="text-xs text-[#5B6676] leading-relaxed">
                  Anonymized manuscripts judged strictly on scholarly merit.
                </p>
              </div>
              <div className="pt-4 space-y-1">
                <div className="font-mono text-xs text-[#9C7932]">02. Standards</div>
                <div className="font-serif text-lg font-semibold text-[#0B192C]">
                  OSCOLA &amp; Bluebook
                </div>
                <p className="text-xs text-[#5B6676] leading-relaxed">
                  Uniform academic citations and zero-tolerance plagiarism checks.
                </p>
              </div>
              <div className="pt-4 space-y-1">
                <div className="font-mono text-xs text-[#9C7932]">03. Access</div>
                <div className="font-serif text-lg font-semibold text-[#0B192C]">
                  Open Legal Archive
                </div>
                <p className="text-xs text-[#5B6676] leading-relaxed">
                  Permanent article pages and professionally typeset PDF editions.
                </p>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap gap-6 text-sm font-medium">
              <a
                href="/about"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/about');
                }}
                className="text-[#0B192C] underline underline-offset-4 hover:text-[#9C7932] cursor-pointer"
              >
                Read About Aequivara
              </a>
              <a
                href="/aims-and-scope"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/aims-and-scope');
                }}
                className="text-[#0B192C] underline underline-offset-4 hover:text-[#9C7932] cursor-pointer"
              >
                Aims &amp; Scope
              </a>
              <a
                href="/peer-review-policy"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/peer-review-policy');
                }}
                className="text-[#0B192C] underline underline-offset-4 hover:text-[#9C7932] cursor-pointer"
              >
                Double-Blind Peer Review Policy
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 5. FIFTEEN CORE LEGAL RESEARCH DOMAINS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#E4DDD0]">
          <div>
            <p className="text-xs font-mono tracking-[0.2em] uppercase text-[#9C7932]">
              Research Categories
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0B192C] mt-1">
              Fifteen Core Domains of Legal Scholarship
            </h2>
          </div>
          <span className="text-xs font-mono text-[#5B6676]">
            Select any domain to filter the archive
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-0 divide-y divide-[#E4DDD0] border-b border-[#E4DDD0]">
          {LEGAL_CATEGORIES.map((category, idx) => (
            <a
              key={category}
              href={`/archive?category=${encodeURIComponent(category)}`}
              onClick={(e) => {
                e.preventDefault();
                navigate(`/archive?category=${encodeURIComponent(category)}`);
              }}
              className="py-4 flex items-center justify-between text-left group cursor-pointer hover:bg-white px-2.5 editorial-transition"
            >
              <span className="flex items-baseline gap-3">
                <span className="font-mono text-xs text-[#9C7932] tabular-nums">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span className="font-serif text-lg font-medium text-[#0B192C] group-hover:text-[#9C7932] editorial-transition">
                  {category}
                </span>
              </span>
              <ArrowRight
                size={15}
                className="text-[#9C7932] opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 editorial-transition shrink-0"
              />
            </a>
          ))}
        </div>
      </section>

      {/* 6. FOUNDER & PUBLISHER + EDITORIAL GOVERNANCE */}
      <section className="bg-white border-y border-[#E4DDD0] py-16 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Founder & Publisher Spotlight */}
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-mono tracking-[0.2em] uppercase text-[#9C7932]">
              Founder &amp; Publisher
            </p>
            <div className="flex flex-col sm:flex-row gap-6 items-start">
              <div className="w-28 h-36 bg-[#07111F] border border-[#C8A45D]/60 flex flex-col items-center justify-center shrink-0 overflow-hidden">
                {settings?.founderPhotoFileId ? (
                  <img
                    src={`/api/files/${settings.founderPhotoFileId}`}
                    alt={BRAND.founder}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center p-2 space-y-2">
                    <AequivaraMonogram size={68} variant="navy" className="mx-auto" />
                    <span className="block font-mono text-[10px] tracking-widest text-[#E8D9B5] uppercase">
                      Founder
                    </span>
                  </div>
                )}
              </div>
              <div className="space-y-2.5">
                <h2 className="font-serif text-3xl font-semibold text-[#0B192C]">
                  {BRAND.founder}
                </h2>
                <p className="text-xs font-mono text-[#5B6676]">
                  {BRAND.founderTitle} · {BRAND.publisher} · {BRAND.fullName}
                </p>
                <div className="space-y-2.5 text-sm text-[#333D4B] leading-relaxed">
                  {(settings?.founderBio || '')
                    .split(/\n\n+/)
                    .filter(Boolean)
                    .map((para, idx) => (
                      <p key={idx}>{para}</p>
                    ))}
                </div>
                <div className="pt-1 flex flex-wrap items-center gap-5">
                  <a
                    href="/founder"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/founder');
                    }}
                    className="text-sm font-semibold text-[#0B192C] underline underline-offset-4 hover:text-[#9C7932] cursor-pointer"
                  >
                    Read Full Founder &amp; Publisher Profile →
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Editorial Board & Ethics */}
          <div className="lg:col-span-6 space-y-6 lg:border-l lg:border-[#E4DDD0] lg:pl-12">
            <p className="text-xs font-mono tracking-[0.2em] uppercase text-[#9C7932]">
              Editorial Governance &amp; Publication Ethics
            </p>
            <h2 className="font-serif text-3xl font-semibold text-[#0B192C]">
              Editorial Board &amp; Academic Integrity
            </h2>
            <p className="text-sm text-[#333D4B] leading-relaxed">
              {BRAND.fullName} operates under strict double-blind peer review, zero-tolerance
              plagiarism screening, and complete separation between editorial decisions and optional
              administrative services. Payment never guarantees acceptance or publication.
            </p>
            <div className="text-xs text-[#5B6676] font-mono tabular-nums">
              Active Appointed Editors &amp; Reviewers: {editorialBoard.length} (Applications open)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <a
                href="/editorial-board"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/editorial-board');
                }}
                className="block p-4 border border-[#E4DDD0] bg-[#FBF9F5] hover:border-[#0B192C] text-left editorial-transition cursor-pointer"
              >
                <Scale size={18} className="text-[#9C7932] mb-2" />
                <div className="font-serif text-base font-semibold text-[#0B192C]">
                  Editorial Board
                </div>
                <div className="text-xs text-[#5B6676] mt-1">Leadership &amp; governance</div>
              </a>
              <a
                href="/apply-editor"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/apply-editor');
                }}
                className="block p-4 border border-[#E4DDD0] bg-[#FBF9F5] hover:border-[#0B192C] text-left editorial-transition cursor-pointer"
              >
                <FileText size={18} className="text-[#9C7932] mb-2" />
                <div className="font-serif text-base font-semibold text-[#0B192C]">
                  Join the Board
                </div>
                <div className="text-xs text-[#5B6676] mt-1">Apply for editorial role</div>
              </a>
              <a
                href="/publication-ethics"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/publication-ethics');
                }}
                className="block p-4 border border-[#E4DDD0] bg-[#FBF9F5] hover:border-[#0B192C] text-left editorial-transition cursor-pointer"
              >
                <ShieldCheck size={18} className="text-[#9C7932] mb-2" />
                <div className="font-serif text-base font-semibold text-[#0B192C]">
                  Publication Ethics
                </div>
                <div className="text-xs text-[#5B6676] mt-1">Standards &amp; integrity</div>
              </a>
            </div>
          </div>
        </div>

        {/* Automatically displayed Editorial Board & Team Members with photo + bio */}
        {editorialBoard.length > 0 && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-14 pt-12 border-t border-[#E4DDD0] space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <p className="text-xs font-mono tracking-[0.2em] uppercase text-[#9C7932]">
                  Editorial Board &amp; Peer Review Team
                </p>
                <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B192C] mt-1">
                  Appointed Editors &amp; Editorial Team
                </h3>
              </div>
              <a
                href="/editorial-board"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/editorial-board');
                }}
                className="text-xs font-semibold text-[#0B192C] underline underline-offset-4 hover:text-[#9C7932] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Full Editorial Board Directory →
              </a>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {editorialBoard.map((member) => (
                <div
                  key={member.id}
                  className="bg-[#FAF8F3] border border-[#E4DDD0] p-6 flex items-start gap-4"
                >
                  <div className="w-16 h-20 bg-[#0B192C] border border-[#C8A45D]/50 flex items-center justify-center shrink-0 overflow-hidden">
                    {member.photoFileId ? (
                      <img
                        src={`/api/files/${member.photoFileId}`}
                        alt={member.fullName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="font-serif text-lg font-semibold text-[#E8D9B5]">
                        {member.fullName
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((p) => p.charAt(0).toUpperCase())
                          .join('')}
                      </span>
                    )}
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-[#9C7932]">
                      {member.role.replace('_', ' ')}
                    </div>
                    <h4 className="font-serif text-xl font-semibold text-[#0B192C]">
                      {member.fullName}
                    </h4>
                    {member.affiliation && (
                      <p className="text-xs text-[#5B6676]">{member.affiliation}</p>
                    )}
                    {member.bio && (
                      <p className="text-xs text-[#333D4B] leading-relaxed pt-1 line-clamp-4">
                        {member.bio}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 7. OPTIONAL SCHOLARLY DISCOVERABILITY */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="border-t border-b border-[#E4DDD0] py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-3">
            <p className="text-xs font-mono text-[#9C7932] uppercase tracking-[0.2em]">
              Optional Repository Support · {BRAND.publisher}
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0B192C]">
              Scholarly Discoverability Across 7 Platforms
            </h2>
            <p className="text-sm sm:text-base text-[#333D4B] leading-relaxed max-w-2xl">
              After completing your manuscript, authors may optionally choose either an individual
              platform service (₹249–₹599) or a combined visibility package (₹499–₹1,699) covering{' '}
              <strong>SSRN</strong>, <strong>Academia.edu</strong>, <strong>Scribd</strong>,{' '}
              <strong>Zenodo</strong>, <strong>Figshare</strong>, and{' '}
              <strong>Google Scholar Discoverability Guidance</strong>—with{' '}
              <strong>Crossref DOI Registration Assistance</strong> (publisher-level service) coming
              soon. Strictly separate from editorial peer review.
            </p>
          </div>
          <div className="lg:col-span-4 lg:text-right space-y-2">
            <a
              href="/visibility-assistance"
              onClick={(e) => {
                e.preventDefault();
                navigate('/visibility-assistance');
              }}
              className="inline-flex items-center gap-2.5 px-6 py-3.5 text-xs sm:text-sm font-semibold tracking-wide bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] editorial-transition cursor-pointer"
            >
              <BookOpen size={16} />
              <span>Explore Services &amp; Packages</span>
              <ArrowRight size={15} />
            </a>
            <p className="text-xs text-[#5B6676]">
              Details, eligibility notices &amp; optional request workflow
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
