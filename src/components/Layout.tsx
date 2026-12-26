import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Clock, FileText, Menu, Search, X } from 'lucide-react';
import { BRAND, LEGAL_CATEGORIES } from '../lib/constants';
import { useApp } from '../context/AppContext';
import { AequivaraMonogram } from './BrandMark';

const SITE_PAGES_INDEX = [
  { label: 'Home — Aequivara International Law Review', to: '/', keywords: 'home main journal aequivara ailr' },
  { label: 'Submit Your Research Manuscript', to: '/submit', keywords: 'submit upload paper blog free paid' },
  { label: 'Research & Manuscripts', to: '/research', keywords: 'research manuscripts papers peer reviewed' },
  { label: 'Daily Blogs', to: '/daily-blogs', keywords: 'daily blogs commentary essays' },
  { label: 'Legal News Portal', to: '/legal-news', keywords: 'legal news supreme court updates headlines' },
  { label: 'Current Issue (Volume 1, Issue 1)', to: '/current-issue', keywords: 'current issue volume latest' },
  { label: 'Research Archive & Papers', to: '/archive', keywords: 'archive research papers download pdf' },
  { label: 'Research Visibility Assistance (7 Platforms)', to: '/visibility-assistance', keywords: 'visibility platform assistance ssrn google scholar zenodo academia scribd figshare crossref' },
  { label: 'Internships (Coming Soon)', to: '/internships', keywords: 'internship law students coming soon fellowship' },
  { label: 'Author Guidelines & Writing Format', to: '/author-guidelines', keywords: 'guidelines format how to write blog research paper citation' },
  { label: 'Publication Charges (Free Website / Paid Platforms)', to: '/publication-charges', keywords: 'fees charges free paid payment' },
  { label: 'Editorial Board', to: '/editorial-board', keywords: 'editorial board editors reviewers' },
  { label: 'Apply for Editorial Position', to: '/apply-editor', keywords: 'apply editor join board' },
  { label: 'Founder & Publisher — Kunal Koko', to: '/founder', keywords: 'founder publisher kunal koko legal publications' },
  { label: 'About Aequivara International Law Review', to: '/about', keywords: 'about mission identity aequivara' },
  { label: 'Aims & Scope (15 Legal Categories)', to: '/aims-and-scope', keywords: 'aims scope categories constitutional corporate' },
  { label: 'Peer Review Policy', to: '/peer-review-policy', keywords: 'double blind peer review policy' },
  { label: 'Publication Ethics & Malpractice', to: '/publication-ethics', keywords: 'ethics cope misconduct' },
  { label: 'Plagiarism Policy', to: '/plagiarism-policy', keywords: 'plagiarism similarity check' },
  { label: 'Contact Editorial Office', to: '/contact', keywords: 'contact email editor.aequivara@gmail.com' },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const {
    pathname,
    navigate,
    resolveHref,
    bootstrap,
    loadingBootstrap,
    user,
    logout,
    notice,
    clearNotice,
  } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [now, setNow] = useState<Date>(() => new Date());
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 40);
    }
  }, [searchOpen]);

  const liveDateTime = useMemo(() => {
    const datePart = now.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const timePart = now.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
    return `${datePart} · ${timePart}`;
  }, [now]);

  const editorialEmail = bootstrap?.settings.editorialEmail || BRAND.defaultEditorialEmail;

  const isVerifiedFounder = user?.role === 'founder' && user?.isVerifiedFounder === true;

  const dashboardRoute = isVerifiedFounder
    ? '/founder-console'
    : user && ['managing_editor', 'editor', 'reviewer'].includes(user.role)
      ? '/dashboard/editor'
      : '/dashboard/author';

  const dashboardLabel = isVerifiedFounder
    ? 'Founder Console'
    : user && ['managing_editor', 'editor', 'reviewer'].includes(user.role)
      ? 'Editor Portal'
      : 'Author Portal';

  const navItems = [
    { label: 'Research', to: '/research' },
    { label: 'Daily Blogs', to: '/daily-blogs' },
    { label: 'Legal News', to: '/legal-news' },
    { label: 'Current Issue', to: '/current-issue' },
    { label: 'Visibility', to: '/visibility-assistance' },
  ];

  const handleLink = (e: React.MouseEvent, to: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    setSearchOpen(false);
    navigate(to);
  };

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const papers = bootstrap?.publishedPapers || [];
    if (!q) {
      return {
        papers: papers.slice(0, 4),
        pages: SITE_PAGES_INDEX.slice(0, 7),
        categories: LEGAL_CATEGORIES.slice(0, 6),
      };
    }
    return {
      papers: papers.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.author_name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.abstract.toLowerCase().includes(q) ||
          p.keywords.toLowerCase().includes(q) ||
          p.tracking_id.toLowerCase().includes(q)
      ),
      pages: SITE_PAGES_INDEX.filter(
        (pg) => pg.label.toLowerCase().includes(q) || pg.keywords.toLowerCase().includes(q)
      ),
      categories: LEGAL_CATEGORIES.filter((cat) => cat.toLowerCase().includes(q)),
    };
  }, [searchQuery, bootstrap?.publishedPapers]);

  if (loadingBootstrap && !bootstrap) {
    return (
      <div className="min-h-screen bg-[#0B192C] text-[#FAF8F3] flex flex-col items-center justify-center p-6">
        <AequivaraMonogram size={88} variant="navy" />
        <p className="font-serif text-2xl tracking-wide mt-5">{BRAND.fullName}</p>
        <p className="text-xs tracking-[0.22em] text-[#C8A45D] uppercase mt-2">
          {BRAND.tagline}
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-[#161B24]">
      {/* Operational Journal Masthead Strip */}
      <div className="no-print bg-[#06101D] text-[#CBD5E1] border-b border-[#C8A45D]/20 text-[11px]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0 truncate">
            <span className="sm:hidden font-serif tracking-[0.12em] text-[#E8D9B5] font-medium whitespace-nowrap">
              {BRAND.shortName} · {BRAND.abbreviation}
            </span>
            <Clock size={12} className="hidden sm:inline text-[#C8A45D] shrink-0" />
            <span className="hidden sm:inline font-mono tabular-nums text-[#E8D9B5] whitespace-nowrap">
              {liveDateTime}
            </span>
            <span className="hidden md:inline text-white/25">|</span>
            <span className="hidden md:inline truncate text-[#94A3B8]">
              {BRAND.fullName} · {BRAND.publisher}
            </span>
          </div>
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <a
              href={resolveHref('/author-guidelines')}
              onClick={(e) => handleLink(e, '/author-guidelines')}
              className="hidden md:inline text-[#CBD5E1] hover:text-[#E8D9B5] editorial-transition whitespace-nowrap"
            >
              Writing Guide
            </a>
            <a
              href={resolveHref('/editorial-board')}
              onClick={(e) => handleLink(e, '/editorial-board')}
              className="hidden md:inline text-[#CBD5E1] hover:text-[#E8D9B5] editorial-transition whitespace-nowrap"
            >
              Editorial Board
            </a>
            <a
              href={`mailto:${editorialEmail}`}
              className="hidden lg:inline text-[#94A3B8] hover:text-[#FAF8F3] editorial-transition whitespace-nowrap"
            >
              {editorialEmail}
            </a>
            {!user && (
              <a
                href={resolveHref('/auth')}
                onClick={(e) => handleLink(e, '/auth')}
                className="text-[#FAF8F3] hover:text-[#E8D9B5] underline underline-offset-2 whitespace-nowrap"
              >
                Sign In
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Primary 3-Zone Sticky Navigation Bar */}
      <header className="no-print sticky top-0 z-40 bg-[#0B192C]/98 backdrop-blur border-b border-[#C8A45D]/35">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark + Crest */}
          <a
            href={resolveHref('/')}
            onClick={(e) => handleLink(e, '/')}
            className="flex items-center gap-3 whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8A45D]"
            aria-label="Aequivara International Law Review Home"
          >
            <AequivaraMonogram size={44} variant="navy" />
            <span className="font-serif text-xl sm:text-2xl font-semibold tracking-[0.09em] text-[#FAF8F3]">
              {BRAND.shortName}
            </span>
          </a>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#E2E8F0]"
          >
            {navItems.map((item) => {
              const active = pathname === item.to;
              return (
                <a
                  key={item.to}
                  href={resolveHref(item.to)}
                  onClick={(e) => handleLink(e, item.to)}
                  className={`whitespace-nowrap shrink-0 py-1 editorial-transition border-b ${
                    active
                      ? 'text-[#E8D9B5] border-[#C8A45D]'
                      : 'border-transparent hover:text-[#FAF8F3] hover:border-[#C8A45D]/60'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Global Search Trigger + Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search Aequivara International Law Review"
              title="Search papers, legal blogs, categories & pages (Ctrl+K)"
              className="inline-flex items-center justify-center w-10 h-10 border border-[#C8A45D]/40 text-[#E8D9B5] hover:bg-white/10 hover:text-[#FAF8F3] editorial-transition cursor-pointer"
            >
              <Search size={17} />
            </button>

            {user ? (
              <button
                type="button"
                onClick={() => navigate(dashboardRoute)}
                className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-semibold tracking-wide bg-[#C8A45D] text-[#0B192C] hover:bg-[#D5B574] editorial-transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                {dashboardLabel}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/submit')}
                className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-semibold tracking-wide bg-[#C8A45D] text-[#0B192C] hover:bg-[#D5B574] editorial-transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                Submit Research
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 text-[#FAF8F3] hover:text-[#C8A45D] cursor-pointer"
            >
              {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-[#0B192C] border-t border-[#C8A45D]/25 px-4 py-4 space-y-2">
            {[
              ...navItems,
              { label: 'Editorial Board', to: '/editorial-board' },
              { label: 'About Aequivara', to: '/about' },
              { label: 'Author Guidelines', to: '/author-guidelines' },
            ].map((item) => (
              <a
                key={item.to}
                href={resolveHref(item.to)}
                onClick={(e) => handleLink(e, item.to)}
                className="block py-2.5 text-sm font-medium text-[#E2E8F0] hover:text-[#E8D9B5] border-b border-white/10"
              >
                {item.label}
              </a>
            ))}
            <div className="pt-3 flex flex-col gap-2">
              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate(dashboardRoute);
                    }}
                    className="w-full py-2.5 text-sm font-semibold bg-[#C8A45D] text-[#0B192C] cursor-pointer"
                  >
                    {dashboardLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      logout();
                    }}
                    className="w-full py-2.5 text-sm font-medium border border-[#C8A45D]/40 text-[#FAF8F3] cursor-pointer"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate('/submit');
                    }}
                    className="w-full py-2.5 text-sm font-semibold bg-[#C8A45D] text-[#0B192C] cursor-pointer"
                  >
                    Submit Research
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate('/auth');
                    }}
                    className="w-full py-2.5 text-sm font-medium border border-[#C8A45D]/40 text-[#FAF8F3] cursor-pointer"
                  >
                    Author Sign In / Register
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Global Site Search Overlay */}
      {searchOpen && (
        <div
          className="no-print fixed inset-0 z-50 bg-[#0B192C]/75 backdrop-blur-xs flex items-start justify-center pt-16 sm:pt-24 px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Global Site Search"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSearchOpen(false);
          }}
        >
          <div className="w-full max-w-2xl bg-white border border-[#C8A45D]/50 shadow-2xl overflow-hidden">
            <div className="flex items-center gap-3 px-5 py-4 border-b border-[#E5DEC9] bg-[#FAF8F3]">
              <Search size={18} className="text-[#8C6D2E] shrink-0" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search papers, daily legal blogs, authors, categories, or site sections..."
                className="flex-1 bg-transparent text-sm text-[#0B192C] placeholder:text-[#64748B] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="p-1.5 text-[#526071] hover:text-[#0B192C] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="max-h-[68vh] overflow-y-auto divide-y divide-[#EFECE2]">
              {/* Published Papers & Daily Blogs */}
              <div className="p-5">
                <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8C6D2E] mb-3">
                  Published Papers &amp; Daily Legal Blogs ({searchResults.papers.length})
                </p>
                {searchResults.papers.length === 0 ? (
                  <p className="text-xs text-[#64748B]">No matching published papers or blogs found.</p>
                ) : (
                  <div className="space-y-2.5">
                    {searchResults.papers.map((paper) => (
                      <a
                        key={paper.id}
                        href={resolveHref(`/research/${encodeURIComponent(paper.slug)}`)}
                        onClick={(e) => handleLink(e, `/research/${encodeURIComponent(paper.slug)}`)}
                        className="flex items-start justify-between gap-3 p-3 bg-[#FAF8F3] border border-[#E5DEC9] hover:border-[#0B192C] transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-mono text-[#8C6D2E]">
                            {paper.tracking_id} · {paper.category}
                          </div>
                          <div className="font-serif text-base font-semibold text-[#0B192C] line-clamp-1">
                            {paper.title}
                          </div>
                          <div className="text-xs text-[#526071]">By {paper.author_name}</div>
                        </div>
                        <FileText size={16} className="text-[#0B192C] shrink-0 mt-1" />
                      </a>
                    ))}
                  </div>
                )}
              </div>

              {/* Site Pages */}
              <div className="p-5">
                <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8C6D2E] mb-3">
                  Journal Sections &amp; Services ({searchResults.pages.length})
                </p>
                {searchResults.pages.length === 0 ? (
                  <p className="text-xs text-[#64748B]">No matching sections.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {searchResults.pages.map((pg) => (
                      <a
                        key={pg.to}
                        href={resolveHref(pg.to)}
                        onClick={(e) => handleLink(e, pg.to)}
                        className="flex items-center justify-between px-3 py-2 text-xs font-medium text-[#0B192C] border border-[#E5DEC9] hover:bg-[#FAF8F3] hover:border-[#0B192C] transition-colors"
                      >
                        <span className="truncate">{pg.label}</span>
                        <ArrowRight size={13} className="text-[#8C6D2E] shrink-0 ml-2" />
                      </a>
                    ))}
                  </div>
                )}
              </div>

              {/* Legal Research Categories */}
              {searchResults.categories.length > 0 && (
                <div className="p-5">
                  <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8C6D2E] mb-3">
                    Legal Research Categories
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {searchResults.categories.map((cat) => (
                      <a
                        key={cat}
                        href={resolveHref(`/archive?category=${encodeURIComponent(cat)}`)}
                        onClick={(e) => handleLink(e, `/archive?category=${encodeURIComponent(cat)}`)}
                        className="px-3 py-1.5 text-xs bg-[#FAF8F3] border border-[#E5DEC9] text-[#0B192C] hover:border-[#0B192C] transition-colors"
                      >
                        {cat}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Global feedback banner */}
      {notice && (
        <div
          role="status"
          className={`no-print border-b px-4 py-3 text-sm ${
            notice.type === 'success'
              ? 'bg-[#0B192C] text-[#E8D9B5] border-[#C8A45D]/50'
              : 'bg-[#7F1D1D] text-white border-[#991B1B]'
          }`}
        >
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={clearNotice}
              className="text-xs underline opacity-90 hover:opacity-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Authoritative Academic Footer */}
      <footer className="no-print bg-[#06101D] text-[#CBD5E1] border-t border-[#C8A45D]/40 mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 pb-12 border-b border-white/10">
            <div className="lg:col-span-2 space-y-4">
              <div className="flex items-center gap-3.5">
                <AequivaraMonogram size={68} variant="navy" />
                <div>
                  <div className="font-serif text-lg sm:text-xl font-semibold tracking-wide text-[#FAF8F3]">
                    {BRAND.fullName.toUpperCase()} ({BRAND.abbreviation})
                  </div>
                  <div className="text-xs italic font-serif text-[#E8D9B5]">
                    {BRAND.tagline}
                  </div>
                </div>
              </div>
              <p className="text-sm text-[#CBD5E1] leading-relaxed max-w-md">
                {BRAND.heroSupport}
              </p>
              <div className="text-xs space-y-1 text-[#94A3B8] pt-1">
                <p>
                  <span className="text-[#E8D9B5]">Published by:</span> {BRAND.publisher}
                </p>
                <p>
                  <span className="text-[#E8D9B5]">Founder &amp; Publisher:</span> {BRAND.founder}
                </p>
                <p>
                  <span className="text-[#E8D9B5]">ISSN:</span> {bootstrap?.settings.issnNotice || BRAND.issn}
                </p>
                <p>
                  <span className="text-[#E8D9B5]">Editorial Contact:</span>{' '}
                  <a
                    href={`mailto:${editorialEmail}`}
                    className="underline hover:text-[#FAF8F3]"
                  >
                    {editorialEmail}
                  </a>
                </p>
              </div>
            </div>

            <div>
              <h4 className="font-serif text-base font-semibold text-[#FAF8F3] mb-4">
                The Journal
              </h4>
              <ul className="space-y-2.5 text-sm">
                {[
                  ['Home', '/'],
                  ['About Aequivara', '/about'],
                  ['Aims & Scope', '/aims-and-scope'],
                  ['Research & Manuscripts', '/research'],
                  ['Daily Blogs', '/daily-blogs'],
                  ['Legal News', '/legal-news'],
                  ['Current Issue', '/current-issue'],
                  ['Previous Issues', '/previous-issues'],
                  ['Research Archive', '/archive'],
                  ['Founder & Publisher', '/founder'],
                ].map(([label, to]) => (
                  <li key={to}>
                    <a
                      href={resolveHref(to)}
                      onClick={(e) => handleLink(e, to)}
                      className="hover:text-[#E8D9B5] editorial-transition"
                    >
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="font-serif text-base font-semibold text-[#FAF8F3] mb-4">
                Authors &amp; Editorial
              </h4>
              <ul className="space-y-2.5 text-sm">
                {[
                  ['Submit Your Research', '/submit'],
                  ['Author Guidelines & Format', '/author-guidelines'],
                  ['Editorial Board', '/editorial-board'],
                  ['Apply for Editorial Position', '/apply-editor'],
                  ['Internships (Coming Soon)', '/internships'],
                  ['Peer Review Policy', '/peer-review-policy'],
                  ['Publication Charges (Free / Paid)', '/publication-charges'],
                  ['Research Platform Assistance', '/visibility-assistance'],
                  ['Author Sign In', '/auth'],
                ].map(([label, to]) => (
                  <li key={to}>
                    <a
                      href={resolveHref(to)}
                      onClick={(e) => handleLink(e, to)}
                      className="hover:text-[#E8D9B5] editorial-transition"
                    >
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="font-serif text-base font-semibold text-[#FAF8F3] mb-4">
                Ethics &amp; Governance
              </h4>
              <ul className="space-y-2.5 text-sm">
                {[
                  ['Publication Ethics', '/publication-ethics'],
                  ['Plagiarism Policy', '/plagiarism-policy'],
                  ['Copyright Policy', '/copyright-policy'],
                  ['Retraction Policy', '/retraction-policy'],
                  ['Privacy Policy', '/privacy-policy'],
                  ['Terms & Conditions', '/terms'],
                  ['Contact Us', '/contact'],
                ].map(([label, to]) => (
                  <li key={to}>
                    <a
                      href={resolveHref(to)}
                      onClick={(e) => handleLink(e, to)}
                      className="hover:text-[#E8D9B5] editorial-transition"
                    >
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#94A3B8]">
            <p>
              © {new Date().getFullYear()} {BRAND.fullName} ({BRAND.abbreviation}) · {BRAND.publisher}. All rights reserved.
            </p>
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <a
                href={BRAND.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Aequivara International Law Review on LinkedIn"
                className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#C8A45D]/40 bg-[#0B192C]/80 text-[#E8D9B5] hover:text-[#FAF8F3] hover:border-[#C8A45D] editorial-transition font-medium"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                  className="shrink-0"
                >
                  <path d="M19 3A2 2 0 0 1 21 5V19A2 2 0 0 1 19 21H5A2 2 0 0 1 3 19V5A2 2 0 0 1 5 3H19ZM8.34 17V10.67H6.22V17H8.34ZM7.28 9.79C8.02 9.79 8.48 9.3 8.48 8.69C8.47 8.07 8.02 7.59 7.29 7.59C6.57 7.59 6.09 8.07 6.09 8.69C6.09 9.3 6.55 9.79 7.27 9.79H7.28ZM17.91 17V13.38C17.91 11.44 16.87 10.54 15.49 10.54C14.37 10.54 13.87 11.16 13.59 11.59V10.67H11.47C11.5 11.27 11.47 17 11.47 17H13.59V13.46C13.59 13.27 13.6 13.08 13.66 12.95C13.81 12.57 14.16 12.18 14.74 12.18C15.5 12.18 15.8 12.76 15.8 13.6V17H17.91Z" />
                </svg>
                <span>LinkedIn</span>
              </a>
              <a
                href={BRAND.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Aequivara International Law Review on Instagram"
                className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#C8A45D]/40 bg-[#0B192C]/80 text-[#E8D9B5] hover:text-[#FAF8F3] hover:border-[#C8A45D] editorial-transition font-medium"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="shrink-0"
                >
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
                <span>Instagram</span>
              </a>
              {user && (
                <button
                  type="button"
                  onClick={logout}
                  className="hover:text-[#E8D9B5] underline cursor-pointer ml-1"
                >
                  Sign Out ({user.email})
                </button>
              )}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
