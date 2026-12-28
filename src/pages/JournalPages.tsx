import React, { useEffect, useMemo, useState } from 'react';
import { Award, Calendar, Copy, Download, FileText, Newspaper, Plus, Printer, Search, User } from 'lucide-react';
import {
  BRAND,
  CONTENT_TYPE_LABELS,
  LEGAL_CATEGORIES,
  type ContentType,
} from '../lib/constants';
import { apiRequest, type PaperSummary } from '../lib/api';
import {
  fetchPublishedManuscriptBySlugOrId,
  mapPublishedManuscriptToPaperSummary,
  submitAuthorManuscript,
} from '../lib/editorialService';
import { auth } from '../lib/firebase';
import { applySeoMetadata } from '../lib/seo';
import { generateAcademicCitations } from '../lib/workflow';
import { useApp } from '../context/AppContext';
import {
  JournalCover,
  AequivaraMonogram,
  PublicationCertificateModal,
} from '../components/BrandMark';
import {
  computeManuscriptPdfHash,
  generateManuscriptPdfBytes,
  type AcademicPdfInput,
} from '../lib/academicPdf';
import { ManuscriptPdfViewer } from '../components/editorial/ManuscriptPdfViewer';
import { SocialShareBar } from '../components/publishing/SocialShareBar';
import {
  buildCertificateVerificationId,
  buildPublicResearchUrl,
  buildResearchPublicPath,
  copyTextToClipboard,
} from '../lib/publishingUtils';

