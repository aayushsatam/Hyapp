import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, HelpCircle, X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  /** Icon shown in the badge on top. Defaults to a warning (destructive) or question mark. */
  icon?: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel,
  destructive = false,
  icon,
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;
  const Icon = icon ?? (destructive ? AlertTriangle : HelpCircle);

  return createPortal(
    <div
      className="cf-backdrop-in fixed inset-0 z-[100] flex items-center justify-center bg-[#04323c]/40 backdrop-blur-[3px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      onClick={onCancel}
    >
      <div
        className="cf-scale-pop relative w-full max-w-[340px] rounded-[28px] bg-white border border-white shadow-[0_30px_70px_-20px_rgba(5,60,72,0.5)] px-6 pt-7 pb-5 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onCancel}
          className="absolute top-3.5 right-3.5 w-7 h-7 flex items-center justify-center rounded-full text-[var(--cf-text-muted)] hover:text-[var(--cf-text)] hover:bg-[var(--cf-bg)] transition-colors"
          aria-label="Close dialog"
        >
          <X className="w-4 h-4" />
        </button>

        <span
          className={`mx-auto w-14 h-14 rounded-full flex items-center justify-center ring-8 ${
            destructive
              ? 'bg-[var(--cf-error)]/12 text-[var(--cf-error)] ring-[var(--cf-error)]/6'
              : 'bg-[var(--cf-primary)]/12 text-[var(--cf-primary)] ring-[var(--cf-primary)]/6'
          }`}
        >
          <Icon className="w-6 h-6" strokeWidth={2.2} />
        </span>

        <h3 id="confirm-title" className="font-display text-[17px] font-extrabold text-[var(--cf-text)] mt-4">
          {title}
        </h3>
        <p className="text-[13.5px] text-[var(--cf-text-muted)] mt-1.5 leading-relaxed">{description}</p>

        <div className="grid grid-cols-2 gap-2.5 mt-6">
          <button
            type="button"
            onClick={onCancel}
            className="cf-press py-2.5 rounded-full border border-[var(--cf-border)] bg-white text-sm font-semibold text-[var(--cf-text)] hover:bg-[var(--cf-bg)] transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            autoFocus
            onClick={onConfirm}
            className={`cf-press py-2.5 rounded-full text-sm font-bold text-white transition-all hover:brightness-105 ${
              destructive
                ? 'bg-gradient-to-br from-[#F0657A] to-[#E0455F] shadow-[0_10px_20px_-8px_rgba(224,69,95,0.6)]'
                : 'bg-gradient-to-br from-[#07869C] to-[#0AA3BE] shadow-[0_10px_20px_-8px_rgba(5,98,116,0.6)]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
