import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  Check,
  Copy,
  Download,
  FileText,
  Link2,
  Mail,
  Newspaper,
  Plus,
  Printer,
  Search,
  Share2,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  BRAND,
  CONTENT_TYPE_LABELS,
  LEGAL_CATEGORIES,
  type ContentType,
} from '../lib/constants';
import { apiRequest, type PaperSummary } from '../lib/api';
import {
  allocateManuscriptId,
  fetchPublishedManuscriptBySlugOrId,
  mapPublishedManuscriptToPaperSummary,
  submitAuthorManuscript,
  uploadManuscriptDocumentFile,
} from '../lib/editorialService';
import { validateManuscriptDocumentFile } from '../lib/editorialUtils';
import {
  buildArticleShareLinks,
  buildVerifyCertificatePath,
  formatPublicationDateLabel,
  getPublicArticleDisplayId,
  getPublicArticlePath,
  getPublicArticleUrl,
} from '../lib/publicationUtils';
import { auth } from '../lib/firebase';
import { applySeoMetadata } from '../lib/seo';
import { generateAcademicCitations } from '../lib/workflow';
import { useApp } from '../context/AppContext';
import {
  JournalCover,
  AequivaraMonogram,
  PublicationCertificateModal,
} from '../components/BrandMark';
import { FormattedManuscriptRenderer } from '../components/editorial/FormattedManuscriptRenderer';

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
              {currentIssue.season_year} · Published {currentIssue.publication_date} · Open Access Journal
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
                {issuePapers.map((paper, i) => {
                  const displayId = getPublicArticleDisplayId(paper);
                  const articlePath = getPublicArticlePath(paper);
                  return (
                    <article key={paper.id} className="py-6 space-y-2">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono text-[#5B6676] tabular-nums">
                        <span>{String(i + 1).padStart(2, '0')}</span>
                        <span aria-hidden="true">·</span>
                        <span>{CONTENT_TYPE_LABELS[paper.content_type]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{paper.category}</span>
                        {displayId && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-[#0B192C]">{displayId}</span>
                          </>
                        )}
                      </div>
                      <h3 className="font-serif text-2xl font-semibold text-[#0B192C]">
                        <a
                          href={articlePath}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(articlePath);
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
                        <button
                          type="button"
                          onClick={() => navigate(articlePath)}
                          className="font-semibold text-[#0B192C] underline underline-offset-4 hover:text-[#9C7932] cursor-pointer"
                        >
                          Read Full Paper &amp; Download PDF
                        </button>
                      </div>
                    </article>
                  );
                })}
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
              <button
                type="button"
                onClick={() => navigate(`/archive?issue=${issue.id}`)}
                className="text-sm font-semibold text-[#0B192C] underline underline-offset-4 hover:text-[#9C7932] cursor-pointer"
              >
                Explore Issue Contents
              </button>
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
  const [blogFile, setBlogFile] = useState<File | null>(null);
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
        getPublicArticleDisplayId(p).toLowerCase().includes(q)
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
    if (blogFile) {
      const check = validateManuscriptDocumentFile(blogFile);
      if (!check.ok) {
        showNotice('error', check.error);
        return;
      }
    }
    setBlogSaving(true);
    try {
      const firebaseUid = user.firebaseUid || auth.currentUser?.uid || null;
      if (user.role !== 'founder' && firebaseUid) {
        let preallocatedId: string | undefined;
        let docFields: {
          documentPath?: string;
          documentName?: string;
          documentMimeType?: string;
          documentDownloadURL?: string;
        } = {};
        if (blogFile) {
          preallocatedId = allocateManuscriptId();
          const uploaded = await uploadManuscriptDocumentFile({
            uid: firebaseUid,
            manuscriptId: preallocatedId,
            file: blogFile,
          });
          docFields = {
            documentPath: uploaded.storagePath,
            documentName: uploaded.fileName,
            documentMimeType: uploaded.mimeType,
            documentDownloadURL: uploaded.downloadURL,
          };
        }
        const res = await submitAuthorManuscript({
          preallocatedId,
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
          institution: user.affiliation || 'Independent Legal Contributor',
          publicationTier: 'free_website',
          isDailyNews: true,
          newsDate: blogNewsDate,
          manuscriptContent: blogBody.trim().length >= 100 ? blogBody : `${blogSummary}\n\n${blogBody}`.trim(),
          declarationAccepted: true,
          ...docFields,
        });
        showNotice(
          'success',
          `Daily Legal News / Blog saved in Firestore (${res.manuscriptId}) — Status: Pending Review.`
        );
      } else {
        const fd = new FormData();
        fd.append('title', blogTitle);
        fd.append('category', blogCategory);
        fd.append('abstract', blogSummary);
        fd.append('bodyText', blogBody);
        fd.append('authorBio', blogAuthorBio);
        fd.append('newsDate', blogNewsDate);
        if (blogFile) fd.append('manuscript', blogFile);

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
      setBlogFile(null);
      setShowDailyComposer(false);
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to upload daily legal blog.');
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
            <div>
              <label className="block text-xs font-medium text-[#0B192C] mb-1">
                Attach PDF / DOCX (Optional)
              </label>
              <input
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={(e) => setBlogFile(e.target.files?.[0] || null)}
                className="w-full px-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={blogSaving}
            className="px-6 py-3 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 cursor-pointer"
          >
            {blogSaving
              ? 'Uploading...'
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
              placeholder="Search title, author, keyword, or Article ID (e.g. AILR-2026-001)..."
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
          {filtered.map((paper) => {
            const displayId = getPublicArticleDisplayId(paper);
            const articlePath = getPublicArticlePath(paper);
            return (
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
                  {displayId && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#0B192C]">{displayId}</span>
                    </>
                  )}
                </div>
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B192C]">
                  <a
                    href={articlePath}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(articlePath);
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
                  <button
                    type="button"
                    onClick={() => navigate(articlePath)}
                    className="font-semibold text-[#0B192C] underline underline-offset-4 hover:text-[#9C7932] cursor-pointer"
                  >
                    Read Paper &amp; PDF
                  </button>
                </div>
              </article>
            );
          })}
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

  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    const applyPaper = (resolved: PaperSummary) => {
      setPaper(resolved);
      const pubDate = resolved.published_at
        ? resolved.published_at.slice(0, 10)
        : new Date().toISOString().slice(0, 10);
      const authors = [resolved.author_name, ...(resolved.co_authors || [])];
      const displayId = getPublicArticleDisplayId(resolved);
      const canonicalPath = getPublicArticlePath(resolved);
      const pdfUrl =
        resolved.source !== 'firestore' && !bootstrap?.isStaticFallback
          ? `${window.location.origin}/api/public/papers/${encodeURIComponent(resolved.slug)}/formatted-pdf`
          : resolved.document_download_url || undefined;

      applySeoMetadata({
        title: resolved.title,
        description: resolved.abstract.slice(0, 155),
        path: canonicalPath,
        type: 'article',
        scholarMeta: {
          title: resolved.title,
          authors,
          publicationDate: pubDate,
          volume: resolved.volume,
          issue: resolved.issue_number,
          keywords: resolved.keywords,
          articleId: displayId || undefined,
          pdfUrl,
        },
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'ScholarlyArticle',
          headline: resolved.title,
          abstract: resolved.abstract,
          author: authors.map((name) => ({ '@type': 'Person', name })),
          datePublished: pubDate,
          ...(displayId ? { identifier: displayId } : {}),
          url: `${window.location.origin}${canonicalPath}`,
          isPartOf: {
            '@type': 'Periodical',
            name: BRAND.fullName,
            publisher: { '@type': 'Organization', name: BRAND.publisher },
          },
          keywords: resolved.keywords,
        },
      });
    };

    const normalizedSlug = slug.trim().toLowerCase();
    const localMatch = bootstrap?.publishedPapers.find((p) => {
      const candidates = [p.slug, p.article_id, p.tracking_id]
        .filter((v): v is string => Boolean(v))
        .map((v) => v.trim().toLowerCase());
      return candidates.includes(normalizedSlug);
    });

    if (bootstrap?.isStaticFallback) {
      if (localMatch) {
        applyPaper(localMatch);
        setLoading(false);
        return;
      }
      fetchPublishedManuscriptBySlugOrId(slug)
        .then((ms) => {
          if (!active) return;
          if (ms) {
            const currentIssue =
              bootstrap.issues.find((i) => i.is_current === 1) || bootstrap.issues[0] || null;
            applyPaper(mapPublishedManuscriptToPaperSummary(ms, currentIssue));
          } else {
            setError('Published paper not found.');
          }
        })
        .catch(() => {
          if (active) setError('Published paper not found.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }

    if (localMatch && localMatch.source === 'firestore') {
      applyPaper(localMatch);
      setLoading(false);
      return () => {
        active = false;
      };
    }

    if (localMatch) {
      applyPaper(localMatch);
      setLoading(false);
      return () => {
        active = false;
      };
    }

    fetchPublishedManuscriptBySlugOrId(slug)
      .then((ms) => {
        if (!active) return;
        if (ms) {
          const currentIssue =
            bootstrap?.issues.find((i) => i.is_current === 1) || bootstrap?.issues[0] || null;
          applyPaper(mapPublishedManuscriptToPaperSummary(ms, currentIssue));
          setLoading(false);
          return;
        }
        return apiRequest<{ paper: PaperSummary }>(`/api/public/papers/${encodeURIComponent(slug)}`)
          .then((res) => {
            if (!active) return;
            applyPaper(res.paper);
          })
          .catch((err) => {
            if (active) {
              setError(err instanceof Error ? err.message : 'Published paper not found.');
            }
          })
          .finally(() => {
            if (active) setLoading(false);
          });
      })
      .catch(() => {
        if (!active) return;
        apiRequest<{ paper: PaperSummary }>(`/api/public/papers/${encodeURIComponent(slug)}`)
          .then((res) => {
            if (!active) return;
            applyPaper(res.paper);
          })
          .catch((err) => {
            if (active) {
              setError(err instanceof Error ? err.message : 'Published paper not found.');
            }
          })
          .finally(() => {
            if (active) setLoading(false);
          });
      });
    return () => {
      active = false;
    };
  }, [slug, bootstrap]);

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

  const pubYear =
    paper.publication_year ||
    (paper.published_at ? new Date(paper.published_at).getFullYear() : 2026);
  const displayId = getPublicArticleDisplayId(paper);
  const canonicalPath = getPublicArticlePath(paper);
  const canonicalUrl = getPublicArticleUrl(paper);
  const shareLinks = buildArticleShareLinks({
    title: paper.title,
    articleId: displayId || undefined,
    url: canonicalUrl,
  });
  const pubDateLabel = formatPublicationDateLabel(paper.published_at);
  const verifyPath = paper.certificate_id
    ? buildVerifyCertificatePath(paper.certificate_id)
    : displayId
      ? `/verify/${displayId.toLowerCase()}`
      : '/verify';

  const citations = generateAcademicCitations({
    authorName: paper.author_name,
    coAuthors: paper.co_authors,
    title: paper.title,
    volume: paper.volume,
    issueNumber: paper.issue_number,
    articleId: displayId || undefined,
    year: pubYear,
    contentType: paper.content_type,
    url: canonicalUrl,
  });

  const copyCitation = (label: string, text: string) => {
    navigator.clipboard?.writeText(text);
    showNotice('success', `${label} citation copied to clipboard.`);
  };

  const copyPermanentLink = () => {
    navigator.clipboard?.writeText(canonicalUrl);
    setCopiedLink(true);
    showNotice('success', 'Permanent article URL copied to clipboard.');
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const formattedPdfHref = `/api/public/papers/${encodeURIComponent(paper.slug)}/formatted-pdf`;
  const rawUploadedPdfHref = paper.file_id
    ? `/api/files/${encodeURIComponent(paper.file_id)}?download=1`
    : null;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {/* Formal Academic PDF Print Masthead */}
      <div className="bg-white border border-[#E5DFD3] p-8 sm:p-12">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b-2 border-[#0B192C]">
          <div className="flex items-center gap-3">
            <AequivaraMonogram size={40} variant="navy" />
            <div>
              <div className="font-serif text-lg font-semibold text-[#0B192C]">
                {BRAND.fullName} ({BRAND.abbreviation})
              </div>
              <div className="text-xs font-mono text-[#5B6676]">
                {BRAND.publisher} · Open Access Peer-Reviewed Journal
              </div>
            </div>
          </div>
          <div className="text-right text-xs font-mono text-[#5B6676] tabular-nums">
            <div>
              {paper.volume && paper.issue_number
                ? `Volume ${paper.volume}, Issue ${paper.issue_number}`
                : 'Online Publication'}
              {pubYear ? ` · ${pubYear}` : ''}
            </div>
            {displayId && (
              <div className="font-semibold text-[#0B192C]">Article ID: {displayId}</div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 pt-10">
          {/* Primary Reading Column */}
          <article className="lg:col-span-8 space-y-8">
            <div className="space-y-3">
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
              </div>
              <h1 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-semibold text-[#0B192C] leading-[1.15]">
                {paper.title}
              </h1>
              <div className="pt-2 text-sm text-[#333D4B]">
                <strong className="text-[#0B192C]">{paper.author_name}</strong>
                {paper.co_authors.length > 0 && `, ${paper.co_authors.join(', ')}`}
                {paper.author_affiliation && (
                  <span className="block text-xs text-[#5B6676] mt-0.5">
                    {paper.author_affiliation}
                  </span>
                )}
              </div>
            </div>

            <div className="py-6 border-y border-[#E5DFD3] space-y-3">
              <h2 className="font-serif text-xl font-semibold text-[#0B192C]">Abstract</h2>
              <p className="text-sm sm:text-base text-[#333D4B] leading-[1.8]">
                {paper.abstract}
              </p>
              {paper.keywords && (
                <p className="text-xs text-[#5B6676] pt-2">
                  <strong className="text-[#0B192C]">Keywords:</strong> {paper.keywords}
                </p>
              )}
            </div>

            {paper.body_text ? (
              <FormattedManuscriptRenderer content={paper.body_text} />
            ) : (
              <div className="p-6 bg-[#FAF8F3] border border-[#E5DFD3] text-sm text-[#333D4B] space-y-3">
                <p>
                  The complete manuscript for this published contribution is available as a
                  professionally formatted Aequivara International Law Review PDF and original uploaded document
                  in the download panel.
                </p>
              </div>
            )}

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
          </article>

          {/* Scholarly Margin Sidebar */}
          <aside className="lg:col-span-4 space-y-6 no-print">
            <div className="border border-[#E5DFD3] bg-[#FAF8F3] p-5 space-y-3">
              <h3 className="font-serif text-lg font-semibold text-[#0B192C]">
                Journal PDF &amp; Downloads
              </h3>
              <p className="text-xs text-[#5B6676] leading-relaxed">
                Download the professionally formatted Aequivara International Law Review publication PDF (with
                academic cover masthead, citation block, and running headers), or download the
                exact file uploaded by the publisher.
              </p>

              {!bootstrap?.isStaticFallback && paper.source !== 'firestore' && (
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

            {/* Publication Metadata Card */}
            <div className="border border-[#E5DFD3] bg-white p-5 space-y-3">
              <h3 className="font-serif text-lg font-semibold text-[#0B192C]">
                Publication Details
              </h3>
              <dl className="space-y-2 text-xs">
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-[#5B6676] font-mono uppercase whitespace-nowrap shrink-0">Journal</dt>
                  <dd className="text-[#0B192C] font-medium text-right">{BRAND.abbreviation}</dd>
                </div>
                {displayId && (
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-[#5B6676] font-mono uppercase whitespace-nowrap shrink-0">Article ID</dt>
                    <dd className="text-[#0B192C] font-mono font-semibold text-right">{displayId}</dd>
                  </div>
                )}
                {paper.volume && paper.issue_number && (
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-[#5B6676] font-mono uppercase whitespace-nowrap shrink-0">Vol. / Issue</dt>
                    <dd className="text-[#0B192C] font-mono text-right whitespace-nowrap">
                      Vol. {paper.volume}, Issue {paper.issue_number} ({pubYear})
                    </dd>
                  </div>
                )}
                {pubDateLabel && (
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-[#5B6676] font-mono uppercase whitespace-nowrap shrink-0">Published</dt>
                    <dd className="text-[#0B192C] text-right whitespace-nowrap">{pubDateLabel}</dd>
                  </div>
                )}
                <div className="pt-2 border-t border-[#E5DFD3] space-y-1">
                  <dt className="text-[#5B6676] font-mono uppercase flex items-center gap-1">
                    <Link2 size={12} />
                    <span>Permanent URL</span>
                  </dt>
                  <dd className="font-mono text-[11px] text-[#0B192C] break-all">{canonicalPath}</dd>
                </div>
              </dl>
              <button
                type="button"
                onClick={copyPermanentLink}
                className="w-full py-2 px-3 text-xs font-semibold border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedLink ? <Check size={13} className="text-[#1E6B45]" /> : <Copy size={13} />}
                <span>{copiedLink ? 'Link Copied' : 'Copy Permanent Article Link'}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate(verifyPath)}
                className="w-full py-2 px-3 text-xs font-medium text-[#0B192C] hover:text-[#9C7932] flex items-center justify-center gap-1.5 underline underline-offset-4 cursor-pointer"
              >
                <ShieldCheck size={13} />
                <span>Verify Certificate Online</span>
              </button>
            </div>

            {/* Share Publication */}
            <div className="border border-[#E5DFD3] bg-[#FAF8F3] p-5 space-y-3">
              <h3 className="font-serif text-lg font-semibold text-[#0B192C] flex items-center gap-2">
                <Share2 size={16} className="text-[#9C7932]" />
                <span>Share Publication</span>
              </h3>
              <div className="grid grid-cols-2 gap-2 text-xs font-medium">
                <a
                  href={shareLinks.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2 px-3 text-center border border-[#D8D0C1] bg-white text-[#0B192C] hover:border-[#0B192C] transition-colors"
                >
                  WhatsApp
                </a>
                <a
                  href={shareLinks.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2 px-3 text-center border border-[#D8D0C1] bg-white text-[#0B192C] hover:border-[#0B192C] transition-colors"
                >
                  LinkedIn
                </a>
                <a
                  href={shareLinks.twitter}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2 px-3 text-center border border-[#D8D0C1] bg-white text-[#0B192C] hover:border-[#0B192C] transition-colors"
                >
                  X (Twitter)
                </a>
                <a
                  href={shareLinks.email}
                  className="py-2 px-3 text-center border border-[#D8D0C1] bg-white text-[#0B192C] hover:border-[#0B192C] transition-colors inline-flex items-center justify-center gap-1"
                >
                  <Mail size={12} />
                  <span>Email</span>
                </a>
              </div>
            </div>

            <div className="border border-[#E5DFD3] bg-white p-5 space-y-4">
              <h3 className="font-serif text-lg font-semibold text-[#0B192C]">
                How to Cite
              </h3>
              {(
                [
                  ['Recommended', citations.recommended],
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
          </aside>
        </div>
      </div>

      {showCert && (
        <PublicationCertificateModal
          paper={paper}
          onClose={() => setShowCert(false)}
          onVerifyNavigate={(verifyRoute) => {
            setShowCert(false);
            navigate(verifyRoute);
          }}
        />
      )}
    </div>
  );
}
