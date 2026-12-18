import React from 'react';
import { ArrowRight, BookOpen, Newspaper, PenSquare, ShieldCheck } from 'lucide-react';
import type { WorkspaceSection } from '../../lib/workspaceTypes';

interface PublishWorkSectionProps {
  manuscriptsCount: number;
  blogsCount: number;
  newsCount: number;
  onSelect: (section: WorkspaceSection) => void;
  compact?: boolean;
}

export function PublishWorkSection({
  manuscriptsCount,
  blogsCount,
  newsCount,
  onSelect,
  compact = false,
}: PublishWorkSectionProps) {
  return (
    <section className={compact ? 'space-y-4' : 'space-y-6'}>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5DFD3] pb-4">
        <div className="space-y-1">
          <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#9C7932]">
            Three Independent Publishing Channels
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B192C]">
            Publish Your Work
          </h2>
          <p className="text-xs sm:text-sm text-[#5B6676] max-w-2xl">
            Choose the dedicated editorial workflow that matches your submission. Each category has
            its own tailored editor, Firestore collection, publishing workflow, and public layout.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
        {/* A. Research Manuscript */}
        <article className="flex flex-col justify-between bg-[#0B192C] text-[#FAF8F3] border border-[#0B192C] p-6 space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-white/15 pb-3">
              <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-[#E8D9B5]">
                <BookOpen size={15} />
                <span>Option A · Peer-Reviewed</span>
              </div>
              <span className="text-[11px] font-mono text-[#CBD5E1] tabular-nums">
                {manuscriptsCount} saved
              </span>
            </div>
            <div className="space-y-2">
              <h3 className="font-serif text-2xl font-semibold text-[#FAF8F3]">
                Submit Research Manuscript
              </h3>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                Full scholarly legal papers and articles with PDF, DOC, or DOCX upload, structured
                abstract, keywords, institutional affiliation, and double-blind editorial review.
              </p>
            </div>
            <ul className="space-y-1.5 text-[11px] text-[#E2E8F0] pt-1">
              <li className="flex items-start gap-2">
                <ShieldCheck size={13} className="text-[#C8A45D] shrink-0 mt-0.5" />
                <span>PDF / DOC / DOCX upload + built-in manuscript editor</span>
              </li>
              <li className="flex items-start gap-2">
                <ShieldCheck size={13} className="text-[#C8A45D] shrink-0 mt-0.5" />
                <span>Editor review &amp; Founder approval before publication</span>
              </li>
              <li className="flex items-start gap-2">
                <ShieldCheck size={13} className="text-[#C8A45D] shrink-0 mt-0.5" />
                <span>Public scholarly citation layout (Bluebook, OSCOLA, APA)</span>
              </li>
            </ul>
          </div>

          <div className="space-y-2 pt-3 border-t border-white/15">
            <button
              type="button"
              onClick={() => onSelect('new')}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#C8A45D] text-[#0B192C] hover:bg-[#D5B574] transition-colors cursor-pointer"
            >
              <span>Submit Manuscript</span>
              <ArrowRight size={14} />
            </button>
            <button
              type="button"
              onClick={() => onSelect('submissions')}
              className="w-full px-4 py-2 text-[11px] font-medium text-[#E2E8F0] hover:text-[#FAF8F3] border border-white/20 hover:border-white/40 transition-colors cursor-pointer"
            >
              Open My Manuscripts ({manuscriptsCount})
            </button>
          </div>
        </article>

        {/* B. Daily Blog */}
        <article className="flex flex-col justify-between bg-[#FAF8F3] text-[#0B192C] border border-[#E5DFD3] border-t-4 border-t-[#C8A45D] p-6 space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-[#E5DFD3] pb-3">
              <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-[#8C6D2E]">
                <PenSquare size={15} />
                <span>Option B · Editorial Blog</span>
              </div>
              <span className="text-[11px] font-mono text-[#5B6676] tabular-nums">
                {blogsCount} posts
              </span>
            </div>
            <div className="space-y-2">
              <h3 className="font-serif text-2xl font-semibold text-[#0B192C]">
                Publish Daily Blog
              </h3>
              <p className="text-xs text-[#333D4B] leading-relaxed">
                Thoughtful legal commentary, policy essays, and case reflections with a featured
                cover image, subtitle, reading time, author profile, and modern blog layout.
              </p>
            </div>
            <ul className="space-y-1.5 text-[11px] text-[#333D4B] pt-1">
              <li className="flex items-start gap-2">
                <span className="text-[#9C7932] font-bold">·</span>
                <span>Featured image upload (JPG, PNG, WEBP up to 5 MB)</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#9C7932] font-bold">·</span>
                <span>Save Draft or Publish directly to Daily Blogs</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#9C7932] font-bold">·</span>
                <span>Modern reading layout with share links &amp; related posts</span>
              </li>
            </ul>
          </div>

          <div className="space-y-2 pt-3 border-t border-[#E5DFD3]">
            <button
              type="button"
              onClick={() => onSelect('new_blog')}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] transition-colors cursor-pointer"
            >
              <span>Write Daily Blog</span>
              <ArrowRight size={14} />
            </button>
            <button
              type="button"
              onClick={() => onSelect('blogs')}
              className="w-full px-4 py-2 text-[11px] font-medium text-[#0B192C] hover:bg-white border border-[#D8D0C1] transition-colors cursor-pointer"
            >
              Open My Blogs ({blogsCount})
            </button>
          </div>
        </article>

        {/* C. Daily News */}
        <article className="flex flex-col justify-between bg-white text-[#0B192C] border border-[#E5DFD3] border-t-4 border-t-[#991B1B] p-6 space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-[#E5DFD3] pb-3">
              <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-[#991B1B]">
                <Newspaper size={15} />
                <span>Option C · Legal Newsroom</span>
              </div>
              <span className="text-[11px] font-mono text-[#5B6676] tabular-nums">
                {newsCount} stories
              </span>
            </div>
            <div className="space-y-2">
              <h3 className="font-serif text-2xl font-semibold text-[#0B192C]">
                Publish Daily News
              </h3>
              <p className="text-xs text-[#333D4B] leading-relaxed">
                Breaking court rulings, legislative bills, regulatory circulars, and verified legal
                updates with reporter attribution, publication date, and source reference links.
              </p>
            </div>
            <ul className="space-y-1.5 text-[11px] text-[#333D4B] pt-1">
              <li className="flex items-start gap-2">
                <span className="text-[#991B1B] font-bold">·</span>
                <span>Headline, summary, date &amp; newsroom category</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#991B1B] font-bold">·</span>
                <span>Verified source &amp; reference links (HTTP/HTTPS)</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#991B1B] font-bold">·</span>
                <span>Dedicated legal news portal layout &amp; related stories</span>
              </li>
            </ul>
          </div>

          <div className="space-y-2 pt-3 border-t border-[#E5DFD3]">
            <button
              type="button"
              onClick={() => onSelect('new_news')}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#991B1B] text-white hover:bg-[#7F1D1D] transition-colors cursor-pointer"
            >
              <span>Publish Legal News</span>
              <ArrowRight size={14} />
            </button>
            <button
              type="button"
              onClick={() => onSelect('news')}
              className="w-full px-4 py-2 text-[11px] font-medium text-[#0B192C] hover:bg-[#FAF8F3] border border-[#D8D0C1] transition-colors cursor-pointer"
            >
              Open My News ({newsCount})
            </button>
          </div>
        </article>
      </div>
    </section>
  );
}
