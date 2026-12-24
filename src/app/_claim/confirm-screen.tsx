'use client';

import { useState } from 'react';
import { findTotalsDifferences, findUnansweredFacts, type TotalsDifference } from '@/engine';
import {
  formatAmount,
  type ActionLogEntry,
  type ClaimFacts,
  type Currency,
  type Reading,
} from '@/schemas';
import {
  addRow,
  confirmFacts,
  editFact,
  logEntry,
  markUnknown,
  removeRow,
  type ListName,
} from './fact-edit';
import { FactItem, factElementId } from './fact-item';
import { listFactRows, type FactGroup, type FactRow } from './fact-list';

const sections: { group: FactGroup; title: string; lists: [ListName, string][] }[] = [
  {
    group: 'policy',
    title: 'What the policy says',
    lists: [['policy.separateLimits', 'Add another limit']],
  },
  {
    group: 'bill',
    title: 'What the hospital charged',
    lists: [['bill.lines', 'Add a bill line']],
  },
  {
    group: 'decision',
    title: 'What the insurer decided',
    lists: [
      ['decision.deductions', 'Add a cut'],
      ['decision.rejectionReasons', 'Add a reason for rejection'],
      ['decision.missingDocuments', 'Add a missing document'],
      ['decision.clausesCited', 'Add a clause cited elsewhere in the letter'],
    ],
  },
];

const listKinds = [
  'bill-line',
  'deduction',
  'separate-limit',
  'rejection-reason',
  'missing-document',
  'clause',
];

function describeDifference(
  difference: TotalsDifference,
  rows: FactRow[],
  currency: Currency,
): string {
  const { where, deductionId, expectedMinor, actualMinor } = difference;
  const money = (minor: number) => formatAmount(minor, currency);
  const gap = `Difference: ${money(Math.abs(expectedMinor - actualMinor))}.`;
  const cut = rows.find(({ path }) => path === `decision.deductions.${String(deductionId)}`)?.label;
  switch (where) {
    case 'bill-lines':
      return `The bill lines add up to ${money(actualMinor)}, but the total billed is ${money(expectedMinor)}. ${gap}`;
    case 'paid-and-deducted':
      return `Paid and not paid add up to ${money(actualMinor)}, but the total billed is ${money(expectedMinor)}. ${gap}`;
    case 'deductions':
      return `The cuts add up to ${money(actualMinor)}, but the total not paid is ${money(expectedMinor)}. ${gap}`;
    case 'deduction':
      return `${cut ?? 'One cut'}: paid and cut add up to ${money(expectedMinor)}, but those bill lines come to ${money(actualMinor)}. ${gap}`;
  }
}

interface Props {
  reading: Reading;
  facts: ClaimFacts;
  currency: Currency;
  busy: boolean;
  onChange: (facts: ClaimFacts, entry: ActionLogEntry | null) => void;
  onCheck: () => void;
}

