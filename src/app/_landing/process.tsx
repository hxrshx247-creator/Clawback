import type { ReactNode } from 'react';
import { Note, SectionMark } from './notes';

const sheet = (x: number, y: number, key?: string) => (
  <path key={key} className="ink-paper" d={`M${x} ${y}h92l22 22v124h-114z`} />
);

const lines = (x: number, from: number, count: number, width = 70) => (
  <path
    className="ink-soft"
    d={Array.from(
      { length: count },
      (_, row) => `M${x} ${from + row * 14}h${width - (row % 3) * 14}`,
    ).join('')}
  />
);

const steps: { by: string; title: string; detail: string; art: ReactNode }[] = [
  {
    by: 'You',
    title: 'Three papers go in',
    detail: 'Your policy, the itemised hospital bill and the insurer’s letter.',
    art: (
      <>
        {sheet(78, 12)}
        {sheet(52, 34)}
        {sheet(26, 56)}
        {lines(44, 98, 6)}
      </>
    ),
  },
  {
    by: 'AI reads, you confirm',
    title: 'The facts come out',
    detail:
      'The AI finds figures and clauses, each with the words it came from. Nothing counts until you agree.',
    art: (
      <>
        {sheet(48, 30)}
        {lines(66, 72, 7)}
        <path className="ink-mark" d="M60 94h78v18h-78zM60 136h60v18h-60z" />
        <path className="ink-line" d="M138 103h42M120 145h60M180 97v12M180 139v12" />
      </>
    ),
  },
  {
    by: 'Fixed code',
    title: 'Fixed code redoes the math',
    detail: 'No AI here. The same facts always give the same answer, with every step shown.',
    art: (
      <>
        <path className="ink-grid" d={gridPath()} />
        <path className="ink-paper" d="M36 62h90v24h-90zM36 98h126v24h-126zM36 134h64v24h-64z" />
        <path className="ink-valid" d="M36 62h90v24h-90zM36 98h78v24h-78z" />
        <path className="ink-mark" d="M114 98h48v24h-48z" />
      </>
    ),
  },
  {
    by: 'You',
    title: 'You decide what is sent',
    detail:
      'If a cut looks wrong, code fills in approved letter wording. You read it, change it and send it.',
    art: (
      <>
        {sheet(48, 24)}
        {lines(66, 66, 5)}
        <path className="ink-line" d="M66 150c10-22 18-22 16-4s12 4 18-6 8 12 24 2" />
        <circle className="ink-stamp" cx="156" cy="152" r="27" />
        <path className="ink-stamp" d="M145 152l8 8 15-17" />
      </>
    ),
  },
];

function gridPath() {
  const across = Array.from({ length: 13 }, (_, i) => `M18 ${22 + i * 14}h168`);
  const down = Array.from({ length: 13 }, (_, i) => `M${18 + i * 14} 22v168`);
  return [...across, ...down].join('');
}

/** Four steps with who does each, then the line between what the AI does and what fixed code does. */
export function Process() {
  return (
    <section id="how" className="process" aria-labelledby="title-how">
      <SectionMark number="04" name="How it works" />
      <h2 id="title-how">
        The AI reads. <em>It never decides.</em>
      </h2>
      <ol>
        {steps.map(({ by, title, detail, art }) => (
          <li key={title}>
            <svg viewBox="0 0 210 210" aria-hidden="true">
              {art}
            </svg>
            <p className="note">{by}</p>
            <h3>{title}</h3>
            <p>{detail}</p>
          </li>
        ))}
      </ol>
      <div className="ledger">
        <section className="ledger-ai" aria-labelledby="title-ai">
          <p className="note">Can be wrong, so you check it</p>
          <h3 id="title-ai">Reading is the AI’s job</h3>
          <blockquote>
            Room rent ratio <mark>62.5%</mark> applied
          </blockquote>
          <p>
            It points at words and figures. Code throws a reading away if those words are not on
            that page.
          </p>
        </section>
        <section className="ledger-code" aria-labelledby="title-code">
          <p className="note">Same facts, same answer, every time</p>
          <h3 id="title-code">The math is fixed code’s job</h3>
          <dl>
            <div>
              <dt>Payable in full</dt>
              <dd>₹80,000</dd>
            </div>
            <div>
              <dt>Insurer paid</dt>
              <dd>− ₹50,000</dd>
            </div>
            <div>
              <dt>To question</dt>
              <dd>₹30,000</dd>
            </div>
          </dl>
          <p>It uses only the facts you confirmed and rules a named person approved.</p>
        </section>
        <Note>If two passages disagree, nobody guesses. You are asked.</Note>
      </div>
    </section>
  );
}
