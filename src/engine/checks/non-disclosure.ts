import { addMonths } from '../dates';
import { needsProof, questionable, type FindingCheck } from './finding';

/** IN-NON-DISCLOSURE-01. */
export const checkNonDisclosure: FindingCheck<'non-disclosure'> = (facts, { coverMonths }) => {
  const { decision, policy } = facts;
  if (!decision.rejectionReasons.some(({ value }) => value?.kind === 'non-disclosure')) return null;
  if (decision.fraudAlleged.value !== false) {
    return needsProof('fraud-evidence', 'Fraud is alleged or may be, and the rule excepts it.');
  }
  if (policy.continuousCoverStart.value === null) {
    return needsProof('cover-start-date', 'The date your continuous cover began is not known.');
  }
  if (policy.coverHadGap.value !== false) {
    return needsProof('cover-history', 'Your cover had a gap, or may have had one.');
  }
  if (decision.admissionDate.value === null) {
    return needsProof('admission-date', 'The admission date is not known.');
  }
  if (decision.decisionDate.value === null) {
    return needsProof('decision-date', 'The date of the decision is not known.');
  }
  const completeOn = addMonths(policy.continuousCoverStart.value, coverMonths);
  const atAdmission = decision.admissionDate.value >= completeOn;
  const atDecision = decision.decisionDate.value >= completeOn;
  if (atAdmission && atDecision) {
    return questionable(
      `Non-disclosure was raised after ${coverMonths} months of continuous cover, and no fraud is alleged.`,
    );
  }
  if (!atAdmission && !atDecision) return null;
  return needsProof(
    'cover-history',
    `Only one of the admission and decision dates is after ${coverMonths} months of cover.`,
  );
};
