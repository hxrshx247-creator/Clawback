import type { CheckReport, ClaimFacts, CountryPack, DeductionResult } from '@/schemas';
import { checkRoomRentRatio } from './checks/room-rent-ratio';
import { findClaimIssues } from './claim-findings';
import { sumMinor } from './money';
import {
  findTotalsDifferences,
  findUnansweredFacts,
  type TotalsDifference,
} from './ready-to-check';

export const engineVersion = '1.1.0';

export type CheckOutcome =
  | { ok: true; report: CheckReport }
  | { ok: false; code: 'facts-unconfirmed'; paths: string[] }
  | { ok: false; code: 'totals-disagree'; differences: TotalsDifference[] };

/** Checks one claim. The same facts and pack always give the same outcome. */
export function checkClaim(facts: ClaimFacts, pack: CountryPack): CheckOutcome {
  const paths = findUnansweredFacts(facts);
  if (paths.length > 0) return { ok: false, code: 'facts-unconfirmed', paths };
  const differences = findTotalsDifferences(facts);
  if (differences.length > 0) return { ok: false, code: 'totals-disagree', differences };

  const { type, deductions: cuts, totalPaidMinor } = facts.decision;
  const deductions = cuts.flatMap(({ id, fact }) =>
    fact.value ? [checkRoomRentRatio(id, fact.value, facts, pack)] : [],
  );
  const findings = findClaimIssues(facts, pack);
  const total = (key: 'deductedMinor' | 'validMinor' | 'questionableMinor' | 'needsProofMinor') =>
    sumMinor(deductions.map((item: DeductionResult) => item[key]));
  const wasSettled = type.value !== 'rejected' && type.value !== 'documents-requested';

  return {
    ok: true,
    report: {
      engineVersion,
      packId: pack.id,
      packVersion: pack.version,
      deductions,
      findings,
      totals: wasSettled
        ? {
            billedMinor: facts.bill.totalMinor.value,
            paidMinor: totalPaidMinor.value,
            deductedMinor: total('deductedMinor'),
            validMinor: total('validMinor'),
            questionableMinor: total('questionableMinor'),
            needsProofMinor: total('needsProofMinor'),
          }
        : null,
      canDispute: [
        ...deductions.map((item) => item.result),
        ...findings.map((item) => item.outcome),
      ].includes('questionable'),
    },
  };
}
