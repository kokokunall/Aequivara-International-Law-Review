import React, { useState } from 'react';
import { Check, CheckCircle2, Copy, ExternalLink, Share2, X } from 'lucide-react';
import { copyTextToClipboard, shareOrCopyArticleLink } from '../../lib/publishingUtils';

interface PublishSuccessBannerProps {
  title: string;
  url: string;
  contentLabel: 'Research Paper' | 'Daily Blog' | 'Legal News';
  onView: () => void;
  onDismiss: () => void;
  onToast?: (type: 'success' | 'error', text: string) => void;
}

export function PublishSuccessBanner({
  title,
  url,
  contentLabel,
  onView,
  onDismiss,
  onToast,
}: PublishSuccessBannerProps) {
  const [copied, setCopied] = useState(false);
  const isResearch = contentLabel === 'Research Paper';
  const heading = isResearch
    ? 'Research Paper Published Successfully'
    : 'Article Published Successfully';
  const viewLabel = isResearch ? 'View Published Research Paper' : 'View Published Article';
  const shareLabel = isResearch ? 'Share Research Paper' : 'Share Article';

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopied(true);
      onToast?.('success', 'Shareable link copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2500);
    } else {
      onToast?.('error', 'Unable to copy link. Please select and copy the URL below.');
    }
  };

  const handleShare = async () => {
    const result = await shareOrCopyArticleLink({
      title,
      text: `${title} — Aequivara International Law Review`,
      url,
    });
    if (result === 'copied') {
      setCopied(true);
      onToast?.('success', 'Shareable link copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2500);
    } else if (result === 'failed') {
      onToast?.('error', 'Unable to share link on this device.');
    }
  };

  return (
    <div
      role="status"
      className="bg-[#ECFDF5] border border-[#10B981]/50 border-l-4 border-l-[#065F46] p-5 sm:p-6 space-y-4"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <CheckCircle2 size={22} className="text-[#065F46] shrink-0 mt-0.5" />
          <div className="space-y-1 min-w-0">
            <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#065F46]">
              {contentLabel} Live · Permanent Public URL
            </p>
            <h3 className="font-serif text-2xl font-semibold text-[#0B192C]">
              {heading}
            </h3>
            <p className="text-xs text-[#333D4B] leading-relaxed">
              <strong className="text-[#0B192C]">{title}</strong> is now publicly accessible and
              ready to share.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss publication notice"
          className="p-1 text-[#065F46]/70 hover:text-[#065F46] cursor-pointer shrink-0"
        >
          <X size={16} />
        </button>
      </div>

      <div className="bg-white border border-[#A7F3D0] px-3.5 py-2.5 flex items-center gap-2 overflow-x-auto">
        <span className="font-mono text-xs text-[#0B192C] select-all break-all">{url}</span>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={onView}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
        >
          <ExternalLink size={13} />
          <span>{viewLabel}</span>
        </button>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#065F46] text-[#065F46] bg-white hover:bg-[#D1FAE5]/40 cursor-pointer"
        >
          {copied ? <Check size={13} /> : <Copy size={13} />}
          <span>{copied ? 'Link Copied' : 'Copy Shareable Link'}</span>
        </button>
        <button
          type="button"
          onClick={() => void handleShare()}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#065F46] text-white hover:bg-[#047857] cursor-pointer"
        >
          <Share2 size={13} />
          <span>{shareLabel}</span>
        </button>
      </div>
    </div>
  );
}
