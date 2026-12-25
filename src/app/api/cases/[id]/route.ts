import { ApiProblem, respond } from '../../../_server/respond';
import { readBody } from '../../../_server/run-check';
import { openCase, updateBodySchema, updateCase } from '../../../_server/saved-cases';
import { sameSiteOnly, signedIn } from '../../../_server/session';

interface Context {
  params: Promise<{ id: string }>;
}

export function GET(_request: Request, { params }: Context): Promise<Response> {
  return respond('case-open', async () => openCase(await signedIn(), (await params).id));
}

export function PATCH(request: Request, { params }: Context): Promise<Response> {
  return respond('case-update', async () => {
    sameSiteOnly(request);
    const call = await signedIn();
    return updateCase(call, (await params).id, await readBody(request, updateBodySchema));
  });
}

/** Deletes the case and every row that belongs to it. */
export function DELETE(request: Request, { params }: Context): Promise<Response> {
  return respond('case-delete', async () => {
    sameSiteOnly(request);
    const call = await signedIn();
    const { id } = await openCase(call, (await params).id);
    const { data, error } = await call('delete_case', { p_id: id });
    if (error || data !== true) {
      throw new ApiProblem(502, 'deletion-failed', 'The case was not deleted. Please try again.');
    }
    return { deleted: true };
  });
}
