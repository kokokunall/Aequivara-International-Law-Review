import React, { useId } from 'react';
import { BRAND } from '../lib/constants';
import type { JournalIssue, PaperSummary } from '../lib/api';

/**
 * Bespoke JurisNova Law Review (JNLR) Crest & Monogram.
 * Combines an architectural octagonal heritage seal, balanced Scales of Justice,
 * and a refined serif-inspired "JN" ligature rendered in brushed gold and ivory.
 */
export function JurisNovaMonogram({
  size = 40,
  variant = 'navy',
}: {
  size?: number;
  variant?: 'navy' | 'gold' | 'light';
}) {
  const uid = useId().replace(/:/g, '');
  const outerFill =
    variant === 'navy' ? '#07111F' : variant === 'gold' ? '#B89242' : '#FAF8F3';
  const innerFill =
    variant === 'navy' ? '#0B192C' : variant === 'gold' ? '#C8A45D' : '#FFFFFF';
  const strokeMain = variant === 'light' ? '#0B192C' : '#FAF8F3';
  const goldLight = variant === 'gold' ? '#0B192C' : '#F3E5C2';
  const goldMid = variant === 'gold' ? '#0B192C' : '#C8A45D';
  const goldDeep = variant === 'gold' ? '#07111F' : '#9C7932';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id={`jn-gold-${uid}`} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={goldLight} />
          <stop offset="50%" stopColor={goldMid} />
          <stop offset="100%" stopColor={goldDeep} />
        </linearGradient>
      </defs>

      {/* Outer seal backdrop */}
      <rect width="64" height="64" rx="8" fill={outerFill} />

      {/* Architectural chamfered crest frame */}
      <path
        d="M11 6.5H53L57.5 11V53L53 57.5H11L6.5 53V11L11 6.5Z"
        fill={innerFill}
        stroke={`url(#jn-gold-${uid})`}
        strokeWidth="1.5"
      />
      <path
        d="M14 10H50L54 14V50L50 54H14L10 50V14L14 10Z"
        stroke={goldMid}
        strokeOpacity="0.4"
        strokeWidth="0.85"
      />

      {/* Classical Scales of Justice crowning the monogram */}
      <line
        x1="32"
        y1="11.5"
        x2="32"
        y2="20"
        stroke={`url(#jn-gold-${uid})`}
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <circle cx="32" cy="11.5" r="1.5" fill={goldLight} />
      <path
        d="M19.5 15.8C24 14.8 28 15.8 32 15.8C36 15.8 40 14.8 44.5 15.8"
        stroke={`url(#jn-gold-${uid})`}
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path d="M19.5 15.8L17.4 20.5H21.6L19.5 15.8Z" stroke={goldMid} strokeWidth="0.85" />
      <path d="M44.5 15.8L42.4 20.5H46.6L44.5 15.8Z" stroke={goldMid} strokeWidth="0.85" />
      <path d="M16.6 20.6C17.6 22.3 21.4 22.3 22.4 20.6" stroke={`url(#jn-gold-${uid})`} strokeWidth="1.1" />
      <path d="M41.6 20.6C42.6 22.3 46.4 22.3 47.4 20.6" stroke={`url(#jn-gold-${uid})`} strokeWidth="1.1" />

      {/* Sculpted Serif Monogram: J */}
      <path
        d="M24.5 23.5V38.6C24.5 42.6 21.6 44.9 18 44.9C16.3 44.9 15 44.4 14.2 43.6"
        stroke={strokeMain}
        strokeWidth="2.55"
        strokeLinecap="square"
      />
      <line
        x1="20.2"
        y1="23.5"
        x2="28.8"
        y2="23.5"
        stroke={`url(#jn-gold-${uid})`}
        strokeWidth="1.7"
        strokeLinecap="square"
      />
      <circle cx="15.2" cy="43.2" r="1.3" fill={goldLight} />

      {/* Sculpted Serif Monogram: N */}
      <path
        d="M33.2 44.6V23.5H34.8L47.8 42.6V23.5"
        stroke={strokeMain}
        strokeWidth="2.45"
        strokeLinejoin="miter"
        strokeLinecap="square"
      />
      <line x1="30.8" y1="44.6" x2="35.6" y2="44.6" stroke={goldMid} strokeWidth="1.2" />
      <line x1="45.4" y1="23.5" x2="49.8" y2="23.5" stroke={goldMid} strokeWidth="1.2" />

      {/* Architectural Pedestal Rule */}
      <line x1="15.5" y1="49" x2="48.5" y2="49" stroke={`url(#jn-gold-${uid})`} strokeWidth="1.1" />
      <line x1="23" y1="51.3" x2="41" y2="51.3" stroke={goldMid} strokeOpacity="0.65" strokeWidth="0.8" />
    </svg>
  );
}

/**
 * Dedicated formal Hardcover Journal Cover Design Template generated per Volume & Issue.
 */
