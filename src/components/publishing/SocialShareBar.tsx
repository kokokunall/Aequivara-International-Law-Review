import React, { useState } from 'react';
import { Check, Copy, Share2 } from 'lucide-react';
import {
  copyTextToClipboard,
  getShareLinks,
  shareOrCopyArticleLink,
} from '../../lib/publishingUtils';

interface SocialShareBarProps {
  title: string;
  description?: string;
  url: string;
  label?: string;
  accent?: 'navy' | 'crimson';
  onToast?: (type: 'success' | 'error', text: string) => void;
}

export function SocialShareBar({
  title,
  description,
  url,
  label = 'Share Article',
  accent = 'navy',
  onToast,
}: SocialShareBarProps) {
  const [copied, setCopied] = useState(false);
  const shareLinks = getShareLinks(title, url);
  const isCrimson = accent === 'crimson';

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopied(true);
      onToast?.('success', 'Shareable link copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      onToast?.('error', 'Unable to copy link. Please copy the URL from your browser address bar.');
    }
  };

  const handleNativeShare = async () => {
    const result = await shareOrCopyArticleLink({
      title,
      text: description || title,
      url,
    });
    if (result === 'copied') {
      setCopied(true);
      onToast?.('success', 'Shareable link copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2000);
    } else if (result === 'failed') {
      onToast?.('error', 'Unable to share or copy link on this device.');
    }
  };

  const primaryBtnClasses = isCrimson
    ? 'bg-[#991B1B] text-white hover:bg-[#7F1D1D]'
    : 'bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845]';

  const secondaryBtnClasses = isCrimson
    ? 'border border-[#991B1B]/40 text-[#991B1B] hover:bg-[#FEF2F2]'
    : 'border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3]';

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-[#E5DFD3]">
      <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-[#5B6676]">
        <Share2 size={14} className={isCrimson ? 'text-[#991B1B]' : 'text-[#8C6D2E]'} />
        <span>{label}</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void handleNativeShare()}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${primaryBtnClasses}`}
        >
          <Share2 size={12} />
          <span>Share</span>
        </button>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${secondaryBtnClasses}`}
        >
          {copied ? <Check size={12} /> : <Copy size={12} />}
          <span>{copied ? 'Copied' : 'Copy Link'}</span>
        </button>
        <a
          href={shareLinks.linkedin}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 text-xs font-medium border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3]"
        >
          LinkedIn
        </a>
        <a
          href={shareLinks.twitter}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 text-xs font-medium border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3]"
        >
          X / Twitter
        </a>
        <a
          href={shareLinks.whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 text-xs font-medium border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3]"
        >
          WhatsApp
        </a>
        <a
          href={shareLinks.facebook}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 text-xs font-medium border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3]"
        >
          Facebook
        </a>
      </div>
    </div>
  );
}
