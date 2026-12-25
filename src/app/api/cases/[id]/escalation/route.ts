import { z } from 'zod';
import { buildEscalationFile } from '@/cases';
import { isoDateSchema } from '@/schemas';
import { ApiProblem, respond } from '../../../../_server/respond';
import { readBody } from '../../../../_server/run-check';
import { checkedToday, openCase, packOf } from '../../../../_server/saved-cases';
import { sameSiteOnly, signedIn } from '../../../../_server/session';

const bodySchema = z.strictObject({ today: isoDateSchema, inCourt: z.boolean() });

/** Puts the file together from the saved case. Nothing in it is worked out again. */
export function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  return respond('case-escalation', async () => {
    sameSiteOnly(request);
    const call = await signedIn();
    const { today, inCourt } = await readBody(request, bodySchema);
    const saved = await openCase(call, (await params).id);
    const { facts, report } = saved;
    const outcome = buildEscalationFile({
      progress: saved,
      facts,
      report,
      pack: packOf(saved.packId),
      today: checkedToday(today, new Date()),
      inCourt,
    });
    if (outcome.ok) return outcome.file;
    throw new ApiProblem(409, outcome.code, 'The file cannot be prepared yet.');
  });
}
