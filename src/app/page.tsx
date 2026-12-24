import type { Metadata } from 'next';
import { listPacks } from '@/packs';
import { formatDate, type RuleVersion } from '@/schemas';
import { SampleClaim } from './_landing/sample-claim';
import './_landing/landing.css';

export const metadata: Metadata = { title: 'Clawback, an independent check on your claim' };

const steps: [string, string][] = [
  [
    'Upload',
    'Your policy, the itemised hospital bill and the insurer’s settlement or rejection letter.',
  ],
  [
    'AI reads',
    'It pulls out bill items, policy limits, clauses and the reason given for each cut.',
  ],
  [
    'You confirm',
    'Every fact sits beside the words it came from. Fix anything misread before the check runs.',
  ],
  [
    'Fixed code checks',
    'Each deduction is recalculated, then marked valid, questionable or needs proof.',
  ],
  [
    'You approve',
    'If a cut looks wrong, you get a letter with exact figures. You review it and send it yourself.',
  ],
];

const jobs: { title: string; does: string; never: string }[] = [
  {
    title: 'AI reads documents',
    does: 'It extracts figures and clauses, and shows the words each one came from.',
    never: 'It never decides what you are owed.',
  },
  {
    title: 'Fixed code calculates',
    does: 'The same inputs always give the same result, and each step can be traced.',
    never: 'It never guesses a missing fact.',
  },
  {
    title: 'Humans approve',
    does: 'People approve every rule. You approve every fact and every letter.',
    never: 'Nothing is sent without you.',
  },
];

const billLines: [string, string][] = [
  ['Room, 4 days', '₹32,000'],
  ['Surgeon, nursing, theatre', '₹1,20,000'],
  ['Medicines, implants, tests', '₹80,000'],
];

function ruleVersion(id: string): Exclude<RuleVersion, { sourceType: 'policy-wording' }> {
  const version = listPacks()
    .flatMap(({ rules }) => rules)
    .find((rule) => rule.id === id)?.versions[0];
  if (!version || version.sourceType === 'policy-wording') throw new Error(`No rule ${id}`);
  return version;
}

const shownRule = 'IN-NON-DISCLOSURE-01';
const endedRule = 'IN-RATIO-CIRCULAR-01';

