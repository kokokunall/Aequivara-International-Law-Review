import React, { useMemo } from 'react';
import { ExternalLink, Mail } from 'lucide-react';
import { LEGAL_CATEGORIES, type LegalCategory } from '../../lib/constants';
import {
  EMAIL_SUBMISSION_SUBJECT,
  buildManuscriptEmailLinks,
} from '../../lib/submissionHelpers';

export interface EmailManuscriptPanelProps {
  editorialEmail: string;
  authorName?: string;
  paperTitle?: string;
  contactEmail?: string;
  category: string;
  onCategoryChange?: (nextCategory: LegalCategory) => void;
  showCategorySelect?: boolean;
  editorialRegistrationNote?: boolean;
  categorySelectId?: string;
}

export function EmailManuscriptPanel({
  editorialEmail,
  authorName = '',
  paperTitle = '',
  contactEmail = '',
  category,
  onCategoryChange,
  showCategorySelect = true,
  editorialRegistrationNote = false,
  categorySelectId = 'email-submission-category',
}: EmailManuscriptPanelProps) {
  const emailLinks = useMemo(
    () =>
      buildManuscriptEmailLinks({
        editorialEmail,
        authorName,
        paperTitle,
        researchArea: category,
        contactEmail,
      }),
    [editorialEmail, authorName, paperTitle, category, contactEmail]
  );

  return (
    <div
      data-testid="email-submission-panel"
      className="bg-[#FAF8F3] border border-[#C8A45D]/70 p-5 sm:p-6 space-y-4"
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 bg-[#0B192C] text-[#E8D9B5] border border-[#C8A45D]/50 flex items-center justify-center shrink-0">
          <Mail size={18} />
        </div>
        <div className="space-y-1 min-w-0">
          <h3 className="font-serif text-xl font-semibold text-[#0B192C]">
            Submit Manuscript via Email
          </h3>
          <p className="text-xs text-[#333D4B] leading-relaxed">
            Prefer submitting your completed manuscript personally? Send it directly to the
            Aequivara editorial team through your Gmail account at{' '}
            <span className="font-mono font-semibold text-[#0B192C] inline-block break-words">
              {editorialEmail}
            </span>
            .
          </p>
        </div>
      </div>

      {showCategorySelect && onCategoryChange && (
        <div className="max-w-md">
          <label
            htmlFor={categorySelectId}
            className="block text-xs font-medium text-[#0B192C] mb-1.5"
          >
            Research Area (Pre-filled in Email)
          </label>
          <select
            id={categorySelectId}
            value={category}
            onChange={(e) => onCategoryChange(e.target.value as LegalCategory)}
            className="w-full px-3.5 py-2 text-sm border border-[#D8D0C1] bg-white focus:outline-none focus:border-[#0B192C]"
          >
            {LEGAL_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="bg-white border border-[#E5DFD3] p-4 space-y-2 text-xs text-[#333D4B]">
        <div className="text-[11px] font-mono uppercase tracking-wider text-[#9C7932]">
          Pre-filled Email Preview
        </div>
        <div>
          <strong className="text-[#0B192C]">To:</strong>{' '}
          <span className="font-mono break-words">{editorialEmail}</span>
        </div>
        <div>
          <strong className="text-[#0B192C]">Subject:</strong> {EMAIL_SUBMISSION_SUBJECT}
        </div>
        <div>
          <strong className="text-[#0B192C]">Included Fields:</strong> Author Name, Manuscript
          Title, Research Area, Contact Email, and Short Submission Message.
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3">
        <a
          href={emailLinks.gmailUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="open-gmail-submit-btn"
          className="inline-flex items-center justify-center gap-2 px-5 py-3 text-xs sm:text-sm font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] transition-colors whitespace-nowrap"
        >
          <Mail size={15} className="shrink-0" />
          <span>Open Gmail &amp; Submit Manuscript</span>
          <ExternalLink size={13} className="shrink-0" />
        </a>
        <a
          href={emailLinks.mailtoUrl}
          data-testid="mailto-fallback-link"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-xs font-medium border border-[#0B192C]/30 bg-white text-[#0B192C] hover:border-[#0B192C] transition-colors whitespace-nowrap"
        >
          <span>Use Default Email App Instead</span>
        </a>
      </div>

      <p className="text-xs text-[#7A5D20] bg-[#FAF6EC] border border-[#E5D7B5] px-3.5 py-2.5 leading-relaxed">
        <strong>Important:</strong> Clicking the button opens a pre-filled email draft — your
        manuscript is <strong>not</strong> submitted until you attach your completed manuscript
        file and send the email.
        {editorialRegistrationNote && (
          <>
            {' '}
            Email submissions are not automatically marked as received or assigned a tracking ID;
            our editorial team will manually register your manuscript after receiving your email.
          </>
        )}
      </p>
    </div>
  );
}
