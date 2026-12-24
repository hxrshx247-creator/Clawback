import type {
  BillLine,
  CalculationStep,
  ClaimFacts,
  CountryPack,
  Deduction,
  DeductionResult,
  FactSource,
  ItemCategory,
  MinorAmount,
  ProofRequest,
  RuleUse,
} from '@/schemas';
import { scaleMinor, sumMinor } from '../money';
import { rulesOfType, toRuleUse, type ConfiguredRule } from '../pack-rules';

interface LinePayable {
  payableMinor: MinorAmount;
  step: string;
  clause: FactSource | null;
}

interface Stop {
  request: ProofRequest | null;
  explanation: string;
  clause: FactSource | null;
}

interface Context {
  facts: ClaimFacts;
  bans: ConfiguredRule<'ratio-ban'>[];
  /** Collects each ban that was used, or that a silent policy made worth showing. */
  banUses: Map<string, RuleUse>;
}

function stop(
  request: ProofRequest | null,
  explanation: string,
  clause: FactSource | null = null,
): Stop {
  return { request, explanation, clause };
}

/** Room line: the lower of the daily rate and the daily limit, times the days. */
function roomPayable(line: BillLine, facts: ClaimFacts): LinePayable | Stop {
  const rate = facts.bill.roomRatePerDayMinor.value;
  const days = facts.bill.roomDays.value;
  const limit = facts.policy.roomLimitPerDayMinor;
  if (rate === null || days === null || limit.value === null) {
    return stop('room-details', 'The daily room rate, the days or the policy limit is not known.');
  }
  if (rate * days !== line.billedMinor) {
    return stop('room-details', 'The room charge does not equal the daily rate times the days.');
  }
  return {
    payableMinor: Math.min(rate, limit.value) * days,
    step: `${line.description}: the lower of the daily rate and the daily limit, times ${days} days`,
    clause: limit.source,
  };
}

/** Any other line: exempt is paid in full, and included is paid in the room ratio. */
function linkedPayable(
  line: BillLine,
  category: Exclude<ItemCategory, 'room'>,
  { facts, bans, banUses }: Context,
): LinePayable | Stop {
  const treatment = facts.policy.ratioTreatments[category];
  const full = (reason: string, clause = treatment.source): LinePayable => ({
    payableMinor: line.billedMinor,
    step: `${line.description}: ${reason}, so payable in full`,
    clause,
  });
  if (treatment.value === 'exempt') return full('your policy exempts it from the ratio');

  const covering = bans.filter((ban) => ban.config.bannedCategories.includes(category));
  const activeBan = covering.find((ban) => ban.active);
  if (activeBan) {
    banUses.set(activeBan.ruleId, toRuleUse(activeBan, true));
    return full('a rule in force forbids the ratio on it');
  }

  const rate = facts.bill.roomRatePerDayMinor.value;
  const limit = facts.policy.roomLimitPerDayMinor.value;
  // With a room inside the limit the ratio is never reached, whatever the policy says about it.
  if (rate !== null && limit !== null && rate <= limit) {
    const { source } = facts.policy.roomLimitPerDayMinor;
    return full('the room was within the limit, so no ratio applies', source);
  }
  if (treatment.value !== 'included') {
    for (const ban of covering) banUses.set(ban.ruleId, toRuleUse(ban, false));
    return stop(
      'full-policy-wording',
      `Your policy does not say whether the ratio applies to this item: ${line.description}.`,
    );
  }
  if (rate === null || limit === null) {
    return stop('room-details', 'The daily room rate or the policy limit is not known.');
  }
  return {
    payableMinor: scaleMinor(line.billedMinor, limit, rate),
    step: `${line.description}: billed amount × daily limit ÷ daily rate`,
    clause: treatment.source,
  };
}

/** Works out one bill line, or says why it cannot be worked out. */
function linePayable(line: BillLine, context: Context): LinePayable | Stop {
  const [category] = line.categories;
  if (category === undefined) throw new Error('A line without a category was not stopped earlier');
  return category === 'room'
    ? roomPayable(line, context.facts)
    : linkedPayable(line, category, context);
}

