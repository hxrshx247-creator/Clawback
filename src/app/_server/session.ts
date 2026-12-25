import { createServerClient } from '@supabase/ssr';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { ApiProblem } from './respond';

/** Calls one of the functions in `supabase/migrations`, with the rights of the signed-in user. */
export type CallDatabase = (
  name: 'save_case' | 'open_case' | 'list_cases' | 'delete_case' | 'take_reading',
  values: Record<string, unknown>,
) => Promise<{ data: unknown; error: { code: string } | null }>;

/** Read by name when the app runs. Written out in full, a public value would be fixed by the build. */
const setting = (name: string) => process.env[name];

function settings(): { url: string; key: string } {
  const url = setting('NEXT_PUBLIC_SUPABASE_URL');
  const key = setting('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
  if (url && key) return { url, key };
  throw new ApiProblem(503, 'accounts-off', 'Accounts are not available here yet.');
}

/** The sign-in service for this request. The session lives in cookies that page scripts cannot read. */
export async function connect(): Promise<SupabaseClient> {
  const { url, key } = settings();
  const store = await cookies();
  return createServerClient(url, key, {
    cookieOptions: {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    },
    cookies: {
      getAll: () => store.getAll(),
      setAll: (all) => {
        for (const { name, value, options } of all) store.set(name, value, options);
      },
    },
  });
}

/** The database for the signed-in user, or a 401. */
export async function signedIn(): Promise<CallDatabase> {
  const client = await connect();
  const { data } = await client.auth.getClaims();
  if (!data) throw new ApiProblem(401, 'not-signed-in', 'Please sign in first.');
  return async (name, values) => {
    const answer = await client.rpc(name, values);
    return { data: answer.data as unknown, error: answer.error };
  };
}

/** Skips every access rule, so it is used for one thing only: deleting the user's own account. */
export function administrator() {
  const { url } = settings();
  const key = setting('SUPABASE_SECRET_KEY');
  if (!key) throw new ApiProblem(503, 'accounts-off', 'Accounts are not available here yet.');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Refuses a change that another site asked the browser to make. */
export function sameSiteOnly(request: Request): void {
  const site = request.headers.get('sec-fetch-site');
  if (site !== null && site !== 'same-origin') {
    throw new ApiProblem(403, 'other-site', 'This request came from another site.');
  }
}
