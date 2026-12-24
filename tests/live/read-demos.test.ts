import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { activeReaderVersion, askGemini, readClaim } from '@/reader';
import { readFacts } from '../support/demo-cases';
import { comparable, demoIds, savedParts } from '../support/reading';

/**
 * Sends the fictional demo documents to the real AI service and compares what it reads with the
 * facts entered by hand. Run it with `npm run reader:live`. Every other run skips it.
 */
const isLive = import.meta.env.MODE === 'live';
if (isLive && existsSync('.env.local')) process.loadEnvFile('.env.local');

describe.skipIf(!isLive)('live reading of the demo documents', () => {
  it.each(demoIds)(
    'reads %s',
    async (id) => {
      const key = process.env['GEMINI_API_KEY'];
      if (!key) throw new Error('Put GEMINI_API_KEY in .env.local first');
      const result = await readClaim(savedParts(id).pages, activeReaderVersion(), askGemini(key), {
        requestId: `live-${id}`,
        timeoutMs: 90_000,
      });
      if (!result.ok) throw new Error(result.reason);
      const expected = readFacts(id);
      expected.decision.noOtherLetter = { value: null, status: 'missing', source: null };
      expect(comparable(result.reading.facts)).toEqual(comparable(expected));
      expect(result.reading.warnings).toEqual([]);
    },
    100_000,
  );
});
