import type {
  CheckConfig,
  CountryPack,
  IsoDate,
  MinorAmount,
  Reply,
  Rule,
  RuleUse,
} from '@/schemas';
import { addDays, addMonths } from './dates';
import type { ConfigOf } from './pack-rules';
import { ruleOnDate } from './rule-version';

export interface Deadlines {
  /** When the insurer should have answered. */
  replyTarget: { date: IsoDate; rule: RuleUse } | null;
  /** When the outside authority can take the case. Null once the insurer has agreed. */
  escalation: {
    opensOn: IsoDate;
    closesOn: IsoDate;
    because: 'reply' | 'no-reply';
    rule: RuleUse;
  } | null;
  /** The most the outside authority can award. */
  cap: { maximumMinor: MinorAmount; rule: RuleUse } | null;
}

function after(date: IsoDate, { amount, unit }: { amount: number; unit: 'days' | 'months' }) {
  return unit === 'days' ? addDays(date, amount) : addMonths(date, amount);
}

/** The approved rule of one type in force on the day the complaint was sent. */
function activeRule<T extends CheckConfig['type']>(pack: CountryPack, type: T, sentOn: IsoDate) {
  const configures = (rule: Rule) => rule.versions.some(({ check }) => check?.type === type);
  for (const rule of pack.rules.filter(configures)) {
    const { ruleId, version, status, active } = ruleOnDate(rule, sentOn);
    if (!active || version.check?.type !== type) continue;
    const use: RuleUse = { ruleId, ruleVersion: version.version, status, used: true };
    return { config: version.check as ConfigOf<T>, use };
  }
  return null;
}

/**
 * IN-REPLY-TARGET-01, IN-OMBUDSMAN-ROUTE-01, IN-OMBUDSMAN-CAP-01 and their Meridia versions.
 * Dates count from the day the complaint was sent. Only replies the user confirmed are used.
 */
export function findDeadlines(
  sentOn: IsoDate,
  replies: readonly Reply[],
  pack: CountryPack,
): Deadlines {
  const target = activeRule(pack, 'insurer-reply-target', sentOn);
  const route = activeRule(pack, 'escalation-window', sentOn);
  const cap = activeRule(pack, 'escalation-cap', sentOn);

  const confirmed = replies.filter(({ confirmedAt }) => confirmedAt !== null);
  const isSettled = confirmed.at(-1)?.type === 'accepted';
  const refusal = confirmed
    .filter(({ type }) => type === 'rejected' || type === 'partly-accepted')
    .map(({ receivedOn }) => receivedOn)
    .sort()[0];

  let escalation: Deadlines['escalation'] = null;
  if (route && !isSettled) {
    const waitEnds = after(sentOn, route.config.opensAfter);
    // The earlier date is used, so the closing date shown is never too late.
    const because = refusal !== undefined && refusal < waitEnds ? 'reply' : 'no-reply';
    const opensOn = because === 'reply' && refusal !== undefined ? refusal : waitEnds;
    const closesOn = after(opensOn, route.config.closesAfter);
    escalation = { opensOn, closesOn, because, rule: route.use };
  }
  return {
    replyTarget: target && { date: after(sentOn, target.config.after), rule: target.use },
    escalation,
    cap: cap && { maximumMinor: cap.config.maximumAmountMinor, rule: cap.use },
  };
}
