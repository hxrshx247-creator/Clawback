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
            {/* The lower half is drawn by the style sheet, so the word is in the page only once. */}
            <span className="sliced" data-word="cut.">
              <span>cut.</span>
            </span>
          </span>
        </span>{' '}
        <em className="cover-line">
          <span>We check the math.</span>
        </em>
      </h1>

      <div className="cover-foot">
        <p className="cover-text">
          <strong>Upload three PDFs, see which cuts to question.</strong> An independent check of
          the insurer’s letter against your policy and hospital bill, line by line.
        </p>
        <div className="actions">
          <a className="button" href="/check">
            Check your claim
          </a>
          <p className="cover-limit">
            <strong>Fictional claims only.</strong> This is a prototype. Please do not upload real
            medical papers.
          </p>
        </div>
        <a className="text-link" href="#claim">
          See a claim taken apart
        </a>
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
        </figcaption>
      </figure>
    </section>
  );
}
