import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { activeReaderVersion, askGemini, readClaim, type AskModel } from '@/reader';
import { readFacts } from '../support/demo-cases';
import { demoIds, expectSameFacts, savedParts } from '../support/reading';

/**
 * Sends the fictional demo documents to the real AI service and compares what it reads with the
 * facts entered by hand. Run it with `npm run reader:live`. Every other run skips it. The raw
 * replies are kept in `test-results/live`, so a good one can become a saved demo reading.
 */
const isLive = import.meta.env.MODE === 'live';
if (isLive && existsSync('.env.local')) process.loadEnvFile('.env.local');

describe.skipIf(!isLive)('live reading of the demo documents', () => {
  it.concurrent.each(demoIds)(
    'reads %s',
    async (id) => {
      const key = process.env['GEMINI_API_KEY'];
      if (!key) throw new Error('Put GEMINI_API_KEY in .env.local first');
      const { pages } = savedParts(id);
      const version = activeReaderVersion();
      const ask: AskModel = async (request) => {
        const reply = await askGemini(key)(request);
        if (reply.kind === 'completed') {
          const kept = { readerVersion: version.version, preparedBy: 'live-reading', pages };
          mkdirSync('test-results/live', { recursive: true });
          writeFileSync(
            `test-results/live/${id}.json`,
            `${JSON.stringify({ ...kept, output: reply.output }, null, 2)}\n`,
          );
        }
        return reply;
      };
      const result = await readClaim(pages, version, ask, {
        requestId: `live-${id}`,
        timeoutMs: 90_000,
      });
      if (!result.ok) throw new Error(result.reason);
      const expected = readFacts(id);
      expected.decision.noOtherLetter = { value: null, status: 'missing', source: null };
      expectSameFacts(result.reading.facts, expected, pages);
      expect(result.reading.warnings).toEqual([]);
    },
    100_000,
  );
});
