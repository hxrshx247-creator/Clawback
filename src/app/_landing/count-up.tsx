'use client';

import { useEffect, useRef } from 'react';

const rupees = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

/** An amount that counts up the first time it is seen. The page is sent with the final amount in place. */
export function CountUp({ rupees: total }: { rupees: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      watcher.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const part = Math.min(1, Math.max(0, (now - start) / 900));
        node.textContent = `₹${rupees.format(Math.round(total * (1 - (1 - part) ** 4)))}`;
        if (part < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });
    watcher.observe(node);
    return () => {
      watcher.disconnect();
      cancelAnimationFrame(frame);
      node.textContent = `₹${rupees.format(total)}`;
    };
  }, [total]);
  return <span ref={ref}>{`₹${rupees.format(total)}`}</span>;
}
