'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import {
  checkReportSchema,
  letterSchema,
  readingSchema,
  type ActionLogEntry,
  type CountryPack,
  type LetterDetails,
  type Reading,
  type SavedCase,
} from '@/schemas';
import { moveCase, newProgress, type CaseAction } from '@/cases';
import { call, withBody, type Answer } from './api';
import { problemTexts } from './case-text';
import { ConfirmScreen } from './confirm-screen';
import { blankFacts } from './fact-edit';
import { keepWork, keptWork } from './kept-work';
import { LetterScreen } from './letter-screen';
import { CaseScreen } from './case-screen';
import { ResultsScreen } from './results-screen';
import { SavePanel } from './save-panel';
import { SavedCases } from './saved-cases';
import {
  moveSaved,
  openSaved,
  saveChanges,
  saveNew,
  unsaved,
  withSaved,
  type Work,
} from './saved-work';
import { SiteHeader } from '../_site/site-header';
import { StartScreen, type DemoCard, type UploadFailure } from './start-screen';

const demoSchema = z.object({
  packId: z.string(),
  preparedBy: z.enum(['by-hand', 'live-reading']),
  reading: readingSchema,
});
const stages = ['Documents', 'Facts', 'Results', 'Letter', 'Follow-up'];

/** Which step of the check is open. */
function Stages({ open }: { open: number }) {
  return (
    <ol className="stages" aria-label="Steps in this check">
      {stages.map((name, index) => (
        <li
          key={name}
          className={index < open ? 'is-done' : undefined}
          aria-current={index === open ? 'step' : undefined}
        >
          <span className="stage-count">
            Step {index + 1} of {stages.length}:
          </span>{' '}
          {name}
        </li>
      ))}
    </ol>
  );
}

const historyKey = 'clawback';
type Screen = Work['place'] | 'start' | 'sent';

/** The screen a step in the browser's history belongs to. */
function screenIn(state: unknown): Screen {
  const screen = (state as Record<string, unknown> | null)?.[historyKey];
  const known = (['facts', 'results', 'letter', 'sent'] as const).find((name) => name === screen);
  return known ?? 'start';
}

const hasScreen = (state: unknown) =>
  typeof state === 'object' && state !== null && historyKey in state;

/** The claim on the asked screen, or on the facts when it has no result to show there. */
function showing(work: Work, screen: Screen): Work {
  if (!work.report) return { ...work, place: 'facts' };
  return screen === 'start' || screen === 'sent' ? work : { ...work, place: screen };
}

/** The user's own date, as YYYY-MM-DD. */
function localDate(now: Date): string {
  return new Intl.DateTimeFormat('en-CA').format(now);
}

