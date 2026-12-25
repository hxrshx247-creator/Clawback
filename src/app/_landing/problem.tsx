import { Note, SectionMark } from './notes';

/** IRDAI's own report, in the copy the Life Insurance Council keeps, and the government's summary of it. */
const sources = {
  cuts: 'https://lifeinscouncil.org/component/IRDAI%20Annual%20Report%202024-25.pdf',
  complaints: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2245575&reg=3&lang=1',
};

/** A hundred marks, with the share that was disallowed filled in. */
function Share() {
  return (
    <svg className="share" viewBox="0 0 1000 44" preserveAspectRatio="none" aria-hidden="true">
      <rect className="share-cut" width="140" height="44" />
      {Array.from({ length: 101 }, (_, mark) => (
        <line key={mark} x1={mark * 10} x2={mark * 10} y1={mark % 10 === 0 ? 0 : 24} y2="44" />
      ))}
    </svg>
  );
}

/** One claim's contradiction, told with the two papers that disagree, then how common cuts are. */
export function Problem() {
  return (
    <section className="problem" aria-labelledby="title-problem">
      <SectionMark number="01" name="The problem" />
      <h2 id="title-problem">
        The letter tells you <em>how much</em> was cut. Not whether the cut is <em>right.</em>
      </h2>
      <div className="fragments">
        <blockquote className="fragment is-letter" data-tilt>
          <p className="note">The insurer’s letter, line 3</p>
          <p>Medicines, implants and tests: room rent ratio 62.5% applied.</p>
        </blockquote>
        <blockquote className="fragment is-policy" data-tilt>
          <p className="note">The policy, page 2, clause 4.3</p>
          <p>
            The proportion does not apply to medicines, implants or diagnostic tests, which are{' '}
            <mark>payable in full.</mark>
          </p>
        </blockquote>
      </div>
      <Note className="fragments-note">
        One made-up claim. Two papers. They disagree by ₹30,000, and the letter does not say so.
      </Note>
      <div className="problem-figure">
        <p className="problem-number">14%</p>
        <Share />
        <p>
          of the money claimed on health policies, <span className="figure">₹18,521 crore</span>,
          was disallowed in <span className="year">2024-25</span>.{' '}
          <a href={sources.cuts}>IRDAI Annual Report, Table I.29 (PDF)</a>
        </p>
      </div>
      <div className="problem-figure is-second">
        <p className="problem-number">1,37,361</p>
        <p>
          complaints were made about general and health insurance in{' '}
          <span className="year">2024-25</span>.{' '}
          <a href={sources.complaints}>Government of India, Press Information Bureau</a>
        </p>
      </div>
    </section>
  );
}
