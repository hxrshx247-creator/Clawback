import { describe, expect, it } from 'vitest';
import {
  moveCase,
  newProgress,
  nextStates,
  type CaseAction,
  type CaseProgress,
  type MoveContext,
} from '@/cases';
import { caseStateSchema, type CaseState, type ReplyType } from '@/schemas';
import { packAsApproved } from '../support/demo-cases';

const context: MoveContext = {
  now: '2026-12-24T10:00:00.000Z',
  today: '2026-12-24',
  pack: packAsApproved('india'),
  decisionDate: '2026-09-07',
};

function play(actions: CaseAction[], change: Partial<MoveContext> = {}): CaseProgress {
  return actions.reduce((current, action) => {
    const outcome = moveCase(current, action, { ...context, ...change });
    if (!outcome.ok) throw new Error(`${action.type}: ${outcome.problem}`);
    return outcome.progress;
  }, newProgress());
}

function problemOf(current: CaseProgress, action: CaseAction, change: Partial<MoveContext> = {}) {
  const outcome = moveCase(current, action, { ...context, ...change });
  return outcome.ok ? null : outcome.problem;
}

const approve: CaseAction[] = [{ type: 'check-run' }, { type: 'approve-letter', text: 'Letter' }];
const send = (on = '2026-09-10'): CaseAction[] => [...approve, { type: 'mark-sent', on }];
const answer = (type: ReplyType, receivedOn = '2026-09-20'): CaseAction[] => [
  { type: 'record-reply', reply: { id: 'r1', receivedOn, type, summary: '' } },
  { type: 'confirm-reply', id: 'r1', replyType: type },
];

const pathTo: Record<CaseState, CaseAction[]> = {
  draft: [],
  checked: [{ type: 'check-run' }],
  'letter-approved': approve,
  sent: send(),
  replied: [...send(), ...answer('documents-requested')],
  'no-reply': [...send(), { type: 'mark-no-reply' }],
  'escalation-ready': [...send(), ...answer('rejected'), { type: 'escalate' }],
  closed: [...send(), ...answer('accepted'), { type: 'close' }],
};

describe('F9 case moves', () => {
  it('F9.1 reaches every state, and only by moves in the table', () => {
    const actions: CaseAction[] = [
      { type: 'check-run' },
      { type: 'approve-letter', text: 'Letter' },
      { type: 'edit-letter' },
      { type: 'mark-sent', on: '2026-09-10' },
      ...answer('rejected', '2026-10-20'),
      { type: 'documents-sent' },
      { type: 'mark-no-reply' },
      { type: 'new-facts' },
      { type: 'escalate' },
      { type: 'approve-escalation' },
      { type: 'close' },
    ];
    for (const state of caseStateSchema.options) {
      const start = play(pathTo[state]);
      expect(start.state).toBe(state);
      for (const action of actions) {
        const outcome = moveCase(start, action, context);
        if (!outcome.ok || outcome.progress.state === state) continue;
        expect(nextStates[state], `${state} by ${action.type}`).toContain(outcome.progress.state);
      }
    }
    for (const action of actions) expect(problemOf(play(pathTo.closed), action)).not.toBeNull();
  });

  it('F9.2 needs an approved letter and a real date to mark a case as sent', () => {
    const checked = play(pathTo.checked);
    const mark = (on: string): CaseAction => ({ type: 'mark-sent', on });
    expect(problemOf(checked, mark('2026-09-10'))).toBe('letter-not-approved');
    const ready = play(approve);
    expect(problemOf(ready, mark('2026-12-25'))).toBe('date-in-future');
    expect(problemOf(ready, mark('2026-09-06'))).toBe('date-too-early');
    expect(problemOf(ready, mark('2026-09-07'))).toBeNull();
    const edited = play([...approve, { type: 'edit-letter' }]);
    expect(problemOf(edited, mark('2026-09-10'))).toBe('letter-not-approved');
  });

  it('F9.3 opens the route for a letter of 31 January on the last day of February', () => {
    const early = { today: '2026-02-27', decisionDate: '2026-01-20' };
    const waiting = play([...send('2026-01-31'), { type: 'mark-no-reply' }], early);
    expect(problemOf(waiting, { type: 'escalate' }, early)).toBe('route-not-open');
    const onTheDay = { ...early, today: '2026-02-28' };
    expect(problemOf(waiting, { type: 'escalate' }, onTheDay)).toBeNull();
  });

  it('F9.4 leaves the state alone until the user confirms a reply', () => {
    const sent = play(send());
    const [record, confirm] = answer('rejected');
    if (!record || !confirm) throw new Error('Two actions expected');
    const recorded = moveCase(sent, record, context);
    if (!recorded.ok) throw new Error('The reply should be recorded');
    expect(recorded.progress.state).toBe('sent');
    expect(problemOf(sent, confirm)).toBe('reply-unknown');
    const discarded = moveCase(recorded.progress, { type: 'discard-reply', id: 'r1' }, context);
    expect(discarded.ok && discarded.progress.replies).toEqual([]);
  });

  it('refuses a reply dated before the letter or in the future', () => {
    const sent = play(send());
    const [before] = answer('rejected', '2026-09-09');
    const [future] = answer('rejected', '2026-12-25');
    expect(before && problemOf(sent, before)).toBe('date-too-early');
    expect(future && problemOf(sent, future)).toBe('date-in-future');
  });

  it('gives the insurer until the target date before “no reply”', () => {
    const today = '2026-09-24';
    const sent = play(send(), { today });
    expect(problemOf(sent, { type: 'mark-no-reply' }, { today })).toBe('too-early-for-no-reply');
    expect(problemOf(sent, { type: 'mark-no-reply' }, { today: '2026-09-25' })).toBeNull();
  });

  it('goes back to waiting after documents are sent, and starts clean with new facts', () => {
    expect(play([...pathTo.replied, { type: 'documents-sent' }]).state).toBe('sent');
    const refused = play([...send(), ...answer('rejected')]);
    expect(problemOf(refused, { type: 'documents-sent' })).toBe('move-not-allowed');
    expect(play([...pathTo.replied, { type: 'new-facts' }])).toMatchObject({
      state: 'checked',
      letterText: null,
      letterSentOn: null,
      replies: [],
    });
  });

  it('F9.6 logs each step once, with ids only', () => {
    const { actionLog } = play([
      ...pathTo['escalation-ready'],
      { type: 'approve-escalation' },
      { type: 'close' },
    ]);
    expect(actionLog.map(({ action }) => action)).toEqual([
      'check-run',
      'letter-approved',
      'letter-sent',
      'reply-recorded',
      'reply-confirmed',
      'escalation-created',
      'escalation-approved',
      'state-changed',
    ]);
    expect(JSON.stringify(actionLog)).not.toContain('Letter"');
  });
});
