import React, { useEffect, useId, useState } from 'react';
import { Download, Printer, X } from 'lucide-react';
import { BRAND } from '../lib/constants';
import type { JournalIssue, PaperSummary } from '../lib/api';
import { downloadCertificatePdf, formatCertificateDate } from '../lib/certificatePdf';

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
        <span>ISSN: {BRAND.issn}</span>
      </div>
    </div>
  );
}

/**
 * Official archival Certificate of Publication modal with direct PDF download,
 * print view, and exit controls (ISSN intentionally omitted).
 */
export function PublicationCertificateModal({
  paper,
  onClose,
}: {
  paper: PaperSummary;
  onClose: () => void;
}) {
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  useEffect(() => {
    document.body.classList.add('cert-modal-open');
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.classList.remove('cert-modal-open');
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const pubDate = formatCertificateDate(paper.published_at);
  const authorList = [paper.author_name, ...(paper.co_authors || [])].filter(Boolean).join(', ');
  const editionLabel =
    paper.volume && paper.issue_number
      ? `Volume ${paper.volume}, Issue ${paper.issue_number}`
      : paper.volume
        ? `Volume ${paper.volume}`
        : '';

  const handleDownloadPdf = async () => {
    setDownloadError('');
    setDownloading(true);
    try {
      await downloadCertificatePdf(paper);
    } catch {
      setDownloadError('Could not generate the PDF file. Please use Print to save as PDF.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="cert-modal-overlay fixed inset-0 z-50 bg-[#07111F]/85 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Certificate of Publication"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="cert-modal-shell bg-[#FAF8F3] max-w-4xl w-full border border-[#C8A45D] p-3.5 sm:p-5 relative shadow-2xl my-auto">
        {/* Top Action Bar (hidden when printing) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-[#DFD7C8]">
          <div className="min-w-0">
            <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#9C7932]">
              Official Publication Credential
            </p>
            <p className="text-sm font-semibold text-[#0B192C] truncate">
              Certificate of Publication
              {paper.tracking_id ? (
                <span className="font-mono font-normal text-[#5B6676]">
                  {' '}· {paper.tracking_id}
                </span>
              ) : null}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download size={14} />
              <span>{downloading ? 'Preparing PDF...' : 'Download PDF'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[#0B192C]/25 text-[#0B192C] hover:bg-[#F2EDE2] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer size={14} />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Exit certificate"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#0B192C]/30 bg-white text-[#0B192C] hover:bg-[#F2EDE2] transition-colors cursor-pointer whitespace-nowrap"
            >
              <X size={14} />
              <span>Exit</span>
            </button>
          </div>
        </div>

        {downloadError && (
          <div className="no-print mb-3 px-4 py-2.5 text-xs text-[#7F1D1D] bg-[#FEF2F2] border border-[#FECACA]">
            {downloadError}
          </div>
        )}

        {/* Archival Certificate Sheet */}
        <div className="cert-print-sheet border-[3px] border-[#0B192C] p-1.5 bg-white shadow-sm">
          <div className="border border-[#0B192C]/40 p-1.5">
            <div className="border border-[#C8A45D] px-6 py-7 sm:px-12 sm:py-8 text-center space-y-5 relative bg-white">
              {/* Architectural Gold Corner Brackets */}
              <div className="pointer-events-none absolute top-2.5 left-2.5 w-6 h-6 border-t-2 border-l-2 border-[#9C7932]" />
              <div className="pointer-events-none absolute top-2.5 right-2.5 w-6 h-6 border-t-2 border-r-2 border-[#9C7932]" />
              <div className="pointer-events-none absolute bottom-2.5 left-2.5 w-6 h-6 border-b-2 border-l-2 border-[#9C7932]" />
              <div className="pointer-events-none absolute bottom-2.5 right-2.5 w-6 h-6 border-b-2 border-r-2 border-[#9C7932]" />

              {/* Crest & Journal Masthead */}
              <div className="flex flex-col items-center space-y-2.5">
                <AequivaraMonogram size={60} variant="navy" />
                <div>
                  <p className="text-[10px] sm:text-[11px] tracking-[0.26em] text-[#9C7932] uppercase font-sans font-semibold">
                    {BRAND.publisher}
                  </p>
                  <h2 className="font-serif text-2xl sm:text-[2rem] font-semibold text-[#0B192C] tracking-[0.04em] leading-tight mt-1">
                    {BRAND.fullName}
                  </h2>
                  <p className="text-xs italic font-serif text-[#5B6676] mt-0.5">
                    “{BRAND.tagline}”
                  </p>
                </div>
              </div>

              {/* Ornamental Certificate Title Rule */}
              <div className="flex items-center justify-center gap-3 sm:gap-5">
                <div className="h-px flex-1 max-w-[120px] bg-[#C8A45D]" />
                <span className="w-1.5 h-1.5 bg-[#9C7932] rotate-45 shrink-0" aria-hidden="true" />
                <p className="font-serif text-base sm:text-xl uppercase tracking-[0.2em] text-[#0B192C] font-semibold whitespace-nowrap">
                  Certificate of Publication
                </p>
                <span className="w-1.5 h-1.5 bg-[#9C7932] rotate-45 shrink-0" aria-hidden="true" />
                <div className="h-px flex-1 max-w-[120px] bg-[#C8A45D]" />
              </div>

              {/* Certification Body */}
              <div className="space-y-2.5 max-w-2xl mx-auto px-1">
                <p className="text-xs sm:text-sm text-[#333D4B]">
                  This is to certify that the scholarly contribution titled
                </p>
                <h3 className="font-serif text-xl sm:text-[1.6rem] font-semibold text-[#0B192C] leading-snug">
                  “{paper.title}”
                </h3>
                <p className="text-sm text-[#333D4B] leading-relaxed font-serif text-[15px] sm:text-base">
                  authored by{' '}
                  <strong className="text-[#0B192C] font-semibold">{authorList || 'Author'}</strong>
                  {paper.author_affiliation ? (
                    <span className="text-[#5B6676]"> ({paper.author_affiliation})</span>
                  ) : null}
                  , has undergone editorial review and has been formally published in{' '}
                  <strong className="text-[#0B192C] font-semibold">{BRAND.fullName}</strong>
                  {editionLabel ? ` (${editionLabel})` : ''}.
                </p>
              </div>

              {/* Publication Credentials Strip (NO ISSN) */}
              <div className="bg-[#FAF8F3] border-y border-[#C8A45D] grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E5DFD3] py-3.5 px-2">
                <div className="py-2 sm:py-0 px-3">
                  <div className="text-[10px] font-sans uppercase tracking-[0.16em] text-[#9C7932] font-semibold">
                    Tracking ID
                  </div>
                  <div className="font-mono text-xs sm:text-sm font-semibold text-[#0B192C] mt-1 tabular-nums break-all">
                    {paper.tracking_id || 'Published Record'}
                  </div>
                </div>
                <div className="py-2 sm:py-0 px-3">
                  <div className="text-[10px] font-sans uppercase tracking-[0.16em] text-[#9C7932] font-semibold">
                    Publication Date
                  </div>
                  <div className="font-serif text-sm sm:text-[15px] font-semibold text-[#0B192C] mt-1 tabular-nums">
                    {pubDate}
                  </div>
                </div>
                <div className="py-2 sm:py-0 px-3">
                  <div className="text-[10px] font-sans uppercase tracking-[0.16em] text-[#9C7932] font-semibold">
                    {editionLabel ? 'Edition' : 'Subject Category'}
                  </div>
                  <div className="font-serif text-sm sm:text-[15px] font-semibold text-[#0B192C] mt-1">
                    {editionLabel || paper.category || 'Legal Research'}
                  </div>
                </div>
              </div>

              {/* Authorization, Official Seal & Imprint */}
              <div className="pt-3 pb-2 px-1 sm:px-3 grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-end gap-6 text-left">
                <div className="order-2 sm:order-1">
                  <div className="w-44 border-b border-[#0B192C] pb-1 mb-1.5">
                    <p className="font-serif text-2xl italic text-[#0B192C] leading-none">
                      {BRAND.founder}
                    </p>
                  </div>
                  <p className="text-xs font-semibold text-[#0B192C] whitespace-nowrap">
                    {BRAND.founderTitle}
                  </p>
                  <p className="text-[11px] text-[#5B6676] whitespace-nowrap">
                    {BRAND.publisher}
                  </p>
                </div>

                {/* Official Editorial Seal */}
                <div className="order-1 sm:order-2 flex justify-center">
                  <div
                    className="w-[88px] h-[88px] rounded-full border-2 border-[#9C7932] bg-[#FAF8F3] flex items-center justify-center p-1"
                    aria-hidden="true"
                  >
                    <div className="w-full h-full rounded-full border border-[#C8A45D] flex flex-col items-center justify-center text-center gap-0.5">
                      <span className="text-[7px] font-sans uppercase tracking-[0.2em] text-[#0B192C] font-semibold leading-none">
                        Official
                      </span>
                      <span className="w-11 h-11 rounded-full bg-[#0B192C] text-[#E8D9B5] font-serif text-xs font-bold tracking-[0.12em] flex items-center justify-center">
                        {BRAND.abbreviation}
                      </span>
                      <span className="text-[7px] font-sans uppercase tracking-[0.2em] text-[#0B192C] font-semibold leading-none">
                        Seal
                      </span>
                    </div>
                  </div>
                </div>

                <div className="order-3 sm:text-right">
                  <p className="font-serif text-[15px] font-semibold text-[#0B192C] sm:whitespace-nowrap">
                    {BRAND.fullName}
                  </p>
                  <p className="text-[11px] text-[#5B6676] mt-0.5 sm:whitespace-nowrap">
                    {BRAND.category}
                  </p>
                  <p className="text-[10px] font-sans uppercase tracking-[0.14em] text-[#9C7932] font-semibold mt-1 sm:whitespace-nowrap">
                    {BRAND.publisher}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
