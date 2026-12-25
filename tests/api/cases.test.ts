import { beforeAll, beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { DELETE as remove, GET as open, PATCH as update } from '@/app/api/cases/[id]/route';
import { POST as escalate } from '@/app/api/cases/[id]/escalation/route';
import { POST as move } from '@/app/api/cases/[id]/transitions/route';
import { GET as list, POST as create } from '@/app/api/cases/route';
import { ApiProblem } from '@/app/_server/respond';
import * as session from '@/app/_server/session';
import { newProgress, type CaseAction } from '@/cases';
import { savedCaseSchema, type SavedCase } from '@/schemas';
import { anna, as, ben, migrate, resetUsers } from '../support/database';
import { readFacts } from '../support/demo-cases';
import { errorOf } from '../support/reading';

/** The routes run against the real migrations. Only the sign-in service is stood in for. */
let user: string | null = anna;
let logged: string[] = [];

const today = new Date().toISOString().slice(0, 10);
const request = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('http://localhost/api', { method: 'POST', body: JSON.stringify(body), headers });
const at = (id: string) => ({ params: Promise.resolve({ id }) });
const saved = async (response: Response): Promise<SavedCase> => {
  expect(response.status).toBe(200);
  return savedCaseSchema.parse(await response.json());
};
const unsaved = (change: Record<string, unknown> = {}) => {
  const { state, letterText, letterApprovedAt, letterSentOn, replies, actionLog } = newProgress();
  const progress = { state, letterText, letterApprovedAt, letterSentOn, replies, actionLog };
  return {
    title: 'My claim',
    packId: 'india',
    facts: readFacts('d1'),
    letterDraft: null,
    ...progress,
    ...change,
  };
};
const make = async (change = {}) => saved(await create(request(unsaved(change))));
const step = (item: SavedCase, action: CaseAction, change = {}) =>
  move(request({ revision: item.revision, today, action, ...change }), at(item.id));
const play = async (item: SavedCase, actions: CaseAction[]) => {
  let current = item;
  for (const action of actions) current = await saved(await step(current, action));
  return current;
};
const sentOn: CaseAction[] = [
  { type: 'check-run' },
  { type: 'approve-letter', text: 'Dear insurer' },
  { type: 'mark-sent', on: '2026-09-10' },
];

// Starting a database takes a while on a busy computer.
beforeAll(migrate, 60_000);
beforeEach(async () => {
  await resetUsers();
  user = anna;
  logged = [];
  vi.spyOn(console, 'info').mockImplementation((line: string) => void logged.push(line));
  vi.spyOn(session, 'signedIn').mockImplementation(() => {
    if (!user) return Promise.reject(new ApiProblem(401, 'not-signed-in', 'Please sign in first.'));
    const caller = user;
    return Promise.resolve(async (name, values) => {
      const names = Object.keys(values);
      const given = names.map((key, index) => `${key} => $${index + 1}`).join(', ');
      try {
        const [row] = await as<{ data: unknown }>(
          caller,
          `select public.${name}(${given}) as data`,
          names.map((key) => values[key]),
        );
        return { data: row?.data ?? null, error: null };
      } catch (error) {
        return { data: null, error: { code: (error as { code: string }).code } };
      }
    });
  });
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('F12 saved cases', () => {
  it('needs a signed-in user for every route', async () => {
    const { id } = await make();
    user = null;
    const answers = await Promise.all([
      list(),
      create(request(unsaved())),
      open(request({}), at(id)),
      update(request({}), at(id)),
      remove(request({}), at(id)),
      move(request({}), at(id)),
      escalate(request({}), at(id)),
    ]);
    expect(answers.map(({ status }) => status)).toEqual(Array(7).fill(401));
  });

  it('answers another user exactly as if the case did not exist', async () => {
    const item = await make();
    user = ben;
    const nowhere = '00000000-0000-4000-8000-000000000000';
    for (const id of [item.id, nowhere, 'not-an-id']) {
      const answers = await Promise.all([
        open(request({}), at(id)),
        update(request({ revision: 1, title: 'x' }), at(id)),
        remove(request({}), at(id)),
        step({ ...item, id }, { type: 'check-run' }),
        escalate(request({ today, inCourt: false }), at(id)),
      ]);
      for (const answer of answers) {
        expect([answer.status, (await errorOf(answer)).code]).toEqual([404, 'unknown-case']);
      }
    }
    expect(await (await list()).json()).toEqual([]);
    user = anna;
    expect(await saved(await open(request({}), at(item.id)))).toEqual(item);
  });

  it('saves work done before signing up with nothing lost', async () => {
    const done = {
      state: 'letter-approved',
      letterText: 'Dear insurer',
      letterApprovedAt: '2026-12-24T10:00:00.123Z',
      actionLog: [
        { at: '2026-12-24T09:00:00.000Z', actor: 'user', action: 'check-run', affectedIds: [] },
      ],
    };
    const item = await make(done);
    expect(item).toMatchObject({ ...done, facts: readFacts('d1'), revision: 1 });
    // Worked out on the server, not sent by the page.
    expect(item.report?.totals?.questionableMinor).toBe(3_000_000);
  });

  it('refuses a report from the page, and a state without its letter', async () => {
    expect((await create(request(unsaved({ report: {} })))).status).toBe(400);
    expect((await create(request(unsaved({ state: 'sent' })))).status).toBe(400);
    const open = readFacts('d1');
    open.bill.totalMinor.status = 'extracted';
    expect((await create(request(unsaved({ state: 'checked', facts: open })))).status).toBe(422);
  });

  it('refuses a change that comes from another site', async () => {
    const answer = await create(request(unsaved(), { 'sec-fetch-site': 'cross-site' }));
    expect([answer.status, (await errorOf(answer)).code]).toEqual([403, 'other-site']);
  });

  it('refuses an old copy and keeps the newer one', async () => {
    const item = await make();
    await saved(await update(request({ revision: 1, title: 'Newer' }), at(item.id)));
    const late = await update(request({ revision: 1, title: 'Older' }), at(item.id));
    expect([late.status, (await errorOf(late)).code]).toEqual([409, 'changed-elsewhere']);
    expect((await saved(await open(request({}), at(item.id)))).title).toBe('Newer');
  });

  it('takes a case from the check to the escalation file', async () => {
    const sent = await play(await make(), sentOn);
    expect(sent).toMatchObject({ state: 'sent', letterText: 'Dear insurer', letterDraft: null });
    const [row] = (await (await list()).json()) as { deadlines: { replyTarget: unknown } }[];
    expect(row?.deadlines.replyTarget).toMatchObject({ date: '2026-09-24' });

    const early = await escalate(request({ today, inCourt: false }), at(sent.id));
    expect((await errorOf(early)).code).toBe('route-not-open');
    const ready = await play(sent, [{ type: 'mark-no-reply' }, { type: 'escalate' }]);
    const file = await escalate(request({ today, inCourt: false }), at(ready.id));
    expect(await file.json()).toMatchObject({ disputedMinor: 3_000_000 });
  });

  it('refuses a move that is not allowed, and changes nothing', async () => {
    const item = await make();
    const answer = await step(item, { type: 'escalate' });
    expect([answer.status, (await errorOf(answer)).code]).toEqual([409, 'move-not-allowed']);
    expect(await saved(await open(request({}), at(item.id)))).toEqual(item);
    const future = await step(item, { type: 'check-run' }, { today: '2031-01-01' });
    expect(future.status).toBe(400);
  });

  it('keeps the text and drops the approval when a letter is edited', async () => {
    const approved = await play(await make(), sentOn.slice(0, 2));
    const editing = await play(approved, [{ type: 'edit-letter' }]);
    expect(editing).toMatchObject({
      state: 'checked',
      letterText: null,
      letterApprovedAt: null,
      letterDraft: 'Dear insurer',
    });
    const typed = await update(
      request({ revision: editing.revision, letterDraft: 'Dear sir' }),
      at(editing.id),
    );
    expect((await saved(typed)).letterDraft).toBe('Dear sir');
  });

  it('forgets the old report when the facts change or the case starts again', async () => {
    const checked = await play(await make(), [{ type: 'check-run' }]);
    const facts = readFacts('d2');
    const changed = await update(request({ revision: checked.revision, facts }), at(checked.id));
    expect((await saved(changed)).report).toBeNull();

    const answered = await play(await make(), [
      ...sentOn,
      {
        type: 'record-reply',
        reply: { id: 'r1', receivedOn: '2026-09-20', type: 'rejected', summary: '' },
      },
      { type: 'confirm-reply', id: 'r1', replyType: 'rejected' },
    ]);
    expect(answered.replies).toHaveLength(1);
    const again = await play(answered, [{ type: 'new-facts' }]);
    expect(again).toMatchObject({ state: 'checked', report: null, letterText: null, replies: [] });
    // No letter can be approved until the check has run again.
    const early = await step(again, { type: 'approve-letter', text: 'Letter' });
    expect(early.status).toBe(409);
  });

  it('does not change the facts once the letter is approved', async () => {
    const approved = await play(await make(), sentOn.slice(0, 2));
    const body = { revision: approved.revision, facts: readFacts('d2') };
    expect((await update(request(body), at(approved.id))).status).toBe(409);
  });

  it('deletes a case for good', async () => {
    const item = await make();
    expect((await remove(request({}), at(item.id))).status).toBe(200);
    expect((await open(request({}), at(item.id))).status).toBe(404);
  });

  it('logs no title, amount or letter text', async () => {
    await play(await make({ title: 'Meera Nair' }), sentOn);
    expect(logged.length).toBeGreaterThan(3);
    expect(logged.join()).not.toMatch(/Meera|Dear insurer|30,?000/);
  });
});
