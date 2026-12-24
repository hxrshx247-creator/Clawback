import type { Metadata } from 'next';
import { connection } from 'next/server';
import { ruleHistory } from '@/engine';
import { listPacks } from '@/packs';
import { formatDate, type CountryPack, type RuleStatus } from '@/schemas';
import { Passport } from '../_claim/rule-passport';
import { SiteFooter } from '../_site/site-footer';
import { SiteHeader } from '../_site/site-header';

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

/** The years a pack's rules cover, and where a date falls between them, from 0 to 100. */
function timeAxis(pack: CountryPack, today: string) {
  const starts = pack.rules
    .flatMap(({ versions }) => versions)
    .flatMap((version) => (version.sourceType === 'policy-wording' ? [] : [version.startDate]));
  const first = Number([today, ...starts].sort()[0]?.slice(0, 4));
  const last = Number(today.slice(0, 4)) + 1;
  const start = Date.UTC(first, 0, 1);
  const end = Date.UTC(last, 0, 1);
  const years = Array.from({ length: last - first }, (_, index) => first + index);
  const gap = Math.ceil(years.length / 5);
  const at = (date: string) =>
    Math.min(100, Math.max(0, ((Date.parse(date) - start) / (end - start)) * 100));
  return { at, years: years.filter((_, index) => index % gap === 0) };
}

const barClass = (status: RuleStatus) =>
  status === 'in-force'
    ? 'bar-active'
    : status === 'awaiting-approval' || status === 'not-yet-in-force'
      ? 'bar-waiting'
      : 'bar-ended';

type History = ReturnType<typeof ruleHistory>;

/** When each version applied. The words beside it say the same, so it is hidden from screen readers. */
function Track({
  history,
  at,
  today,
}: {
  history: History;
  at: (date: string) => number;
  today: string;
}) {
  return (
    <svg className="track" aria-hidden="true">
      <rect className="bar-ground" width="100%" height="100%" />
      {history.map(({ version, status }) => {
        if (version.sourceType === 'policy-wording') return null;
        const from = at(version.startDate);
        // A version that starts today still needs a visible bar.
        const width = Math.max(at(version.endDate ?? today) - from, 0.8);
        return (
          <rect
            key={version.version}
            className={barClass(status)}
            x={`${from}%`}
            width={`${width}%`}
            height="100%"
          />
        );
      })}
    </svg>
  );
}

/** Every version of every rule, so nothing about a change is hidden. */
export default async function RulesPage() {
  // Read per request, because a status depends on the date.
  await connection();
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  return (
    <>
      <SiteHeader current="rules" />
      <main>
        <h1>Rules and their history</h1>
        <p className="lead">
          Status on {formatDate(today)}. A claim is checked with the version in force on its own
          dates, not today’s.
        </p>
        <p className="section-actions">
          A changed regulation is added as a new version and the old one is kept. No version affects
          a result until it is verified against its source and a named person approves it.
        </p>
        <ul className="legend">
          {(
            [
              ['bar-active', '✓ In force'],
              ['bar-ended', '✗ Superseded'],
              ['bar-waiting', '? Waiting for approval'],
            ] as const
          ).map(([name, label]) => (
            <li key={name}>
              <svg aria-hidden="true">
                <rect className={name} width="100%" height="100%" />
              </svg>
              {label}
            </li>
          ))}
        </ul>
        {listPacks().map((pack) => {
          const { at, years } = timeAxis(pack, today);
          return (
            <section key={pack.id} aria-labelledby={`pack-${pack.id}`}>
              <h2 id={`pack-${pack.id}`}>{pack.name}</h2>
              <p className="tag">
                Rule pack version {pack.version}, country {pack.country}
              </p>
              <div className="rule-list">
                <div className="axis" aria-hidden="true">
                  <svg>
                    {years.map((year) => (
                      <text key={year} x={`${at(`${year}-01-01`)}%`} y="1em">
                        {year}
                      </text>
                    ))}
                  </svg>
                </div>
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
                        <Track history={history} at={at} today={today} />
                        <span className="status">
                          {shown && statusToday[shown.status]}{' '}
                          <small>
                            {history.length === 1 ? '1 version' : `${history.length} versions`}
                            {waiting && ', a change is waiting'}
                          </small>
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
              </div>
            </section>
          );
        })}
      </main>
      <SiteFooter />
    </>
  );
}
