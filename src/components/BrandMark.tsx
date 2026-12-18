import React, { useId } from 'react';
import { BRAND } from '../lib/constants';
import type { JournalIssue, PaperSummary } from '../lib/api';
import {
  buildFullVerifyUrl,
  formatPublicationDateLabel,
  getPublicArticleDisplayId,
  getPublicArticleUrl,
  normalizeCertificateId,
} from '../lib/publicationUtils';

/**
 * Bespoke Aequivara International Law Review (AILR) Crest & Monogram.
 * Combines an architectural octagonal heritage seal, balanced Scales of Justice
 * (honoring the Latin root of equality and fairness), and an authoritative serif "A"
 * rendered in brushed gold and ivory.
 */
export function AequivaraMonogram({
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
  const goldLight = variant === 'gold' ? '#0B192C' : '#F5E7C6';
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
        <linearGradient id={`ailr-gold-${uid}`} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={goldLight} />
          <stop offset="50%" stopColor={goldMid} />
          <stop offset="100%" stopColor={goldDeep} />
        </linearGradient>
      </defs>

      {/* Outer seal backdrop */}
      <rect width="64" height="64" rx="8" fill={outerFill} />

      {/* Architectural chamfered octagonal crest frame */}
      <path
        d="M11 6.5H53L57.5 11V53L53 57.5H11L6.5 53V11L11 6.5Z"
        fill={innerFill}
        stroke={`url(#ailr-gold-${uid})`}
        strokeWidth="1.5"
      />
      <path
        d="M14 10H50L54 14V50L50 54H14L10 50V14L14 10Z"
        stroke={goldMid}
        strokeOpacity="0.42"
        strokeWidth="0.85"
      />

      {/* Classical balanced Scales of Justice crowning the crest */}
      <line
        x1="32"
        y1="11.5"
        x2="32"
        y2="20.5"
        stroke={`url(#ailr-gold-${uid})`}
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      <circle cx="32" cy="11.5" r="1.55" fill={goldLight} />
      <path
        d="M18.2 16.4C23.2 15.2 27.6 16 32 16C36.4 16 40.8 15.2 45.8 16.4"
        stroke={`url(#ailr-gold-${uid})`}
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      <path d="M18.2 16.4L15.8 21.8H20.6L18.2 16.4Z" stroke={goldMid} strokeWidth="0.85" />
      <path d="M45.8 16.4L43.4 21.8H48.2L45.8 16.4Z" stroke={goldMid} strokeWidth="0.85" />
      <path d="M15 21.9C16 23.8 20.4 23.8 21.4 21.9" stroke={`url(#ailr-gold-${uid})`} strokeWidth="1.15" />
      <path d="M42.6 21.9C43.6 23.8 48 23.8 49 21.9" stroke={`url(#ailr-gold-${uid})`} strokeWidth="1.15" />

      {/* Architectural Serif Monogram: A (Equality, Equilibrium & Justice) */}
      <path
        d="M20.5 45L31.4 22.8H32.6L43.5 45"
        stroke={strokeMain}
        strokeWidth="2.65"
        strokeLinejoin="miter"
        strokeLinecap="square"
      />
      {/* Balanced gold crossbar representing equal scales */}
      <line
        x1="25"
        y1="37.4"
        x2="39"
        y2="37.4"
        stroke={`url(#ailr-gold-${uid})`}
        strokeWidth="1.8"
        strokeLinecap="square"
      />
      {/* Classical serif footers */}
      <line x1="17.2" y1="45" x2="24" y2="45" stroke={goldLight} strokeWidth="1.25" strokeLinecap="square" />
      <line x1="40" y1="45" x2="46.8" y2="45" stroke={goldLight} strokeWidth="1.25" strokeLinecap="square" />
      <circle cx="32" cy="31.5" r="1.25" fill={goldLight} />

      {/* Architectural Pedestal Rule */}
      <line x1="15.5" y1="49.2" x2="48.5" y2="49.2" stroke={`url(#ailr-gold-${uid})`} strokeWidth="1.1" />
      <line x1="23" y1="51.6" x2="41" y2="51.6" stroke={goldMid} strokeOpacity="0.65" strokeWidth="0.8" />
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
        <AequivaraMonogram size={compact ? 46 : 58} variant="navy" />
        <div>
          <p className="text-[11px] tracking-[0.24em] text-[#C8A45D] uppercase font-sans">
            {BRAND.publisher}
          </p>
          <h3
            className={`font-serif font-semibold tracking-tight text-[#FAF8F3] mt-1.5 leading-[1.04] ${
              compact ? 'text-2xl' : 'text-3xl md:text-4xl'
            }`}
          >
            Aequivara
            <br />
            International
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
        <span>Open Access Journal</span>
      </div>
    </div>
  );
}

