'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import type { RuleRecord } from './rule-records';

/** The archive opens on a rule that is in force and approved. */
const first = 'IN-NON-DISCLOSURE-01-1';

const statusText = {
  'in-force': '✓ In force',
  superseded: '✗ Superseded',
  waiting: '? Waiting for approval',
} as const;

const effect = {
  'in-force': 'Used for claims decided on or after its start date.',
  superseded: 'Kept in the history. It never changes a result.',
  waiting: 'Has no effect until a named person approves it.',
} as const;

const years = [2017, 2019, 2021, 2023, 2025];

/** The rule archive: a line of time with one passport open on it. */
export function RuleArchive({ records }: { records: RuleRecord[] }) {
  const [chosen, setChosen] = useState(() =>
    Math.max(
      records.findIndex(({ key }) => key === first),
      0,
    ),
  );
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const record = records[chosen];
  if (!record) return null;

  function move(event: KeyboardEvent) {
    const next = {
      ArrowRight: (chosen + 1) % records.length,
      ArrowLeft: (chosen + records.length - 1) % records.length,
      Home: 0,
      End: records.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setChosen(next);
    tabs.current[next]?.focus();
  }

  return (
    <div className="archive">
      <div className="archive-time">
        <div role="tablist" aria-label="Rule versions, oldest first" onKeyDown={move}>
          {records.map(({ key, label, startYear, status }, index) => (
            <button
              key={key}
              ref={(node) => {
                tabs.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`tab-${key}`}
              aria-selected={index === chosen}
              aria-controls="rule-record"
              tabIndex={index === chosen ? 0 : -1}
              className={`is-${status}`}
              onClick={() => {
                setChosen(index);
              }}
            >
              <span className="archive-year">{startYear}</span>
              <span>{label}</span>
            </button>
          ))}
        </div>
        {/* Each name is tied to the day its rule began. */}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {records.map(({ key, from }, index) => {
            const x = ((index + 0.08) / records.length) * 100;
            return (
              <path
                key={key}
                className={index === chosen ? 'is-chosen' : undefined}
                d={`M${x} 0C${x} 60 ${from} 40 ${from} 100`}
              />
            );
          })}
        </svg>
        <svg className="archive-scale" aria-hidden="true">
          <line x1="0" x2="100%" y1="6" y2="6" />
          <rect
            className={`is-${record.status}`}
            x={`${record.from}%`}
            width={`${Math.max(record.to - record.from, 0.8)}%`}
            height="12"
          />
          {years.map((year) => (
            <text key={year} x={`${(year - 2017) * 10}%`} y="34">
              {year}
            </text>
          ))}
        </svg>
      </div>

      <article
        key={record.key}
        id="rule-record"
        role="tabpanel"
        tabIndex={0}
        aria-labelledby={`tab-${record.key}`}
        className={`record is-${record.status}`}
        data-tilt
      >
        <p className="note record-top">
          <span>Rule Passport</span>
          <span>{record.country}</span>
        </p>
        <h3>{record.title}</h3>
        <p className="record-status">
          <strong>{statusText[record.status]}</strong> {effect[record.status]}
        </p>
        <dl>
          {record.lines.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <p className="record-id">
          {record.ruleId}
          <span>Version {record.version}</span>
        </p>
      </article>
    </div>
  );
}
