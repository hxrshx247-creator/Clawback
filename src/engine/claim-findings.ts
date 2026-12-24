import type { ClaimFacts, ClaimFinding, CountryPack } from '@/schemas';
import { checkCommitteeApproval } from './checks/committee-approval';
import { needsProof, type FindingCheck, type Opinion } from './checks/finding';
import { checkMissingDocuments } from './checks/missing-documents';
import { checkNoPolicyClause } from './checks/no-policy-clause';
import { checkNonDisclosure } from './checks/non-disclosure';
import { rulesOfType } from './pack-rules';
import type { RuleOnDate } from './rule-version';

/** Limits an opinion to what the rule can support on the date of the decision. */
function withinRuleDates(opinion: Opinion, { active, status }: RuleOnDate) {
  if (active) return opinion;
  // The committee question needs a rule in force. It is never a request for proof.
  if (opinion.outcome === 'question-for-insurer') return null;
  if (status === 'date-unknown') {
    return needsProof('decision-date', 'The date of the decision is not known.');
  }
  if (status === 'not-yet-in-force') {
    return needsProof('earlier-rule', 'The decision was made before this rule came into force.');
  }
  return null;
}

export function findClaimIssues(facts: ClaimFacts, pack: CountryPack): ClaimFinding[] {
  const run = <T extends ClaimFinding['check']>(type: T, check: FindingCheck<T>): ClaimFinding[] =>
    rulesOfType(pack, facts, type).flatMap((rule) => {
      const opinion = check(facts, rule.config);
      const finding = opinion && withinRuleDates(opinion, rule);
      if (!finding) return [];
      const { ruleId, version, status } = rule;
      return [{ ruleId, ruleVersion: version.version, status, check: type, ...finding }];
    });
  return [
    ...run('missing-documents', checkMissingDocuments),
    ...run('non-disclosure', checkNonDisclosure),
    ...run('no-policy-clause', checkNoPolicyClause),
    ...run('committee-approval', checkCommitteeApproval),
  ];
}
