'use client';

import { useEffect, useRef, useState } from 'react';

const links = [
  ['claim', 'A claim, checked'],
  ['passport', 'Rule Passport'],
  ['how', 'How it works'],
  ['limits', 'What it can do'],
] as const;

/** The bar at the top. It stays in view and marks the section being read. */
export function Masthead() {
  const [current, setCurrent] = useState<string | null>(null);
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    // A section is being read while it crosses the middle of the window.
    const inView = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (isIntersecting) inView.add(target.id);
          else inView.delete(target.id);
        }
        setCurrent(links.findLast(([id]) => inView.has(id))?.[0] ?? null);
      },
      { rootMargin: '-50% 0px -49% 0px' },
    );
    for (const [id] of links) {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    }
    return () => {
      observer.disconnect();
    };
  }, []);

  const items = links.map(([id, label]) => (
    <a
      key={id}
      href={`#${id}`}
      aria-current={current === id ? 'location' : undefined}
      onClick={() => {
        if (menu.current) menu.current.open = false;
      }}
    >
      {label}
    </a>
  ));

  return (
    <header className="masthead">
      <a className="wordmark" href="/">
        Clawback
      </a>
      <nav aria-label="Main">{items}</nav>
      <details className="menu" ref={menu}>
        <summary>Menu</summary>
        <nav aria-label="Menu">{items}</nav>
      </details>
      <a className="button" href="/check">
        Start a claim review
      </a>
    </header>
  );
}
