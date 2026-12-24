import { describe, expect, it } from 'vitest';
import { readUpload } from '@/reader/upload';
import { withoutSpacing } from '@/reader/quotes';
import { demoWithPages } from '@/reader/saved-readings';
import { readCaseFile } from '../support/demo-cases';
import {
  demoFiles,
  demoIds,
  documents,
  makePdf,
  readBytes,
  savedParts,
  type Pages,
} from '../support/reading';

const good = demoFiles('d1');

describe('F1 upload', () => {
  it.each(demoIds)('F1.1 reads the three demo files of %s with their pages', async (id) => {
    const result = await readUpload(demoFiles(id));
    if (!result.ok) throw new Error('The demo files should be accepted');
    const source = readCaseFile(id, 'documents') as Pages;
    expect(savedParts(id).pages).toEqual(source);
    for (const document of documents) {
      expect(result.pages[document].map(withoutSpacing)).toEqual(
        source[document].map(withoutSpacing),
      );
    }
    expect(demoWithPages(result.pages)).toBe(id);
  });

  it('F1.2 refuses a scan, and names the page when only one page is a scan', async () => {
    const scan = await readUpload({ ...good, bill: await makePdf([null]) });
    expect(scan).toEqual({
      ok: false,
      problems: [{ code: 'no-readable-text', document: 'bill', pages: [1] }],
    });
    const mixed = await readUpload({ ...good, policy: await makePdf(['Terms', null]) });
    expect(mixed).toMatchObject({ problems: [{ document: 'policy', pages: [2] }] });
  });

  it.each([
    ['locked with a password', 'fixtures/uploads/encrypted.pdf'],
    ['locked against changes only', 'fixtures/uploads/owner-locked.pdf'],
  ])('F1.3 refuses a file %s', async (_, path) => {
    expect(await readUpload({ ...good, policy: readBytes(path) })).toMatchObject({
      problems: [{ code: 'pdf-encrypted', document: 'policy' }],
    });
  });

  it('F1.3 gives every other problem its own code', async () => {
    const text = (words: string) => new TextEncoder().encode(words);
    const codeFor = async (policy: Uint8Array | undefined) => {
      const rest = { bill: good.bill, 'insurer-letter': good['insurer-letter'] };
      const result = await readUpload(policy ? { ...rest, policy } : rest);
      return result.ok ? 'ok' : result.problems.map(({ code }) => code).join();
    };
    expect(await codeFor(undefined)).toBe('file-missing');
    expect(await codeFor(new Uint8Array())).toBe('file-empty');
    expect(await codeFor(good.bill)).toBe('file-repeated');
    expect(await codeFor(text('Just a text file renamed to policy.pdf'))).toBe('not-a-pdf');
    expect(await codeFor(text('%PDF-1.7 and then nothing useful'))).toBe('pdf-damaged');
    expect(await codeFor(new Uint8Array(4 * 1024 * 1024))).toBe('files-too-large');
    expect(await codeFor(await makePdf(Array<string>(59).fill('Page')))).toBe('too-many-pages');
  });

  it('accepts exactly 60 pages', async () => {
    const policy = await makePdf(Array<string>(58).fill('Page'));
    expect((await readUpload({ ...good, policy })).ok).toBe(true);
  });

  it('reports every bad file at once', async () => {
    const result = await readUpload({ policy: good.policy, bill: new Uint8Array() });
    expect(result).toMatchObject({
      problems: [
        { code: 'file-empty', document: 'bill' },
        { code: 'file-missing', document: 'insurer-letter' },
      ],
    });
  });
});
