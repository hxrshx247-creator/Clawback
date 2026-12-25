import { afterEach, describe, expect, it, vi } from 'vitest';
import { askGemini, geminiSchema } from '@/reader/ask-gemini';
import type { ModelRequest } from '@/reader/read-claim';

const request: ModelRequest = {
  model: 'some-model',
  effort: 'medium',
  system: 'Copy out the facts.',
  user: 'The documents.',
  signal: new AbortController().signal,
};
const finished = (text: string, finishReason = 'STOP') => ({
  candidates: [{ finishReason, content: { parts: [{ text }] } }],
});

function answer(...replies: [status: number, body?: unknown][]) {
  const fetched = vi.spyOn(globalThis, 'fetch');
  for (const [status, body] of replies) {
    fetched.mockResolvedValueOnce(new Response(JSON.stringify(body ?? {}), { status }));
  }
  return fetched;
}
const ask = () => askGemini('test-key', 0)(request);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('F2 Gemini request', () => {
  it('sends the version’s settings and the fixed format, and no tools', async () => {
    const fetched = answer([200, finished('{"a":1}')]);
    expect(await ask()).toEqual({ kind: 'completed', output: { a: 1 } });
    const [url, init] = fetched.mock.calls[0] ?? [];
    expect(url).toMatch(/\/some-model:generateContent$/);
    expect(new Headers(init?.headers).get('x-goog-api-key')).toBe('test-key');
    const body = JSON.parse(init?.body as string) as Record<string, unknown>;
    expect(body).not.toHaveProperty('tools');
    expect(body).toMatchObject({
      systemInstruction: { parts: [{ text: 'Copy out the facts.' }] },
      contents: [{ role: 'user', parts: [{ text: 'The documents.' }] }],
      generationConfig: {
        thinkingConfig: { thinkingLevel: 'MEDIUM' },
        responseFormat: { text: { mimeType: 'APPLICATION_JSON' } },
      },
    });
  });

  it('never puts the key in the address or the body', async () => {
    const fetched = answer([200, finished('{}')]);
    await ask();
    const [url, init] = fetched.mock.calls[0] ?? [];
    expect(JSON.stringify([url, init?.body])).not.toContain('test-key');
  });

  it('uses only format words that Google documents as supported', () => {
    const text = JSON.stringify(geminiSchema());
    expect(text).not.toMatch(/"(\$schema|\$ref|\$defs|minimum|maximum|allOf|oneOf|pattern)"/);
  });

  it('joins the answer and leaves the model’s notes out', async () => {
    const parts = [{ text: 'thinking', thought: true }, { text: '{"a":' }, { text: '2}' }];
    answer([200, { candidates: [{ finishReason: 'STOP', content: { parts } }] }]);
    expect(await ask()).toEqual({ kind: 'completed', output: { a: 2 } });
  });

  it.each([
    ['refused', { promptFeedback: { blockReason: 'SAFETY' } }],
    ['refused', finished('', 'PROHIBITED_CONTENT')],
    ['cut-off', finished('{"a":1}', 'MAX_TOKENS')],
    ['cut-off', {}],
    ['schema-failed', finished('not json')],
  ])('reports %s', async (kind, body) => {
    answer([200, body]);
    expect(await ask()).toEqual({ kind });
  });

  it('tries a busy service once more, then says the limit is reached', async () => {
    answer([503], [200, finished('{}')]);
    expect((await ask()).kind).toBe('completed');
    const limited = answer([429], [429]);
    expect(await ask()).toEqual({ kind: 'limit-reached' });
    expect(limited).toHaveBeenCalledTimes(4);
  });

  it('fails on a bad key without repeating what Google said', async () => {
    const fetched = answer([400, { error: { message: 'API key test-key not valid' } }]);
    await expect(ask()).rejects.toThrow(/^Gemini answered 400$/);
    expect(fetched).toHaveBeenCalledTimes(1);
  });
});
