import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { findDeadlines } from '@/engine';
import { caseStateSchema, isoDateSchema, replySchema } from '@/schemas';
import { respond } from '../../_server/respond';
import { readBody } from '../../_server/run-check';
import { createBodySchema, createCase, packOf } from '../../_server/saved-cases';
import { sameSiteOnly, signedIn } from '../../_server/session';

const rowsSchema = z.array(
  z.object({
    id: z.uuid(),
    title: z.string(),
    state: caseStateSchema,
    packId: z.string(),
    letterSentOn: isoDateSchema.nullable(),
    updatedAt: z.iso.datetime(),
    replies: z.array(replySchema),
  }),
);

/** The user's own cases, newest first, each with the dates that matter next. */
export function GET(): Promise<Response> {
  return respond('cases-list', async () => {
    const { data, error } = await (await signedIn())('list_cases', {});
    if (error) throw new Error('The cases could not be listed');
    return rowsSchema.parse(data).map(({ replies, packId, ...row }) => ({
      ...row,
      packId,
      deadlines: row.letterSentOn ? findDeadlines(row.letterSentOn, replies, packOf(packId)) : null,
    }));
  });
}

export function POST(request: Request): Promise<Response> {
  return respond('cases-create', async () => {
    sameSiteOnly(request);
    const call = await signedIn();
    return createCase(call, await readBody(request, createBodySchema), randomUUID());
  });
}
