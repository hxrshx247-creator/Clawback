import { z } from 'zod';
import { checkClaim } from '@/engine';
import { findPack } from '@/packs';
import { claimFactsSchema } from '@/schemas';
import { ApiProblem, readJson, respond } from '../../_server/respond';

const bodySchema = z.strictObject({ facts: claimFactsSchema, packId: z.string().min(1) });

export function POST(request: Request): Promise<Response> {
  return respond('check', async () => {
    const body = bodySchema.safeParse(await readJson(request));
    if (!body.success) {
      throw new ApiProblem(400, 'invalid-request', 'Some facts are not in a form we can check.', {
        // Paths only. The values are the user's and stay out of the answer.
        paths: body.error.issues.map(({ path }) => path.join('.')),
      });
    }
    const pack = findPack(body.data.packId);
    if (!pack) throw new ApiProblem(404, 'unknown-pack', 'There are no rules for that country.');
    const outcome = checkClaim(body.data.facts, pack);
    if (outcome.ok) return outcome.report;
    if (outcome.code === 'facts-unconfirmed') {
      throw new ApiProblem(422, outcome.code, 'Some facts still need your answer.', {
        paths: outcome.paths,
      });
    }
    throw new ApiProblem(422, outcome.code, 'The amounts do not add up yet.', {
      differences: outcome.differences,
    });
  });
}
