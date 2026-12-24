import type { ClaimFacts, IsoDate, Rule, RuleStatus, RuleVersion, TriggerDate } from '@/schemas';

export interface RuleOnDate {
  ruleId: string;
  /** The version that applies, or the one to show when none does. */
  version: RuleVersion;
  status: RuleStatus;
  /** Only an approved, verified version in force may affect a result. */
  active: boolean;
}

type PublishedVersion = Exclude<RuleVersion, { sourceType: 'policy-wording' }>;

export function isApproved(version: RuleVersion): boolean {
  return version.approval !== null && version.verification.verified;
}

function latest<T extends RuleVersion>(versions: readonly T[]): T | undefined {
  return versions.at(-1);
}

function statusOf(version: PublishedVersion, date: IsoDate): RuleStatus {
  if (date < version.startDate) return 'not-yet-in-force';
  if (version.change === 'removed') return 'removed';
  if (version.endDate !== null && date >= version.endDate) return 'superseded';
  return 'in-force';
}

/**
 * Finds the version of a rule for its trigger date. The newest approved version that has started
 * wins, so approving a version ends the one before it on the new version's start date.
 */
export function ruleOnDate(rule: Rule, date: IsoDate | null): RuleOnDate {
  const newest = latest(rule.versions);
  if (!newest) throw new Error(`Rule ${rule.id} has no versions`);
  const approved = rule.versions.filter(isApproved);
  const result = (version: RuleVersion, status: RuleStatus, active = false): RuleOnDate => ({
    ruleId: rule.id,
    version,
    status,
    active,
  });

  if (newest.sourceType === 'policy-wording') {
    const wording = latest(approved);
    return wording
      ? result(wording, 'policy-wording-only', true)
      : result(newest, 'awaiting-approval');
  }
  if (date === null) return result(latest(approved) ?? newest, 'date-unknown');

  const isPublished = (version: RuleVersion): version is PublishedVersion =>
    version.sourceType !== 'policy-wording';
  const published = approved.filter(isPublished);
  const started = latest(published.filter((version) => version.startDate <= date));
  const shown = started ?? published[0];
  if (shown) {
    const status = statusOf(shown, date);
    return result(shown, status, status === 'in-force');
  }
  const status = statusOf(newest, date);
  return result(newest, status === 'in-force' ? 'awaiting-approval' : status);
}

/** The claim's own date that decides which version of a rule applies. */
export function triggerDateOf(trigger: TriggerDate, facts: ClaimFacts): IsoDate | null {
  switch (trigger) {
    case 'policy-period-start':
      return facts.policy.periodStart.value;
    case 'admission':
      return facts.decision.admissionDate.value;
    case 'insurer-decision':
      return facts.decision.decisionDate.value;
    case 'complaint-sent':
      return null;
  }
}

export function ruleForClaim(rule: Rule, facts: ClaimFacts): RuleOnDate {
  const trigger = latest(rule.versions)?.triggerDate ?? 'insurer-decision';
  return ruleOnDate(rule, triggerDateOf(trigger, facts));
}

/** Every version of a rule with its own status on one date, oldest first. */
export function ruleHistory(rule: Rule, date: IsoDate): RuleOnDate[] {
  const approved = rule.versions.filter(isApproved);
  return rule.versions.map((version) => {
    const later = approved.filter((item) => item.version > version.version);
    let status: RuleStatus;
    if (version.sourceType === 'policy-wording') {
      status = later.length > 0 ? 'superseded' : 'policy-wording-only';
    } else {
      status = statusOf(version, date);
      const isReplaced = later.some(
        (item) => item.sourceType !== 'policy-wording' && item.startDate <= date,
      );
      if (isReplaced && status !== 'not-yet-in-force') status = 'superseded';
    }
    const isLive = status !== 'superseded';
    if (!isApproved(version) && isLive) status = 'awaiting-approval';
    const active = isApproved(version) && ['in-force', 'policy-wording-only'].includes(status);
    return { ruleId: rule.id, version, status, active };
  });
}
