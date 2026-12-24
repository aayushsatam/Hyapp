import React, { useEffect, useRef, useState } from 'react';

/**
 * Hands children an `active` flag: true once the box is near the viewport (and the browser is
 * idle), false again only when it is far away. ReflectiveCard owns a WebGL context and compiles
 * shaders on mount, so mounting is deferred off the interaction path and contexts stay bounded.
 */
// Cards switch to WebGL one at a time, ~170 ms apart, so shader compiles never pile into one long task.
let queue: Promise<void> = Promise.resolve();
const activateSoon = (fn: () => void, isStale: () => boolean) => {
  queue = queue.then(
    () =>
      new Promise<void>((resolve) => {
        if (isStale()) return resolve();
        fn();
        window.setTimeout(resolve, 170);
      }),
  );
};

const LazyMount: React.FC<{
  width: number;
  height: number;
  radius?: number;
  children: (active: boolean) => React.ReactNode;
}> = ({ width, height, children }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let stale = false;
    let timer = 0;
    const near = new IntersectionObserver(
      (e) => {
        if (!e.some((x) => x.isIntersecting)) return;
        stale = false;
        window.clearTimeout(timer);
        timer = window.setTimeout(() => activateSoon(() => setActive(true), () => stale), 500);
      },
      { rootMargin: '120px' },
    );
    const far = new IntersectionObserver(
      (e) => {
        if (e.some((x) => x.isIntersecting)) return;
        stale = true;
        window.clearTimeout(timer);
        setActive(false);
      },
      { rootMargin: '900px' },
    );
    near.observe(el);
    far.observe(el);
    return () => {
      near.disconnect();
      far.disconnect();
      stale = true;
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div ref={ref} style={{ width, height }}>
      {children(active)}
    </div>
  );
};

export default LazyMount;
