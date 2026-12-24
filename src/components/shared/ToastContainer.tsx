import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../../store/AppContext';

const TOAST_MS = 3200;

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();

  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-2.5 w-[340px] max-w-[calc(100vw-40px)] pointer-events-none"
      aria-live="polite"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const Icon =
            toast.type === 'success' ? CheckCircle2 : toast.type === 'error' ? AlertCircle : Info;
          const tone =
            toast.type === 'success'
              ? 'var(--cf-online)'
              : toast.type === 'error'
              ? 'var(--cf-error)'
              : 'var(--cf-primary)';

          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, x: 60, scale: 0.92 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 60, scale: 0.92, transition: { duration: 0.2 } }}
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
              className="pointer-events-auto relative overflow-hidden cf-glass-strong w-full flex items-center gap-3 pl-4 pr-3 py-3 rounded-[18px] text-[14px] font-medium text-[var(--cf-text)]"
            >
              <Icon className="w-[18px] h-[18px] shrink-0" style={{ color: tone }} />
              <span className="flex-1 min-w-0">{toast.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="cf-press text-[var(--cf-text-muted)] hover:text-[var(--cf-text)] p-1 rounded-full"
                aria-label="Dismiss notification"
              >
                <X className="w-4 h-4" />
              </button>
              <motion.span
                aria-hidden="true"
                className="absolute left-0 bottom-0 h-[3px] w-full origin-left"
                style={{ background: tone, opacity: 0.55 }}
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: TOAST_MS / 1000, ease: 'linear' }}
              />
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
