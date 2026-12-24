import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { findPack } from '@/packs';
import { sourceDocumentSchema, type Fact } from '@/schemas';
import { known, readCaseFile, readExpected, readFacts } from '../support/demo-cases';

const documentsSchema = z.record(sourceDocumentSchema, z.array(z.string().min(1)));

function sum(amounts: number[]): number {
  return amounts.reduce((total, amount) => total + amount, 0);
}

function squash(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** Every fact in the tree, found by its shape. */
function collectFacts(node: unknown): Fact<unknown>[] {
  if (Array.isArray(node)) return node.flatMap(collectFacts);
  if (node === null || typeof node !== 'object') return [];
  if ('status' in node && 'source' in node) return [node as Fact<unknown>];
  return Object.values(node).flatMap(collectFacts);
}

describe.each(['d1', 'd2', 'd3', 'd4', 'd6'])('facts for %s', (caseId) => {
  const facts = readFacts(caseId);
  const documents = documentsSchema.parse(readCaseFile(caseId, 'documents'));

  it('quotes text that is on the stated page', () => {
    const quoted = collectFacts(facts).flatMap((fact) => (fact.source ? [fact.source] : []));
    expect(quoted.length).toBeGreaterThan(20);
    for (const { document, page, quote } of quoted) {
      expect(squash(documents[document][page - 1] ?? '')).toContain(squash(quote));
    }
  });

  it('has a quote for every value except an absence or a user answer', () => {
    for (const fact of collectFacts(facts)) {
      if (fact.source !== null || fact.value === null || fact.status === 'edited') continue;
      expect([false, 'silent']).toContain(fact.value);
    }
  });

  it('has totals that agree', () => {
    const { bill, decision } = facts;
    const lines = new Map(bill.lines.map((line) => [line.id, known(line.fact).billedMinor]));
    const total = known(bill.totalMinor);
    const deducted = known(decision.totalDeductedMinor);
    expect(sum([...lines.values()])).toBe(total);
    expect(known(decision.totalPaidMinor) + deducted).toBe(total);
    for (const { fact } of decision.deductions) {
      const { billLineIds, paidMinor, deductedMinor } = known(fact);
      expect(sum(billLineIds.map((id) => lines.get(id) ?? NaN))).toBe(paidMinor + deductedMinor);
    }
    if (known(decision.type) !== 'rejected') {
      expect(sum(decision.deductions.map(({ fact }) => known(fact).deductedMinor))).toBe(deducted);
    }
  });
});

describe.each(['d1', 'd2', 'd3', 'd4', 'd5', 'd6'])('hand-worked answer for %s', (caseId) => {
  const expected = readExpected(caseId);
  const facts = readFacts(expected.factsFrom);

  it('covers every deduction in the letter, and splits each one fully', () => {
    const cuts = facts.decision.deductions;
    expect(expected.deductions.map((item) => item.id)).toEqual(cuts.map((cut) => cut.id));
    expected.deductions.forEach((item, index) => {
      const cut = cuts[index];
      if (!cut) throw new Error('Missing deduction');
      expect(item.validMinor + item.questionableMinor + item.needsProofMinor).toBe(
        known(cut.fact).deductedMinor,
      );
    });
  });

  it('has totals that match its rows', () => {
    if (expected.totals === null) {
      expect(expected.deductions).toEqual([]);
      return;
    }
    for (const key of ['validMinor', 'questionableMinor', 'needsProofMinor'] as const) {
      expect(sum(expected.deductions.map((item) => item[key]))).toBe(expected.totals[key]);
    }
    expect(expected.totals.billedMinor).toBe(known(facts.bill.totalMinor));
    expect(expected.totals.paidMinor).toBe(known(facts.decision.totalPaidMinor));
    expect(expected.totals.deductedMinor).toBe(known(facts.decision.totalDeductedMinor));
  });

  it('names only rules that its pack has', () => {
    const ids = findPack(expected.packId)?.rules.map((rule) => rule.id);
    for (const { ruleId } of [...expected.findings, ...expected.supersededShown]) {
      expect(ids).toContain(ruleId);
    }
  });
});
