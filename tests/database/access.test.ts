import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { anna, as, ben, db, migrate, resetUsers } from '../support/database';

const caseId = '00000000-0000-4000-8000-0000000000c1';
const tables = [
  'cases',
  'case_facts',
  'check_reports',
  'letters',
  'replies',
  'action_log',
  'reading_usage',
];

const entry = (action: string) => ({
  at: '2026-12-25T10:00:00Z',
  actor: 'user',
  action,
  affectedIds: ['cut-1'],
});
const reply = {
  id: 'r1',
  receivedOn: '2026-12-20',
  type: 'rejected',
  summary: '',
  confirmedAt: null,
};

function save(user: string, change: Record<string, unknown> = {}) {
  const given = {
    id: caseId,
    revision: 0,
    title: 'My claim',
    state: 'checked',
    pack: 'india',
    packVersion: '1.1.1',
    sentOn: null,
    facts: { bill: 1 },
    engine: '1.1.0',
    report: { total: 1 },
    letter: 'Dear insurer',
    approvedAt: '2026-12-25T10:00:00Z',
    replies: [reply],
    log: [entry('check-run')],
    ...change,
  };
  const values = Object.values(given);
  return as<{ revision: number }>(
    user,
    `select public.save_case(${values.map((_, index) => `$${index + 1}`).join(',')}) as revision`,
    values,
  ).then(([row]) => row?.revision);
}

// Starting a database takes a while on a busy computer.
beforeAll(migrate, 60_000);

beforeEach(async () => {
  await resetUsers();
  await save(anna);
});

describe('F12 who can see and change what', () => {
  it('covers every table, so a new one without access rules fails here', async () => {
    const { rows } = await db.query<{ name: string; locked: boolean; rules: number }>(`
      select c.relname as name, c.relrowsecurity as locked,
        (select count(*)::int from pg_policy p where p.polrelid = c.oid) as rules
      from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p','v','m','f')`);
    expect(rows.map(({ name }) => name).sort()).toEqual([...tables].sort());
    expect(rows.filter(({ locked, rules }) => !locked || rules === 0)).toEqual([]);
  });

  it.each(tables)('hides %s from another user, and refuses a visitor', async (table) => {
    if (table === 'reading_usage') await as(anna, 'select public.take_reading()');
    expect(await as(anna, `select * from public.${table}`)).toHaveLength(1);
    expect(await as(ben, `select * from public.${table}`)).toEqual([]);
    await expect(as(null, `select * from public.${table}`)).rejects.toThrow(/permission denied/);
  });

  it('gives a visitor no function to call', async () => {
    await expect(as(null, 'select public.take_reading()')).rejects.toThrow(/permission denied/);
    const { rows } = await db.query<{ name: string }>(`
      select proname as name from pg_proc where pronamespace = 'public'::regnamespace
        and has_function_privilege('anon', oid, 'execute')`);
    expect(rows).toEqual([]);
  });

  it('does not let another user change or delete a case', async () => {
    expect(await as(ben, `update public.cases set title = 'x' returning id`)).toEqual([]);
    expect(await as(ben, 'delete from public.cases returning id')).toEqual([]);
    expect(await as(ben, `update public.letters set text = 'x' returning id`)).toEqual([]);
    expect(await as(ben, `update public.replies set summary = 'x' returning id`)).toEqual([]);
    expect(await as(ben, 'delete from public.replies returning id')).toEqual([]);
    const [kept] = await as(anna, 'select title from public.cases');
    expect(kept).toEqual({ title: 'My claim' });
  });

  it('does not let another user add anything to a case', async () => {
    const adds = [
      `insert into public.case_facts (case_id, version, facts) values ('${caseId}', 9, '{}')`,
      `insert into public.action_log values ('${caseId}', 9, now(), 'user', 'check-run', '{}')`,
      `insert into public.replies values ('${caseId}', 'r9', '2026-12-20', 'accepted', '', null)`,
    ];
    for (const sql of adds) await expect(as(ben, sql)).rejects.toThrow(/row-level security/);
  });

  it('answers a stranger as if the case did not exist', async () => {
    await expect(save(ben, { revision: 1 })).rejects.toMatchObject({ code: 'CB404' });
  });

  it('never lets the app name or change the owner', async () => {
    const make = `insert into public.cases (id, owner_id, title, state, pack_id, pack_version)
      values (gen_random_uuid(), '${ben}', 't', 'draft', 'india', '1')`;
    await expect(as(anna, make)).rejects.toThrow(/permission denied/);
    await expect(as(anna, `update public.cases set owner_id = '${ben}'`)).rejects.toThrow(
      /permission denied/,
    );
  });

  it('keeps facts, reports and the log as they were written', async () => {
    for (const table of ['case_facts', 'check_reports', 'action_log']) {
      await expect(as(anna, `delete from public.${table}`)).rejects.toThrow(/permission denied/);
      await expect(as(anna, `update public.${table} set case_id = case_id`)).rejects.toThrow(
        /permission denied/,
      );
    }
  });
});

