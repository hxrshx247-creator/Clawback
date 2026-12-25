import type { Metadata } from 'next';
import { ClaimAnalysis } from './_landing/claim-analysis';
import { Hero } from './_landing/hero';
import { Note, SectionMark } from './_landing/notes';
import { Problem } from './_landing/problem';
import { Process } from './_landing/process';
import { RuleArchive } from './_landing/rule-archive';
import { ruleRecords } from './_landing/rule-records';
import './_landing/landing.css';

export const metadata: Metadata = { title: 'Clawback, an independent check on your claim' };

const links = [
  ['#claim', 'A claim, checked'],
  ['#passport', 'Rule Passport'],
  ['#how', 'How it works'],
  ['#limits', 'What it can do'],
] as const;

const today = [
  'Cuts made in proportion to the room rent',
  'Rejections for something not declared, or for missing documents',
  'Letters that cite no policy clause or leave out the committee’s approval',
  'Reply dates, and the way to the Insurance Ombudsman',
];
const notYet = [
  'Co-pay, deductibles and items called “not payable”. They are marked “needs proof”, never guessed.',
  'Scanned papers and photos. PDFs need real text.',
  'Real claims. This is a prototype and takes fictional papers only.',
];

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
        <ClaimAnalysis />

        <section id="passport" className="passports" aria-labelledby="title-passport">
          <div className="engraving" aria-hidden="true" />
          <SectionMark number="03" name="The rules" />
          <h2 id="title-passport">
            Rule <em>Passport</em>
          </h2>
          <p className="passport-text">
            A rule can only judge your claim if its papers are in order: where it came from, when it
            applies and who approved it. Choose one to inspect it.
          </p>
          <RuleArchive records={ruleRecords()} />
          <Note>An AI compares each rule with its source. Only a named person can approve it.</Note>
          <a className="text-link" href="/rules">
            Open the full archive
          </a>
        </section>

        <Process />

        <section id="limits" className="limits" aria-labelledby="title-limits">
          <SectionMark number="05" name="What it can do" />
          <h2 id="title-limits">
            If the insurer is right, <em>we say so.</em>
          </h2>
          <Note>In the sample claim, ₹57,000 of the ₹87,000 was cut correctly.</Note>
          <div>
            <h3>What Clawback can check today</h3>
            <ul className="can">
              {today.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3>What it cannot do yet</h3>
            <ul>
              {notYet.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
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
          <Note>About 30 facts to confirm in the first made-up claim. No account needed.</Note>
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
