import { useEffect, useRef } from 'react';

/**
 * Makes the device back button (and browser back) close the screen on top.
 * Each open layer owns one history entry.
 */
const layers: Array<() => void> = [];
let entries = 0;
let rewinding = false;

function reconcile() {
  if (rewinding) return;
  while (entries < layers.length) window.history.pushState(window.history.state, '', window.location.href), entries++;
  if (entries > layers.length) {
    rewinding = true;
    const steps = entries - layers.length;
    entries = layers.length;
    window.history.go(-steps);
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    if (rewinding) {
      rewinding = false;
      reconcile();
    } else if (entries > 0) {
      entries--;
      layers.pop()?.();
    }
  });
}

export function useBackLayer(open: boolean, close: () => void) {
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!open) return undefined;
    const layer = () => closeRef.current();
    layers.push(layer);
    queueMicrotask(reconcile);
    return () => {
      const i = layers.indexOf(layer);
      if (i >= 0) layers.splice(i, 1);
      queueMicrotask(reconcile);
    };
  }, [open]);
}
