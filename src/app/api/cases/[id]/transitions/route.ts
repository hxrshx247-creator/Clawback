import { respond } from '../../../../_server/respond';
import { readBody } from '../../../../_server/run-check';
import { transitionBodySchema, transitionCase } from '../../../../_server/saved-cases';
import { sameSiteOnly, signedIn } from '../../../../_server/session';

export function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  return respond('case-transition', async () => {
    sameSiteOnly(request);
    const call = await signedIn();
    const body = await readBody(request, transitionBodySchema);
    return transitionCase(call, (await params).id, body, new Date());
  });
}
