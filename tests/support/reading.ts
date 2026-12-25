import { readFileSync } from 'node:fs';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { expect } from 'vitest';
import type { ModelOutput } from '@/reader/model-output';
import type { AskModel, ModelReply, ModelRequest } from '@/reader/read-claim';
import type { ClaimFacts } from '@/schemas';

export const demoIds = ['d1', 'd2', 'd3', 'd4', 'd6'] as const;
export const documents = ['policy', 'bill', 'insurer-letter'] as const;
export type Document = (typeof documents)[number];
export type Pages = Record<Document, string[]>;

function root(path: string): URL {
  return new URL(`../../${path}`, import.meta.url);
}

export function readBytes(path: string): Uint8Array {
  return new Uint8Array(readFileSync(root(path)));
}

export function demoFiles(id: string): Record<Document, Uint8Array> {
  return {
    policy: readBytes(`public/demos/${id}/policy.pdf`),
    bill: readBytes(`public/demos/${id}/bill.pdf`),
    'insurer-letter': readBytes(`public/demos/${id}/insurer-letter.pdf`),
  };
}

/** The saved reading's raw parts, used as the fake AI reply. */
export function savedParts(id: string): { pages: Pages; output: ModelOutput } {
  const text = readFileSync(root(`src/reader/saved/${id}.json`), 'utf8');
  return JSON.parse(text) as { pages: Pages; output: ModelOutput };
}

/** A fake AI service. It answers in order and keeps what it was asked. */
export function fakeModel(...replies: (ModelReply | Error)[]) {
  const asked: ModelRequest[] = [];
  const ask: AskModel = (request) => {
    asked.push(request);
    const reply = replies[asked.length - 1];
    if (!reply) throw new Error('The fake was asked too often');
    return reply instanceof Error ? Promise.reject(reply) : Promise.resolve(reply);
  };
  return { ask, asked };
}

export async function makePdf(pages: (string | null)[]): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (const text of pages) {
    const page = pdf.addPage([400, 400]);
    // A page with a shape and no text is what a scan looks like to the reader.
    if (text === null) page.drawRectangle({ x: 50, y: 50, width: 200, height: 200 });
    else page.drawText(text, { x: 40, y: 200, size: 12, font });
  }
  return pdf.save();
}

/** Values only, with row ids by position, so hand-made and read facts can be compared. */
function comparable(facts: ClaimFacts): unknown {
  const lineNumbers = new Map(facts.bill.lines.map(({ id }, index) => [id, index + 1]));
  const strip = (item: unknown): unknown => {
    if (Array.isArray(item)) return item.map(strip);
    if (typeof item !== 'object' || item === null) return item;
    if ('status' in item && 'value' in item) return strip(item.value);
    return Object.fromEntries(
      Object.entries(item)
        .filter(([key]) => key !== 'id')
        .map(([key, value]) => [
          key,
          key === 'billLineIds'
            ? (value as string[]).map((id) => lineNumbers.get(id))
            : strip(value),
        ]),
    );
  };
  return strip(facts);
}

const squeeze = (text: string) => text.replace(/\s+/g, '');

/**
 * What was read must equal the facts entered by hand. Two labels may be copied at another length: a
 * bill line's name and the words of a rejection. Those must stand in the document instead. No result
 * depends on them.
 */
export function expectSameFacts(read: ClaimFacts, expected: ClaimFacts, pages: Pages): void {
  const billText = squeeze(pages.bill.join());
  const letterText = squeeze(pages['insurer-letter'].join());
  for (const { fact } of read.bill.lines) {
    expect(billText).toContain(squeeze(fact.value?.description ?? 'no value'));
  }
  for (const { value } of read.decision.rejectionReasons) {
    expect(letterText).toContain(squeeze(value?.text ?? 'no value'));
  }
  const withoutLabels = (facts: ClaimFacts) => {
    const copy = structuredClone(facts);
    for (const { fact } of copy.bill.lines) if (fact.value) fact.value.description = '';
    for (const { value } of copy.decision.rejectionReasons) if (value) value.text = '';
    return comparable(copy);
  };
  expect(withoutLabels(read)).toEqual(withoutLabels(expected));
}

export async function errorOf(
  response: Response,
): Promise<{ code: string; message: string; details?: unknown }> {
  const body = (await response.json()) as { code: string; message: string; requestId: string };
  expect(body.message).toMatch(/\S/);
  expect(body.requestId).toMatch(/^[0-9a-f-]{36}$/);
  return body;
}