export default function HomePage() {
  const rule = ruleVersion(shownRule);
  const ended = ruleVersion(endedRule);
  const passport: [string, string][] = [
    ['Country', 'India'],
    ['Source', rule.citation],
    ['In force from', formatDate(rule.startDate)],
    ['Ends', rule.endDate ? formatDate(rule.endDate) : 'No end date'],
    ['Verified', formatDate(rule.verification.checkedOn)],
    ['Approved', rule.approval ? formatDate(rule.approval.on) : 'Not approved'],
  ];

  return (
    <div className="landing">
      <header className="masthead">
        <a className="wordmark" href="/">
          Clawback
        </a>
        <nav aria-label="Main">
          <a className="section-link" href="#how">
            How it works
          </a>
          <a className="section-link" href="#why">
            Why Clawback
          </a>
          <a href="/rules">Rules</a>
          <a className="button" href="/check">
            Start a claim review
          </a>
        </nav>
      </header>

      <main>
        <section className="hero">
          <div className="contour" aria-hidden="true" />
          <h1>
            <span>Your insurer made the cut.</span> <span>We check the math.</span>
          </h1>
          <div className="hero-body">
            <div className="hero-words">
              <div>
                <p className="standfirst">
                  An independent second check on your health insurance settlement, line by line,
                  against your policy and the rules.
                </p>
                <div className="actions">
                  <a className="button" href="/check">
                    Check your claim
                  </a>
                  <a className="button quiet" href="#how">
                    See how it works
                  </a>
                </div>
              </div>
              <p className="caption">
                The policy supports ₹57,000 of this cut. The other ₹30,000 appears to go beyond it,
                so that is the only part worth disputing.
              </p>
            </div>
            <div
              className="cut-bill"
              role="group"
              aria-label="A sample claim: billed, paid and cut"
            >
              <div className="sheet-top">
                <div className="sheet-head">
                  <p className="sheet-title">Hospital bill</p>
                  <p>Fictional claim</p>
                </div>
                <dl>
                  {billLines.map(([name, amount]) => (
                    <div className="dotted" key={name}>
                      <dt>{name}</dt>
                      <dd>{amount}</dd>
                    </div>
                  ))}
                  <div className="sum">
                    <dt>Total billed</dt>
                    <dd>₹2,32,000</dd>
                  </div>
                  <div className="sum">
                    <dt>Insurer paid</dt>
                    <dd>₹1,45,000</dd>
                  </div>
                </dl>
              </div>
              <div className="sheet-cut">
                <dl>
                  <div className="cut-total">
                    <dt className="sheet-title">The cut</dt>
                    <dd>₹87,000</dd>
                  </div>
                  <div className="cut-valid">
                    <dt>✓ Valid</dt>
                    <dd>₹57,000</dd>
                  </div>
                  <div className="cut-questionable">
                    <dt>! Questionable</dt>
                    <dd>₹30,000</dd>
                  </div>
                </dl>
                <p className="aside">Worth a second look before you accept.</p>
              </div>
            </div>
          </div>
        </section>
        <img className="ribbon" src="/art/ribbon.svg" alt="" width="1440" height="190" />

        <section id="how" className="how" aria-labelledby="title-how">
          <div>
            <h2 id="title-how">From three documents to one clear answer</h2>
            <div
              className="papers"
              role="img"
              aria-label="Three documents: a policy, a hospital bill and an insurer’s letter, each with one line marked"
            >
              <div className="paper">
                <b>Policy</b>
                <span>4.1 Room rent is payable up to Rs. 5,000.00 per day.</span>
                <mark>4.3 … medicines and consumables, implants … payable in full.</mark>
              </div>
              <div className="paper">
                <b>Hospital bill</b>
                <span>Room rent, 4 days at Rs. 8,000.00 per day</span>
                <mark>Medicines and consumables 30,000.00</mark>
              </div>
              <div className="paper">
                <b>Insurer’s letter</b>
                <span>Total deducted: Rs. 87,000.00</span>
                <mark>Room rent ratio 62.5% applied, clause 4.2</mark>
              </div>
            </div>
          </div>
          <ol>
            {steps.map(([title, detail], index) => (
              <li key={title}>
                <span className="step-number" aria-hidden="true">
                  {index + 1}
                </span>
                <div>
                  <h3>{title}</h3>
                  <p>{detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <SampleClaim />

        <section id="passport" className="passports" aria-labelledby="title-passport">
          <div className="rosette" aria-hidden="true" />
          <div className="passports-body">
            <div>
              <h2 id="title-passport">Rule Passport</h2>
              <p className="standfirst">
                Each rule carries its source, its dates and who approved it. An outdated rule is
                retired, never silently overwritten.
              </p>
              <a className="on-dark" href="/rules">
                See every rule and its history
              </a>
            </div>
            <div>
              <article className="passport-card">
                <p className="passport-line">
                  <span>{shownRule}, version 1</span>
                  <strong>✓ In force</strong>
                </p>
                <h3>{rule.title}</h3>
                <dl>
                  {passport.map(([name, value]) => (
                    <div key={name}>
                      <dt>{name}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              </article>
              <article className="passport-card is-ended">
                <p className="passport-line">
                  <span>{endedRule}, version 1</span>
                  <strong>✗ Superseded</strong>
                </p>
                <h3>{ended.title}</h3>
                <p>
                  Replaced by the 2024 Master Circular. Kept as background, and never used to change
                  a result.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section id="why" className="why" aria-labelledby="title-why">
          <h2 id="title-why">Three jobs, kept apart</h2>
          <div className="jobs">
            {jobs.map(({ title, does, never }) => (
              <div key={title}>
                <h3>{title}</h3>
                <p>{does}</p>
                <p className="aside">{never}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="closing" aria-labelledby="title-closing">
          <h2 id="title-closing">Question the deduction with evidence.</h2>
          <div>
            <a className="button on-forest" href="/check">
              Check your claim
            </a>
            <p className="standfirst">Bring your policy, bill and settlement letter.</p>
          </div>
        </section>
      </main>

      <footer className="colophon">
        <p className="giant" aria-hidden="true">
          Clawback
        </p>
        <div>
          <p>
            Clawback gives information, not legal or medical advice, and does not guarantee payment.
            It is not an insurer.
          </p>
          <p>Prototype. Fictional claims only.</p>
        </div>
      </footer>
    </div>
  );
}
