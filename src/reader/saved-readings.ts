import { z } from 'zod';
import type { Reading, SourceDocument } from '@/schemas';
import { modelOutputSchema } from './model-output';
import { withoutSpacing, type ClaimPages } from './quotes';
import { toDraftFacts } from './to-facts';
import d1 from './saved/d1.json';
import d2 from './saved/d2.json';
import d3 from './saved/d3.json';
import d4 from './saved/d4.json';
import d6 from './saved/d6.json';

const savedSchema = z.strictObject({
  readerVersion: z.string().min(1),
  /** `by-hand` until a live reading replaces it. Shown to the user. */
  preparedBy: z.enum(['by-hand', 'live-reading']),
  pages: z.strictObject({
    policy: z.array(z.string()),
    bill: z.array(z.string()),
    'insurer-letter': z.array(z.string()),
  }),
  output: modelOutputSchema,
});

export interface Demo {
  id: string;
  title: string;
  summary: string;
  packId: string;
  /** The case whose documents and reading it uses. */
  documentsFrom: string;
}

const saved = new Map(
  Object.entries({ d1, d2, d3, d4, d6 }).map(([id, file]) => [id, savedSchema.parse(file)]),
);

export const demos: readonly Demo[] = [
  {
    id: 'd1',
    title: 'A cut that goes too far',
    summary: 'The room was above the limit, and the insurer reduced every other charge as well.',
    packId: 'india',
    documentsFrom: 'd1',
  },
  {
    id: 'd2',
    title: 'A fair cut',
    summary: 'The same stay, with only the charges the policy allows reduced.',
    packId: 'india',
    documentsFrom: 'd2',
  },
  {
    id: 'd3',
    title: 'A bill with no breakdown',
    summary: 'Medicines, implants and tests are one amount on the bill.',
    packId: 'india',
    documentsFrom: 'd3',
  },
  {
    id: 'd4',
    title: 'A policy that does not say',
    summary: 'The policy is silent on which charges stay in full, and an old rule has ended.',
    packId: 'india',
    documentsFrom: 'd4',
  },
  {
    id: 'd5',
    title: 'The same claim in another country',
    summary: 'The first claim again, under the rules of Meridia, a made-up country.',
    packId: 'meridia',
    documentsFrom: 'd1',
  },
  {
    id: 'd6',
    title: 'A full rejection',
    summary: 'The insurer rejected the claim over a condition that was not declared.',
    packId: 'india',
    documentsFrom: 'd6',
  },
];

export interface SavedDemo {
  demo: Demo;
  preparedBy: 'by-hand' | 'live-reading';
  reading: Reading;
}

export function openSavedDemo(id: string): SavedDemo | undefined {
  const demo = demos.find((item) => item.id === id);
  const file = demo && saved.get(demo.documentsFrom);
  if (!file) return undefined;
  // Saved answers go through the same quote checks as a live one.
  const draft = toDraftFacts(file.output, file.pages);
  return {
    demo,
    preparedBy: file.preparedBy,
    reading: { origin: 'saved', readerVersion: file.readerVersion, ...draft },
  };
}

/** The demo these uploaded documents belong to, so its saved reading can be offered. */
export function demoWithPages(pages: ClaimPages): string | undefined {
  const flat = (all: ClaimPages) =>
    (['policy', 'bill', 'insurer-letter'] satisfies SourceDocument[])
      .map((document) => withoutSpacing(all[document].join('\f')))
      .join('\n');
  const wanted = flat(pages);
  return demos.find(({ documentsFrom }) => {
    const file = saved.get(documentsFrom);
    return file !== undefined && flat(file.pages) === wanted;
  })?.id;
}
