/** One claim's contradiction, told with the two papers that disagree. */
export function Problem() {
  return (
    <section className="problem" aria-labelledby="title-problem">
      <h2 id="title-problem">
        The letter tells you <em>how much</em> was cut. Not whether the cut is <em>right.</em>
      </h2>
      {/* The hatching marks what was taken away, as it would on a drawing. */}
      <figure className="problem-figure">
        <svg viewBox="0 0 1240 430" role="img" aria-label="37.5%">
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
          <text
            x="-14"
            y="405"
            textLength="1250"
            lengthAdjust="spacingAndGlyphs"
            fill="url(#hatch)"
          >
            37.5%
          </text>
        </svg>
        <figcaption>
          of a ₹2,32,000 hospital bill, taken off in one letter. That is ₹87,000 for the family to
          find.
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
        <p className="fragment-note">Same claim. Two papers. They disagree by ₹30,000.</p>
      </div>
    </section>
  );
}
