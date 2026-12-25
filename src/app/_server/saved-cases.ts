import { z } from 'zod';
import { moveCase, type CaseAction, type MoveProblem } from '@/cases';
import { engineVersion } from '@/engine';
import { findPack } from '@/packs';
import {
  actionLogEntrySchema,
  caseSchema,
  caseStateSchema,
  claimFactsSchema,
  isoDateSchema,
  replySchema,
  replyTypeSchema,
  savedCaseSchema,
  type CountryPack,
  type SavedCase,
} from '@/schemas';
import { ApiProblem } from './respond';
import { runCheck } from './run-check';
import type { CallDatabase } from './session';

const letterText = z.string().min(1).max(40_000);

/** An unsaved case from the page. Everything calculated is worked out again, never taken from here. */
export const createBodySchema = z.strictObject({
  title: caseSchema.shape.title,
  packId: z.string().min(1),
  facts: claimFactsSchema,
  state: caseStateSchema,
  letterText: letterText.nullable(),
  letterApprovedAt: caseSchema.shape.letterApprovedAt,
  letterSentOn: caseSchema.shape.letterSentOn,
  letterDraft: letterText.nullable(),
  replies: z.array(replySchema).max(100),
  actionLog: z.array(actionLogEntrySchema).max(2000),
});

const revision = savedCaseSchema.shape.revision;

export const updateBodySchema = z.strictObject({
  revision,
  title: caseSchema.shape.title.optional(),
  facts: claimFactsSchema.optional(),
  letterDraft: letterText.optional(),
  /** Only what the user did to the facts. Every other line is written here. */
  log: z
    .array(
      actionLogEntrySchema.extend({
        actor: z.literal('user'),
        action: z.enum(['fact-edited', 'facts-confirmed']),
      }),
    )
    .max(500)
    .default([]),
});

const id = replySchema.shape.id;
const actionSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('check-run') }),
  z.strictObject({ type: z.literal('approve-letter'), text: letterText }),
  z.strictObject({ type: z.literal('edit-letter') }),
  z.strictObject({ type: z.literal('mark-sent'), on: isoDateSchema }),
  z.strictObject({
    type: z.literal('record-reply'),
    reply: replySchema.omit({ confirmedAt: true }),
  }),
  z.strictObject({ type: z.literal('confirm-reply'), id, replyType: replyTypeSchema }),
  z.strictObject({ type: z.literal('discard-reply'), id }),
  z.strictObject({ type: z.literal('documents-sent') }),
  z.strictObject({ type: z.literal('mark-no-reply') }),
  z.strictObject({ type: z.literal('new-facts') }),
  z.strictObject({ type: z.literal('escalate') }),
  z.strictObject({ type: z.literal('approve-escalation') }),
  z.strictObject({ type: z.literal('close') }),
]) satisfies z.ZodType<CaseAction>;

export const transitionBodySchema = z.strictObject({
  revision,
  /** The user's own date, which can differ from the server's by a day. */
  today: isoDateSchema,
  action: actionSchema,
});

const refusals: Record<MoveProblem, string> = {
  'move-not-allowed': 'That step is not possible at this point.',
  'letter-not-approved': 'Approve the letter first.',
  'date-in-future': 'That date is in the future.',
  'date-too-early': 'That date is too early.',
  'reply-unknown': 'That reply is no longer waiting.',
  'too-early-for-no-reply': 'The insurer still has time to answer.',
  'route-not-open': 'The outside authority cannot take the case yet.',
};

const notFound = () => new ApiProblem(404, 'unknown-case', 'There is no saved case here.');

export function packOf(packId: string): CountryPack {
  const pack = findPack(packId);
  if (!pack) throw new ApiProblem(404, 'unknown-pack', 'There are no rules for that country.');
  return pack;
}

/** The user's own date, if it can be true somewhere in the world right now. */
export function checkedToday(today: string, now: Date): string {
  const daysApart = Math.abs(Date.parse(today) - Date.parse(now.toISOString().slice(0, 10)));
  if (daysApart <= 86_400_000) return today;
  throw new ApiProblem(400, 'invalid-date', 'The date on your device looks wrong.');
}

/** Another user's case gets the same answer as one that does not exist. */
export async function openCase(call: CallDatabase, caseId: string): Promise<SavedCase> {
  if (!z.uuid().safeParse(caseId).success) throw notFound();
  const { data, error } = await call('open_case', { p_id: caseId });
  if (error) throw new Error('The case could not be opened');
  if (data === null) throw notFound();
  return savedCaseSchema.parse(data);
}

