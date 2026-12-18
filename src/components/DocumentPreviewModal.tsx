import React, { useEffect, useState } from 'react';
import { Download, ExternalLink, FileText, Loader2, X } from 'lucide-react';
import { loadProtectedStorageBlobUrl } from '../lib/editorialService';

interface DocumentPreviewModalProps {
  open: boolean;
  title: string;
  fileName: string;
  storagePath: string;
  downloadUrl?: string;
  subtitle?: string;
  onClose: () => void;
}

export const DocumentPreviewModal: React.FC<DocumentPreviewModalProps> = ({
  open,
  title,
  fileName,
  storagePath,
  downloadUrl,
  subtitle,
  onClose,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resolvedUrl, setResolvedUrl] = useState('');
  const [shouldRevoke, setShouldRevoke] = useState(false);

  const isPdf = fileName.toLowerCase().endsWith('.pdf');

  useEffect(() => {
    if (!open) return;
    let active = true;
    let createdBlobUrl = '';
    let revokeFlag = false;

    setLoading(true);
    setError('');
    setResolvedUrl('');

    loadProtectedStorageBlobUrl(storagePath, downloadUrl)
      .then((res) => {
        if (!active) {
          if (res.revokeOnClose) URL.revokeObjectURL(res.url);
          return;
        }
        createdBlobUrl = res.url;
        revokeFlag = res.revokeOnClose;
        setResolvedUrl(res.url);
        setShouldRevoke(res.revokeOnClose);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load document preview.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (revokeFlag && createdBlobUrl) {
        URL.revokeObjectURL(createdBlobUrl);
      }
    };
  }, [open, storagePath, downloadUrl]);

  useEffect(() => {
    return () => {
      if (shouldRevoke && resolvedUrl) {
        URL.revokeObjectURL(resolvedUrl);
      }
    };
  }, [shouldRevoke, resolvedUrl]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B192C]/65 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-sm border border-[#C8A45D]/40 bg-[#FAF8F3] shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D5] bg-[#0B192C] px-5 py-3.5 text-white">
          <div className="min-w-0">
            <h3 className="truncate font-serif text-lg font-semibold text-white">{title}</h3>
            <p className="truncate text-xs text-slate-300">
              {fileName || 'Document'} {subtitle ? `· ${subtitle}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {(resolvedUrl || downloadUrl) && (
              <a
                href={resolvedUrl || downloadUrl}
                download={fileName || 'document'}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-sm bg-[#C8A45D] px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:bg-[#d8b873]"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close document preview"
              className="rounded-sm border border-white/25 p-1.5 text-white/80 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="relative flex-1 overflow-auto bg-[#EFECE6] p-4">
          {loading ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-slate-600">
              <Loader2 className="h-7 w-7 animate-spin text-[#0B192C]" />
              <p className="text-sm font-medium">Loading secure document from Firebase Storage...</p>
            </div>
          ) : error ? (
            <div className="mx-auto mt-10 max-w-lg rounded-sm border border-red-200 bg-red-50 p-5 text-sm text-red-900">
              <p className="font-semibold">Unable to preview document</p>
              <p className="mt-1 text-xs text-red-800">{error}</p>
              {downloadUrl && (
                <a
                  href={downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-sm bg-[#0B192C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#132946]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open Direct File URL
                </a>
              )}
            </div>
          ) : isPdf && resolvedUrl ? (
            <iframe
              src={resolvedUrl}
              title={fileName || 'PDF Preview'}
              className="h-full w-full rounded-sm border border-[#D8D0C1] bg-white"
            />
          ) : (
            <div className="mx-auto mt-12 max-w-lg rounded-sm border border-[#D8D0C1] bg-white p-8 text-center shadow-sm">
              <FileText className="mx-auto h-10 w-10 text-[#0B192C]" />
              <h4 className="mt-3 font-serif text-xl font-semibold text-[#0B192C]">
                Word Document Ready for Download
              </h4>
              <p className="mt-2 text-sm text-slate-600">
                Inline browser preview is supported for PDF files. Use the download button below to
                inspect <span className="font-semibold text-[#0B192C]">{fileName}</span> locally.
              </p>
              {(resolvedUrl || downloadUrl) && (
                <a
                  href={resolvedUrl || downloadUrl}
                  download={fileName || 'manuscript'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-5 inline-flex items-center gap-2 rounded-sm bg-[#0B192C] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#142c4c]"
                >
                  <Download className="h-4 w-4" />
                  Download {fileName}
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
