import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Maximize2,
  Minimize2,
  RefreshCw,
  Scan,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import 'pdfjs-dist/web/pdf_viewer.css';
import { sanitizeLinkUrl } from '../../lib/manuscriptHtml';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface ManuscriptPdfViewerProps {
  /** Raw PDF bytes generated or fetched for this published manuscript. */
  pdfBytes: Uint8Array | null;
  /** Optional server-served PDF URL used for Open in New Tab / Download fallback. */
  pdfUrl?: string | null;
  /** Download filename (e.g. AILR-TRACKING-slug.pdf). */
  fileName: string;
  /** Loading state while the parent fetches/generates the PDF. */
  loading?: boolean;
  /** Error message when PDF loading or generation fails (never renders a broken viewer). */
  error?: string;
  /** Optional retry callback invoked when the reader clicks Retry after an error. */
  onRetry?: () => void;
  /** Document title shown in the viewer header bar. */
  title?: string;
  /** Optional tier label (never gates functionality — Free & Paid behave identically). */
  publicationTier?: string;
}

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2.5;
const ZOOM_STEP = 0.15;

export function ManuscriptPdfViewer({
  pdfBytes,
  pdfUrl,
  fileName,
  loading = false,
  error = '',
  onRetry,
  title = 'Published Manuscript PDF',
}: ManuscriptPdfViewerProps) {
  const viewerRootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);
  const annotLayerRef = useRef<HTMLDivElement>(null);

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [totalPages, setTotalPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [zoom, setZoom] = useState(1);
  const [fitMode, setFitMode] = useState(true);
  const [basePageWidth, setBasePageWidth] = useState(595.28);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [renderError, setRenderError] = useState('');
  const [isRenderingPage, setIsRenderingPage] = useState(false);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  // Maintain a real Blob URL for Download and Open in New Tab
  useEffect(() => {
    if (!pdfBytes || pdfBytes.length === 0) {
      setBlobUrl(null);
      return;
    }
    const copy = new Uint8Array(pdfBytes.byteLength);
    copy.set(pdfBytes);
    const blob = new Blob([copy], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    setBlobUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [pdfBytes]);

  // Parse PDF document via pdfjs-dist whenever bytes change
  useEffect(() => {
    if (!pdfBytes || pdfBytes.length === 0) {
      setPdfDoc(null);
      setTotalPages(0);
      setCurrentPage(1);
      setPageInput('1');
      return;
    }

    let cancelled = false;
    setRenderError('');

    const bytesCopy = new Uint8Array(pdfBytes.byteLength);
    bytesCopy.set(pdfBytes);

    const loadingTask = pdfjsLib.getDocument({
      data: bytesCopy,
      useSystemFonts: true,
    });

    loadingTask.promise
      .then(async (doc) => {
        if (cancelled) {
          return;
        }
        setPdfDoc(doc);
        setTotalPages(doc.numPages);
        setCurrentPage(1);
        setPageInput('1');
        try {
          const firstPage = await doc.getPage(1);
          if (!cancelled) {
            const vp = firstPage.getViewport({ scale: 1 });
            setBasePageWidth(vp.width || 595.28);
          }
        } catch {
          // Keep standard A4 width fallback
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setPdfDoc(null);
          setTotalPages(0);
          setRenderError(
            err instanceof Error
              ? err.message
              : 'Unable to parse the generated PDF document.'
          );
        }
      });

    return () => {
      cancelled = true;
      loadingTask.destroy().catch(() => {});
    };
  }, [pdfBytes]);

  // Compute Fit-to-Width zoom dynamically when enabled or container resizes
  const computeFitScale = useCallback(() => {
    const stage = stageRef.current;
    if (!stage || basePageWidth <= 0) return 1;
    const avail = Math.max(260, stage.clientWidth - 48);
    return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round((avail / basePageWidth) * 100) / 100));
  }, [basePageWidth]);

  useEffect(() => {
    if (!fitMode || !pdfDoc) return;
    const update = () => {
      setZoom(computeFitScale());
    };
    update();
    const stage = stageRef.current;
    if (!stage || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [fitMode, pdfDoc, computeFitScale, isFullscreen]);

  // Render active page: sharp vector-rendered canvas + selectable TextLayer + clickable AnnotationLayer
  useEffect(() => {
    if (!pdfDoc || currentPage < 1 || currentPage > totalPages) return;
    const canvas = canvasRef.current;
    const textDiv = textLayerRef.current;
    const annotDiv = annotLayerRef.current;
    if (!canvas || !textDiv || !annotDiv) return;

    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;
    let textLayerInstance: pdfjsLib.TextLayer | null = null;
    setIsRenderingPage(true);

    pdfDoc
      .getPage(currentPage)
      .then(async (page) => {
        if (cancelled) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale: zoom });
        const scaledViewport = page.getViewport({ scale: zoom * dpr });

        canvas.width = Math.ceil(scaledViewport.width);
        canvas.height = Math.ceil(scaledViewport.height);
        canvas.style.width = `${Math.ceil(viewport.width)}px`;
        canvas.style.height = `${Math.ceil(viewport.height)}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        renderTask = page.render({
          canvas,
          canvasContext: ctx,
          viewport: scaledViewport,
        });
        await renderTask.promise;
        if (cancelled) return;

        // Render selectable & searchable TextLayer
        textDiv.innerHTML = '';
        textDiv.style.width = `${Math.ceil(viewport.width)}px`;
        textDiv.style.height = `${Math.ceil(viewport.height)}px`;
        textDiv.style.setProperty('--scale-factor', String(viewport.scale));

        const textContent = await page.getTextContent();
        if (cancelled) return;

        textLayerInstance = new pdfjsLib.TextLayer({
          textContentSource: textContent,
          container: textDiv,
          viewport,
        });
        await textLayerInstance.render();
        if (cancelled) return;

        // Render clickable hyperlink overlay from real PDF /Link annotations
        annotDiv.innerHTML = '';
        annotDiv.style.width = `${Math.ceil(viewport.width)}px`;
        annotDiv.style.height = `${Math.ceil(viewport.height)}px`;
        const annotations = await page.getAnnotations({ intent: 'display' });
        if (cancelled) return;

        for (const annot of annotations) {
          if (annot.subtype !== 'Link' || !Array.isArray(annot.rect) || annot.rect.length !== 4) {
            continue;
          }
          const rawUrl = typeof annot.url === 'string' ? annot.url : typeof annot.unsafeUrl === 'string' ? annot.unsafeUrl : '';
          const safeHref = sanitizeLinkUrl(rawUrl);
          if (!safeHref || !/^(https?:\/\/|mailto:)/i.test(safeHref)) continue;

          const [x1, y1] = viewport.convertToViewportPoint(annot.rect[0], annot.rect[1]);
          const [x2, y2] = viewport.convertToViewportPoint(annot.rect[2], annot.rect[3]);
          const left = Math.min(x1, x2);
          const top = Math.min(y1, y2);
          const width = Math.max(2, Math.abs(x2 - x1));
          const height = Math.max(2, Math.abs(y2 - y1));

          const anchor = document.createElement('a');
          anchor.href = safeHref;
          anchor.target = '_blank';
          anchor.rel = 'noopener noreferrer';
          anchor.title = safeHref;
          anchor.setAttribute('aria-label', `Open link: ${safeHref}`);
          anchor.style.position = 'absolute';
          anchor.style.left = `${left}px`;
          anchor.style.top = `${top}px`;
          anchor.style.width = `${width}px`;
          anchor.style.height = `${height}px`;
          anchor.style.cursor = 'pointer';
          anchor.style.pointerEvents = 'auto';
          annotDiv.appendChild(anchor);
        }
      })
      .catch((err) => {
        if (!cancelled && err?.name !== 'RenderingCancelledException') {
          setRenderError(
            err instanceof Error ? err.message : 'Unable to render this PDF page.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsRenderingPage(false);
        }
      });

    return () => {
      cancelled = true;
      renderTask?.cancel();
      textLayerInstance?.cancel();
    };
  }, [pdfDoc, currentPage, zoom, totalPages]);

  // Listen to native fullscreen changes
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement === viewerRootRef.current));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const goToPage = (target: number) => {
    if (totalPages < 1) return;
    const clamped = Math.max(1, Math.min(totalPages, Math.round(target)));
    setCurrentPage(clamped);
    setPageInput(String(clamped));
  };

  const handlePageInputSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(pageInput, 10);
    if (Number.isFinite(parsed)) {
      goToPage(parsed);
    } else {
      setPageInput(String(currentPage));
    }
  };

  const handleZoomIn = () => {
    setFitMode(false);
    setZoom((prev) => Math.min(MAX_ZOOM, Math.round((prev + ZOOM_STEP) * 100) / 100));
  };

  const handleZoomOut = () => {
    setFitMode(false);
    setZoom((prev) => Math.max(MIN_ZOOM, Math.round((prev - ZOOM_STEP) * 100) / 100));
  };

  const handleFitWidth = () => {
    setFitMode(true);
    setZoom(computeFitScale());
  };

  const toggleFullscreen = async () => {
    const root = viewerRootRef.current;
    if (!root) return;
    try {
      if (document.fullscreenElement === root) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      } else if (root.requestFullscreen) {
        await root.requestFullscreen();
        setIsFullscreen(true);
      } else {
        setIsFullscreen((prev) => !prev);
      }
    } catch {
      // Fallback when iframe blocks native Fullscreen API
      setIsFullscreen((prev) => !prev);
    }
  };

  const effectiveOpenUrl = blobUrl || pdfUrl || null;
  const effectiveDownloadUrl = blobUrl || (pdfUrl ? `${pdfUrl}${pdfUrl.includes('?') ? '&' : '?'}download=1` : null);
  const safeDownloadName = fileName.endsWith('.pdf') ? fileName : `${fileName || 'AILR-manuscript'}.pdf`;

  const activeError = error || renderError;
  const isParsingPdf = Boolean(pdfBytes && pdfBytes.length > 0 && !pdfDoc && !activeError);

  if (loading || isParsingPdf) {
    return (
      <div
        data-testid="pdf-viewer-loading"
        className="border border-[#D8D0C1] bg-[#F4F1EA] p-12 text-center space-y-3"
      >
        <RefreshCw size={22} className="mx-auto text-[#9C7932] animate-spin" />
        <p className="font-serif text-xl font-semibold text-[#0B192C]">
          Preparing Published Academic PDF
        </p>
        <p className="text-xs text-[#5B6676] max-w-md mx-auto">
          Typesetting your A4 research manuscript with Times New Roman typography, footnotes,
          tables, and clickable references...
        </p>
      </div>
    );
  }

  if (activeError || (!pdfBytes && !loading)) {
    return (
      <div
        data-testid="pdf-viewer-error"
        role="alert"
        className="border border-[#991B1B]/40 bg-[#FEF2F2] p-8 text-center space-y-4"
      >
        <AlertTriangle size={24} className="mx-auto text-[#991B1B]" />
        <div className="space-y-1.5">
          <h3 className="font-serif text-xl font-semibold text-[#7F1D1D]">
            PDF Document Unavailable
          </h3>
          <p className="text-xs text-[#991B1B] max-w-lg mx-auto leading-relaxed">
            {activeError ||
              'The formatted PDF for this manuscript could not be generated right now. Please retry below.'}
          </p>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
          >
            <RefreshCw size={13} />
            <span>Retry PDF Generation</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      ref={viewerRootRef}
      data-testid="pdf-viewer-root"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.target instanceof HTMLInputElement) return;
        if (e.key === 'ArrowLeft') goToPage(currentPage - 1);
        if (e.key === 'ArrowRight') goToPage(currentPage + 1);
        if (e.key === 'Escape' && isFullscreen && !document.fullscreenElement) {
          setIsFullscreen(false);
        }
      }}
      className={
        isFullscreen && !document.fullscreenElement
          ? 'fixed inset-0 z-50 flex flex-col bg-[#E8E5DE]'
          : 'border border-[#C9C2B3] bg-[#E8E5DE] flex flex-col focus:outline-none focus:ring-2 focus:ring-[#C8A45D]/60'
      }
      aria-label={`PDF viewer for ${title}`}
    >
      {/* Scholarly PDF Viewer Toolbar */}
      <div className="bg-[#0B192C] text-[#FAF8F3] border-b border-[#C8A45D]/60 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
        {/* Pagination Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => goToPage(currentPage - 1)}
            disabled={currentPage <= 1}
            aria-label="Previous page"
            className="p-1.5 border border-[#FAF8F3]/20 hover:bg-[#132845] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft size={15} />
          </button>

          <form onSubmit={handlePageInputSubmit} className="flex items-center gap-1.5 text-xs font-mono">
            <span className="text-[#CBD5E1] hidden sm:inline">Page</span>
            <input
              type="text"
              inputMode="numeric"
              aria-label="Current page number"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              onBlur={() => {
                const parsed = Number.parseInt(pageInput, 10);
                if (Number.isFinite(parsed)) {
                  goToPage(parsed);
                } else {
                  setPageInput(String(currentPage));
                }
              }}
              className="w-10 px-1.5 py-1 text-center text-xs bg-[#132845] border border-[#FAF8F3]/25 text-[#FAF8F3] focus:outline-none focus:border-[#C8A45D]"
            />
            <span
              data-testid="pdf-viewer-page-indicator"
              className="text-[#E8D9B5] tabular-nums whitespace-nowrap"
            >
              of {totalPages || '—'}
            </span>
          </form>

          <button
            type="button"
            onClick={() => goToPage(currentPage + 1)}
            disabled={totalPages === 0 || currentPage >= totalPages}
            aria-label="Next page"
            className="p-1.5 border border-[#FAF8F3]/20 hover:bg-[#132845] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronRight size={15} />
          </button>
        </div>

        {/* Zoom & Layout Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleZoomOut}
            disabled={zoom <= MIN_ZOOM}
            aria-label="Zoom out"
            className="p-1.5 border border-[#FAF8F3]/20 hover:bg-[#132845] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <ZoomOut size={15} />
          </button>
          <span
            data-testid="pdf-viewer-zoom"
            className="min-w-[46px] text-center text-xs font-mono tabular-nums text-[#E8D9B5]"
          >
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={handleZoomIn}
            disabled={zoom >= MAX_ZOOM}
            aria-label="Zoom in"
            className="p-1.5 border border-[#FAF8F3]/20 hover:bg-[#132845] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <ZoomIn size={15} />
          </button>
          <button
            type="button"
            onClick={handleFitWidth}
            aria-label="Fit to width"
            title="Fit page to container width"
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium border cursor-pointer transition-colors ${
              fitMode
                ? 'border-[#C8A45D] bg-[#C8A45D]/20 text-[#E8D9B5]'
                : 'border-[#FAF8F3]/20 text-[#FAF8F3] hover:bg-[#132845]'
            }`}
          >
            <Scan size={13} />
            <span className="hidden md:inline">Fit Width</span>
          </button>
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            className="p-1.5 border border-[#FAF8F3]/20 hover:bg-[#132845] cursor-pointer"
          >
            {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
        </div>

        {/* Download & Open Actions */}
        <div className="flex items-center gap-1.5">
          {effectiveOpenUrl && (
            <a
              href={effectiveOpenUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open PDF in new tab"
              title="Open PDF in a new tab"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium border border-[#FAF8F3]/25 text-[#FAF8F3] hover:bg-[#132845] transition-colors"
            >
              <ExternalLink size={13} />
              <span className="hidden lg:inline">New Tab</span>
            </a>
          )}
          {effectiveDownloadUrl && (
            <a
              href={effectiveDownloadUrl}
              download={safeDownloadName}
              aria-label="Download PDF"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold bg-[#C8A45D] text-[#0B192C] hover:bg-[#D5B574] transition-colors"
            >
              <Download size={13} />
              <span>Download PDF</span>
            </a>
          )}
        </div>
      </div>

      {/* Document Viewport Stage */}
      <div
        ref={stageRef}
        className={`relative overflow-auto px-4 sm:px-6 py-6 flex justify-center ${
          isFullscreen ? 'flex-1' : 'min-h-[640px] max-h-[82vh]'
        }`}
      >
        <div className="relative bg-white shadow-[0_6px_28px_rgba(11,25,44,0.18)] border border-[#D4CEC2] shrink-0 self-start">
          <canvas
            ref={canvasRef}
            data-testid="pdf-viewer-canvas"
            className="block"
            aria-label={`Page ${currentPage} of ${totalPages}`}
          />
          {/* Official pdf.js TextLayer — preserves genuine selectable & searchable text */}
          <div
            ref={textLayerRef}
            data-testid="pdf-viewer-text-layer"
            className="textLayer absolute inset-0 overflow-hidden leading-none"
          />
          {/* Clickable URI Link Annotations Overlay */}
          <div
            ref={annotLayerRef}
            data-testid="pdf-viewer-link-layer"
            className="absolute inset-0 pointer-events-none"
          />
          {isRenderingPage && (
            <div className="absolute top-2 right-2 px-2 py-0.5 bg-[#0B192C]/80 text-[#E8D9B5] text-[10px] font-mono">
              Rendering...
            </div>
          )}
        </div>
      </div>

      {/* Subtle Bottom Navigation Bar */}
      <div className="bg-[#F4F1EA] border-t border-[#D8D0C1] px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5B6676]">
        <span>
          A4 Academic Typeset · Selectable &amp; searchable text · Clickable DOI &amp; reference links
        </span>
        <div className="flex items-center gap-3 font-mono">
          <button
            type="button"
            onClick={() => goToPage(currentPage - 1)}
            disabled={currentPage <= 1}
            className="text-[#0B192C] hover:text-[#9C7932] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            ← Prev
          </button>
          <span className="tabular-nums">
            {currentPage} / {totalPages || '—'}
          </span>
          <button
            type="button"
            onClick={() => goToPage(currentPage + 1)}
            disabled={totalPages === 0 || currentPage >= totalPages}
            className="text-[#0B192C] hover:text-[#9C7932] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            Next →
          </button>
        </div>
      </div>
    </div>
  );
}