/**
 * Redesigned Official Publication Certificate modal & printable archival template.
 * Strictly omits ISSN placeholders and random Firebase document IDs.
 * Only ever rendered for formally published articles.
 */
export function PublicationCertificateModal({
  paper,
  onClose,
  onVerifyNavigate,
}: {
  paper: PaperSummary;
  onClose: () => void;
  onVerifyNavigate?: (verifyPath: string) => void;
}) {
  const articleId = getPublicArticleDisplayId(paper);
  const certificateId =
    normalizeCertificateId(paper.certificate_id) ||
    (articleId && /^AILR-\d{4}-\d{3,}$/i.test(articleId)
      ? articleId.replace(/^AILR-/i, 'AILR-CERT-')
      : '');
  const permanentUrl = getPublicArticleUrl(paper);
  const verifyPath = certificateId ? `/verify/${certificateId.toLowerCase()}` : '/verify';
  const verifyUrl = certificateId ? buildFullVerifyUrl(certificateId) : '';
  const pubDate = formatPublicationDateLabel(paper.published_at) || String(paper.publication_year || 2026);
  const volLabel =
    paper.volume && paper.issue_number
      ? `Volume ${paper.volume}, Issue ${paper.issue_number}`
      : paper.volume
        ? `Volume ${paper.volume}`
        : 'Official Edition';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#07111F]/85 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Certificate of Publication"
    >
      <div className="bg-[#FAF8F3] max-w-4xl w-full border border-[#C8A45D] p-5 sm:p-8 relative shadow-2xl my-auto">
        <div className="no-print flex flex-wrap items-center justify-between gap-3 mb-5 pb-4 border-b border-[#DFD7C8]">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#9C7932]">
              Official Archival Credential
            </p>
            <span className="text-sm font-semibold text-[#0B192C]">
              Certificate of Publication{articleId ? ` — ${articleId}` : ''}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {certificateId && onVerifyNavigate && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onVerifyNavigate(verifyPath);
                }}
                className="px-3.5 py-2 text-xs font-medium border border-[#C8A45D] bg-white text-[#0B192C] hover:bg-[#F2EDE2] transition-colors cursor-pointer"
              >
                Verify Online
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] transition-colors cursor-pointer"
            >
              Print / Download PDF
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

        {/* Certificate Archival Canvas */}
        <div className="border-[3px] border-[#0B192C] p-3 sm:p-4 bg-white relative">
          <div className="border border-[#C8A45D] p-6 sm:p-10 text-center space-y-6 relative overflow-hidden">
            {/* Subtle architectural corner rules */}
            <div className="pointer-events-none absolute top-2.5 left-2.5 w-6 h-6 border-t-2 border-l-2 border-[#C8A45D]" />
            <div className="pointer-events-none absolute top-2.5 right-2.5 w-6 h-6 border-t-2 border-r-2 border-[#C8A45D]" />
            <div className="pointer-events-none absolute bottom-2.5 left-2.5 w-6 h-6 border-b-2 border-l-2 border-[#C8A45D]" />
            <div className="pointer-events-none absolute bottom-2.5 right-2.5 w-6 h-6 border-b-2 border-r-2 border-[#C8A45D]" />

            <div className="flex flex-col items-center space-y-3">
              <AequivaraMonogram size={68} variant="navy" />
              <div>
                <p className="text-[11px] tracking-[0.26em] text-[#9C7932] uppercase font-sans font-semibold">
                  {BRAND.publisher}
                </p>
                <h2 className="font-serif text-2xl sm:text-4xl font-semibold text-[#0B192C] tracking-[0.04em] mt-1">
                  AEQUIVARA INTERNATIONAL LAW REVIEW
                </h2>
                <p className="text-xs italic font-serif text-[#5B6676] mt-1">
                  “{BRAND.tagline}”
                </p>
              </div>
            </div>

            <div className="flex items-center justify-center gap-4">
              <div className="h-px w-16 sm:w-28 bg-[#C8A45D]" />
              <p className="font-serif text-lg sm:text-xl uppercase tracking-[0.22em] text-[#0B192C] font-semibold">
                Certificate of Publication
              </p>
              <div className="h-px w-16 sm:w-28 bg-[#C8A45D]" />
            </div>

            <div className="space-y-3 max-w-2xl mx-auto">
              <p className="text-sm text-[#333D4B]">
                This certifies that the scholarly contribution titled
              </p>
              <h3 className="font-serif text-xl sm:text-2xl font-semibold text-[#0B192C] leading-snug">
                “{paper.title}”
              </h3>
              <p className="text-sm text-[#333D4B] leading-relaxed">
                authored by{' '}
                <strong className="text-[#0B192C]">
                  {[paper.author_name, ...(paper.co_authors || [])].filter(Boolean).join(', ')}
                </strong>
                {paper.author_affiliation ? (
                  <span className="text-[#5B6676]"> ({paper.author_affiliation})</span>
                ) : null}
                , has undergone editorial review and has been officially published in{' '}
                <strong className="text-[#0B192C]">{BRAND.fullName}</strong> ({volLabel}).
              </p>
            </div>

            {/* Structured Publication Credentials (NO ISSN, NO random Firestore doc ID) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-y border-[#E5DFD3] py-5 text-xs font-mono tabular-nums">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[#9C7932] font-semibold">
                  Article ID
                </div>
                <div className="text-sm font-bold text-[#0B192C] mt-1">
                  {articleId || 'Published Record'}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[#9C7932] font-semibold">
                  Volume &amp; Issue
                </div>
                <div className="text-sm font-semibold text-[#0B192C] mt-1">{volLabel}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[#9C7932] font-semibold">
                  Publication Date
                </div>
                <div className="text-sm font-semibold text-[#0B192C] mt-1">{pubDate}</div>
              </div>
            </div>

            {/* Permanent Article URL & Certificate Verification ID */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-left bg-[#FAF8F3] border border-[#E5DFD3] p-4 text-[11px]">
              <div className="min-w-0">
                <div className="font-mono uppercase tracking-wider text-[#5B6676] text-[10px]">
                  Permanent Article URL
                </div>
                <div className="font-mono text-[#0B192C] break-all mt-0.5">{permanentUrl}</div>
              </div>
              <div className="min-w-0 sm:text-right">
                <div className="font-mono uppercase tracking-wider text-[#5B6676] text-[10px]">
                  Certificate Verification ID
                </div>
                <div className="font-mono font-bold text-[#9C7932] break-all mt-0.5">
                  {certificateId || 'Official Editorial Archive'}
                </div>
                {verifyUrl && (
                  <div className="text-[10px] text-[#5B6676] break-all mt-0.5">
                    Verify: {verifyUrl}
                  </div>
                )}
              </div>
            </div>

            {/* Authorized Publisher & Editorial Signature Area */}
            <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-end justify-between gap-6 text-left">
              <div>
                <div className="w-44 border-b border-[#0B192C] pb-1 mb-1.5">
                  <p className="font-serif text-2xl italic text-[#0B192C] leading-none">
                    {BRAND.founder}
                  </p>
                </div>
                <p className="text-xs font-semibold text-[#0B192C]">{BRAND.founderTitle}</p>
                <p className="text-[11px] text-[#5B6676]">{BRAND.publisher}</p>
              </div>
              <div className="sm:text-right">
                <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#9C7932] font-semibold">
                  Editorial Seal
                </p>
                <p className="font-serif text-sm font-semibold text-[#0B192C] mt-0.5">
                  {BRAND.fullName}
                </p>
                <p className="text-[11px] text-[#5B6676]">{BRAND.category}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
