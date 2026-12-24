'use client';

import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import {
  checkReportSchema,
  formatAmount,
  readingSchema,
  sourceDocumentSchema,
  type ActionLogEntry,
  type CheckReport,
  type ClaimFacts,
  type Currency,
  type Reading,
} from '@/schemas';
import { ConfirmScreen } from './confirm-screen';
import { blankFacts } from './fact-edit';
import { StartScreen, type DemoCard, type UploadFailure } from './start-screen';

export interface PackChoice {
  id: string;
  name: string;
  currency: Currency;
}

const demoSchema = z.object({
  packId: z.string(),
  preparedBy: z.enum(['by-hand', 'live-reading']),
  reading: readingSchema,
});
const errorSchema = z.object({
  code: z.string(),
  message: z.string(),
  details: z
    .object({
      demoId: z.string().nullable().optional(),
      files: z
        .array(z.object({ document: sourceDocumentSchema.nullable(), message: z.string() }))
        .optional(),
    })
    .optional(),
});

const offline = 'We could not reach Clawback. Check your connection and try again.';

type Answer<T> = { ok: true; value: T } | { ok: false; error: z.infer<typeof errorSchema> };

async function call<T>(url: string, schema: z.ZodType<T>, init?: RequestInit): Promise<Answer<T>> {
  const failed = { ok: false, error: { code: 'offline', message: offline } } as const;
  try {
    const response = await fetch(url, init);
    const body: unknown = await response.json();
    if (!response.ok) return { ok: false, error: errorSchema.parse(body) };
    return { ok: true, value: schema.parse(body) };
  } catch {
    return failed;
  }
}

interface Work {
  reading: Reading;
  facts: ClaimFacts;
  packId: string;
  preparedBy: 'by-hand' | 'live-reading' | null;
  log: ActionLogEntry[];
  report: CheckReport | null;
}

/** Start, check the facts, then see the outcome. Everything stays in this page until it is saved. */
export function ClaimFlow({ demos, packs }: { demos: DemoCard[]; packs: PackChoice[] }) {
  const [work, setWork] = useState<Work | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<UploadFailure | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const main = useRef<HTMLElement>(null);
  const stage = work === null ? 'start' : work.report ? 'done' : 'confirm';
  const shownStage = useRef(stage);

  useEffect(() => {
    if (shownStage.current === stage) return;
    shownStage.current = stage;
    main.current?.querySelector('h1')?.focus();
    window.scrollTo(0, 0);
  }, [stage]);

  const pack = packs.find(({ id }) => id === (work?.packId ?? 'india')) ?? packs[0];
  if (!pack) return null;

  const begin = (reading: Reading, packId: string, preparedBy: Work['preparedBy']) => {
    setFailure(null);
    setCheckError(null);
    const log: ActionLogEntry[] =
      reading.origin === 'manual'
        ? []
        : [
            {
              at: new Date().toISOString(),
              actor: 'system',
              action: 'facts-read',
              affectedIds: [],
            },
          ];
    setWork({ reading, facts: reading.facts, packId, preparedBy, log, report: null });
  };

  const openDemo = async (id: string) => {
    setBusy(true);
    const answer = await call(`/api/demos/${id}`, demoSchema);
    setBusy(false);
    if (answer.ok) begin(answer.value.reading, answer.value.packId, answer.value.preparedBy);
    else setFailure({ message: answer.error.message, files: [], demoId: null });
  };

  const upload = async (form: FormData) => {
    setBusy(true);
    setFailure(null);
    const answer = await call('/api/read', readingSchema, { method: 'POST', body: form });
    setBusy(false);
    if (answer.ok) begin(answer.value, 'india', null);
    else {
      const { message, details } = answer.error;
      setFailure({ message, files: details?.files ?? [], demoId: details?.demoId ?? null });
    }
  };

  const check = async (current: Work) => {
    setBusy(true);
    setCheckError(null);
    const answer = await call('/api/check', checkReportSchema, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ facts: current.facts, packId: current.packId }),
    });
    setBusy(false);
    if (answer.ok) setWork({ ...current, report: answer.value });
    else setCheckError(answer.error.message);
  };

  return (
    <main ref={main}>
      {work && (
        <div className="bar">
          <button
            type="button"
            className="quiet"
            onClick={() => {
              if (work.report) setWork({ ...work, report: null });
              else setWork(null);
            }}
          >
            {work.report ? '← Back to the facts' : '← Start again'}
          </button>
          {work.reading.origin === 'saved' && (
            <p className="tag">
              Saved reading
              {work.preparedBy === 'by-hand' && ', prepared by hand, not a live AI reading'}
            </p>
          )}
          {work.reading.origin === 'live' && (
            <p className="tag">Read by AI just now, version {work.reading.readerVersion}</p>
          )}
          {work.reading.origin === 'manual' && <p className="tag">Typed in by you</p>}
          <p className="tag">Rules: {pack.name}</p>
        </div>
      )}
      {!work && (
        <StartScreen
          demos={demos}
          busy={busy}
          failure={failure}
          onDemo={(id) => void openDemo(id)}
          onUpload={(form) => void upload(form)}
          onManual={() => {
            begin(
              { origin: 'manual', readerVersion: null, facts: blankFacts(), warnings: [] },
              'india',
              null,
            );
          }}
        />
      )}
      {work && !work.report && (
        <>
          <ConfirmScreen
            reading={work.reading}
            facts={work.facts}
            currency={pack.currency}
            busy={busy}
            onChange={(facts, entry) => {
              setWork({ ...work, facts, log: entry ? [...work.log, entry] : work.log });
            }}
            onCheck={() => void check(work)}
          />
          {checkError && (
            <p className="error" role="alert">
              {checkError}
            </p>
          )}
        </>
      )}
      {work?.report && <Outcome report={work.report} currency={pack.currency} />}
    </main>
  );
}

/** A short summary. The full results screen replaces it in phase P3. */
function Outcome({ report, currency }: { report: CheckReport; currency: Currency }) {
  const { totals, findings } = report;
  return (
    <>
      <h1 tabIndex={-1}>The check is done</h1>
      {totals ? (
        <dl className="totals">
          {(
            [
              ['✓ Valid cuts', totals.validMinor],
              ['! Cuts to question', totals.questionableMinor],
              ['? Cuts that need proof', totals.needsProofMinor],
            ] as const
          ).map(([label, minor]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{formatAmount(minor, currency)}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p>No amount was calculated, because the insurer’s decision covers the whole claim.</p>
      )}
      {findings.length > 0 && <p>Points about the whole claim: {findings.length}.</p>}
      <p>The line-by-line results and the letter come next in the build.</p>
    </>
  );
}
