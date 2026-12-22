import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import type { PublishStatus } from '../../types/platform';

export function StatusBadge({ status }: { status: PublishStatus | string }) {
  const s = status.toLowerCase();
  let cls = 'bg-surface-muted text-ink-muted border-border-strong';
  if (s === 'published' || s === 'active' || s === 'completed' || s === 'responded') {
    cls = 'bg-status-success-bg text-status-success border-brand-green/30';
  } else if (s === 'ongoing' || s === 'in_review' || s === 'upcoming' || s === 'new') {
    cls = 'bg-status-info-bg text-status-info border-brand-blue-dark/25';
  } else if (s === 'draft' || s === 'planned') {
    cls = 'bg-status-warning-bg text-status-warning border-status-warning/30';
  } else if (s === 'archived' || s === 'cancelled') {
    cls = 'bg-surface-muted text-ink-subtle border-border-strong';
  }

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-sm border text-[11px] font-semibold capitalize whitespace-nowrap ${cls}`}
    >
      {status.replace('_', ' ')}
    </span>
  );
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function AdminModal({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    if (dialog) {
      const firstFocusable = dialog.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      (firstFocusable ?? dialog).focus();
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialog) {
        const focusables = Array.from(
          dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        );
        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={`w-full ${wide ? 'max-w-3xl' : 'max-w-xl'} max-h-[90vh] overflow-y-auto bg-surface border border-border-hairline rounded-lg shadow-xl flex flex-col focus:outline-none`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-surface border-b border-border-hairline px-5 py-3.5 flex items-center justify-between gap-4">
          <h2 id={titleId} className="text-base font-semibold text-ink">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex items-center justify-center w-10 h-10 rounded-md border border-border-control text-ink-muted hover:text-ink hover:bg-surface-muted cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Delete',
  onCancel,
  onConfirm,
}: {
  title: string;
  message: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <AdminModal title={title} onClose={onCancel}>
      <p className="text-sm text-ink-muted leading-relaxed">{message}</p>
      <div className="mt-6 flex justify-end gap-2.5">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-md border border-border-hairline text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="px-4 py-2 rounded-md bg-status-danger text-white text-xs font-semibold hover:opacity-90 cursor-pointer"
        >
          {confirmLabel}
        </button>
      </div>
    </AdminModal>
  );
}
