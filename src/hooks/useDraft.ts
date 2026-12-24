import { useCallback, useRef, useState } from 'react';
import type { RefObject } from 'react';

/**
 * Message draft kept OUT of React state while typing.
 *
 * A controlled textarea re-renders the whole chat window (every message bubble) on each
 * keystroke. Here the textarea is uncontrolled; React only hears about it when the draft
 * flips between empty and non-empty (to enable / disable Send).
 */
export function useDraft(max = 120) {
  const ref = useRef<HTMLTextAreaElement>(null) as RefObject<HTMLTextAreaElement>;
  const [hasText, setHasText] = useState(false);

  const resize = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, max)}px`;
  }, [max]);

  const onInput = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    resize();
    setHasText(el.value.trim().length > 0);
  }, [resize]);

  const get = useCallback(() => ref.current?.value ?? '', []);

  const clear = useCallback(() => {
    const el = ref.current;
    if (el) {
      el.value = '';
      el.style.height = 'auto';
    }
    setHasText(false);
  }, []);

  const append = useCallback(
    (text: string) => {
      const el = ref.current;
      if (!el) return;
      el.value += text;
      resize();
      setHasText(el.value.trim().length > 0);
    },
    [resize],
  );

  return { ref, hasText, onInput, get, clear, append };
}
