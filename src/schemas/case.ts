import { z } from 'zod';
import { checkReportSchema } from './check-report';
import { claimFactsSchema } from './claim-facts';
import { isoDateSchema } from './primitives';

export const caseStateSchema = z.enum([
  'draft',
  'checked',
  'letter-approved',
  'sent',
  'replied',
  'no-reply',
  'escalation-ready',
  'closed',
]);

/** Holds ids only. Strict, so document text cannot be added by accident. */
export const actionLogEntrySchema = z.strictObject({
  at: z.iso.datetime(),
  actor: z.enum(['user', 'system']),
  action: z.enum([
    'facts-read',
    'fact-edited',
    'facts-confirmed',
    'check-run',
    'letter-approved',
    'letter-approval-cleared',
    'letter-sent',
    'reply-recorded',
    'reply-confirmed',
    'state-changed',
    'escalation-created',
    'escalation-approved',
  ]),
  affectedIds: z.array(z.string().regex(/^[A-Za-z0-9_-]{1,64}$/)),
});

export const caseSchema = z.strictObject({
  id: z.uuid(),
  schemaVersion: z.literal(1),
  title: z.string().min(1).max(120),
  state: caseStateSchema,
  packId: z.string().min(1),
  packVersion: z.string().min(1),
  facts: claimFactsSchema,
  report: checkReportSchema.nullable(),
  letterText: z.string().nullable(),
  letterSentOn: isoDateSchema.nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  actionLog: z.array(actionLogEntrySchema),
});

export type CaseState = z.infer<typeof caseStateSchema>;
export type ActionLogEntry = z.infer<typeof actionLogEntrySchema>;
export type Case = z.infer<typeof caseSchema>;
