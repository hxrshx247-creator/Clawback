'use client';

import { useState } from 'react';

/** The first demo claim. A browser test compares these amounts with the result of the real check. */
const cuts = [
  {
    id: 'room',
    name: 'Room rent above the policy limit',
    short: 'Room',
    amount: 12_000,
    questionable: false,
    working: [
      ['Billed: 4 days at ₹8,000', '₹32,000'],
      ['Policy pays: 4 days at ₹5,000', '₹20,000'],
      ['Difference', '₹12,000'],
    ],
    why: 'The policy pays up to ₹5,000 a day, so this cut is right.',
    clause: 'Clause 4.1',
  },
  {
    id: 'linked',
    name: 'Proportionate cut on surgeon, nursing and theatre',
    short: 'Surgeon, nursing, theatre',
    amount: 45_000,
    questionable: false,
    working: [
      ['Ratio: ₹5,000 ÷ ₹8,000', '62.5%'],
      ['Policy pays: ₹1,20,000 × 62.5%', '₹75,000'],
      ['Difference', '₹45,000'],
    ],
    why: 'The policy lets these charges follow the room rent, and the ratio is right.',
    clause: 'Clause 4.2',
  },
  {
    id: 'exempt',
    name: 'Proportionate cut on medicines, implants and tests',
    short: 'Medicines, implants, tests',
    amount: 30_000,
    questionable: true,
    working: [
      ['Insurer paid: ₹80,000 × 62.5%', '₹50,000'],
      ['Policy pays: in full', '₹80,000'],
      ['Difference', '₹30,000'],
    ],
    why: 'The same ratio was used on charges that the policy says are payable in full.',
    clause: 'Clause 4.3',
  },
] as const;

type CutId = (typeof cuts)[number]['id'];

const wide = 1440;
const total = 87_000;
const spans = cuts.map((cut, index) => {
  const before = cuts.slice(0, index).reduce((sum, { amount }) => sum + amount, 0);
  return { ...cut, x: (before / total) * wide, width: (cut.amount / total) * wide };
});
const verdict = (questionable: boolean) => (questionable ? '! Questionable' : '✓ Valid');

/** Rows of print dots inside the figure. The figure is the chart: its width is the whole deduction. */
function Figure({ chosen }: { chosen: CutId | null }) {
  return (
    <svg className="giant" viewBox={`0 0 ${wide} 400`} role="img" aria-label="₹87,000">
      <defs>
        <clipPath id="giant-text">
          <text x="4" y="352" textLength={wide - 12} lengthAdjust="spacingAndGlyphs">
            ₹87,000
          </text>
        </clipPath>
        {spans.map(({ id, x, width }) => (
          <clipPath key={id} id={`giant-${id}`}>
            <rect x={x} width={width} height="400" />
          </clipPath>
        ))}
      </defs>
      <g clipPath="url(#giant-text)">
        {spans.map(({ id, questionable }) => (
          <g
            key={id}
            clipPath={`url(#giant-${id})`}
            className={`${questionable ? 'dots-questionable' : 'dots-valid'}${chosen && chosen !== id ? ' is-dim' : ''}`}
          >
            {Array.from({ length: 41 }, (_, row) => (
              <line
                key={row}
                x1={(row % 2) * 5.5}
                x2={wide}
                y1={row * 9.6}
                y2={row * 9.6}
                strokeDasharray="0 11"
                strokeWidth={13.6 - row * 0.17}
              />
            ))}
          </g>
        ))}
      </g>
    </svg>
  );
}

/** One claim, cut by cut. Choosing a part of the bar opens the working behind it. */
export function ClaimAnalysis() {
  const [open, setOpen] = useState<CutId | null>('exempt');
  // Both colours are shown in full until the visitor picks a part.
  const [hasChosen, setChosen] = useState(false);
  const choose = (id: CutId) => {
    setOpen(open === id ? null : id);
    setChosen(true);
  };
  return (
    <section id="claim" className="sample" aria-labelledby="title-sample">
      <header>
        <h2 id="title-sample">
          ₹87,000 cut. <em>₹30,000 looks wrong.</em>
        </h2>
        <p>
          A fictional claim, checked the way yours would be. The figure is drawn to scale: green is
          the part that holds up, amber is the part worth questioning.
        </p>
      </header>
      <Figure chosen={hasChosen ? open : null} />
      <div className="cut-bar" role="group" aria-label="Choose a cut to see its working">
        {spans.map(({ id, short, questionable }) => (
          <button
            key={id}
            type="button"
            className={`cut-${id} ${questionable ? 'is-questionable' : 'is-valid'}`}
            aria-pressed={open === id}
            onClick={() => {
              choose(id);
            }}
          >
            <span>{short}</span>
          </button>
        ))}
      </div>
      <dl>
        <div className="is-total">
          <dt>Total deducted</dt>
          <dd>₹87,000</dd>
        </div>
        <div className="is-valid">
          <dt>✓ Valid</dt>
          <dd>₹57,000</dd>
        </div>
        <div className="is-questionable">
          <dt>! Questionable</dt>
          <dd>₹30,000</dd>
        </div>
      </dl>
      <div className="cuts">
        {cuts.map(({ id, name, amount, questionable, working, why, clause }) => (
          <details key={id} open={open === id}>
            <summary
              onClick={(event) => {
                event.preventDefault();
                choose(id);
              }}
            >
              <span>{name}</span>
              <strong className={questionable ? 'is-questionable' : 'is-valid'}>
                {verdict(questionable)}
              </strong>
              <span className="amount">₹{amount.toLocaleString('en-IN')}</span>
            </summary>
            <div className="cut-body">
              <p>
                {why} <span className="meta">{clause}</span>
              </p>
              <ul>
                {working.map(([label, value]) => (
                  <li key={label}>
                    <span>{label}</span> <span>{value}</span>
                  </li>
                ))}
              </ul>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
