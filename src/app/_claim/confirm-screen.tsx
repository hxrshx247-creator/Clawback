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
import { clusterRows, listFactRows, type FactGroup, type FactRow } from './fact-list';
import { Quote } from './quote';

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
  /** Why the check could not be run. */
  error: string | null;
  onChange: (facts: ClaimFacts, entry: ActionLogEntry | null) => void;
  onCheck: () => void;
}

/** The user checks every fact against the words it came from before anything is calculated. */
export function ConfirmScreen(props: Props) {
  const { reading, facts, currency, busy, error, onChange, onCheck } = props;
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

  /** Where the next open fact is: its part of the page, or the fact itself when it is a question. */
  const nextStep = (waiting: FactRow[]) => {
    const [first] = waiting;
    if (!first) return null;
    const own = waiting.filter(({ group }) => group === first.group);
    const read = own.find(({ fact }) => fact.status === 'extracted');
    const title = sections.find(({ group }) => group === first.group)?.title ?? '';
    return read
      ? { id: `title-${first.group}`, name: title }
      : { id: factElementId(first.path), name: 'A question for you' };
  };
  const next = nextStep(rows.filter(({ path }) => unanswered.has(path)));

  const confirm = (paths: string[]) => {
    const now = new Date().toISOString();
    onChange(confirmFacts(facts, paths), logEntry('facts-confirmed', paths, now));
    setAnnouncement(`${paths.length} confirmed. ${unanswered.size - paths.length} left.`);
    const step = nextStep(rows.filter(({ path }) => unanswered.has(path) && !paths.includes(path)));
    // The check button can only take the keyboard once it is switched on.
    requestAnimationFrame(() => {
      const target = document.getElementById(step?.id ?? 'run-check');
      target?.focus({ preventScroll: true });
      if (step) target?.scrollIntoView({ block: 'start' });
    });
  };
  const edited = (changed: ClaimFacts, path: string) => {
    onChange(changed, logEntry('fact-edited', [path], new Date().toISOString()));
    setAnnouncement('Saved.');
  };

  const item = (row: FactRow) => (
    <FactItem
      key={row.path}
      row={row}
      facts={facts}
      currency={currency}
      warnings={reading.warnings.filter(({ path }) => path === row.path)}
      onEdit={(value) => {
        const changed = editFact(facts, row.path, value);
        if (!changed) {
          return row.kind === 'deduction'
            ? 'One of these bill lines already belongs to another cut.'
            : 'This answer does not fit the other facts. Remove the cuts first if the insurer paid nothing.';
        }
        edited(changed, row.path);
        return null;
      }}
      onUnknown={() => {
        edited(markUnknown(facts, row.path), row.path);
      }}
      onRemove={
        listKinds.includes(row.kind)
          ? () => {
              const changed = removeRow(facts, row.path);
              if (!changed) return 'A cut still uses this bill line. Change that cut first.';
              edited(changed, row.path);
              document.getElementById(`title-${row.group}`)?.focus();
              return null;
            }
          : null
      }
    />
  );

  return (
    <>
      <div>
        <h1 tabIndex={-1}>Check the facts</h1>
        <p className="lead">
          {reading.origin !== 'manual'
            ? 'Nothing is calculated until you agree with what we read. Compare each fact with the words beside it, change what is wrong, then confirm the rest together.'
            : 'Copy each fact from your three papers. Nothing is calculated until every question here has an answer.'}
        </p>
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
      {sections.map(({ group, title, lists }, part) => {
        const own = rows.filter((row) => row.group === group);
        const toConfirm = own.filter(({ fact }) => fact.status === 'extracted');
        return (
          <section key={group} aria-labelledby={`title-${group}`}>
            <p className="note">
              Part {part + 1} of {sections.length}, {own.length}{' '}
              {own.length === 1 ? 'fact' : 'facts'}
            </p>
            <h2 id={`title-${group}`} tabIndex={-1}>
              {title}
            </h2>
            <ul className="facts">
              {clusterRows(own, reading.facts).map(
                ({ key, source, isUnmentioned, rows: facing }) => (
                  <li key={key} className={source || isUnmentioned ? 'cluster' : 'cluster is-bare'}>
                    <ul>{facing.map(item)}</ul>
                    {source && <Quote source={source} />}
                    {isUnmentioned && (
                      <p className="source">
                        {facing.length === 1
                          ? 'The document does not mention this.'
                          : 'The document does not mention these.'}
                      </p>
                    )}
                  </li>
                ),
              )}
            </ul>
            <div className="actions section-actions">
              {toConfirm.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    confirm(toConfirm.map(({ path }) => path));
                  }}
                >
                  {toConfirm.length === 1
                    ? 'This one is correct'
                    : `These ${toConfirm.length} are correct`}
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
      {differences.length > 0 && (
        <section aria-labelledby="title-differences">
          <h2 id="title-differences" tabIndex={-1}>
            These amounts do not agree
          </h2>
          {differences.map((difference) => (
            <p className="mismatch" key={`${difference.where}-${String(difference.deductionId)}`}>
              <strong aria-hidden="true">≠</strong> {describeDifference(difference, rows, currency)}
            </p>
          ))}
        </section>
      )}
      {/* Always in view, so it is never a hunt for how far along this is or what comes next. */}
      <div className="progress" role="region" aria-label="Your progress">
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
        <div className="progress-next" role={error ? 'alert' : 'status'}>
          {error && <p className="error">{error}</p>}
          {next && <a href={`#${next.id}`}>Next: {next.name}</a>}
          {!next && isEmpty && <p>Add the bill lines and what the insurer cut or rejected.</p>}
          {!next && !isEmpty && differences.length > 0 && (
            <a href="#title-differences">≠ Some amounts do not agree</a>
          )}
          {!next && !isEmpty && differences.length === 0 && <p>✓ The amounts agree.</p>}
        </div>
        <button
          type="button"
          id="run-check"
          className="primary"
          disabled={!canCheck}
          onClick={onCheck}
        >
          {busy ? 'Checking…' : 'Check this decision'}
        </button>
      </div>
      <p className="visually-hidden" role="status">
        {announcement}
      </p>
    </>
  );
}
