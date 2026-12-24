import { respond } from '../../_server/respond';
import { checkBodySchema, readBody, runCheck } from '../../_server/run-check';

export function POST(request: Request): Promise<Response> {
  return respond('check', async () => runCheck(await readBody(request, checkBodySchema)).report);
}