export function CurrentIssuePage() {
  const { bootstrap, navigate } = useApp();
  const currentIssue =
    bootstrap?.issues.find((i) => i.is_current === 1) || bootstrap?.issues[0] || null;
  const issuePapers = useMemo(
    () =>
      (bootstrap?.publishedPapers || []).filter(
        (p) => !currentIssue || p.issue_id === currentIssue.id || p.issue_id === null
      ),
    [bootstrap, currentIssue]
  );

  useEffect(() => {
    applySeoMetadata({
      title: currentIssue
        ? `Current Issue — Vol. ${currentIssue.volume}, Issue ${currentIssue.issue_number}`
        : 'Current Issue',
      description: `Read the current issue of ${BRAND.fullName} (${BRAND.abbreviation}), published by ${BRAND.publisher}.`,
      path: '/current-issue',
    });
  }, [currentIssue]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
      <div className="border-b border-[#E5DFD3] pb-8">
        <p className="text-xs font-mono tracking-[0.2em] uppercase text-[#9C7932]">
          Current Issue · {BRAND.fullName}
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#0B192C] mt-2">
          {currentIssue
            ? `Volume ${currentIssue.volume}, Issue ${currentIssue.issue_number}`
            : 'Current Issue'}
        </h1>
        {currentIssue && (
          <>
            <p className="font-serif italic text-xl sm:text-2xl text-[#333D4B] mt-2">
              {currentIssue.title}
            </p>
            <p className="text-sm text-[#5B6676] font-mono mt-3 tabular-nums">
              {currentIssue.season_year} · Published {currentIssue.publication_date} · ISSN:{' '}
              {BRAND.issn}
            </p>
          </>
        )}
      </div>

      {currentIssue && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-4 space-y-5">
            <JournalCover issue={currentIssue} />
            <div className="border border-[#E5DFD3] bg-white p-5 space-y-2 text-xs text-[#333D4B]">
              <div className="font-mono uppercase tracking-wider text-[#9C7932]">
                Issue Colophon
              </div>
              <p>{currentIssue.editorial_note}</p>
              <p className="text-[#5B6676] pt-2 border-t border-[#E5DFD3]">
                Published by {BRAND.publisher} · Founder &amp; Publisher: {BRAND.founder}
              </p>
            </div>
          </div>

          <div className="lg:col-span-8 space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5DFD3]">
              <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
                Table of Contents
              </h2>
              <span className="text-xs font-mono text-[#5B6676] tabular-nums">
                {issuePapers.length} Publication{issuePapers.length === 1 ? '' : 's'}
              </span>
            </div>

            {issuePapers.length === 0 ? (
              <div className="bg-white border border-[#E5DFD3] p-8 space-y-4">
                <p className="text-sm text-[#333D4B]">
                  No peer-reviewed manuscripts have been finalized in this issue yet. Submissions are
                  open across all fifteen legal research categories.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/submit')}
                  className="px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
                >
                  Submit Your Research
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#E5DFD3] bg-white border border-[#E5DFD3] px-6">
                {issuePapers.map((paper, i) => (
                  <article key={paper.id} className="py-6 space-y-2">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono text-[#5B6676] tabular-nums">
                      <span>{String(i + 1).padStart(2, '0')}</span>
                      <span aria-hidden="true">·</span>
                      <span>{CONTENT_TYPE_LABELS[paper.content_type]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{paper.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{paper.tracking_id}</span>
                    </div>
                    <h3 className="font-serif text-2xl font-semibold text-[#0B192C]">
                      <a
                        href={buildResearchPublicPath(paper.slug)}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(buildResearchPublicPath(paper.slug));
                        }}
                        className="hover:text-[#9C7932] transition-colors"
                      >
                        {paper.title}
                      </a>
                    </h3>
                    <p className="text-sm text-[#333D4B] leading-relaxed">{paper.abstract}</p>
                    <div className="pt-2 flex flex-wrap items-center justify-between gap-4 text-xs text-[#5B6676]">
                      <span>
                        <strong className="text-[#0B192C]">{paper.author_name}</strong>
                        {paper.co_authors.length > 0 ? `, ${paper.co_authors.join(', ')}` : ''}
                      </span>
                      <a
                        href={buildResearchPublicPath(paper.slug)}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(buildResearchPublicPath(paper.slug));
                        }}
                        className="font-semibold text-[#0B192C] underline underline-offset-4 hover:text-[#9C7932] cursor-pointer"
                      >
                        Read Full Paper &amp; Download PDF
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function PreviousIssuesPage() {
  const { bootstrap, navigate } = useApp();
  const issues = bootstrap?.issues || [];

  useEffect(() => {
    applySeoMetadata({
      title: 'Previous Issues & Volumes',
      description: `Browse volumes and back issues of ${BRAND.fullName} (${BRAND.abbreviation}) published by ${BRAND.publisher}.`,
      path: '/previous-issues',
    });
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
      <div className="border-b border-[#E5DFD3] pb-8">
        <p className="text-xs font-mono tracking-[0.2em] uppercase text-[#9C7932]">
          Volumes &amp; Issues
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#0B192C] mt-2">
          Journal Volumes &amp; Previous Issues
        </h1>
        <p className="text-sm text-[#333D4B] mt-2 max-w-2xl">
          Each volume and issue of {BRAND.fullName} carries an individual archival cover design and
          permanent citation index.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {issues.map((issue) => (
          <div key={issue.id} className="space-y-4">
            <JournalCover issue={issue} compact />
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-mono text-[#5B6676] tabular-nums">
                <span>
                  {issue.is_current ? 'Current Issue' : 'Archived Issue'} ·{' '}
                  {issue.paper_count ?? 0} Papers
                </span>
                <span>{issue.publication_date}</span>
              </div>
              <h2 className="font-serif text-xl font-semibold text-[#0B192C]">
                Vol. {issue.volume}, Issue {issue.issue_number}: {issue.title}
              </h2>
              <a
                href={`/archive?issue=${issue.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(`/archive?issue=${issue.id}`);
                }}
                className="text-sm font-semibold text-[#0B192C] underline underline-offset-4 hover:text-[#9C7932] cursor-pointer"
              >
                Explore Issue Contents
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ArchivePage({ onlyArticles = false }: { onlyArticles?: boolean }) {
  const { bootstrap, navigate, search, user, showNotice, refreshBootstrap } = useApp();
  const params = new URLSearchParams(search);
  const initialCategory = params.get('category') || 'ALL';
  const initialIssue = params.get('issue') || 'ALL';

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(initialCategory);
  const [contentType, setContentType] = useState<'ALL' | ContentType>('ALL');
  const [issueFilter, setIssueFilter] = useState(initialIssue);

  // Daily Legal News / Blog quick upload panel (shown on /articles)
  const [showDailyComposer, setShowDailyComposer] = useState(false);
  const [blogTitle, setBlogTitle] = useState('');
  const [blogCategory, setBlogCategory] = useState<string>(LEGAL_CATEGORIES[0]);
  const [blogNewsDate, setBlogNewsDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [blogSummary, setBlogSummary] = useState('');
  const [blogBody, setBlogBody] = useState('');
  const [blogAuthorBio, setBlogAuthorBio] = useState(user?.bio || '');
  const [blogSaving, setBlogSaving] = useState(false);

  useEffect(() => {
    setCategory(new URLSearchParams(search).get('category') || 'ALL');
    setIssueFilter(new URLSearchParams(search).get('issue') || 'ALL');
  }, [search]);

  useEffect(() => {
    applySeoMetadata({
      title: onlyArticles ? 'Daily Legal News & Blogs' : 'Research Archive',
      description: `Search published legal research papers, daily legal news, articles, and blogs in ${BRAND.fullName} (${BRAND.abbreviation}) across 15 legal research categories.`,
      path: onlyArticles ? '/articles' : '/archive',
    });
  }, [onlyArticles]);

  const papers = bootstrap?.publishedPapers || [];
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return papers.filter((p) => {
      if (onlyArticles && p.content_type === 'research_paper') return false;
      if (contentType !== 'ALL' && p.content_type !== contentType) return false;
      if (category !== 'ALL' && p.category !== category) return false;
      if (issueFilter !== 'ALL' && String(p.issue_id) !== issueFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.abstract.toLowerCase().includes(q) ||
        p.author_name.toLowerCase().includes(q) ||
        p.keywords.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.tracking_id.toLowerCase().includes(q)
      );
    });
  }, [papers, onlyArticles, contentType, category, issueFilter, query]);

  const handleDailyBlogSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/submit');
      return;
    }
    if (!blogTitle.trim() || !blogSummary.trim()) {
      showNotice('error', 'Please enter a headline and summary for your Daily Legal News / Blog.');
      return;
    }
    setBlogSaving(true);
    try {
      const firebaseUid = user.firebaseUid || auth.currentUser?.uid || null;
      if (user.role !== 'founder' && firebaseUid) {
        const res = await submitAuthorManuscript({
          authorUid: firebaseUid,
          authorName: user.fullName || user.email.split('@')[0] || 'Author',
          authorEmail: user.email,
          authorBio: blogAuthorBio,
          title: blogTitle,
          abstract: blogSummary,
          keywords: `${blogCategory}, Daily Legal News`,
          category: blogCategory,
          contentType: 'legal_blog',
          coAuthors: '',
          institution: user.affiliation || 'Academic Legal Contributor',
          publicationTier: 'free_website',
          isDailyNews: true,
          newsDate: blogNewsDate,
          manuscriptContent: blogBody.trim().length >= 100 ? blogBody : `${blogSummary}\n\n${blogBody}`.trim(),
          declarationAccepted: true,
        });
        showNotice(
          'success',
          `Daily Legal News / Blog saved (${res.manuscriptId}) — Status: Pending Review.`
        );
      } else {
        const fd = new FormData();
        fd.append('title', blogTitle);
        fd.append('category', blogCategory);
        fd.append('abstract', blogSummary);
        fd.append('bodyText', blogBody);
        fd.append('authorBio', blogAuthorBio);
        fd.append('newsDate', blogNewsDate);

        if (user.role === 'founder') {
          const res = await apiRequest<{ message: string }>('/api/founder/daily-blog', {
            method: 'POST',
            formData: fd,
          });
          showNotice('success', res.message);
          await refreshBootstrap();
        } else {
          fd.append('contentType', 'legal_blog');
          fd.append('isDailyNews', 'true');
          fd.append('publicationTier', 'free_website');
          const res = await apiRequest<{ message: string }>('/api/author/submissions', {
            method: 'POST',
            formData: fd,
          });
          showNotice('success', `${res.message} Forwarded to Founder for daily publication approval.`);
        }
      }
      setBlogTitle('');
      setBlogSummary('');
      setBlogBody('');
      setShowDailyComposer(false);
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to submit daily legal blog.');
    } finally {
      setBlogSaving(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
      <div className="border-b border-[#E5DFD3] pb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono tracking-[0.2em] uppercase text-[#9C7932]">
            {onlyArticles ? 'Daily Legal News Dispatch · Articles & Blogs' : 'Scholarly Repository'}
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#0B192C] mt-2">
            {onlyArticles ? 'Daily Legal News & Blogs' : 'Research Archive'}
          </h1>
          {onlyArticles && (
            <p className="text-sm text-[#333D4B] mt-2 max-w-2xl">
              Daily legal developments, judicial updates, statutory commentaries, and analytical
              legal blogs. Website publication is free for verified contributors.
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {onlyArticles && (
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  navigate('/submit');
                } else {
                  setShowDailyComposer((v) => !v);
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
            >
              <Plus size={14} />
              <span>
                {user?.role === 'founder'
                  ? 'Publish Daily Legal News / Blog'
                  : 'Upload Daily Legal News / Blog'}
              </span>
            </button>
          )}
          <p className="text-xs font-mono text-[#5B6676] tabular-nums">
            Showing {filtered.length} Published Contributions
          </p>
        </div>
      </div>

      {/* Daily Legal News & Blog Upload Panel */}
      {onlyArticles && showDailyComposer && user && (
        <form
          onSubmit={handleDailyBlogSubmit}
          className="bg-white border-2 border-[#0B192C] p-6 sm:p-8 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DFD3] pb-4">
            <div className="flex items-center gap-2.5">
              <Newspaper size={20} className="text-[#9C7932]" />
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
                  {user.role === 'founder'
                    ? 'Direct Publish — Daily Legal News & Blog'
                    : 'Submit Daily Legal News / Blog'}
                </h2>
                <p className="text-xs text-[#5B6676]">
                  {user.role === 'founder'
                    ? 'Founder direct dispatch — publishes live immediately under Daily Legal News & Blogs.'
                    : 'Your daily legal news blog enters priority editorial screening for Founder publication approval.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowDailyComposer(false)}
              className="text-xs underline text-[#5B6676] cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="md:col-span-1">
              <label className="block font-medium text-[#0B192C] mb-1">Daily News Date *</label>
              <input
                type="date"
                required
                value={blogNewsDate}
                onChange={(e) => setBlogNewsDate(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3]"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block font-medium text-[#0B192C] mb-1">Legal Domain / Category *</label>
              <select
                value={blogCategory}
                onChange={(e) => setBlogCategory(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3]"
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
            <label className="block text-xs font-medium text-[#0B192C] mb-1">
              Daily Legal News / Blog Headline *
            </label>
            <input
              required
              value={blogTitle}
              onChange={(e) => setBlogTitle(e.target.value)}
              placeholder="e.g. Supreme Court Clarifies Scope of Constitutional Remedies in Digital Privacy Disputes"
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#0B192C] mb-1">
              Executive Summary / Lead Paragraph *
            </label>
            <textarea
              required
              rows={3}
              value={blogSummary}
              onChange={(e) => setBlogSummary(e.target.value)}
              placeholder="Concise 2–4 sentence summary of the legal development or commentary..."
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#0B192C] mb-1">
              Full Blog / Legal Analysis Text
            </label>
            <textarea
              rows={6}
              value={blogBody}
              onChange={(e) => setBlogBody(e.target.value)}
              placeholder="Write your full daily legal news analysis with headings, statutory citations, and case references..."
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#0B192C] mb-1">
              Author / Contributor Bio (Displayed on published blog)
            </label>
            <input
              value={blogAuthorBio}
              onChange={(e) => setBlogAuthorBio(e.target.value)}
              placeholder="Brief 1–2 line academic or professional biography..."
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3]"
            />
          </div>

          <button
            type="submit"
            disabled={blogSaving}
            className="px-6 py-3 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 cursor-pointer"
          >
            {blogSaving
              ? 'Submitting...'
              : user.role === 'founder'
                ? 'Publish Live Now'
                : 'Submit Daily Legal Blog for Review'}
          </button>
        </form>
      )}

      {/* Filter Bar */}
      <div className="bg-white border border-[#E5DFD3] p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-5 relative">
            <label htmlFor="archive-search" className="sr-only">
              Search papers by title, author, keyword, or tracking ID
            </label>
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5B6676]"
            />
            <input
              id="archive-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, author, keyword, or tracking ID..."
              className="w-full pl-10 pr-4 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>

          <div className="md:col-span-4">
            <label htmlFor="archive-category" className="sr-only">
              Filter by Legal Category
            </label>
            <select
              id="archive-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            >
              <option value="ALL">All 15 Legal Research Categories</option>
              {LEGAL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="archive-issue" className="sr-only">
              Filter by Journal Issue
            </label>
            <select
              id="archive-issue"
              value={issueFilter}
              onChange={(e) => setIssueFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            >
              <option value="ALL">All Volumes &amp; Issues</option>
              {(bootstrap?.issues || []).map((iss) => (
                <option key={iss.id} value={String(iss.id)}>
                  Vol. {iss.volume}, Issue {iss.issue_number}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E5DFD3]">
          {(onlyArticles
            ? ([
                ['ALL', 'All Articles & Daily Blogs'],
                ['legal_blog', 'Daily Legal News & Blogs'],
                ['legal_article', 'Legal Articles & Notes'],
              ] as const)
            : ([
                ['ALL', 'All Formats'],
                ['research_paper', 'Research Papers'],
                ['legal_article', 'Legal Articles'],
                ['legal_blog', 'Daily News & Legal Blogs'],
              ] as const)
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setContentType(val)}
              className={`px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                contentType === val
                  ? 'bg-[#0B192C] text-[#FAF8F3]'
                  : 'bg-[#FAF8F3] text-[#333D4B] hover:bg-[#F2EDE2]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E5DFD3] p-12 text-center space-y-4">
          <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
            No matching publications found
          </h2>
          <p className="text-sm text-[#5B6676] max-w-md mx-auto">
            Try clearing your search filters, or submit original legal scholarship or a daily legal
            news blog to be considered for publication in {BRAND.fullName}.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setCategory('ALL');
                setIssueFilter('ALL');
                setContentType('ALL');
              }}
              className="px-4 py-2 text-xs font-medium border border-[#0B192C] text-[#0B192C] cursor-pointer"
            >
              Reset Filters
            </button>
            <button
              type="button"
              onClick={() => navigate('/submit')}
              className="px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
            >
              Submit Manuscript
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-[#E5DFD3] divide-y divide-[#E5DFD3] px-6 sm:px-8">
          {filtered.map((paper) => (
            <article key={paper.id} className="py-7 space-y-3">
              <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono text-[#5B6676] tabular-nums">
                {paper.is_daily_news === 1 && (
                  <>
                    <span className="text-[#9C7932] font-semibold inline-flex items-center gap-1">
                      <Calendar size={12} />
                      <span>Daily Legal News · {paper.news_date || paper.published_at?.slice(0, 10)}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <span>{CONTENT_TYPE_LABELS[paper.content_type]}</span>
                <span aria-hidden="true">·</span>
                <span>{paper.category}</span>
                {paper.volume && paper.issue_number && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      Vol. {paper.volume}, Issue {paper.issue_number}
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>{paper.tracking_id}</span>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B192C]">
                <a
                  href={buildResearchPublicPath(paper.slug)}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(buildResearchPublicPath(paper.slug));
                  }}
                  className="hover:text-[#9C7932] transition-colors"
                >
                  {paper.title}
                </a>
              </h2>
              <p className="text-sm text-[#333D4B] leading-relaxed max-w-3xl">{paper.abstract}</p>
              <div className="flex flex-wrap items-center justify-between gap-4 pt-1 text-xs text-[#5B6676]">
                <div>
                  By <strong className="text-[#0B192C]">{paper.author_name}</strong>
                  {paper.co_authors.length > 0 ? `, ${paper.co_authors.join(', ')}` : ''}
                  {paper.author_affiliation ? ` — ${paper.author_affiliation}` : ''}
                </div>
                <a
                  href={buildResearchPublicPath(paper.slug)}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(buildResearchPublicPath(paper.slug));
                  }}
                  className="font-semibold text-[#0B192C] underline underline-offset-4 hover:text-[#9C7932] cursor-pointer"
                >
                  Read Paper &amp; PDF
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function PaperDetailPage({ slug }: { slug: string }) {
  const { bootstrap, navigate, showNotice } = useApp();
  const [paper, setPaper] = useState<PaperSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCert, setShowCert] = useState(false);

  // Automatic A4 PDF viewer state (identical for Free & Paid published manuscripts)
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [pdfRetryTick, setPdfRetryTick] = useState(0);
  const [pdfPageCount, setPdfPageCount] = useState<number>(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    const applyPaper = (resolved: PaperSummary) => {
      setPaper(resolved);
      const pubDate = resolved.published_at ? resolved.published_at.slice(0, 10) : '';
      const canonicalPath = buildResearchPublicPath(resolved.slug);
      const canonicalUrl = buildPublicResearchUrl(resolved.slug);
      const authors = [resolved.author_name, ...(resolved.co_authors || [])].filter(Boolean);
      const schemaType =
        resolved.content_type === 'legal_blog' ? 'BlogPosting' : 'ScholarlyArticle';
      const pdfUrl =
        resolved.source === 'firestore'
          ? resolved.generated_pdf_url || undefined
          : `https://aequivara-international-law-review.vercel.app/api/public/papers/${encodeURIComponent(resolved.slug)}/formatted-pdf`;

      const jsonLd: Record<string, unknown> = {
        '@context': 'https://schema.org',
        '@type': schemaType,
        headline: resolved.title,
        description: (resolved.abstract || '').slice(0, 300),
        url: canonicalUrl,
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': canonicalUrl,
        },
        author: authors.map((name) => ({ '@type': 'Person', name })),
        publisher: {
          '@type': 'Organization',
          name: BRAND.publisher,
        },
        isPartOf: {
          '@type': 'Periodical',
          name: BRAND.fullName,
          publisher: { '@type': 'Organization', name: BRAND.publisher },
        },
        inLanguage: 'en',
        isAccessibleForFree: true,
        articleSection: resolved.category,
      };
      if (resolved.abstract) jsonLd.abstract = resolved.abstract;
      if (pubDate) {
        jsonLd.datePublished = pubDate;
        jsonLd.dateModified = pubDate;
      }
      if (resolved.keywords) jsonLd.keywords = resolved.keywords;

      applySeoMetadata({
        title: resolved.title,
        description: (resolved.abstract || resolved.title).slice(0, 160),
        path: canonicalPath,
        type: 'article',
        scholarMeta: pubDate
          ? {
              title: resolved.title,
              authors,
              publicationDate: pubDate,
              volume: resolved.volume,
              issue: resolved.issue_number,
              keywords: resolved.keywords,
              pdfUrl,
            }
          : undefined,
        jsonLd,
      });
    };

    const applyMissingPaperSeo = () => {
      applySeoMetadata({
        title: 'Publication Not Found',
        description: `The requested research paper is unavailable or has not been published on ${BRAND.fullName}.`,
        path: '/research',
        noIndex: true,
      });
    };

    const localMatch = bootstrap?.publishedPapers.find(
      (p) => p.slug === slug || p.tracking_id === slug
    );

    const resolveFromFirestoreThenLegacy = async () => {
      try {
        const ms = await fetchPublishedManuscriptBySlugOrId(slug);
        if (!active) return;
        if (ms) {
          const currentIssue =
            bootstrap?.issues.find((i) => i.is_current === 1) || bootstrap?.issues[0] || null;
          applyPaper(mapPublishedManuscriptToPaperSummary(ms, currentIssue));
          setLoading(false);
          return;
        }
      } catch {
        // Fall through cleanly to legacy check / not-found handling
      }

      if (!active) return;
      if (!bootstrap || bootstrap.isStaticFallback) {
        applyMissingPaperSeo();
        setError('Published paper not found.');
        setLoading(false);
        return;
      }

      try {
        const res = await apiRequest<{ paper: PaperSummary }>(
          `/api/public/papers/${encodeURIComponent(slug)}`
        );
        if (!active) return;
        applyPaper(res.paper);
      } catch (err) {
        if (!active) return;
        applyMissingPaperSeo();
        setError(err instanceof Error ? err.message : 'Published paper not found.');
      } finally {
        if (active) setLoading(false);
      }
    };

    if (localMatch) {
      applyPaper(localMatch);
      setLoading(false);
      return () => {
        active = false;
      };
    }

    if (!bootstrap) {
      // Wait for bootstrap to populate localMatch/isStaticFallback so we don't fire duplicate requests
      return () => {
        active = false;
      };
    }

    void resolveFromFirestoreThenLegacy();
    return () => {
      active = false;
    };
  }, [slug, bootstrap]);

  // Synchronize & load (or generate) the real academic A4 PDF for published written manuscripts
  useEffect(() => {
    if (!paper || !paper.body_text?.trim()) {
      setPdfBytes(null);
      setPdfUrl(null);
      setPdfLoading(false);
      setPdfError('');
      setPdfPageCount(0);
      return;
    }

    let cancelled = false;
    setPdfLoading(true);
    setPdfError('');

    const pdfInput: AcademicPdfInput = {
      manuscriptId: paper.tracking_id,
      trackingId: paper.tracking_id,
      slug: paper.slug,
      title: paper.title,
      authorName: paper.author_name,
      authorAffiliation: paper.author_affiliation || '',
      authorBio: paper.author_bio || '',
      coAuthors: paper.co_authors || [],
      contentType: paper.content_type,
      category: paper.category,
      abstract: paper.abstract || '',
      keywords: paper.keywords || '',
      manuscriptContent: paper.body_text,
      volume: paper.volume,
      issueNumber: paper.issue_number,
      publishedAt: paper.published_at,
      editorialEmail: bootstrap?.settings?.editorialEmail || BRAND.defaultEditorialEmail,
      baseUrl: window.location.origin,
      publicationTier: paper.publication_tier || 'free_website',
    };

    const expectedHash = computeManuscriptPdfHash(pdfInput);
    const serverCandidateUrl =
      paper.source === 'firestore'
        ? paper.generated_pdf_url || null
        : `/api/public/papers/${encodeURIComponent(paper.slug)}/formatted-pdf?inline=1`;

    // If publishing previously recorded a PDF generation error and user hasn't retried yet, surface the error cleanly
    if (paper.generated_pdf_status === 'error' && pdfRetryTick === 0) {
      setPdfBytes(null);
      setPdfUrl(null);
      setPdfError(
        paper.generated_pdf_error ||
          'Automatic PDF generation failed during publication. Click Retry PDF Generation to try again.'
      );
      setPdfLoading(false);
      return;
    }

    (async () => {
      // 1) Try stored server-generated PDF first (only accept if it is a valid PDF and matches the latest content hash!)
      if (!bootstrap?.isStaticFallback && serverCandidateUrl) {
        try {
          const resp = await fetch(serverCandidateUrl);
          if (resp.ok && (resp.headers.get('content-type') || '').includes('application/pdf')) {
            const serverHash = resp.headers.get('x-ailr-pdf-hash');
            const isFresh =
              paper.source !== 'firestore' || !serverHash || serverHash === expectedHash;
            if (isFresh) {
              const buf = new Uint8Array(await resp.arrayBuffer());
              if (!cancelled && buf.length > 100) {
                setPdfBytes(buf);
                setPdfUrl(serverCandidateUrl);
                setPdfPageCount(paper.generated_pdf_page_count || 0);
                setPdfLoading(false);
                return;
              }
            }
          }
        } catch {
          // Fall through cleanly to authoritative shared client-side generation
        }
      }

      // 2) Generate real PDF bytes using the exact same shared academicPdf engine
      try {
        const generated = await generateManuscriptPdfBytes(pdfInput);
        if (cancelled) return;
        setPdfBytes(generated.bytes);
        setPdfUrl(paper.source === 'firestore' ? paper.generated_pdf_url || null : serverCandidateUrl);
        setPdfPageCount(generated.pageCount);
        setPdfError('');
      } catch (genErr) {
        if (cancelled) return;
        setPdfBytes(null);
        setPdfUrl(null);
        setPdfError(
          genErr instanceof Error
            ? genErr.message
            : 'Unable to generate the academic PDF document for this manuscript.'
        );
      } finally {
        if (!cancelled) setPdfLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [paper, bootstrap?.isStaticFallback, bootstrap?.settings?.editorialEmail, pdfRetryTick]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center text-sm text-[#5B6676]">
        Loading scholarly publication...
      </div>
    );
  }

  if (error || !paper) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-serif text-3xl font-semibold text-[#0B192C]">
          Publication Not Found
        </h1>
        <p className="text-sm text-[#5B6676]">
          {error || 'This manuscript is either unavailable or has not been published.'}
        </p>
        <button
          type="button"
          onClick={() => navigate('/archive')}
          className="px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
        >
          Return to Research Archive
        </button>
      </div>
    );
  }

  const pubYear = paper.published_at ? new Date(paper.published_at).getFullYear() : 2026;
  const pubDateFormatted = paper.published_at ? paper.published_at.slice(0, 10) : '';
  const publicPaperUrl = buildPublicResearchUrl(paper.slug);
  const certificateVerificationId =
    paper.certificate_verification_id ||
    buildCertificateVerificationId(paper.tracking_id || paper.slug);
  const citations = generateAcademicCitations({
    authorName: paper.author_name,
    coAuthors: paper.co_authors,
    title: paper.title,
    volume: paper.volume,
    issueNumber: paper.issue_number,
    year: pubYear,
    contentType: paper.content_type,
    url: publicPaperUrl,
  });

  const copyCitation = async (label: string, text: string) => {
    const ok = await copyTextToClipboard(text);
    if (ok) {
      showNotice('success', `${label} citation copied to clipboard.`);
    } else {
      showNotice('error', `Unable to copy ${label} citation. Please select and copy it manually.`);
    }
  };

  const formattedPdfHref = `/api/public/papers/${encodeURIComponent(paper.slug)}/formatted-pdf`;
  const pdfFileName = `AILR-${paper.tracking_id}-${paper.slug.slice(0, 50)}.pdf`.replace(/[^a-zA-Z0-9._-]/g, '-');
  const rawUploadedPdfHref = paper.file_id
    ? `/api/files/${encodeURIComponent(paper.file_id)}?download=1`
    : null;
  const hasWrittenManuscript = Boolean(paper.body_text?.trim());
  const triggerBlobDownload = () => {
    if (!pdfBytes) return;
    const copy = new Uint8Array(pdfBytes.byteLength);
    copy.set(pdfBytes);
    const blob = new Blob([copy], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = pdfFileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {/* Formal Academic PDF Print Masthead */}
      <div className="bg-white border border-[#E5DFD3] p-8 sm:p-12">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b-2 border-[#0B192C]">
          <div className="flex items-center gap-3">
            <AequivaraMonogram size={56} variant="light" />
            <div>
              <div className="font-serif text-lg font-semibold text-[#0B192C]">
                {BRAND.fullName} ({BRAND.abbreviation})
              </div>
              <div className="text-xs font-mono text-[#5B6676]">
                {BRAND.publisher} · ISSN: {BRAND.issn}
              </div>
            </div>
          </div>
          <div className="text-right text-xs font-mono text-[#5B6676] tabular-nums space-y-0.5">
            <div>
              {paper.volume && paper.issue_number
                ? `Volume ${paper.volume}, Issue ${paper.issue_number}`
                : 'Online Publication'}
            </div>
            {pubDateFormatted && <div>Published: {pubDateFormatted}</div>}
            <div>Tracking ID: {paper.tracking_id}</div>
            <div>Verification ID: {certificateVerificationId}</div>
          </div>
        </div>

        <div className="space-y-8 pt-10">
          {/* Article Bibliographic Header */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono text-[#9C7932] uppercase tracking-wider">
              {paper.is_daily_news === 1 && (
                <>
                  <span>Daily Legal News · {paper.news_date || paper.published_at?.slice(0, 10)}</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>{CONTENT_TYPE_LABELS[paper.content_type]}</span>
              <span aria-hidden="true">·</span>
              <span>{paper.category}</span>
              {pdfPageCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{pdfPageCount} A4 Page{pdfPageCount === 1 ? '' : 's'}</span>
                </>
              )}
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-semibold text-[#0B192C] leading-[1.15]">
              {paper.title}
            </h1>
            <div className="pt-1 text-sm text-[#333D4B]">
              <strong className="text-[#0B192C]">{paper.author_name}</strong>
              {paper.co_authors.length > 0 && `, ${paper.co_authors.join(', ')}`}
              {paper.author_affiliation && (
                <span className="block text-xs text-[#5B6676] mt-0.5">
                  {paper.author_affiliation}
                </span>
              )}
            </div>
          </div>

          <div className="py-5 border-y border-[#E5DFD3] space-y-2.5">
            <h2 className="font-serif text-lg font-semibold text-[#0B192C]">Abstract</h2>
            <p className="text-sm text-[#333D4B] leading-[1.75]">
              {paper.abstract}
            </p>
            {paper.keywords && (
              <p className="text-xs text-[#5B6676] pt-1">
                <strong className="text-[#0B192C]">Keywords:</strong> {paper.keywords}
              </p>
            )}
          </div>

          {/* Full-Width Embedded Academic PDF Viewer (replaces raw written text for BOTH Free & Paid manuscripts) */}
          {hasWrittenManuscript ? (
            <section aria-label="Published Manuscript PDF Document">
              <ManuscriptPdfViewer
                pdfBytes={pdfBytes}
                pdfUrl={pdfUrl}
                fileName={pdfFileName}
                loading={pdfLoading}
                error={pdfError}
                onRetry={() => setPdfRetryTick((n) => n + 1)}
                title={paper.title}
                publicationTier={paper.publication_tier}
              />
            </section>
          ) : (
            <div className="p-6 bg-[#FAF8F3] border border-[#E5DFD3] text-sm text-[#333D4B] space-y-3">
              <p>
                The complete manuscript for this published contribution is available as a
                professionally formatted Aequivara International Law Review PDF and original uploaded document
                in the download panel below.
              </p>
            </div>
          )}

          {/* Scholarly Details, Author Bio, Downloads & Citations */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-2">
            <div className="lg:col-span-7 space-y-6">
            {/* About the Author / Publisher Bio */}
            {paper.author_bio && (
              <section className="mt-8 pt-6 border-t border-[#E5DFD3]">
                <div className="bg-[#FAF8F3] border border-[#E5DFD3] p-6 flex flex-col sm:flex-row gap-5 items-start">
                  {paper.author_photo_file_id && !bootstrap?.isStaticFallback && (
                    <div className="w-20 h-24 bg-[#0B192C] border border-[#C8A45D]/50 shrink-0 overflow-hidden">
                      <img
                        src={`/api/files/${paper.author_photo_file_id}`}
                        alt={paper.author_name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className="space-y-2.5 min-w-0">
                    <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[#9C7932]">
                      <User size={14} />
                      <span>About the Author</span>
                    </div>
                    <div className="font-serif text-xl font-semibold text-[#0B192C]">
                      {paper.author_name}
                      {paper.author_affiliation && (
                        <span className="block font-sans text-xs font-normal text-[#5B6676] mt-0.5">
                          {paper.author_affiliation}
                        </span>
                      )}
                    </div>
                    <div className="space-y-2 text-sm text-[#333D4B] leading-relaxed">
                      {paper.author_bio
                        .split(/\n\n+/)
                        .filter(Boolean)
                        .map((p, idx) => (
                          <p key={idx}>{p}</p>
                        ))}
                    </div>
                  </div>
                </div>
              </section>
            )}
            {/* How to Cite */}
            <div className="border border-[#E5DFD3] bg-white p-5 space-y-4">
              <h3 className="font-serif text-lg font-semibold text-[#0B192C]">
                How to Cite
              </h3>
              {(
                [
                  ['Bluebook', citations.bluebook],
                  ['OSCOLA', citations.oscola],
                  ['APA', citations.apa],
                ] as const
              ).map(([style, text]) => (
                <div key={style} className="space-y-1.5 pb-3 border-b border-[#E5DFD3] last:border-b-0 last:pb-0">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-medium text-[#9C7932]">{style}</span>
                    <button
                      type="button"
                      onClick={() => copyCitation(style, text)}
                      className="inline-flex items-center gap-1 text-xs text-[#0B192C] hover:text-[#9C7932] cursor-pointer"
                    >
                      <Copy size={12} />
                      <span>Copy</span>
                    </button>
                  </div>
                  <p className="text-xs text-[#333D4B] leading-relaxed break-words">{text}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Scholarly Margin Sidebar */}
          <aside className="lg:col-span-5 space-y-6 no-print">
            <div className="border border-[#E5DFD3] bg-[#FAF8F3] p-5 space-y-3">
              <h3 className="font-serif text-lg font-semibold text-[#0B192C]">
                Journal PDF &amp; Downloads
              </h3>
              <p className="text-xs text-[#5B6676] leading-relaxed">
                Download the professionally formatted Aequivara International Law Review publication PDF
                (A4 academic layout with Times New Roman typography, footnotes, citations, and clickable references).
              </p>

              {hasWrittenManuscript && pdfBytes && (
                <button
                  type="button"
                  onClick={triggerBlobDownload}
                  className="w-full py-2.5 px-4 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Download size={14} />
                  <span>Download Formatted Journal PDF</span>
                </button>
              )}

              {!hasWrittenManuscript && !bootstrap?.isStaticFallback && paper.source !== 'firestore' && (
                <a
                  href={formattedPdfHref}
                  download
                  className="w-full py-2.5 px-4 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] flex items-center justify-center gap-2 transition-colors"
                >
                  <Download size={14} />
                  <span>Download Formatted Journal PDF</span>
                </a>
              )}

              {paper.document_download_url && (() => {
                const ext = (paper.file_name || '').split('.').pop()?.toUpperCase() || '';
                const docLabel = ext
                  ? `Download Manuscript (${ext})`
                  : 'Download Manuscript Document';
                return (
                  <a
                    href={paper.document_download_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    download={paper.file_name || undefined}
                    className="w-full py-2.5 px-4 text-xs font-semibold bg-[#C8A45D] text-[#0B192C] hover:bg-[#D5B574] flex items-center justify-center gap-2 transition-colors"
                  >
                    <FileText size={14} />
                    <span>{docLabel}</span>
                  </a>
                );
              })()}

              {rawUploadedPdfHref && !bootstrap?.isStaticFallback && paper.source !== 'firestore' && (() => {
                const ext = (paper.file_name || '').split('.').pop()?.toUpperCase() || '';
                const downloadLabel =
                  !ext || ext === 'PDF'
                    ? 'Download Original Uploaded PDF'
                    : `Download Original Manuscript (${ext})`;
                return (
                  <a
                    href={rawUploadedPdfHref}
                    download={paper.file_name || undefined}
                    className="w-full py-2.5 px-4 text-xs font-semibold bg-[#C8A45D] text-[#0B192C] hover:bg-[#D5B574] flex items-center justify-center gap-2 transition-colors"
                  >
                    <FileText size={14} />
                    <span>{downloadLabel}</span>
                  </a>
                );
              })()}

              <button
                type="button"
                onClick={() => window.print()}
                className="w-full py-2.5 px-4 text-xs font-medium border border-[#0B192C] text-[#0B192C] hover:bg-white flex items-center justify-center gap-2 cursor-pointer"
              >
                <Printer size={14} />
                <span>Print Academic PDF Layout</span>
              </button>
              <button
                type="button"
                onClick={() => setShowCert(true)}
                className="w-full py-2.5 px-4 text-xs font-medium border border-[#C8A45D] text-[#0B192C] bg-white hover:bg-[#F2EDE2] flex items-center justify-center gap-2 cursor-pointer"
              >
                <Award size={14} className="text-[#9C7932]" />
                <span>View Publication Certificate</span>
              </button>
            </div>
          </aside>
        </div>

        <div className="no-print">
          <SocialShareBar
            title={paper.title}
            description={paper.abstract}
            url={publicPaperUrl}
            label="Share Research Paper"
            onToast={showNotice}
          />
        </div>
        </div>
      </div>

      {showCert && (
        <PublicationCertificateModal paper={paper} onClose={() => setShowCert(false)} />
      )}
    </div>
  );
}
