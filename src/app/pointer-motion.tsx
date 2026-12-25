'use client';

import { useEffect } from 'react';

const wanted = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';

/**
 * The one listener for everything that answers the cursor. It writes positions as custom properties,
 * and the style sheets decide what they do: `data-tilt` leans a card, `data-light` lights a pattern.
 */
export function PointerMotion() {
  useEffect(() => {
    const allowed = window.matchMedia(wanted);
    let card: HTMLElement | null = null;
    let frame = 0;

    function release() {
      card?.style.removeProperty('--tilt-x');
      card?.style.removeProperty('--tilt-y');
      card = null;
    }

    function move({ target, clientX, clientY }: PointerEvent) {
      cancelAnimationFrame(frame);
      if (!allowed.matches || !(target instanceof Element)) return;
      frame = requestAnimationFrame(() => {
        const next = target.closest<HTMLElement>('[data-tilt]');
        if (next !== card) release();
        card = next;
        if (card) {
          const { left, top, width, height } = card.getBoundingClientRect();
          card.style.setProperty('--tilt-x', String(((clientX - left) / width) * 2 - 1));
          card.style.setProperty('--tilt-y', String(((clientY - top) / height) * 2 - 1));
        }
        const lit = target.closest<HTMLElement>('[data-light]');
        if (lit) {
          const { left, top } = lit.getBoundingClientRect();
          lit.style.setProperty('--light-x', `${clientX - left}px`);
          lit.style.setProperty('--light-y', `${clientY - top}px`);
        }
      });
    }

    document.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', release);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', release);
    };
  }, []);
  return null;
}
