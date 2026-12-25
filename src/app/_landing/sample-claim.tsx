/** The first demo claim. A browser test compares these totals with the result of the real check. */
const totals: [string, string, string][] = [
  ['Total deducted', '₹87,000', ''],
  ['Valid', '₹57,000', 'is-valid'],
  ['Questionable', '₹30,000', 'is-questionable'],
];

const cuts = [
  {
    name: 'Room rent above the policy limit',
    amount: '₹12,000',
    questionable: false,
    why: 'The policy pays up to ₹5,000 a day. Four days come to ₹20,000, which is what the insurer paid.',
    clause: 'Sample policy, clause 4.1',
  },
  {
    name: 'Proportionate cut on surgeon, nursing and theatre',
    amount: '₹45,000',
    questionable: false,
    why: 'The policy lets the insurer reduce these charges in proportion to the room rent, and the ratio is right.',
    clause: 'Sample policy, clause 4.2',
  },
  {
    name: 'Proportionate cut on medicines, implants and tests',
    amount: '₹30,000',
    questionable: true,
    why: 'The room-rent ratio was applied to charges that the policy says are payable in full.',
    clause: 'Sample policy, clause 4.3',
  },
];

/** One claim, cut by cut. Each line opens to the reason it was marked. */
export function SampleClaim() {
  return (
    <section className="sample" aria-labelledby="title-sample">
      <h2 id="title-sample">Every rupee, accounted for</h2>
      <p>A fictional claim. Select a line to see why it was marked.</p>
      <dl>
        {totals.map(([name, amount, look]) => (
          <div key={name} className={look}>
            <dt>{name}</dt>
            <dd>{amount}</dd>
          </div>
        ))}
      </dl>
      <div className="cuts">
        {cuts.map(({ name, amount, questionable, why, clause }) => (
          <details key={name} open={questionable}>
            <summary>
              <span>{name}</span>
              <strong className={questionable ? 'is-questionable' : 'is-valid'}>
                {questionable ? '! Questionable' : '✓ Valid'}
              </strong>
              <span className="amount">{amount}</span>
            </summary>
            <p>{why}</p>
            <p className="clause">{clause}</p>
          </details>
        ))}
      </div>
      <p>
        <strong className="rejected">Rejected claims</strong> get the same line-by-line check. If
        the insurer is right, we say so. If a document is missing, the line is marked “needs proof”.
      </p>
    </section>
  );
}
