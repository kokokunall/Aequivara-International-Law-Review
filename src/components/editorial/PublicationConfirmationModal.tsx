import React, { useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Mail,
  MessageCircle,
  Share2,
  X,
} from 'lucide-react';
import { BRAND } from '../../lib/constants';
import {
  buildArticleShareLinks,
  type PublicationResult,
} from '../../lib/publicationUtils';

interface PublicationConfirmationModalProps {
  result: PublicationResult;
  onClose: () => void;
  onViewArticle: (canonicalPath: string) => void;
  onOpenCertificate: (result: PublicationResult) => void;
}

export function PublicationConfirmationModal({
  result,
  onClose,
  onViewArticle,
  onOpenCertificate,
}: PublicationConfirmationModalProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const shareLinks = buildArticleShareLinks({
    title: result.title,
    articleId: result.articleId,
    url: result.canonicalUrl,
  });

  const handleCopy = (value: string, type: 'link' | 'id') => {
    navigator.clipboard?.writeText(value);
    if (type === 'link') {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } else {
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2200);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#07111F]/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Publication Confirmation"
    >
      <div className="bg-[#FAF8F3] border-2 border-[#C8A45D] max-w-2xl w-full shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-[#0B192C] text-[#FAF8F3] px-6 py-5 border-b border-[#C8A45D]/40 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 size={24} className="text-[#C8A45D] shrink-0 mt-0.5" />
            <div>
              <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#E8D9B5]">
                {BRAND.fullName}
              </p>
              <h2 className="font-serif text-2xl font-semibold mt-0.5">
                {result.alreadyAssigned
                  ? 'Article Publication Confirmed'
                  : 'Article Officially Published'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close confirmation modal"
            className="p-1.5 text-[#CBD5E1] hover:text-white cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 sm:p-8 space-y-6 text-xs">
          <div className="bg-white border border-[#E5DFD3] p-5 space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#9C7932]">
              Volume {result.volumeNumber}, Issue {result.issueNumber} · {result.publicationYear}
            </div>
            <h3 className="font-serif text-xl font-semibold text-[#0B192C] leading-snug">
              {result.title}
            </h3>
            <p className="text-[#5B6676]">
              Authored by <strong className="text-[#0B192C]">{result.authorName}</strong>
            </p>
          </div>

          {/* Permanent Article ID & Verification ID */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white border border-[#E5DFD3] p-4 space-y-1.5">
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#5B6676]">
                Permanent Article ID
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-base font-bold text-[#0B192C] tracking-wide">
                  {result.articleId}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(result.articleId, 'id')}
                  className="inline-flex items-center gap-1 px-2 py-1 border border-[#D8D0C1] text-[10px] font-semibold text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
                >
                  {copiedId ? <Check size={11} /> : <Copy size={11} />}
                  <span>{copiedId ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div className="bg-white border border-[#E5DFD3] p-4 space-y-1.5">
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#5B6676]">
                Certificate Verification ID
              </div>
              <div className="font-mono text-sm font-semibold text-[#9C7932] truncate">
                {result.certificateId}
              </div>
            </div>
          </div>

          {/* Permanent Publication URL */}
          <div className="bg-white border border-[#E5DFD3] p-4 space-y-2">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#5B6676]">
              Permanent Publication URL
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <input
                type="text"
                readOnly
                value={result.canonicalUrl}
                aria-label="Permanent publication URL"
                className="flex-1 px-3 py-2 bg-[#FAF8F3] border border-[#D8D0C1] font-mono text-[11px] text-[#0B192C]"
              />
              <button
                type="button"
                onClick={() => handleCopy(result.canonicalUrl, 'link')}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#0B192C] text-[#FAF8F3] font-semibold hover:bg-[#132845] whitespace-nowrap cursor-pointer"
              >
                {copiedLink ? <Check size={13} /> : <Copy size={13} />}
                <span>{copiedLink ? 'Link Copied' : 'Copy Article Link'}</span>
              </button>
            </div>
          </div>

          {/* Social Share Options */}
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[#5B6676]">
              <Share2 size={12} className="text-[#9C7932]" />
              <span>Share Official Publication</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <a
                href={shareLinks.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-[#D8D0C1] bg-white text-[#0B192C] font-semibold hover:border-[#0B192C]"
              >
                <MessageCircle size={13} className="text-[#16A34A]" />
                <span>WhatsApp</span>
              </a>
              <a
                href={shareLinks.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-[#D8D0C1] bg-white text-[#0B192C] font-semibold hover:border-[#0B192C]"
              >
                <ExternalLink size={13} className="text-[#0A66C2]" />
                <span>LinkedIn</span>
              </a>
              <a
                href={shareLinks.twitter}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-[#D8D0C1] bg-white text-[#0B192C] font-semibold hover:border-[#0B192C]"
              >
                <Share2 size={13} className="text-[#0B192C]" />
                <span>X / Twitter</span>
              </a>
              <a
                href={shareLinks.email}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-[#D8D0C1] bg-white text-[#0B192C] font-semibold hover:border-[#0B192C]"
              >
                <Mail size={13} className="text-[#9C7932]" />
                <span>Email</span>
              </a>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="pt-4 border-t border-[#E5DFD3] flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => onViewArticle(result.canonicalPath)}
              className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#0B192C] text-[#FAF8F3] font-semibold hover:bg-[#132845] cursor-pointer"
            >
              <ExternalLink size={14} />
              <span>View Published Article</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenCertificate(result)}
              className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#C8A45D] text-[#0B192C] font-semibold hover:bg-[#D5B574] cursor-pointer"
            >
              <Award size={14} />
              <span>Download Publication Certificate</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
