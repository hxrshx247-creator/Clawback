import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as check } from '@/app/api/check/route';
import { GET as demo } from '@/app/api/demos/[id]/route';
import { POST as letter } from '@/app/api/letter/route';
import { GET as packs } from '@/app/api/packs/route';
import { POST as read } from '@/app/api/read/route';
import * as live from '@/app/_server/live-reading';
import { ApiProblem } from '@/app/_server/respond';
import * as session from '@/app/_server/session';
import { editFact, markUnknown } from '@/app/_claim/fact-edit';
import type { CheckReport, ClaimFacts, Reading } from '@/schemas';
import { readExpected, readFacts } from '../support/demo-cases';
import {
  demoFiles,
  documents,
  errorOf,
  fakeModel,
  makePdf,
  savedParts,
  type Document,
} from '../support/reading';

let logged: string[] = [];

beforeEach(() => {
  logged = [];
  vi.spyOn(console, 'info').mockImplementation((line: string) => void logged.push(line));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

function checkRequest(body: unknown): Request {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  return new Request('http://localhost/api/check', { method: 'POST', body: text });
}

function uploadRequest(files: Partial<Record<Document, Uint8Array>>, fictional = 'yes'): Request {
  const form = new FormData();
  form.set('fictional', fictional);
  for (const document of documents) {
    const bytes = files[document];
    if (bytes) form.set(document, new File([new Uint8Array(bytes)], `${document}.pdf`));
  }
  return new Request('http://localhost/api/read', { method: 'POST', body: form });
}

describe('POST /api/check', () => {
  it.each(['d1', 'd2', 'd3', 'd4', 'd5', 'd6'])(
    'gives the hand-worked answer for %s',
    async (id) => {
      const expected = readExpected(id);
      const facts = readFacts(expected.factsFrom);
      const response = await check(checkRequest({ facts, packId: expected.packId }));
      expect(response.status).toBe(200);
      const report = (await response.json()) as CheckReport;
      expect(report.totals).toEqual(expected.totals);
      expect(report.canDispute).toBe(expected.canDispute);
      expect(report.findings.map(({ outcome, ruleId }) => ({ ruleId, outcome }))).toEqual(
        expected.findings,
      );
    },
  );

  it('answers 400 to a body it cannot read, without repeating it', async () => {
    const facts = readFacts('d1');
    for (const body of ['{', '[]', { facts: { secret: 'Meera' }, packId: 'india' }]) {
      const response = await check(checkRequest(body));
      expect(response.status).toBe(400);
      expect(JSON.stringify(await errorOf(response))).not.toContain('Meera');
    }
    const withResult = { facts, packId: 'india', totals: { questionableMinor: 1 } };
    expect((await check(checkRequest(withResult))).status).toBe(400);
    expect((await check(checkRequest(' '.repeat(500_001)))).status).toBe(400);
  });

  it('answers 404 to an unknown pack', async () => {
    const response = await check(checkRequest({ facts: readFacts('d1'), packId: 'atlantis' }));
    expect([response.status, (await errorOf(response)).code]).toEqual([404, 'unknown-pack']);
  });

  it('F3.1 refuses facts nobody confirmed', async () => {
    const facts = readFacts('d1');
    facts.bill.totalMinor.status = 'extracted';
    const response = await check(checkRequest({ facts, packId: 'india' }));
    expect(response.status).toBe(422);
    expect(await errorOf(response)).toMatchObject({
      code: 'facts-unconfirmed',
      details: { paths: ['bill.totalMinor'] },
    });
  });

  it('F3.2 refuses a ₹1 difference and says how much it is', async () => {
    const facts = editFact(readFacts('d1'), 'bill.totalMinor', 23_200_100);
    const response = await check(checkRequest({ facts, packId: 'india' }));
    expect(response.status).toBe(422);
    const { code, details } = await errorOf(response);
    expect(code).toBe('totals-disagree');
    expect(details).toMatchObject({
      differences: [{ expectedMinor: 23_200_100, actualMinor: 23_200_000 }, {}],
    });
  });

  it('F3.3 turns "I don’t know" into needs proof', async () => {
    const facts: ClaimFacts = markUnknown(readFacts('d1'), 'policy.roomLimitPerDayMinor');
    const response = await check(checkRequest({ facts, packId: 'india' }));
    const report = (await response.json()) as CheckReport;
    // The 57,000 that depends on the limit needs proof. Exempt items are owed whatever the limit is.
    expect(report.totals).toMatchObject({
      validMinor: 0,
      needsProofMinor: 5_700_000,
      questionableMinor: 3_000_000,
    });
  });
});

describe('GET /api/packs and /api/demos/{id}', () => {
  it('lists the packs', async () => {
    const list = (await (await packs()).json()) as { id: string }[];
    expect(list.map(({ id }) => id)).toEqual(['india', 'meridia']);
  });

  it('returns a demo labelled as saved, and 404 for an unknown one', async () => {
    const open = (id: string) =>
      demo(new Request('http://localhost'), { params: Promise.resolve({ id }) });
    const found = (await (await open('d5')).json()) as { packId: string; reading: Reading };
    expect(found.packId).toBe('meridia');
    expect(found.reading.origin).toBe('saved');
    const response = await open('nope');
    expect([response.status, (await errorOf(response)).code]).toEqual([404, 'unknown-demo']);
  });
});

describe('POST /api/read', () => {
  const useModel = (...replies: Parameters<typeof fakeModel>) => {
    vi.spyOn(live, 'liveReader').mockReturnValue(fakeModel(...replies).ask);
  };
  const countReadings = (allowed: boolean) => {
    const call = vi.fn(() => Promise.resolve({ data: allowed, error: null }));
    vi.spyOn(session, 'signedIn').mockResolvedValue(call);
    return call;
  };
  beforeEach(() => {
    countReadings(true);
  });

  it('F12 needs an account, and refuses the eleventh reading of the day', async () => {
    const { ask, asked } = fakeModel();
    vi.spyOn(live, 'liveReader').mockReturnValue(ask);
    countReadings(false);
    const over = await read(uploadRequest(demoFiles('d1')));
    expect([over.status, (await errorOf(over)).code]).toEqual([429, 'daily-limit']);
    const signedOut = new ApiProblem(401, 'not-signed-in', 'Please sign in first.');
    vi.spyOn(session, 'signedIn').mockRejectedValue(signedOut);
    const samples = await read(uploadRequest(demoFiles('d1')));
    const own = await read(
      uploadRequest({ ...demoFiles('d1'), policy: await makePdf(['Another policy']) }),
    );
    expect([samples.status, own.status]).toEqual([401, 401]);
    // The sample documents have a saved reading, which needs no account.
    expect((await errorOf(samples)).details).toEqual({ demoId: 'd1' });
    expect((await errorOf(own)).message).toBe('Please sign in first.');
    expect(asked).toEqual([]);
  });

  it('asks for a file that was not chosen, and names an empty one as empty', async () => {
    const send = async (file: File) => {
      const form = new FormData();
      form.set('fictional', 'yes');
      form.set('policy', file);
      const request = new Request('http://localhost/api/read', { method: 'POST', body: form });
      return (await errorOf(await read(request))).message;
    };
    expect(await send(new File([], ''))).toBe('Add the policy.');
    expect(await send(new File([], 'policy.pdf'))).toContain('is empty');
  });

  it('counts one reading, and none for files that cannot be read', async () => {
    const call = countReadings(true);
    useModel({ kind: 'completed', output: savedParts('d1').output });
    await read(uploadRequest({ policy: demoFiles('d1').policy }));
    expect(call).not.toHaveBeenCalled();
    await read(uploadRequest(demoFiles('d1')));
    expect(call.mock.calls).toEqual([['take_reading', {}]]);
  });

  it('returns draft facts for the three demo files', async () => {
    useModel({ kind: 'completed', output: savedParts('d1').output });
    const response = await read(uploadRequest(demoFiles('d1')));
    expect(response.status).toBe(200);
    const reading = (await response.json()) as Reading;
    expect(reading).toMatchObject({ origin: 'live', warnings: [] });
    expect(reading.facts.bill.totalMinor.status).toBe('extracted');
  });

  it('F1.2 and F1.3 give each bad file its own code and status', async () => {
    const good = demoFiles('d1');
    const cases: [Uint8Array, number, string][] = [
      [await makePdf([null]), 422, 'no-readable-text'],
      [new TextEncoder().encode('not a pdf'), 400, 'not-a-pdf'],
      [new Uint8Array(4.2 * 1024 * 1024), 413, 'files-too-large'],
      [new Uint8Array(6 * 1024 * 1024), 413, 'files-too-large'],
    ];
    for (const [policy, status, code] of cases) {
      const response = await read(uploadRequest({ ...good, policy }));
      expect([response.status, (await errorOf(response)).code]).toEqual([status, code]);
    }
  });

  it('needs the tick that the documents are fictional', async () => {
    const response = await read(uploadRequest(demoFiles('d1'), 'no'));
    expect([response.status, (await errorOf(response)).code]).toEqual([
      400,
      'not-marked-fictional',
    ]);
  });

  it('answers 400 to something that is not a form', async () => {
    const request = new Request('http://localhost/api/read', { method: 'POST', body: '{}' });
    expect((await read(request)).status).toBe(400);
  });

  it('answers 502 when the reading fails, and 504 when it takes too long', async () => {
    useModel({ kind: 'limit-reached' });
    const limited = await read(uploadRequest(demoFiles('d1')));
    expect([limited.status, (await errorOf(limited)).code]).toEqual([503, 'reading-limit-reached']);
    useModel({ kind: 'refused' });
    expect((await read(uploadRequest(demoFiles('d1')))).status).toBe(502);
    vi.spyOn(live, 'liveReader').mockReturnValue(() => Promise.reject(new Error('late')));
    vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort());
    const late = await read(uploadRequest(demoFiles('d1')));
    expect([late.status, (await errorOf(late)).code]).toEqual([504, 'reading-timed-out']);
  });

  it('answers 503 when live reading is off, and offers the saved reading for demo files', async () => {
    vi.spyOn(live, 'liveReader').mockReturnValue(null);
    const known = await read(uploadRequest(demoFiles('d3')));
    expect(known.status).toBe(503);
    expect((await errorOf(known)).details).toEqual({ demoId: 'd3' });
    const own = await read(
      uploadRequest({ ...demoFiles('d3'), policy: await makePdf(['Another policy']) }),
    );
    expect((await errorOf(own)).details).toEqual({ demoId: null });
  });

  it('keeps live reading off until it is switched on and has its own key', () => {
    vi.stubEnv('LIVE_READING', 'on');
    vi.stubEnv('GEMINI_API_KEY', '');
    vi.stubEnv('ANTHROPIC_API_KEY', 'not-the-key-this-version-uses');
    expect(live.liveReader()).toBeNull();
    vi.stubEnv('GEMINI_API_KEY', 'not-a-real-key');
    vi.stubEnv('LIVE_READING', '');
    expect(live.liveReader()).toBeNull();
    vi.stubEnv('LIVE_READING', 'on');
    expect(live.liveReader()).not.toBeNull();
  });

  it('F1.4 logs the id, route, status and time, and nothing from the documents', async () => {
    useModel({ kind: 'completed', output: savedParts('d1').output });
    await read(uploadRequest(demoFiles('d1')));
    await read(uploadRequest({ policy: demoFiles('d1').policy }));
    expect(logged).toHaveLength(2);
    for (const line of logged) {
      expect(Object.keys(JSON.parse(line) as object).sort()).toEqual([
        'code',
        'ms',
        'requestId',
        'route',
        'status',
      ]);
    }
  });
});

it('hides what went wrong inside, and never sends a stack trace', async () => {
  vi.spyOn(live, 'liveReader').mockImplementation(() => {
    throw new Error('secret detail');
  });
  const response = await read(uploadRequest(demoFiles('d1')));
  expect(response.status).toBe(500);
  expect(JSON.stringify(await errorOf(response))).not.toMatch(/secret|at /);
});

describe('POST /api/letter', () => {
  const details = { userName: '', policyNumber: '', claimNumber: '' };
  const send = (body: unknown) => letter(checkRequest(body));

  it('writes the letter from a fresh check', async () => {
    const response = await send({ facts: readFacts('d1'), packId: 'india', details });
    expect(response.status).toBe(200);
    expect(((await response.json()) as { text: string }).text).toContain('₹30,000 more');
  });

  it('refuses a request that brings its own report or amount', async () => {
    const body = { facts: readFacts('d1'), packId: 'india', details, report: {} };
    expect((await send(body)).status).toBe(400);
  });

  it('answers 409 when there is nothing to dispute', async () => {
    const response = await send({ facts: readFacts('d2'), packId: 'india', details });
    expect(response.status).toBe(409);
    expect((await errorOf(response)).code).toBe('nothing-to-dispute');
  });

  it('answers 422 for facts that are not confirmed', async () => {
    const facts = readFacts('d1');
    facts.bill.totalMinor.status = 'extracted';
    expect((await send({ facts, packId: 'india', details })).status).toBe(422);
  });

  it('logs no name, amount or claim number', async () => {
    const named = { userName: 'Meera Nair', policyNumber: 'P-1', claimNumber: 'C-9' };
    await send({ facts: readFacts('d1'), packId: 'india', details: named });
    expect(logged.join()).not.toMatch(/Meera|P-1|C-9|30,000/);
  });
});