/** Start, check the facts, then see the outcome. Everything stays in this page until it is saved. */
export function ClaimFlow({ demos, packs }: { demos: DemoCard[]; packs: CountryPack[] }) {
  const [work, setWork] = useState<Work | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<UploadFailure | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  /** Undefined until known, and for good where accounts are not set up. Null when signed out. */
  const [email, setEmail] = useState<string | null | undefined>(undefined);
  const [signInAgain, setSignInAgain] = useState(false);
  /** A claim that was left open in this tab. */
  const [hasKept, setHasKept] = useState(false);
  const main = useRef<HTMLElement>(null);
  const isSent = work?.progress.letterSentOn != null;
  let stage: string = work?.place ?? 'start';
  // The heading changes with the state, so each move is announced.
  if (work && isSent) stage = `case-${work.progress.state}`;
  const shownStage = useRef(stage);
  const screen = isSent ? 'sent' : (work?.place ?? 'start');

  const shownScreen = useRef(screen);

  useEffect(() => {
    shownScreen.current = screen;
    if (shownStage.current === stage) return;
    shownStage.current = stage;
    main.current?.querySelector('h1')?.focus();
    window.scrollTo(0, 0);
    // Each screen is a step in the browser's history, so Back and Forward move between them.
    if (screenIn(window.history.state) !== screen) {
      window.history.pushState({ [historyKey]: screen }, '');
    }
  }, [stage, screen]);

  // Opens the claim this tab was working on after a reload, or after coming back from another page.
  useEffect(() => {
    const open = () => {
      const target = screenIn(window.history.state);
      const kept = keptWork();
      // Once a letter is sent, the screens before it are over. Back goes past them to the start.
      if (kept?.progress.letterSentOn && !['start', 'sent'].includes(target)) {
        window.history.back();
        return;
      }
      setCheckError(null);
      setWork(target === 'start' || !kept ? null : showing(kept, target));
      setHasKept(kept !== null);
    };
    const moved = () => {
      const state = window.history.state as unknown;
      // A link to a place on this page also counts as a step, but it opens no other screen.
      if (window.location.hash && !hasScreen(state)) {
        window.history.replaceState({ [historyKey]: shownScreen.current }, '');
      } else open();
    };
    open();
    window.addEventListener('popstate', moved);
    return () => {
      window.removeEventListener('popstate', moved);
    };
  }, []);

  useEffect(() => {
    if (work) keepWork(work);
  }, [work]);

  useEffect(() => {
    void call('/api/session', z.object({ email: z.string().nullable() })).then((answer) => {
      if (answer.ok) setEmail(answer.value.email);
    });
  }, []);
  const forget = useCallback(() => {
    keepWork(null);
    setHasKept(false);
  }, []);
  const signedInAs = useCallback(
    (next: string | null) => {
      setEmail(next);
      if (next) setSignInAgain(false);
      else forget();
    },
    [forget],
  );

  let step = 0;
  if (work) step = { facts: 1, results: 2, letter: 3 }[work.place];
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
      place: 'facts',
      saved: null,
    });
  };

  /** Waits for the account to store something, then shows the case as it was stored. */
  const keep = async (
    current: Work,
    store: () => Promise<Answer<SavedCase>>,
    change: Partial<Work> = {},
  ) => {
    setBusy(true);
    setCheckError(null);
    const answer = await store();
    setBusy(false);
    if (answer.ok) setWork(withSaved({ ...current, ...change }, answer.value));
    else {
      setCheckError(answer.error.message);
      if (answer.error.code === 'not-signed-in') {
        setEmail(null);
        setSignInAgain(true);
      }
    }
  };

  /** Applies a user action to the case, or shows why it is refused. */
  const act = (current: Work, action: CaseAction, change: Partial<Work> = {}) => {
    if (current.saved) {
      const { saved } = current;
      void keep(current, () => moveSaved(current, saved, action, localDate(new Date())), change);
      return;
    }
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

  const openCase = async (id: string) => {
    setBusy(true);
    setCheckError(null);
    const answer = await openSaved(id);
    setBusy(false);
    if (answer.ok) setWork(answer.value);
    return answer.ok ? null : answer.error.message;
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
    // For a saved case the server runs the check and keeps its report.
    if (current.saved) {
      act(current, { type: 'check-run' }, { place: 'results' });
      return;
    }
    setBusy(true);
    setCheckError(null);
    const answer = await call(
      '/api/check',
      checkReportSchema,
      withBody('POST', { facts: current.facts, packId: current.packId }),
    );
    setBusy(false);
    if (answer.ok) act(current, { type: 'check-run' }, { report: answer.value, place: 'results' });
    else setCheckError(answer.error.message);
  };

  /** An edit ends the approval at once. A saved case tells the server when the change is saved. */
  const takeBack = (current: Work, letter: Work['letter']) => {
    if (!current.saved) {
      act(current, { type: 'edit-letter' }, { letter });
      return;
    }
    const progress = {
      ...current.progress,
      state: 'checked' as const,
      letterText: null,
      letterApprovedAt: null,
    };
    setWork({ ...current, letter, progress });
  };

  const writeLetter = async (current: Work, details: LetterDetails) => {
    setBusy(true);
    setCheckError(null);
    const answer = await call(
      '/api/letter',
      letterSchema,
      withBody('POST', { facts: current.facts, packId: current.packId, details }),
    );
    setBusy(false);
    if (answer.ok) {
      const { text } = answer.value;
      const letter = { details, original: text, text };
      if (current.progress.state === 'letter-approved') {
        takeBack(current, letter);
      } else setWork({ ...current, letter });
    } else setCheckError(answer.error.message);
  };

  const back = (current: Work) => {
    setCheckError(null);
    if (current.progress.letterSentOn || current.place === 'facts') {
      setWork(null);
      forget();
    } else setWork({ ...current, place: current.place === 'letter' ? 'results' : 'facts' });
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
                : work.place === 'letter'
                  ? '← Back to the results'
                  : work.place === 'results'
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
            {work.reading.origin === 'manual' && !work.saved && (
              <p className="tag">Typed in by you</p>
            )}
            <p className="tag">Rules: {pack.name}</p>
            {work.saved?.report && work.saved.packVersion !== pack.version && (
              <p className="tag">
                The rules have changed since this check. The result below used the older ones.
              </p>
            )}
            {email !== undefined && (
              <SavePanel
                key={work.saved?.id ?? 'new'}
                email={email}
                busy={busy}
                savedTitle={work.saved?.title ?? null}
                hasChanges={Object.values(unsaved(work)).includes(true)}
                signInAgain={signInAgain}
                onEmail={signedInAs}
                onSaveNew={(title) => void keep(work, () => saveNew(work, title))}
                onSaveChanges={() => {
                  const { saved } = work;
                  if (saved) void keep(work, () => saveChanges(work, saved, localDate(new Date())));
                }}
              />
            )}
          </div>
        )}
        {!work && (
          <StartScreen
            account={
              email === undefined ? null : (
                <SavedCases email={email} busy={busy} onEmail={signedInAs} onOpen={openCase} />
              )
            }
            needsAccount={email === null}
            onResume={
              hasKept
                ? () => {
                    setWork(keptWork());
                  }
                : null
            }
            onForget={forget}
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
        {work?.place === 'facts' && !isSent && (
          <ConfirmScreen
            reading={work.reading}
            facts={work.facts}
            currency={pack.currency}
            busy={busy}
            error={checkError}
            onChange={(facts, entry) => {
              const { actionLog } = work.progress;
              const progress = {
                ...work.progress,
                actionLog: entry ? [...actionLog, entry] : actionLog,
              };
              setWork({ ...work, facts, progress, report: null, letter: null });
            }}
            onCheck={() => void check(work)}
          />
        )}
        {work?.report && work.place === 'results' && !isSent && (
          <ResultsScreen
            report={work.report}
            facts={work.facts}
            pack={pack}
            others={packs.filter(({ id }) => id !== pack.id)}
            onLetter={() => {
              setWork({ ...work, place: 'letter' });
            }}
          />
        )}
        {work?.report && work.place === 'letter' && !isSent && (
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
                takeBack(work, letter);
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
            isSaved={work.saved !== null}
            facts={work.facts}
            report={work.report}
            pack={pack}
            today={localDate(new Date())}
            problem={checkError}
            onAction={(action) => {
              const restart = { report: null, letter: null, place: 'facts' as const };
              act(work, action, action.type === 'new-facts' ? restart : {});
            }}
          />
        )}
      </main>
    </>
  );
}
