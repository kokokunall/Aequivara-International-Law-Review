import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Link2, Share2 } from 'lucide-react';
import { copyTextToClipboard, shareOrCopyArticleLink } from '../../lib/publishingUtils';

interface PublishedLinkControlsProps {
  title: string;
  url: string;
  isPublished: boolean;
  accent?: 'navy' | 'crimson';
  viewLabel?: string;
  shareLabel?: string;
  draftNote?: string;
  onView: () => void;
  onToast?: (type: 'success' | 'error', text: string) => void;
}

export function PublishedLinkControls({
  title,
  url,
  isPublished,
  accent = 'navy',
  viewLabel = 'View Published Page',
  shareLabel = 'Share Link',
  draftNote = 'Permanent public URL will be generated automatically upon publication.',
  onView,
  onToast,
}: PublishedLinkControlsProps) {
  const [copied, setCopied] = useState(false);
  const isCrimson = accent === 'crimson';

  if (!isPublished) {
    return (
      <div className="bg-[#FAF8F3] border border-dashed border-[#D8D0C1] px-3 py-2 text-[11px] text-[#5B6676] flex items-center gap-2">
        <Link2 size={12} className="shrink-0 text-[#8C6D2E]" />
        <span>{draftNote}</span>
      </div>
    );
  }

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopied(true);
      onToast?.('success', 'Public link copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      onToast?.('error', 'Unable to copy link.');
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
      onToast?.('success', 'Public link copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2000);
    } else if (result === 'failed') {
      onToast?.('error', 'Unable to share link on this device.');
    }
  };

  return (
    <div className="bg-[#FAF8F3] border border-[#E5DFD3] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
      <div className="flex items-center gap-2 min-w-0">
        <Link2 size={13} className={isCrimson ? 'text-[#991B1B] shrink-0' : 'text-[#8C6D2E] shrink-0'} />
        <span className="font-mono text-[11px] text-[#0B192C] truncate select-all" title={url}>
          {url}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onView}
          className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
            isCrimson
              ? 'bg-[#991B1B] text-white hover:bg-[#7F1D1D]'
              : 'bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845]'
          }`}
        >
          <ExternalLink size={11} />
          <span>{viewLabel}</span>
        </button>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-[#D8D0C1] bg-white text-[#0B192C] hover:bg-[#F2EDE2] cursor-pointer"
        >
          {copied ? <Check size={11} /> : <Copy size={11} />}
          <span>{copied ? 'Copied' : 'Copy Link'}</span>
        </button>
        <button
          type="button"
          onClick={() => void handleShare()}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-[#D8D0C1] bg-white text-[#0B192C] hover:bg-[#F2EDE2] cursor-pointer"
        >
          <Share2 size={11} />
          <span>{shareLabel}</span>
        </button>
      </div>
    </div>
  );
}
