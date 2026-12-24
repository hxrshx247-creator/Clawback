import { describe, expect, it } from 'vitest';
import { checkClaim } from '@/engine';
import { addMonths } from '@/engine/dates';
import type { ClaimFacts } from '@/schemas';
import { answered, known, packAsApproved, readFacts, unknown } from '../support/demo-cases';

function check(edit: (facts: ClaimFacts) => void, caseId = 'd1') {
  const facts = readFacts(caseId);
  edit(facts);
  return checkClaim(facts, packAsApproved('india'));
}

describe('F3 facts before a check', () => {
  it('F3.1 refuses a required fact that is only extracted or missing', () => {
    expect(check(({ bill }) => (bill.roomDays.status = 'extracted'))).toEqual({
      ok: false,
      code: 'facts-unconfirmed',
      paths: ['bill.roomDays'],
    });
    const missing = check(({ policy }) => {
      policy.periodStart = { value: null, status: 'missing', source: null };
      policy.separateLimits.push({ value: null, status: 'missing', source: null });
    });
    expect(missing).toMatchObject({ paths: ['policy.periodStart', 'policy.separateLimits.0'] });
  });

  it('F3.4 asks for cover dates only when non-disclosure was raised', () => {
    expect(readFacts('d1').policy.continuousCoverStart.status).toBe('missing');
    expect(check(() => undefined).ok).toBe(true);
    const missing = { value: null, status: 'missing', source: null } as const;
    expect(check(({ policy }) => (policy.continuousCoverStart = missing), 'd6')).toMatchObject({
      paths: ['policy.continuousCoverStart'],
    });
  });

  it('asks about another letter only when no clause is cited', () => {
    const uncited = check(({ decision }) => {
      for (const { fact } of decision.deductions) if (fact.value) fact.value.clauseCited = null;
    });
    expect(uncited).toMatchObject({ paths: ['decision.noOtherLetter'] });
  });

  it('refuses a cut whose amount is unknown', () => {
    const outcome = check(({ decision }) => {
      const [first] = decision.deductions;
      if (first) first.fact = unknown;
    });
    expect(outcome).toMatchObject({ paths: ['decision.deductions.room'] });
  });
});

describe('F3.2 totals', () => {
  it.each([
    [
      'bill-lines',
      ({ bill }: ClaimFacts) => {
        const [first] = bill.lines;
        if (first) known(first.fact).billedMinor += 100;
      },
    ],
    [
      'paid-and-deducted',
      ({ decision }: ClaimFacts) => (decision.totalPaidMinor = answered(14500100)),
    ],
    [
      'deductions',
      ({ decision }: ClaimFacts) => {
        decision.totalPaidMinor = answered(14499900);
        decision.totalDeductedMinor = answered(8700100);
      },
    ],
  ])('blocks a one-rupee mismatch in %s and gives the amounts', (where, edit) => {
    const outcome = check(edit);
    if (outcome.ok || outcome.code !== 'totals-disagree') throw new Error('Expected a mismatch');
    const difference = outcome.differences.find((item) => item.where === where);
    expect(Math.abs((difference?.expectedMinor ?? 0) - (difference?.actualMinor ?? 0))).toBe(100);
  });

  it('names a deduction that disagrees with its own bill lines', () => {
    const outcome = check(({ decision }) => {
      const [room, linked] = decision.deductions;
      if (!room || !linked) throw new Error('Missing deductions');
      known(room.fact).paidMinor += 100;
      known(linked.fact).paidMinor -= 100;
    });
    expect(outcome).toMatchObject({
      differences: [
        { where: 'deduction', deductionId: 'room', expectedMinor: 3200100, actualMinor: 3200000 },
        { where: 'deduction', deductionId: 'linked' },
      ],
    });
  });

  it('F3.3 accepts an unknown total and never replaces it with a value', () => {
    const outcome = check(({ bill, decision }) => {
      bill.totalMinor = unknown;
      decision.totalPaidMinor = unknown;
    });
    expect(outcome.ok && outcome.report.totals).toMatchObject({
      billedMinor: null,
      paidMinor: null,
      deductedMinor: 8700000,
    });
  });
});

describe('calendar months', () => {
  it.each([
    ['2026-01-31', 1, '2026-02-28'],
    ['2028-01-31', 1, '2028-02-29'],
    ['2024-02-29', 60, '2029-02-28'],
    ['2026-12-15', 1, '2027-01-15'],
    ['2026-03-31', 12, '2027-03-31'],
  ])('%s plus %i months is %s', (date, months, expected) => {
    expect(addMonths(date, months)).toBe(expected);
  });
});