export function JournalCover({
  issue,
  compact = false,
}: {
  issue: JournalIssue;
  compact?: boolean;
}) {
  return (
    <div
      className={`relative bg-[#07111F] text-[#FAF8F3] border border-[#C8A45D]/70 overflow-hidden flex flex-col justify-between select-none shadow-2xl ${
        compact ? 'p-6 min-h-[330px]' : 'p-8 md:p-10 min-h-[440px]'
      }`}
    >
      {/* Hardcover book spine shading & gold foil rule */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-black/50 via-white/5 to-transparent border-r border-[#C8A45D]/20"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-3.5 left-5 border border-[#C8A45D]/35"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-x-5 left-5 top-14 h-px bg-[#C8A45D]/25"
        aria-hidden="true"
      />

      <div className="relative z-10 pl-3 flex items-center justify-between gap-4">
        <span className="font-mono text-[11px] tracking-[0.22em] text-[#E8D9B5] uppercase tabular-nums">
          Vol. {issue.volume} · Issue {issue.issue_number}
        </span>
        <span className="font-mono text-[11px] tracking-[0.18em] text-[#C8A45D] uppercase">
          {BRAND.abbreviation}
        </span>
      </div>

      <div className="relative z-10 pl-3 my-6 space-y-4">
        <JurisNovaMonogram size={compact ? 46 : 58} variant="navy" />
        <div>
          <p className="text-[11px] tracking-[0.24em] text-[#C8A45D] uppercase font-sans">
            {BRAND.publisher}
          </p>
          <h3
            className={`font-serif font-semibold tracking-tight text-[#FAF8F3] mt-1.5 leading-[1.04] ${
              compact ? 'text-2xl' : 'text-3xl md:text-4xl'
            }`}
          >
            JurisNova
            <br />
            Law Review
          </h3>
        </div>
        <div className="w-14 h-px bg-[#C8A45D]" />
        <p className="text-xs italic font-serif text-[#E8D9B5] tracking-wide">
          “{BRAND.tagline}”
        </p>
        <p className="text-xs text-[#CBD5E1] leading-relaxed max-w-xs">
          {issue.title}
        </p>
      </div>

      <div className="relative z-10 pl-3 pt-4 border-t border-[#C8A45D]/30 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#CBD5E1] font-mono tabular-nums">
        <span>{issue.season_year}</span>
        <span>ISSN: {BRAND.issn}</span>
      </div>
    </div>
  );
}

/**
 * Official Publication Certificate modal & printable template for published papers.
 */
export function PublicationCertificateModal({
  paper,
  onClose,
}: {
  paper: PaperSummary;
  onClose: () => void;
}) {
  const pubDate = paper.published_at
    ? new Date(paper.published_at).toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '2026';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#07111F]/80 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Certificate of Publication"
    >
      <div className="bg-[#FAF8F3] max-w-3xl w-full border border-[#C8A45D] p-6 md:p-10 relative">
        <div className="no-print flex items-center justify-between mb-6 pb-4 border-b border-[#DFD7C8]">
          <span className="text-sm font-medium text-[#0B192C]">
            Official Publication Certificate — {paper.tracking_id}
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 text-xs font-medium bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] transition-colors cursor-pointer"
            >
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 text-xs font-medium border border-[#0B192C]/25 text-[#0B192C] hover:bg-[#F2EDE2] transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>

        <div className="border-2 border-[#0B192C] p-6 md:p-10 bg-white relative">
          <div className="border border-[#C8A45D] p-6 md:p-10 text-center space-y-5">
            <div className="flex justify-center">
              <JurisNovaMonogram size={62} variant="navy" />
            </div>
            <div>
              <p className="text-xs tracking-[0.25em] text-[#9C7932] uppercase font-sans">
                {BRAND.publisher}
              </p>
              <h2 className="font-serif text-3xl md:text-4xl font-semibold text-[#0B192C] mt-1">
                {BRAND.fullName} ({BRAND.abbreviation})
              </h2>
              <p className="text-xs italic font-serif text-[#5B6676] mt-1">
                {BRAND.tagline}
              </p>
            </div>

            <div className="w-24 h-px bg-[#C8A45D] mx-auto" />

            <p className="font-serif text-xl uppercase tracking-[0.18em] text-[#0B192C]">
              Certificate of Publication
            </p>

            <p className="text-sm text-[#333D4B] max-w-xl mx-auto leading-relaxed">
              This is to certify that the scholarly contribution titled
            </p>

            <h3 className="font-serif text-2xl font-semibold text-[#0B192C] max-w-xl mx-auto leading-snug">
              “{paper.title}”
            </h3>

            <p className="text-sm text-[#333D4B]">
              authored by{' '}
              <strong className="text-[#0B192C]">
                {[paper.author_name, ...(paper.co_authors || [])].join(', ')}
              </strong>{' '}
              has been formally reviewed and published in{' '}
              <strong className="text-[#0B192C]">{BRAND.fullName}</strong>
              {paper.volume && paper.issue_number
                ? ` (Volume ${paper.volume}, Issue ${paper.issue_number})`
                : ''}
              .
            </p>

            <div className="pt-4 grid grid-cols-3 gap-4 border-t border-[#E5DFD3] text-xs text-[#5B6676] font-mono tabular-nums">
              <div>
                <div className="text-[#0B192C] font-semibold">Tracking ID</div>
                <div>{paper.tracking_id}</div>
              </div>
              <div>
                <div className="text-[#0B192C] font-semibold">Published Date</div>
                <div>{pubDate}</div>
              </div>
              <div>
                <div className="text-[#0B192C] font-semibold">ISSN</div>
                <div>{BRAND.issn}</div>
              </div>
            </div>

            <div className="pt-8 flex items-end justify-between text-left border-t border-[#E5DFD3]">
              <div>
                <p className="font-serif text-lg italic text-[#0B192C]">{BRAND.founder}</p>
                <p className="text-xs text-[#5B6676]">
                  {BRAND.founderTitle}, {BRAND.publisher}
                </p>
              </div>
              <div className="text-right text-xs text-[#5B6676]">
                <p className="font-medium text-[#0B192C]">{BRAND.fullName}</p>
                <p>{BRAND.category}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
