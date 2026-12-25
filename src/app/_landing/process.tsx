import type { ReactNode } from 'react';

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

const steps: { title: string; detail: string; art: ReactNode }[] = [
  {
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
    title: 'The facts come out',
    detail:
      'Bill items, limits, clauses and reasons, each with the words it came from. You confirm them.',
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
    title: 'Fixed code redoes the math',
    detail: 'Every deduction is worked out again and marked valid, questionable or needs proof.',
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
    title: 'You decide what is sent',
    detail: 'If a cut looks wrong, you get a letter with exact figures to read, change and send.',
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

/** Four steps going down the page like a staircase, tied together by one line. */
export function Process() {
  return (
    <section id="how" className="process" aria-labelledby="title-how">
      <h2 id="title-how">
        Three papers in. <em>One clear answer out.</em>
      </h2>
      <svg className="thread" viewBox="0 0 1200 760" preserveAspectRatio="none" aria-hidden="true">
        <path
          pathLength="1"
          d="M-60 60C60 40 90 120 150 130S330 90 420 250s110 60 230 110 60 60 150 120 90 40 190 110 90 130 260 90"
        />
      </svg>
      <ol>
        {steps.map(({ title, detail, art }) => (
          <li key={title}>
            <svg viewBox="0 0 210 210" aria-hidden="true">
              {art}
            </svg>
            <h3>{title}</h3>
            <p>{detail}</p>
          </li>
        ))}
      </ol>
      <p className="process-note">
        Nothing is worked out from a fact you have not confirmed, and nothing is sent for you.
      </p>
    </section>
  );
}
