import { z } from 'zod';
import { ApiProblem, respond } from '../../_server/respond';
import { readBody } from '../../_server/run-check';
import { connect, sameSiteOnly } from '../../_server/session';

const bodySchema = z.strictObject({
  email: z.email().max(254),
  password: z.string().min(1).max(72),
});

export function GET(): Promise<Response> {
  return respond('session', async () => {
    const { data } = await (await connect()).auth.getClaims();
    return { email: data?.claims.email ?? null };
  });
}

/** Signs in. The answer is the same whether the email is unknown or the password is wrong. */
export function POST(request: Request): Promise<Response> {
  return respond('sign-in', async () => {
    sameSiteOnly(request);
    const body = await readBody(request, bodySchema);
    const { error } = await (await connect()).auth.signInWithPassword(body);
    if (error?.status === 429) {
      throw new ApiProblem(429, 'too-many-tries', 'Too many tries. Please wait a few minutes.');
    }
    if (error) throw new ApiProblem(401, 'sign-in-failed', 'That email and password do not match.');
    return { email: body.email };
  });
}

export function DELETE(request: Request): Promise<Response> {
  return respond('sign-out', async () => {
    sameSiteOnly(request);
    await (await connect()).auth.signOut({ scope: 'local' });
    return { email: null };
  });
}
