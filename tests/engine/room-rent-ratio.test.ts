import { describe, expect, it } from 'vitest';
import { checkClaim } from '@/engine';
import type { BillLine, ClaimFacts, CountryPack, Deduction, DeductionResult } from '@/schemas';
import { answered, known, packAsApproved, readFacts, unknown } from '../support/demo-cases';

type Edit = (facts: ClaimFacts) => void;

function cut(facts: ClaimFacts, id: string): Deduction {
  const found = facts.decision.deductions.find((item) => item.id === id);
  if (!found) throw new Error(`No deduction ${id}`);
  return known(found.fact);
}

function line(facts: ClaimFacts, id: string): BillLine {
  const found = facts.bill.lines.find((item) => item.id === id);
  if (!found) throw new Error(`No line ${id}`);
  return known(found.fact);
}

function check(id: string, edit: Edit, pack: CountryPack = packAsApproved('india')) {
  const facts = readFacts('d1');
  edit(facts);
  const outcome = checkClaim(facts, pack);
  if (!outcome.ok) throw new Error(JSON.stringify(outcome));
  const result = outcome.report.deductions.find((item) => item.deductionId === id);
  if (!result) throw new Error(`No result ${id}`);
  for (const item of outcome.report.deductions) {
    expect(item.validMinor + item.questionableMinor + item.needsProofMinor).toBe(
      item.deductedMinor,
    );
  }
  return result;
}

/** Moves money between paid and deducted, and keeps every total in step. */
function pay(id: string, paidMinor: number): Edit {
  return (facts) => {
    const deduction = cut(facts, id);
    const change = paidMinor - deduction.paidMinor;
    deduction.paidMinor += change;
    deduction.deductedMinor -= change;
    const { decision } = facts;
    decision.totalPaidMinor = answered(known(decision.totalPaidMinor) + change);
    decision.totalDeductedMinor = answered(known(decision.totalDeductedMinor) - change);
  };
}

function expectProof(result: DeductionResult, proofRequest: DeductionResult['proofRequest']) {
  expect(result).toMatchObject({ result: 'needs-proof', payableMinor: null, proofRequest });
  expect(result.needsProofMinor).toBe(result.deductedMinor);
}

describe('F4 decision table', () => {
  it.each(['not-stated', 'other'] as const)('needs proof when the reason is %s', (reason) => {
    const result = check('exempt', (facts) => (cut(facts, 'exempt').reason = reason));
    expectProof(result, 'deduction-reason');
  });

  it.each(['co-pay', 'deductible', 'non-payable-item', 'sum-insured-limit'] as const)(
    'needs proof when the reason is %s',
    (reason) => {
      const result = check('exempt', (facts) => (cut(facts, 'exempt').reason = reason));
      expectProof(result, 'full-policy-wording');
    },
  );

  it('needs the itemised bill when a line is not itemised, mixed, uncategorised or unknown', () => {
    const edits: Edit[] = [
      (facts) => (line(facts, 'tests').itemised = false),
      (facts) => (line(facts, 'tests').categories = ['diagnostics', 'nursing']),
      (facts) => (line(facts, 'tests').categories = []),
      (facts) => {
        const tests = facts.bill.lines.find((item) => item.id === 'tests');
        if (tests) tests.fact = unknown;
      },
    ];
    for (const edit of edits) expectProof(check('exempt', edit), 'itemised-bill');
  });

  it('needs proof when a separate limit covers the item, and shows that limit', () => {
    const limitOn = (category: 'implants-devices' | 'icu') => (facts: ClaimFacts) =>
      facts.policy.separateLimits.push(answered({ category, description: 'Stents: 20,000' }));
    const result = check('exempt', limitOn('implants-devices'));
    expectProof(result, 'separate-limit-terms');
    expect(result.explanation).toContain('Stents: 20,000');
    expect(check('exempt', limitOn('icu')).result).toBe('questionable');
  });

  it('needs proof when it is not known what a separate limit covers', () => {
    const result = check('exempt', (facts) => facts.policy.separateLimits.push(unknown));
    expectProof(result, 'separate-limit-terms');
  });

  it.each([answered('silent' as const), unknown])(
    'needs the full wording when the policy is $value about the item',
    (treatment) => {
      const result = check('exempt', (facts) => {
        facts.policy.ratioTreatments.diagnostics = treatment;
      });
      expectProof(result, 'full-policy-wording');
    },
  );

  it('is valid when paid is within one rupee, and questionable just past it', () => {
    expect(check('exempt', pay('exempt', 7999900))).toMatchObject({
      result: 'valid',
      questionableMinor: 0,
      validMinor: 100,
    });
    expect(check('exempt', pay('exempt', 7999899))).toMatchObject({
      result: 'questionable',
      questionableMinor: 101,
      validMinor: 0,
    });
  });

  it('is valid with a note when the insurer paid more than payable', () => {
    const result = check('linked', pay('linked', 8000000));
    expect(result).toMatchObject({ result: 'valid', questionableMinor: 0, validMinor: 4000000 });
    expect(result.explanation).toContain('paid more');
  });

  it('disputes only the part below payable', () => {
    expect(check('linked', pay('linked', 7000000))).toMatchObject({
      result: 'questionable',
      payableMinor: 7500000,
      questionableMinor: 500000,
      validMinor: 4500000,
    });
  });
});

