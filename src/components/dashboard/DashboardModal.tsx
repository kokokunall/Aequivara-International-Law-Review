import React, { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface DashboardModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  busy?: boolean;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export function DashboardModal({
  open,
  title,
  subtitle,
  onClose,
  busy = false,
  maxWidthClass = 'max-w-lg',
  children,
}: DashboardModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#07111F]/75 backdrop-blur-[1px] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className={`bg-white border border-[#C8A45D] w-full ${maxWidthClass} shadow-xl my-6`}>
        <div className="bg-[#0B192C] text-[#FAF8F3] px-6 py-4 flex items-start justify-between gap-4 border-b border-[#C8A45D]/40">
          <div>
            {subtitle && (
              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#C8A45D] mb-0.5">
                {subtitle}
              </p>
            )}
            <h3 className="font-serif text-xl sm:text-2xl font-semibold text-[#FAF8F3]">
              {title}
            </h3>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-[#CBD5E1] hover:text-white disabled:opacity-40 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  busy?: boolean;
  error?: string;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'danger',
  busy = false,
  error = '',
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  return (
    <DashboardModal
      open={open}
      title={title}
      subtitle="Confirmation Required"
      onClose={onCancel}
      busy={busy}
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        <p className="text-sm text-[#333D4B] leading-relaxed">{description}</p>
        {error && (
          <div className="p-3 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
            {error}
          </div>
        )}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="px-4 py-2 text-xs font-medium border border-[#D8D0C1] text-[#333D4B] hover:bg-[#FAF8F3] disabled:opacity-50 cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onConfirm()}
            className={`px-5 py-2 text-xs font-semibold disabled:opacity-60 cursor-pointer ${
              tone === 'danger'
                ? 'bg-[#991B1B] text-white hover:bg-[#7F1D1D]'
                : 'bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845]'
            }`}
          >
            {busy ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </DashboardModal>
  );
}

export function WorkspaceSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3 animate-pulse" aria-busy="true" aria-label="Loading workspace records">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="bg-white border border-[#E5DFD3] p-5 space-y-2.5">
          <div className="h-3.5 w-32 bg-[#EAE4D7]" />
          <div className="h-5 w-2/3 bg-[#EAE4D7]" />
          <div className="h-3 w-1/2 bg-[#F2EDE2]" />
        </div>
      ))}
    </div>
  );
}

export function FirebaseDependencyBanner({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="bg-[#FFFBEB] border border-[#C8A45D] p-4 flex items-start gap-3 text-xs text-[#333D4B]"
    >
      <AlertTriangle size={16} className="text-[#9C7932] shrink-0 mt-0.5" />
      <div className="space-y-1 leading-relaxed">
        <p className="font-semibold text-[#0B192C]">Firebase Cloud Setup Notice</p>
        <p>{message}</p>
      </div>
    </div>
  );
}
