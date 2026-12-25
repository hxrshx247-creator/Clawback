const sources = {
  cuts: 'https://business-standard.com/industry/news/health-insurers-disallowed-claims-worth-rs-15100-cr-during-fy24-irdai-124123000562_1.html',
  complaints:
    'https://www.angelone.in/news/personal-finance/irdai-data-reveals-41-spike-in-health-insurance-grievances-over-claim-settlements-in-fy25',
};

/** How common cuts are, then one claim's contradiction, told with the two papers that disagree. */
export function Problem() {
  return (
    <section className="problem" aria-labelledby="title-problem">
      <h2 id="title-problem">
        The letter tells you <em>how much</em> was cut. Not whether the cut is <em>right.</em>
      </h2>
      {/* The hatching marks what was taken away, as it would on a drawing. */}
      <figure className="problem-figure">
        <svg viewBox="0 0 1240 430" role="img" aria-label="12.9%">
          <defs>
            <pattern
              id="hatch"
              width="9"
              height="9"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(38)"
            >
              <path d="M0 0H9M0 0V9" stroke="#d6a34a" strokeWidth="3.4" />
            </pattern>
          </defs>
          <text x="12" y="405" textLength="1220" lengthAdjust="spacingAndGlyphs" fill="url(#hatch)">
            12.9%
          </text>
        </svg>
        <figcaption>
          of health claims, about ₹15,100 crore, was disallowed by insurers in India in 2023-24.{' '}
          <a href={sources.cuts}>IRDAI figures, reported by Business Standard</a>
        </figcaption>
      </figure>
      <div className="fragments">
        <blockquote className="fragment is-letter">
          <p className="meta">The insurer’s letter, line 3</p>
          <p>Medicines, implants and tests: room rent ratio 62.5% applied.</p>
        </blockquote>
        <blockquote className="fragment is-policy">
          <p className="meta">The policy, clause 4.3</p>
          <p>
            The proportion does not apply to medicines, implants or diagnostic tests, which are{' '}
            <mark>payable in full.</mark>
          </p>
        </blockquote>
        <p className="fragment-note">One made-up claim. Two papers. They disagree by ₹30,000.</p>
      </div>
      <p className="problem-more">
        People made <strong>1,37,361</strong> health insurance complaints in 2024-25, up 41% in a
        year. <a href={sources.complaints}>IRDAI figures, reported by Angel One</a>
      </p>
    </section>
  );
}
