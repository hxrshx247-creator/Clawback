'use client';

import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import {
  checkReportSchema,
  letterSchema,
  readingSchema,
  sourceDocumentSchema,
  type ActionLogEntry,
  type CheckReport,
  type ClaimFacts,
  type LetterDetails,
  type Reading,
} from '@/schemas';
import { ConfirmScreen } from './confirm-screen';
import { blankFacts, logEntry } from './fact-edit';
import { LetterScreen, type LetterWork } from './letter-screen';
import type { PackChoice } from './pack-choice';
import { ResultsScreen } from './results-screen';
import { StartScreen, type DemoCard, type UploadFailure } from './start-screen';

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
  letter: LetterWork | null;
  writing: boolean;
}

/** Start, check the facts, then see the outcome. Everything stays in this page until it is saved. */
export function ClaimFlow({ demos, packs }: { demos: DemoCard[]; packs: PackChoice[] }) {
  const [work, setWork] = useState<Work | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<UploadFailure | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const main = useRef<HTMLElement>(null);
  const stage = !work ? 'start' : !work.report ? 'confirm' : work.writing ? 'letter' : 'results';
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
    setWork({
      reading,
      facts: reading.facts,
      packId,
      preparedBy,
      log,
      report: null,
      letter: null,
      writing: false,
    });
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
    if (answer.ok) {
      const log = [...current.log, logEntry('check-run', [], new Date().toISOString())];
      setWork({ ...current, report: answer.value, log });
    } else setCheckError(answer.error.message);
  };

  const writeLetter = async (current: Work, details: LetterDetails) => {
    setBusy(true);
    setCheckError(null);
    const answer = await call('/api/letter', letterSchema, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ facts: current.facts, packId: current.packId, details }),
    });
    setBusy(false);
    if (answer.ok) {
      const { text } = answer.value;
      setWork({ ...current, letter: { details, original: text, text, approved: false } });
    } else setCheckError(answer.error.message);
  };

  const back = (current: Work) => {
    setCheckError(null);
    if (current.writing) setWork({ ...current, writing: false });
    else if (current.report) setWork({ ...current, report: null });
    else setWork(null);
  };

  return (
    <main ref={main}>
      {work && (
        <div className="bar screen-only">
          <button
            type="button"
            className="quiet"
            onClick={() => {
              back(work);
            }}
          >
            {work.writing
              ? '← Back to the results'
              : work.report
                ? '← Back to the facts'
                : '← Start again'}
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
              const log = entry ? [...work.log, entry] : work.log;
              setWork({ ...work, facts, log, letter: null });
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
      {work?.report && !work.writing && (
        <ResultsScreen
          report={work.report}
          facts={work.facts}
          pack={pack}
          onLetter={() => {
            setWork({ ...work, writing: true });
          }}
        />
      )}
      {work?.report && work.writing && (
        <LetterScreen
          letter={work.letter}
          currency={pack.currency}
          busy={busy}
          error={checkError}
          onCreate={(details) => void writeLetter(work, details)}
          onEdit={(text) => {
            if (!work.letter) return;
            const cleared = work.letter.approved
              ? [logEntry('letter-approval-cleared', [], new Date().toISOString())]
              : [];
            const letter = { ...work.letter, text, approved: false };
            setWork({ ...work, letter, log: [...work.log, ...cleared] });
          }}
          onApprove={() => {
            if (!work.letter) return;
            const entry = logEntry('letter-approved', [], new Date().toISOString());
            setWork({
              ...work,
              letter: { ...work.letter, approved: true },
              log: [...work.log, entry],
            });
          }}
        />
      )}
    </main>
  );
}
