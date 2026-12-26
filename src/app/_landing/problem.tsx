import { Note, SectionMark } from './notes';

/** IRDAI's report on its own site, opened where its English half has the table, and the government's answer to Lok Sabha question 1203. */
const sources = {
  cuts: 'https://irdai.gov.in/documents/37343/366637/%E0%A4%86%E0%A4%88%E0%A4%86%E0%A4%B0%E0%A4%A1%E0%A5%80%E0%A4%8F%E0%A4%86%E0%A4%88+%E0%A4%B5%E0%A4%BE%E0%A4%B0%E0%A5%8D%E0%A4%B7%E0%A4%BF%E0%A4%95+%E0%A4%B0%E0%A4%BF%E0%A4%AA%E0%A5%8B%E0%A4%B0%E0%A5%8D%E0%A4%9F+_+IRDAI+Annual+Report+2024-25.pdf/06f02832-66a3-6308-a16f-f46a6640fc93?version=1.0&t=1767160078418#page=275',
  complaints: 'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU1203_Z7OCVp.pdf',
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
          <a href={sources.cuts}>IRDAI Annual Report, page 43, Table I.29 (PDF)</a>
        </p>
      </div>
      <div className="problem-figure is-second">
        <p className="problem-number">1,17,979</p>
        <p>
          complaints about health insurance alone reached the regulator’s portal in{' '}
          <span className="year">2025-26</span>.{' '}
          <a href={sources.complaints}>Ministry of Finance, Lok Sabha answer 1203 (PDF)</a>
        </p>
      </div>
    </section>
  );
}