type Unsaved = Omit<SavedCase, 'schemaVersion' | 'createdAt' | 'updatedAt'>;

/** Saves the case in one step and returns it as stored. Revision 0 makes a new one. */
export async function storeCase(call: CallDatabase, item: Unsaved): Promise<SavedCase> {
  const { error } = await call('save_case', {
    p_id: item.id,
    p_revision: item.revision,
    p_title: item.title,
    p_state: item.state,
    p_pack_id: item.packId,
    p_pack_version: item.packVersion,
    p_letter_sent_on: item.letterSentOn,
    p_facts: item.facts,
    p_engine_version: item.report ? engineVersion : null,
    p_report: item.report,
    p_letter_text: item.letterText ?? item.letterDraft,
    p_letter_approved_at: item.letterApprovedAt,
    p_replies: item.replies,
    p_log: item.actionLog,
  });
  if (error?.code === 'CB404') throw notFound();
  if (error?.code === 'CB409') {
    throw new ApiProblem(
      409,
      'changed-elsewhere',
      'This case was changed in another tab or on another device. Open it again to see the newer copy.',
    );
  }
  if (error) throw new Error('The case could not be saved');
  return openCase(call, item.id);
}

export async function createCase(
  call: CallDatabase,
  body: z.infer<typeof createBodySchema>,
  newId: string,
): Promise<SavedCase> {
  const isApproved = body.letterText !== null && body.letterApprovedAt !== null;
  const needsLetter = !['draft', 'checked', 'closed'].includes(body.state);
  const needsDate = needsLetter && body.state !== 'letter-approved';
  if ((needsLetter && !isApproved) || (needsDate && body.letterSentOn === null)) {
    throw new ApiProblem(400, 'invalid-request', 'This case is missing its letter or its date.');
  }
  const pack = packOf(body.packId);
  const report =
    body.state === 'draft' ? null : runCheck({ facts: body.facts, packId: body.packId }).report;
  return storeCase(call, { ...body, id: newId, revision: 0, packVersion: pack.version, report });
}

export async function updateCase(
  call: CallDatabase,
  caseId: string,
  body: z.infer<typeof updateBodySchema>,
): Promise<SavedCase> {
  const current = await openCase(call, caseId);
  const canEdit = ['draft', 'checked'].includes(current.state);
  if ((body.facts ?? body.letterDraft) !== undefined && !canEdit) {
    throw new ApiProblem(409, 'move-not-allowed', refusals['move-not-allowed']);
  }
  return storeCase(call, {
    ...current,
    revision: body.revision,
    title: body.title ?? current.title,
    // New facts leave the case without a report until it is checked again.
    ...(body.facts ? { facts: body.facts, report: null, letterDraft: null } : {}),
    ...(body.letterDraft !== undefined ? { letterDraft: body.letterDraft } : {}),
    actionLog: [...current.actionLog, ...body.log],
  });
}

export async function transitionCase(
  call: CallDatabase,
  caseId: string,
  { revision: seen, today, action }: z.infer<typeof transitionBodySchema>,
  now: Date,
): Promise<SavedCase> {
  const current = await openCase(call, caseId);
  const pack = packOf(current.packId);
  const outcome = moveCase(current, action, {
    now: now.toISOString(),
    today: checkedToday(today, now),
    pack,
    decisionDate: current.facts.decision.decisionDate.value,
  });
  if (!outcome.ok) throw new ApiProblem(409, outcome.problem, refusals[outcome.problem]);
  const { state, letterText: text, letterApprovedAt, letterSentOn } = outcome.progress;
  const { replies, actionLog } = outcome.progress;
  const next = { ...current, state, letterText: text, letterApprovedAt, letterSentOn, replies };
  const change: Partial<Unsaved> = {};
  if (action.type === 'check-run') {
    change.report = runCheck({ facts: current.facts, packId: current.packId }).report;
    change.packVersion = pack.version;
  }
  if (action.type === 'approve-letter' || action.type === 'new-facts') change.letterDraft = null;
  if (action.type === 'edit-letter') change.letterDraft = current.letterText;
  if (action.type === 'new-facts') change.report = null;
  if (action.type === 'approve-letter' && current.report === null) {
    throw new ApiProblem(409, 'move-not-allowed', refusals['move-not-allowed']);
  }
  return storeCase(call, { ...next, ...change, actionLog, revision: seen });
}
