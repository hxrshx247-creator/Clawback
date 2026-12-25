'use client';

import { useState } from 'react';
import {
  checkReportSchema,
  formatAmount,
  type CheckReport,
  type ClaimFacts,
  type CountryPack,
  type DeductionResult,
} from '@/schemas';
import { call, withBody } from './api';
import { resultNames } from './result-text';

const parts = [
  ['valid', 'validMinor'],
  ['questionable', 'questionableMinor'],
  ['needs-proof', 'needsProofMinor'],
] as const;

/** One country's answer, on the same scale as the other. */
function Row({ report, pack }: { report: CheckReport; pack: CountryPack }) {
  const { totals } = report;
  if (!totals) return null;
  return (
    <li>
      <h3>{pack.name}</h3>
      <div className="split" aria-hidden="true">
        {parts.map(
          ([result, key]) =>
            totals[key] > 0 && (
              <span key={result} className={`split-${result}`} style={{ flexGrow: totals[key] }} />
            ),
        )}
      </div>
      <p>
        {parts
          .filter(([, key]) => totals[key] > 0)
          .map(([result, key]) => {
            const { icon, name } = resultNames[result];
            // The amount must not wrap away from its name.
            return `${icon} ${name} ${formatAmount(totals[key], pack.currency)}`.replaceAll(
              ' ',
              '\u00a0',
            );
          })
          .join('  ·  ')}
      </p>
    </li>
  );
}

interface Props {
  report: CheckReport;
  facts: ClaimFacts;
  pack: CountryPack;
  other: CountryPack;
  labels: ReadonlyMap<string, string>;
}

/** The published rules that decided a cut. The policy's own wording is the same in every country. */
function decidingRules({ rules }: DeductionResult, pack: CountryPack): string {
  return rules
    .flatMap(({ ruleId, ruleVersion, used }) => {
      const version = pack.rules
        .find(({ id }) => id === ruleId)
        ?.versions.find((item) => item.version === ruleVersion);
      return used && version && version.sourceType !== 'policy-wording' ? [version.title] : [];
    })
    .join('; ');
}

/** Runs the same check with another country's rules, to show that the rules are data and not code. */
export function OtherRules({ report, facts, pack, other, labels }: Props) {
  const [second, setSecond] = useState<CheckReport | null>(null);
  const [isBusy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const compare = async () => {
    setBusy(true);
    setError(null);
    const body = withBody('POST', { facts, packId: other.id });
    const answer = await call('/api/check', checkReportSchema, body);
    setBusy(false);
    if (answer.ok) setSecond(answer.value);
    else setError(answer.error.message);
  };

  const changed = second?.deductions.flatMap((cut) => {
    const before = report.deductions.find(({ deductionId }) => deductionId === cut.deductionId);
    if (!before || before.result === cut.result) return [];
    return [{ id: cut.deductionId, before: before.result, cut, why: decidingRules(cut, other) }];
  });

  return (
    <section className="other-rules" aria-labelledby="title-other-rules">
      <h2 id="title-other-rules">Same claim, other rules</h2>
      <p>
        The rules are data, kept apart from the calculation. Run this claim again with the rules of{' '}
        {other.name} and only the rules change. It is a demonstration, and changes nothing about
        your result.
      </p>
      {!second && (
        <button type="button" className="quiet" disabled={isBusy} onClick={() => void compare()}>
          {isBusy ? 'Checking…' : `Check it with the rules of ${other.name}`}
        </button>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div role="status">
        {second && changed && (
          <>
            <ul className="compare">
              <Row report={report} pack={pack} />
              <Row report={second} pack={other} />
            </ul>
            {changed.length === 0 && <p>Every cut comes out the same under both.</p>}
            {changed.map(({ id, before, cut, why }) => (
              <p key={id}>
                <strong>{labels.get(`decision.deductions.${id}`) ?? 'One cut'}</strong> goes from{' '}
                {resultNames[before].name.toLowerCase()} to{' '}
                {resultNames[cut.result].name.toLowerCase()}.{' '}
                {why ? `The rule there: ${why}.` : cut.explanation}
              </p>
            ))}
          </>
        )}
      </div>
    </section>
  );
}
