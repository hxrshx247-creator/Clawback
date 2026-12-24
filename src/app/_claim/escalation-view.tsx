'use client';

import { useState } from 'react';
import { buildEscalationFile, type CaseProgress } from '@/cases';
import {
  formatAmount,
  formatDate,
  type CheckReport,
  type ClaimFacts,
  type CountryPack,
} from '@/schemas';
import { attachmentNames, replyNames, timelineNames, warningText } from './case-text';
import { listFactRows } from './fact-list';
import { findingTitles, resultNames } from './result-text';

interface Props {
  progress: CaseProgress;
  facts: ClaimFacts;
  report: CheckReport;
  pack: CountryPack;
  today: string;
  onApprove: () => void;
}

/** The file the user reads, approves, prints and submits. Clawback submits nothing. */
export function EscalationView({ progress, facts, report, pack, today, onApprove }: Props) {
  const [inCourt, setInCourt] = useState<boolean | null>(null);
  const [approved, setApproved] = useState(false);
  const outcome = buildEscalationFile({ progress, facts, report, pack, today, inCourt });
  const money = (minor: number) => formatAmount(minor, pack.currency);
  const labels = new Map(listFactRows(facts).map(({ path, label }) => [path, label]));
  const authority = pack.escalationAuthority;

  return (
    <>
      <section aria-labelledby="title-court" className="screen-only">
        <h2 id="title-court">One question first</h2>
        <fieldset>
          <legend>Is this dispute already before a court, consumer forum or arbitrator?</legend>
          {[true, false].map((answer) => (
            <label className="check" key={String(answer)}>
              <input
                type="radio"
                name="court"
                checked={inCourt === answer}
                onChange={() => {
                  setInCourt(answer);
                  setApproved(false);
                }}
              />
              {answer ? 'Yes' : 'No'}
            </label>
          ))}
        </fieldset>
      </section>
      {!outcome.ok && (
        <p className="screen-only section-actions" role="status">
          {outcome.code === 'route-not-open'
            ? `The ${authority} is not open to you yet.`
            : 'The file is not complete. Answer the question above to finish it.'}
        </p>
      )}
      {outcome.ok && (
        <>
          <section aria-labelledby="title-file" className={approved ? 'file' : 'file screen-only'}>
            <h2 id="title-file">File for the {outcome.file.authority}</h2>
            {outcome.file.warnings.map((warning) => (
              <p className="mismatch" key={warning}>
                <strong>! Before you go on.</strong> {warningText(warning, authority)}
              </p>
            ))}
            <h3>Summary</h3>
            <p>
              {outcome.file.disputedMinor === null
                ? `The insurer rejected the whole claim${outcome.file.billedMinor === null ? '' : `, billed at ${money(outcome.file.billedMinor)}`}. No disputed amount was calculated.`
                : `The amount in dispute is ${money(outcome.file.disputedMinor)}${outcome.file.billedMinor === null ? '' : `, out of ${money(outcome.file.billedMinor)} billed`}.`}{' '}
              The complaint can be made from {formatDate(outcome.file.opensOn)} until{' '}
              {formatDate(outcome.file.closesOn)}.
            </p>
            <h3>Timeline</h3>
            <ol className="log">
              {outcome.file.timeline.map(({ on, event }, index) => (
                <li key={index}>
                  <span className="when">{formatDate(on)}</span>
                  <span>{timelineNames[event]}</span>
                </li>
              ))}
            </ol>
            <h3>What the check found</h3>
            <ul>
              {outcome.file.report.deductions.map((item) => (
                <li key={item.deductionId}>
                  {labels.get(`decision.deductions.${item.deductionId}`) ?? 'Cut'}:{' '}
                  {resultNames[item.result].name.toLowerCase()}. Billed {money(item.billedMinor)},
                  paid {money(item.paidMinor)}
                  {item.payableMinor !== null && `, payable ${money(item.payableMinor)}`}
                  {item.questionableMinor > 0 && `, in dispute ${money(item.questionableMinor)}`}.
                </li>
              ))}
              {outcome.file.report.findings.map((item) => (
                <li key={item.ruleId}>
                  {findingTitles[item.check]}: {resultNames[item.outcome].name.toLowerCase()}.{' '}
                  {item.explanation}
                </li>
              ))}
            </ul>
            {outcome.file.replies.length > 0 && (
              <>
                <h3>What the insurer replied</h3>
                <ul>
                  {outcome.file.replies.map((reply) => (
                    <li key={reply.id}>
                      {formatDate(reply.receivedOn)}: {replyNames[reply.type]}.
                      {reply.summary && ` ${reply.summary}`}
                    </li>
                  ))}
                </ul>
              </>
            )}
            <h3>Attach these yourself</h3>
            <p>Clawback does not keep your files.</p>
            <ul>
              {outcome.file.attachments.map((item) => (
                <li key={item}>{attachmentNames[item]}</li>
              ))}
            </ul>
            <h3>The complaint sent to the insurer</h3>
            <div className="letter-print">{outcome.file.letterText}</div>
          </section>
          <div className="actions section-actions screen-only">
            {approved ? (
              <button
                type="button"
                onClick={() => {
                  window.print();
                }}
              >
                Print the file
              </button>
            ) : (
              <button
                type="button"
                className="primary"
                onClick={() => {
                  setApproved(true);
                  onApprove();
                }}
              >
                I have read this file and approve it
              </button>
            )}
          </div>
        </>
      )}
    </>
  );
}
