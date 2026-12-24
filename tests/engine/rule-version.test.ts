import { describe, expect, it } from 'vitest';
import { checkClaim, ruleOnDate } from '@/engine';
import { ruleSchema, type RuleVersion } from '@/schemas';
import {
  answered,
  approved,
  packAsApproved,
  readFacts,
  ruleIn,
  unknown,
} from '../support/demo-cases';

type Published = Exclude<RuleVersion, { sourceType: 'policy-wording' }>;

/** Meridia's ratio ban, in force from 1 January 2022, with later versions added. */
function banWith(...later: Partial<Published>[]) {
  const pack = packAsApproved('meridia');
  const rule = ruleIn(pack, 'XM-RATIO-BAN-01');
  const first = rule.versions[0] as Published;
  later.forEach((change, index) => {
    rule.versions.push(
      approved({ ...first, version: index + 2, change: 'updated', approval: null, ...change }),
    );
  });
  ruleSchema.parse(rule);
  return { pack, rule };
}

function on(rule: Parameters<typeof ruleOnDate>[0], date: string | null) {
  const { version, status, active } = ruleOnDate(rule, date);
  return [version.version, status, active];
}

const diagnosticsOnly = {
  startDate: '2026-06-01',
  check: { type: 'ratio-ban' as const, bannedCategories: ['diagnostics' as const] },
};

describe('F6.4 and F13 rule versions by date', () => {
  it('is active on its start date and inactive on its end date', () => {
    const { rule } = banWith();
    const [version] = rule.versions as Published[];
    if (!version) throw new Error('No version');
    version.endDate = '2025-01-01';
    expect(on(rule, '2021-12-31')).toEqual([1, 'not-yet-in-force', false]);
    expect(on(rule, '2022-01-01')).toEqual([1, 'in-force', true]);
    expect(on(rule, '2024-12-31')).toEqual([1, 'in-force', true]);
    expect(on(rule, '2025-01-01')).toEqual([1, 'superseded', false]);
  });

  it('F13.3 keeps the old version for earlier dates and uses the new one from its start', () => {
    const { rule } = banWith(diagnosticsOnly);
    expect(on(rule, '2026-05-31')).toEqual([1, 'in-force', true]);
    expect(on(rule, '2026-06-01')).toEqual([2, 'in-force', true]);
  });

  it('F13.3 changes the claim result only from the new start date', () => {
    const { pack } = banWith(diagnosticsOnly);
    const disputed = (periodStart: string) => {
      const facts = readFacts('d1');
      facts.policy.periodStart = answered(periodStart);
      const outcome = checkClaim(facts, pack);
      return outcome.ok ? outcome.report.totals?.questionableMinor : outcome.code;
    };
    expect(disputed('2026-05-31')).toBe(7500000);
    expect(disputed('2026-06-01')).toBe(3000000);
  });

  it('lets a correction with the same start date replace the earlier version', () => {
    const { rule } = banWith({ changeNote: 'Corrected' });
    expect(on(rule, '2022-01-01')).toEqual([2, 'in-force', true]);
  });

  it('F13.4 never uses a removed rule on or after its removal date', () => {
    const { rule } = banWith({ change: 'removed', check: null, startDate: '2026-04-01' });
    expect(on(rule, '2026-03-31')).toEqual([1, 'in-force', true]);
    expect(on(rule, '2026-04-01')).toEqual([2, 'removed', false]);
  });

  it('F13.1 ignores a proposed version even after its start date', () => {
    const { rule } = banWith(diagnosticsOnly);
    const proposed = rule.versions[1];
    if (proposed) proposed.approval = null;
    expect(on(rule, '2026-07-01')).toEqual([1, 'in-force', true]);
  });

  it('shows why an unapproved rule is not used', () => {
    const circular = ruleIn(packAsApproved('india'), 'IN-RATIO-CIRCULAR-01');
    expect(on(circular, '2020-01-01')).toEqual([1, 'not-yet-in-force', false]);
    expect(on(circular, '2023-01-01')).toEqual([1, 'awaiting-approval', false]);
    expect(on(circular, '2024-05-29')).toEqual([1, 'superseded', false]);
    expect(on(circular, null)).toEqual([1, 'date-unknown', false]);
  });

  it('does not use a dated rule when its trigger date is unknown', () => {
    const facts = readFacts('d1');
    facts.policy.periodStart = unknown;
    const outcome = checkClaim(facts, packAsApproved('meridia'));
    expect(outcome.ok && outcome.report.totals?.questionableMinor).toBe(3000000);
  });

  it.each([
    ['admission', '2026-08-10'],
    ['insurer-decision', '2026-09-07'],
  ] as const)('uses the claim date named by the rule: %s', (triggerDate, startDate) => {
    const { pack, rule } = banWith();
    const disputed = (start: string) => {
      rule.versions = rule.versions.map((item) => ({
        ...(item as Published),
        triggerDate,
        startDate: start,
      }));
      const outcome = checkClaim(readFacts('d1'), pack);
      return outcome.ok ? outcome.report.totals?.questionableMinor : outcome.code;
    };
    expect(disputed(startDate)).toBe(7500000);
    expect(disputed('2026-12-01')).toBe(3000000);
  });

  it('refuses a rule with no versions', () => {
    expect(() => ruleOnDate({ id: 'XM-EMPTY-01', country: 'XM', versions: [] }, null)).toThrow();
  });
});
