import { useEffect } from 'react';

/**
 * Keeps phone screens the size of what is actually visible, so the on-screen keyboard
 * pushes the layout up instead of covering the input being typed in.
 */
export function useKeyboardViewport() {
  useEffect(() => {
    const view = window.visualViewport;
    if (!view || !window.matchMedia('(pointer: coarse)').matches) return undefined;
    const root = document.documentElement;
    const typingIn = () => {
      const el = document.activeElement as HTMLElement | null;
      return el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') ? el : null;
    };
    const fit = () => {
      root.style.setProperty('--app-h', `${Math.round(view.height)}px`);
      const el = typingIn();
      if (!el) return;
      window.scrollTo(0, 0); // iOS slides the whole page up; the layout has already made room
      requestAnimationFrame(() => el.scrollIntoView({ block: 'nearest' }));
    };
    fit();
    view.addEventListener('resize', fit);
    return () => {
      view.removeEventListener('resize', fit);
      root.style.removeProperty('--app-h');
    };
  }, []);
}
