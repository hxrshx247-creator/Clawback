import { formatDate, type CountryPack, type RuleUse, type RuleVersion } from '@/schemas';
import { checkerName, ruleStatusNames, triggerNames } from './result-text';

const sourceTypes = {
  official: 'Official source',
  copy: 'Unofficial copy',
  'policy-wording': 'Your policy',
} as const;

interface Props {
  ruleId: string;
  version: RuleVersion;
  fictional: boolean;
  /** What the status row says, and what it is about. */
  status: [string, string];
  /** False for a version shown for information only. */
  used: boolean;
  /** What changed, in a rule's history. */
  showChange?: boolean;
}

/** Where a rule comes from, when it applies, and who checked and approved it. */
export function Passport({ ruleId, version, fictional, status, used, showChange }: Props) {
  const { verification, approval } = version;
  const published = version.sourceType === 'policy-wording' ? null : version;
  const rows: [string, React.ReactNode][] = [status];
  if (showChange) rows.push(['Change', version.changeNote]);
  rows.push(['Source', sourceTypes[version.sourceType]]);
  if (published) {
    const { citation, sourceUrl, startDate, endDate, replacedBy } = published;
    rows.push(
      ['Reference', fictional ? citation : <a href={sourceUrl}>{citation}</a>],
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
      `${verification.verified ? '✓ Matches its source' : '✗ Not confirmed'}. ${checkerName(verification.by)} compared it on ${formatDate(verification.checkedOn)}. ${verification.note}`,
    ],
    [
      'Approved',
      approval ? `✓ By ${approval.by}, a person, on ${formatDate(approval.on)}` : '✗ Not approved',
    ],
  );
  return (
    <section
      className={used ? 'passport' : 'passport is-old'}
      aria-label={`Rule passport ${ruleId}, version ${version.version}`}
    >
      <h3>{version.title}</h3>
      <p className="tag">
        Rule passport {ruleId}, version {version.version}
        {!used && '. Shown for information only.'}
      </p>
      <dl>
        {rows.map(([name, value]) => (
          <div key={name} className={name === 'Checked' ? 'is-long' : undefined}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** The passport of a rule as it was used in one check. */
export function RulePassport({ use, pack }: { use: RuleUse; pack: CountryPack }) {
  const version = pack.rules
    .find(({ id }) => id === use.ruleId)
    ?.versions.find((item) => item.version === use.ruleVersion);
  if (!version) return null;
  return (
    <Passport
      ruleId={use.ruleId}
      version={version}
      fictional={pack.fictional}
      status={['For this claim', ruleStatusNames[use.status]]}
      used={use.used}
    />
  );
}
