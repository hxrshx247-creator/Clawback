import { buildLetter } from '@/letter';
import { letterDetailsSchema } from '@/schemas';
import { ApiProblem, respond } from '../../_server/respond';
import { checkBodySchema, readBody, runCheck } from '../../_server/run-check';

const bodySchema = checkBodySchema.extend({ details: letterDetailsSchema });

/** Strict, so a request that carries an amount or a result is refused. */
export function POST(request: Request): Promise<Response> {
  return respond('letter', async () => {
    const { facts, packId, details } = await readBody(request, bodySchema);
    const { report, pack } = runCheck({ facts, packId });
    const letter = buildLetter(facts, report, pack, details);
    if (!letter) {
      throw new ApiProblem(409, 'nothing-to-dispute', 'There is nothing to dispute in this claim.');
    }
    return letter;
  });
}
