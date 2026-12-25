import type { Metadata } from 'next';
import { listPacks } from '@/packs';
import { formatDate, type RuleVersion } from '@/schemas';
import { SampleClaim } from './_landing/sample-claim';
import './_landing/landing.css';

export const metadata: Metadata = { title: 'Clawback, an independent check on your claim' };

const steps: [string, string][] = [
  [
    'Upload three documents',
    'Your policy, the itemised hospital bill and the insurer’s settlement or rejection letter.',
  ],
  [
    'AI reads them',
    'It pulls out bill items, policy limits, clauses and the reasons given for each cut. You confirm every fact.',
  ],
  [
    'Fixed code checks the math',
    'Every deduction is recalculated and marked valid, questionable or needs proof.',
  ],
  [
    'You approve the dispute',
    'If a cut looks wrong, you get a letter with exact figures. You review it and send it.',
  ],
];

const jobs: [string, string][] = [
  ['AI reads documents', 'It extracts figures and clauses. It does not decide what you are owed.'],
  [
    'Fixed code calculates',
    'The same inputs always give the same result, and each step can be traced.',
  ],
  ['Humans verify and approve', 'People approve rules, and nothing is sent without your review.'],
];

function ruleVersion(id: string): Exclude<RuleVersion, { sourceType: 'policy-wording' }> {
  const version = listPacks()
    .flatMap(({ rules }) => rules)
    .find((rule) => rule.id === id)?.versions[0];
  if (!version || version.sourceType === 'policy-wording') throw new Error(`No rule ${id}`);
  return version;
}

export default function HomePage() {
  const rule = ruleVersion('IN-NON-DISCLOSURE-01');
  const ended = ruleVersion('IN-RATIO-CIRCULAR-01');
  const passport: [string, string][] = [
    ['Country', 'India'],
    // A long reference may only wrap after a slash.
    ['Rule source', rule.citation.replaceAll('/', '/\u200b')],
    ['Effective', formatDate(rule.startDate)],
    ['Expires', rule.endDate ? formatDate(rule.endDate) : 'No end date set'],
    ['Verified by', `${rule.verification.by}, ${formatDate(rule.verification.checkedOn)}`],
    [
      'Approved by',
      rule.approval ? `${rule.approval.by}, ${formatDate(rule.approval.on)}` : 'Not approved',
    ],
  ];

  return (
    <div className="landing">
      <header className="masthead">
        <a className="wordmark" href="/">
          Clawback
        </a>
        <nav aria-label="Main">
          <a href="#how">How it works</a>
          <a href="#why">Why Clawback</a>
          <a href="#passport">Rule Passport</a>
          <a className="button" href="/check">
            Start a claim review
          </a>
        </nav>
      </header>

      <main>
        <section className="hero">
          <div>
            <h1>
              <span>Your insurer made the cut.</span> <span>We check the math.</span>
            </h1>
            <p className="standfirst">
              An independent second check on your health insurance settlement, line by line, against
              your policy and the rules.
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
          <div className="audit">
            <div className="audit-card">
              <h2>Claim audit, sample</h2>
              <dl>
                <div>
                  <dt>Hospital bill</dt>
                  <dd>₹2,32,000</dd>
                </div>
                <div>
                  <dt>Insurer paid</dt>
                  <dd>₹1,45,000</dd>
                </div>
                <div className="is-valid">
                  <dt>✓ Valid deductions</dt>
                  <dd>₹57,000</dd>
                </div>
                <div className="is-questionable">
                  <dt>! Questionable deductions</dt>
                  <dd>₹30,000</dd>
                </div>
              </dl>
              <p className="aside">Worth a second look before you accept.</p>
            </div>
          </div>
        </section>
        <div className="wave" aria-hidden="true" />

        <section id="how" className="how" aria-labelledby="title-how">
          <h2 id="title-how">From three documents to one clear answer</h2>
          <ol>
            {steps.map(([title, detail], index) => (
              <li key={title}>
                <span aria-hidden="true">{index + 1}</span>
                <h3>{title}</h3>
                <p>{detail}</p>
              </li>
            ))}
          </ol>
        </section>

        <SampleClaim />

        <section id="passport" className="passports" aria-labelledby="title-passport">
          <div>
            <h2 id="title-passport">Rule Passport</h2>
            <p className="standfirst">
              Each rule carries its source, its dates and who approved it. An outdated rule is
              retired, never silently overwritten.
            </p>
            <a href="/rules">See every rule and its history</a>
          </div>
          <div>
            <article>
              <h3>
                {rule.title} <span className="is-valid">✓ Current</span>
              </h3>
              <dl>
                {passport.map(([name, value]) => (
                  <div key={name}>
                    <dt>{name}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </article>
            <article className="is-ended">
              <h3>
                {ended.title} <span>✗ Superseded</span>
              </h3>
              <p>
                In force from {formatDate(ended.startDate)}
                {ended.endDate && ` until ${formatDate(ended.endDate)}`}. Replaced by the 2024
                Master Circular. It is kept in the history and never changes a result.
              </p>
            </article>
          </div>
        </section>

        <section id="why" className="why" aria-labelledby="title-why">
          <h2 id="title-why">Three jobs, kept apart</h2>
          <div className="jobs">
            {jobs.map(([title, detail]) => (
              <div key={title}>
                <h3>{title}</h3>
                <p>{detail}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <div className="closing">
        <section aria-labelledby="title-closing">
          <h2 id="title-closing">Question the deduction with evidence.</h2>
          <p className="standfirst">Bring your policy, bill and settlement letter.</p>
          <a className="button" href="/check">
            Check your claim
          </a>
        </section>
        <footer>
          <p className="wordmark">Clawback</p>
          <p>
            Independent claim verification. Not an insurer, and not legal or medical advice. It does
            not guarantee payment.
          </p>
          <p>Prototype. Fictional claims only.</p>
        </footer>
      </div>
    </div>
  );
}
