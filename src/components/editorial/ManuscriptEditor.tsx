import React, { useMemo, useRef, useState } from 'react';
import {
  Bold,
  CheckCircle2,
  Eye,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  Pilcrow,
  Quote,
  RefreshCw,
  Underline,
} from 'lucide-react';
import { countManuscriptMetrics } from '../../lib/editorialUtils';
import { DashboardModal } from '../dashboard/DashboardModal';
import { FormattedManuscriptRenderer } from './FormattedManuscriptRenderer';

export type DraftAutoSaveState = 'idle' | 'saving' | 'saved' | 'error';

interface ManuscriptEditorProps {
  id?: string;
  label?: string;
  value: string;
  onChange: (nextValue: string) => void;
  titleForPreview?: string;
  authorForPreview?: string;
  coAuthorsForPreview?: string;
  institutionForPreview?: string;
  categoryForPreview?: string;
  abstractForPreview?: string;
  keywordsForPreview?: string;
  autoSaveState?: DraftAutoSaveState;
  lastSavedAtLabel?: string;
  placeholder?: string;
  minHeightClass?: string;
  required?: boolean;
}

export function ManuscriptEditor({
  id = 'manuscript-content-editor',
  label = 'Full Manuscript Content *',
  value,
  onChange,
  titleForPreview,
  authorForPreview,
  coAuthorsForPreview,
  institutionForPreview,
  categoryForPreview,
  abstractForPreview,
  keywordsForPreview,
  autoSaveState = 'idle',
  lastSavedAtLabel,
  placeholder = 'Write or paste your complete legal research manuscript here. Use the toolbar above to format section headings, paragraphs, bold, italic, underline, quotations, or lists...',
  minHeightClass = 'min-h-[380px]',
  required = true,
}: ManuscriptEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const metrics = useMemo(() => countManuscriptMetrics(value), [value]);

  const applyWrapFormatting = (prefix: string, suffix: string, fallbackText: string) => {
    const el = textareaRef.current;
    if (!el) {
      onChange(`${value}${value && !value.endsWith('\n') ? ' ' : ''}${prefix}${fallbackText}${suffix}`);
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || fallbackText;
    const next = `${value.slice(0, start)}${prefix}${selected}${suffix}${value.slice(end)}`;
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + prefix.length;
      el.setSelectionRange(cursorStart, cursorStart + selected.length);
    });
  };

  const applyLinePrefix = (prefix: string, fallbackText: string) => {
    const el = textareaRef.current;
    if (!el) {
      onChange(`${value}${value && !value.endsWith('\n') ? '\n' : ''}${prefix}${fallbackText}`);
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const lineStart = value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    const rawLineEnd = value.indexOf('\n', end);
    const lineEnd = rawLineEnd === -1 ? value.length : rawLineEnd;
    const selectedBlock = value.slice(lineStart, lineEnd);

    const formatted = selectedBlock
      ? selectedBlock
          .split('\n')
          .map((line) => {
            if (!line.trim()) return `${prefix}${fallbackText}`;
            const cleaned = line.replace(/^(#{1,3}\s+|>\s+|[-*]\s+|\d+\.\s+)/, '');
            return `${prefix}${cleaned}`;
          })
          .join('\n')
      : `${prefix}${fallbackText}`;

    const next = `${value.slice(0, lineStart)}${formatted}${value.slice(lineEnd)}`;
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(lineStart, lineStart + formatted.length);
    });
  };

  const applyParagraphFormat = () => {
    const el = textareaRef.current;
    if (!el) {
      onChange(`${value}${value && !value.endsWith('\n\n') ? '\n\n' : ''}Body paragraph text`);
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const lineStart = value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    const rawLineEnd = value.indexOf('\n', end);
    const lineEnd = rawLineEnd === -1 ? value.length : rawLineEnd;
    const selectedBlock = value.slice(lineStart, lineEnd);

    const formatted = selectedBlock.trim()
      ? selectedBlock
          .split('\n')
          .map((line) => line.replace(/^(#{1,3}\s+|>\s+|[-*]\s+|\d+\.\s+)/, ''))
          .join('\n')
      : 'Body paragraph text';

    const next = `${value.slice(0, lineStart)}${formatted}${value.slice(lineEnd)}`;
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(lineStart, lineStart + formatted.length);
    });
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="block text-xs font-medium text-[#0B192C]">
          {label}
        </label>
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono tabular-nums">
          {autoSaveState === 'saving' && (
            <span className="inline-flex items-center gap-1 text-[#9C7932]">
              <RefreshCw size={11} className="animate-spin" />
              <span>Saving draft...</span>
            </span>
          )}
          {autoSaveState === 'saved' && (
            <span className="inline-flex items-center gap-1 text-[#065F46]">
              <CheckCircle2 size={11} />
              <span>Draft saved{lastSavedAtLabel ? ` · ${lastSavedAtLabel}` : ''}</span>
            </span>
          )}
          {autoSaveState === 'error' && (
            <span className="text-[#991B1B]">Auto-save paused — sign in or check connection</span>
          )}
          <span className="text-[#5B6676]" data-testid="manuscript-word-count">
            {metrics.wordCount.toLocaleString()} words
          </span>
          <span className="text-[#5B6676]" data-testid="manuscript-char-count">
            {metrics.characterCount.toLocaleString()} chars
          </span>
          {metrics.wordCount > 0 && (
            <span className="text-[#9C7932]">~{metrics.readingMinutes} min read</span>
          )}
        </div>
      </div>

      <div className="border border-[#D8D0C1] bg-white focus-within:border-[#0B192C] transition-colors">
        {/* Rich Formatting Toolbar */}
        <div
          role="toolbar"
          aria-label="Manuscript formatting controls"
          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#FAF8F3] border-b border-[#E5DFD3]"
        >
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => applyLinePrefix('# ', 'Section Heading')}
              title="Main Section Heading (H1)"
              aria-label="Insert main heading"
              className="p-1.5 text-[#0B192C] bg-white border border-[#E5DFD3] hover:border-[#0B192C] cursor-pointer"
            >
              <Heading1 size={15} />
            </button>
            <button
              type="button"
              onClick={() => applyLinePrefix('## ', 'Subsection Heading')}
              title="Subsection Heading (H2)"
              aria-label="Insert subsection heading"
              className="p-1.5 text-[#0B192C] bg-white border border-[#E5DFD3] hover:border-[#0B192C] cursor-pointer"
            >
              <Heading2 size={15} />
            </button>
            <button
              type="button"
              onClick={() => applyLinePrefix('### ', 'Minor Subheading')}
              title="Subheading (H3)"
              aria-label="Insert minor subheading"
              className="p-1.5 text-[#0B192C] bg-white border border-[#E5DFD3] hover:border-[#0B192C] cursor-pointer"
            >
              <Heading3 size={15} />
            </button>
            <button
              type="button"
              onClick={applyParagraphFormat}
              title="Normal Paragraph (remove heading/list formatting)"
              aria-label="Format as paragraph"
              className="inline-flex items-center gap-1 px-2 py-1.5 text-xs text-[#0B192C] bg-white border border-[#E5DFD3] hover:border-[#0B192C] cursor-pointer"
            >
              <Pilcrow size={13} />
              <span className="hidden sm:inline">Paragraph</span>
            </button>
            <span className="h-4 w-px bg-[#D8D0C1] mx-1" aria-hidden="true" />
            <button
              type="button"
              onClick={() => applyWrapFormatting('**', '**', 'emphasized text')}
              title="Bold text"
              aria-label="Format bold"
              className="p-1.5 text-[#0B192C] bg-white border border-[#E5DFD3] hover:border-[#0B192C] cursor-pointer"
            >
              <Bold size={13} />
            </button>
            <button
              type="button"
              onClick={() => applyWrapFormatting('*', '*', 'Case Name v. State')}
              title="Italic text (ideal for case citations)"
              aria-label="Format italic"
              className="p-1.5 text-[#0B192C] bg-white border border-[#E5DFD3] hover:border-[#0B192C] cursor-pointer"
            >
              <Italic size={13} />
            </button>
            <button
              type="button"
              onClick={() => applyWrapFormatting('__', '__', 'underlined text')}
              title="Underline text"
              aria-label="Format underline"
              className="p-1.5 text-[#0B192C] bg-white border border-[#E5DFD3] hover:border-[#0B192C] cursor-pointer"
            >
              <Underline size={13} />
            </button>
            <span className="h-4 w-px bg-[#D8D0C1] mx-1" aria-hidden="true" />
            <button
              type="button"
              onClick={() => applyLinePrefix('> ', 'Statutory provision or judicial excerpt')}
              title="Blockquote"
              aria-label="Insert blockquote"
              className="inline-flex items-center gap-1 px-2 py-1.5 text-xs text-[#0B192C] bg-white border border-[#E5DFD3] hover:border-[#0B192C] cursor-pointer"
            >
              <Quote size={13} />
              <span className="hidden sm:inline">Quote</span>
            </button>
            <button
              type="button"
              onClick={() => applyLinePrefix('- ', 'Key legal argument')}
              title="Bulleted list"
              aria-label="Insert bullet list"
              className="p-1.5 text-[#0B192C] bg-white border border-[#E5DFD3] hover:border-[#0B192C] cursor-pointer"
            >
              <List size={13} />
            </button>
            <button
              type="button"
              onClick={() => applyLinePrefix('1. ', 'First analytical point')}
              title="Numbered list"
              aria-label="Insert numbered list"
              className="p-1.5 text-[#0B192C] bg-white border border-[#E5DFD3] hover:border-[#0B192C] cursor-pointer"
            >
              <ListOrdered size={13} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
          >
            <Eye size={13} />
            <span>Preview Manuscript</span>
          </button>
        </div>

        {/* Writing Surface */}
        <textarea
          ref={textareaRef}
          id={id}
          required={required}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`w-full ${minHeightClass} p-5 text-[15px] leading-[1.8] text-[#1F2937] bg-white focus:outline-none resize-y font-serif`}
        />

        {/* Editorial Status Footer Bar */}
        <div className="px-4 py-2 bg-[#FAF8F3] border-t border-[#E5DFD3] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5B6676]">
          <span>
            Saved directly to Cloud Firestore · Use blank lines between paragraphs for journal
            typesetting.
          </span>
          <span className="font-mono tabular-nums">
            {metrics.wordCount} Words · {metrics.characterCount} Characters
          </span>
        </div>
      </div>

      {/* Manuscript Preview Modal */}
      <DashboardModal
        open={previewOpen}
        title={titleForPreview?.trim() || 'Untitled Manuscript Preview'}
        subtitle={`${categoryForPreview || 'Legal Scholarship'} · ${metrics.wordCount} words`}
        onClose={() => setPreviewOpen(false)}
        maxWidthClass="max-w-3xl"
      >
        <article className="space-y-6 max-h-[75vh] overflow-y-auto pr-1">
          <header className="border-b border-[#E5DFD3] pb-5 space-y-2">
            {categoryForPreview && (
              <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#9C7932]">
                {categoryForPreview}
              </div>
            )}
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B192C]">
              {titleForPreview?.trim() || 'Untitled Manuscript'}
            </h2>
            {(authorForPreview || coAuthorsForPreview?.trim() || institutionForPreview) && (
              <div className="text-xs text-[#333D4B] space-y-0.5">
                <div>
                  {authorForPreview && <span className="font-semibold">{authorForPreview}</span>}
                  {authorForPreview && institutionForPreview ? ' · ' : ''}
                  {institutionForPreview && <span>{institutionForPreview}</span>}
                </div>
                {coAuthorsForPreview?.trim() && (
                  <div className="text-[#5B6676]">
                    <span className="font-medium text-[#0B192C]">Co-Authors:</span>{' '}
                    {coAuthorsForPreview}
                  </div>
                )}
              </div>
            )}
            {abstractForPreview?.trim() && (
              <div className="mt-3 p-4 bg-[#FAF8F3] border border-[#E5DFD3] text-xs text-[#333D4B] leading-relaxed">
                <strong className="block font-mono uppercase tracking-wider text-[#0B192C] mb-1">
                  Abstract
                </strong>
                {abstractForPreview}
              </div>
            )}
            {keywordsForPreview?.trim() && (
              <div className="text-xs text-[#5B6676]">
                <strong className="text-[#0B192C]">Keywords:</strong> {keywordsForPreview}
              </div>
            )}
          </header>

          <FormattedManuscriptRenderer
            content={value}
            emptyPlaceholder="Begin writing your manuscript body in the editor to preview the formatted journal layout."
          />
        </article>
      </DashboardModal>
    </div>
  );
}
