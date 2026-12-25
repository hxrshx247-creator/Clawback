import type { Metadata } from 'next';
import { ClaimAnalysis } from './_landing/claim-analysis';
import { Hero } from './_landing/hero';
import { Problem } from './_landing/problem';
import { Process } from './_landing/process';
import { RuleArchive } from './_landing/rule-archive';
import { ruleRecords } from './_landing/rule-records';
import { System } from './_landing/system';
import './_landing/landing.css';

export const metadata: Metadata = { title: 'Clawback, an independent check on your claim' };

const links = [
  ['#how', 'How it works'],
  ['#claim', 'A claim, checked'],
  ['#passport', 'Rule Passport'],
  ['#trust', 'Our promises'],
] as const;

const promises = [
  ['If the insurer is right,', 'we say so.', 'In the sample claim, ₹57,000 of the cuts hold up.'],
  ['If a paper is missing,', 'we ask for it.', 'The line is marked “needs proof”, never guessed.'],
  ['If a rule has expired,', 'it has no say.', 'It stays in the archive with its dates.'],
] as const;

function Links() {
  return links.map(([href, label]) => (
    <a key={href} href={href}>
      {label}
    </a>
  ));
}

export default function HomePage() {
  return (
    <div className="landing">
      <header className="masthead">
        <a className="wordmark" href="/">
          Clawback
        </a>
        <nav aria-label="Main">
          <Links />
        </nav>
        <details className="menu">
          <summary>Menu</summary>
          <nav aria-label="Menu">
            <Links />
          </nav>
        </details>
        <a className="button" href="/check">
          Start a claim review
        </a>
      </header>

      <main>
        <Hero />
        <Problem />
        <Process />
        <ClaimAnalysis />

        <section id="passport" className="passports" aria-labelledby="title-passport">
          <div className="engraving" aria-hidden="true" />
          <h2 id="title-passport">
            Rule <em>Passport</em>
          </h2>
          <p className="passport-text">
            A rule can only judge your claim if its papers are in order: where it came from, when it
            applies and who approved it. Choose one to inspect it.
          </p>
          <RuleArchive records={ruleRecords()} />
          <a className="text-link" href="/rules">
            Open the full archive
          </a>
        </section>

        <System />

        <section id="trust" className="trust" aria-labelledby="title-trust">
          <h2 id="title-trust">Our promises</h2>
          <ul>
            {promises.map(([when, then, note]) => (
              <li key={when}>
                <p>
                  {when} <em>{then}</em>
                </p>
                <p className="trust-note">{note}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <div className="closing">
        <div className="closing-mesh" aria-hidden="true" />
        <section aria-labelledby="title-closing">
          <h2 id="title-closing">
            Question the cut. <em>Bring evidence.</em>
          </h2>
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
