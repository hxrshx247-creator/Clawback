import { listPacks } from '@/packs';
import { formatDate } from '@/schemas';
import { checkerName } from '../_claim/result-text';

export interface RuleRecord {
  key: string;
  ruleId: string;
  version: number;
  country: string;
  title: string;
  /** Short name for the timeline. */
  label: string;
  startYear: string;
  /** Where the version starts and ends on the timeline, from 0 to 100. */
  from: number;
  to: number;
  status: 'in-force' | 'superseded' | 'waiting';
  lines: [string, string][];
}

const first = Date.UTC(2017, 0, 1);
const last = Date.UTC(2027, 0, 1);
const place = (date: string) => ((Date.parse(date) - first) / (last - first)) * 100;

const shown: [ruleId: string, version: number, label: string][] = [
  ['IN-OMBUDSMAN-ROUTE-01', 1, 'Escalation route'],
  ['IN-RATIO-CIRCULAR-01', 1, 'Ratio limits'],
  ['IN-NON-DISCLOSURE-01', 1, '60-month rule'],
  ['IN-COMMITTEE-01', 1, 'Committee approval'],
  ['IN-REPLY-TARGET-01', 1, 'Reply in 14 days'],
];

/** The real records behind the timeline, read from the rule packs. */
export function ruleRecords(): RuleRecord[] {
  return shown.map(([ruleId, number, label]) => {
    const pack = listPacks().find(({ rules }) => rules.some(({ id }) => id === ruleId));
    const version = pack?.rules
      .find(({ id }) => id === ruleId)
      ?.versions.find((item) => item.version === number);
    if (!pack || !version || version.sourceType === 'policy-wording') {
      throw new Error(`No rule ${ruleId}, version ${number}`);
    }
    const { approval, verification, startDate, endDate, replacedBy } = version;
    return {
      key: `${ruleId}-${number}`,
      ruleId,
      version: number,
      country: pack.fictional ? `${pack.name} (invented)` : pack.name,
      title: version.title,
      label,
      startYear: startDate.slice(0, 4),
      from: place(startDate),
      to: endDate ? place(endDate) : 100,
      status: endDate ? 'superseded' : approval ? 'in-force' : 'waiting',
      lines: [
        // A long reference may only wrap after a slash.
        ['Source', version.citation.replaceAll('/', '/\u200b')],
        ['Starts', formatDate(startDate)],
        ['Ends', endDate ? formatDate(endDate) : 'No end date set'],
        ...(replacedBy
          ? [['Replaced by', replacedBy.replaceAll('/', '/\u200b')] satisfies [string, string]]
          : []),
        [
          'Compared by',
          `${checkerName(verification.by)} ${formatDate(verification.checkedOn)}${verification.verified ? '' : ' (not confirmed)'}`,
        ],
        [
          'Approved by',
          approval
            ? `${approval.by}, ${formatDate(approval.on)}`
            : endDate
              ? 'Not approved, so it is never used'
              : 'No one yet',
        ],
      ],
    };
  });
}

/** How many of the India rules in use today a named person has approved. */
export function approvedRules(): { approved: number; inUse: number } {
  const versions = listPacks()
    .filter(({ fictional }) => !fictional)
    .flatMap(({ rules }) => rules)
    .flatMap(({ versions: all }) => all)
    .filter((version) => version.sourceType === 'policy-wording' || version.endDate === null);
  return {
    approved: versions.filter(({ approval }) => approval !== null).length,
    inUse: versions.length,
  };
}
