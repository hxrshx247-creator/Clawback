import { needsProof, questionable, type FindingCheck } from './finding';

/** IN-POLICY-CLAUSE-01. */
export const checkNoPolicyClause: FindingCheck<'no-policy-clause'> = (facts) => {
  const { type, deductions, clausesCited, mentionsAnnexure, noOtherLetter } = facts.decision;
  const wasCut = deductions.some(({ fact }) => (fact.value?.deductedMinor ?? 0) > 0);
  if (type.value === null && !wasCut) {
    return needsProof('decision-type', 'It is not known whether the claim was rejected or cut.');
  }
  if (type.value !== 'rejected' && !wasCut) return null;

  const isCited =
    clausesCited.some(({ value }) => value !== null) ||
    deductions.some(({ fact }) => typeof fact.value?.clauseCited === 'string');
  if (isCited) return null;
  if (mentionsAnnexure.value !== false || noOtherLetter.value !== true) {
    return needsProof('annexure', 'The clause may be in an annexure or another letter.');
  }
  return questionable('The letter does not name the policy term behind the decision.');
};
