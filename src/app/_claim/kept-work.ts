import { z } from 'zod';
import {
  actionLogEntrySchema,
  caseSchema,
  checkReportSchema,
  claimFactsSchema,
  readingSchema,
  savedCaseSchema,
} from '@/schemas';
import type { Work } from './saved-work';

/** The browser gives each tab a store of its own and empties it when the tab is closed. */
const name = 'clawback-open-claim-1';

const progressSchema = caseSchema
  .pick({
    state: true,
    letterText: true,
    letterApprovedAt: true,
    letterSentOn: true,
    replies: true,
  })
  .extend({ actionLog: z.array(actionLogEntrySchema) });

const workSchema: z.ZodType<Work> = z.object({
  reading: readingSchema,
  facts: claimFactsSchema,
  packId: z.string(),
  preparedBy: z.enum(['by-hand', 'live-reading']).nullable(),
  // A saved case carries more than its progress here, and none of the rest is needed again.
  progress: z.object(progressSchema.shape),
  report: checkReportSchema.nullable(),
  letter: z
    .object({
      details: z.object({
        userName: z.string(),
        policyNumber: z.string(),
        claimNumber: z.string(),
      }),
      original: z.string(),
      text: z.string(),
    })
    .nullable(),
  place: z.enum(['facts', 'results', 'letter']),
  saved: savedCaseSchema.nullable(),
});

/** Keeps the open claim in this tab, so a reload does not lose it. Without a store it is not kept. */
export function keepWork(work: Work | null): void {
  try {
    if (work) sessionStorage.setItem(name, JSON.stringify(work));
    else sessionStorage.removeItem(name);
  } catch {
    // A browser may refuse the store. The claim is then only on the page.
  }
}

/** The claim this tab was working on, or null when there is none or it cannot be read. */
export function keptWork(): Work | null {
  try {
    const parsed = workSchema.safeParse(JSON.parse(sessionStorage.getItem(name) ?? 'null'));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
