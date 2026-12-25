'use client';

import { useEffect } from 'react';

/** The parts of the page that arrive. A part is one thing to look at, never the pieces inside it. */
const grounds = '.landing main > section:not(.cover), .closing';
const parts = [
  '.mark',
  '.landing h2',
  '.fragments > *',
  '.fragments-note',
  '.problem-number',
  '.share',
  '.problem-figure > p:last-child',
  '.sample header > p:last-child',
  '.giant',
  '.cut-bar',
  '.sample > dl',
  '.sample-notes',
  '.cuts',
  '.passport-text',
  '.archive > *',
  '.passports > :is(.note, .text-link)',
  '.process li',
  '.ledger > *',
  '.limits > :is(.note, div)',
  '.closing section > :is(.button, .note)',
].join(', ');

const stagger = 0.07;
const afterGround = 0.12;

/**
 * Lets each part arrive once, when it comes into view, and then leaves it alone.
 *
 * The scroll only says when: the arrival plays to its end by itself, so stopping the wheel never leaves
 * a part half shown. Parts that come into view together are one sequence, the ground first. Whatever is
 * on screen or above it already stays as it is, so a reload, a jump or scrolling back plays nothing.
 */
export function Reveal() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const waiting = [...document.querySelectorAll<HTMLElement>(`${grounds}, ${parts}`)].filter(
      (part) => part.getBoundingClientRect().top > window.innerHeight,
    );
    for (const part of waiting) part.dataset.reveal = 'waiting';

    const observer = new IntersectionObserver(
      (entries) => {
        const arrived = entries.filter(({ isIntersecting }) => isIntersecting);
        const hasGround = arrived.some(({ target }) => target.matches(grounds));
        let order = 0;
        for (const { target } of arrived) {
          observer.unobserve(target);
          if (!(target instanceof HTMLElement || target instanceof SVGElement)) continue;
          if (!target.matches(grounds)) {
            const delay = (hasGround ? afterGround : 0) + Math.min(order, 4) * stagger;
            target.style.setProperty('--delay', `${delay}s`);
            order += 1;
          }
          target.dataset.reveal = 'shown';
        }
      },
      // The line is a little above the foot of the window. Everything above the line has arrived.
      { rootMargin: '1000000px 0px -8% 0px' },
    );
    for (const part of waiting) observer.observe(part);

    // A soft edge that has passed over a part is taken off it.
    function finish({ target, animationName }: AnimationEvent) {
      if (
        animationName.startsWith('wipe') &&
        (target instanceof HTMLElement || target instanceof SVGElement)
      ) {
        target.dataset.reveal = 'done';
      }
    }
    document.addEventListener('animationend', finish);
    return () => {
      observer.disconnect();
      document.removeEventListener('animationend', finish);
      for (const part of waiting) delete part.dataset.reveal;
    };
  }, []);
  return null;
}
