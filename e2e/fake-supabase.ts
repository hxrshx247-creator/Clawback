import { createHmac, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { as, db, migrate } from '../tests/support/database.ts';

/**
 * Stands in for Supabase in the browser tests: its sign-in service, and its way of calling database
 * functions. The database is the real one from `supabase/migrations`, access rules included.
 */
const users = new Map<string, { id: string; email: string; password: string }>();
const code = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');

function tokenFor(id: string, email: string): string {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    sub: id,
    email,
    role: 'authenticated',
    aud: 'authenticated',
    iat: now,
    exp: now + 3600,
  };
  const text = `${code({ alg: 'HS256', typ: 'JWT' })}.${code(claims)}`;
  return `${text}.${createHmac('sha256', 'test').update(text).digest('base64url')}`;
}

function userOf(header = ''): string | null {
  const [, claims = ''] = header.replace('Bearer ', '').split('.');
  try {
    const { sub } = JSON.parse(Buffer.from(claims, 'base64url').toString()) as { sub: string };
    return [...users.values()].some(({ id }) => id === sub) ? sub : null;
  } catch {
    return null;
  }
}

const sessionFor = ({ id, email }: { id: string; email: string }) => ({
  access_token: tokenFor(id, email),
  token_type: 'bearer',
  expires_in: 3600,
  refresh_token: randomUUID(),
  user: { id, email, aud: 'authenticated', role: 'authenticated' },
});

async function answer(
  method: string,
  path: string,
  body: Record<string, unknown>,
  headers: { authorization: string | undefined; apikey: string | undefined },
): Promise<[number, unknown]> {
  const caller = userOf(headers.authorization);
  const email = String(body['email']);
  const known = users.get(email);
  if (path === '/health') return [200, {}];
  if (path === '/auth/v1/signup') {
    if (known) return [422, { error_code: 'user_already_exists', msg: 'User already registered' }];
    const user = { id: randomUUID(), email, password: String(body['password']) };
    await db.query('insert into auth.users values ($1)', [user.id]);
    users.set(email, user);
    return [200, sessionFor(user)];
  }
  if (path === '/auth/v1/token') {
    if (known && known.password === body['password']) return [200, sessionFor(known)];
    return [400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' }];
  }
  if (path === '/auth/v1/user') {
    const user = [...users.values()].find(({ id }) => id === caller);
    return user ? [200, sessionFor(user).user] : [403, { error_code: 'bad_jwt', msg: 'bad' }];
  }
  if (path === '/auth/v1/logout') return [204, null];
  if (path.startsWith('/auth/v1/admin/users/')) {
    if (headers.apikey !== 'fake-secret-key') return [401, { msg: 'no' }];
    const id = path.split('/').at(-1) ?? '';
    if (method === 'GET') return [200, { id }];
    await db.query('delete from auth.users where id = $1', [id]);
    for (const [key, user] of users) if (user.id === id) users.delete(key);
    return [200, {}];
  }
  if (path.startsWith('/rest/v1/rpc/')) {
    const names = Object.keys(body);
    if (![path.split('/').at(-1) ?? '', ...names].every((name) => /^[a-z_]+$/.test(name))) {
      return [400, { code: 'bad' }];
    }
    const given = names.map((name, index) => `${name} => $${index + 1}`).join(', ');
    try {
      const sql = `select public.${path.split('/').at(-1)}(${given}) as data`;
      const [row] = await as<{ data: unknown }>(
        caller,
        sql,
        names.map((name) => body[name]),
      );
      return [200, row?.data ?? null];
    } catch (error) {
      const { code: sqlCode, message } = error as { code: string; message: string };
      return [400, { code: sqlCode, message, details: null, hint: null }];
    }
  }
  return [404, { msg: 'not here' }];
}

await migrate();
createServer((request, response) => {
  let text = '';
  request.on('data', (part) => (text += String(part)));
  request.on('end', () => {
    const { pathname } = new URL(request.url ?? '/', 'http://localhost');
    const { authorization, apikey } = request.headers;
    const headers = { authorization, apikey: typeof apikey === 'string' ? apikey : undefined };
    const body = JSON.parse(text || '{}') as Record<string, unknown>;
    void answer(request.method ?? 'GET', pathname, body, headers).then(([status, value]) => {
      response.writeHead(status, { 'content-type': 'application/json' });
      response.end(status === 204 ? undefined : JSON.stringify(value));
    });
  });
}).listen(3101);
