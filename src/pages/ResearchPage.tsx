import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Download, FileText, Search, ShieldCheck } from 'lucide-react';
import { BRAND, CONTENT_TYPE_LABELS, LEGAL_CATEGORIES } from '../lib/constants';
import { getPublicArticleDisplayId, getPublicArticlePath } from '../lib/publicationUtils';
import { applySeoMetadata } from '../lib/seo';
import { useApp } from '../context/AppContext';

export function ResearchPage() {
  const { bootstrap, navigate } = useApp();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('ALL');
  const [paperType, setPaperType] = useState<'ALL' | 'research_paper' | 'legal_article'>('ALL');

  useEffect(() => {
    applySeoMetadata({
      title: 'Research & Manuscripts',
      description: `Browse peer-reviewed legal research papers and scholarly manuscripts published in ${BRAND.fullName} (${BRAND.abbreviation}).`,
      path: '/research',
    });
  }, []);

  // Strictly display ONLY scholarly research papers and legal articles (never daily blogs or news)
  const manuscripts = useMemo(() => {
    const all = bootstrap?.publishedPapers || [];
    return all.filter(
      (p) =>
        (p.content_type === 'research_paper' || p.content_type === 'legal_article') &&
        p.is_daily_news !== 1
    );
  }, [bootstrap?.publishedPapers]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return manuscripts.filter((p) => {
      if (category !== 'ALL' && p.category !== category) return false;
      if (paperType !== 'ALL' && p.content_type !== paperType) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.author_name.toLowerCase().includes(q) ||
        p.abstract.toLowerCase().includes(q) ||
        p.keywords.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        getPublicArticleDisplayId(p).toLowerCase().includes(q)
      );
    });
  }, [manuscripts, query, category, paperType]);

  return (
    <div className="bg-[#FBF9F5]">
      {/* Formal Scholarly Masthead */}
      <section className="bg-[#0B192C] text-[#FAF8F3] border-b border-[#C8A45D]/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-8 space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.2em] text-[#E8D9B5]">
              <BookOpen size={14} className="text-[#C8A45D]" />
              <span>Peer-Reviewed Scholarly Archive · {BRAND.abbreviation}</span>
            </div>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.08]">
              Research &amp; Manuscripts
            </h1>
            <p className="text-sm sm:text-base text-[#CBD5E1] max-w-2xl leading-relaxed">
              Full-length doctrinal research papers and peer-reviewed legal articles published after
              editorial screening and Founder approval. Every publication includes permanent citation
              blocks and downloadable manuscript access.
            </p>
          </div>
          <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col items-start lg:items-end gap-3">
            <button
              type="button"
              onClick={() => navigate('/submit')}
              className="px-6 py-3 text-xs font-semibold tracking-wide bg-[#C8A45D] text-[#0B192C] hover:bg-[#D5B574] transition-colors cursor-pointer"
            >
              Submit Research Manuscript
            </button>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#94A3B8]">
              <ShieldCheck size={13} className="text-[#C8A45D]" />
              <span>Double-Blind Peer Review · Free Publication</span>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        {/* Scholarly Search & Filters */}
        <div className="bg-white border border-[#E5DFD3] p-5 grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-6 relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, author, institution, keywords, or manuscript ID..."
              className="w-full pl-10 pr-4 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Filter by legal category"
              className="w-full px-3 py-2.5 text-xs border border-[#D8D0C1] bg-[#FAF8F3] focus:outline-none focus:border-[#0B192C]"
            >
              <option value="ALL">All Subject Categories</option>
              {LEGAL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={paperType}
              onChange={(e) => setPaperType(e.target.value as 'ALL' | 'research_paper' | 'legal_article')}
              aria-label="Filter by manuscript type"
              className="w-full px-3 py-2.5 text-xs border border-[#D8D0C1] bg-[#FAF8F3] focus:outline-none focus:border-[#0B192C]"
            >
              <option value="ALL">All Scholarly Works</option>
              <option value="research_paper">Research Papers</option>
              <option value="legal_article">Legal Articles</option>
            </select>
          </div>
        </div>

        {/* Results Meta */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DFD3] pb-3 text-xs font-mono text-[#5B6676]">
          <span>
            SHOWING {filtered.length} PUBLISHED MANUSCRIPT{filtered.length === 1 ? '' : 'S'}
          </span>
          <button
            type="button"
            onClick={() => navigate('/archive')}
            className="text-[#0B192C] hover:text-[#9C7932] underline underline-offset-4 cursor-pointer"
          >
            Browse Full Volume Archive
          </button>
        </div>

        {/* Scholarly Journal Listing */}
        {filtered.length === 0 ? (
          <div className="bg-white border border-[#E5DFD3] p-12 text-center space-y-4">
            <FileText size={32} className="mx-auto text-[#C8A45D]" />
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B192C]">
              No Matching Research Manuscripts Published Yet
            </h2>
            <p className="text-sm text-[#5B6676] max-w-lg mx-auto">
              Submitted research papers enter double-blind peer review and appear in this scholarly
              index once formally approved by the Founder.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('/submit')}
                className="px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
              >
                Submit a Research Manuscript
              </button>
              <button
                type="button"
                onClick={() => navigate('/author-guidelines')}
                className="px-5 py-2.5 text-xs font-semibold border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
              >
                Read Author Guidelines
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-[#E5DFD3] divide-y divide-[#E5DFD3]">
            {filtered.map((paper, index) => {
              const displayId = getPublicArticleDisplayId(paper);
              const paperPath = getPublicArticlePath(paper);
              return (
                <article key={paper.id} className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-2 space-y-1.5 font-mono text-[11px] text-[#5B6676] tabular-nums">
                    <div className="text-2xl font-serif font-semibold text-[#C8A45D]">
                      {String(index + 1).padStart(2, '0')}
                    </div>
                    {displayId && (
                      <div className="font-semibold text-[#0B192C]">{displayId}</div>
                    )}
                    {paper.volume && paper.issue_number && (
                      <div>
                        Vol. {paper.volume}, Issue {paper.issue_number}
                      </div>
                    )}
                    <div>{CONTENT_TYPE_LABELS[paper.content_type]}</div>
                    <div className="text-[#8C6D2E]">{paper.category}</div>
                    {paper.published_at && <div>{paper.published_at.slice(0, 10)}</div>}
                  </div>

                  <div className="lg:col-span-10 space-y-3">
                    <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B192C] leading-snug">
                      <a
                        href={paperPath}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(paperPath);
                        }}
                        className="hover:text-[#8C6D2E] transition-colors"
                      >
                        {paper.title}
                      </a>
                    </h2>

                    <div className="text-xs sm:text-sm text-[#333D4B]">
                      <strong className="text-[#0B192C]">{paper.author_name}</strong>
                      {paper.co_authors.length > 0 ? `, ${paper.co_authors.join(', ')}` : ''}
                      {paper.author_affiliation && (
                        <span className="text-[#5B6676]"> — {paper.author_affiliation}</span>
                      )}
                    </div>

                    <p className="text-sm text-[#333D4B] leading-relaxed">{paper.abstract}</p>

                    {paper.keywords && (
                      <div className="text-xs text-[#5B6676]">
                        <strong className="text-[#0B192C]">Keywords:</strong> {paper.keywords}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-4 pt-2">
                      <button
                        type="button"
                        onClick={() => navigate(paperPath)}
                        className="px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
                      >
                        Read Full Paper &amp; Citations
                      </button>
                      {paper.document_download_url && (
                        <a
                          href={paper.document_download_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#C8A45D] bg-[#FAF8F3] text-[#0B192C] hover:bg-[#F2EDE2]"
                        >
                          <Download size={13} className="text-[#8C6D2E]" />
                          <span>Download Manuscript PDF</span>
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