describe('F4 room and ratio', () => {
  /** The same bill, with a policy limit at or above the daily rate. */
  const limit = (amount: number) => (facts: ClaimFacts) => {
    facts.policy.roomLimitPerDayMinor = answered(amount);
  };

  it.each([800000, 900000])('F4.5 disputes every ratio cut with a limit of %i', (amount) => {
    for (const id of ['room', 'linked', 'exempt']) {
      const result = check(id, limit(amount));
      expect(result.result).toBe('questionable');
      expect(result.questionableMinor).toBe(result.deductedMinor);
    }
  });

  it('F4.5 holds even when the policy is silent about the item', () => {
    const result = check('exempt', (facts) => {
      limit(800000)(facts);
      facts.policy.ratioTreatments.diagnostics = answered('silent');
    });
    expect(result.questionableMinor).toBe(3000000);
  });

  it('needs room details when the rate, days or limit is unknown', () => {
    const noRate: Edit = (facts) => (facts.bill.roomRatePerDayMinor = unknown);
    const noDays: Edit = (facts) => (facts.bill.roomDays = unknown);
    const noLimit: Edit = (facts) => (facts.policy.roomLimitPerDayMinor = unknown);
    for (const edit of [noRate, noDays, noLimit]) expectProof(check('room', edit), 'room-details');
    for (const edit of [noRate, noLimit]) expectProof(check('linked', edit), 'room-details');
    expect(check('exempt', noRate).result).toBe('questionable');
  });

  it('needs room details when the room charge does not match the rate and days', () => {
    expectProof(
      check('room', (facts) => (facts.bill.roomDays = answered(5))),
      'room-details',
    );
  });

  it('rounds each line half up to the paisa', () => {
    const result = check('linked', (facts) => {
      // 62.5% of 70,000.04 is 43,750.025, which rounds up to 43,750.03.
      line(facts, 'surgeon').billedMinor += 4;
      cut(facts, 'linked').deductedMinor += 4;
      facts.bill.totalMinor = answered(known(facts.bill.totalMinor) + 4);
      facts.decision.totalDeductedMinor = answered(8700004);
    });
    expect(result.payableMinor).toBe(7500003);
  });

  it('shows the clause and numbered steps behind a result', () => {
    const result = check('exempt', () => undefined);
    expect(result.clauses).toMatchObject([{ document: 'policy', page: 2, clause: '4.3' }]);
    expect(result.steps.at(-1)).toEqual({ text: 'Amount to dispute', amountMinor: 3000000 });
  });
});