describe('F12 saving a case', () => {
  it('refuses an old copy and keeps the newer one', async () => {
    expect(await save(anna, { revision: 1, title: 'Newer' })).toBe(2);
    await expect(save(anna, { revision: 1, title: 'Older' })).rejects.toMatchObject({
      code: 'CB409',
    });
    expect(await as(anna, 'select title, revision from public.cases')).toEqual([
      { title: 'Newer', revision: 2 },
    ]);
  });

  it('adds a version only when the facts change, and never edits an old one', async () => {
    await save(anna, { revision: 1 });
    await save(anna, { revision: 2, facts: { bill: 2 }, report: { total: 2 } });
    expect(await as(anna, 'select version, facts from public.case_facts order by version')).toEqual(
      [
        { version: 1, facts: { bill: 1 } },
        { version: 2, facts: { bill: 2 } },
      ],
    );
    expect(await as(anna, 'select id from public.check_reports')).toHaveLength(2);
  });

  it('stores nothing when one part is refused', async () => {
    const bad = { ...entry('check-run'), affectedIds: ['Meera Nair, 30,000'] };
    const log = [entry('check-run'), bad];
    await expect(save(anna, { revision: 1, title: 'Half', log })).rejects.toThrow(
      /check constraint/,
    );
    expect(await as(anna, 'select title from public.cases')).toEqual([{ title: 'My claim' }]);
  });

  it('clears the approval when the approved letter is edited', async () => {
    await as(anna, `update public.letters set text = 'Changed'`);
    expect(await as(anna, 'select approved_at from public.letters')).toEqual([
      { approved_at: null },
    ]);
  });

  it('only adds to the log', async () => {
    await save(anna, { revision: 1, log: [entry('rewritten'), entry('letter-sent')] });
    expect(await as(anna, 'select action from public.action_log order by position')).toEqual([
      { action: 'check-run' },
      { action: 'letter-sent' },
    ]);
  });

  it('updates a reply when the user confirms it', async () => {
    const confirmed = { ...reply, confirmedAt: '2026-12-25T11:00:00Z' };
    await save(anna, { revision: 1, replies: [confirmed] });
    const [stored] = await as(anna, 'select confirmed_at from public.replies');
    expect(stored?.['confirmed_at']).toBeInstanceOf(Date);
  });
});

it('removes a reply that is no longer part of the case', async () => {
  await save(anna, { revision: 1, replies: [] });
  expect(await as(anna, 'select id from public.replies')).toEqual([]);
});

describe('F12 deleting and limits', () => {
  it.each([
    ['a case', () => as(anna, 'delete from public.cases')],
    ['an account', () => db.query('delete from auth.users where id = $1', [anna])],
  ])('removes every related row with %s', async (_name, remove) => {
    if (_name === 'an account') await as(anna, 'select public.take_reading()');
    await remove();
    for (const table of tables) {
      expect((await db.query(`select * from public.${table}`)).rows, table).toEqual([]);
    }
  });

  it('refuses the eleventh reading in a day, for that user only', async () => {
    const take = async (user: string) =>
      (await as<{ ok: boolean }>(user, 'select public.take_reading() as ok'))[0]?.ok;
    for (let reading = 1; reading <= 10; reading += 1) expect(await take(anna)).toBe(true);
    expect(await take(anna)).toBe(false);
    expect(await take(ben)).toBe(true);
    await expect(as(anna, 'update public.reading_usage set count = 1')).rejects.toThrow(
      /permission denied/,
    );
  });
});
