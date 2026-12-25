import { Note, SectionMark } from './notes';

const sources = {
  cuts: 'https://business-standard.com/industry/news/health-insurers-disallowed-claims-worth-rs-15100-cr-during-fy24-irdai-124123000562_1.html',
  complaints:
    'https://www.angelone.in/news/personal-finance/irdai-data-reveals-41-spike-in-health-insurance-grievances-over-claim-settlements-in-fy25',
};

/** A hundred marks, with the share that was refused filled in. */
function Share() {
  return (
    <svg className="share" viewBox="0 0 1000 44" preserveAspectRatio="none" aria-hidden="true">
      <rect className="share-cut" width="129" height="44" />
      {Array.from({ length: 101 }, (_, mark) => (
        <line key={mark} x1={mark * 10} x2={mark * 10} y1={mark % 10 === 0 ? 0 : 24} y2="44" />
      ))}
    </svg>
  );
}

/** How common cuts are, then one claim's contradiction, told with the two papers that disagree. */
export function Problem() {
  return (
    <section className="problem" aria-labelledby="title-problem">
      <SectionMark number="01" name="The problem" />
      <h2 id="title-problem">
        The letter tells you <em>how much</em> was cut. Not whether the cut is <em>right.</em>
      </h2>
      <figure className="problem-figure">
        <p className="problem-number">
          12<span>.</span>9%
        </p>
        <Share />
        <figcaption>
          <Note>One mark is 1% of the money claimed</Note>
          <p>
            of the money claimed, about <span className="figure">₹15,100 crore</span>, was
            disallowed by health insurers in India in <span className="year">2023-24</span>.{' '}
            <a href={sources.cuts}>IRDAI figures, reported by Business Standard</a>
          </p>
        </figcaption>
      </figure>
      <p className="problem-more">
        People made <span className="figure">1,37,361</span> health insurance complaints in{' '}
        <span className="year">2024-25</span>, up <span className="figure">41%</span> in a year.{' '}
        <a href={sources.complaints}>IRDAI figures, reported by Angel One</a>
      </p>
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
        <Note>
          One made-up claim. Two papers. They disagree by ₹30,000, and the letter does not say so.
        </Note>
      </div>
    </section>
  );
}
