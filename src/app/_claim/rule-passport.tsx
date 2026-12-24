import { formatDate, type RuleUse } from '@/schemas';
import type { PackChoice } from './pack-choice';
import { ruleStatusNames, triggerNames } from './result-text';

const sourceTypes = {
  official: 'Official source',
  copy: 'Unofficial copy',
  'policy-wording': 'Your policy',
} as const;

/** Where a rule comes from, when it applies, and who checked and approved it. */
export function RulePassport({ use, pack }: { use: RuleUse; pack: PackChoice }) {
  const version = pack.rules
    .find(({ id }) => id === use.ruleId)
    ?.versions.find((item) => item.version === use.ruleVersion);
  if (!version) return null;
  const { verification, approval } = version;
  const published = version.sourceType === 'policy-wording' ? null : version;
  const rows: [string, React.ReactNode][] = [
    ['For this claim', ruleStatusNames[use.status]],
    ['Source', sourceTypes[version.sourceType]],
  ];
  if (published) {
    const { citation, sourceUrl, startDate, endDate, replacedBy } = published;
    rows.push(
      ['Reference', pack.fictional ? citation : <a href={sourceUrl}>{citation}</a>],
      [
        'In force',
        `From ${formatDate(startDate)}${endDate ? ` until ${formatDate(endDate)}` : ', with no end date'}`,
      ],
      ['Applies by', `The rule in force on ${triggerNames[version.triggerDate]}`],
    );
    if (replacedBy) rows.push(['Replaced by', replacedBy]);
  }
  rows.push(
    [
      'Checked',
      `${verification.verified ? '✓ Verified' : '✗ Not verified'} by ${verification.by} on ${formatDate(verification.checkedOn)}. ${verification.note}`,
    ],
    ['Approved', approval ? `✓ By ${approval.by} on ${formatDate(approval.on)}` : '✗ Not approved'],
  );
  return (
    <section className="passport" aria-label={`Rule passport ${use.ruleId}`}>
      <h4>{version.title}</h4>
      <p className="tag">
        Rule passport {use.ruleId}, version {use.ruleVersion}
        {!use.used && '. Shown for information only.'}
      </p>
      <dl>
        {rows.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
