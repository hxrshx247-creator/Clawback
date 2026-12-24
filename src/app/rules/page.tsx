import type { Metadata } from 'next';
import { connection } from 'next/server';
import { ruleHistory } from '@/engine';
import { listPacks } from '@/packs';
import { formatDate, type RuleStatus } from '@/schemas';
import { Passport } from '../_claim/rule-passport';

export const metadata: Metadata = { title: 'Rules and their history | Clawback' };

const statusToday: Record<RuleStatus, string> = {
  'in-force': '✓ In force',
  superseded: '✗ Superseded',
  removed: '✗ Removed',
  'not-yet-in-force': '… Approved, not yet in force',
  'awaiting-approval': '? Waiting for a person to approve it',
  'policy-wording-only': '✓ Follows your own policy',
  'date-unknown': '? Not known',
};

/** Every version of every rule, so nothing about a change is hidden. */
export default async function RulesPage() {
  // Read per request, because a status depends on the date.
  await connection();
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  return (
    <main>
      <h1>Rules and their history</h1>
      <p className="lead">
        Status on {formatDate(today)}. A claim is checked with the version in force on its own
        dates, not today’s.
      </p>
      <p>
        A changed regulation is added as a new version and the old one is kept. No version affects a
        result until it is verified against its source and a named person approves it.
      </p>
      {listPacks().map((pack) => (
        <section key={pack.id} aria-labelledby={`pack-${pack.id}`}>
          <h2 id={`pack-${pack.id}`}>{pack.name}</h2>
          <p className="tag">
            Rule pack version {pack.version}, country {pack.country}
          </p>
          {pack.rules.map((rule) => {
            const history = ruleHistory(rule, today);
            const shown = history.find(({ active }) => active) ?? history.at(-1);
            const waiting = history.some(
              (item) => item !== shown && item.status === 'awaiting-approval',
            );
            return (
              <details key={rule.id} className="result">
                <summary>
                  <span className="result-name">{shown?.version.title}</span>
                  <span className="status">{shown && statusToday[shown.status]}</span>
                  <span className="status">
                    {history.length === 1 ? '1 version' : `${history.length} versions`}
                    {waiting && ', a change is waiting'}
                  </span>
                </summary>
                <div className="result-body">
                  {[...history].reverse().map(({ version, status, active }) => (
                    <Passport
                      key={version.version}
                      ruleId={rule.id}
                      version={version}
                      fictional={pack.fictional}
                      status={['Status', statusToday[status]]}
                      used={active}
                      showChange
                    />
                  ))}
                </div>
              </details>
            );
          })}
        </section>
      ))}
    </main>
  );
}
