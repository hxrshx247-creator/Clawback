import { describe, expect, it } from 'vitest';
import { checkClaim } from '@/engine';
import { buildLetter, compareAmounts } from '@/letter';
import { amountsIn, type ClaimFacts, type CountryPack, type LetterDetails } from '@/schemas';
import { answered, packAsApproved, readExpected, readFacts, unknown } from '../support/demo-cases';

const details: LetterDetails = {
  userName: 'Meera Nair',
  policyNumber: 'THI-FC-204417',
  claimNumber: 'CLM-88',
};

function write(facts: ClaimFacts, pack: CountryPack, given = details) {
  const outcome = checkClaim(facts, pack);
  if (!outcome.ok) throw new Error(JSON.stringify(outcome));
  const { report } = outcome;
  return { report, text: buildLetter(facts, report, pack, given)?.text ?? null };
}

function forDemo(id: string) {
  const { factsFrom, packId } = readExpected(id);
  const facts = readFacts(factsFrom);
  return { facts, pack: packAsApproved(packId) };
}

describe('F8 dispute letter', () => {
  it.each(['d1', 'd5', 'd6'])('uses only amounts and clauses from the check in %s', (id) => {
    const { facts, pack } = forDemo(id);
    const { report, text } = write(facts, pack);
    const disputed = report.deductions.filter(({ result }) => result === 'questionable');
    const known = new Set(
      disputed.flatMap((item) => [
        item.billedMinor,
        item.paidMinor,
        item.payableMinor,
        item.questionableMinor,
      ]),
    );
    // Quoted policy words may hold their own numbers, so they are checked separately.
    const own = (text ?? '').replace(/"[^"]*"/g, '');
    const symbol = pack.currency.symbol.trim();
    const amounts = own
      .split(symbol)
      .slice(1)
      .map((part) => amountsIn(part)[0]);
    expect(amounts.length).toBe(disputed.length * 4);
    for (const amount of amounts) expect(known).toContain(amount);
    const quotes = [...(text ?? '').matchAll(/"([^"]*)"/g)].map(([, quote]) => quote);
    const clauses = disputed.flatMap((item) => item.clauses.map(({ quote }) => quote));
    for (const quote of quotes) expect(clauses).toContain(quote);
  });

  it.each(['d2', 'd3', 'd4'])('writes no letter for %s, which has nothing to dispute', (id) => {
    const { facts, pack } = forDemo(id);
    expect(write(facts, pack).text).toBeNull();
  });

  it('leaves a needs-proof cut out of a letter that disputes another', () => {
    const { facts, pack } = forDemo('d1');
    facts.policy.ratioTreatments.nursing = unknown;
    const { report, text } = write(facts, pack);
    expect(report.deductions.map(({ result }) => result)).toContain('needs-proof');
    expect(text).toContain('1. ');
    expect(text).not.toContain('2. ');
    expect(text).not.toContain('Nursing');
  });

  it('cites only rules that are verified, approved and in force', () => {
    for (const id of ['d1', 'd5', 'd6']) {
      const { facts, pack } = forDemo(id);
      const { text } = write(facts, pack);
      for (const rule of pack.rules) {
        for (const version of rule.versions) {
          if (version.sourceType === 'policy-wording') continue;
          if (version.verification.verified && version.approval && !version.endDate) continue;
          expect(text).not.toContain(version.citation);
        }
      }
    }
  });

  it('refuses to cite a rule whose approval is gone', () => {
    const { facts, pack } = forDemo('d6');
    const outcome = checkClaim(facts, pack);
    if (!outcome.ok) throw new Error('D6 should be checked');
    const withdrawn = structuredClone(pack);
    for (const rule of withdrawn.rules) for (const item of rule.versions) item.approval = null;
    expect(() => buildLetter(facts, outcome.report, withdrawn, details)).toThrow(/not verified/);
  });

  it('quotes no clause for a policy fact the user typed', () => {
    const { facts, pack } = forDemo('d1');
    for (const fact of Object.values(facts.policy.ratioTreatments)) fact.source = null;
    const { text } = write(facts, pack);
    expect(text).toContain('Under the terms of my policy');
    expect(text).not.toContain('Clause');
  });

  it('leaves blanks in brackets, and never reads user text as a template', () => {
    const { facts, pack } = forDemo('d1');
    const blank = { userName: '', policyNumber: '', claimNumber: '' };
    expect(write(facts, pack, blank).text).toContain('claim [claim number] under policy');
    const odd = { ...blank, userName: '{{disputedAmount}} $&' };
    expect(write(facts, pack, odd).text).toContain('{{disputedAmount}} $&');
  });

  it('writes a letter from claim findings alone, with no amount', () => {
    const { facts, pack } = forDemo('d6');
    const { text } = write(facts, pack);
    expect(text).toContain('non-disclosure');
    expect(text).toContain('Please also confirm whether the rejection was approved');
    expect(text).not.toContain('₹');
  });

  it('leaves the decision date in brackets when it is not known', () => {
    const { facts, pack } = forDemo('d1');
    facts.decision.decisionDate = unknown;
    expect(write(facts, pack).text).toContain('dated [date of the decision]');
    facts.decision.decisionDate = answered('2026-09-07');
    expect(write(facts, pack).text).toContain('dated 7 September 2026');
  });
});

describe('F8 amount warning', () => {
  const rupees = packAsApproved('india').currency;
  const original = 'Billed ₹80,000, paid ₹50,000 on 7 September 2026. Claim 88120.';

  it('stays quiet when only words, dates or claim numbers change', () => {
    const edited = 'I was billed ₹80,000 and paid Rs. 50,000 on 9 October 2026. Claim 99.';
    expect(compareAmounts(original, edited, rupees)).toEqual({ added: [], removed: [] });
  });

  it.each([
    ['a changed amount', '₹80,000', '₹80,001', [8000100], [8000000]],
    ['an amount with no symbol', '₹80,000', '90,000', [9000000], [8000000]],
    ['a removed amount', ', paid ₹50,000', '', [], [5000000]],
    ['paise', '₹50,000', '₹50,000.50', [5000050], [5000000]],
  ])('warns about %s', (_, from, to, added, removed) => {
    expect(compareAmounts(original, original.replace(from, to), rupees)).toEqual({
      added,
      removed,
    });
  });
});
