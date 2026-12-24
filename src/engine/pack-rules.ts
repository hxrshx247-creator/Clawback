import type { CheckConfig, ClaimFacts, CountryPack, RuleUse } from '@/schemas';
import { ruleForClaim, type RuleOnDate } from './rule-version';

export type ConfigOf<T extends CheckConfig['type']> = Extract<CheckConfig, { type: T }>;

export interface ConfiguredRule<T extends CheckConfig['type']> extends RuleOnDate {
  config: ConfigOf<T>;
}

/** The pack's rules of one check type, each at the version that belongs to this claim. */
export function rulesOfType<T extends CheckConfig['type']>(
  pack: CountryPack,
  facts: ClaimFacts,
  type: T,
): ConfiguredRule<T>[] {
  return pack.rules.flatMap((rule) => {
    const onDate = ruleForClaim(rule, facts);
    const { check } = onDate.version;
    return check?.type === type ? [{ ...onDate, config: check as ConfigOf<T> }] : [];
  });
}

export function toRuleUse(rule: RuleOnDate, used: boolean): RuleUse {
  return { ruleId: rule.ruleId, ruleVersion: rule.version.version, status: rule.status, used };
}
