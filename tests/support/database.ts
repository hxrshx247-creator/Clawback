import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';

/**
 * Runs the real migration files in a PostgreSQL inside the test. Only the parts that Supabase itself
 * provides (roles, `auth.users` and `auth.uid()`) are stood in for, with the same open default
 * rights that Supabase gives new tables, so that a missing lock would show.
 */
const folder = path.resolve(import.meta.dirname, '../../supabase/migrations');
const supabase = `
  create role anon; create role authenticated;
  create schema auth; create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;`;

export const anna = '00000000-0000-4000-8000-00000000000a';
export const ben = '00000000-0000-4000-8000-00000000000b';
export const db = new PGlite();

/** Runs SQL the way the app does: as the signed-in user, or as a visitor when there is none. */
export async function as<T = Record<string, unknown>>(
  user: string | null,
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user ?? '']);
    await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`);
    return (await tx.query<T>(sql, params)).rows;
  });
}

export async function migrate(): Promise<void> {
  await db.exec(supabase);
  for (const file of readdirSync(folder).sort()) {
    await db.exec(readFileSync(path.join(folder, file), 'utf8'));
  }
}

/** Empties the database and leaves two users in it. */
export async function resetUsers(): Promise<void> {
  await db.exec(`delete from auth.users; insert into auth.users values ('${anna}'), ('${ben}');`);
}
