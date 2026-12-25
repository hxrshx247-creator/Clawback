import {
  formatAmount,
  type CheckReport,
  type Currency,
  type ProofRequest,
  type RuleStatus,
  type SourceDocument,
  type TriggerDate,
} from '@/schemas';

export const documentNames: Record<SourceDocument, string> = {
  policy: 'Policy',
  bill: 'Hospital bill',
  'insurer-letter': 'Insurer’s letter',
};

/** An icon and a word, so nothing depends on colour. */
export const resultNames = {
  valid: { icon: '✓', name: 'Valid' },
  questionable: { icon: '!', name: 'Questionable' },
  'needs-proof': { icon: '?', name: 'Needs proof' },
  'question-for-insurer': { icon: '?', name: 'Question for the insurer' },
} as const;

/** The one thing to provide next. */
export const proofTexts: Record<ProofRequest, string> = {
  'deduction-reason': 'Ask the insurer to give the reason for this cut in writing.',
  'itemised-bill': 'Ask the hospital for an itemised bill with a separate amount for each charge.',
  'separate-limit-terms': 'Find the page of your policy that sets the separate limit.',
  'full-policy-wording': 'Ask the insurer for the full policy wording.',
  'room-details': 'Find the daily room rate, the number of days and the room limit in your policy.',
  'cover-start-date': 'Find the first policy schedule that shows when your cover began.',
  'cover-history': 'Gather your renewal schedules, which show whether cover ran without a break.',
  'fraud-evidence': 'Ask the insurer for the evidence behind its claim of fraud.',
  annexure: 'Find the annexure or the other letter that came with the decision.',
  'missing-document-names': 'Ask the insurer to name each document it says is missing.',
  'user-held-documents': 'Send the insurer the paper that only you have, and keep proof.',
  'decision-type': 'Find the insurer’s final decision letter.',
  'decision-date': 'Find the date on the insurer’s decision.',
  'admission-date': 'Find the admission date on the discharge summary.',
  'earlier-rule': 'Find out which rules applied on the date of the decision.',
};

export const ruleStatusNames: Record<RuleStatus, string> = {
  'in-force': 'In force for this claim',
  superseded: 'Superseded, so not used',
  removed: 'Removed, so not used',
  'not-yet-in-force': 'Not yet in force, so not used',
  'awaiting-approval': 'Waiting for approval, so not used',
  'policy-wording-only': 'Your own policy wording',
  'date-unknown': 'Not used, because a date is not known',
};

/** Says plainly when an AI did the comparing. A person's approval is a separate line. */
export const checkerName = (by: string) => (by === 'Claude' ? 'An AI model, Claude,' : by);

export const triggerNames: Record<TriggerDate, string> = {
  'policy-period-start': 'the start of the policy period',
  admission: 'the admission date',
  'insurer-decision': 'the date of the insurer’s decision',
  'complaint-sent': 'the date the complaint was sent',
};

export const findingTitles = {
  'missing-documents': 'Rejected for missing documents',
  'non-disclosure': 'Rejected for something not declared',
  'no-policy-clause': 'No policy clause was cited',
  'committee-approval': 'Committee approval is not mentioned',
} as const;

/** The headline and one sentence under it. It reports the check and promises nothing. */
export function summarise(report: CheckReport, currency: Currency) {
  const { totals, findings, canDispute } = report;
  const money = (minor: number) => formatAmount(minor, currency);
  const questions = findings.filter(({ outcome }) => outcome === 'questionable').length;
  if (!totals) {
    return {
      title: canDispute ? 'You can question this decision' : 'Nothing to dispute yet',
      detail: 'The decision covers the whole claim, so no amount was calculated.',
    };
  }
  if (totals.questionableMinor > 0) {
    return {
      title: `You can question ${money(totals.questionableMinor)}`,
      detail: `The insurer cut ${money(totals.deductedMinor)} in all. This much of it appears to go beyond what the policy and the rules allow.`,
    };
  }
  if (questions > 0) {
    return {
      title: 'You can question this decision',
      detail: 'No amount looks wrong, but there is a point about the claim as a whole.',
    };
  }
  if (totals.needsProofMinor > 0) {
    return {
      title: `${money(totals.needsProofMinor)} still needs proof`,
      detail: 'There is nothing to dispute yet. See below for what to find next.',
    };
  }
  return {
    title: 'There is nothing to dispute',
    detail:
      totals.deductedMinor > 0
        ? `The policy and the rules support the whole ${money(totals.deductedMinor)} cut.`
        : 'The insurer did not cut anything.',
  };
}
