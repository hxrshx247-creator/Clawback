import type { ReactNode } from 'react';

/** The number and name that open a section, so a visitor always knows how far along they are. */
export function SectionMark({ number, name }: { number: string; name: string }) {
  return (
    <p className="mark">
      <span className="mark-number" aria-hidden="true">
        {number}
      </span>
      <span className="note">{name}</span>
    </p>
  );
}

/** A remark in the margin. It says how to read what it stands beside, never decoration. */
export function Note({ className = '', children }: { className?: string; children: ReactNode }) {
  return <p className={`note has-line ${className}`}>{children}</p>;
}
