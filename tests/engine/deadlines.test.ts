import { describe, expect, it } from 'vitest';
import { findDeadlines, ruleHistory } from '@/engine';
import { findPack } from '@/packs';
import type { Reply, ReplyType } from '@/schemas';
import { approved, packAsApproved, ruleIn } from '../support/demo-cases';

const india = packAsApproved('india');

function reply(type: ReplyType, receivedOn: string, confirmed = true): Reply {
  const confirmedAt = confirmed ? '2026-12-24T10:00:00.000Z' : null;
  return { id: `r-${receivedOn}`, type, receivedOn, summary: '', confirmedAt };
}

describe('F9 deadlines', () => {
  it.each([
    // sent, reply target, opens, closes
    ['2026-01-31', '2026-02-14', '2026-02-28', '2027-02-28'],
    ['2028-01-31', '2028-02-14', '2028-02-29', '2029-02-28'],
    ['2026-09-10', '2026-09-24', '2026-10-10', '2027-10-10'],
    ['2026-12-20', '2027-01-03', '2027-01-20', '2028-01-20'],
  ])('counts from %s', (sentOn, target, opensOn, closesOn) => {
    const found = findDeadlines(sentOn, [], india);
    expect(found.replyTarget?.date).toBe(target);
    expect(found.escalation).toMatchObject({ opensOn, closesOn, because: 'no-reply' });
    expect(found.cap?.maximumMinor).toBe(500000000);
  });

  it.each(['rejected', 'partly-accepted'] as const)(
    'opens at once when the reply is %s',
    (type) => {
      const { escalation } = findDeadlines('2026-09-10', [reply(type, '2026-09-20')], india);
      expect(escalation).toMatchObject({
        opensOn: '2026-09-20',
        closesOn: '2027-09-20',
        because: 'reply',
      });
    },
  );

  it('keeps the earlier opening date when a refusal comes late', () => {
    const { escalation } = findDeadlines('2026-09-10', [reply('rejected', '2026-11-01')], india);
    expect(escalation).toMatchObject({ opensOn: '2026-10-10', closesOn: '2027-10-10' });
  });

  it.each(['documents-requested', 'no-decision'] as const)(
    'still waits a month after %s',
    (type) => {
      const { escalation } = findDeadlines('2026-09-10', [reply(type, '2026-09-20')], india);
      expect(escalation?.opensOn).toBe('2026-10-10');
    },
  );

  it('has nowhere to take a case the insurer has agreed to', () => {
    const replies = [reply('accepted', '2026-09-20')];
    expect(findDeadlines('2026-09-10', replies, india).escalation).toBeNull();
  });

  it('F9.4 ignores a reply the user has not confirmed', () => {
    const waiting = [reply('rejected', '2026-09-20', false)];
    expect(findDeadlines('2026-09-10', waiting, india)).toEqual(
      findDeadlines('2026-09-10', [], india),
    );
  });

  it('uses the other country’s own dates', () => {
    const found = findDeadlines('2026-09-10', [], packAsApproved('meridia'));
    expect(found.replyTarget?.date).toBe('2026-10-01');
    expect(found.escalation).toMatchObject({ opensOn: '2026-11-10', closesOn: '2027-05-10' });
  });

  it('gives no date from a rule that is not approved or not yet in force', () => {
    const waiting = packAsApproved('india');
    for (const rule of waiting.rules) for (const item of rule.versions) item.approval = null;
    const none = { replyTarget: null, escalation: null, cap: null };
    expect(findDeadlines('2026-09-10', [], waiting)).toEqual(none);
    expect(findDeadlines('2010-01-01', [], india)).toEqual(none);
  });
});

describe('F13 history', () => {
  const statuses = (rule: Parameters<typeof ruleHistory>[0], date: string) =>
    ruleHistory(rule, date).map(({ status, active }) => [status, active]);

  it('F13.1 keeps the old target while the proposed Meridia change waits', () => {
    const pack = findPack('meridia');
    if (!pack) throw new Error('No Meridia pack');
    const rule = ruleIn(pack, 'XM-REPLY-TARGET-01');
    expect(statuses(rule, '2026-12-24')).toEqual([
      ['in-force', true],
      ['awaiting-approval', false],
    ]);
    expect(findDeadlines('2026-12-10', [], pack).replyTarget?.date).toBe('2026-12-31');
  });

  it('F13.3 moves to the new version on its start date once it is approved', () => {
    const pack = packAsApproved('meridia');
    const rule = ruleIn(pack, 'XM-REPLY-TARGET-01');
    expect(statuses(rule, '2026-11-30')).toEqual([
      ['in-force', true],
      ['not-yet-in-force', false],
    ]);
    expect(statuses(rule, '2026-12-01')).toEqual([
      ['superseded', false],
      ['in-force', true],
    ]);
    expect(findDeadlines('2026-11-30', [], pack).replyTarget?.date).toBe('2026-12-21');
    expect(findDeadlines('2026-12-01', [], pack).replyTarget?.date).toBe('2026-12-11');
  });

  it('F13.4 shows the 2020 circular as superseded, and policy wording as the policy’s own', () => {
    expect(statuses(ruleIn(india, 'IN-RATIO-CIRCULAR-01'), '2026-12-24')).toEqual([
      ['superseded', false],
    ]);
    const wording = structuredClone(ruleIn(india, 'IN-ROOM-RATIO-01'));
    expect(statuses(wording, '2026-12-24')).toEqual([['policy-wording-only', true]]);
    const [first] = wording.versions;
    if (!first) throw new Error('No version');
    wording.versions.push(approved({ ...first, version: 2, change: 'updated' }));
    expect(statuses(wording, '2026-12-24').map(([status]) => status)).toEqual([
      'superseded',
      'policy-wording-only',
    ]);
  });
});