/** The rows of the decision table that end the check before any amount is worked out. */
function stopBeforeCalculation(
  deduction: Deduction,
  lines: readonly (BillLine | null)[],
  facts: ClaimFacts,
): Stop | null {
  if (deduction.reason === 'other' || deduction.reason === 'not-stated') {
    return stop('deduction-reason', 'The letter does not give a reason that Clawback can check.');
  }
  if (deduction.reason !== 'room-rent-ratio') {
    return stop(
      'full-policy-wording',
      'The insurer gave a reason other than the room-rent ratio. Clawback does not calculate it yet.',
    );
  }
  if (lines.some((line) => !line?.itemised || line.categories.length !== 1)) {
    return stop(
      'itemised-bill',
      'The bill does not show separate amounts for the items in this cut.',
    );
  }
  const categories = lines.flatMap((line) => line?.categories ?? []);
  const limit = facts.policy.separateLimits.find(
    ({ value }) => value === null || categories.includes(value.category),
  );
  if (limit) {
    return stop(
      'separate-limit-terms',
      `Your policy may have a separate limit for this item: ${limit.value?.description ?? 'details not known'}.`,
      limit.source,
    );
  }
  return null;
}

/** IN-ROOM-RATIO-01 and XM-ROOM-RATIO-01, with IN-RATIO-CIRCULAR-01 and XM-RATIO-BAN-01. */
export function checkRoomRentRatio(
  deductionId: string,
  deduction: Deduction,
  facts: ClaimFacts,
  pack: CountryPack,
): DeductionResult {
  const { paidMinor, deductedMinor } = deduction;
  const banUses = new Map<string, RuleUse>();
  const [ratioRule] = rulesOfType(pack, facts, 'room-rent-ratio');
  const base = { deductionId, billedMinor: paidMinor + deductedMinor, paidMinor, deductedMinor };

  const needsProof = ({ request, explanation, clause }: Stop): DeductionResult => ({
    ...base,
    result: 'needs-proof',
    payableMinor: null,
    validMinor: 0,
    questionableMinor: 0,
    needsProofMinor: deductedMinor,
    explanation,
    proofRequest: request,
    clauses: clause ? [clause] : [],
    rules: [...(ratioRule ? [toRuleUse(ratioRule, false)] : []), ...banUses.values()],
    steps: [{ text: 'Amount that needs proof', amountMinor: deductedMinor }],
  });

  const billLines = new Map(facts.bill.lines.map(({ id, fact }) => [id, fact.value]));
  const lines = deduction.billLineIds.map((id) => billLines.get(id) ?? null);
  const early = stopBeforeCalculation(deduction, lines, facts);
  if (early) return needsProof(early);
  if (!ratioRule?.active) {
    return needsProof(stop(null, 'The rule for this check is waiting for approval.'));
  }

  const context: Context = { facts, banUses, bans: rulesOfType(pack, facts, 'ratio-ban') };
  const steps: CalculationStep[] = [];
  const amounts: MinorAmount[] = [];
  const clauses: FactSource[] = [];
  for (const line of lines.filter((item) => item !== null)) {
    const outcome = linePayable(line, context);
    if ('request' in outcome) return needsProof(outcome);
    amounts.push(outcome.payableMinor);
    steps.push({ text: outcome.step, amountMinor: outcome.payableMinor });
    const { clause } = outcome;
    if (
      clause &&
      !clauses.some(({ page, quote }) => page === clause.page && quote === clause.quote)
    ) {
      clauses.push(clause);
    }
  }

  const payableMinor = sumMinor(amounts);
  const shortfall = payableMinor - paidMinor;
  const isQuestionable = shortfall > ratioRule.config.toleranceMinor;
  const questionableMinor = isQuestionable ? shortfall : 0;
  steps.push(
    { text: 'Payable in total', amountMinor: payableMinor },
    { text: 'Insurer paid', amountMinor: paidMinor },
    { text: 'Amount to dispute', amountMinor: questionableMinor },
  );
  let explanation = 'The policy and the rules support this cut.';
  if (isQuestionable) {
    explanation = 'This cut appears larger than the policy and the rules allow.';
  } else if (-shortfall > ratioRule.config.toleranceMinor) {
    explanation = 'The insurer paid more than the calculated amount, so nothing is disputed.';
  }
  return {
    ...base,
    result: isQuestionable ? 'questionable' : 'valid',
    payableMinor,
    validMinor: deductedMinor - questionableMinor,
    questionableMinor,
    needsProofMinor: 0,
    explanation,
    proofRequest: null,
    clauses,
    rules: [toRuleUse(ratioRule, true), ...banUses.values()],
    steps,
  };
}
