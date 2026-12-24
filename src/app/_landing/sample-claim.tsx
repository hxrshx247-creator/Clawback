'use client';

import { useState } from 'react';

type Country = 'india' | 'meridia';

interface Line {
  name: string;
  billed: number;
  paid: number;
  why: Record<Country, { questionable: boolean; title: string; quote: string; source: string }>;
}

const lawInMeridia = {
  questionable: true,
  title: 'The ratio went too far',
  quote: 'An invented rule: the ratio may reduce the room charge only, whatever the policy says.',
  source: 'Meridia Health Cover Act (fictional), section 9',
};
const roomLimit = {
  questionable: false,
  title: 'The room was over the limit',
  quote: '“Room rent is payable up to Rs. 5,000.00 per day.”',
  source: 'Policy, page 2, clause 4.1',
};

/** The first demo claim. The browser tests compare its totals with the result of the real check. */
const lines: Line[] = [
  {
    name: 'Room, 4 days',
    billed: 32_000,
    paid: 20_000,
    why: { india: roomLimit, meridia: roomLimit },
  },
  {
    name: 'Surgeon, nursing, theatre',
    billed: 120_000,
    paid: 75_000,
    why: {
      india: {
        questionable: false,
        title: 'The policy allows this cut',
        quote:
          '“… surgeon’s fees, nursing charges and operation theatre charges are payable in the proportion that the limit bears to the actual room rent.”',
        source: 'Policy, page 2, clause 4.2',
      },
      meridia: lawInMeridia,
    },
  },
  {
    name: 'Medicines, implants, tests',
    billed: 80_000,
    paid: 50_000,
    why: {
      india: {
        questionable: true,
        title: 'The ratio went too far',
        quote:
          '“The proportion in clause 4.2 does not apply to … medicines and consumables, implants and medical devices, or diagnostic tests, which are payable in full.”',
        source: 'Policy, page 2, clause 4.3',
      },
      meridia: lawInMeridia,
    },
  },
];

const countries: [Country, string][] = [
  ['india', 'India'],
  ['meridia', 'Meridia (made up)'],
];

/** One claim drawn to scale, under the rules of two countries. */
export function SampleClaim() {
  const [country, setCountry] = useState<Country>('india');
  const [picked, setPicked] = useState(2);
  const money = (amount: number) =>
    country === 'india'
      ? `₹${amount.toLocaleString('en-IN')}`
      : `Mc ${amount.toLocaleString('en-US')}`;
  const cutWhere = (questionable: boolean) =>
    lines
      .filter(({ why }) => why[country].questionable === questionable)
      .reduce((sum, { billed, paid }) => sum + billed - paid, 0);
  const line = lines[picked];
  const reason = line?.why[country];

  return (
    <section className="sample" aria-labelledby="title-sample">
      <div className="sample-head">
        <div>
          <h2 id="title-sample">Every rupee, accounted for</h2>
          <p className="standfirst">
            The same fictional claim, drawn to scale. Change the country and the answer changes with
            its rules.
          </p>
        </div>
        <div className="switch" role="group" aria-label="Country rules">
          {countries.map(([id, name]) => (
            <button
              key={id}
              type="button"
              aria-pressed={country === id}
              onClick={() => {
                setCountry(id);
              }}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      {/* The widths are in the style sheet: the security rules refuse styles written into a page. */}
      <div className={`scale scale-${country}`} aria-hidden="true">
        <span className="scale-paid" />
        <span className="scale-valid" />
        <span className="scale-questionable" />
      </div>
      <dl className="scale-key" aria-live="polite">
        <div>
          <dt>Paid</dt>
          <dd>{money(lines.reduce((sum, { paid }) => sum + paid, 0))}</dd>
        </div>
        <div className="is-valid">
          <dt>✓ Valid cuts</dt>
          <dd>{money(cutWhere(false))}</dd>
        </div>
        <div className="is-questionable">
          <dt>! Questionable cuts</dt>
          <dd>{money(cutWhere(true))}</dd>
        </div>
      </dl>
      <div className="sample-body">
        <div>
          <table>
            <thead>
              <tr>
                <th scope="col">Item</th>
                <th scope="col" className="wide">
                  Billed
                </th>
                <th scope="col" className="wide">
                  Paid
                </th>
                <th scope="col">Cut</th>
                <th scope="col">Result</th>
              </tr>
            </thead>
            <tbody>
              {lines.map(({ name, billed, paid, why }, index) => (
                <tr key={name}>
                  <th scope="row">
                    <button
                      type="button"
                      aria-pressed={index === picked}
                      onClick={() => {
                        setPicked(index);
                      }}
                    >
                      {name}
                    </button>
                  </th>
                  <td className="wide">{money(billed)}</td>
                  <td className="wide">{money(paid)}</td>
                  <td className="cut">{money(billed - paid)}</td>
                  <td>
                    <span
                      className={`verdict verdict-${why[country].questionable ? 'questionable' : 'valid'}`}
                    >
                      {why[country].questionable ? '! Questionable' : '✓ Valid'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="note">
            Select an item to see why. If the insurer is right, we say so. If a document is missing,
            the line is marked “? Needs proof”.
          </p>
        </div>
        {line && reason && (
          <aside aria-live="polite" aria-label="Why this result">
            <h3>{reason.title}</h3>
            <p className="aside">{reason.quote}</p>
            <p className="note">{reason.source}</p>
            <p>
              {reason.questionable
                ? `Payable ${money(line.billed)}, paid ${money(line.paid)}. The difference to question is ${money(line.billed - line.paid)}.`
                : `Payable ${money(line.paid)}, which is what the insurer paid. The cut stands.`}
            </p>
          </aside>
        )}
      </div>
    </section>
  );
}
