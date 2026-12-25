'use client';

import { formatAmount, type CheckReport, type ClaimFacts, type CountryPack } from '@/schemas';
import { listFactRows } from './fact-list';
import { OtherRules } from './other-rules';
import { Quote } from './quote';
import { findingTitles, proofTexts, resultNames, summarise } from './result-text';
import { RulePassport } from './rule-passport';

/** The amount in a headline is set in the face that has the currency signs. */
function Headline({ text }: { text: string }) {
  return text.split(/((?:₹|Mc )[\d,.]+)/).map((part, index) =>
    index % 2 === 1 ? (
      <span className="headline-amount" key={index}>
        {part}
      </span>
    ) : (
      part
    ),
  );
}

function Verdict({ result }: { result: keyof typeof resultNames }) {
  const { icon, name } = resultNames[result];
  return (
    <span className={`verdict verdict-${result}`}>
      <span aria-hidden="true">{icon}</span> {name}
    </span>
  );
}

interface Props {
  report: CheckReport;
  facts: ClaimFacts;
  pack: CountryPack;
  /** The other countries' rules this claim can be compared with. */
  others: CountryPack[];
  onLetter: () => void;
}

/** Shows the report as it is. Nothing is calculated here. */
export function ResultsScreen({ report, facts, pack, others, onLetter }: Props) {
  const { totals, deductions, findings, canDispute } = report;
  const money = (minor: number) => formatAmount(minor, pack.currency);
  const { title, detail } = summarise(report, pack.currency);
  const labels = new Map(listFactRows(facts).map(({ path, label }) => [path, label]));
  // The page opens on what the user can act on. A cut that holds up stays folded.
  const openFirst = deductions.some(({ result }) => result === 'questionable')
    ? 'questionable'
    : 'needs-proof';
  const parts = totals
    ? ([
        ['valid', totals.validMinor],
        ['questionable', totals.questionableMinor],
        ['needs-proof', totals.needsProofMinor],
      ] as const)
    : [];

  return (
    <>
      <h1 tabIndex={-1}>
        <Headline text={title} />
      </h1>
      <p className="lead">{detail}</p>
      {canDispute && (
        <button type="button" className="primary" onClick={onLetter}>
          Write the letter
        </button>
      )}

      {totals && (
        <section aria-labelledby="title-totals">
          <div className="split-head">
            <h2 id="title-totals">Where the money went</h2>
            <p>
              Billed {totals.billedMinor === null ? 'not known' : money(totals.billedMinor)}. Cut{' '}
              {money(totals.deductedMinor)}. Drawn to scale.
            </p>
          </div>
          <div className="split" aria-hidden="true">
            {totals.paidMinor !== null && totals.paidMinor > 0 && (
              <span className="split-paid" style={{ flexGrow: totals.paidMinor }} />
            )}
            {parts.map(
              ([result, minor]) =>
                minor > 0 && (
                  <span key={result} className={`split-${result}`} style={{ flexGrow: minor }} />
                ),
            )}
          </div>
          <div className="split-key">
            <p>
              <span className="paid-name">Paid</span>{' '}
              <span className="paid-amount">
                {totals.paidMinor === null ? 'Not known' : money(totals.paidMinor)}
              </span>
            </p>
            <dl className="totals">
              {parts.map(([result, minor]) => (
                <div key={result}>
                  <dt>
                    <Verdict result={result} />
                  </dt>
                  <dd>{money(minor)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      )}

      {deductions.length > 0 && (
        <section aria-labelledby="title-cuts">
          <h2 id="title-cuts">Each cut</h2>
          <p className="note">
            {deductions.some(({ result }) => result === 'questionable')
              ? 'What you can question is open. Open the rest to see how each was worked out.'
              : 'Open a cut to see the words, the steps and the rule behind it.'}
          </p>
          {deductions.map((item) => {
            const path = `decision.deductions.${item.deductionId}`;
            const cut = facts.decision.deductions.find(({ id }) => id === item.deductionId);
            return (
              <details key={item.deductionId} className="result" open={item.result === openFirst}>
                <summary>
                  <span className="result-name">{labels.get(path) ?? 'Cut'}</span>
                  <Verdict result={item.result} />
                  <span className="amount">
                    {item.result === 'questionable' && item.questionableMinor < item.deductedMinor
                      ? `${money(item.questionableMinor)} of ${money(item.deductedMinor)}`
                      : money(item.deductedMinor)}
                  </span>
                </summary>
                <div className="result-body">
                  <p>{item.explanation}</p>
                  {item.proofRequest && (
                    <p className="next">
                      <strong>Next:</strong> {proofTexts[item.proofRequest]}
                    </p>
                  )}
                  <div className="evidence">
                    <div>
                      <h3>What the documents say</h3>
                      {cut?.fact.source ? (
                        <Quote source={cut.fact.source} />
                      ) : (
                        <p className="source">You typed this cut in, so there is no quote.</p>
                      )}
                      {item.clauses.map((clause) => (
                        <Quote key={`${clause.page}-${clause.quote}`} source={clause} />
                      ))}
                    </div>
                    <div>
                      <h3>How it was worked out</h3>
                      <ol className="steps">
                        {item.steps.map(({ text, amountMinor }, index) => (
                          <li key={index}>
                            <span>{text}</span>
                            {amountMinor !== null && (
                              <span className="amount">{money(amountMinor)}</span>
                            )}
                          </li>
                        ))}
                      </ol>
                    </div>
                  </div>
                  <h3>Rules behind it</h3>
                  {item.rules.map((use) => (
                    <RulePassport key={`${use.ruleId}-${use.ruleVersion}`} use={use} pack={pack} />
                  ))}
                </div>
              </details>
            );
          })}
        </section>
      )}

      {findings.length > 0 && (
        <section aria-labelledby="title-findings">
          <h2 id="title-findings">Points about the whole claim</h2>
          {findings.map((finding) => {
            return (
              <details
                key={finding.ruleId}
                className="result"
                open={finding.outcome === 'questionable'}
              >
                <summary>
                  <span className="result-name">{findingTitles[finding.check]}</span>
                  <Verdict result={finding.outcome} />
                </summary>
                <div className="result-body">
                  <p>{finding.explanation}</p>
                  {finding.proofRequest && (
                    <p className="next">
                      <strong>Next:</strong> {proofTexts[finding.proofRequest]}
                    </p>
                  )}
                  {finding.check === 'non-disclosure' &&
                    facts.decision.rejectionReasons.map(
                      ({ source }, index) => source && <Quote key={index} source={source} />,
                    )}
                  <h3>Rule behind it</h3>
                  <RulePassport
                    pack={pack}
                    use={{
                      ruleId: finding.ruleId,
                      ruleVersion: finding.ruleVersion,
                      status: finding.status,
                      used: finding.status === 'in-force',
                    }}
                  />
                </div>
              </details>
            );
          })}
        </section>
      )}

      {totals &&
        deductions.length > 0 &&
        others.map((other) => (
          <OtherRules
            key={other.id}
            report={report}
            facts={facts}
            pack={pack}
            other={other}
            labels={labels}
          />
        ))}
    </>
  );
}
