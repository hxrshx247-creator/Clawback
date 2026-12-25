import type { Metadata } from 'next';
import { ClaimAnalysis } from './_landing/claim-analysis';
import { Hero } from './_landing/hero';
import { Masthead } from './_landing/masthead';
import { Note, SectionMark } from './_landing/notes';
import { Problem } from './_landing/problem';
import { Process } from './_landing/process';
import { RuleArchive } from './_landing/rule-archive';
import { Reveal } from './_landing/reveal';
import { approvedRules, ruleRecords } from './_landing/rule-records';
import { PointerMotion } from './pointer-motion';
import './_landing/landing.css';
import './_landing/motion.css';

export const metadata: Metadata = { title: 'Clawback, an independent check on your claim' };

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

export default function HomePage() {
  const { approved, inUse } = approvedRules();
  return (
    <div className="landing">
      <PointerMotion />
      <Reveal />
      <Masthead />

      <main>
        <Hero />
        <Problem />
        <ClaimAnalysis />

        <section id="passport" className="passports" data-light aria-labelledby="title-passport">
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
          <Note>
            A named person has approved {approved} of the {inUse} India rules in use. An AI only
            compares them with their sources.
          </Note>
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

      <div className="closing" data-light>
        <div className="closing-mesh" aria-hidden="true" />
        <section aria-labelledby="title-closing">
          <h2 id="title-closing">
            Question the cut. <em>Bring evidence.</em>
          </h2>
          <a className="button" href="/check">
            Check your claim
          </a>
          <Note>
            Fictional claims only. The first made-up claim has about 30 facts to confirm, and needs
            no account.
          </Note>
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
