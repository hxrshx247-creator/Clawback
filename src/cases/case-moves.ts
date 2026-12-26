import { findDeadlines } from '@/engine';
import type {
  ActionLogEntry,
  Case,
  CaseState,
  CountryPack,
  IsoDate,
  Reply,
  ReplyType,
} from '@/schemas';

/** Every move a case can make. A move that is not here is refused. */
export const nextStates: Record<CaseState, readonly CaseState[]> = {
  draft: ['checked'],
  checked: ['letter-approved', 'closed'],
  'letter-approved': ['sent', 'checked'],
  sent: ['replied', 'no-reply'],
  replied: ['checked', 'sent', 'escalation-ready', 'closed'],
  'no-reply': ['replied', 'escalation-ready'],
  'escalation-ready': ['closed'],
  closed: [],
};

/** The part of a case that moves. A saved case and an unsaved one both have it. */
export type CaseProgress = Pick<
  Case,
  'state' | 'letterText' | 'letterApprovedAt' | 'letterSentOn' | 'replies' | 'actionLog'
>;

export type CaseAction =
  | { type: 'check-run' }
  | { type: 'approve-letter'; text: string }
  | { type: 'edit-letter' }
  | { type: 'mark-sent'; on: IsoDate }
  | { type: 'record-reply'; reply: Pick<Reply, 'id' | 'receivedOn' | 'type' | 'summary'> }
  | { type: 'confirm-reply'; id: string; replyType: ReplyType }
  | { type: 'discard-reply'; id: string }
  | { type: 'documents-sent' }
  | { type: 'mark-no-reply' }
  | { type: 'new-facts' }
  | { type: 'escalate' }
  | { type: 'approve-escalation' }
  | { type: 'close' };

export type MoveProblem =
  | 'move-not-allowed'
  | 'letter-not-approved'
  | 'date-in-future'
  | 'date-too-early'
  | 'reply-unknown'
  | 'too-early-for-no-reply'
  | 'route-not-open';

export interface MoveContext {
  /** The time of the action, for the log. */
  now: string;
  /** The user's own date. */
  today: IsoDate;
  pack: CountryPack;
  decisionDate: IsoDate | null;
}

export type MoveOutcome =
  { ok: true; progress: CaseProgress } | { ok: false; problem: MoveProblem };

export function newProgress(actionLog: ActionLogEntry[] = []): CaseProgress {
  return {
    state: 'draft',
    letterText: null,
    letterApprovedAt: null,
    letterSentOn: null,
    replies: [],
    actionLog,
  };
}

/** Applies one user action, or says why it is refused. Never changes the case it was given. */
export function moveCase(
  current: CaseProgress,
  action: CaseAction,
  { now, today, pack, decisionDate }: MoveContext,
): MoveOutcome {
  const refuse = (problem: MoveProblem): MoveOutcome => ({ ok: false, problem });
  const save = (
    log: ActionLogEntry['action'],
    change: Partial<CaseProgress>,
    affectedIds: string[] = [],
  ): MoveOutcome => {
    const { state = current.state } = change;
    if (state !== current.state && !nextStates[current.state].includes(state)) {
      return refuse('move-not-allowed');
    }
    const entry: ActionLogEntry = { at: now, actor: 'user', action: log, affectedIds };
    return {
      ok: true,
      progress: { ...current, ...change, actionLog: [...current.actionLog, entry] },
    };
  };
  const { state, letterSentOn: sentOn, replies } = current;
  const noLetter = { letterText: null, letterApprovedAt: null };

  switch (action.type) {
    case 'check-run':
      // Checking again before a letter is approved is not a move.
      if (!['draft', 'checked', 'letter-approved'].includes(state))
        return refuse('move-not-allowed');
      return save('check-run', { state: 'checked', ...noLetter });
    case 'approve-letter':
      if (state !== 'checked') return refuse('move-not-allowed');
      return save('letter-approved', {
        state: 'letter-approved',
        letterText: action.text,
        letterApprovedAt: now,
      });
    case 'edit-letter':
      if (state !== 'letter-approved') return refuse('move-not-allowed');
      return save('letter-approval-cleared', { state: 'checked', ...noLetter });
    case 'mark-sent':
      if (current.letterText === null || current.letterApprovedAt === null) {
        return refuse('letter-not-approved');
      }
      if (state !== 'letter-approved') return refuse('move-not-allowed');
      if (action.on > today) return refuse('date-in-future');
      if (decisionDate !== null && action.on < decisionDate) return refuse('date-too-early');
      return save('letter-sent', { state: 'sent', letterSentOn: action.on });
    case 'record-reply': {
      if (state !== 'sent' && state !== 'no-reply') return refuse('move-not-allowed');
      const { receivedOn, id } = action.reply;
      if (receivedOn > today) return refuse('date-in-future');
      if (sentOn === null || receivedOn < sentOn) return refuse('date-too-early');
      const others = replies.filter(({ confirmedAt }) => confirmedAt !== null);
      const reply: Reply = { ...action.reply, confirmedAt: null };
      return save('reply-recorded', { replies: [...others, reply] }, [id]);
    }
    case 'confirm-reply': {
      const waiting = replies.some(({ id, confirmedAt }) => id === action.id && !confirmedAt);
      if (!waiting) return refuse('reply-unknown');
      const confirmed = replies.map((reply) =>
        reply.id === action.id ? { ...reply, type: action.replyType, confirmedAt: now } : reply,
      );
      return save('reply-confirmed', { state: 'replied', replies: confirmed }, [action.id]);
    }
    case 'discard-reply':
      return {
        ok: true,
        progress: {
          ...current,
          replies: replies.filter(
            ({ id, confirmedAt }) => id !== action.id || confirmedAt !== null,
          ),
        },
      };
    case 'documents-sent':
      if (state !== 'replied' || replies.at(-1)?.type !== 'documents-requested') {
        return refuse('move-not-allowed');
      }
      return save('state-changed', { state: 'sent' });
    case 'mark-no-reply': {
      if (state !== 'sent' || sentOn === null) return refuse('move-not-allowed');
      const { replyTarget } = findDeadlines(sentOn, replies, pack);
      if (replyTarget && today <= replyTarget.date) return refuse('too-early-for-no-reply');
      return save('state-changed', { state: 'no-reply' });
    }
    case 'new-facts':
      if (state !== 'replied') return refuse('move-not-allowed');
      return save('state-changed', {
        state: 'checked',
        letterSentOn: null,
        replies: [],
        ...noLetter,
      });
    case 'escalate': {
      if (!nextStates[state].includes('escalation-ready')) return refuse('move-not-allowed');
      const route = sentOn && findDeadlines(sentOn, replies, pack).escalation;
      if (!route || today < route.opensOn) return refuse('route-not-open');
      return save('escalation-created', { state: 'escalation-ready' });
    }
    case 'approve-escalation':
      if (state !== 'escalation-ready') return refuse('move-not-allowed');
      return save('escalation-approved', {});
    case 'close':
      if (state === 'closed') return refuse('move-not-allowed');
      return save('state-changed', { state: 'closed' });
  }
}
