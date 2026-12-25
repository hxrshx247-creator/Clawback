import { describe, expect, it } from 'vitest';
import { findRequiredFacts, findTotalsDifferences, findUnansweredFacts } from '@/engine';
import { findPack } from '@/packs';
import { demos, openSavedDemo } from '@/reader';
import { actionLogEntrySchema, type ClaimFacts } from '@/schemas';
import {
  addRow,
  blankFacts,
  confirmFacts,
  editFact,
  logEntry,
  markUnknown,
  removeRow,
} from '@/app/_claim/fact-edit';
import { clusterRows, describeValue, factAt, listFactRows } from '@/app/_claim/fact-list';

function draft(id: string): ClaimFacts {
  const saved = openSavedDemo(id);
  if (!saved) throw new Error(`No demo ${id}`);
  return saved.reading.facts;
}

const currency = findPack('india')?.currency;
if (!currency) throw new Error('No India pack');

describe('F3 confirm facts', () => {
  it.each(demos.map(({ id }) => id))('shows every fact %s needs, with words for it', (id) => {
    const facts = draft(id);
    const rows = listFactRows(facts);
    expect(rows.map(({ path }) => path)).toEqual(findRequiredFacts(facts));
    for (const row of rows) {
      expect(row.label).toMatch(/\S/);
      expect(row.question).toMatch(/\?$/);
      expect(describeValue(row, currency) === '').toBe(row.fact.value === null);
    }
  });

  it('each missing fact produces a question', () => {
    const facts = blankFacts();
    const asked = listFactRows(facts).filter(({ fact }) => fact.status === 'missing');
    expect(asked.map(({ path }) => path)).toEqual(findUnansweredFacts(facts));
    expect(new Set(asked.map(({ question }) => question)).size).toBe(asked.length);
  });

  it('F3.4 asks about continuous cover only when non-disclosure was raised', () => {
    const paths = (facts: ClaimFacts) => findRequiredFacts(facts);
    expect(paths(draft('d1'))).not.toContain('policy.continuousCoverStart');
    const rejected = markUnknown(draft('d6'), 'policy.continuousCoverStart');
    expect(paths(rejected)).toContain('policy.continuousCoverStart');
  });

  it('confirms only what was read, never an open question', () => {
    const facts = draft('d6');
    const all = confirmFacts(facts, findRequiredFacts(facts));
    expect(findUnansweredFacts(all)).toEqual(['decision.noOtherLetter']);
    const answered = editFact(all, 'decision.noOtherLetter', true);
    expect(answered && findUnansweredFacts(answered)).toEqual([]);
  });

  it('F3.3 keeps "I don’t know" without a value', () => {
    const facts = markUnknown(draft('d1'), 'policy.roomLimitPerDayMinor');
    expect(facts.policy.roomLimitPerDayMinor).toEqual({
      value: null,
      status: 'unknown',
      source: null,
    });
  });

  it('F3.2 shows a difference of ₹1', () => {
    const facts = editFact(draft('d1'), 'bill.totalMinor', 23_200_100);
    expect(facts && findTotalsDifferences(facts)[0]).toMatchObject({
      where: 'bill-lines',
      expectedMinor: 23_200_100,
      actualMinor: 23_200_000,
    });
  });

  it('puts facts read from the same words together, once each', () => {
    const read = draft('d1');
    const rows = listFactRows(read);
    const clusters = clusterRows(rows, read);
    const paths = clusters.flatMap((cluster) => cluster.rows.map(({ path }) => path));
    expect([...paths].sort()).toEqual(rows.map(({ path }) => path).sort());
    const clause = clusters.find(({ source }) => source?.clause === '4.2' && source.page === 2);
    expect(clause?.rows.map(({ label }) => label)).toEqual([
      "Surgeon's fees",
      'Nursing',
      'Operation theatre',
    ]);
  });

  it('keeps the clause that was read beside an answer typed over it', () => {
    const read = draft('d1');
    const path = 'policy.roomLimitPerDayMinor';
    const changed = editFact(read, path, 600_000);
    if (!changed) throw new Error('The answer was refused');
    expect(factAt(changed, path).source).toBeNull();
    const cluster = clusterRows(listFactRows(changed), read).find(({ rows }) =>
      rows.some((row) => row.path === path),
    );
    expect(cluster).toMatchObject({ source: { clause: '4.1' }, isUnmentioned: false });
  });

  it('never says a document is silent about something the user has to answer', () => {
    const facts = blankFacts();
    const clusters = clusterRows(listFactRows(facts), facts);
    expect(clusters.some(({ isUnmentioned }) => isUnmentioned)).toBe(false);
  });

  it('does not change the facts it was given', () => {
    const facts = draft('d1');
    const before = structuredClone(facts);
    editFact(facts, 'bill.roomDays', 9);
    confirmFacts(facts, ['bill.roomDays']);
    markUnknown(facts, 'bill.roomDays');
    addRow(facts, 'bill.lines');
    removeRow(facts, 'decision.deductions.cut-1');
    expect(facts).toEqual(before);
  });

  it('refuses an edit that no longer makes sense', () => {
    const facts = draft('d1');
    expect(editFact(facts, 'bill.roomDays', 0)).toBeNull();
    expect(editFact(facts, 'decision.type', 'rejected')).toBeNull();
    expect(removeRow(facts, 'bill.lines.line-1')).toBeNull();
  });

  it('adds and removes rows without reusing an id', () => {
    const facts = draft('d1');
    const fewer = removeRow(facts, 'decision.deductions.cut-1');
    if (!fewer) throw new Error('A cut can be removed');
    const more = addRow(fewer, 'decision.deductions');
    expect(more.decision.deductions.map(({ id }) => id)).toEqual(['cut-2', 'cut-3', 'cut-4']);
    expect(factAt(more, 'decision.deductions.cut-4').status).toBe('missing');
    const lists = [
      ['bill.lines', 'bill.lines.line-8'],
      ['decision.rejectionReasons', 'decision.rejectionReasons.0'],
      ['decision.missingDocuments', 'decision.missingDocuments.0'],
      ['decision.clausesCited', 'decision.clausesCited.0'],
      ['policy.separateLimits', 'policy.separateLimits.0'],
    ] as const;
    for (const [list, path] of lists) {
      const added = addRow(facts, list);
      expect(factAt(added, path).status).toBe('missing');
      expect(removeRow(added, path)).toEqual(facts);
    }
  });

  it('logs ids and never a value', () => {
    const entry = logEntry('fact-edited', ['bill.lines.line-1'], '2026-12-24T10:00:00.000Z');
    expect(actionLogEntrySchema.parse(entry).affectedIds).toEqual(['bill-lines-line-1']);
  });
});
