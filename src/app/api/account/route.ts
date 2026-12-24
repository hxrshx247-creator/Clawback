import { z } from 'zod';
import { ApiProblem, respond } from '../../_server/respond';
import { readBody } from '../../_server/run-check';
import { administrator, connect, sameSiteOnly } from '../../_server/session';

const bodySchema = z.strictObject({
  email: z.email().max(254),
  password: z.string().min(8).max(72),
});

/** Creates an account. A refusal never says whether the email is already registered. */
export function POST(request: Request): Promise<Response> {
  return respond('account-create', async () => {
    sameSiteOnly(request);
    const body = await readBody(request, bodySchema);
    const { data, error } = await (await connect()).auth.signUp(body);
    if (error?.status === 429) {
      throw new ApiProblem(429, 'too-many-tries', 'Too many tries. Please wait a few minutes.');
    }
    if (error || !data.session) {
      throw new ApiProblem(
        400,
        'account-not-created',
        'We could not create that account. If you already have one, sign in instead. Otherwise try a longer password.',
      );
    }
    return { email: body.email };
  });
}

/** Deletes the sign-in record. The database then removes every row that belongs to it. */
export function DELETE(request: Request): Promise<Response> {
  return respond('account-delete', async () => {
    sameSiteOnly(request);
    const client = await connect();
    const { data } = await client.auth.getUser();
    if (!data.user) throw new ApiProblem(401, 'not-signed-in', 'Please sign in first.');
    const { error } = await administrator().auth.admin.deleteUser(data.user.id);
    if (error) {
      throw new ApiProblem(
        502,
        'deletion-failed',
        'The account was not deleted. Please try again.',
      );
    }
    await client.auth.signOut({ scope: 'local' });
    return { deleted: true };
  });
}
