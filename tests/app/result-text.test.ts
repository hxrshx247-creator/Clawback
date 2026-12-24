import { describe, expect, it } from 'vitest';
import { editFact } from '@/app/_claim/fact-edit';
import { proofTexts, summarise } from '@/app/_claim/result-text';
import { checkClaim } from '@/engine';
import { proofRequestSchema } from '@/schemas';
import { packAsApproved, readExpected, readFacts } from '../support/demo-cases';

describe('F7 result headline', () => {
  it.each([
    ['d1', 'You can question ₹30,000'],
    ['d2', 'There is nothing to dispute'],
    ['d5', 'You can question Mc 75,000'],
    ['d6', 'You can question this decision'],
  ])('says it plainly for %s', (id, title) => {
    const { factsFrom, packId } = readExpected(id);
    const pack = packAsApproved(packId);
    const outcome = checkClaim(readFacts(factsFrom), pack);
    if (!outcome.ok) throw new Error('The demo should be checked');
    expect(summarise(outcome.report, pack.currency).title).toBe(title);
  });

  it('names one next step for every proof request', () => {
    expect(Object.keys(proofTexts).sort()).toEqual([...proofRequestSchema.options].sort());
  });
});

describe('F3 a changed policy fact', () => {
  it('drops the quote when the answer changes, and keeps it when it does not', () => {
    const facts = readFacts('d1');
    const path = 'policy.ratioTreatments.icu';
    const { value, source } = facts.policy.ratioTreatments.icu;
    expect(source).not.toBeNull();
    expect(editFact(facts, path, value)?.policy.ratioTreatments.icu.source).toEqual(source);
    expect(editFact(facts, path, 'included')?.policy.ratioTreatments.icu.source).toBeNull();
  });
});
