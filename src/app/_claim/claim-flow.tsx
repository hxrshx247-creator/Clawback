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
  type CountryPack,
  type LetterDetails,
  type Reading,
} from '@/schemas';
import { moveCase, newProgress, type CaseAction, type CaseProgress } from '@/cases';
import { problemTexts } from './case-text';
import { ConfirmScreen } from './confirm-screen';
import { blankFacts } from './fact-edit';
import { LetterScreen, type LetterWork } from './letter-screen';
import { CaseScreen } from './case-screen';
import { ResultsScreen } from './results-screen';
import { SiteHeader } from '../_site/site-header';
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

const stages = ['Documents', 'Facts', 'Results', 'Letter', 'Follow-up'];

/** Which step of the check is open. */
function Stages({ open }: { open: number }) {
  return (
    <ol className="stages" aria-label="Steps in this check">
      {stages.map((name, index) => (
        <li key={name} aria-current={index === open ? 'step' : undefined}>
          {name}
        </li>
      ))}
    </ol>
  );
}

const offline = 'We could not reach Clawback. Check your connection and try again.';

type Answer<T> = { ok: true; value: T } | { ok: false; error: z.infer<typeof errorSchema> };

/**
 * A request sometimes gets no answer at all, which would leave the screen waiting for ever. These
 * requests change nothing on the server, so they are sent once more. A reading is never sent twice.
 */
async function send(url: string, init?: RequestInit): Promise<Response> {
  if (url === '/api/read') return fetch(url, { ...init, signal: AbortSignal.timeout(110_000) });
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(5000) });
  } catch {
    return fetch(url, { ...init, signal: AbortSignal.timeout(15_000) });
  }
}

async function call<T>(url: string, schema: z.ZodType<T>, init?: RequestInit): Promise<Answer<T>> {
  const failed = { ok: false, error: { code: 'offline', message: offline } } as const;
  try {
    const response = await send(url, init);
    const body: unknown = await response.json();
    if (!response.ok) return { ok: false, error: errorSchema.parse(body) };
    return { ok: true, value: schema.parse(body) };
  } catch {
    return failed;
  }
}

/** The user's own date, as YYYY-MM-DD. */
function localDate(now: Date): string {
  return new Intl.DateTimeFormat('en-CA').format(now);
}

interface Work {
  reading: Reading;
  facts: ClaimFacts;
  packId: string;
  preparedBy: 'by-hand' | 'live-reading' | null;
  progress: CaseProgress;
  report: CheckReport | null;
  letter: LetterWork | null;
  writing: boolean;
}

/** Start, check the facts, then see the outcome. Everything stays in this page until it is saved. */
export function ClaimFlow({ demos, packs }: { demos: DemoCard[]; packs: CountryPack[] }) {
  const [work, setWork] = useState<Work | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<UploadFailure | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const main = useRef<HTMLElement>(null);
  const isSent = work?.progress.letterSentOn != null;
  let stage = 'start';
  if (work) stage = 'confirm';
  if (work?.report) stage = work.writing ? 'letter' : 'results';
  // The heading changes with the state, so each move is announced.
  if (work && isSent) stage = `case-${work.progress.state}`;
  const shownStage = useRef(stage);

  useEffect(() => {
    if (shownStage.current === stage) return;
    shownStage.current = stage;
    main.current?.querySelector('h1')?.focus();
    window.scrollTo(0, 0);
  }, [stage]);

  let step = 0;
  if (work) step = 1;
  if (work?.report) step = work.writing ? 3 : 2;
  if (isSent) step = 4;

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
      progress: newProgress(log),
      report: null,
      letter: null,
      writing: false,
    });
  };

  /** Applies a user action to the case, or shows why it is refused. */
  const act = (current: Work, action: CaseAction, change: Partial<Work> = {}) => {
    const now = new Date();
    const outcome = moveCase(current.progress, action, {
      now: now.toISOString(),
      today: localDate(now),
      pack,
      decisionDate: current.facts.decision.decisionDate.value,
    });
    setCheckError(outcome.ok ? null : problemTexts[outcome.problem]);
    if (outcome.ok) setWork({ ...current, ...change, progress: outcome.progress });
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
    if (answer.ok) act(current, { type: 'check-run' }, { report: answer.value });
    else setCheckError(answer.error.message);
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
      const letter = { details, original: text, text };
      if (current.progress.state === 'letter-approved') {
        act(current, { type: 'edit-letter' }, { letter });
      } else setWork({ ...current, letter });
    } else setCheckError(answer.error.message);
  };

  const back = (current: Work) => {
    setCheckError(null);
    if (current.progress.letterSentOn) setWork(null);
    else if (current.writing) setWork({ ...current, writing: false });
    else if (current.report) setWork({ ...current, report: null });
    else setWork(null);
  };

  return (
    <>
      <SiteHeader>
        <Stages open={step} />
      </SiteHeader>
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
              {isSent
                ? '← Start a new claim'
                : work.writing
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
                const { actionLog } = work.progress;
                const progress = {
                  ...work.progress,
                  actionLog: entry ? [...actionLog, entry] : actionLog,
                };
                setWork({ ...work, facts, progress, letter: null });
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
        {work?.report && !work.writing && !isSent && (
          <ResultsScreen
            report={work.report}
            facts={work.facts}
            pack={pack}
            onLetter={() => {
              setWork({ ...work, writing: true });
            }}
          />
        )}
        {work?.report && work.writing && !isSent && (
          <LetterScreen
            letter={work.letter}
            approved={work.progress.state === 'letter-approved'}
            currency={pack.currency}
            busy={busy}
            error={checkError}
            today={localDate(new Date())}
            earliest={work.facts.decision.decisionDate.value}
            onCreate={(details) => void writeLetter(work, details)}
            onEdit={(text) => {
              if (!work.letter) return;
              const letter = { ...work.letter, text };
              if (work.progress.state === 'letter-approved') {
                act(work, { type: 'edit-letter' }, { letter });
              } else setWork({ ...work, letter });
            }}
            onApprove={() => {
              if (work.letter) act(work, { type: 'approve-letter', text: work.letter.text });
            }}
            onSent={(on) => {
              act(work, { type: 'mark-sent', on });
            }}
          />
        )}
        {work?.report && isSent && (
          <CaseScreen
            progress={work.progress}
            facts={work.facts}
            report={work.report}
            pack={pack}
            today={localDate(new Date())}
            problem={checkError}
            onAction={(action) => {
              const restart = { report: null, letter: null, writing: false };
              act(work, action, action.type === 'new-facts' ? restart : {});
            }}
          />
        )}
      </main>
    </>
  );
}
