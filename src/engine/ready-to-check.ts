import type { ClaimFacts, Fact, MinorAmount } from '@/schemas';
import { sumMinor } from './money';

export interface TotalsDifference {
  where: 'bill-lines' | 'paid-and-deducted' | 'deductions' | 'deduction';
  /** Set when one deduction disagrees with its own bill lines. */
  deductionId: string | null;
  expectedMinor: MinorAmount;
  actualMinor: MinorAmount;
}

/** True once the user has confirmed a fact, corrected it, or said they do not know it. */
function isAnswered(fact: Fact<unknown>): boolean {
  return fact.status !== 'extracted' && fact.status !== 'missing';
}

/** The facts the checks need for this claim, with their paths. */
function requiredFacts(facts: ClaimFacts): [string, Fact<unknown>][] {
  const { policy, bill, decision } = facts;
  const required: [string, Fact<unknown>][] = [
    ['policy.periodStart', policy.periodStart],
    ['policy.roomLimitPerDayMinor', policy.roomLimitPerDayMinor],
    ...Object.entries(policy.ratioTreatments).map(([category, fact]): [string, Fact<unknown>] => [
      `policy.ratioTreatments.${category}`,
      fact,
    ]),
    ...policy.separateLimits.map((fact, index): [string, Fact<unknown>] => [
      `policy.separateLimits.${index}`,
      fact,
    ]),
    ['bill.totalMinor', bill.totalMinor],
    ['bill.roomRatePerDayMinor', bill.roomRatePerDayMinor],
    ['bill.roomDays', bill.roomDays],
    ...bill.lines.map(({ id, fact }): [string, Fact<unknown>] => [`bill.lines.${id}`, fact]),
    ['decision.type', decision.type],
    ['decision.decisionDate', decision.decisionDate],
    ['decision.admissionDate', decision.admissionDate],
    ...decision.deductions.map(({ id, fact }): [string, Fact<unknown>] => [
      `decision.deductions.${id}`,
      fact,
    ]),
    ...(['rejectionReasons', 'missingDocuments', 'clausesCited'] as const).flatMap((key) =>
      decision[key].map((fact, index): [string, Fact<unknown>] => [
        `decision.${key}.${index}`,
        fact,
      ]),
    ),
    ['decision.mentionsAnnexure', decision.mentionsAnnexure],
    ['decision.fraudAlleged', decision.fraudAlleged],
    ['decision.committeeApprovalStated', decision.committeeApprovalStated],
  ];
  if (decision.type.value !== 'documents-requested') {
    required.push(
      ['decision.totalPaidMinor', decision.totalPaidMinor],
      ['decision.totalDeductedMinor', decision.totalDeductedMinor],
    );
  }
  if (decision.rejectionReasons.some(({ value }) => value?.kind === 'non-disclosure')) {
    required.push(
      ['policy.continuousCoverStart', policy.continuousCoverStart],
      ['policy.coverHadGap', policy.coverHadGap],
    );
  }
  const citesClause =
    decision.clausesCited.length > 0 ||
    decision.deductions.some(({ fact }) => typeof fact.value?.clauseCited === 'string');
  if (!citesClause && decision.type.value !== 'documents-requested') {
    required.push(['decision.noOtherLetter', decision.noOtherLetter]);
  }
  return required;
}

export function findRequiredFacts(facts: ClaimFacts): string[] {
  return requiredFacts(facts).map(([path]) => path);
}

/** Paths of the facts the checks need and the user has not answered yet. */
export function findUnansweredFacts(facts: ClaimFacts): string[] {
  const unanswered = requiredFacts(facts)
    .filter(([, fact]) => !isAnswered(fact))
    .map(([path]) => path);
  // A cut without an amount cannot be reported at all, so "I don't know" is not enough here.
  const unknownCuts = facts.decision.deductions
    .filter(({ fact }) => fact.status === 'unknown')
    .map(({ id }) => `decision.deductions.${id}`);
  return [...unanswered, ...unknownCuts];
}

/** Totals that disagree, to the last minor unit. Skips a comparison with an unknown amount. */
export function findTotalsDifferences(facts: ClaimFacts): TotalsDifference[] {
  const { bill, decision } = facts;
  const differences: TotalsDifference[] = [];
  const compare = (
    where: TotalsDifference['where'],
    expected: MinorAmount | null,
    parts: readonly (MinorAmount | null | undefined)[],
    deductionId: string | null = null,
  ) => {
    const known = parts.filter((part) => typeof part === 'number');
    if (expected === null || known.length < parts.length) return;
    const actualMinor = sumMinor(known);
    if (actualMinor !== expected) {
      differences.push({ where, deductionId, expectedMinor: expected, actualMinor });
    }
  };

  const lineAmounts = new Map(bill.lines.map(({ id, fact }) => [id, fact.value?.billedMinor]));
  compare('bill-lines', bill.totalMinor.value, [...lineAmounts.values()]);
  if (decision.type.value === 'documents-requested') return differences;

  compare('paid-and-deducted', bill.totalMinor.value, [
    decision.totalPaidMinor.value,
    decision.totalDeductedMinor.value,
  ]);
  if (decision.type.value === 'rejected') return differences;

  compare(
    'deductions',
    decision.totalDeductedMinor.value,
    decision.deductions.map(({ fact }) => fact.value?.deductedMinor),
  );
  for (const { id, fact } of decision.deductions) {
    if (fact.value === null) continue;
    compare(
      'deduction',
      fact.value.paidMinor + fact.value.deductedMinor,
      fact.value.billLineIds.map((lineId) => lineAmounts.get(lineId)),
      id,
    );
  }
  return differences;
}
