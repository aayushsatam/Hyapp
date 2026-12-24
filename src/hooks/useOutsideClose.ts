import { useEffect, useRef } from 'react';

/**
 * Closes a popup when the user clicks/taps anywhere outside it, or presses Escape.
 * Returns a ref to attach to the popup element.
 */
export function useOutsideClose<T extends HTMLElement>(open: boolean, onClose: () => void) {
  const ref = useRef<T>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Element;
      // Toggle buttons handle their own open/close.
      if (target.closest?.('[data-popup-toggle]')) return;
      if (ref.current && !ref.current.contains(target)) closeRef.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
    };
    // Defer so the click that opened the popup does not immediately close it.
    const t = window.setTimeout(() => document.addEventListener('pointerdown', onPointer), 0);
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return ref;
}
