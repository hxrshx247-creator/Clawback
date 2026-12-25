import { Note } from './notes';

const rows = [
  {
    item: 'Room, 4 days',
    billed: '32,000',
    paid: '20,000',
    note: '✓ Clause 4.1 allows this',
    ok: true,
  },
  {
    item: 'Surgeon, nursing, theatre',
    billed: '1,20,000',
    paid: '75,000',
    note: '✓ Clause 4.2 allows this',
    ok: true,
  },
  {
    item: 'Medicines, implants, tests',
    billed: '80,000',
    paid: '50,000',
    note: '! Clause 4.3 says paid in full',
    ok: false,
  },
];

/** The cover: the last word of the first sentence is cut in two, and the letter that did it lies below. */
export function Hero() {
  return (
    <section className="cover">
      <div className="cover-land" aria-hidden="true" />
      <h1>
        <span className="cover-line">
          <span>Your insurer</span>
        </span>{' '}
        <span className="cover-line is-offset">
          <span>
            made the{' '}
            <span className="sliced">
              <span>cut.</span>
              <span aria-hidden="true">cut.</span>
            </span>
          </span>
        </span>{' '}
        <em className="cover-line">
          <span>We check the math.</span>
        </em>
      </h1>

      <div className="cover-foot">
        <p className="cover-text">
          An independent second check on your health insurance settlement, line by line, against
          your policy and the rules.
        </p>
        <div className="actions">
          <a className="button" href="/check">
            Check your claim
          </a>
          <a className="text-link" href="#claim">
            See a claim taken apart
          </a>
        </div>
      </div>

      <figure className="letter-proof">
        <div className="letter-page" data-tilt>
          <p className="note letter-top">
            <span>Claim settlement letter</span>
            <span>7 September 2026</span>
          </p>
          <p className="letter-from">Tarangini Health Insurance</p>
          <table>
            <thead>
              <tr>
                <th scope="col">Item</th>
                <th scope="col">Billed</th>
                <th scope="col">Paid</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ item, billed, paid, note, ok }) => (
                <tr key={item} className={ok ? 'is-valid' : 'is-questionable'}>
                  <th scope="row">
                    {item}
                    <span className="letter-note">{note}</span>
                  </th>
                  <td>{billed}</td>
                  <td>{paid}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <span className="scan" aria-hidden="true" />
        </div>
        <figcaption>
          <Note>Line 3 is the one we question: ₹30,000.</Note>
          <p className="note">Fictional insurer, fictional claim</p>
        </figcaption>
      </figure>
    </section>
  );
}