/** The user checks every fact against the words it came from before anything is calculated. */
export function ConfirmScreen({ reading, facts, currency, busy, onChange, onCheck }: Props) {
  const [announcement, setAnnouncement] = useState('');
  const rows = listFactRows(facts);
  const unanswered = new Set(findUnansweredFacts(facts));
  const differences = findTotalsDifferences(facts);
  const questions = rows.filter(({ fact }) => fact.status === 'missing');
  const answered = rows.filter(({ path }) => !unanswered.has(path));
  // With no line, amount or reason there is nothing to check yet.
  const { type, deductions, rejectionReasons } = facts.decision;
  const isEmpty =
    facts.bill.lines.length === 0 ||
    (type.value === 'settled-in-part' && deductions.length === 0) ||
    (type.value === 'rejected' && rejectionReasons.length === 0);
  const canCheck = unanswered.size === 0 && differences.length === 0 && !isEmpty && !busy;

  const confirm = (paths: string[]) => {
    const now = new Date().toISOString();
    onChange(confirmFacts(facts, paths), logEntry('facts-confirmed', paths, now));
    setAnnouncement(`${paths.length} confirmed. ${unanswered.size - paths.length} left.`);
  };
  const edited = (next: ClaimFacts, path: string) => {
    onChange(next, logEntry('fact-edited', [path], new Date().toISOString()));
    setAnnouncement('Saved.');
  };

  return (
    <>
      <div className="confirm-head">
        <div>
          <h1 tabIndex={-1}>Check the facts</h1>
          <p className="lead">
            Nothing is calculated until you agree with what we read. Compare each fact with the
            words beside it.
          </p>
        </div>
        <div className="tally">
          <p>
            {answered.length} of {rows.length} answered
          </p>
          <div className="ticks" aria-hidden="true">
            {rows.map((row, index) => (
              <span key={row.path} className={index < answered.length ? 'is-done' : undefined} />
            ))}
          </div>
        </div>
      </div>
      {questions.length > 0 && (
        <nav className="panel" aria-label="Facts that need your answer">
          <h2>
            {questions.length === 1
              ? '1 fact needs your answer'
              : `${questions.length} facts need your answer`}
          </h2>
          <ul>
            {questions.map(({ path, question }) => (
              <li key={path}>
                <a href={`#${factElementId(path)}`}>{question}</a>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {sections.map(({ group, title, lists }) => {
        const own = rows.filter((row) => row.group === group);
        const toConfirm = own.filter(({ fact }) => fact.status === 'extracted');
        return (
          <section key={group} aria-labelledby={`title-${group}`}>
            <h2 id={`title-${group}`} tabIndex={-1}>
              {title}
            </h2>
            <ul className="facts">
              {own.map((row) => (
                <FactItem
                  key={row.path}
                  row={row}
                  facts={facts}
                  currency={currency}
                  warnings={reading.warnings.filter(({ path }) => path === row.path)}
                  onConfirm={() => {
                    confirm([row.path]);
                  }}
                  onEdit={(value) => {
                    const next = editFact(facts, row.path, value);
                    if (!next) {
                      return row.kind === 'deduction'
                        ? 'One of these bill lines already belongs to another cut.'
                        : 'This answer does not fit the other facts. Remove the cuts first if the insurer paid nothing.';
                    }
                    edited(next, row.path);
                    return null;
                  }}
                  onUnknown={() => {
                    edited(markUnknown(facts, row.path), row.path);
                  }}
                  onRemove={
                    listKinds.includes(row.kind)
                      ? () => {
                          const next = removeRow(facts, row.path);
                          if (!next)
                            return 'A cut still uses this bill line. Change that cut first.';
                          edited(next, row.path);
                          document.getElementById(`title-${group}`)?.focus();
                          return null;
                        }
                      : null
                  }
                />
              ))}
            </ul>
            <div className="actions section-actions">
              {toConfirm.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    confirm(toConfirm.map(({ path }) => path));
                    document.getElementById(`title-${group}`)?.focus();
                  }}
                >
                  These {toConfirm.length} are correct
                </button>
              )}
              {lists.map(([list, label]) => (
                <button
                  key={list}
                  type="button"
                  className="quiet"
                  onClick={() => {
                    onChange(addRow(facts, list), null);
                    setAnnouncement('A new row was added above.');
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </section>
        );
      })}
      <section className="finish" aria-labelledby="title-finish">
        <h2 id="title-finish">Run the check</h2>
        <div role="status">
          {differences.map((difference) => (
            <p className="mismatch" key={`${difference.where}-${String(difference.deductionId)}`}>
              <strong>≠ These amounts do not agree.</strong>{' '}
              {describeDifference(difference, rows, currency)}
            </p>
          ))}
          {unanswered.size > 0 && (
            <p>
              {unanswered.size === 1
                ? '1 fact is still waiting for you.'
                : `${unanswered.size} facts are still waiting for you.`}
            </p>
          )}
          {unanswered.size === 0 && isEmpty && (
            <p>Add the bill lines and what the insurer cut or rejected.</p>
          )}
          {unanswered.size === 0 && !isEmpty && differences.length === 0 && (
            <p>✓ Every fact is answered and the amounts agree.</p>
          )}
        </div>
        <button type="button" className="primary" disabled={!canCheck} onClick={onCheck}>
          {busy ? 'Checking…' : 'Check this decision'}
        </button>
      </section>
      <p className="visually-hidden" role="status">
        {announcement}
      </p>
    </>
  );
}
