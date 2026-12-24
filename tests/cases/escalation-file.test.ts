import { describe, expect, it } from 'vitest';
import { buildEscalationFile, moveCase, newProgress, type CaseAction } from '@/cases';
import { checkClaim } from '@/engine';
import { answered, packAsApproved, readExpected, readFacts } from '../support/demo-cases';

function build(id: string, options: { today?: string; inCourt?: boolean | null } = {}) {
  const { factsFrom, packId } = readExpected(id);
  const facts = readFacts(factsFrom);
  const pack = packAsApproved(packId);
  const outcome = checkClaim(facts, pack);
  if (!outcome.ok) throw new Error('The demo should be checked');
  const { report } = outcome;
  const actions: CaseAction[] = [
    { type: 'check-run' },
    { type: 'approve-letter', text: 'My letter' },
    { type: 'mark-sent', on: '2026-09-20' },
    { type: 'mark-no-reply' },
    { type: 'escalate' },
  ];
  const context = {
    now: '2026-12-24T10:00:00.000Z',
    today: '2026-12-24',
    pack,
    decisionDate: facts.decision.decisionDate.value,
  };
  const progress = actions.reduce((current, action) => {
    const next = moveCase(current, action, context);
    if (!next.ok) throw new Error(next.problem);
    return next.progress;
  }, newProgress());
  const { today = '2026-12-24', inCourt = false } = options;
  return { input: { progress, facts, report, pack, today, inCourt }, report };
}

describe('F10 escalation file', () => {
  it('F10.3 takes every figure from the check', () => {
    const { input, report } = build('d1');
    const outcome = buildEscalationFile(input);
    if (!outcome.ok) throw new Error(outcome.code);
    expect(outcome.file).toMatchObject({
      authority: 'Insurance Ombudsman',
      disputedMinor: 3000000,
      billedMinor: 23200000,
      opensOn: '2026-10-20',
      closesOn: '2027-10-20',
      letterText: 'My letter',
      warnings: [],
    });
    expect(outcome.file.report).toBe(report);
    expect(outcome.file.timeline.map(({ event }) => event).slice(-3)).toEqual([
      'decision',
      'letter-sent',
      'opens',
    ]);
  });

  it('F10.1 is refused before the route opens', () => {
    const { input } = build('d1');
    const tooEarly = { ...input, today: '2026-10-19' };
    expect(buildEscalationFile(tooEarly)).toEqual({ ok: false, code: 'route-not-open' });
    const notReady = { ...input, progress: { ...input.progress, state: 'no-reply' as const } };
    expect(buildEscalationFile(notReady)).toEqual({ ok: false, code: 'route-not-open' });
  });

  it('lists what is missing and gives no file', () => {
    const { input } = build('d1', { inCourt: null });
    expect(buildEscalationFile(input)).toMatchObject({
      code: 'incomplete',
      missing: ['court-answer'],
    });
    const bare = { ...input, report: null, progress: { ...input.progress, letterText: null } };
    expect(buildEscalationFile(bare)).toMatchObject({
      missing: ['letter', 'check', 'court-answer'],
    });
  });

  it.each([
    ['2027-10-20', []],
    ['2027-10-21', ['window-closed']],
  ])('F10.2 warns when one year has passed, on %s', (today, warnings) => {
    const outcome = buildEscalationFile(build('d1', { today }).input);
    expect(outcome.ok && outcome.file.warnings).toEqual(warnings);
  });

  it('F10.2 warns above ₹50 lakh, and uses the bill for a full rejection', () => {
    const { input } = build('d6', { inCourt: true });
    const warningsAt = (minor: number) => {
      const facts = structuredClone(input.facts);
      facts.bill.totalMinor = answered(minor);
      const outcome = buildEscalationFile({ ...input, facts });
      if (!outcome.ok) throw new Error(outcome.code);
      expect(outcome.file.disputedMinor).toBeNull();
      return outcome.file.warnings;
    };
    expect(warningsAt(500000000)).toEqual(['in-court']);
    expect(warningsAt(500000001)).toEqual(['above-cap', 'in-court']);
  });
});
