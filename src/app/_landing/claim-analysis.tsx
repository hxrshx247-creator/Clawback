'use client';

import { useState } from 'react';
import { Note, SectionMark } from './notes';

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

/** The figure is the chart: its width is the whole deduction, and its foot dissolves into print. */
function Figure({ chosen }: { chosen: CutId | null }) {
  return (
    <svg className="giant" viewBox={`0 0 ${wide} 320`} role="img" aria-label="₹87,000">
      <defs>
        <clipPath id="giant-text">
          {/* The comma closes up, because in this face it takes as much room as a digit. */}
          <text x="0" y="262" dx="0 0 0 -59 -52">
            ₹87,000
          </text>
        </clipPath>
      </defs>
      <g clipPath="url(#giant-text)">
        {spans.map(({ id, x, width, questionable }) => (
          <rect
            key={id}
            x={x}
            width={width}
            height="320"
            className={`${questionable ? 'part-questionable' : 'part-valid'}${chosen && chosen !== id ? ' is-dim' : ''}`}
          />
        ))}
        {Array.from({ length: 12 }, (_, row) => (
          <line
            key={row}
            x1={(row % 2) * 6}
            x2={wide}
            y1={184 + row * 11}
            y2={184 + row * 11}
            strokeDasharray="0 12"
            strokeWidth={0.8 + row * 0.85}
          />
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
        <SectionMark number="02" name="A claim, checked" />
        <h2 id="title-sample">
          Most of the cut holds up. <em>One line does not.</em>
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
      <div className="sample-notes">
        <Note>One mark on the ruler is ₹1,000. Choose a part to see its working.</Note>
        <Note>
          62.5% is the policy’s daily room limit, ₹5,000, divided by the real rate, ₹8,000.
        </Note>
      </div>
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
                {why} <span className="note">{clause}</span>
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
