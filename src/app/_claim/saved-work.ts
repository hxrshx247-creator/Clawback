import type { CaseAction, CaseProgress } from '@/cases';
import {
  letterSchema,
  savedCaseSchema,
  type CheckReport,
  type ClaimFacts,
  type Reading,
  type SavedCase,
} from '@/schemas';
import { call, withBody, type Answer } from './api';
import type { LetterWork } from './letter-screen';

export interface Work {
  reading: Reading;
  facts: ClaimFacts;
  packId: string;
  preparedBy: 'by-hand' | 'live-reading' | null;
  progress: CaseProgress;
  report: CheckReport | null;
  letter: LetterWork | null;
  /** The screen that is open. A letter that was sent has a screen of its own. */
  place: 'facts' | 'results' | 'letter';
  /** The copy in the user's account, as last seen. Null until the user saves the case. */
  saved: SavedCase | null;
}

const noDetails = { userName: '', policyNumber: '', claimNumber: '' };

const textOf = (item: SavedCase) => item.letterText ?? item.letterDraft;

const logOf = (work: Work, item: SavedCase) =>
  work.progress.actionLog.slice(item.actionLog.length).flatMap((entry) =>
    // The server writes every other line itself.
    entry.action === 'fact-edited' || entry.action === 'facts-confirmed' ? [entry] : [],
  );

/** Changes on this page that the account does not have yet. */
export function unsaved(work: Work): { facts: boolean; letter: boolean } {
  if (!work.saved) return { facts: false, letter: false };
  return {
    facts: JSON.stringify(work.facts) !== JSON.stringify(work.saved.facts),
    letter: work.letter !== null && work.letter.text !== textOf(work.saved),
  };
}

/** Puts what the account now holds on the page, and keeps what only the page knows. */
export function withSaved(work: Work, item: SavedCase): Work {
  const text = textOf(item);
  const letter = work.letter ?? { details: noDetails, original: text ?? '', text: '' };
  return {
    ...work,
    saved: item,
    facts: item.facts,
    progress: item,
    report: item.report,
    letter: text === null ? null : { ...letter, text },
  };
}

export async function saveNew(work: Work, title: string): Promise<Answer<SavedCase>> {
  const { state, letterText, letterApprovedAt, letterSentOn, replies, actionLog } = work.progress;
  const isApproved = letterText !== null;
  return call(
    '/api/cases',
    savedCaseSchema,
    withBody('POST', {
      title,
      packId: work.packId,
      facts: work.facts,
      // Facts that were opened again are saved as not checked.
      state: work.report ? state : 'draft',
      letterText: work.report ? letterText : null,
      letterApprovedAt: work.report ? letterApprovedAt : null,
      letterSentOn,
      letterDraft: work.report && !isApproved ? (work.letter?.text ?? null) : null,
      replies,
      actionLog,
    }),
  );
}

async function move(item: SavedCase, action: CaseAction, today: string) {
  const body = withBody('POST', { revision: item.revision, today, action });
  return call(`/api/cases/${item.id}/transitions`, savedCaseSchema, body);
}

/** Saves the changes on the page. Changed facts first take back an approved letter. */
export async function saveChanges(
  work: Work,
  item: SavedCase,
  today: string,
): Promise<Answer<SavedCase>> {
  const changed = unsaved(work);
  if (!changed.facts && !changed.letter) return { ok: true, value: item };
  let current = item;
  if (current.state === 'letter-approved') {
    const answer = await move(current, { type: 'edit-letter' }, today);
    if (!answer.ok) return answer;
    current = answer.value;
  }
  const body = {
    revision: current.revision,
    ...(changed.facts ? { facts: work.facts, log: logOf(work, item) } : {}),
    ...(changed.letter && !changed.facts ? { letterDraft: work.letter?.text } : {}),
  };
  return call(`/api/cases/${item.id}`, savedCaseSchema, withBody('PATCH', body));
}

/** Saves what is on the page, then asks the server to move the case. */
export async function moveSaved(
  work: Work,
  item: SavedCase,
  action: CaseAction,
  today: string,
): Promise<Answer<SavedCase>> {
  // An approval carries the letter's text itself. An edited letter gives up its old approval first.
  let ready: Answer<SavedCase>;
  if (action.type !== 'approve-letter') ready = await saveChanges(work, item, today);
  else if (item.state === 'letter-approved')
    ready = await move(item, { type: 'edit-letter' }, today);
  else ready = { ok: true, value: item };
  return ready.ok ? move(ready.value, action, today) : ready;
}

/** Opens a case from the account. */
export async function openSaved(id: string): Promise<Answer<Work>> {
  const answer = await call(`/api/cases/${id}`, savedCaseSchema);
  if (!answer.ok) return answer;
  const item = answer.value;
  const base: Work = {
    reading: { origin: 'manual', readerVersion: null, facts: item.facts, warnings: [] },
    facts: item.facts,
    packId: item.packId,
    preparedBy: null,
    progress: item,
    report: item.report,
    letter: null,
    place: item.report ? (textOf(item) === null ? 'results' : 'letter') : 'facts',
    saved: item,
  };
  const work = withSaved(base, item);
  if (!work.letter || item.letterSentOn) return { ok: true, value: work };
  // The check's own wording is written again, so a changed amount still shows as changed.
  const body = { facts: item.facts, packId: item.packId, details: noDetails };
  const first = await call('/api/letter', letterSchema, withBody('POST', body));
  const original = first.ok ? first.value.text : work.letter.text;
  return { ok: true, value: { ...work, letter: { ...work.letter, original } } };
}
