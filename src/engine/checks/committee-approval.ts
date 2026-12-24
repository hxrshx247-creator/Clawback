import type { FindingCheck } from './finding';

/** IN-COMMITTEE-01. Only ever a question, and never counted towards a dispute. */
export const checkCommitteeApproval: FindingCheck<'committee-approval'> = (facts) => {
  const { type, committeeApprovalStated } = facts.decision;
  if (type.value !== 'rejected' || committeeApprovalStated.value === true) return null;
  return {
    outcome: 'question-for-insurer',
    explanation: "The letter does not say whether the insurer's committee approved the rejection.",
    proofRequest: null,
  };
};
