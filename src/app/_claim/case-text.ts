import type { EscalationFile, EscalationWarning, MoveProblem } from '@/cases';
import type { ActionLogEntry, CaseState, ReplyType } from '@/schemas';

export const stateNames: Record<CaseState, string> = {
  draft: 'Not checked yet',
  checked: 'Checked',
  'letter-approved': 'Letter approved',
  sent: 'Waiting for the insurer',
  replied: 'The insurer replied',
  'no-reply': 'The insurer has not replied',
  'escalation-ready': 'Ready to take further',
  closed: 'Closed',
};

export const replyNames: Record<ReplyType, string> = {
  accepted: 'They agreed to pay what I asked',
  'partly-accepted': 'They agreed to part of it',
  rejected: 'They refused',
  'documents-requested': 'They asked for documents',
  'no-decision': 'They wrote, but decided nothing',
};

export const problemTexts: Record<MoveProblem, string> = {
  'move-not-allowed': 'That step is not possible at this point in the case.',
  'letter-not-approved': 'Approve the letter first.',
  'date-in-future': 'That date is in the future.',
  'date-too-early': 'That date is too early for this step.',
  'reply-unknown': 'That reply is no longer here. Enter it again.',
  'too-early-for-no-reply': 'The insurer still has time to answer.',
  'route-not-open': 'It is too early to take this further.',
};

export const logNames: Record<ActionLogEntry['action'], string> = {
  'facts-read': 'Documents read',
  'fact-edited': 'Fact changed',
  'facts-confirmed': 'Facts confirmed',
  'check-run': 'Decision checked',
  'letter-approved': 'Letter approved',
  'letter-approval-cleared': 'Letter edited, approval removed',
  'letter-sent': 'Marked as sent',
  'reply-recorded': 'Reply entered',
  'reply-confirmed': 'Reply confirmed',
  'state-changed': 'Case moved on',
  'escalation-created': 'File for the next step created',
  'escalation-approved': 'File approved',
};

export const timelineNames: Record<EscalationFile['timeline'][number]['event'], string> = {
  admission: 'Admitted to hospital',
  decision: 'Insurer’s decision',
  'letter-sent': 'Complaint sent to the insurer',
  reply: 'Insurer replied',
  opens: 'Complaint can go further from this date',
};

export const attachmentNames: Record<EscalationFile['attachments'][number], string> = {
  policy: 'Policy',
  bill: 'Itemised hospital bill',
  'decision-letter': 'Insurer’s decision letter',
  complaint: 'The complaint you sent',
  'proof-of-sending': 'Proof of the date you sent it',
  reply: 'Every reply from the insurer',
};

export function warningText(warning: EscalationWarning, authority: string): string {
  switch (warning) {
    case 'above-cap':
      return `The amount is above the most the ${authority} can award.`;
    case 'window-closed':
      return `The time limit for the ${authority} has passed. Ask whether a late complaint can be excused.`;
    case 'in-court':
      return `The ${authority} cannot take a dispute that is already before a court, consumer forum or arbitrator.`;
  }
}
