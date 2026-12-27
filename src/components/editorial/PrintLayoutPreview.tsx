import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Printer } from 'lucide-react';
import {
  extractDocumentState,
  type ManuscriptNote,
} from '../../lib/manuscriptHtml';
import {
  calculateDocumentPagination,
  getPageGeometryPx,
  toRomanLower,
  type BlockMeasureInput,
  type PaginationResult,
} from '../../lib/pagination';
import { DashboardModal } from '../dashboard/DashboardModal';
import { FormattedManuscriptRenderer, InlineNoteContent } from './FormattedManuscriptRenderer';

interface PrintLayoutPreviewProps {
  open: boolean;
  onClose: () => void;
  content: string;
  titleForPreview?: string;
  authorForPreview?: string;
  institutionForPreview?: string;
  categoryForPreview?: string;
  wordCount: number;
}

/**
 * Realistic paginated A4 Print Layout preview displaying exact separate A4 pages,
 * running headers/footers, sequential page numbers, bottom-of-page footnotes,
 * endnotes, and zero editor-only controls.
 */
export function PrintLayoutPreview({
  open,
  onClose,
  content,
  titleForPreview,
  authorForPreview,
  institutionForPreview,
  categoryForPreview,
  wordCount,
}: PrintLayoutPreviewProps) {
  const flowRef = useRef<HTMLDivElement | null>(null);
  const [pagination, setPagination] = useState<PaginationResult | null>(null);

  const docState = useMemo(() => extractDocumentState(content), [content]);
  const geometry = useMemo(() => getPageGeometryPx(docState.layout), [docState.layout]);

  const footnoteTextMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const n of docState.footnotes) map[n.id] = n.text;
    return map;
  }, [docState.footnotes]);

  const footnoteById = useMemo(() => {
    const map = new Map<string, ManuscriptNote>();
    for (const n of docState.footnotes) map.set(n.id, n);
    return map;
  }, [docState.footnotes]);

  useLayoutEffect(() => {
    if (!open) return;
    const measure = () => {
      const root = flowRef.current;
      if (!root) return;
      const msContainer = root.querySelector('.academic-manuscript');
      if (!msContainer) return;

      const children = Array.from(msContainer.children) as HTMLElement[];
      // Clear previous pushes before measuring
      for (const child of children) {
        child.style.marginTop = '';
      }

      const inputs: BlockMeasureInput[] = children.map((el, index) => {
        const st = getComputedStyle(el);
        const isPageBreak = el.classList.contains('academic-manuscript-page-break');
        const isHeading = /^H[1-4]$/.test(el.tagName) || el.classList.contains('ms-h1') || el.classList.contains('ms-h2') || el.classList.contains('ms-h3') || el.classList.contains('ms-title');
        const fnIds: string[] = [];
        if (el.matches('sup[data-footnote-id][data-note-type="footnote"]')) {
          const ownId = el.getAttribute('data-footnote-id') || '';
          if (ownId) fnIds.push(ownId);
        }
        for (const s of Array.from(el.querySelectorAll('sup[data-footnote-id][data-note-type="footnote"]'))) {
          const sid = s.getAttribute('data-footnote-id') || '';
          if (sid && !fnIds.includes(sid)) fnIds.push(sid);
        }
        return {
          index,
          kind: isPageBreak ? 'pageBreak' : isHeading ? 'heading' : 'block',
          heightPx: el.getBoundingClientRect().height,
          marginTopPx: parseFloat(st.marginTop) || 0,
          marginBottomPx: parseFloat(st.marginBottom) || 0,
          footnoteIds: fnIds,
        };
      });

      const plan = calculateDocumentPagination(inputs, geometry, footnoteTextMap);
      for (const placement of plan.placements) {
        const el = children[placement.index];
        if (!el) continue;
        if (placement.extraTopPushPx > 0) {
          el.style.marginTop = `${placement.extraTopPushPx}px`;
        }
      }
      setPagination(plan);
    };

    const raf = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(raf);
  }, [open, docState.bodyHtml, docState.endnotes.length, geometry, footnoteTextMap]);

  useEffect(() => {
    if (!open) return;
    const handleResize = () => setPagination((prev) => (prev ? { ...prev } : null));
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [open]);

  const pageCount = Math.max(1, pagination?.pageCount || 1);
  const totalHeightPx = pageCount * geometry.pageHeight + (pageCount - 1) * geometry.gap;

  return (
    <DashboardModal
      open={open}
      title={titleForPreview?.trim() || 'Print Layout Preview'}
      subtitle={`A4 ${docState.layout.orientation === 'landscape' ? 'Landscape' : 'Portrait'} · ${pageCount} ${pageCount === 1 ? 'Page' : 'Pages'} · ${wordCount.toLocaleString()} words`}
      onClose={onClose}
      maxWidthClass="max-w-5xl"
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E5DFD3] text-xs no-print">
          <div className="text-[#5B6676]">
            {categoryForPreview && <span className="font-medium text-[#0B192C] mr-2">{categoryForPreview}</span>}
            {authorForPreview && <span>{authorForPreview}</span>}
            {authorForPreview && institutionForPreview && <span> · {institutionForPreview}</span>}
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
          >
            <Printer size={13} />
            <span>Print Document</span>
          </button>
        </div>

        <div className="a4-workspace max-h-[75vh] p-4 sm:p-6">
          <div
            className="relative mx-auto"
            style={{
              width: `${geometry.pageWidth}px`,
              minHeight: `${totalHeightPx}px`,
            }}
          >
            {/* Separate A4 Page Sheets Backdrop */}
            <div className="absolute inset-0 pointer-events-none">
              {Array.from({ length: pageCount }).map((_, pageIdx) => {
                const isFirst = pageIdx === 0;
                const headerStr = isFirst && docState.layout.differentFirstPage
                  ? docState.layout.firstPageHeaderText
                  : docState.layout.headerText;

                return (
                  <div
                    key={pageIdx}
                    className="a4-page-sheet"
                    style={{
                      width: `${geometry.pageWidth}px`,
                      height: `${geometry.pageHeight}px`,
                      marginBottom: pageIdx < pageCount - 1 ? `${geometry.gap}px` : 0,
                    }}
                  >
                    {/* Header */}
                    {headerStr && (
                      <div
                        className="absolute top-0 left-0 right-0 flex items-end justify-between text-[9pt] text-[#6b7280] font-[Times_New_Roman,Times,Georgia,serif]"
                        style={{
                          height: `${Math.max(24, geometry.marginTop - 12)}px`,
                          paddingLeft: `${geometry.marginLeft}px`,
                          paddingRight: `${geometry.marginRight}px`,
                        }}
                      >
                        <span className="truncate">{headerStr}</span>
                      </div>
                    )}

                    {/* Footnotes rendered in z-20 overlay below so hyperlinks remain clickable */}

                    {/* Footer + Page Number */}
                    {(docState.layout.footerText || docState.layout.showPageNumbers) && (
                      <div
                        className="absolute bottom-0 left-0 right-0 flex items-center justify-between text-[9.5pt] text-[#4b5563] font-[Times_New_Roman,Times,Georgia,serif]"
                        style={{
                          height: `${Math.max(28, geometry.marginBottom - 6)}px`,
                          paddingLeft: `${geometry.marginLeft}px`,
                          paddingRight: `${geometry.marginRight}px`,
                        }}
                      >
                        <span className="truncate">{docState.layout.footerText}</span>
                        {docState.layout.showPageNumbers && (
                          <span className="ml-auto shrink-0 tabular-nums">
                            Page {pageIdx + 1} of {pageCount}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Foreground Paginated Document Flow */}
            <div
              ref={flowRef}
              className="relative z-10"
              style={{
                width: `${geometry.pageWidth}px`,
                paddingTop: `${geometry.marginTop}px`,
                paddingBottom: `${geometry.marginBottom}px`,
                paddingLeft: `${geometry.marginLeft}px`,
                paddingRight: `${geometry.marginRight}px`,
              }}
            >
              <FormattedManuscriptRenderer
                content={docState.bodyHtml}
                emptyPlaceholder="Begin writing or pasting your manuscript in the editor to view the paginated A4 Print Layout."
                hideNotesSection
              />
              {docState.endnotes.length > 0 && (
                <div className="academic-manuscript mt-6 pt-3 border-t border-[#d1d5db]">
                  <h2 className="ms-h1">Endnotes</h2>
                  {docState.endnotes.map((en) => (
                    <p key={en.id} data-role="footnotes">
                      <sup className="font-bold mr-1 italic">{toRomanLower(en.number)}</sup>
                      <InlineNoteContent note={en} />
                    </p>
                  ))}
                </div>
              )}
            </div>

            {/* Interactive Footnotes Overlay (sits above document layer so hyperlinks stay clickable) */}
            <div className="absolute inset-0 pointer-events-none z-20">
              {Array.from({ length: pageCount }).map((_, pageIdx) => {
                const pageFootnotes = (pagination?.pages[pageIdx]?.footnoteIds || [])
                  .map((id) => footnoteById.get(id))
                  .filter((n): n is ManuscriptNote => Boolean(n));
                const pageTopPx = pageIdx * (geometry.pageHeight + geometry.gap);
                if (pageFootnotes.length === 0) return null;
                return (
                  <div
                    key={pageIdx}
                    className="absolute left-0 right-0"
                    style={{
                      top: `${pageTopPx}px`,
                      height: `${geometry.pageHeight}px`,
                    }}
                  >
                    <div
                      className="a4-page-footnotes pointer-events-auto"
                      style={{
                        bottom: `${geometry.marginBottom}px`,
                        paddingLeft: `${geometry.marginLeft}px`,
                        paddingRight: `${geometry.marginRight}px`,
                      }}
                    >
                      <div className="a4-page-footnotes-rule" />
                      {pageFootnotes.map((fn) => (
                        <p key={fn.id} className="m-0 mb-0.5 leading-[1.3]">
                          <sup className="font-bold text-[#1e3a8a] mr-1">{fn.number}</sup>
                          <InlineNoteContent note={fn} />
                        </p>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </DashboardModal>
  );
}
