import { z } from 'zod';
import { checkClaim } from '@/engine';
import { findPack } from '@/packs';
import { claimFactsSchema, type CheckReport, type CountryPack } from '@/schemas';
import { ApiProblem, readJson } from './respond';

export const checkBodySchema = z.strictObject({
  facts: claimFactsSchema,
  packId: z.string().min(1),
});

/** Reads and validates a body. Names the paths that are wrong, and never repeats their values. */
export async function readBody<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  const body = schema.safeParse(await readJson(request));
  if (body.success) return body.data;
  throw new ApiProblem(400, 'invalid-request', 'Some facts are not in a form we can check.', {
    paths: body.error.issues.map(({ path }) => path.join('.')),
  });
}

/** Runs a fresh check. Nothing calculated is ever taken from the browser. */
export function runCheck({ facts, packId }: z.infer<typeof checkBodySchema>): {
  report: CheckReport;
  pack: CountryPack;
} {
  const pack = findPack(packId);
  if (!pack) throw new ApiProblem(404, 'unknown-pack', 'There are no rules for that country.');
  const outcome = checkClaim(facts, pack);
  if (outcome.ok) return { report: outcome.report, pack };
  if (outcome.code === 'facts-unconfirmed') {
    throw new ApiProblem(422, outcome.code, 'Some facts still need your answer.', {
      paths: outcome.paths,
    });
  }
  throw new ApiProblem(422, outcome.code, 'The amounts do not add up yet.', {
    differences: outcome.differences,
  });
}
